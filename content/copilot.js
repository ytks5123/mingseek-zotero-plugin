/* MingSeek Copilot pure helpers for Zotero 7-11 plugin (importable in Node tests). */
(function (globalScope) {
  "use strict";

  const COMPLETED_JOB_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
  const COMPLETED_JOB_PRUNE_MS = 14 * 24 * 60 * 60 * 1000;
  const MAX_COMPLETED_JOB_ENTRIES = 200;
  const DEFAULT_CONTEXT_MAX_CHARS = 28000;

  const QUICK_PROMPTS = [
    {
      id: "summary",
      label: "3 句话总结",
      prompt: "请用 3 句话概括这篇论文的研究问题、核心方法与最主要结论。",
    },
    {
      id: "method",
      label: "拆解方法",
      prompt: "请分步骤拆解这篇论文的核心方法、关键技术设计或数学直觉，并指出相对前人的创新点。",
    },
    {
      id: "experiments",
      label: "实验与局限",
      prompt: "请总结这篇论文的关键实验结果、对比基线，以及作者提到或隐含的局限性。",
    },
    {
      id: "explain_selection",
      label: "解释选区",
      requiresSelection: true,
      prompt: "请结合论文上下文，通俗准确地解释我当前划选的这段文字或公式，并说明它在全文中的作用。",
    },
  ];

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatCitationsPlain(text) {
    return String(text == null ? "" : text).replace(
      /\[P(\d+)\|[A-Za-z0-9_-]+\]/g,
      "[第$1页]"
    );
  }

  function parseCompletedJobs(rawJson, nowMs = Date.now()) {
    let parsed = null;
    try {
      parsed = typeof rawJson === "string" ? JSON.parse(rawJson || "{}") : rawJson;
    } catch {
      return {};
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const cutoff = nowMs - COMPLETED_JOB_PRUNE_MS;
    const entries = [];
    for (const [key, val] of Object.entries(parsed)) {
      if (!key || !val || typeof val !== "object" || !val.jobId) continue;
      const completedAt = Number(val.completedAt || 0);
      if (completedAt > 0 && completedAt < cutoff) continue;
      entries.push([
        String(key),
        {
          jobId: String(val.jobId),
          title: String(val.title || ""),
          completedAt: completedAt || nowMs,
          expiresAt: Number(val.expiresAt || (completedAt || nowMs) + COMPLETED_JOB_RETENTION_MS),
        },
      ]);
    }
    entries.sort((a, b) => (b[1].completedAt || 0) - (a[1].completedAt || 0));
    const trimmed = entries.slice(0, MAX_COMPLETED_JOB_ENTRIES);
    const out = {};
    for (const [k, v] of trimmed) out[k] = v;
    return out;
  }

  function recordCompletedJob(storeObj, { itemKeys = [], jobId, title = "", nowMs = Date.now() }) {
    const next = parseCompletedJobs(storeObj, nowMs);
    const cleanJobId = String(jobId || "").trim();
    if (!cleanJobId) return next;
    const entry = {
      jobId: cleanJobId,
      title: String(title || "").slice(0, 200),
      completedAt: nowMs,
      expiresAt: nowMs + COMPLETED_JOB_RETENTION_MS,
    };
    for (const rawKey of itemKeys || []) {
      const k = String(rawKey || "").trim();
      if (k) next[k] = { ...entry };
    }
    return parseCompletedJobs(next, nowMs);
  }

  function getActiveJobForItemKeys(storeObj, itemKeys = [], nowMs = Date.now()) {
    const clean = parseCompletedJobs(storeObj, nowMs);
    let best = null;
    for (const rawKey of itemKeys || []) {
      const k = String(rawKey || "").trim();
      if (!k || !clean[k]) continue;
      const rec = clean[k];
      if (rec.expiresAt && rec.expiresAt <= nowMs) continue;
      if (!best || (rec.completedAt || 0) > (best.completedAt || 0)) {
        best = rec;
      }
    }
    return best;
  }

  function removeCompletedJobById(storeObj, jobId, nowMs = Date.now()) {
    const clean = parseCompletedJobs(storeObj, nowMs);
    const target = String(jobId || "").trim();
    if (!target) return clean;
    for (const key of Object.keys(clean)) {
      if (clean[key] && clean[key].jobId === target) {
        delete clean[key];
      }
    }
    return clean;
  }

  function trimContextText(rawText, maxChars = DEFAULT_CONTEXT_MAX_CHARS) {
    const cleaned = String(rawText == null ? "" : rawText)
      .replace(/\r\n?/g, "\n")
      .replace(/\u0000/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    const limit = Math.max(2000, Number(maxChars) || DEFAULT_CONTEXT_MAX_CHARS);
    if (cleaned.length <= limit) return cleaned;
    const headLen = Math.floor(limit * 0.72);
    const marker = "\n\n…[本地全文中段已按长度上限截断，以下为文末部分]…\n\n";
    const tailLen = Math.max(500, limit - headLen - marker.length);
    return cleaned.slice(0, headLen).trimEnd() + marker + cleaned.slice(-tailLen).trimStart();
  }

  function buildItemMetadataSummary(meta = {}) {
    const lines = [];
    const title = String(meta.title || "").trim();
    const authors = Array.isArray(meta.authors)
      ? meta.authors.map((a) => String(a || "").trim()).filter(Boolean).slice(0, 12)
      : [];
    const date = String(meta.date || "").trim();
    const venue = String(meta.publicationTitle || meta.venue || "").trim();
    const doi = String(meta.doi || "").trim();
    const tags = Array.isArray(meta.tags)
      ? meta.tags.map((t) => String(t || "").trim()).filter(Boolean).slice(0, 10)
      : [];
    const abstractNote = String(meta.abstractNote || meta.abstract || "").trim();

    if (title) lines.push(`标题：${title}`);
    if (authors.length) lines.push(`作者：${authors.join(", ")}`);
    if (date) lines.push(`日期：${date}`);
    if (venue) lines.push(`出处：${venue}`);
    if (doi) lines.push(`DOI：${doi}`);
    if (tags.length) lines.push(`标签：${tags.join("、")}`);
    if (abstractNote) lines.push(`摘要：${abstractNote.slice(0, 1200)}`);

    return lines.join("\n").slice(0, 2000);
  }

  function parseSseEventBlock(rawBlock) {
    const lines = String(rawBlock || "").split("\n");
    const dataLines = [];
    for (const line of lines) {
      if (!line || line.startsWith(":")) continue;
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).replace(/^ /, ""));
      }
    }
    if (!dataLines.length) return null;
    const payloadStr = dataLines.join("\n").trim();
    if (!payloadStr || payloadStr === "[DONE]") return null;
    try {
      return JSON.parse(payloadStr);
    } catch {
      return null;
    }
  }

  async function parseSseStream(response, { onDelta = null, onDone = null, onError = null, TextDecoderCtor = null } = {}) {
    let fullText = "";
    let doneEvent = null;
    let streamError = null;

    const handleEvent = (ev) => {
      if (!ev || typeof ev !== "object") return;
      if (ev.type === "delta") {
        const piece = typeof ev.text === "string" ? ev.text : "";
        if (piece) {
          fullText += piece;
          if (typeof onDelta === "function") onDelta(piece, fullText);
        }
        return;
      }
      if (ev.type === "done") {
        doneEvent = ev;
        if (typeof onDone === "function") onDone(ev, fullText);
        return;
      }
      if (ev.type === "error") {
        const detail = String(ev.detail || ev.message || "AI 研读流式输出中断");
        streamError = new Error(detail);
        if (typeof onError === "function") onError(streamError, ev);
      }
    };

    const drainBuffer = (buf, flushAll = false) => {
      const normalized = buf.replace(/\r\n?/g, "\n");
      const parts = normalized.split("\n\n");
      const tail = flushAll ? "" : parts.pop();
      for (const block of parts) {
        const ev = parseSseEventBlock(block);
        if (ev) handleEvent(ev);
      }
      if (flushAll && tail) {
        const ev = parseSseEventBlock(tail);
        if (ev) handleEvent(ev);
      }
      return tail;
    };

    if (response && response.body && typeof response.body.getReader === "function") {
      const TDCtor =
        typeof TextDecoderCtor === "function"
          ? TextDecoderCtor
          : (typeof TextDecoder === "function" ? TextDecoder : null);
      if (!TDCtor) {
        const fallbackText = await response.text();
        drainBuffer(fallbackText, true);
      } else {
        const decoder = new TDCtor("utf-8");
        const reader = response.body.getReader();
        let buffer = "";
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              buffer += decoder.decode(value, { stream: true });
              buffer = drainBuffer(buffer, false);
              if (streamError) break;
            }
          }
          buffer += decoder.decode();
          if (buffer.trim() && !streamError) {
            drainBuffer(buffer, true);
          }
        } finally {
          try {
            reader.releaseLock();
          } catch {
            // ignore
          }
        }
      }
    } else if (response && typeof response.text === "function") {
      const fallbackText = await response.text();
      drainBuffer(fallbackText, true);
    }

    if (streamError) {
      throw streamError;
    }
    return { text: fullText, doneEvent };
  }

  function tokenizeInlineMarkdown(text) {
    const src = formatCitationsPlain(text);
    const tokens = [];
    const regex = /(`[^`\n]+`|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\[第\d+页\])/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(src)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: "text", text: src.slice(lastIndex, match.index) });
      }
      const raw = match[0];
      if (raw.startsWith("`") && raw.endsWith("`")) {
        tokens.push({ type: "code", text: raw.slice(1, -1) });
      } else if (raw.startsWith("**") && raw.endsWith("**")) {
        tokens.push({ type: "strong", text: raw.slice(2, -2) });
      } else if (raw.startsWith("*") && raw.endsWith("*")) {
        tokens.push({ type: "em", text: raw.slice(1, -1) });
      } else if (/^\[第\d+页\]$/.test(raw)) {
        tokens.push({ type: "cite", text: raw });
      } else {
        tokens.push({ type: "text", text: raw });
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < src.length) {
      tokens.push({ type: "text", text: src.slice(lastIndex) });
    }
    return tokens;
  }

  function parseMarkdownBlocks(markdown) {
    const lines = String(markdown == null ? "" : markdown).replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        i += 1;
        continue;
      }

      // Fenced code block
      if (/^```/.test(line.trim())) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        blocks.push({ type: "code", text: codeLines.join("\n") });
        continue;
      }

      // Heading (# .. ####)
      const hMatch = /^(#{1,4})\s+(.+)$/.exec(line.trim());
      if (hMatch) {
        blocks.push({ type: "heading", level: hMatch[1].length, text: hMatch[2].trim() });
        i += 1;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(line.trim())) {
        const qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i += 1;
        }
        blocks.push({ type: "blockquote", text: qLines.join("\n") });
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(line.trim())) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
          i += 1;
        }
        blocks.push({ type: "ul", items });
        continue;
      }

      // Ordered list
      if (/^\d+[.)]\s+/.test(line.trim())) {
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
          i += 1;
        }
        blocks.push({ type: "ol", items });
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^```/.test(lines[i].trim()) &&
        !/^#{1,4}\s+/.test(lines[i].trim()) &&
        !/^>\s?/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim())
      ) {
        pLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: "paragraph", text: pLines.join("\n") });
    }

    return blocks;
  }

  function renderInlineTokensToHtml(text) {
    return tokenizeInlineMarkdown(text)
      .map((tok) => {
        if (tok.type === "code") return `<code>${escapeHtml(tok.text)}</code>`;
        if (tok.type === "strong") return `<strong>${escapeHtml(tok.text)}</strong>`;
        if (tok.type === "em") return `<em>${escapeHtml(tok.text)}</em>`;
        if (tok.type === "cite") return `<strong>${escapeHtml(tok.text)}</strong>`;
        return escapeHtml(tok.text).replace(/\n/g, "<br/>");
      })
      .join("");
  }

  function renderMarkdownToHtml(markdown) {
    const blocks = parseMarkdownBlocks(markdown);
    return blocks
      .map((blk) => {
        if (blk.type === "code") {
          return `<pre><code>${escapeHtml(blk.text)}</code></pre>`;
        }
        if (blk.type === "heading") {
          const lvl = Math.min(4, Math.max(2, blk.level + 1));
          return `<h${lvl}>${renderInlineTokensToHtml(blk.text)}</h${lvl}>`;
        }
        if (blk.type === "blockquote") {
          return `<blockquote><p>${renderInlineTokensToHtml(blk.text)}</p></blockquote>`;
        }
        if (blk.type === "ul") {
          return `<ul>${blk.items.map((it) => `<li>${renderInlineTokensToHtml(it)}</li>`).join("")}</ul>`;
        }
        if (blk.type === "ol") {
          return `<ol>${blk.items.map((it) => `<li>${renderInlineTokensToHtml(it)}</li>`).join("")}</ol>`;
        }
        return `<p>${renderInlineTokensToHtml(blk.text)}</p>`;
      })
      .join("\n");
  }

  function formatTimestamp(ms) {
    const d = new Date(Number(ms || Date.now()));
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function buildZoteroNoteHtml({
    title = "",
    modeLabel = "本地全文",
    selectedText = "",
    turns = [],
    createdAt = Date.now(),
  }) {
    const cleanTitle = String(title || "未命名文献").trim();
    const parts = [
      `<h2>明识 AI 研读笔记 · ${escapeHtml(cleanTitle)}</h2>`,
      `<p><em>记录时间：${escapeHtml(formatTimestamp(createdAt))} ｜ 研读模式：${escapeHtml(modeLabel || "本地全文")}</em></p>`,
    ];
    const cleanSel = String(selectedText || "").trim();
    if (cleanSel) {
      parts.push(`<blockquote><p><strong>聚焦选区：</strong>${escapeHtml(cleanSel)}</p></blockquote>`);
    }
    for (const turn of turns || []) {
      if (!turn) continue;
      const role = turn.role === "user" ? "user" : "assistant";
      const content = String(turn.content || "").trim();
      if (!content) continue;
      if (role === "user") {
        parts.push(`<hr/>`);
        parts.push(`<p><strong>问：</strong>${escapeHtml(content).replace(/\n/g, "<br/>")}</p>`);
      } else {
        parts.push(`<div><strong>明识 AI 答：</strong>${renderMarkdownToHtml(content)}</div>`);
      }
    }
    return `<div class="mingseek-ai-note">\n${parts.join("\n")}\n</div>`;
  }

  const exportsObj = {
    COMPLETED_JOB_RETENTION_MS,
    COMPLETED_JOB_PRUNE_MS,
    MAX_COMPLETED_JOB_ENTRIES,
    DEFAULT_CONTEXT_MAX_CHARS,
    QUICK_PROMPTS,
    escapeHtml,
    formatCitationsPlain,
    parseCompletedJobs,
    recordCompletedJob,
    getActiveJobForItemKeys,
    removeCompletedJobById,
    trimContextText,
    buildItemMetadataSummary,
    parseSseEventBlock,
    parseSseStream,
    tokenizeInlineMarkdown,
    parseMarkdownBlocks,
    renderMarkdownToHtml,
    buildZoteroNoteHtml,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  globalScope.MingSeekCopilot = exportsObj;
})(typeof _globalThis !== "undefined" ? _globalThis : (typeof globalThis !== "undefined" ? globalThis : this));
