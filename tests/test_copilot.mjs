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

    // 2. Channel A (active jobId + selectedText)
    const rA = await client.streamDualChannelCopilotChat({
      jobId: "job-live",
      question: "解释核心方程",
      selectedText: "Attention(Q, K, V)",
      history: [],
    });
    assert.equal(rA.channel, "job");
    assert.equal(rA.fellBackFromJob, false);
    assert.equal(rA.text, "双语精读结果 [P2|n000009]");
    const jobReq = requests.find((r) => r.url === "/v1/jobs/job-live/copilot/chat");
    assert.equal(jobReq.body.selected_text, "Attention(Q, K, V)");
    assert.equal(jobReq.auth, "Bearer msk_copilot_test_token_123456");

    // 3. Automatic silent fallback from expired job (410) -> Channel B (text-chat)
    let fallbackStatus = 0;
    const rB = await client.streamDualChannelCopilotChat({
      jobId: "job-expired",
      question: "总结全文",
      title: "Paper X",
      metadata: "Authors: A, B",
      contextText: "Fulltext content of paper X",
      selectedText: "Selected sentence",
      onFallbackToText: (st) => { fallbackStatus = st; },
    });
    assert.equal(fallbackStatus, 410);
    assert.equal(rB.channel, "text");
    assert.equal(rB.fellBackFromJob, true);
    assert.equal(rB.text, "本地全文回答：基于 Zotero 本地索引");
    assert.equal(rB.doneEvent.credit_cost, 10);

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
