import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const copilot = require("../content/copilot.js");
const { MingSeekApiClient } = require("../content/api.js");

test("parseSseStream handles UTF-8 multi-byte Chinese characters split across chunks", async () => {
  const fullPayload =
    'data: {"type":"delta","text":"注意力机制"}\n\n' +
    'data: {"type":"delta","text":"与多头投影"}\n\n' +
    'data: {"type":"done","model":"DeepSeek-V3","credit_cost":0,"used_free_quota":true,"daily_free_chats_remaining":9}\n\n';
  const rawBytes = Buffer.from(fullPayload, "utf-8");
  // Split right inside a 3-byte UTF-8 sequence ("注" starts at byte 25)
  const split1 = 26;
  const split2 = 44;
  const chunks = [
    rawBytes.subarray(0, split1),
    rawBytes.subarray(split1, split2),
    rawBytes.subarray(split2),
  ];
  let idx = 0;
  const fakeResponse = {
    body: {
      getReader() {
        return {
          async read() {
            if (idx >= chunks.length) return { value: undefined, done: true };
            return { value: chunks[idx++], done: false };
          },
          releaseLock() {},
        };
      },
    },
  };

  const deltas = [];
  let doneSeen = null;
  const res = await copilot.parseSseStream(fakeResponse, {
    onDelta: (piece) => deltas.push(piece),
    onDone: (ev) => { doneSeen = ev; },
  });

  assert.equal(res.text, "注意力机制与多头投影");
  assert.ok(!res.text.includes("\uFFFD"));
  assert.deepEqual(deltas, ["注意力机制", "与多头投影"]);
  assert.equal(doneSeen.model, "DeepSeek-V3");
  assert.equal(doneSeen.daily_free_chats_remaining, 9);
});

test("parseSseStream supports text() fallback and rejects on error event", async () => {
  const okResp = {
    async text() {
      return 'data: {"type":"delta","text":"OK"}\r\n\r\ndata: {"type":"done","model":"m1"}\r\n\r\n';
    },
  };
  const ok = await copilot.parseSseStream(okResp);
  assert.equal(ok.text, "OK");
  assert.equal(ok.doneEvent.model, "m1");

  const errResp = {
    async text() {
      return 'data: {"type":"error","detail":"上游模型超时"}\n\n';
    },
  };
  await assert.rejects(() => copilot.parseSseStream(errResp), /上游模型超时/);
});

test("completed job store matches parent/attachment keys, expires after 7d, and removes cleanly", () => {
  const t0 = 1_700_000_000_000;
  let store = copilot.recordCompletedJob({}, {
    itemKeys: ["PARENT1", "SRCATT1", "TRANSATT1"],
    jobId: "job-abc",
    title: "Transformer",
    nowMs: t0,
  });

  assert.equal(copilot.getActiveJobForItemKeys(store, ["TRANSATT1"], t0 + 1000).jobId, "job-abc");
  assert.equal(copilot.getActiveJobForItemKeys(store, ["PARENT1"], t0 + 6 * 86400 * 1000).jobId, "job-abc");
  // After 7 days -> expired
  assert.equal(copilot.getActiveJobForItemKeys(store, ["PARENT1"], t0 + 7 * 86400 * 1000 + 1), null);

  // Removing by jobId clears all associated item keys
  store = copilot.removeCompletedJobById(store, "job-abc", t0 + 1000);
  assert.equal(copilot.getActiveJobForItemKeys(store, ["PARENT1", "SRCATT1", "TRANSATT1"], t0 + 1000), null);
});

test("trimContextText preserves head and tail and buildItemMetadataSummary formats fields", () => {
  const body = "HEAD_START_" + "x".repeat(35000) + "_TAIL_END";
  const trimmed = copilot.trimContextText(body, 10000);
  assert.ok(trimmed.length <= 10100);
  assert.ok(trimmed.startsWith("HEAD_START_"));
  assert.ok(trimmed.endsWith("_TAIL_END"));
  assert.ok(trimmed.includes("已按长度上限截断"));

  const meta = copilot.buildItemMetadataSummary({
    title: "Attention Is All You Need",
    authors: ["Ashish Vaswani", "Noam Shazeer"],
    date: "2017",
    publicationTitle: "NeurIPS",
    doi: "10.48550/arXiv.1706.03762",
    tags: ["Transformer", "NLP"],
    abstractNote: "The dominant sequence transduction models...",
  });
  assert.ok(meta.includes("Attention Is All You Need"));
  assert.ok(meta.includes("Ashish Vaswani, Noam Shazeer"));
  assert.ok(meta.includes("NeurIPS"));
  assert.ok(meta.includes("10.48550/arXiv.1706.03762"));
});

test("Markdown & Zotero note HTML builder escapes XSS and formats page citations", () => {
  const md = [
    "### 核心结论",
    "---",
    "- **方法**：提出自注意力 [P3|n000042] 并测试 `<script>alert(1)</script>`",
    "1. 第一步：特征投影",
    "> 引用说明 <img src=x onerror=alert(1)>",
  ].join("\n");

  const html = copilot.buildZoteroNoteHtml({
    title: "Test <Paper>",
    modeLabel: "双语精读",
    selectedText: "Scaled <b>Dot</b> Attention",
    turns: [
      { role: "user", content: "总结 <script>bad()</script>" },
      { role: "assistant", content: md },
    ],
    createdAt: Date.UTC(2026, 11, 19, 12, 0),
  });

  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img "));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes("[第3页]"));
  assert.ok(!html.includes("n000042"));
  assert.ok(html.includes("Test &lt;Paper&gt;"));
  assert.ok(html.includes("Scaled &lt;b&gt;Dot&lt;/b&gt; Attention"));
  assert.ok(html.includes("<ul>"));
  assert.ok(html.includes("<ol>"));
  assert.ok(html.includes("<hr/>"));
});

test("MingSeekApiClient dual-channel streaming, 410 fallback, 402 propagation, and AbortController", async () => {
  const requests = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const bodyText = Buffer.concat(chunks).toString("utf-8");
    const parsed = bodyText ? JSON.parse(bodyText) : null;
    requests.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: parsed });

    if (req.url === "/v1/copilot/quota") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ daily_free_chats_remaining: 8, daily_free_chats_total: 10, chat_credits: 10 }));
      return;
    }

    if (req.url === "/v1/jobs/job-live/copilot/chat") {
      res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
      res.write('data: {"type":"delta","text":"双语精读结果 [P2|n000009]"}\n\n');
      res.end('data: {"type":"done","model":"DeepSeek-V3","credit_cost":0,"used_free_quota":true,"daily_free_chats_remaining":7}\n\n');
      return;
    }

    if (req.url === "/v1/jobs/job-expired/copilot/chat") {
      res.writeHead(410, { "content-type": "application/json" });
      res.end(JSON.stringify({ detail: "结果已超过 7 天保留期" }));
      return;
    }

    if (req.url === "/v1/jobs/job-broke/copilot/chat") {
      res.writeHead(402, { "content-type": "application/json" });
      res.end(JSON.stringify({ detail: "积分余额不足" }));
      return;
    }

    if (req.url === "/v1/copilot/text-chat") {
      if (parsed && parsed.question === "HANG_FOR_ABORT") {
        res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
        res.write('data: {"type":"delta","text":"partial"}\n\n');
        // Keep open briefly so client can abort
        setTimeout(() => {
          if (!res.writableEnded) res.end();
        }, 5000);
        return;
      }
      res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
      res.write('data: {"type":"delta","text":"本地全文回答："}\n\n');
      res.write('data: {"type":"delta","text":"基于 Zotero 本地索引"}\n\n');
      res.end('data: {"type":"done","model":"DeepSeek-V3","credit_cost":10,"used_free_quota":false,"daily_free_chats_remaining":0}\n\n');
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const client = new MingSeekApiClient({
      serverUrl: `http://127.0.0.1:${server.address().port}`,
      apiToken: "msk_copilot_test_token_123456",
    });

    // 1. Quota
    const quota = await client.getCopilotQuota();
    assert.equal(quota.daily_free_chats_remaining, 8);

    // 2. Channel A (active jobId + selectedText + imageDataUrl)
    const fakeImg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
    const rA = await client.streamDualChannelCopilotChat({
      jobId: "job-live",
      question: "解释核心方程",
      selectedText: "Attention(Q, K, V)",
      imageDataUrl: fakeImg,
      history: [],
    });
    assert.equal(rA.channel, "job");
    assert.equal(rA.fellBackFromJob, false);
    assert.equal(rA.text, "双语精读结果 [P2|n000009]");
    const jobReq = requests.find((r) => r.url === "/v1/jobs/job-live/copilot/chat");
    assert.equal(jobReq.body.selected_text, "Attention(Q, K, V)");
    assert.equal(jobReq.body.image_data_url, fakeImg);
    assert.equal(jobReq.auth, "Bearer msk_copilot_test_token_123456");

    // 3. Automatic silent fallback from expired job (410) -> Channel B (text-chat + image_data_url)
    let fallbackStatus = 0;
    const rB = await client.streamDualChannelCopilotChat({
      jobId: "job-expired",
      question: "总结全文",
      title: "Paper X",
      metadata: "Authors: A, B",
      contextText: "Fulltext content of paper X",
      selectedText: "Selected sentence",
      imageDataUrl: fakeImg,
      onFallbackToText: (st) => { fallbackStatus = st; },
    });
    assert.equal(fallbackStatus, 410);
    assert.equal(rB.channel, "text");
    assert.equal(rB.fellBackFromJob, true);
    assert.equal(rB.text, "本地全文回答：基于 Zotero 本地索引");
    assert.equal(rB.doneEvent.credit_cost, 10);
    const textReq = requests.find((r) => r.url === "/v1/copilot/text-chat");
    assert.equal(textReq.body.image_data_url, fakeImg);

    // 4. 402 Payment Required MUST NOT fall back to text-chat
    await assert.rejects(
      () => client.streamDualChannelCopilotChat({
        jobId: "job-broke",
        question: "测试 402",
        contextText: "hello",
      }),
      (err) => err && err.status === 402 && /积分余额不足/.test(err.message)
    );

    // 5. AbortController cleanly cancels in-flight SSE stream
    const ac = new AbortController();
    let seenPartial = "";
    await assert.rejects(
      () => client.streamTextCopilotChat({
        question: "HANG_FOR_ABORT",
        title: "Abort Test",
        signal: ac.signal,
        onDelta: (_piece, full) => {
          seenPartial = full;
          ac.abort();
        },
      }),
      (err) => err && (err.name === "AbortError" || ac.signal.aborted)
    );
    assert.equal(seenPartial, "partial");
  } finally {
    server.close();
  }
});

test("buildShortPaperPill and formatCompactCredits format concise UI badges", () => {
  assert.equal(
    copilot.buildShortPaperPill({
      title: "A hybrid Jaya algorithm",
      authors: ["J. Fan", "C. Zhang"],
      date: "2021-07-01",
    }),
    "Fan 等, 2021"
  );
  assert.equal(
    copilot.buildShortPaperPill({
      title: "Attention Is All You Need",
      authors: ["Ashish Vaswani"],
      date: "2017",
    }),
    "Vaswani, 2017"
  );
  assert.equal(copilot.formatCompactCredits(491290), "49.1万");
  assert.equal(copilot.formatCompactCredits(1500), "1500");
});

test("parseCitationPage and tokenizeInlineMarkdown extract clickable page numbers", () => {
  assert.equal(copilot.parseCitationPage("[第3页]"), 3);
  assert.equal(copilot.parseCitationPage("[第 12 页]"), 12);
  assert.equal(copilot.parseCitationPage("[第4-6页]"), 4);
  assert.equal(copilot.parseCitationPage("[p. 7]"), 7);
  assert.equal(copilot.parseCitationPage("[pp. 8-10]"), 8);
  assert.equal(copilot.parseCitationPage("[P15]"), 15);
  assert.equal(copilot.parseCitationPage("[第0页]"), null);
  assert.equal(copilot.parseCitationPage("[not-a-page]"), null);

  const toks = copilot.tokenizeInlineMarkdown("见 [P3|n001]、[第 5 页] 与 [p. 9-10] 说明");
  const cites = toks.filter((t) => t.type === "cite");
  assert.equal(cites.length, 3);
  assert.deepEqual(
    cites.map((c) => ({ text: c.text, page: c.page })),
    [
      { text: "[第3页]", page: 3 },
      { text: "[第 5 页]", page: 5 },
      { text: "[p. 9-10]", page: 9 },
    ]
  );
});

test("slicePagesText extracts full, single-page, and clamped page-range text with markers", () => {
  const pages = ["Page one intro", "Page two method", "Page three table", "Page four conclusion"];
  const p2 = copilot.slicePagesText(pages, { scopeMode: "page", currentPage: 2 });
  assert.equal(p2.pageSummary, "第 2 页");
  assert.deepEqual(p2.usedPages, [2]);
  assert.match(p2.text, /\[第 2 页\]/);
  assert.match(p2.text, /Page two method/);
  assert.doesNotMatch(p2.text, /Page one intro/);

  // Reversed & out-of-bounds range is automatically normalized and clamped
  const rng = copilot.slicePagesText(pages, { scopeMode: "range", rangeStart: 9, rangeEnd: 3 });
  assert.equal(rng.pageSummary, "第 3-4 页");
  assert.deepEqual(rng.usedPages, [3, 4]);
  assert.match(rng.text, /Page three table/);
  assert.match(rng.text, /Page four conclusion/);

  const full = copilot.slicePagesText(pages, { scopeMode: "full" });
  assert.equal(full.pageSummary, "全文 · 4页");
  assert.equal(full.usedPages.length, 4);
});

test("mergeSelectionSnippet deduplicates, caps at maxSnippets, and formats multi-snippet prompts", () => {
  let list = [];
  list = copilot.mergeSelectionSnippet(list, { text: "First sentence", pageIndex: 2, pageLabel: "3" }, 3);
  list = copilot.mergeSelectionSnippet(list, { text: "Second sentence", pageIndex: 8, pageLabel: "9" }, 3);
  // Duplicate text on same page refreshes instead of duplicating
  list = copilot.mergeSelectionSnippet(list, { text: "First  sentence", pageIndex: 2, annotation: { id: "a1" } }, 3);
  assert.equal(list.length, 2);
  assert.equal(list[1].annotation.id, "a1");

  const multi = copilot.formatSelectedSnippetsForPrompt(list);
  assert.match(multi, /\[选段 1 · 第 9 页\]/);
  assert.match(multi, /\[选段 2 · 第 3 页\]/);

  // Cap enforced
  list = copilot.mergeSelectionSnippet(list, { text: "Third", pageIndex: 4 }, 3);
  list = copilot.mergeSelectionSnippet(list, { text: "Fourth", pageIndex: 5 }, 3);
  assert.equal(list.length, 3);
  assert.equal(list[0].text, "First  sentence");
  assert.equal(list[2].text, "Fourth");
});

test("buildAnnotationComment strips markdown cleanly and formats citations", () => {
  const comment = copilot.buildAnnotationComment({
    question: "为什么采用多关键路径？",
    answerMarkdown: "### 核心原因\n- 避免局部最优 [P5|n12]\n- 结合 **HJaya** 与 `local search`",
  });
  assert.match(comment, /^【明识 AI】问：为什么采用多关键路径？\n/);
  assert.match(comment, /\[第5页\]/);
  assert.match(comment, /HJaya/);
  assert.doesNotMatch(comment, /\*\*/);
  assert.doesNotMatch(comment, /###/);
});

test("LaTeX inline/block math parsing and MathML AST conversion", () => {
  // 1. User-reported real case: $C_{\max}=10$ + duplicate adjacent [第4页] [第4页]
  const toks = copilot.tokenizeInlineMarkdown("其最大完工时间为 $C_{\\max}=10$ [P4|n01] [P4|n02]。");
  const mathTok = toks.find((t) => t.type === "math_inline");
  assert.ok(mathTok, "expected inline math token");
  assert.equal(mathTok.latex, "C_{\\max}=10");
  const cites = toks.filter((t) => t.type === "cite");
  assert.equal(cites.length, 1, "adjacent duplicate [第4页] badges should collapse to 1");
  assert.equal(cites[0].page, 4);

  // 2. Currency values must NOT be misparsed as math
  const moneyToks = copilot.tokenizeInlineMarkdown("预算从 $5 涨到了 $10 美元，价格差为 $5。");
  assert.equal(moneyToks.some((t) => t.type === "math_inline"), false);

  // 3. Inline \(...\) and math inside **bold**
  const parenToks = copilot.tokenizeInlineMarkdown("参数 \\(\\alpha_i + \\beta_j\\) 满足条件");
  assert.equal(parenToks.filter((t) => t.type === "math_inline").length, 1);

  // 4. Display block math $$...$$ and \[...\]
  const blocks = copilot.parseMarkdownBlocks("前言\n$$\n\\min C_{\\max} = \\frac{1}{n}\\sum_{i=1}^{n} x_i^2\n$$\n后文");
  assert.equal(blocks.length, 3);
  assert.equal(blocks[1].type, "math_block");
  assert.match(blocks[1].latex, /\\frac\{1\}\{n\}/);

  // 5. MathML AST structure verification
  const ast1 = copilot.parseLatexToMathAst("C_{\\max}=10");
  assert.equal(ast1.tag, "math");
  assert.equal(ast1.children[0].tag, "msub");
  assert.equal(ast1.children[0].children[0].text, "C");
  assert.equal(ast1.children[0].children[1].text, "max");
  assert.equal(ast1.children[1].text, "=");
  assert.equal(ast1.children[2].text, "10");

  const ast2 = copilot.parseLatexToMathAst("\\frac{\\sqrt{x^2+1}}{\\alpha \\in \\mathbb{R}^d}", { displayMode: true });
  assert.equal(ast2.attrs.display, "block");
  assert.equal(ast2.children[0].tag, "mfrac");
  assert.equal(ast2.children[0].children[0].tag, "msqrt");
  const json2 = JSON.stringify(ast2);
  assert.match(json2, /α/);
  assert.match(json2, /∈/);
  assert.match(json2, /ℝ/);

  const astCases = copilot.parseLatexToMathAst("\\begin{cases} x & x > 0 \\\\ 0 & x \\le 0 \\end{cases}", { displayMode: true });
  assert.match(JSON.stringify(astCases), /mtable/);
  assert.match(JSON.stringify(astCases), /≤/);
});

test("projectPdfRectToPercent maps PDF page rects into zoom-invariant viewport percentages", () => {
  // Standard upright PDF page (600 x 800, PDF origin bottom-left -> viewport origin top-left)
  const vp = {
    width: 1200,
    height: 1600,
    convertToViewportPoint(x, y) {
      return [x * 2, (800 - y) * 2];
    },
  };
  const box = copilot.projectPdfRectToPercent([60, 600, 300, 640], vp);
  assert.ok(box);
  assert.ok(Math.abs(box.leftPct - 10) < 0.01);
  assert.ok(Math.abs(box.topPct - 20) < 0.01);
  assert.ok(Math.abs(box.widthPct - 40) < 0.01);
  assert.ok(Math.abs(box.heightPct - 5) < 0.01);

  // Fallback using viewBox when convertToViewportPoint is unavailable
  const vpFallback = { width: 600, height: 800, viewBox: [0, 0, 600, 800] };
  const box2 = copilot.projectPdfRectToPercent([60, 600, 300, 640], vpFallback);
  assert.ok(box2);
  assert.ok(Math.abs(box2.leftPct - 10) < 0.01);
  assert.ok(Math.abs(box2.topPct - 20) < 0.01);
});

test("latexToUnicodePlain converts annotation formulas cleanly and notes emit native Zotero math tags", () => {
  // Exact equation from user screenshot c9de18e9...png
  const eq = copilot.latexToUnicodePlain("X_{i}^{\\prime}=X_{i}+r_{1}(X_{best}-|X_{i}|)-r_{2}(X_{worst}-|X_{i}|)");
  assert.match(eq, /Xᵢ′\s*=\s*Xᵢ\s*\+\s*r₁/);
  assert.match(eq, /X_best/);
  assert.match(eq, /X_worst/);
  assert.doesNotMatch(eq, /\\prime|\{|\}/);

  assert.equal(copilot.latexToUnicodePlain("C_{\\max}=10"), "Cₘₐₓ = 10");
  assert.match(copilot.latexToUnicodePlain("\\sum_{j=1}^{4} r_j = 1"), /∑ⱼ₌₁⁴/);

  // Annotation comment converts both $$...$$ and $...$ to readable Unicode (preserving $5 currency)
  const comment = copilot.buildAnnotationComment({
    question: "解释选区",
    answerMarkdown: "更新式：\n$$X_{i}^{\\prime}=X_{i}+r_{1}(X_{best}-|X_{i}|)$$\n最大完工时间 $C_{\\max}=10$，成本 $5。",
  });
  assert.match(comment, /Xᵢ′\s*=\s*Xᵢ/);
  assert.match(comment, /Cₘₐₓ = 10/);
  assert.match(comment, /\$5/);
  assert.doesNotMatch(comment, /\$\$|\\prime|\\max/);

  // Zotero note HTML emits native ProseMirror KaTeX <span class="math"> and <pre class="math">
  const noteHtml = copilot.renderMarkdownToHtml("正文 $C_{\\max}=10$ 结束\n$$\nX_i' = X_i\n$$");
  assert.match(noteHtml, /<span class="math">\$C_\\max=10\$<\/span>|<span class="math">\$C_\{\\max\}=10\$<\/span>/);
  assert.match(noteHtml, /<pre class="math">\$\$X_i(?:'|&#39;) = X_i\$\$<\/pre>/);
});

test("P1 custom prompts CRUD, reorder, validation, and note template filling", () => {
  // Default prompts include page_image and selection
  const defs = copilot.parseCustomPrompts("");
  assert.ok(defs.length >= 5);
  assert.ok(defs.some((p) => p.contextType === "page_image"));
  assert.ok(defs.some((p) => p.contextType === "selection" && p.requiresSelection));

  // Corrupt JSON safely falls back to defaults
  assert.equal(copilot.parseCustomPrompts("{bad-json").length, defs.length);

  // Upsert, edit, move, delete
  let list = copilot.upsertCustomPrompt(defs, {
    id: "my-p1",
    label: "速读引言",
    contextType: "first_two_pages",
    prompt: "用两句话概括引言动机。",
  });
  assert.equal(list.length, defs.length + 1);
  assert.equal(list[list.length - 1].contextType, "first_two_pages");

  list = copilot.moveCustomPrompt(list, "my-p1", "up");
  assert.equal(list[list.length - 2].id, "my-p1");

  list = copilot.upsertCustomPrompt(list, {
    id: "my-p1",
    label: "速读摘要",
    contextType: "invalid-ctx-falls-back",
    prompt: "更新后的提示词",
  });
  const edited = list.find((p) => p.id === "my-p1");
  assert.equal(edited.label, "速读摘要");
  assert.equal(edited.contextType, "full");

  list = copilot.deleteCustomPrompt(list, "my-p1");
  assert.equal(list.some((p) => p.id === "my-p1"), false);

  // Note templates CRUD + prompt & HTML builder
  const tpls = copilot.parseNoteTemplates("");
  assert.ok(tpls.length >= 4);
  const tpls2 = copilot.upsertNoteTemplate(tpls, {
    id: "my-tpl",
    name: "我的实验对比卡",
    desc: "自定义",
    template: "## 关键指标\n- 准确率与延迟",
  });
  assert.equal(tpls2.length, tpls.length + 1);
  const fillPrompt = copilot.buildTemplateFillPrompt(tpls2[tpls2.length - 1], { extraInstruction: "重点关注消融实验" });
  assert.match(fillPrompt, /我的实验对比卡/);
  assert.match(fillPrompt, /重点关注消融实验/);
  assert.ok(fillPrompt.length <= 3900);

  const noteHtml = copilot.buildTemplateNoteHtml({
    title: "Hybrid Jaya",
    templateName: "论文精读卡（BMRC）",
    modeLabel: "双语精读",
    markdown: "## 核心公式\n最大完工时间 $C_{\\max}=10$ [P4|n01]",
  });
  assert.match(noteHtml, /论文精读卡（BMRC）/);
  assert.match(noteHtml, /<span class="math">\$C_\{\\max\}=10\$<\/span>/);
  assert.match(noteHtml, /\[第4页\]/);
});

test("parsePageRangeInput parses ranges, single pages, clamps, and caps span", () => {
  assert.deepEqual(copilot.parsePageRangeInput("2-5", { maxPage: 14 }), { start: 2, end: 5 });
  assert.deepEqual(copilot.parsePageRangeInput(" 8 ~ 3 ", { maxPage: 14 }), { start: 3, end: 8 });
  assert.deepEqual(copilot.parsePageRangeInput("第 6 页", { maxPage: 14 }), { start: 6, end: 6 });
  assert.deepEqual(copilot.parsePageRangeInput("2-99", { maxPage: 14 }), { start: 2, end: 14 });
  assert.deepEqual(copilot.parsePageRangeInput("1-50", { maxPage: 100, maxSpan: 25 }), { start: 1, end: 25 });
  assert.equal(copilot.parsePageRangeInput(""), null);
  assert.equal(copilot.parsePageRangeInput("abc"), null);
});

test("buildActivePageHint and appendActivePageHintToQuestion attach non-intrusive active page context", () => {
  assert.equal(copilot.buildActivePageHint({ pageNumber: 0 }), "");
  const metaHint = copilot.buildActivePageHint({ pageNumber: 4, pagesCount: 14 });
  assert.match(metaHint, /第 4 页（共 14 页）/);
  assert.match(metaHint, /本页/);

  assert.equal(copilot.appendActivePageHintToQuestion("总结全文", { pageNumber: 0 }), "总结全文");
  const qWithHint = copilot.appendActivePageHintToQuestion("这页讲了什么？", { pageNumber: 4, pagesCount: 14 });
  assert.ok(qWithHint.startsWith("这页讲了什么？"));
  assert.match(qWithHint, /停留在第 4 页（共 14 页）/);

  // Long question exceeding maxLen is returned unmodified without truncation
  const hugeQ = "x".repeat(3960);
  assert.equal(copilot.appendActivePageHintToQuestion(hugeQ, { pageNumber: 4, pagesCount: 14 }), hugeQ);
});

test("GFM Markdown tables parse accurately with citations, math pipes, and render cleanly to Zotero Note HTML", () => {
  const md = [
    "### 六、相对前人的创新点",
    "| 维度 | 前人工作 | 本文创新 |",
    "|---|:---:|---:|",
    "| **MCP 问题** | 未讨论多条关键路径 [P2|n000012] [P3|n000025] | 提出**三种处理方法** [P2|n000018] |",
    "| **概率公式** | 使用 `a|b` 条件与 $P(A|B) = |x|$ | 改进变异概率 $P_m$ 与转义 \\| 符号 |",
  ].join("\n");

  const blocks = copilot.parseMarkdownBlocks(md);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, "heading");
  assert.equal(blocks[1].type, "table");
  assert.deepEqual(blocks[1].headers, ["维度", "前人工作", "本文创新"]);
  assert.deepEqual(blocks[1].alignments, ["left", "center", "right"]);
  assert.equal(blocks[1].rows.length, 2);
  assert.equal(blocks[1].rows[0][0], "**MCP 问题**");
  assert.match(blocks[1].rows[0][1], /\[P2\|n000012\]/);
  assert.equal(blocks[1].rows[0][2], "提出**三种处理方法** [P2|n000018]");
  assert.equal(blocks[1].rows[1][1], "使用 `a|b` 条件与 $P(A|B) = |x|$");
  assert.equal(blocks[1].rows[1][2], "改进变异概率 $P_m$ 与转义 | 符号");

  const html = copilot.renderMarkdownToHtml(md);
  assert.match(html, /<table /);
  assert.match(html, /<th [^>]*text-align:center[^>]*>前人工作<\/th>/);
  assert.match(html, /<td [^>]*text-align:right[^>]*>.*\[第2页\].*<\/td>/);
  assert.match(html, /<span class="math">\$P\(A\|B\) = \|x\|\$<\/span>/);
});

test("parseSseStream separates reasoning events from final answer delta cleanly", async () => {
  const payload = [
    'data: {"type":"reasoning","text":"先核对第2页表格数据"}',
    'data: {"type":"reasoning","text":"，确认提升比例。"}',
    'data: {"type":"delta","text":"| 方法 | 提升 |\\n|---|---|\\n| 本文 | 18% |"}',
    'data: {"type":"done","model":"deepseek-flash","reasoning_tokens":32}',
  ].join("\n\n") + "\n\n";

  const chunks = [];
  const fakeResp = { text: async () => payload };
  const res = await copilot.parseSseStream(fakeResp, {
    onReasoning: (piece) => chunks.push(piece),
  });
  assert.equal(chunks.join(""), "先核对第2页表格数据，确认提升比例。");
  assert.equal(res.reasoning, "先核对第2页表格数据，确认提升比例。");
  assert.ok(res.text.startsWith("| 方法 | 提升 |"));
  assert.ok(!res.text.includes("先核对第2页"));
  assert.equal(res.doneEvent.reasoning_tokens, 32);
});

test("persisted history store sanitizes base64 images, resets reasoningOpen, evicts LRU, and deletes on clear", () => {
  let store = copilot.parsePersistedHistoryStore("not-valid-json");
  assert.deepEqual(store, { version: 1, papers: {} });

  const turns = [
    { role: "user", content: "看这张图", imageDataUrl: "data:image/png;base64,AAAA", imagePage: 3, imageLabel: "第 3 页截图", imageSizeKb: 42 },
    { role: "assistant", content: "图表结论如下 [第3页]", reasoning: "核对曲线数值", reasoningDurationMs: 1800, reasoningOpen: true, pending: false, visionUsed: true, model: "deepseek-flash", anchorSnippet: { rects: [[1, 2, 3, 4]] } },
    { role: "assistant", content: "尚未完成", pending: true },
  ];
  store = copilot.upsertPersistedPaperHistory(store, "1:P1", { title: "Paper 1", turns, now: 1000, maxPapers: 2 });
  const raw = copilot.serializePersistedHistoryStore(store);
  const restored = copilot.parsePersistedHistoryStore(raw);

  assert.equal(restored.papers["1:P1"].turns.length, 2);
  assert.equal(restored.papers["1:P1"].turns[0].imageDataUrl, undefined);
  assert.equal(restored.papers["1:P1"].turns[0].imageLabel, "第 3 页截图");
  assert.equal(restored.papers["1:P1"].turns[1].reasoning, "核对曲线数值");
  assert.equal(restored.papers["1:P1"].turns[1].reasoningOpen, false);
  assert.equal(restored.papers["1:P1"].turns[1].anchorSnippet, undefined);

  // LRU eviction when maxPapers=2
  store = copilot.upsertPersistedPaperHistory(restored, "1:P2", { title: "Paper 2", turns: [{ role: "user", content: "q2" }], now: 2000, maxPapers: 2 });
  store = copilot.upsertPersistedPaperHistory(store, "1:P3", { title: "Paper 3", turns: [{ role: "user", content: "q3" }], now: 3000, maxPapers: 2 });
  assert.equal(Boolean(store.papers["1:P1"]), false);
  assert.equal(Boolean(store.papers["1:P2"]), true);
  assert.equal(Boolean(store.papers["1:P3"]), true);

  // Clearing a paper removes it cleanly
  store = copilot.upsertPersistedPaperHistory(store, "1:P2", { title: "Paper 2", turns: [], now: 4000, maxPapers: 2 });
  assert.equal(Boolean(store.papers["1:P2"]), false);
});

test("one-click config code encodes/decodes cleanly and enforces strict origin & URL validation", () => {
  const token = "msk_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
  const code = copilot.encodeOneClickConfigCode({ serverUrl: "https://mingseek.com/", apiToken: token });
  assert.ok(code.startsWith("mskcfg_"));

  const parsedCode = copilot.parseOneClickConfigInput(code);
  assert.deepEqual(parsedCode, { serverUrl: "https://mingseek.com", apiToken: token, isConfigCode: true });

  const protoUri = `zotero://mingseek/configure?code=${encodeURIComponent(code)}`;
  assert.deepEqual(copilot.parseOneClickConfigInput(protoUri), { serverUrl: "https://mingseek.com", apiToken: token, isConfigCode: true });

  assert.deepEqual(copilot.parseOneClickConfigInput(token), { serverUrl: "", apiToken: token, isConfigCode: false });
  assert.equal(copilot.parseOneClickConfigInput("msk_short"), null);
  assert.equal(copilot.parseOneClickConfigInput("mskcfg_invalid@@@"), null);

  // Origin allowlist check
  assert.equal(copilot.isAllowedLocalConfigureOrigin("https://mingseek.com"), true);
  assert.equal(copilot.isAllowedLocalConfigureOrigin("https://www.mingseek.com"), true);
  assert.equal(copilot.isAllowedLocalConfigureOrigin("http://127.0.0.1:8803"), true);
  assert.equal(copilot.isAllowedLocalConfigureOrigin("http://localhost:5173"), true);
  assert.equal(copilot.isAllowedLocalConfigureOrigin("http://mingseek.com"), false);
  assert.equal(copilot.isAllowedLocalConfigureOrigin("https://mingseek.com.evil.com"), false);
  assert.equal(copilot.isAllowedLocalConfigureOrigin("https://evil.example"), false);
});

test("AI Outline builds anchored prompt, parses JSON & Markdown fallback, persists with history, and exports Note HTML", () => {
  const prompt = copilot.buildAiOutlinePrompt({
    title: "Hybrid Jaya for FJSP",
    totalPages: 14,
    nativeOutline: [
      { level: 1, title: "1. Introduction", page: 1 },
      { level: 2, title: "2.1 Multi-Critical Path", page: 4 },
    ],
  });
  assert.match(prompt, /Hybrid Jaya for FJSP/);
  assert.match(prompt, /1\. Introduction \(第 1 页\)/);
  assert.match(prompt, /2\.1 Multi-Critical Path \(第 4 页\)/);

  const rawJson = [
    "```json",
    "{",
    '  "oneLiner": "提出离散 Jaya + 禁忌搜索混合框架，系统解决多关键路径柔性调度问题。",',
    '  "sections": [',
    '    {"level": 1, "title": "1. 引言与动机", "page": 1, "summary": "指出传统单路径邻域在多关键路径场景下失效。", "keyPoints": ["首次系统界定 MCP 问题"]},',
    '    {"level": 2, "title": "2.1 离散 Jaya 算子", "page": 4, "summary": "针对双向量编码设计 MS/OS 算子与变异概率 $P_m$。", "keyPoints": ["避免早熟收敛"]},',
    "  ]",
    "}",
    "```",
  ].join("\n");

  const parsed = copilot.parseAiOutlineResponse(rawJson);
  assert.ok(parsed);
  assert.match(parsed.oneLiner, /多关键路径/);
  assert.equal(parsed.sections.length, 2);
  assert.equal(parsed.sections[0].page, 1);
  assert.equal(parsed.sections[1].level, 2);
  assert.equal(parsed.sections[1].page, 4);

  const mdFallback = [
    "> **核心贡献**：用自适应策略提速 18%。",
    "## 1. 研究背景 [第1页]",
    "总结现有启发式瓶颈。",
    "### 2.1 核心模型 (P3)",
    "- 引入双层目标函数",
  ].join("\n");
  const parsedMd = copilot.parseAiOutlineResponse(mdFallback);
  assert.ok(parsedMd);
  assert.equal(parsedMd.sections.length, 2);
  assert.equal(parsedMd.sections[0].page, 1);
  assert.equal(parsedMd.sections[1].page, 3);

  let store = copilot.upsertPersistedPaperHistory(null, "1:OUT1", {
    title: "Hybrid Jaya",
    turns: [{ role: "user", content: "hi" }],
    outline: parsed,
    now: 1000,
  });
  store = copilot.upsertPersistedPaperHistory(store, "1:OUT1", { turns: [], now: 2000 });
  const reloaded = copilot.parsePersistedHistoryStore(copilot.serializePersistedHistoryStore(store));
  assert.equal(reloaded.papers["1:OUT1"].turns.length, 0);
  assert.equal(reloaded.papers["1:OUT1"].outline.sections.length, 2);

  const askQ = copilot.buildOutlineAskPrompt(parsed.sections[1]);
  assert.match(askQ, /第 4 页/);
  assert.match(askQ, /2\.1 离散 Jaya 算子/);

  const noteHtml = copilot.buildOutlineNoteHtml({ title: "Hybrid Jaya", modeLabel: "双语精读", outline: parsed });
  assert.match(noteHtml, /AI 大纲：Hybrid Jaya/);
  assert.match(noteHtml, /\[第4页\]/);
  assert.match(noteHtml, /<span class="math">\$P_m\$<\/span>/);
});


test("v0.4.0 AI Outline settings normalization, paragraph-level JSON parsing, depth filtering, and Markdown export", () => {
  const norm = copilot.normalizeOutlineSettings({
    activePresetId: "missing-id",
    presets: [{ id: "custom1", name: "精炼", prompt: "每段不超过50字" }],
    maxDepth: 2,
    translateTitles: false,
    autoSaveNote: true,
    fontSize: 22,
  });
  assert.equal(norm.activePresetId, "custom1");
  assert.equal(norm.maxDepth, 2);
  assert.equal(norm.translateTitles, false);
  assert.equal(norm.autoSaveNote, true);
  assert.equal(norm.fontSize, 18);

  const prompt = copilot.buildAiOutlinePrompt({
    title: "Ultrasound Imaging",
    nativeOutline: [
      { level: 1, title: "1. Introduction", page: 1 },
      { level: 1, title: "4. Discussion", page: 12 },
    ],
    totalPages: 18,
    settings: norm,
    pageRange: { start: 1, end: 5 },
  });
  assert.ok(prompt.includes("每段不超过50字"));
  assert.ok(prompt.includes("第 1 页至第 5 页"));
  assert.ok(prompt.includes("1. Introduction"));
  assert.ok(!prompt.includes("4. Discussion"));
  assert.ok(prompt.includes("不强行翻译标题"));

  const parsed = copilot.parseAiOutlineResponse(
    "```json\n" +
    JSON.stringify({
      oneLiner: "提出定量超声成像方法。",
      sections: [
        {
          level: 1,
          title: "摘要",
          page: 1,
          paragraphs: [
            { text: "介绍了标准化定量超声成像（SQUI）方法。", page: 1 },
            { text: "证实了其在软骨再生无损分析中的潜力 $R^2=0.96$。", page: 1 },
          ],
        },
        {
          level: 2,
          title: "2.1. 干细胞分离",
          page: 4,
          paragraphs: [{ text: "详细描述了 hADSCs 的分离与培养流程。", page: 4 }],
        },
        {
          level: 3,
          title: "2.1.1 试剂清单",
          page: 5,
          paragraphs: [{ text: "列出试剂来源。", page: 5 }],
        },
      ],
    }) +
    "\n```"
  );
  assert.equal(parsed.sections.length, 3);
  assert.equal(parsed.sections[0].paragraphs.length, 2);
  assert.equal(parsed.sections[0].paragraphs[1].page, 1);

  const l2Only = copilot.filterOutlineSectionsByDepth(parsed.sections, 2);
  assert.equal(l2Only.length, 2);

  const md = copilot.buildOutlinePlainMarkdown({ title: "SQUI", outline: parsed });
  assert.ok(md.includes("## 摘要 [第1页]"));
  assert.ok(md.includes("- 介绍了标准化定量超声成像（SQUI）方法。"));

  const noteHtml = copilot.buildOutlineNoteHtml({ title: "SQUI", outline: parsed });
  assert.ok(noteHtml.includes("介绍了标准化定量超声成像"));
  assert.ok(noteHtml.includes('<span class="math">$R^2=0.96$</span>'));
});


test("v0.4.1 AI Outline repairs unescaped JSON LaTeX backslashes and converts bare formulas cleanly without false positives", () => {
  // 1) Raw LLM JSON with unescaped \max, \{, \}, \frac, \text, \beta
  const rawJson = '```json\n{"oneLiner":"最小化 $C_{\\max} = \\max\\{C_{O_{ij}}\\}$","sections":[{"level":1,"title":"1. 模型","page":1,"paragraphs":[{"text":"目标函数为 $\\frac{\\beta}{\\text{total}} + \\rho_i$","page":1}]}]}\n```';
  // Simulate LLM writing SINGLE backslashes inside JSON (would fail standard JSON.parse or corrupt \f/\t/\b/\r!)
  const singleSlashRaw = '```json\n{"oneLiner":"最小化 $C_{\\max} = \\max\\{C_{O_{ij}}\\}$","sections":[{"level":1,"title":"1. 模型","page":1,"paragraphs":[{"text":"目标函数为 $\\frac{\\beta}{\\text{total}} + \\rho_i$","page":1}]}]}\n```'.replace(/\\\\/g, "\\");
  const parsed = copilot.parseAiOutlineResponse(singleSlashRaw);
  assert.ok(parsed && parsed.sections.length === 1);
  assert.ok(parsed.oneLiner.includes("\\max"));
  assert.ok(parsed.sections[0].paragraphs[0].text.includes("\\frac"));
  assert.ok(parsed.sections[0].paragraphs[0].text.includes("\\text{total}"));
  assert.ok(parsed.sections[0].paragraphs[0].text.includes("\\beta"));
  assert.ok(parsed.sections[0].paragraphs[0].text.includes("\\rho_i"));
  assert.ok(!parsed.sections[0].paragraphs[0].text.includes("\f"));
  assert.ok(!parsed.sections[0].paragraphs[0].text.includes("\t"));

  // 2) Exact user-reported bare formula from cached outline
  const userCase = "目标：最小化最大完工时间Cmax = max{C_Oij}";
  const norm = copilot.normalizeBareMathInText(userCase);
  assert.ok(norm.includes("$C_{\\max} = \\max\\{C_{Oij}\\}$"), `Got: ${norm}`);
  const toks = copilot.tokenizeInlineMarkdown(norm);
  const mathTok = toks.find((t) => t.type === "math_inline");
  assert.ok(mathTok, "Expected math_inline token");
  const ast = copilot.parseLatexToMathAst(mathTok.latex);
  assert.equal(ast.tag, "math");
  assert.ok(JSON.stringify(ast).includes('"tag":"msub"'));

  // 3) Standalone bare math terms
  assert.ok(copilot.normalizeBareMathInText("复杂度 O(N^2) 与指标 R^2 = 0.94 和工序 O_{ij} 与 T_k").includes("$O(N^2)$"));
  assert.ok(copilot.normalizeBareMathInText("指标 R^2 = 0.94").includes("$R^2 = 0.94$"));
  assert.ok(copilot.normalizeBareMathInText("工序 O_ij 的完工时间").includes("$O_{ij}$"));

  // 4) Zero false positives on snake_case identifiers, URLs, code, normal prose, existing $...$
  const safe1 = "配置 api_token 与 snake_case_var 访问 https://example.com/a_b?x=1 （版本 v0.4.1）";
  assert.equal(copilot.normalizeBareMathInText(safe1), safe1);
  const safe2 = "FJSP因工序可选机器而比经典JSP更贴近现代制造，提出混合Jaya+TS算法。";
  assert.equal(copilot.normalizeBareMathInText(safe2), safe2);
  const safe3 = "已有公式 $C_{\\max}$ 与代码 `C_Oij` 不重复包裹";
  assert.equal(copilot.normalizeBareMathInText(safe3), safe3);

  // 5) Note HTML builder also converts bare formulas into native Zotero math tags
  const noteHtml = copilot.buildOutlineNoteHtml({
    title: "FJSP",
    outline: { sections: [{ level: 1, title: "1. 引言", page: 1, paragraphs: [{ text: userCase, page: 1 }] }] },
  });
  assert.ok(noteHtml.includes('<span class="math">$C_{\\max} = \\max\\{C_{Oij}\\}$</span>'));
});


test("v0.5.0 buildMultiPaperContext packs up to 15 papers within strict backend 32K/2K/300 limits and prioritizes cached AI Outline", () => {
  const papers = Array.from({ length: 18 }, (_, i) => ({
    canonicalKey: i === 1 ? "1:P0" : `1:P${i}`, // duplicate test on i=1
    itemKey: `KEY${i}`,
    libraryID: 1,
    itemID: 100 + i,
    title: `Paper Number ${i} on Multi-Objective Optimization and Deep Learning Architecture`,
    shortLabel: `Author${i} 等, ${2020 + (i % 6)}`,
    authors: `Author${i}, CoAuthor${i}`,
    year: String(2020 + (i % 6)),
    venue: "IEEE Trans",
    abstractText: `Abstract of paper ${i}. `.repeat(30),
    outline: i === 0 ? {
      oneLiner: "核心提出离散 Jaya 混合搜索框架。",
      sections: [{ level: 1, title: "1. 引言", page: 1, paragraphs: [{ text: "介绍多关键路径瓶颈。", page: 1 }] }],
    } : null,
    fulltext: `--- [第 1 页] ---\nBody content of paper ${i} `.repeat(350),
  }));

  const packed = copilot.buildMultiPaperContext(papers);
  assert.equal(packed.papers.length, 15); // deduplicated + capped at 15
  assert.ok(packed.title.length <= 300);
  assert.ok(packed.metadata.length <= 2000);
  assert.ok(packed.contextText.length <= 32000);
  assert.ok(packed.contextText.includes("[文献1]"));
  assert.ok(packed.contextText.includes("[文献15]"));
  assert.ok(packed.contextText.includes("【AI 结构化大纲】"));
  assert.ok(packed.contextText.includes("核心提出离散 Jaya 混合搜索框架"));
});

test("v0.5.0 cross-paper citations [文献N P#], review Note HTML (with zotero://select links), and multiSessions persistence", () => {
  const toks = copilot.tokenizeInlineMarkdown("相较于 [文献1]，方法 [文献2 P5] 在指标 $R^2$ 上更高 [文献3 第7页]。");
  const pcites = toks.filter((t) => t.type === "paper_cite");
  assert.equal(pcites.length, 3);
  assert.deepEqual({ i: pcites[0].paperIndex, p: pcites[0].page }, { i: 1, p: 0 });
  assert.deepEqual({ i: pcites[1].paperIndex, p: pcites[1].page }, { i: 2, p: 5 });
  assert.deepEqual({ i: pcites[2].paperIndex, p: pcites[2].page }, { i: 3, p: 7 });

  const samplePapers = [
    { canonicalKey: "1:A1", itemKey: "ITEMA1", title: "Paper Alpha", shortLabel: "Fan 等, 2021", year: "2021" },
    { canonicalKey: "1:B2", itemKey: "ITEMB2", title: "Paper Beta", shortLabel: "Ruland 等, 2022", year: "2022" },
  ];
  const sampleTurns = [
    { role: "user", content: "生成对比综述表" },
    { role: "assistant", content: "| 文献 | 核心指标 |\n| --- | --- |\n| [文献1] | $C_{\\max}$ |\n| [文献2 P3] | $R^2=0.94$ |" },
  ];

  const html = copilot.buildMultiPaperReviewNoteHtml({
    title: "调度与超声综述",
    papers: samplePapers,
    turns: sampleTurns,
  });
  assert.ok(html.includes('href="zotero://select/library/items/ITEMA1"'));
  assert.ok(html.includes('href="zotero://select/library/items/ITEMB2"'));
  assert.ok(html.includes("<table"));
  assert.ok(html.includes('<span class="math">$C_{\\max}$</span>'));

  const md = copilot.buildMultiPaperPlainMarkdown({
    title: "调度与超声综述",
    papers: samplePapers,
    turns: sampleTurns,
  });
  assert.ok(md.includes("- [文献1] Paper Alpha (2021)"));
  assert.ok(md.includes("| [文献2 P3] | $R^2=0.94$ |"));

  // Persist multiSessions alongside single-paper history without losing papers
  let store = copilot.upsertPersistedPaperHistory(null, "1:A1", {
    title: "Paper Alpha",
    turns: [{ role: "user", content: "q" }, { role: "assistant", content: "a" }],
  });
  store = copilot.upsertPersistedMultiSession(store, "ms-1", {
    title: "调度与超声综述",
    papers: samplePapers,
    turns: sampleTurns,
  });
  const reloaded = copilot.parsePersistedHistoryStore(copilot.serializePersistedHistoryStore(store));
  assert.ok(reloaded.papers["1:A1"]);
  assert.ok(reloaded.multiSessions["ms-1"]);
  assert.equal(reloaded.multiSessions["ms-1"].papers.length, 2);
  assert.equal(reloaded.multiSessions["ms-1"].turns.length, 2);

  const afterDel = copilot.deletePersistedMultiSession(reloaded, "ms-1");
  assert.equal(afterDel.multiSessions?.["ms-1"], undefined);
  assert.ok(afterDel.papers["1:A1"]);
});


test("v0.5.1 filterLibraryItemsForPicker filters multi-keyword queries across title/author/year/venue/tags and prioritizes selected + outlined papers", () => {
  const pool = [
    { canonicalKey: "1:A1", title: "Hybrid Jaya and Tabu Search for DFJSP", authors: "Fan, Li", year: "2021", venue: "Applied Soft Computing", tags: ["scheduling"], hasPdf: true, hasOutline: true },
    { canonicalKey: "1:B2", title: "Deep Reinforcement Learning for Dynamic FJSP", authors: "Luo, Wang", year: "2022", venue: "IEEE TII", tags: ["drl"], hasPdf: true, hasOutline: false },
    { canonicalKey: "1:C3", title: "Quantitative Ultrasound Imaging of Cartilage", authors: "Ruland", year: "2022", venue: "Acta Materialia", tags: ["ultrasound"], hasPdf: true, hasOutline: false },
  ];

  // Multi-keyword AND match (author + year)
  const q1 = copilot.filterLibraryItemsForPicker(pool, { query: "luo 2022" });
  assert.equal(q1.length, 1);
  assert.equal(q1[0].canonicalKey, "1:B2");

  // Tag match
  const q2 = copilot.filterLibraryItemsForPicker(pool, { query: "ultrasound" });
  assert.equal(q2.length, 1);
  assert.equal(q2[0].canonicalKey, "1:C3");

  // SelectedOnly filter
  const sel = copilot.filterLibraryItemsForPicker(pool, { selectedKeys: new Set(["1:A1", "1:C3"]), selectedOnly: true });
  assert.equal(sel.length, 2);
  assert.equal(sel[0].canonicalKey, "1:A1"); // hasOutline + selected ranks first

  // Limit cap
  const capped = copilot.filterLibraryItemsForPicker(pool, { limit: 2 });
  assert.equal(capped.length, 2);
});

test("v0.5.3 static integrity: every this.method() and copilotMod.method() call in mingseek.js exists", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const msSrc = fs.readFileSync(path.join(dir, "../content/mingseek.js"), "utf8");
  const defs = new Set();
  for (const m of msSrc.matchAll(/^\s+(?:async\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/gm)) {
    defs.add(m[1]);
  }
  const missingThis = [];
  for (const m of msSrc.matchAll(/\bthis\.([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)) {
    if (!defs.has(m[1])) missingThis.push(m[1]);
  }
  assert.deepEqual([...new Set(missingThis)], []);

  const missingCopilot = [];
  for (const m of msSrc.matchAll(/(?:copilotMod|this\._copilotModule)\.([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)) {
    if (typeof copilot[m[1]] !== "function") missingCopilot.push(m[1]);
  }
  assert.deepEqual([...new Set(missingCopilot)], []);
});

test("v0.6.0 ordered lists separated by paragraphs preserve exact start indices in blocks and Note HTML", () => {
  const md = [
    "1. **共同脉络**：全局搜索与局部强化。",
    "",
    "说明段落一。",
    "",
    "2. **核心差异一**：问题域扩展。",
    "",
    "说明段落二。",
    "",
    "3. **核心差异二**：评价方式不同。",
  ].join("\n");
  const blocks = copilot.parseMarkdownBlocks(md);
  const ols = blocks.filter((b) => b.type === "ol");
  assert.equal(ols.length, 3);
  assert.equal(ols[0].start, undefined);
  assert.equal(ols[1].start, 2);
  assert.equal(ols[2].start, 3);

  const html = copilot.renderMarkdownToHtml(md);
  assert.ok(html.includes("<ol><li>"));
  assert.ok(html.includes('<ol start="2"><li>'));
  assert.ok(html.includes('<ol start="3"><li>'));
});

test("v0.6.0 context capsules (annotations/notes/clipboard), Library Radar 120-paper packer, citation extraction, rect clamping & general history", () => {
  // 1. HTML stripping + extras formatting
  const plainNote = copilot.stripNoteHtmlToText("<div><h2>精读</h2><p>效果提升 &gt; 12% &amp; 收敛更快</p></div>");
  assert.ok(plainNote.includes("精读"));
  assert.ok(plainNote.includes("效果提升 > 12% & 收敛更快"));

  const extras = copilot.formatAnnotationsAndNotesExtras({
    annotations: [
      { paperLabel: "Fan, 2021", page: 4, text: "hybrid Jaya achieves optimal makespan", comment: "重点方法对比" },
    ],
    notes: [{ paperLabel: "Fan, 2021", html: "<p>我的复现笔记：参数 N=100</p>" }],
    clipboardText: "Please polish this paragraph for IEEE TII.",
    maxChars: 3000,
  });
  assert.ok(extras.includes("用户附带的剪贴板文本"));
  assert.ok(extras.includes("高亮与批注"));
  assert.ok(extras.includes("第4页"));
  assert.ok(extras.includes("Zotero 子笔记"));
  assert.ok(extras.length <= 3000);

  // 2. Library Radar packer for 120 papers strictly respects backend 32K / 2K / 300 limits
  const many = Array.from({ length: 120 }, (_, i) => ({
    canonicalKey: `1:R${i + 1}`,
    itemKey: `R${i + 1}`,
    title: `Scheduling Optimization Study #${i + 1} with Reinforcement Learning`,
    shortLabel: `Author${i + 1}, ${2018 + (i % 8)}`,
    authors: `Author${i + 1}, CoAuthor${i + 1}`,
    year: String(2018 + (i % 8)),
    venue: "Applied Soft Computing",
    tags: ["FJSP", "DRL"],
    abstractText: "This paper studies flexible job shop scheduling under dynamic arrivals. ".repeat(6),
  }));
  const radar = copilot.buildLibraryRadarContext(many, { collectionName: "FJSP", maxItems: 120 });
  assert.equal(radar.papers.length, 120);
  assert.ok(radar.title.length <= 300);
  assert.ok(radar.metadata.length <= 2000);
  assert.ok(radar.contextText.length <= 31500);
  assert.ok(radar.contextText.includes("[文献1]"));
  assert.ok(radar.contextText.includes("[文献120]"));

  // 3. Extract cited paper indices deduplicated in order
  const cited = copilot.extractCitedPaperIndices("推荐 [文献3]、[文献12 P4] 与 [文献3] 还有 [文献999] 和 [文献7]。", 120);
  assert.deepEqual(cited, [3, 12, 7]);

  // 4. Studio rect clamping keeps window strictly below OS titlebar (top >= 46) and inside shrunk viewport
  const rect = copilot.parseStudioRect(JSON.stringify({ left: 5000, top: -200, width: 300, height: 200 }), { viewportW: 1280, viewportH: 800 });
  assert.ok(rect.width >= 460 && rect.height >= 360);
  assert.ok(rect.top >= 74 && rect.left + rect.width <= 1280 - 12);
  const shrunk = copilot.parseStudioRect(JSON.stringify({ left: 20, top: 44, width: 1850, height: 950 }), { viewportW: 960, viewportH: 640 });
  assert.ok(shrunk.width <= 960 - 24 && shrunk.height <= 640 - 74 - 16 && shrunk.top >= 74);

  // 5. General chat history persistence & empty omission
  const emptyStore = copilot.parsePersistedHistoryStore("");
  assert.equal("generalTurns" in emptyStore, false);
  const s1 = copilot.upsertPersistedGeneralHistory(emptyStore, [
    { role: "user", content: "润色这段摘要" },
    { role: "assistant", content: "Here is the polished abstract." },
  ]);
  const reparsed = copilot.parsePersistedHistoryStore(copilot.serializePersistedHistoryStore(s1));
  assert.equal(reparsed.generalTurns.length, 2);
  const cleared = copilot.upsertPersistedGeneralHistory(reparsed, []);
  assert.equal("generalTurns" in cleared, false);
});

test("v0.6.4 backtick-wrapped, full-width, and grouped paper/page citations tokenize as clickable badges", () => {
  const toks1 = copilot.tokenizeInlineMarkdown("选出 `[文献3]`、`[文献4 P2]`、与 `[第5页]` 以及代码 `foo()`");
  assert.ok(toks1.some((t) => t.type === "paper_cite" && t.paperIndex === 3 && t.page === 0));
  assert.ok(toks1.some((t) => t.type === "paper_cite" && t.paperIndex === 4 && t.page === 2));
  assert.ok(toks1.some((t) => t.type === "cite" && t.page === 5));
  assert.ok(toks1.some((t) => t.type === "code" && t.text === "foo()"));

  const toks2 = copilot.tokenizeInlineMarkdown("参考 【文献2】 和 [文献1、文献5]");
  const paperIds = toks2.filter((t) => t.type === "paper_cite").map((t) => t.paperIndex);
  assert.deepEqual(paperIds, [2, 1, 5]);

  const cited = copilot.extractCitedPaperIndices("含 `[文献3]`、【文献2】、[文献1、文献5]", 10);
  assert.deepEqual(cited, [3, 2, 1, 5]);
});


test("v0.7.3 dual-layer SSE timeouts (connect 30s / idle 90s), chunk timer reset, and user abort separation", async () => {
  const apiMod = require("../content/api.js");
  assert.equal(apiMod.DEFAULT_SSE_CONNECT_TIMEOUT_MS, 30000);
  assert.equal(apiMod.DEFAULT_SSE_IDLE_TIMEOUT_MS, 90000);
  assert.equal(copilot.DEFAULT_SSE_IDLE_TIMEOUT_MS, 90000);

  // 1. Layer 1: Connect / HTTP response-header timeout aborts request and does NOT fallback to text-chat
  let connectFetchCalls = 0;
  let connectSignalAborted = false;
  const connectClient = new MingSeekApiClient({
    serverUrl: "https://mingseek.example",
    apiToken: "msk_timeout_test_token_123456",
    sseConnectTimeoutMs: 55,
    sseIdleTimeoutMs: 250,
    fetchImpl: (_url, opts) => {
      connectFetchCalls += 1;
      return new Promise((_resolve, reject) => {
        if (opts && opts.signal) {
          opts.signal.addEventListener("abort", () => {
            connectSignalAborted = true;
            const e = new Error("Aborted");
            e.name = "AbortError";
            reject(e);
          }, { once: true });
        }
      });
    },
  });
  await assert.rejects(
    () => connectClient.streamDualChannelCopilotChat({ jobId: "job-hung-connect", question: "解释选区" }),
    (err) => err && err.code === "MINGSEEK_CONNECT_TIMEOUT" && err.isTimeout === true && err.timeoutStage === "connect" && err.message.includes("连接明识服务器超时")
  );
  assert.equal(connectFetchCalls, 1);
  assert.equal(connectSignalAborted, true);

  // 2. Layer 2: Connected HTTP 200 but silent stream hits idle timeout and aborts underlying request
  let idleSignalAborted = false;
  const idleClient = new MingSeekApiClient({
    serverUrl: "https://mingseek.example",
    apiToken: "msk_timeout_test_token_123456",
    sseConnectTimeoutMs: 250,
    sseIdleTimeoutMs: 55,
    fetchImpl: (_url, opts) => {
      if (opts && opts.signal) {
        opts.signal.addEventListener("abort", () => { idleSignalAborted = true; }, { once: true });
      }
      const stream = new ReadableStream({
        start() {
          // Intentionally emit nothing
        },
      });
      return Promise.resolve(new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } }));
    },
  });
  await assert.rejects(
    () => idleClient.streamTextCopilotChat({ question: "静默卡住测试" }),
    (err) => err && err.code === "MINGSEEK_IDLE_TIMEOUT" && err.isTimeout === true && err.timeoutStage === "idle" && err.message === "模型响应超时"
  );
  assert.equal(idleSignalAborted, true);

  // 3. Active stream with multiple spaced chunks resets idle timer (total > idleTimeoutMs succeeds!)
  const enc = new TextEncoder();
  const activeClient = new MingSeekApiClient({
    serverUrl: "https://mingseek.example",
    apiToken: "msk_timeout_test_token_123456",
    sseConnectTimeoutMs: 250,
    sseIdleTimeoutMs: 80,
    fetchImpl: () => {
      const stream = new ReadableStream({
        start(controller) {
          const chunks = [
            'data: {"type":"reasoning","text":"思"}\n\n',
            'data: {"type":"delta","text":"第一段"}\n\n',
            'data: {"type":"delta","text":"第二段"}\n\n',
            'data: {"type":"done","model":"deepseek-flash"}\n\n',
          ];
          chunks.forEach((c, idx) => {
            setTimeout(() => {
              controller.enqueue(enc.encode(c));
              if (idx === chunks.length - 1) controller.close();
            }, (idx + 1) * 35);
          });
        },
      });
      return Promise.resolve(new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } }));
    },
  });
  const okRes = await activeClient.streamTextCopilotChat({ question: "正常分片流" });
  assert.equal(okRes.text, "第一段第二段");
  assert.equal(okRes.reasoning, "思");
  assert.equal(okRes.doneEvent && okRes.doneEvent.model, "deepseek-flash");

  // 4. Mid-stream stall triggers idle timeout after partial delta
  let partialSeen = "";
  const midStallClient = new MingSeekApiClient({
    serverUrl: "https://mingseek.example",
    apiToken: "msk_timeout_test_token_123456",
    sseConnectTimeoutMs: 250,
    sseIdleTimeoutMs: 55,
    fetchImpl: () => {
      const stream = new ReadableStream({
        start(controller) {
          setTimeout(() => {
            controller.enqueue(enc.encode('data: {"type":"delta","text":"前半段输出"}\n\n'));
          }, 10);
        },
      });
      return Promise.resolve(new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } }));
    },
  });
  await assert.rejects(
    () => midStallClient.streamTextCopilotChat({
      question: "半途卡住",
      onDelta: (_p, full) => { partialSeen = full; },
    }),
    (err) => err && err.code === "MINGSEEK_IDLE_TIMEOUT" && err.isTimeout === true
  );
  assert.equal(partialSeen, "前半段输出");

  // 5. External user AbortController.abort() yields AbortError with !isTimeout (never misclassified as timeout)
  const userAc = new AbortController();
  const abortClient = new MingSeekApiClient({
    serverUrl: "https://mingseek.example",
    apiToken: "msk_timeout_test_token_123456",
    sseConnectTimeoutMs: 300,
    sseIdleTimeoutMs: 300,
    fetchImpl: (_url, opts) => new Promise((_resolve, reject) => {
      if (opts && opts.signal) {
        opts.signal.addEventListener("abort", () => {
          const e = new Error("Aborted by user");
          e.name = "AbortError";
          reject(e);
        }, { once: true });
      }
    }),
  });
  setTimeout(() => userAc.abort(), 20);
  await assert.rejects(
    () => abortClient.streamTextCopilotChat({ question: "用户手动停止", signal: userAc.signal }),
    (err) => err && err.name === "AbortError" && !err.isTimeout
  );
});


test("v0.8.0 AI Auto-Annotate prompt, JSON parser, fuzzy PDF text-to-rects matcher (EN & CJK), and persistence", () => {
  // 1. Prompt respects language hint & category list
  const pEn = copilot.buildAutoAnnotatePrompt({ title: "Hybrid Jaya FJSP", totalPages: 14, targetPdfLang: "en", maxHighlights: 6 });
  assert.ok(pEn.includes("英文原版"));
  assert.ok(pEn.includes("Hybrid Jaya FJSP"));
  const pZh = copilot.buildAutoAnnotatePrompt({ title: "混合Jaya", totalPages: 14, targetPdfLang: "zh" });
  assert.ok(pZh.includes("中文版本"));

  // 2. Resilient JSON parser handles fenced JSON + LaTeX backslashes + clamps pages & score
  const rawResp = `<think>分析中...</think>
\`\`\`json
{
  "evaluation": {
    "score": 8.7,
    "one_liner": "提出基于多关键路径的混合 Jaya 算法，有效突破 FJSP 局部最优。",
    "strengths": ["结合禁忌搜索处理多条关键路径", "在 6 组真实工厂规模算例验证扩展性"],
    "weaknesses": ["未考虑机器突发故障的动态重调度"],
    "reading_advice": "重点精读第 4-6 页算法设计与第 11 页案例研究。"
  },
  "highlights": [
    { "category": "problem", "page": 1, "quote": "multiple critical paths are a major obstacle to metaheuristics", "comment": "指出核心瓶颈：多条关键路径导致单路径邻域搜索失效。" },
    { "category": "method", "page": 99, "quote": "hybrid Jaya algorithm with tabu search", "comment": "核心公式 $\\\\min C_{\\\\max}$ 通过增量估计加速。" },
    { "category": "method", "page": 2, "quote": "hybrid Jaya algorithm with tabu search", "comment": "重复项应被去重" }
  ]
}
\`\`\``;
  const parsed = copilot.parseAutoAnnotateResponse(rawResp, { totalPages: 14 });
  assert.ok(parsed);
  assert.equal(parsed.evaluation.score, 8.7);
  assert.equal(parsed.evaluation.strengths.length, 2);
  assert.equal(parsed.highlights.length, 2); // duplicate quote removed
  assert.equal(parsed.highlights[0].color, "#ff6666");
  assert.equal(parsed.highlights[1].page, 14); // clamped from 99 to 14
  assert.equal(parsed.highlights[1].color, "#2ea8e5");

  // 3. Fuzzy PDF.js text-to-rects matcher (English multi-line + line-end hyphenation + proportional clipping)
  const enItems = [
    { str: "In practice, multi-", transform: [10, 0, 0, 10, 72, 700], width: 110, height: 10, hasEOL: true },
    { str: "ple critical paths are a major", transform: [10, 0, 0, 10, 72, 684], width: 170, height: 10, hasEOL: true },
    { str: "obstacle to metaheuristics in FJSP.", transform: [10, 0, 0, 10, 72, 668], width: 190, height: 10, hasEOL: true },
  ];
  const mEn = copilot.matchQuoteToPdfTextItems("multiple critical paths are a major obstacle to metaheuristics", enItems, { pageIndex: 2 });
  assert.ok(mEn, "Expected English hyphenated multi-line match");
  assert.equal(mEn.rects.length, 3); // 3 merged visual lines
  assert.ok(mEn.rects[0][0] > 100); // clipped proportionally to start at "multi-" instead of "In practice"
  assert.ok(mEn.rects[2][2] < 245); // clipped proportionally before " in FJSP."
  assert.ok(mEn.sortIndex.startsWith("00002|"));

  // 4. CJK split-char PDF.js items match cleanly & merge same-line rects
  const zhItems = [
    { str: "然而，", transform: [11, 0, 0, 11, 60, 500], width: 33, height: 11, hasEOL: false },
    { str: "在实际中，", transform: [11, 0, 0, 11, 93, 500], width: 55, height: 11, hasEOL: false },
    { str: "企业通常同时接收多个", transform: [11, 0, 0, 11, 148, 500], width: 110, height: 11, hasEOL: true },
    { str: "最终产品的订单。", transform: [11, 0, 0, 11, 60, 482], width: 88, height: 11, hasEOL: true },
  ];
  const mZh = copilot.matchQuoteToPdfTextItems("在实际中，企业通常同时接收多个最终产品的订单", zhItems, { pageIndex: 10 });
  assert.ok(mZh, "Expected CJK split-run match");
  assert.equal(mZh.rects.length, 2); // 2 lines merged cleanly!
  assert.ok(mZh.rects[0][0] >= 92 && mZh.rects[0][2] >= 257);

  // 5. Tier 3 fuzzy match still recovers quote with slight OCR/symbol drift
  const mFuzzy = copilot.matchQuoteToPdfTextItems("multiple critical path is major obstacle for metaheuristics", enItems, { pageIndex: 0 });
  assert.ok(mFuzzy && mFuzzy.rects.length >= 1 && mFuzzy.score >= 0.56);

  // 6. Summary Note HTML + Persistence round-trip
  const noteHtml = copilot.buildAutoAnnotateSummaryNoteHtml({
    title: "Hybrid Jaya",
    modeLabel: "双语精读",
    evaluation: parsed.evaluation,
    highlights: parsed.highlights,
  });
  assert.ok(noteHtml.includes("综合评价") && noteHtml.includes("8.7") && noteHtml.includes("#ff6666"));

  const store = copilot.upsertPersistedPaperHistory({}, "1:FAN2021", {
    title: "Hybrid Jaya",
    autoAnnotations: parsed,
  });
  const reloaded = copilot.parsePersistedHistoryStore(copilot.serializePersistedHistoryStore(store));
  assert.ok(reloaded.papers["1:FAN2021"].autoAnnotations);
  assert.equal(reloaded.papers["1:FAN2021"].autoAnnotations.highlights.length, 2);
});

test("v0.8.0 Note AI Writing presets/context/HTML and Batch Job Queue helpers", () => {
  assert.ok(copilot.NOTE_WRITING_PRESETS.length >= 5);
  const ctx = copilot.buildNoteWritingContext({
    noteTitle: "FJSP 综述草稿",
    noteText: "现有研究主要集中在静态调度问题，较少考虑多条关键路径。",
    selectedText: "较少考虑多条关键路径",
    parentPaperTitle: "Hybrid Jaya Algorithm",
  });
  assert.ok(ctx.title.includes("FJSP 综述草稿"));
  assert.ok(ctx.metadata.includes("Hybrid Jaya Algorithm"));
  assert.equal(ctx.selectedText, "较少考虑多条关键路径");
  const html = copilot.buildNoteInsertHtml("```markdown\n**核心结论**：算法显著降低了完工时间。\n```");
  assert.ok(html.includes("<strong>核心结论</strong>"));
  assert.ok(!html.includes("```"));

  const q = copilot.createBatchJobQueue(
    [
      { canonicalKey: "1:A", title: "Paper A", shortLabel: "A, 2021" },
      { canonicalKey: "1:B", title: "Paper B", shortLabel: "B, 2022" },
      { canonicalKey: "1:A", title: "Paper A dup", shortLabel: "A, 2021" },
    ],
    { taskTypes: ["annotate", "outline", "invalid"], skipExisting: true }
  );
  assert.equal(q.items.length, 2); // deduplicated
  assert.deepEqual(q.taskTypes, ["annotate", "outline"]);
  q.items[0].status = "done";
  q.items[1].status = "error";
  const prog = copilot.summarizeBatchProgress(q);
  assert.equal(prog.total, 2);
  assert.equal(prog.done, 1);
  assert.equal(prog.error, 1);
  assert.equal(prog.percent, 100);
});


test("v0.8.1 matchQuoteToZoteroChars handles CJK compatibility ideographs (NFKC) and multi-line native inlineRects", () => {
  // Real Source Han Serif CN compatibility ideographs from MingSeek translated PDFs (U+FA08 行, U+F967 不, U+F9BA 了)
  const line1 = "然而，现有文献中没有关于多条关键路径的进一步讨论，";
  const line2 = "并且需要对其进\uFA08深入调查。此外\uF967常见也给出\uF9BA说明。";
  const chars = [];
  const pushLine = (str, y1, y2) => {
    let x = 630;
    for (let i = 0; i < str.length; i += 1) {
      chars.push({
        c: str[i],
        rect: [x, y1, x + 8, y2],
        inlineRect: [x, y1, x + 8, y2],
        spaceAfter: false,
        lineBreakAfter: i === str.length - 1,
        paragraphBreakAfter: false,
        ignorable: false,
        rotation: 0,
      });
      x += 8;
    }
  };
  pushLine(line1, 520, 531);
  pushLine(line2, 506, 517);

  const m = copilot.matchQuoteToZoteroChars(
    "然而，现有文献中没有关于多条关键路径的进一步讨论，并且需要对其进行深入调查。",
    chars,
    { pageIndex: 1 }
  );
  assert.ok(m, "NFKC compatibility ideograph quote should match Zotero native chars");
  assert.ok(m.matchMode === "zotero_exact" || m.matchMode === "zotero_compact", `unexpected matchMode: ${m.matchMode}`);
  assert.equal(m.rects.length, 2, "should produce 2 exact visual line rects");
  assert.equal(m.rects[0][1], 520);
  assert.equal(m.rects[1][1], 506);
  assert.ok(m.sortIndex.startsWith("00001|"));
});

test("v0.8.1 matchQuoteToZoteroChars supports clause/anchor fallback for slight AI parenthetical additions", () => {
  const line1 = "此外，虽然不常见，但多条关键路径情况也会出现在一些困难的作业车间调度问题实例中，并阻碍进一步优化。";
  const chars = [...line1].map((c, idx) => ({
    c,
    rect: [900 + idx * 7, 360, 907 + idx * 7, 370],
    inlineRect: [900 + idx * 7, 360, 907 + idx * 7, 370],
    spaceAfter: false,
    lineBreakAfter: idx === line1.length - 1,
    ignorable: false,
  }));
  const m = copilot.matchQuoteToZoteroChars(
    "虽然不常见，但多条关键路径（MCP）情况也可能出现在某些困难的作业车间调度问题（JSP）实例中，并阻碍进一步优化。",
    chars,
    { pageIndex: 12 }
  );
  assert.ok(m, "quote with extra (MCP)/(JSP) parentheticals should match via anchor/clause/fuzzy");
  assert.ok(m.rects.length >= 1);
  assert.ok(m.rects[0][0] >= 900);
});

test("v0.8.1 matchQuoteToPdfTextItems handles NFKC compat chars, zero-width CJK runs, and LaTeX-stripped formula quotes", () => {
  const items = [
    {
      str: "需要对其进\uFA08深入调查，\uF967同方案给出\uF9BA对比。",
      width: 0, // some PDF.js CJK font runs report width === 0
      height: 10,
      hasEOL: true,
      transform: [10, 0, 0, 10, 640, 400],
    },
    {
      str: "i = r1Xi + r2Xbest + r3Xworst + r4Xrandom",
      width: 210,
      height: 10,
      hasEOL: true,
      transform: [10, 0, 0, 10, 306, 270],
    },
  ];
  const m1 = copilot.matchQuoteToPdfTextItems("需要对其进行深入调查，不同方案给出了对比。", items, { pageIndex: 1, viewBox: [0, 0, 1190, 794] });
  assert.ok(m1, "NFKC + width===0 CJK item should still match and estimate rect width");
  assert.equal(m1.rects.length, 1);
  assert.ok(m1.rects[0][2] > m1.rects[0][0] + 50);

  const m2 = copilot.matchQuoteToPdfTextItems(
    "X^{\\prime}_{i}=r_{1}X_{i}+r_{2}X_{best}+r_{3}X_{worst}+r_{4}X_{random}",
    items,
    { pageIndex: 3, viewBox: [0, 0, 1190, 794] }
  );
  assert.ok(m2, "LaTeX formula quote should still match plain PDF text layer");
  assert.equal(m2.rects.length, 1);
});

test("v0.8.1 buildAutoAnnotatePrompt supports bilingual PDFs and forbids LaTeX formula source in quote", () => {
  const p = copilot.buildAutoAnnotatePrompt({
    title: "Hybrid Jaya FJSP",
    totalPages: 14,
    targetPdfLang: "bilingual",
  });
  assert.match(p, /中英对照版/);
  assert.match(p, /严禁把数学公式转写为 LaTeX 源码/);
});


test("v0.8.1 mingseek.js Xray unwrapping & native Zotero chars guardrails are wired on every PDF read path", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  assert.match(msSrc, /function waiveXray\(/);
  assert.match(msSrc, /function clonePlainZoteroChars\(/);
  assert.match(msSrc, /function clonePlainPdfTextItems\(/);
  assert.match(msSrc, /docData\.ensurePage\(pageIndex\)/);
  assert.match(msSrc, /waiveXray\(await pdfDoc\.getPage\(/);
  assert.match(msSrc, /waiveXray\(await rawPage\.getTextContent\(\)\)/);
  assert.match(msSrc, /copilotMod\.matchQuoteToZoteroChars\(/);
  assert.match(msSrc, /_extractPaginatedTextForAutoAnnotate\(/);
  // Ensure no raw unwaived `const page = await pdfDoc.getPage(` remains anywhere in mingseek.js
  assert.equal(/const page = await pdfDoc\.getPage\(/.test(msSrc), false, "unwaived pdfDoc.getPage must not exist");
});


test("v0.8.2 left outline survives React sidebar unmount/remount, uses chrome MutationObserver, and generateAiOutlineForPaper has no undefined usedOpenPdfText", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  // 1. generateAiOutlineForPaper must NOT reference usedOpenPdfText
  const genStart = msSrc.indexOf("async generateAiOutlineForPaper(");
  const genEnd = msSrc.indexOf("async openLeftOutlineForItem(");
  assert.ok(genStart > 0 && genEnd > genStart, "locate generateAiOutlineForPaper bounds");
  const genBody = msSrc.slice(genStart, genEnd);
  assert.equal(/\busedOpenPdfText\b/.test(genBody), false, "generateAiOutlineForPaper must not reference usedOpenPdfText");

  // 2. generateAutoAnnotationsForPaper MUST use usedOpenPdfText for modeLabel
  const annStart = msSrc.indexOf("async generateAutoAnnotationsForPaper(");
  const annEnd = msSrc.indexOf("async saveAutoAnnotateSummaryAsNote(");
  assert.ok(annStart > 0 && annEnd > annStart, "locate generateAutoAnnotationsForPaper bounds");
  const annBody = msSrc.slice(annStart, annEnd);
  assert.match(annBody, /let usedOpenPdfText = false;/);
  assert.match(annBody, /parsed\.modeLabel = usedOpenPdfText \?/);

  // 3. _setupReaderLeftOutline must prefer chrome-realm MutationObserver (getWinGlobal) and NOT disconnect on first mount
  const loStart = msSrc.indexOf("    _setupReaderLeftOutline(reader, rDoc) {");
  const loEnd = msSrc.indexOf("    _mountLeftOutlineInDoc(reader, rDoc) {");
  assert.ok(loStart > 0 && loEnd > loStart, "locate _setupReaderLeftOutline bounds");
  const loBody = msSrc.slice(loStart, loEnd);
  assert.match(loBody, /const MO = getWinGlobal\("MutationObserver"/);
  assert.equal(/if \(this\._mountLeftOutlineInDoc\(reader, rDoc\)\)\s*\{\s*try \{ obs\.disconnect\(\)/.test(loBody), false, "observer must stay alive across React sidebar unmount/remount");
  assert.match(loBody, /msLoClickBound/);
});


test("v0.8.3 bilingual comparison PDF prioritizes generated-attachment detection, samples full 24k chars, and enforces jobId->zh language invariant", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  const detStart = msSrc.indexOf("    async _detectTargetPdfLanguage(");
  const detEnd = msSrc.indexOf("    async _extractPaginatedTextForAutoAnnotate(");
  assert.ok(detStart > 0 && detEnd > detStart, "locate _detectTargetPdfLanguage bounds");
  const detBody = msSrc.slice(detStart, detEnd);
  const genIdx = detBody.indexOf("isGeneratedAttachment(attachment)");
  const loadIdx = detBody.indexOf("loadedPdf.getPageData");
  assert.ok(genIdx > 0 && loadIdx > genIdx, "isGeneratedAttachment must run before page sampling");
  assert.match(detBody, /\.slice\(0,\s*24000\)/);
  assert.equal(/\.slice\(0,\s*4000\)/.test(detBody), false, "must not truncate bilingual sample at 4000 chars");

  const annStart = msSrc.indexOf("    async generateAutoAnnotationsForPaper(");
  const annEnd = msSrc.indexOf("    async saveAutoAnnotateSummaryAsNote(");
  assert.ok(annStart > 0 && annEnd > annStart, "locate generateAutoAnnotationsForPaper bounds");
  const annBody = msSrc.slice(annStart, annEnd);
  assert.match(annBody, /let promptTargetLang = effectiveJobId \? "zh" : targetPdfLang;/);
  assert.match(annBody, /targetPdfLang:\s*promptTargetLang/);
});


test("v0.8.4 float resize z-index beats header/dock, Zotero 11 multi-library-tab & multi-window guards exist, and note insert requires visible editor", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  // 1. Float resize handles z-index strictly > header (40) & dock (35) and CSS version bumped
  assert.match(msSrc, /MULTI_STUDIO_CSS_VERSION = "(?:0\.8\.[4-9]|0\.9|0\.1\d|[1-9]\.)/);
  assert.match(msSrc, /\.ms-mp-rsz\s*\{[\s\S]*?z-index:\s*50;/);
  assert.match(msSrc, /\.ms-mp-rsz-se\s*\{[\s\S]*?z-index:\s*55;/);

  // 2. Zotero 11 multi-library-tab & multi-window support
  assert.match(msSrc, /_getActiveItemPaneInWindow\(/);
  assert.match(msSrc, /ZTabs\.isLibraryTab\(sid\)/);
  assert.match(msSrc, /querySelectorAll\("#zotero-items-toolbar, \.zotero-items-toolbar"\)/);
  assert.match(msSrc, /st\.hostWin && hostWin && st\.hostWin !== hostWin/);
});


test("v0.8.5 global shortcut normalization, formatting, matching (Win & Mac), and key capture", () => {
  const {
    DEFAULT_TOGGLE_SHORTCUT,
    normalizeShortcutSpec,
    formatShortcutLabel,
    matchesShortcutEvent,
    formatKeyEventAsShortcut,
  } = copilot;

  assert.equal(DEFAULT_TOGGLE_SHORTCUT, "Ctrl+/");
  assert.equal(normalizeShortcutSpec("ctrl + /"), "Ctrl+/");
  assert.equal(normalizeShortcutSpec("option+m"), "Alt+M");
  assert.equal(normalizeShortcutSpec("cmd + shift + k"), "Meta+Shift+K");
  assert.equal(normalizeShortcutSpec("OFF"), "off");
  assert.equal(normalizeShortcutSpec("none"), "off");
  assert.equal(normalizeShortcutSpec("invalid-single-key"), "Ctrl+/");
  assert.equal(normalizeShortcutSpec("", "Alt+M"), "Alt+M");

  // Platform labels
  assert.equal(formatShortcutLabel("Ctrl+/", { isMac: false }), "Ctrl+/");
  assert.equal(formatShortcutLabel("Ctrl+/", { isMac: true }), "⌘+/");
  assert.equal(formatShortcutLabel("Alt+M", { isMac: true }), "⌥+M");
  assert.equal(formatShortcutLabel("Ctrl+Shift+M", { isMac: true }), "⌘+⇧+M");
  assert.equal(formatShortcutLabel("off", { isMac: true }), "已禁用");

  // Matching on Windows
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }, "Ctrl+/", { isMac: false }),
    true
  );
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: false, altKey: false, shiftKey: false, metaKey: true }, "Ctrl+/", { isMac: false }),
    false
  );
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, repeat: true }, "Ctrl+/", { isMac: false }),
    false
  );
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, isComposing: true }, "Ctrl+/", { isMac: false }),
    false
  );
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }, "off", { isMac: false }),
    false
  );

  // Matching on macOS: Ctrl+/ accepts both Cmd+/ and Ctrl+/, Option+M matches ev.code=KeyM even when ev.key is "µ"
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: false, altKey: false, shiftKey: false, metaKey: true }, "Ctrl+/", { isMac: true }),
    true
  );
  assert.equal(
    matchesShortcutEvent({ key: "/", code: "Slash", ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }, "Ctrl+/", { isMac: true }),
    true
  );
  assert.equal(
    matchesShortcutEvent({ key: "µ", code: "KeyM", ctrlKey: false, altKey: true, shiftKey: false, metaKey: false }, "Alt+M", { isMac: true }),
    true
  );

  // Key capture formatting (including macOS Option key producing dead/non-ASCII char)
  assert.equal(
    formatKeyEventAsShortcut({ key: "k", code: "KeyK", ctrlKey: true, shiftKey: true, altKey: false, metaKey: false }),
    "Ctrl+Shift+K"
  );
  assert.equal(
    formatKeyEventAsShortcut({ key: "µ", code: "KeyM", ctrlKey: false, shiftKey: false, altKey: true, metaKey: false }),
    "Alt+M"
  );
  assert.equal(
    formatKeyEventAsShortcut({ key: "Control", code: "ControlLeft", ctrlKey: true }),
    ""
  );
  assert.equal(
    formatKeyEventAsShortcut({ key: "a", code: "KeyA", ctrlKey: false, altKey: false, metaKey: false }),
    ""
  );
});


test("v0.8.5 custom prompts in PDF selection popup preserve flag and enforce 4-item cap", () => {
  const {
    MAX_POPUP_CUSTOM_PROMPTS,
    parseCustomPrompts,
    upsertCustomPrompt,
    toggleCustomPromptInPopup,
    getSelectionPopupCustomPrompts,
  } = copilot;

  assert.equal(MAX_POPUP_CUSTOM_PROMPTS, 4);

  let list = parseCustomPrompts(JSON.stringify([
    { id: "p1", label: "提炼公式", prompt: "解释公式", contextType: "full", showInSelectionPopup: true },
    { id: "p2", label: "找局限", prompt: "找局限", contextType: "full", showInSelectionPopup: false },
  ]));
  assert.equal(list[0].showInSelectionPopup, true);
  assert.equal(list[1].showInSelectionPopup, false);

  // upsert preserves showInSelectionPopup
  list = upsertCustomPrompt(list, { id: "p3", label: "查方法", prompt: "分析方法", showInSelectionPopup: true });
  list = upsertCustomPrompt(list, { id: "p4", label: "核对实验", prompt: "核对实验", showInSelectionPopup: true });
  list = upsertCustomPrompt(list, { id: "p5", label: "列创新点", prompt: "列创新点", showInSelectionPopup: true });
  list = upsertCustomPrompt(list, { id: "p6", label: "超限指令", prompt: "超限指令", showInSelectionPopup: false });

  assert.equal(getSelectionPopupCustomPrompts(list).length, 4);
  assert.deepEqual(
    getSelectionPopupCustomPrompts(list).map((x) => x.id),
    ["p1", "p3", "p4", "p5"]
  );

  // Attempting to enable a 5th item must be capped
  const cappedRes = toggleCustomPromptInPopup(list, "p6", true);
  assert.equal(cappedRes.capped, true);
  assert.equal(getSelectionPopupCustomPrompts(cappedRes.list).length, 4);

  // Disabling one frees a slot for p6
  const offRes = toggleCustomPromptInPopup(cappedRes.list, "p1", false);
  assert.equal(offRes.capped, false);
  assert.equal(getSelectionPopupCustomPrompts(offRes.list).length, 3);

  const onRes = toggleCustomPromptInPopup(offRes.list, "p6", true);
  assert.equal(onRes.capped, false);
  assert.deepEqual(
    getSelectionPopupCustomPrompts(onRes.list).map((x) => x.id),
    ["p3", "p4", "p5", "p6"]
  );
});


test("v0.8.5 wiring guardrails: prefs, preferences.xhtml controls, global shortcuts, popup prompts & Alt cross-page collector", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const baseDir = nodePath.resolve(new URL("..", import.meta.url).pathname);

  const prefsSrc = nodeFs.readFileSync(nodePath.join(baseDir, "prefs.js"), "utf8");
  assert.match(prefsSrc, /pref\("extensions\.mingseek\.toggleShortcut",\s*"Ctrl\+\/"\)/);
  assert.match(prefsSrc, /pref\("extensions\.mingseek\.altMultiSelect",\s*true\)/);

  const prefXml = nodeFs.readFileSync(nodePath.join(baseDir, "content/preferences.xhtml"), "utf8");
  assert.match(prefXml, /id="ms-toggle-shortcut"/);
  assert.match(prefXml, /id="ms-toggle-shortcut-custom"/);
  assert.match(prefXml, /id="ms-alt-multi-select"/);
  assert.match(prefXml, /id="ms-popup-prompts-box"/);

  const msSrc = nodeFs.readFileSync(nodePath.join(baseDir, "content/mingseek.js"), "utf8");
  assert.match(msSrc, /this\._installWindowShortcuts\(win\)/);
  assert.match(msSrc, /this\._installReaderKeyHooks\(reader,\s*rDoc\)/);
  assert.match(msSrc, /_collectCrossPageReaderSnippet\(reader,\s*rDoc,\s*snippetObj\)/);
  assert.match(msSrc, /#mingseek-alt-collector/);
  assert.match(msSrc, /getSelectionPopupCustomPrompts\(this\.loadCustomPrompts\(\)\)/);
  assert.match(msSrc, /ms-sel-btn-custom/);
  assert.match(msSrc, /toggleCustomPromptInPopup/);
  assert.match(msSrc, /if \(!snippets\.length\)\s*\{\s*const rDoc/);
});


test("v0.8.6 collected snippet pills and Alt-collector page chips jump to corresponding PDF page & highlight", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /MULTI_STUDIO_CSS_VERSION = "(?:0\.8\.[6-9]|0\.9|0\.1\d|[1-9]\.)/);
  assert.match(msSrc, /\.ms-mp-attached-pill\.is-jumpable/);
  assert.match(msSrc, /async _jumpToCollectedSnippet\(canonicalItem,\s*session,\s*snip,\s*hostWin = null\)/);
  assert.match(msSrc, /_syncQuoteHighlightsForSession\(canonicalItem,\s*session,\s*\{\s*focusSnippetId:\s*snip\.id \|\| null\s*\}\)/);
  assert.match(msSrc, /scrollIntoView\(\{\s*behavior:\s*"smooth",\s*block:\s*"center"\s*\}\)/);
  assert.match(msSrc, /ms-ac-page/);
  assert.match(msSrc, /this\._jumpToCollectedSnippet\(state\.singleItem,\s*singleSessForSnip,\s*snip,\s*hostWin\)/);
});


test("v0.8.7 AI annotate card jump preserves position, always passes pageIndex fallback, verifies attachment ownership & syncs reader annotations", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");

  // 1. sanitizeAutoAnnotationsForStorage preserves compact position
  const sanitized = copilot.sanitizeAutoAnnotationsForStorage({
    highlights: [
      {
        id: "h1",
        category: "method",
        page: 4,
        quote: "the Jaya operators only reconstruct the MS and OS vectors",
        comment: "核心方法说明",
        annotationKey: "ABCD1234",
        attachmentID: 42,
        position: { pageIndex: 3, rects: [[72, 410, 290, 424]] },
        matched: true,
      },
    ],
  });
  assert.ok(sanitized && sanitized.highlights.length === 1);
  assert.deepEqual(sanitized.highlights[0].position, { pageIndex: 3, rects: [[72, 410, 290, 424]] });

  // 2. mingseek.js navigation & AI annotate card jump guardrails
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  assert.match(msSrc, /async _jumpToAutoAnnotationInReader\(reader,\s*canonicalItem,\s*h,\s*hostWin = null\)/);
  assert.match(msSrc, /this\._jumpToAutoAnnotationInReader\(reader,\s*canonicalItem,\s*h,\s*hostWin\)/);
  assert.match(msSrc, /preferredReader = null/);
  assert.match(msSrc, /const loc = \{ pageIndex: Math\.max\(0,/);
  assert.match(msSrc, /await reader\.setAnnotations\(\[liveAnn\]\)/);
  assert.match(msSrc, /await openR\.setAnnotations\(writtenItemsForReader\)/);
});


test("v0.9.0 birdseye canvas prompt, parser (with LaTeX escapes), non-overlapping layout, custom drag persistence & history roundtrip", () => {
  const {
    BATCH_TASK_TYPES,
    buildBirdseyeCanvasPrompt,
    parseBirdseyeCanvasResponse,
    computeBirdseyeCanvasLayout,
    sanitizeBirdseyeForStorage,
    upsertPersistedPaperHistory,
    parsePersistedHistoryStore,
    buildBirdseyeCardAskPrompt,
  } = copilot;

  assert.ok(BATCH_TASK_TYPES.some((t) => t.id === "birdseye"), "birdseye must be in BATCH_TASK_TYPES");

  const prompt = buildBirdseyeCanvasPrompt({ title: "Hybrid Jaya FJSP", authors: "Fan et al.", year: "2021", venue: "JMS" });
  assert.match(prompt, /文献鸟瞰/);
  assert.match(prompt, /Hybrid Jaya FJSP/);
  assert.match(prompt, /"groups"/);
  assert.match(prompt, /"concepts"/);

  // Raw LLM response wrapped in markdown fence + unescaped LaTeX backslashes
  const rawLlm = "```json\n" + `{
    "meta": {
      "title": "Hybrid Jaya algorithm for FJSP with multiple critical paths",
      "authors": "J. Fan et al.",
      "year": "2021",
      "venue": "Journal of Manufacturing Systems",
      "tldr": "提出面向多关键路径的混合 Jaya 与禁忌搜索算法，在 51 个算例中达到 50 个已知最优解。"
    },
    "groups": [
      {
        "id": "g1",
        "title": "1. 研究背景与动机",
        "color": "1",
        "cards": [
          { "id": "c1", "title": "多关键路径瓶颈", "body": "传统局部搜索仅处理单关键路径，导致收敛停滞。", "page": 3, "quote": "usually more than one critical path" },
          { "id": "c2", "title": "核心目标", "body": "最小化最大完工时间 $C_{\\max}$ 并兼顾稳定性。", "page": 3, "quote": "develop an effective and stable algorithm" }
        ]
      },
      {
        "id": "g2",
        "title": "2. 核心算法设计",
        "color": "2",
        "cards": [
          { "id": "c3", "title": "离散 Jaya 算子", "body": "通过 $\\alpha$-更新靠近最优解并远离最差解 $X_{worst}$。", "page": 5, "quote": "moves away from Xworst by discarding" }
        ]
      }
    ],
    "concepts": [
      { "id": "k1", "title": "多关键路径", "body": "调度甘特图中并存多条最长工序链的结构特征。", "page": 3, "quote": "multiple critical paths", "linkTo": "c1" }
    ],
    "edges": [
      { "from": "c1", "to": "c3", "label": "驱动算子" }
    ]
  }` + "\n```";

  const parsed = parseBirdseyeCanvasResponse(rawLlm);
  assert.ok(parsed, "must parse fenced JSON with LaTeX");
  assert.equal(parsed.groups.length, 2);
  assert.equal(parsed.groups[0].cards.length, 2);
  assert.equal(parsed.concepts.length, 1);
  assert.equal(parsed.edges.length, 2); // c1->k1 auto edge + c1->c3 explicit edge
  assert.ok(parsed.bounds.width > 500 && parsed.bounds.height > 300);

  // Cards inside g1 must not overlap vertically
  const [c1, c2] = parsed.groups[0].cards;
  assert.ok(c2.y >= c1.y + c1.height, "cards in same group must not overlap");

  // User drags card c1 to custom coords -> sanitize & history store must preserve custom coords
  c1.x = 123;
  c1.y = 456;
  const relaid = computeBirdseyeCanvasLayout(parsed, { preserveCustomCoords: true });
  assert.equal(relaid.groups[0].cards[0].x, 123);
  assert.equal(relaid.groups[0].cards[0].y, 456);

  const store = upsertPersistedPaperHistory(null, "PAPER_KEY_1", {
    title: "Fan 2021",
    birdseye: relaid,
  });
  const restored = parsePersistedHistoryStore(JSON.stringify(store));
  assert.ok(restored.papers.PAPER_KEY_1.birdseye);
  assert.equal(restored.papers.PAPER_KEY_1.birdseye.groups[0].cards[0].x, 123);
  assert.equal(restored.papers.PAPER_KEY_1.birdseye.groups[0].cards[0].y, 456);

  const askPrompt = buildBirdseyeCardAskPrompt(c1, "1. 研究背景与动机");
  assert.match(askPrompt, /多关键路径瓶颈/);
  assert.match(askPrompt, /第 3 页/);
});


test("v0.9.0 birdseye exporters: Obsidian JSON Canvas 1.0, Markdown with YAML & zotero://open-pdf, Zotero Note HTML, and Obsidian URI", () => {
  const {
    parseBirdseyeCanvasResponse,
    exportBirdseyeToObsidianCanvasJson,
    buildBirdseyeMarkdown,
    buildBirdseyeNoteHtml,
    buildZoteroOpenPdfUrl,
    buildObsidianOpenUri,
    sanitizeSafeFilename,
  } = copilot;

  const be = parseBirdseyeCanvasResponse(JSON.stringify({
    meta: { title: "Test Paper: A/B*C", authors: "Alice", year: "2025", venue: "ICML", tldr: "核心速览" },
    groups: [
      { id: "g1", title: "1. 背景", color: "1", cards: [{ id: "c1", title: "痛点", body: "公式 $a^2+b^2=c^2$", page: 4, quote: "key bottleneck" }] },
    ],
    concepts: [{ id: "k1", title: "指标", body: "准确率", page: 7, linkTo: "c1" }],
    edges: [],
  }));

  // 1. JSON Canvas 1.0 compliance
  const canvas = exportBirdseyeToObsidianCanvasJson(be, { attachmentKey: "ATT98765", librarySegment: "library" });
  assert.ok(Array.isArray(canvas.nodes) && canvas.nodes.length === 4); // meta + g1 + c1 + k1
  assert.ok(canvas.nodes.some((n) => n.type === "group" && n.id === "g1" && n.color === "1"));
  const c1Node = canvas.nodes.find((n) => n.id === "c1");
  assert.ok(c1Node && c1Node.type === "text");
  assert.match(c1Node.text, /zotero:\/\/open-pdf\/library\/items\/ATT98765\?page=4/);
  assert.equal(canvas.edges.length, 1);
  assert.equal(canvas.edges[0].fromNode, "c1");
  assert.equal(canvas.edges[0].toNode, "k1");

  // 2. Markdown export with YAML frontmatter + zotero://open-pdf links
  const md = buildBirdseyeMarkdown(be, { attachmentKey: "ATT98765", includeYaml: true });
  assert.match(md, /^---\n[\s\S]*type: literature-birdseye/);
  assert.match(md, /zotero:\/\/open-pdf\/library\/items\/ATT98765\?page=4/);
  assert.match(md, /关键术语与概念/);

  // 3. Zotero Note HTML with native math span
  const html = buildBirdseyeNoteHtml(be);
  assert.match(html, /<h1>明识文献鸟瞰/);
  assert.match(html, /<span class="math">/);

  // 4. URL & filename helpers (Windows + macOS paths)
  assert.equal(buildZoteroOpenPdfUrl("ATT98765", 6, { annotationKey: "ANN1" }), "zotero://open-pdf/library/items/ATT98765?page=6&annotation=ANN1");
  assert.equal(
    buildObsidianOpenUri({ vaultPath: "D:\\Notes\\MyResearchVault\\", fileRelPath: "MingSeek/文献鸟瞰/test.canvas" }),
    "obsidian://open?vault=MyResearchVault&file=MingSeek%2F%E6%96%87%E7%8C%AE%E9%B8%9F%E7%9E%B0%2Ftest.canvas"
  );
  assert.equal(sanitizeSafeFilename("Test Paper: A/B*C?"), "Test Paper A B C");
});


test("v0.9.0 wiring guardrails: prefs, Obsidian settings UI, native Bird's-Eye Zotero tab, pan/zoom/drag & batch integration", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const baseDir = nodePath.resolve(new URL("..", import.meta.url).pathname);

  const prefsSrc = nodeFs.readFileSync(nodePath.join(baseDir, "prefs.js"), "utf8");
  assert.match(prefsSrc, /extensions\.mingseek\.obsidianVaultPath/);
  assert.match(prefsSrc, /extensions\.mingseek\.obsidianSubdir/);
  assert.match(prefsSrc, /extensions\.mingseek\.obsidianAutoOpen/);

  const prefXml = nodeFs.readFileSync(nodePath.join(baseDir, "content/preferences.xhtml"), "utf8");
  assert.match(prefXml, /id="ms-obsidian-vault"/);
  assert.match(prefXml, /id="ms-obsidian-browse"/);
  assert.match(prefXml, /id="ms-obsidian-subdir"/);
  assert.match(prefXml, /id="ms-obsidian-auto-open"/);

  const msSrc = nodeFs.readFileSync(nodePath.join(baseDir, "content/mingseek.js"), "utf8");
  assert.match(msSrc, /ensureBirdseyeCanvasStyles/);
  assert.match(msSrc, /async generateBirdseyeCanvasForPaper\(/);
  assert.match(msSrc, /async openBirdseyeCanvasForItem\(/);
  assert.match(msSrc, /async exportBirdseyeToObsidian\(/);
  assert.match(msSrc, /async runBirdseyeForSelectedItems\(/);
  assert.match(msSrc, /mingseek-birdseye-/);
  assert.match(msSrc, /"打开鸟瞰"/);
  assert.match(msSrc, /dataset\.msAct = "open-birdseye"/);
});


test("v0.9.2 parseObsidianCanvasToBirdseye recovers both lossless _mingseek snapshot and pure Obsidian JSON Canvas 1.0", () => {
  const {
    parseBirdseyeCanvasResponse,
    exportBirdseyeToObsidianCanvasJson,
    parseObsidianCanvasToBirdseye,
    sanitizeBirdseyeForStorage,
  } = copilot;

  const orig = parseBirdseyeCanvasResponse(JSON.stringify({
    meta: { title: "Sync Paper", authors: "Bob", year: "2024", venue: "NeurIPS", tldr: "核心速览" },
    groups: [
      { id: "g1", title: "1. 背景", color: "1", cards: [{ id: "c1", title: "问题", body: "细节描述", page: 2, quote: "verbatim anchor" }] },
    ],
    concepts: [{ id: "k1", title: "术语", body: "定义", page: 5, quote: "term anchor", linkTo: "c1" }],
    edges: [],
  }));

  // 1. Lossless embedded _mingseek snapshot (e.g. synced Zotero .canvas attachment)
  const canvasWithMeta = exportBirdseyeToObsidianCanvasJson(orig, { attachmentKey: "ATT11111" });
  canvasWithMeta._mingseek = { version: 1, birdseye: sanitizeBirdseyeForStorage(orig) };
  const fromSnap = parseObsidianCanvasToBirdseye(JSON.stringify(canvasWithMeta));
  assert.ok(fromSnap && fromSnap.groups.length === 1);
  assert.equal(fromSnap.groups[0].cards[0].quote, "verbatim anchor");
  assert.equal(fromSnap.concepts[0].quote, "term anchor");

  // 2. Pure Obsidian JSON Canvas 1.0 (without _mingseek, e.g. after editing in Obsidian)
  const pureCanvas = exportBirdseyeToObsidianCanvasJson(orig, { attachmentKey: "ATT11111" });
  const fromPure = parseObsidianCanvasToBirdseye(JSON.stringify(pureCanvas));
  assert.ok(fromPure && fromPure.groups.length === 1);
  assert.equal(fromPure.meta.title, "Sync Paper");
  assert.equal(fromPure.groups[0].cards[0].title, "问题");
  assert.equal(fromPure.groups[0].cards[0].page, 2);
  assert.equal(fromPure.concepts.length, 1);
  assert.equal(fromPure.concepts[0].title, "术语");
  assert.equal(fromPure.concepts[0].page, 5);
});


test("v0.9.2 canvas 60fps perf (1x1 SVG, rAF, translate3d, no backdrop-filter) + .canvas attachment + records switcher guardrails", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const baseDir = nodePath.resolve(new URL("..", import.meta.url).pathname);

  const prefsSrc = nodeFs.readFileSync(nodePath.join(baseDir, "prefs.js"), "utf8");
  assert.match(prefsSrc, /pref\("extensions\.mingseek\.birdseyeAttachCanvas",\s*true\)/);

  const prefXml = nodeFs.readFileSync(nodePath.join(baseDir, "content/preferences.xhtml"), "utf8");
  assert.match(prefXml, /id="ms-birdseye-attach-canvas"/);

  const msSrc = nodeFs.readFileSync(nodePath.join(baseDir, "content/mingseek.js"), "utf8");
  assert.match(msSrc, /BIRDSEYE_CSS_VERSION = "0\.(?:9\.2|10\.\d+)-be-v\d+"/);
  // Ensure 4000x4000 SVG backing texture & backdrop-filter on zoombar are gone
  const beStart = msSrc.indexOf("function ensureBirdseyeCanvasStyles");
  const beEnd = msSrc.indexOf("class MingSeekPlugin");
  const beCss = msSrc.slice(beStart, beEnd);
  assert.equal(beCss.includes("backdrop-filter"), false, "zoombar must not use GPU-stalling backdrop-filter");
  assert.match(beCss, /\.ms-be-stage\.is-dragging \.ms-be-card/);

  assert.match(msSrc, /svg(?:El|Base)\.setAttribute\("width",\s*"1"\)/);
  assert.match(msSrc, /bindGpuNodeDrag\(/);
  assert.match(msSrc, /updateEdgesInPlace\(/);
  assert.match(msSrc, /translate3d\(/);
  assert.match(msSrc, /_saveOrUpdateBirdseyeAttachment\(/);
  assert.match(msSrc, /_loadBirdseyeFromCanvasAttachment\(/);
  assert.match(msSrc, /_isBirdseyeCanvasAttachment\(/);
  assert.match(msSrc, /_listAllBirdseyeRecords\(/);
  assert.match(msSrc, /"鸟瞰 ✓"/);
  assert.match(msSrc, /"打开已有文献鸟瞰（画布）"/);
});


test("v0.9.3 birdseye/outline streaming ticks isolate updates and never re-render Unified Workspace popup", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  const start = msSrc.indexOf("    _notifyPanesForCanonicalKey(");
  const end = msSrc.indexOf("    _registerTabSwitchObserver(", start);
  assert.ok(start > 0 && end > start, "locate _notifyPanesForCanonicalKey bounds");
  const body = msSrc.slice(start, end);

  assert.match(body, /if \(!birdseyeReasoningOnly\)/, "birdseye ticks must skip legacy _paneBindings");
  assert.match(body, /!outlineReasoningOnly && this\._birdseyeBindings/, "outline ticks must skip _birdseyeBindings");
  const guardIdx = body.indexOf("if (birdseyeReasoningOnly || outlineReasoningOnly)");
  const multiIdx = body.indexOf("const st = this._multiPaperState;");
  assert.ok(guardIdx > 0 && multiIdx > guardIdx, "early return must guard _multiPaperState.render() from birdseye/outline ticks");
});


test("v0.9.4 buildCollectionPathIndex, resolveCollectionCandidate & collectTopExistingTags", () => {
  const idx = copilot.buildCollectionPathIndex([
    { id: 10, key: "C10", name: "大模型", parentID: null },
    { id: 11, key: "C11", name: "对齐与微调", parentID: 10 },
    { id: 12, key: "C12", name: "计算机视觉", parentID: null },
    { id: 13, key: "C13", name: "扩散模型", parentID: 12 },
  ]);

  assert.equal(idx.byId.get(11).path, "大模型 / 对齐与微调");
  // Exact path match with alternative separator
  const hit1 = copilot.resolveCollectionCandidate("大模型 -> 对齐与微调", idx);
  assert.equal(hit1.isNew, false);
  assert.equal(hit1.collectionId, 11);
  assert.equal(hit1.path, "大模型 / 对齐与微调");

  // Unique leaf match resolves directly to existing nested folder
  const hit2 = copilot.resolveCollectionCandidate("扩散模型", idx);
  assert.equal(hit2.isNew, false);
  assert.equal(hit2.collectionId, 13);
  assert.equal(hit2.path, "计算机视觉 / 扩散模型");

  // New subfolder under existing parent canonicalizes parent path
  const hit3 = copilot.resolveCollectionCandidate("大模型 / 推理加速", idx);
  assert.equal(hit3.isNew, true);
  assert.equal(hit3.collectionId, null);
  assert.equal(hit3.path, "大模型 / 推理加速");

  // Top existing tags filter out internal MingSeek tags and preserve frequency order
  const topTags = copilot.collectTopExistingTags([
    { tags: [{ tag: "LLM" }, { tag: "明识已翻译" }, { tag: "RLHF" }] },
    { tags: [{ tag: "llm" }, { tag: "MingSeek" }, { tag: "视觉语言模型" }] },
    { tags: [{ tag: "LLM" }, { tag: "RLHF" }] },
  ]);
  assert.deepEqual(
    topTags.map((x) => x.tag),
    ["LLM", "RLHF", "视觉语言模型"]
  );
  assert.equal(topTags[0].count, 3);
});

test("v0.9.4 buildOrganizePrompt & parseOrganizeResponse handle dedup, tag reuse, allowNewCollections=false & chunk merge", () => {
  const idx = copilot.buildCollectionPathIndex([
    { id: 1, key: "A", name: "大语言模型", parentID: null },
    { id: 2, key: "B", name: "强化学习", parentID: 1 },
  ]);
  const existingTags = [{ tag: "Transformer", count: 9 }, { tag: "RLHF", count: 5 }];
  const papers = [
    {
      globalIndex: 1,
      canonicalKey: "1:P1",
      itemID: 101,
      title: "Direct Preference Optimization",
      year: "2023",
      existingTags: ["Preference"],
      existingCollectionIds: [99],
      existingCollectionPaths: ["待整理"],
      abstract: "We present DPO for aligning LLMs without reward models.",
    },
    {
      globalIndex: 2,
      canonicalKey: "1:P2",
      itemID: 102,
      title: "Latent Diffusion Models",
      year: "2022",
      existingTags: [],
      existingCollectionIds: [1],
      existingCollectionPaths: ["大语言模型"],
      abstract: "High-resolution image synthesis with latent diffusion.",
    },
  ];

  const prompt = copilot.buildOrganizePrompt({
    papers,
    collectionIndex: idx,
    existingTags,
    options: {
      enableTags: true,
      enableCollections: true,
      tagLanguage: "mixed",
      maxTagsPerItem: 3,
      reuseExistingTags: true,
      allowNewCollections: true,
      customInstruction: "优先建二级子目录",
    },
    sourceCollectionPath: "待整理",
  });
  assert.match(prompt.question, /大语言模型 \/ 强化学习/);
  assert.match(prompt.question, /Transformer、RLHF/);
  assert.match(prompt.question, /优先建二级子目录/);
  assert.match(prompt.contextText, /Direct Preference Optimization/);

  const rawAi = [
    "下面是整理方案：",
    "```json",
    "{",
    '  "new_collections": [',
    '    { "path": "生成模型 / 扩散模型", "reason": "归类图像生成类论文" },',
    "  ],",
    '  "items": [',
    '    { "index": 1, "tags": ["#rlhf", "Preference", "明识AI", "DPO", "对齐", "多余标签"], "collections": ["大语言模型 / 强化学习"], "reason": "偏好对齐方法" },',
    '    { "index": 2, "tags": ["transformer", "Diffusion"], "collections": ["大语言模型", "生成模型 / 扩散模型"], "reason": "潜在空间扩散模型" },',
    "  ]",
    "}",
    "```",
  ].join("\n");

  const plan = copilot.parseOrganizeResponse(rawAi, {
    papers,
    collectionIndex: idx,
    existingTags,
    options: { maxTagsPerItem: 3, reuseExistingTags: true, allowNewCollections: true },
  });
  assert.ok(plan);
  assert.equal(plan.newCollections.length, 1);
  assert.equal(plan.newCollections[0].path, "生成模型 / 扩散模型");

  // Item 1: rlhf -> canonical RLHF (reused), Preference & 明识AI skipped, capped at 3 tags
  assert.deepEqual(
    plan.items[0].tags.map((t) => [t.tag, t.isExisting]),
    [["RLHF", true], ["DPO", false], ["对齐", false]]
  );
  assert.equal(plan.items[0].targetCollections.length, 1);
  assert.equal(plan.items[0].targetCollections[0].collectionId, 2);
  assert.equal(plan.items[0].targetCollections[0].isNew, false);

  // Item 2: already in collection 1 ("大语言模型") -> skipped, only new collection kept
  assert.deepEqual(
    plan.items[1].tags.map((t) => [t.tag, t.isExisting]),
    [["Transformer", true], ["Diffusion", false]]
  );
  assert.equal(plan.items[1].targetCollections.length, 1);
  assert.equal(plan.items[1].targetCollections[0].isNew, true);

  // When allowNewCollections=false, new folder proposals are dropped strictly
  const strictPlan = copilot.parseOrganizeResponse(rawAi, {
    papers,
    collectionIndex: idx,
    existingTags,
    options: { allowNewCollections: false },
  });
  assert.equal(strictPlan.newCollections.length, 0);
  assert.equal(strictPlan.items[1].targetCollections.length, 0);
});

test("v0.9.4 computeOrganizePlanSummary & buildOrganizeApplyOps enforce top-down folder creation, toggle-off filtering & safe source removal", () => {
  const plan = {
    newCollections: [
      { path: "生成模型 / 扩散模型", pathKey: "生成模型 / 扩散模型", enabled: true, reason: "" },
      { path: "被取消目录", pathKey: "被取消目录", enabled: false, reason: "" },
    ],
    items: [
      {
        index: 1,
        canonicalKey: "1:P1",
        itemID: 101,
        title: "Paper 1",
        existingCollectionIds: [50],
        selected: true,
        tags: [
          { tag: "RLHF", selected: true, isExisting: true },
          { tag: "SkippedTag", selected: false, isExisting: false },
        ],
        targetCollections: [
          { path: "生成模型 / 扩散模型", collectionId: null, isNew: true, selected: true },
        ],
      },
      {
        index: 2,
        canonicalKey: "1:P2",
        itemID: 102,
        title: "Paper 2",
        existingCollectionIds: [50],
        selected: true,
        tags: [{ tag: "OnlyTag", selected: true, isExisting: false }],
        targetCollections: [
          { path: "被取消目录", collectionId: null, isNew: true, selected: true },
        ],
      },
    ],
  };

  const sum = copilot.computeOrganizePlanSummary(plan);
  assert.equal(sum.itemsWithChanges, 2);
  assert.equal(sum.totalNewTags, 2);
  assert.equal(sum.totalReusedTags, 1);
  assert.equal(sum.totalAssignments, 1);
  assert.equal(sum.newCollectionCount, 1);

  const ops = copilot.buildOrganizeApplyOps(plan, {
    sourceCollectionId: 50,
    removeFromSourceCollection: true,
  });
  // Parent folder scheduled BEFORE child folder!
  assert.deepEqual(ops.collectionsToCreate, ["生成模型", "生成模型 / 扩散模型"]);
  // Paper 1 has a target folder -> safe to remove from source 50
  assert.deepEqual(ops.itemOps[0].addTags, ["RLHF"]);
  assert.deepEqual(ops.itemOps[0].removeCollectionIds, [50]);
  // Paper 2's only target folder was disabled -> MUST NOT remove from source 50 (no orphaning!)
  assert.deepEqual(ops.itemOps[1].addTags, ["OnlyTag"]);
  assert.deepEqual(ops.itemOps[1].addCollections, []);
  assert.deepEqual(ops.itemOps[1].removeCollectionIds, []);
});

test("v0.9.4 mingseek.js wiring guardrails: item/collection menus, MenuManager fallback, panel cleanup & safe empty-only undo", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /const ORGANIZE_PANEL_ID = "mingseek-organize-panel"/);
  assert.match(msSrc, /"mingseek-open-organize"/);
  assert.match(msSrc, /"mingseek-collection-organize-item"/);
  assert.match(msSrc, /"mingseek-collection-organize-mm"/);
  assert.match(msSrc, /target:\s*"main\/library\/collection"/);
  assert.match(msSrc, /detachFromWindow[\s\S]*ORGANIZE_PANEL_ID/);
  assert.match(msSrc, /async undoLastOrganize\(/);
  assert.match(msSrc, /childItems\.length === 0 && childCols\.length === 0 && typeof col\.eraseTx === "function"/);
});


test("v0.9.5 organizer uses cfg.apiToken (not cfg.token) and keeps config UI minimalist with collapsed advanced options", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  const start = msSrc.indexOf("    async openOrganizePanelForItems(");
  const end = msSrc.indexOf("    async openMultiPaperStudioForItems(", start);
  assert.ok(start > 0 && end > start);
  const block = msSrc.slice(start, end);

  assert.match(block, /if\s*\(!cfg\.apiToken\)/, "must check cfg.apiToken");
  assert.equal(block.includes("cfg.token"), false, "must never read undefined cfg.token");
  assert.match(block, /showAdvanced:\s*false/, "advanced options default collapsed");
  assert.equal(block.includes("安全说明："), false, "verbose safety paragraph removed");
  assert.equal(block.includes("每批"), false, "verbose footer billing note removed");
});


test("v0.9.6 organizer reads streamRes.text (with onDelta fallback) matching parseSseStream contract", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  const start = msSrc.indexOf("    async openOrganizePanelForItems(");
  const end = msSrc.indexOf("    async openMultiPaperStudioForItems(", start);
  assert.ok(start > 0 && end > start);
  const block = msSrc.slice(start, end);

  assert.match(block, /streamRes\.text/, "must read streamRes.text returned by parseSseStream");
  assert.match(block, /streamedText/, "must keep onDelta streamedText fallback");
});


test("v0.9.7 organizer stop uses window AbortController + runId cancel and header uses minimize button (—) to background pill", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  const start = msSrc.indexOf("    async openOrganizePanelForItems(");
  const end = msSrc.indexOf("    async openMultiPaperStudioForItems(", start);
  assert.ok(start > 0 && end > start);
  const block = msSrc.slice(start, end);

  assert.match(block, /getWinGlobal\("AbortController",\s*hostWin\)/, "must get AbortController from hostWin in Zotero sandbox");
  assert.match(block, /const stopAnalyzeNow = \(\) =>/, "must have immediate stopAnalyzeNow handler");
  assert.match(block, /"ms-org-btn is-sm",\s*"—"/, "header button must be minimize (—)");
  assert.match(block, /panel\.classList\.toggle\("is-minimized"/, "must toggle minimized background pill");
});

test("v0.10.0 multi-paper comparative Bird's-Eye: key normalization, prompt, parser, layout, persistence & exporters", () => {
  const k1 = copilot.buildMultiBirdseyeKey(["1:BBB", "1:AAA", "1:BBB"]);
  const k2 = copilot.buildMultiBirdseyeKey(["1:AAA", "1:BBB"]);
  assert.equal(k1, "multi:1:AAA|1:BBB");
  assert.equal(k1, k2, "key order must be canonicalized");
  assert.equal(copilot.formatBirdseyePaperCircle(1), "①");
  assert.equal(copilot.formatBirdseyePaperCircle(8), "⑧");
  assert.equal(copilot.formatBirdseyePaperCircle(0), "综合");

  const papers = [
    {
      canonicalKey: "1:AAA",
      itemKey: "AAA",
      libraryID: 1,
      itemID: 101,
      attachmentID: 201,
      attachmentKey: "ATT1",
      librarySegment: "library",
      title: "Sparse Attention for Long Context",
      shortLabel: "Zhang, 2024",
      authors: "Zhang et al.",
      year: "2024",
      venue: "NeurIPS",
    },
    {
      canonicalKey: "1:BBB",
      itemKey: "BBB",
      libraryID: 1,
      itemID: 102,
      attachmentID: 202,
      attachmentKey: "ATT2",
      librarySegment: "library",
      title: "Linear Recurrent Transformers",
      shortLabel: "Li, 2025",
      authors: "Li et al.",
      year: "2025",
      venue: "ICLR",
    },
  ];

  const prompt = copilot.buildMultiBirdseyeCanvasPrompt({ papers, focus: "复杂度与长文外推" });
  assert.match(prompt, /\[文献1\] Sparse Attention/);
  assert.match(prompt, /\[文献2\] Linear Recurrent/);
  assert.match(prompt, /复杂度与长文外推/);
  assert.match(prompt, /paperIndex/);

  const llmJson = "```json\n" + JSON.stringify({
    meta: { title: "高效长上下文架构对比", tldr: "两篇论文分别从稀疏注意力与线性递推路线降低 $O(N^2)$ 复杂度。" },
    groups: [
      {
        id: "g1",
        title: "1. 核心方法与技术路线对比",
        color: "1",
        cards: [
          { id: "c1", title: "分块稀疏注意力", body: "动态选择 top-k 块降低复杂度。", paperIndex: 1, page: 3, quote: "top-k block selection" },
          { id: "c2", title: "门控线性递推", body: "用状态空间递推实现 $O(N)$ 推理。", paperIndex: 2, page: 4, quote: "gated linear recurrence" },
          { id: "c3", title: "共同研究空白", body: "超长上下文下的精准键值检索仍有精度衰减。", paperIndex: 0, paperIndices: [1, 2], page: 1, quote: "" },
        ],
      },
    ],
    concepts: [
      { id: "k1", title: "Needle-in-a-Haystack", body: "长文召回基准。", paperIndex: 2, page: 7, linkTo: "c2" },
    ],
    edges: [
      { from: "c1", to: "c2", label: "替代路线" },
      { from: "c2", to: "c3", label: "共同局限" },
    ],
  }) + "\n```";

  const parsed = copilot.parseMultiBirdseyeCanvasResponse(llmJson, { papers });
  assert.ok(parsed);
  assert.equal(parsed.kind, "multi");
  assert.equal(parsed.multiKey, "multi:1:AAA|1:BBB");
  assert.equal(parsed.sources.length, 2);
  assert.equal(parsed.groups[0].cards[0].paperIndex, 1);
  assert.equal(parsed.groups[0].cards[1].paperIndex, 2);
  assert.equal(parsed.groups[0].cards[2].paperIndex, 0);
  assert.deepEqual(parsed.groups[0].cards[2].paperIndices, [1, 2]);
  assert.ok(parsed.bounds.width >= 400);
  assert.equal(parsed.edges.length, 3); // 1 concept link + 2 explicit edges

  // Persistence roundtrip via History Store
  let store = copilot.parsePersistedHistoryStore("");
  store = copilot.upsertPersistedMultiBirdseye(store, parsed.multiKey, parsed);
  const serialized = copilot.serializePersistedHistoryStore(store);
  const reloaded = copilot.parsePersistedHistoryStore(serialized);
  assert.ok(reloaded.multiBirdseyes && reloaded.multiBirdseyes[parsed.multiKey]);
  assert.equal(reloaded.multiBirdseyes[parsed.multiKey].kind, "multi");
  assert.equal(reloaded.multiBirdseyes[parsed.multiKey].sources[1].attachmentKey, "ATT2");

  // Obsidian Canvas export links each card to its own source PDF attachmentKey & page!
  const canvasJson = copilot.exportBirdseyeToObsidianCanvasJson(parsed);
  const c1Node = canvasJson.nodes.find((n) => n.id === "c1");
  const c2Node = canvasJson.nodes.find((n) => n.id === "c2");
  const c3Node = canvasJson.nodes.find((n) => n.id === "c3");
  assert.match(c1Node.text, /zotero:\/\/open-pdf\/library\/items\/ATT1\?page=3/);
  assert.match(c2Node.text, /zotero:\/\/open-pdf\/library\/items\/ATT2\?page=4/);
  assert.match(c3Node.text, /跨篇 ①②/);

  // Markdown & Zotero Note HTML exporters
  const md = copilot.buildBirdseyeMarkdown(parsed);
  assert.match(md, /type: multi-literature-birdseye/);
  assert.match(md, /明识多篇文献鸟瞰/);
  assert.match(md, /ATT1\?page=3/);
  assert.match(md, /ATT2\?page=4/);

  const html = copilot.buildBirdseyeNoteHtml(parsed);
  assert.match(html, /明识多篇文献对比鸟瞰/);
  assert.match(html, /Zhang, 2024/);

  // Card Ask AI prompt in multi mode
  const askPrompt = copilot.buildBirdseyeCardAskPrompt(parsed.groups[0].cards[1], "核心方法", { sources: parsed.sources });
  assert.match(askPrompt, /\[文献2\]《Linear Recurrent Transformers》/);
  assert.match(askPrompt, /第 4 页/);

  // Delete roundtrip
  const afterDel = copilot.deletePersistedMultiBirdseye(reloaded, parsed.multiKey);
  assert.equal(afterDel.multiBirdseyes, undefined);
});

test("v0.10.0 PDF region crop math (HiDPI 2x, clamping, downscale) & multimodal screenshot prompt presets", () => {
  // Standard HiDPI 2x canvas at (100, 50) 600x800 CSS -> 1200x1600 px
  const r1 = copilot.computeRegionCropRect(
    { left: 200, top: 150, width: 300, height: 200 },
    { left: 100, top: 50, width: 600, height: 800 },
    { width: 1200, height: 1600 },
    { maxEdge: 1560 }
  );
  assert.deepEqual(r1, {
    sx: 200,
    sy: 200,
    sw: 600,
    sh: 400,
    dw: 600,
    dh: 400,
    cssLeft: 0,
    cssTop: 0,
    cssWidth: 300,
    cssHeight: 200,
  });

  // Partial overlap extending outside canvas left/top + HiDPI downscale above maxEdge
  const r2 = copilot.computeRegionCropRect(
    { left: 50, top: 20, width: 550, height: 500 },
    { left: 100, top: 50, width: 600, height: 800 },
    { width: 2400, height: 3200 },
    { maxEdge: 1000 }
  );
  assert.ok(r2);
  assert.equal(r2.sx, 0);
  assert.equal(r2.sy, 0);
  assert.equal(r2.sw, 2000);
  assert.equal(r2.sh, 1880);
  assert.equal(r2.dw, 1000);
  assert.equal(r2.dh, 940);
  assert.equal(r2.cssLeft, 50);
  assert.equal(r2.cssTop, 30);

  // Non-overlapping or tiny (<12px) returns null
  assert.equal(
    copilot.computeRegionCropRect(
      { left: 800, top: 100, width: 100, height: 100 },
      { left: 100, top: 50, width: 600, height: 800 },
      { width: 1200, height: 1600 }
    ),
    null
  );
  assert.equal(
    copilot.computeRegionCropRect(
      { left: 150, top: 100, width: 8, height: 8 },
      { left: 100, top: 50, width: 600, height: 800 },
      { width: 1200, height: 1600 }
    ),
    null
  );

  // Prompt presets
  assert.equal(copilot.REGION_CROP_PRESETS.length, 3);
  const pChart = copilot.buildRegionScreenshotPrompt("explain_chart", { pageNumber: 5 });
  assert.equal(pChart.label, "解读图表");
  assert.match(pChart.displayQuestion, /第 5 页划框截图/);
  assert.match(pChart.prompt, /坐标/);

  const pFormula = copilot.buildRegionScreenshotPrompt("explain_formula", { pageNumber: 3 });
  assert.equal(pFormula.label, "拆解公式");
  assert.match(pFormula.prompt, /LaTeX/);

  const pCustom = copilot.buildRegionScreenshotPrompt("", { pageNumber: 2, customQuestion: "解释虚线代表什么" });
  assert.equal(pCustom.presetId, "custom");
  assert.match(pCustom.displayQuestion, /解释虚线代表什么/);
});

test("v0.10.0 mingseek.js wiring guardrails: multi-birdseye canvas & PDF region screenshot capture + cleanup", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  // Multi-paper Bird's-Eye wiring
  assert.match(msSrc, /"mingseek-open-multi-birdseye"/);
  assert.match(msSrc, /async openMultiBirdseyeCanvasForItems\(/);
  assert.match(msSrc, /async generateMultiBirdseyeCanvas\(/);
  assert.match(msSrc, /async runMultiBirdseyeForSelectedItems\(/);
  assert.match(msSrc, /data-ms-act|dataset\.msAct = "open-multi-birdseye"/);
  assert.match(msSrc, /state\.askMultiQuestion = /);

  // PDF Region Crop wiring + '+' menu entry + stale cleanup
  assert.match(msSrc, /_startPdfRegionScreenshotCapture\(/);
  assert.match(msSrc, /startPdfRegionScreenshotFromReader\(/);
  assert.match(msSrc, /startPdfRegionScreenshotForItem\(/);
  assert.match(msSrc, /dataset\.msAttachOpt = "capture-region"/);
  assert.match(msSrc, /state\.attachImageAndFocus = /);
  assert.match(msSrc, /mingseek-reader-toolbar-crop-btn[\s\S]*_activeRegionCropCleanups/);
});

test("v0.10.1 independent Flex Side Dock: zero Zotero item-pane dependency, pushes #tabs-deck, resizer & auto-follow cleanup", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /const SIDE_DOCK_SHELL_ID = "mingseek-side-dock-shell"/);
  assert.match(msSrc, /_findIndependentSideDockParent\(doc\)/);
  assert.match(msSrc, /_ensureIndependentSideDock\(hostWin/);
  assert.match(msSrc, /const dockIntoIndependentSideDock = async \(\) =>/);
  assert.match(msSrc, /is-side-dock/);
  assert.match(msSrc, /ms-side-dock-resizer/);
  assert.match(msSrc, /_installSelectionFollowMonitor\(win\)/);
  assert.match(msSrc, /_uninstallSelectionFollowMonitor\(win\)/);
  assert.match(msSrc, /detachFromWindow[\s\S]*SIDE_DOCK_SHELL_ID/);

  // startup() must NOT register duplicate collapsible section inside Zotero's built-in item pane!
  const stStart = msSrc.indexOf("    startup() {");
  const stEnd = msSrc.indexOf("    shutdown() {", stStart);
  assert.ok(stStart > 0 && stEnd > stStart);
  const startupBlock = msSrc.slice(stStart, stEnd);
  assert.equal(startupBlock.includes("this._registerCopilotItemPane()"), false, "startup must not inject duplicate section into Zotero built-in sidebar");
});

test("v0.10.2 left sidebar outline/auto-annotate async hydration, click cleanup on reload & autoGenerate trigger", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /async _openReaderLeftSidebarPanel\(reader, mode/);
  assert.match(msSrc, /waiveXray\(reader\._internalReader\)/);
  assert.match(msSrc, /attributes:\s*true,\s*attributeFilter:\s*\["class"\]/);
  assert.match(msSrc, /this\._leftOutlineClickCleanups/);
  assert.match(msSrc, /openLeftAutoAnnotateForItem\(state\.singleItem,\s*\{\s*hostWin,\s*autoGenerate:\s*true/);
  assert.match(msSrc, /openLeftOutlineForItem\(state\.singleItem,\s*\{\s*hostWin,\s*autoGenerate:\s*true/);
  assert.match(msSrc, /targetCanonKey = `\$\{canonicalItem\.libraryID \|\| 1\}:\$\{canonicalItem\.key \|\| canonicalItem\.id\}`/);
});

test("v0.10.8 completely removes note-editor AI writing / insert-into-active-note / auto-link while keeping stale trigger cleanup & Save-as-Note", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.doesNotMatch(msSrc, /dataset\.msAct = "note-insert"/);
  assert.doesNotMatch(msSrc, /dataset\.msAct = "note-replace"/);
  assert.doesNotMatch(msSrc, /dataset\.msAct = "toggle-note-link"/);
  assert.doesNotMatch(msSrc, /"插入当前笔记"/);
  assert.doesNotMatch(msSrc, /btn\.id = "mingseek-note-ai-trigger"/);
  assert.doesNotMatch(msSrc, /openNoteWritingAssistant\(/);
  assert.doesNotMatch(msSrc, /applyMarkdownToActiveNote\(/);
  assert.match(msSrc, /_cleanupStaleNoteAiTriggers\(/);
  assert.match(msSrc, /getElementById\("mingseek-note-ai-trigger"\)/);
  assert.match(msSrc, /"存笔记"/);
  assert.match(msSrc, /"存全篇"/);
});

test("v0.10.4 Bird's-Eye collision-aware edge routing, dual-rail concept placement & bottom-layer SVG + hover highlight guardrails", () => {
  // 1. Cross-column route with blocking middle column card MUST find 0-collision corridor route!
  const obstacles = [
    { id: "c_left", x: 20, y: 200, width: 340, height: 180 },
    { id: "c_mid_1", x: 460, y: 120, width: 340, height: 220 },
    { id: "c_mid_2", x: 460, y: 370, width: 340, height: 220 },
    { id: "c_right", x: 900, y: 200, width: 340, height: 180 },
  ];
  const rCross = copilot.computeBirdseyeEdgeRoute({
    fromId: "c_left",
    toId: "c_right",
    fromRect: obstacles[0],
    toRect: obstacles[3],
    obstacles,
    edgeIndex: 0,
  });
  assert.equal(rCross.collisions, 0, "cross-column route must detour around middle blocking cards with 0 collisions");
  assert.match(rCross.pathD, /^M /, "must emit valid SVG path");
  assert.ok(rCross.points.length >= 4, "detour route should use corridor bends");

  // 2. Same-column vertically adjacent cards route straight down through the clean gap
  const rVert = copilot.computeBirdseyeEdgeRoute({
    fromId: "c_mid_1",
    toId: "c_mid_2",
    fromRect: obstacles[1],
    toRect: obstacles[2],
    obstacles,
    edgeIndex: 0,
  });
  assert.equal(rVert.collisions, 0);
  assert.ok(rVert.labelY >= 340 && rVert.labelY <= 370, "label must sit cleanly inside the gap between cards");

  // 3. Layout places left-linked concepts on the left rail and right-linked concepts on the right rail
  const laid = copilot.computeBirdseyeCanvasLayout({
    meta: { title: "Test", tldr: "Summary" },
    groups: [
      { id: "g1", title: "Col 1", color: "1", cards: [{ id: "c1", title: "A", body: "a", page: 1 }, { id: "c1b", title: "A2", body: "a2", page: 2 }] },
      { id: "g2", title: "Col 2", color: "2", cards: [{ id: "c2", title: "B", body: "b", page: 3 }] },
      { id: "g3", title: "Col 3", color: "4", cards: [{ id: "c3", title: "C", body: "c", page: 4 }] },
    ],
    concepts: [
      { id: "k_left", title: "Left Term", body: "def", page: 1, linkTo: "c1" },
      { id: "k_right", title: "Right Term", body: "def", page: 4, linkTo: "c3" },
    ],
    edges: [{ from: "c1", to: "c1b", label: "引出" }],
  });
  const kL = laid.concepts.find((k) => k.id === "k_left");
  const kR = laid.concepts.find((k) => k.id === "k_right");
  assert.ok(kL.x < laid.groups[0].x, "concept linked to column 1 should sit on left rail");
  assert.ok(kR.x > laid.groups[2].x, "concept linked to column 3 should sit on right rail");
  // Linked adjacent cards inside same group get expanded vertical gap >= 36px for crisp label room
  const [c1, c1b] = laid.groups[0].cards;
  assert.ok(c1b.y - (c1.y + c1.height) >= 36, "linked adjacent cards must have >=36px gap");

  // 4. mingseek.js wiring: base SVG z-index < card z-index, highlight SVG layer, pill labels, title math & hover toggle
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  assert.match(msSrc, /\.ms-be-edges\s*\{[\s\S]*?z-index:\s*2;/);
  assert.match(msSrc, /\.ms-be-meta,\s*\.ms-be-card,\s*\.ms-be-concept\s*\{[\s\S]*?z-index:\s*4;/);
  assert.match(msSrc, /\.ms-be-edges-hl\s*\{[\s\S]*?z-index:\s*9;/);
  assert.match(msSrc, /_createBirdseyeEdgeLayer\(/);
  assert.match(msSrc, /_renderBirdseyeTitle\(/);
  assert.match(msSrc, /computeBirdseyeEdgeRoute\(/);
  assert.match(msSrc, /ms-be-edge-pill-bg/);
  assert.match(msSrc, /连线:悬停/);
});

test("v0.10.6 multi-paper mode auto-syncs selected library items (with seq guard, reuse cache & non-destructive active chat protection)", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /const syncMultiPapersFromItems = async \(rawItems = \[\]\) =>/);
  assert.match(msSrc, /state\.syncMultiPapersFromItems = syncMultiPapersFromItems/);
  assert.match(msSrc, /state\.multiLoadSeq = seq/);
  assert.match(msSrc, /if \(!hasTurns && !isStreamingMulti && !cur\.pickerOpen && targets\.length >= 1 && typeof cur\.syncMultiPapersFromItems === "function"\)/);
  assert.match(msSrc, /else if \(md\.id === "multi" && !state\.papers\.length/);
});

test("v0.10.7 folds PDF region screenshot into '+' attachment menu only and removes redundant standalone & reader toolbar buttons", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /dataset\.msAttachOpt = "capture-region"/);
  assert.doesNotMatch(msSrc, /dataset\.msAct = "capture-region"/);
  assert.doesNotMatch(msSrc, /cropBtn\.id = "mingseek-reader-toolbar-crop-btn"/);
  assert.match(msSrc, /getElementById\("mingseek-reader-toolbar-crop-btn"\)/);
});

test("v0.10.9 slims '+' attachment menu to 4 clean items (removes clipboard text & full-page capture)", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /dataset\.msAttachOpt = "annotations"/);
  assert.match(msSrc, /dataset\.msAttachOpt = "notes"/);
  assert.match(msSrc, /dataset\.msAttachOpt = "capture-region"/);
  assert.match(msSrc, /dataset\.msAttachOpt = "image"/);
  assert.doesNotMatch(msSrc, /dataset\.msAttachOpt = "clipboard"/);
  assert.doesNotMatch(msSrc, /dataset\.msAttachOpt = "capture-page"/);
  assert.doesNotMatch(msSrc, /"附带剪贴板文本"/);
  assert.doesNotMatch(msSrc, /"截取当前 PDF 页图"/);
});

test("v0.10.10 stops adding clutter MingSeek AI/Bird's-Eye note tags (only keeps translation tag & user-confirmed organizer tags)", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.doesNotMatch(msSrc, /\.addTag\("明识AI笔记"\)/);
  assert.doesNotMatch(msSrc, /\.addTag\("明识AI精读"\)/);
  assert.doesNotMatch(msSrc, /\.addTag\("明识AI大纲"\)/);
  assert.doesNotMatch(msSrc, /\.addTag\("明识 AI 标注评价"\)/);
  assert.doesNotMatch(msSrc, /\.addTag\("明识文献鸟瞰"\)/);
  assert.doesNotMatch(msSrc, /\.addTag\("明识多篇文献鸟瞰"\)/);
  assert.doesNotMatch(msSrc, /明识AI分类快筛/);
  assert.doesNotMatch(msSrc, /明识AI多文献综述/);
  assert.match(msSrc, /parent\.addTag\(record\.tagName\)/);
  assert.match(msSrc, /item\.addTag\(tag\)/);
  assert.match(msSrc, /title\.startsWith\("\[明识鸟瞰\]"\)/);
});

test("v0.10.11 renames '分类快筛' tab and copy cleanly to '知识库'", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  const cpSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/copilot.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /id: "radar",\s*\n\s*label: "知识库"/);
  assert.match(msSrc, /radar: "明识 AI 知识库"/);
  assert.doesNotMatch(msSrc, /分类快筛/);
  assert.doesNotMatch(msSrc, /文库快筛/);
  assert.doesNotMatch(cpSrc, /文库快筛/);
  assert.doesNotMatch(cpSrc, /快筛雷达/);
});

test("v0.11.0 Local Hybrid RAG core: reference strip, page chunking, bilingual BM25 + Float32 RRF, Qwen3 rerank fusion, binary codec & packing", () => {
  // 1. Trailing References stripping keeps methodology pages and trims bibliography tail
  const pages = [
    "Title: Deep RL for FJSP\nAbstract: We study flexible job shop scheduling problem (FJSP) with PPO.",
    "Section 2 Methodology: Graph neural network actor-critic minimizes makespan Cmax.",
    "Section 3 Experiments: Evaluated on Brandimarte MK01-MK10 benchmarks with 12% gap reduction.",
    "Section 4 Conclusion: Outperforms genetic algorithm baselines.\n\nReferences\n[1] Smith 2020...\n[2] Jones 2021...",
    "[3] Doe 2022...\n[4] Lee 2023...",
  ];
  const stripped = copilot.stripTrailingReferencesFromPages(pages);
  assert.equal(stripped.length, 4);
  assert.ok(!stripped[3].includes("Smith 2020"), "trailing reference entries must be trimmed");
  assert.ok(stripped[3].includes("Outperforms genetic algorithm"), "conclusion before References must stay");

  // 2. Chunking preserves page numbers, contextual header & deterministic hash
  const p1 = copilot.chunkPaperForRag({
    canonicalKey: "1:P1",
    title: "Deep Reinforcement Learning for FJSP",
    shortLabel: "Zhang 2024",
    authors: "Zhang et al.",
    year: "2024",
    pages,
    abstractText: "PPO graph attention agent for flexible job shop scheduling makespan.",
  });
  assert.ok(p1.chunks.length >= 4);
  assert.ok(p1.contentHash.length >= 10);
  assert.ok(p1.chunks[0].isAbstract === true);
  assert.ok(p1.chunks[1].embedText.includes("Deep Reinforcement Learning for FJSP"));
  assert.equal(p1.chunks[2].pageNumber, 2);

  // 3. Bilingual tokenizer handles Chinese bigrams + English hyphenated terms
  const toks = copilot.tokenizeForRagBm25("柔性作业车间调度 NSGA-II algorithms FJSP");
  assert.ok(toks.includes("fjsp"));
  assert.ok(toks.includes("nsga-ii"));
  assert.ok(toks.includes("algorithm"));
  assert.ok(toks.includes("调度"));

  // 4. Binary Float32 pack/unpack roundtrip
  const vecs = [
    [0.9, 0.1, 0.0, 0.0],
    [0.1, 0.9, 0.0, 0.0],
    [0.0, 0.0, 1.0, 0.0],
  ];
  const bytes = copilot.packVectorsToFloat32Bytes(vecs, 4);
  assert.equal(bytes.byteLength, 3 * 4 * 4);
  const unpacked = copilot.unpackFloat32BytesToVectors(bytes, 3, 4);
  assert.equal(unpacked.length, 3);
  assert.ok(Math.abs(unpacked[0][0] - 0.9) < 1e-5);

  // 5. Hybrid search (BM25 + Vector RRF) + Rerank fusion + Knowledge Base packing
  const chunks = [
    { chunkId: "1:A::0", canonicalKey: "1:A", pageNumber: 5, text: "PPO DRL minimizes makespan on FJSP benchmarks.", embedText: "[Paper A] PPO DRL minimizes makespan on FJSP benchmarks." },
    { chunkId: "1:B::0", canonicalKey: "1:B", pageNumber: 3, text: "Genetic algorithm for FJSP with setup times.", embedText: "[Paper B] Genetic algorithm for FJSP with setup times." },
    { chunkId: "1:C::0", canonicalKey: "1:C", pageNumber: 2, text: "Vision Transformer ImageNet patch classification.", embedText: "[Paper C] Vision Transformer ImageNet patch classification." },
  ];
  const vecMap = new Map([
    ["1:A::0", new Float32Array([0.95, 0.05, 0.0, 0.0, ...Array(28).fill(0)])],
    ["1:B::0", new Float32Array([0.65, 0.35, 0.0, 0.0, ...Array(28).fill(0)])],
    ["1:C::0", new Float32Array([0.0, 0.0, 1.0, 0.0, ...Array(28).fill(0)])],
  ]);
  const qVec = new Float32Array([1.0, 0.0, 0.0, 0.0, ...Array(28).fill(0)]);
  const cands = copilot.searchRagHybrid({
    query: "FJSP PPO makespan",
    queryVector: qVec,
    chunks,
    vectorsByChunkId: vecMap,
    topK: 3,
    maxPerPaper: 2,
  });
  assert.equal(cands[0].chunk.canonicalKey, "1:A");
  assert.ok(cands[0].channels.includes("vector") && cands[0].channels.includes("bm25"));

  const reranked = copilot.applyRagRerankResults(
    cands,
    [
      { index: 1, relevance_score: 0.42 },
      { index: 0, relevance_score: 0.93 },
    ],
    { topN: 2, maxPerPaper: 2 }
  );
  assert.equal(reranked[0].chunk.canonicalKey, "1:A");
  assert.equal(reranked[0].rerankScore, 0.93);

  const packed = copilot.packRagKnowledgeBaseContext({
    scopeTitle: "调度专题",
    query: "FJSP PPO makespan",
    evidenceItems: reranked,
    scopePapers: [
      { canonicalKey: "1:A", title: "PPO for FJSP", shortLabel: "Zhang 2024", authors: "Zhang", year: "2024" },
      { canonicalKey: "1:B", title: "GA for FJSP", shortLabel: "Li 2023", authors: "Li", year: "2023" },
    ],
    indexedPaperCount: 2,
    totalPaperCount: 2,
    usedVector: true,
    usedRerank: true,
  });
  assert.ok(packed.contextText.includes("[文献1 P5]"));
  assert.equal(packed.citedPapers[0].canonicalKey, "1:A");
  assert.equal(packed.evidenceSummary[0].pageNumber, 5);

  // 6. Single-paper long-PDF auto-RAG retrieves matching middle page instead of truncating it out
  const longPages = [];
  for (let i = 1; i <= 30; i += 1) {
    longPages.push(
      i === 17
        ? "Unique ablation experiment shows QuantumAttention reduces latency by 47.3% on MK10."
        : `Filler section ${i} discussing generic background literature and routine setups `.repeat(25)
    );
  }
  const singleRag = copilot.packSinglePaperRagContext({
    canonicalKey: "1:LONG",
    title: "Very Long Survey",
    pages: longPages,
    totalPages: 30,
    query: "QuantumAttention MK10 latency reduction",
    maxChars: 12000,
  });
  assert.equal(singleRag.usedRag, true);
  assert.ok(singleRag.hitPages.includes(17), "middle page 17 must be retrieved by single-paper RAG");
  assert.ok(singleRag.contextText.includes("QuantumAttention"));
});

test("v0.11.0 mingseek.js & api.js RAG wiring guardrails: local profile store, incremental index UI, hybrid+rerank query & source chips", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  const apiSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/api.js", import.meta.url).pathname), "utf8");

  assert.match(apiSrc, /async embedTexts\(/);
  assert.match(apiSrc, /async rerankDocuments\(/);
  assert.match(apiSrc, /\/v1\/copilot\/embeddings/);
  assert.match(apiSrc, /\/v1\/copilot\/rerank/);

  assert.match(msSrc, /_getRagRootDir\(\)/);
  assert.match(msSrc, /async _buildRagIndexForScope\(/);
  assert.match(msSrc, /async _retrieveRagContextForQuestion\(/);
  assert.match(msSrc, /dataset\.msAct = "rag-index"/);
  assert.match(msSrc, /dataset\.msAct = "rag-stop"/);
  assert.match(msSrc, /ms-rag-src-chip/);
  assert.match(msSrc, /packSinglePaperRagContext\(/);
  assert.match(msSrc, /ragAbortController\.abort\(\)/);
});

test("v0.11.1 Knowledge Base recursively collects subcollections, includes standalone PDFs, follows left collection tree & provides scope dropdown", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /_collectCollectionItemsRecursive\(col\)/);
  assert.match(msSrc, /getChildCollections/);
  assert.match(msSrc, /_listLibraryCollectionsTree\(libID\)/);
  assert.match(msSrc, /isStandalonePdf/);
  assert.match(msSrc, /#zotero-collections-tree/);
  assert.match(msSrc, /dataset\.msAct = "rag-scope-menu"/);
  assert.match(msSrc, /state\.loadRadarScope = loadRadarScope/);
});

test("v0.11.2 Knowledge Base scope dropdown is whitelisted in outside-click/mousedown close listeners", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  const hits = msSrc.match(/\.ms-rag-scope-pop,\s*\.ms-rag-scope-btn/g) || [];
  assert.ok(hits.length >= 2, "both root click and doc mousedown close listeners must whitelist rag scope popover");
  assert.match(msSrc, /pop\.dataset\.msMenu = "rag-scope";\s*\n\s*pop\.addEventListener\("mousedown"/);
});

test("v0.11.3 Knowledge Base just-in-time auto pre-read selection, graceful 429 fallback & plain-language UI copy", () => {
  const {
    RAG_AUTO_INDEX_SMALL_SCOPE_MAX,
    RAG_AUTO_INDEX_LARGE_SCOPE_BATCH,
    selectRagPapersForAutoIndex,
  } = copilot;

  assert.equal(RAG_AUTO_INDEX_SMALL_SCOPE_MAX, 15);
  assert.equal(RAG_AUTO_INDEX_LARGE_SCOPE_BATCH, 12);

  // 1. Empty scope -> none
  const empty = selectRagPapersForAutoIndex({ query: "FJSP", unindexedPapers: [] });
  assert.equal(empty.mode, "none");
  assert.equal(empty.papers.length, 0);

  // 2. Small folder (5 papers <= 15) -> pre-read all 5 automatically
  const small5 = Array.from({ length: 5 }, (_, i) => ({
    canonicalKey: `1:S${i}`,
    title: `FJSP Paper ${i}`,
    year: String(2020 + i),
    abstractText: "flexible job shop scheduling",
  }));
  const pickSmall = selectRagPapersForAutoIndex({ query: "Jaya critical path", unindexedPapers: small5 });
  assert.equal(pickSmall.mode, "all");
  assert.equal(pickSmall.papers.length, 5);

  // 3. Large library (25 papers > 15) -> pick top 12 with query-matching papers ranked first, padded by newest year
  const large25 = [];
  for (let i = 0; i < 25; i += 1) {
    large25.push({
      canonicalKey: `1:L${i}`,
      title: i === 7 ? "Hybrid Jaya Algorithm with Multiple Critical Paths for FJSP"
        : (i === 19 ? "Tabu Search and Genetic Neighborhoods for FJSP" : `Unrelated Survey ${i}`),
      year: String(2000 + i),
      abstractText: i === 7 || i === 19 ? "flexible job shop scheduling makespan critical path" : "generic computer vision image classification",
    });
  }
  const pickLarge = selectRagPapersForAutoIndex({
    query: "FJSP Jaya critical path tabu search",
    unindexedPapers: large25,
  });
  assert.equal(pickLarge.mode, "top_relevant");
  assert.equal(pickLarge.totalUnindexed, 25);
  assert.equal(pickLarge.papers.length, 12);
  const top2Keys = pickLarge.papers.slice(0, 2).map((p) => p.canonicalKey);
  assert.ok(top2Keys.includes("1:L7") && top2Keys.includes("1:L19"), "top BM25 matching papers must be prioritized for auto pre-read");

  // 4. Wiring & plain-language UI copy guardrails in mingseek.js (v0.11.4 unified '建立知识库' copy)
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  assert.match(msSrc, /selectRagPapersForAutoIndex\(/);
  assert.match(msSrc, /autoErr && autoErr\.status === 429/);
  assert.match(msSrc, /turn\.ragNotice/);
  assert.match(msSrc, /已入库/);
  assert.match(msSrc, /提问自动建库/);
  assert.match(msSrc, /⚡ 建立知识库/);
  assert.match(msSrc, /⚡ 补充入库/);
  assert.match(msSrc, /清空缓存/);
  assert.ok(!msSrc.includes("⚡ 建全文索引"), "jargon label '⚡ 建全文索引' should be replaced");
  assert.ok(!msSrc.includes("未建全文索引"), "jargon label '未建全文索引' should be replaced");
  assert.ok(!msSrc.includes('"清空索引"'), "jargon label '清空索引' should be replaced");
  assert.ok(!msSrc.includes("⚡ 读入全文"), "v0.11.3 '读入全文' copy should be unified to '建立知识库'");
  assert.ok(!msSrc.includes("提问自动读入"), "v0.11.3 '提问自动读入' copy should be unified to '提问自动建库'");
});

test("v0.11.5 welcome 4 preset cards directly trigger sendUnifiedQuestion instead of only staging to composer", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /const triggerWelcomePreset = async \(pr, pv\) => \{/);
  assert.match(msSrc, /void triggerWelcomePreset\(pr, pv\);/);
  const blockStart = msSrc.indexOf("const triggerWelcomePreset = async");
  const blockEnd = msSrc.indexOf("activePresets.slice(0, 4).forEach", blockStart);
  assert.ok(blockStart > 0 && blockEnd > blockStart, "triggerWelcomePreset helper must precede welcome 4-card grid");
  const helperSrc = msSrc.slice(blockStart, blockEnd);
  assert.match(helperSrc, /void sendUnifiedQuestion\(finalPrompt,/);
  assert.match(helperSrc, /_captureCurrentReaderPageImage/);
  assert.match(helperSrc, /activeMode === "general" && !draftText/);
});

test("v0.11.6 floating history popover across all 4 modes, skillLabel user-turn preservation & safe multi/single/radar/general session switching", () => {
  const {
    parsePersistedHistoryStore,
    serializePersistedHistoryStore,
    upsertPersistedSingleSession,
    deletePersistedSingleSession,
    upsertPersistedRadarSession,
    deletePersistedRadarSession,
    upsertPersistedGeneralSession,
    deletePersistedGeneralSession,
    upsertPersistedMultiSession,
    deriveSessionTitleFromTurns,
  } = copilot;

  // 1. User turns triggered via preset cards (empty content + skillLabel) must NOT be dropped
  const presetTurns = [
    { role: "user", content: "", skillLabel: "总结全文" },
    {
      role: "assistant",
      content: "核心结论 [文献1 P4]",
      ragMeta: { indexedCount: 5, totalCount: 5, usedVector: true, usedRerank: true },
      ragSources: [{ paperIndex: 1, canonicalKey: "1:AAA", shortLabel: "Fan 2021", title: "Hybrid Jaya", pageNumber: 4, score: 0.91, preview: "critical path" }],
      ragCitedPapers: [{ canonicalKey: "1:AAA", itemKey: "AAA", libraryID: 1, title: "Hybrid Jaya", shortLabel: "Fan 2021" }],
    },
  ];
  assert.equal(deriveSessionTitleFromTurns(presetTurns), "总结全文");

  // 2. Roundtrip persistence for singleSessions, radarSessions, generalSessions, multiSessions
  let store = upsertPersistedSingleSession(null, "sg-1", {
    canonicalKey: "1:AAA",
    paperTitle: "ReEvo",
    turns: presetTurns,
    now: 1700000100000,
  });
  store = upsertPersistedRadarSession(store, "rd-1", {
    scope: "collection",
    collectionID: 42,
    scopeTitle: "FJSP",
    turns: presetTurns,
    now: 1700000200000,
  });
  store = upsertPersistedGeneralSession(store, "gn-1", {
    turns: [{ role: "user", content: "润色这段英文" }, { role: "assistant", content: "Polished version" }],
    now: 1700000300000,
  });
  store = upsertPersistedMultiSession(store, "ms-1", {
    title: "对比 2 篇",
    papers: [{ canonicalKey: "1:AAA", title: "ReEvo" }, { canonicalKey: "1:BBB", title: "VRPAgent" }],
    turns: presetTurns,
    now: 1700000400000,
  });

  const reloaded = parsePersistedHistoryStore(serializePersistedHistoryStore(store));
  assert.equal(reloaded.singleSessions["sg-1"].turns.length, 2);
  assert.equal(reloaded.singleSessions["sg-1"].turns[0].skillLabel, "总结全文");
  assert.equal(reloaded.radarSessions["rd-1"].scopeTitle, "FJSP");
  assert.equal(reloaded.radarSessions["rd-1"].turns[1].ragSources[0].pageNumber, 4);
  assert.equal(reloaded.radarSessions["rd-1"].turns[1].ragCitedPapers[0].canonicalKey, "1:AAA");
  assert.equal(reloaded.generalSessions["gn-1"].turns.length, 2);
  assert.equal(reloaded.multiSessions["ms-1"].turns.length, 2);

  const afterDel = deletePersistedGeneralSession(
    deletePersistedRadarSession(deletePersistedSingleSession(reloaded, "sg-1"), "rd-1"),
    "gn-1"
  );
  assert.equal(afterDel.singleSessions, undefined);
  assert.equal(afterDel.radarSessions, undefined);
  assert.equal(afterDel.generalSessions, undefined);

  // 3. UI guardrails: floating popover (not inline strip), all 4 modes enabled, mousedown stopPropagation & race-safe multiLoadSeq
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");
  assert.match(msSrc, /ms-mp-popover is-down ms-hist-popover/);
  assert.match(msSrc, /hp\.dataset\.msMenu = "history"/);
  assert.match(msSrc, /hp\.addEventListener\("mousedown"/);
  assert.match(msSrc, /buildActiveModeHistoryList/);
  assert.match(msSrc, /hdr\.appendChild\(hp\)/);
  assert.ok(!msSrc.includes('if (activeMode === "multi" && state.historyOpen)'), "inline multi-only history strip must be replaced by floating popover");
});

test("v0.11.7 auto knowledge base build displays a calm first-build hint line below progress", () => {
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const msSrc = nodeFs.readFileSync(nodePath.resolve(new URL("../content/mingseek.js", import.meta.url).pathname), "utf8");

  assert.match(msSrc, /assistantTurn\.ragStageHint = "首次建库需稍等片刻，完成后本地自动缓存，后续提问秒级响应。"/);
  assert.match(msSrc, /ms-rag-stage-hint/);
});

test("v0.11.8 opt-in privacy-safe telemetry sanitizer, batcher & prefs/mingseek guardrails", async () => {
  const { sanitizeTelemetryProps, sanitizeTelemetryEvent, createTelemetryBatcher } = copilot;

  // 1. Strict client-side privacy stripping
  const cleanProps = sanitizeTelemetryProps({
    mode: "radar",
    view_mode: "dock",
    paper_count: 5,
    has_image: true,
    title: "SECRET_PAPER_TITLE",
    question: "SECRET_PROMPT",
    file_path: "C:/secret/a.pdf",
    author: "Alice",
    long_val: "x".repeat(80),
  });
  assert.deepEqual(cleanProps, { mode: "radar", view_mode: "dock", paper_count: 5, has_image: true });

  // 2. Event name validation
  assert.equal(sanitizeTelemetryEvent("INVALID EVENT!", { mode: "single" }), null);
  const validEv = sanitizeTelemetryEvent("workspace_open", { mode: "single", title: "drop me" }, 1700000000000);
  assert.deepEqual(validEv, { event_name: "workspace_open", props: { mode: "single" }, ts_ms: 1700000000000 });

  // 3. Batcher auto-flushes on maxBatch & clears cleanly when user opts out
  const flushed = [];
  const batcher = createTelemetryBatcher({
    maxBatch: 2,
    onFlush: async (batch) => { flushed.push(batch); },
  });
  batcher.track("workspace_open", { mode: "radar" });
  assert.equal(batcher.size(), 1);
  batcher.track("mode_switch", { mode: "single" });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(flushed.length, 1);
  assert.equal(flushed[0].length, 2);
  batcher.track("preset_click", { mode: "single" });
  batcher.clear();
  assert.equal(batcher.size(), 0);

  // 4. Wiring guardrails: prefs default, settings checkbox, hard apiToken + telemetryEnabled gate
  const nodeFs = require("node:fs");
  const nodePath = require("node:path");
  const baseDir = nodePath.resolve(new URL("..", import.meta.url).pathname);
  const prefsSrc = nodeFs.readFileSync(nodePath.join(baseDir, "prefs.js"), "utf8");
  const prefXml = nodeFs.readFileSync(nodePath.join(baseDir, "content/preferences.xhtml"), "utf8");
  const msSrc = nodeFs.readFileSync(nodePath.join(baseDir, "content/mingseek.js"), "utf8");

  assert.match(prefsSrc, /pref\("extensions\.mingseek\.telemetryEnabled",\s*true\)/);
  assert.match(prefXml, /id="ms-telemetry-enabled"/);
  assert.match(msSrc, /if \(!cfg\.apiToken \|\| !cfg\.telemetryEnabled\) return;/);
  assert.match(msSrc, /this\._clearTelemetryQueue\(\)/);
  assert.match(msSrc, /_trackTelemetry\("workspace_open"/);
  assert.match(msSrc, /_trackTelemetry\("rag_cap_429"/);
});
