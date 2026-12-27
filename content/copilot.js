/* MingSeek Copilot pure helpers for Zotero 7-11 plugin (importable in Node tests). */
(function (globalScope) {
  "use strict";

  const COMPLETED_JOB_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
  const COMPLETED_JOB_PRUNE_MS = 14 * 24 * 60 * 60 * 1000;
  const MAX_COMPLETED_JOB_ENTRIES = 200;
  const DEFAULT_CONTEXT_MAX_CHARS = 28000;
  const DEFAULT_SSE_IDLE_TIMEOUT_MS = 90000;

  const QUICK_PROMPTS = [
    {
      id: "summary",
      label: "总结全文",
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
      prompt: "请结合论文上下文，通俗准确地解释我当前划选的文字或公式；如有多段选文，请对比分析它们的联系与差异，并说明在全文中的作用。",
    },
  ];

  const SELECTION_ACTIONS = [
    {
      id: "explain",
      label: "解释",
      title: "用明识 AI 结合上下文解释这段内容",
      prompt: "请结合论文上下文，通俗准确地解释这段文字或公式，并说明它在全文中的作用。",
    },
    {
      id: "translate",
      label: "翻译",
      title: "用明识 AI 专业学术翻译这段选区",
      prompt: "请将这段英文准确翻译为流畅、专业的中文学术表达，必要时简短注解关键术语。",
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
    let out = String(text == null ? "" : text).replace(
      /\[P(\d+)\|[A-Za-z0-9_-]+\]/g,
      "[第$1页]"
    );
    // Collapse consecutive duplicate page badges like "[第4页] [第4页]" -> "[第4页]"
    let prev = "";
    while (prev !== out) {
      prev = out;
      out = out.replace(/(\[\s*第\s*\d+\s*页\s*\])(?:\s*\1)+/g, "$1");
    }
    return out;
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

  function buildShortPaperPill({ title = "", authors = [], date = "" } = {}) {
    const cleanAuthors = Array.isArray(authors)
      ? authors.map((a) => String(a || "").trim()).filter(Boolean)
      : [];
    const yearMatch = /\b(19|20)\d{2}\b/.exec(String(date || ""));
    const year = yearMatch ? yearMatch[0] : "";
    if (cleanAuthors.length) {
      const first = cleanAuthors[0];
      const parts = first.split(/\s+/);
      const surname = /[\u4e00-\u9fff]/.test(first) ? first : (parts[parts.length - 1] || first);
      const authorLabel = cleanAuthors.length > 1 ? `${surname} 等` : surname;
      return year ? `${authorLabel}, ${year}` : authorLabel;
    }
    const cleanTitle = String(title || "当前文献").trim();
    return cleanTitle.length > 20 ? `${cleanTitle.slice(0, 20)}…` : cleanTitle;
  }

  function formatCompactCredits(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return "";
    if (num >= 10000) return `${(num / 10000).toFixed(1).replace(/\.0$/, "")}万`;
    return String(Math.round(num));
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

  function createSseTimeoutError(stage = "idle", message = "") {
    const isConnect = stage === "connect";
    const err = new Error(
      message || (isConnect ? "连接明识服务器超时（请检查网络/代理）" : "模型响应超时")
    );
    err.code = isConnect ? "MINGSEEK_CONNECT_TIMEOUT" : "MINGSEEK_IDLE_TIMEOUT";
    err.isTimeout = true;
    err.timeoutStage = isConnect ? "connect" : "idle";
    return err;
  }

  async function parseSseStream(
    response,
    {
      onDelta = null,
      onReasoning = null,
      onDone = null,
      onError = null,
      TextDecoderCtor = null,
      idleTimeoutMs = DEFAULT_SSE_IDLE_TIMEOUT_MS,
      signal = undefined,
      onIdleTimeout = null,
      setTimeoutFn = null,
      clearTimeoutFn = null,
    } = {}
  ) {
    let fullText = "";
    let reasoningText = "";
    let doneEvent = null;
    let streamError = null;

    const setTo = typeof setTimeoutFn === "function"
      ? setTimeoutFn
      : (typeof setTimeout === "function" ? setTimeout.bind(globalThis) : null);
    const clearTo = typeof clearTimeoutFn === "function"
      ? clearTimeoutFn
      : (typeof clearTimeout === "function" ? clearTimeout.bind(globalThis) : null);
    const effectiveIdleMs = (idleTimeoutMs === 0 || idleTimeoutMs === null)
      ? 0
      : (Number.isFinite(Number(idleTimeoutMs)) && Number(idleTimeoutMs) > 0
        ? Number(idleTimeoutMs)
        : DEFAULT_SSE_IDLE_TIMEOUT_MS);

    const makeAbortError = () => {
      const e = new Error("The operation was aborted.");
      e.name = "AbortError";
      return e;
    };

    const raceWithIdleAndAbort = (promise, { onTimeoutCancel = null } = {}) => {
      if (signal && signal.aborted) {
        if (typeof onTimeoutCancel === "function") {
          try { onTimeoutCancel(); } catch {}
        }
        return Promise.reject(makeAbortError());
      }
      if (!effectiveIdleMs && !signal) {
        return promise;
      }
      return new Promise((resolve, reject) => {
        let settled = false;
        let timerId = null;
        let onAbort = null;
        const cleanup = () => {
          if (timerId !== null && clearTo) {
            try { clearTo(timerId); } catch {}
            timerId = null;
          }
          if (onAbort && signal && typeof signal.removeEventListener === "function") {
            try { signal.removeEventListener("abort", onAbort); } catch {}
            onAbort = null;
          }
        };
        if (effectiveIdleMs > 0 && setTo) {
          timerId = setTo(() => {
            if (settled) return;
            settled = true;
            cleanup();
            if (typeof onTimeoutCancel === "function") {
              try { onTimeoutCancel(); } catch {}
            }
            if (typeof onIdleTimeout === "function") {
              try { onIdleTimeout(); } catch {}
            }
            reject(createSseTimeoutError("idle"));
          }, effectiveIdleMs);
        }
        if (signal && typeof signal.addEventListener === "function") {
          onAbort = () => {
            if (settled) return;
            settled = true;
            cleanup();
            if (typeof onTimeoutCancel === "function") {
              try { onTimeoutCancel(); } catch {}
            }
            reject(makeAbortError());
          };
          signal.addEventListener("abort", onAbort, { once: true });
        }
        Promise.resolve(promise).then(
          (val) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(val);
          },
          (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(err);
          }
        );
      });
    };

    const handleEvent = (ev) => {
      if (!ev || typeof ev !== "object") return;
      if (ev.type === "reasoning") {
        const piece = typeof ev.text === "string" ? ev.text : "";
        if (piece) {
          reasoningText += piece;
          if (typeof onReasoning === "function") onReasoning(piece, reasoningText);
        }
        return;
      }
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
        const fallbackText = await raceWithIdleAndAbort(response.text());
        drainBuffer(fallbackText, true);
      } else {
        const decoder = new TDCtor("utf-8");
        const reader = response.body.getReader();
        let buffer = "";
        const cancelReader = () => {
          try {
            const p = reader.cancel();
            if (p && typeof p.catch === "function") p.catch(() => {});
          } catch {
            // ignore
          }
        };
        try {
          while (true) {
            const { value, done } = await raceWithIdleAndAbort(reader.read(), {
              onTimeoutCancel: cancelReader,
            });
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
      const fallbackText = await raceWithIdleAndAbort(response.text());
      drainBuffer(fallbackText, true);
    }

    if (streamError) {
      throw streamError;
    }
    return { text: fullText, reasoning: reasoningText, doneEvent };
  }

  function parseCitationPage(citeText) {
    const s = String(citeText || "").trim();
    const m =
      s.match(/^\[\s*第\s*(\d+)(?:\s*[-–—~至]\s*\d+)?\s*页\s*\]$/) ||
      s.match(/^\[\s*(?:pp?\.?|P)\s*(\d+)(?:\s*[-–—~]\s*\d+)?\s*\]$/i);
    if (!m) return null;
    const page = parseInt(m[1], 10);
    return Number.isFinite(page) && page > 0 ? page : null;
  }

  /* ---------------- Zero-dependency LaTeX -> MathML AST converter ---------------- */

  const LATEX_SYMBOLS = {
    // Lowercase Greek
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ϵ", varepsilon: "ε",
    zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ",
    lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", varpi: "ϖ",
    rho: "ρ", varrho: "ϱ", sigma: "σ", varsigma: "ς", tau: "τ", upsilon: "υ",
    phi: "ϕ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
    // Uppercase Greek
    Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π",
    Sigma: "Σ", Upsilon: "Υ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
    // Special identifiers
    infty: "∞", partial: "∂", nabla: "∇", ell: "ℓ", hbar: "ℏ", imath: "ı", jmath: "ȷ",
    emptyset: "∅", varnothing: "∅", aleph: "ℵ", wp: "℘", Re: "ℜ", Im: "ℑ",
    // Relations & operators
    le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈",
    equiv: "≡", sim: "∼", simeq: "≃", cong: "≅", propto: "∝", prec: "≺", succ: "≻",
    preceq: "≼", succeq: "≽", ll: "≪", gg: "≫", doteq: "≐", asymp: "≍",
    pm: "±", mp: "∓", times: "×", div: "÷", cdot: "·", ast: "∗", star: "⋆",
    circ: "∘", bullet: "•", oplus: "⊕", ominus: "⊖", otimes: "⊗", odot: "⊙",
    in: "∈", notin: "∉", ni: "∋", subset: "⊂", supset: "⊃", subseteq: "⊆", supseteq: "⊇",
    nsubseteq: "⊈", cup: "∪", cap: "∩", setminus: "∖", sqcup: "⊔", sqcap: "⊓",
    forall: "∀", exists: "∃", nexists: "∄", neg: "¬", lnot: "¬", land: "∧", wedge: "∧",
    lor: "∨", vee: "∨", top: "⊤", bot: "⊥", perp: "⊥", parallel: "∥", mid: "∣", nmid: "∤",
    vdash: "⊢", models: "⊨",
    // Arrows
    to: "→", rightarrow: "→", gets: "←", leftarrow: "←", leftrightarrow: "↔",
    Rightarrow: "⇒", Leftarrow: "⇐", Leftrightarrow: "⇔", iff: "⟺", implies: "⟹",
    longrightarrow: "⟶", longleftarrow: "⟵", longleftrightarrow: "⟷",
    mapsto: "↦", longmapsto: "⟼", uparrow: "↑", downarrow: "↓", updownarrow: "↕",
    nearrow: "↗", searrow: "↘", swarrow: "↙", nwarrow: "↖",
    // Delimiters & misc
    langle: "⟨", rangle: "⟩", lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉",
    lbrace: "{", rbrace: "}", vert: "|", Vert: "‖", backslash: "\\",
    cdots: "⋯", ldots: "…", dots: "…", vdots: "⋮", ddots: "⋱",
    angle: "∠", triangle: "△", triangledown: "▽", square: "□", diamond: "◇",
    dagger: "†", ddagger: "‡", prime: "′",
    // Escaped literals
    "{": "{", "}": "}", "%": "%", "_": "_", "&": "&", "#": "#", "$": "$", "|": "‖",
  };

  const LATEX_BIG_OPS = {
    sum: "∑", prod: "∏", coprod: "∐", int: "∫", iint: "∬", iiint: "∭", oint: "∮",
    bigcup: "⋃", bigcap: "⋂", bigvee: "⋁", bigwedge: "⋀", bigoplus: "⨁", bigotimes: "⨂", bigsqcup: "⨆",
  };

  const LATEX_LIMIT_FUNCS = new Set([
    "lim", "limsup", "liminf", "max", "min", "sup", "inf", "argmax", "argmin",
  ]);

  const LATEX_STD_FUNCS = new Set([
    "sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan",
    "sinh", "cosh", "tanh", "coth", "exp", "log", "ln", "lg", "det", "dim",
    "gcd", "hom", "ker", "Pr", "deg", "arg", "mod", "bmod", "pmod", "rank", "tr", "var", "cov",
    "lim", "limsup", "liminf", "max", "min", "sup", "inf", "argmax", "argmin",
  ]);

  const LATEX_ACCENTS = {
    hat: "^", widehat: "^", tilde: "~", widetilde: "~", bar: "¯", overline: "¯",
    vec: "→", dot: "˙", ddot: "¨", check: "ˇ", breve: "˘", acute: "´", grave: "`",
    overbrace: "⏞",
  };

  const LATEX_UNDER = {
    underline: "_", underbrace: "⏟",
  };

  const BLACKBOARD_MAP = {
    A: "𝔸", B: "𝔹", C: "ℂ", D: "𝔻", E: "𝔼", F: "𝔽", G: "𝔾", H: "ℍ", I: "𝕀",
    J: "𝕁", K: "𝕂", L: "𝕃", M: "𝕄", N: "ℕ", O: "𝕆", P: "ℙ", Q: "ℚ", R: "ℝ",
    S: "𝕊", T: "𝕋", U: "𝕌", V: "𝕍", W: "𝕎", X: "𝕏", Y: "𝕐", Z: "ℤ", "1": "𝟙",
  };

  const CALLIGRAPHIC_MAP = {
    A: "𝒜", B: "ℬ", C: "𝒞", D: "𝒟", E: "ℰ", F: "ℱ", G: "𝒢", H: "ℋ", I: "ℐ",
    J: "𝒥", K: "𝒦", L: "ℒ", M: "ℳ", N: "𝒩", O: "𝒪", P: "𝒫", Q: "𝒬", R: "ℛ",
    S: "𝒮", T: "𝒯", U: "𝒰", V: "𝒱", W: "𝒲", X: "𝒳", Y: "𝒴", Z: "𝒵",
  };

  const ENV_DELIMS = {
    pmatrix: ["(", ")"],
    bmatrix: ["[", "]"],
    Bmatrix: ["{", "}"],
    vmatrix: ["|", "|"],
    Vmatrix: ["‖", "‖"],
    cases: ["{", ""],
    dcases: ["{", ""],
  };

  function mEl(tag, children = [], attrs = null) {
    const node = { tag };
    if (attrs && Object.keys(attrs).length) node.attrs = attrs;
    if (typeof children === "string") {
      node.text = children;
    } else if (Array.isArray(children) && children.length) {
      node.children = children;
    }
    return node;
  }

  function wrapMrow(nodes) {
    if (!nodes || !nodes.length) return mEl("mrow");
    if (nodes.length === 1) return nodes[0];
    return mEl("mrow", nodes);
  }

  function applyMathFont(node, variant) {
    if (!node) return node;
    if (variant === "double-struck" || variant === "script") {
      const map = variant === "double-struck" ? BLACKBOARD_MAP : CALLIGRAPHIC_MAP;
      const remap = (n) => {
        if (!n) return n;
        if (typeof n.text === "string" && (n.tag === "mi" || n.tag === "mn" || n.tag === "mtext")) {
          const mapped = [...n.text].map((ch) => map[ch] || ch).join("");
          return mEl(n.tag, mapped, { ...(n.attrs || {}), mathvariant: "normal" });
        }
        if (Array.isArray(n.children)) {
          return mEl(n.tag, n.children.map(remap), n.attrs);
        }
        return n;
      };
      return remap(node);
    }
    const nextAttrs = { ...(node.attrs || {}), mathvariant: variant };
    return mEl(node.tag, node.text != null ? node.text : (node.children || []), nextAttrs);
  }

  function parseLatexToMathAst(rawLatex, { displayMode = false } = {}) {
    const src = String(rawLatex == null ? "" : rawLatex).trim();
    let pos = 0;
    const len = src.length;

    const skipWs = () => {
      while (pos < len && /\s/.test(src[pos])) pos += 1;
    };

    const readBraceText = () => {
      skipWs();
      if (pos >= len) return "";
      if (src[pos] !== "{") {
        const ch = src[pos];
        pos += 1;
        return ch;
      }
      pos += 1;
      let depth = 1;
      let out = "";
      while (pos < len && depth > 0) {
        const ch = src[pos];
        if (ch === "\\" && pos + 1 < len) {
          const next = src[pos + 1];
          if (next === "{" || next === "}" || next === "%" || next === "_" || next === "&" || next === "$" || next === "#") {
            out += next;
            pos += 2;
            continue;
          }
        }
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) { pos += 1; break; }
        }
        out += ch;
        pos += 1;
      }
      return out;
    };

    const readBracketArg = () => {
      const save = pos;
      skipWs();
      if (pos >= len || src[pos] !== "[") {
        pos = save;
        return null;
      }
      pos += 1;
      const nodes = parseSeq(["]"]);
      if (pos < len && src[pos] === "]") pos += 1;
      return wrapMrow(nodes);
    };

    const readCommandName = () => {
      // pos is right after '\'
      if (pos >= len) return "";
      if (/[a-zA-Z]/.test(src[pos])) {
        const start = pos;
        while (pos < len && /[a-zA-Z]/.test(src[pos])) pos += 1;
        return src.slice(start, pos);
      }
      const ch = src[pos];
      pos += 1;
      return ch;
    };

    const readDelimSymbol = () => {
      skipWs();
      if (pos >= len) return "";
      if (src[pos] === ".") { pos += 1; return ""; }
      if (src[pos] === "\\") {
        pos += 1;
        const cmd = readCommandName();
        return LATEX_SYMBOLS[cmd] || cmd;
      }
      const ch = src[pos];
      pos += 1;
      return ch;
    };

    const parseAtom = () => {
      skipWs();
      if (pos >= len) return null;
      const ch = src[pos];

      if (ch === "{") {
        pos += 1;
        const inner = parseSeq(["}"]);
        if (pos < len && src[pos] === "}") pos += 1;
        return wrapMrow(inner);
      }

      if (ch === "\\") {
        pos += 1;
        const cmd = readCommandName();
        if (!cmd) return null;

        // Whitespace / sizing hints
        if (cmd === "," || cmd === ":" || cmd === ";" || cmd === " " || cmd === "!" || cmd === "quad" || cmd === "qquad") {
          const widthMap = { "!": "-0.1em", ",": "0.167em", ":": "0.222em", ";": "0.278em", " ": "0.25em", quad: "1em", qquad: "2em" };
          return mEl("mspace", [], { width: widthMap[cmd] || "0.2em" });
        }
        if (cmd === "displaystyle" || cmd === "textstyle" || cmd === "scriptstyle" || cmd === "limits" || cmd === "nolimits" || cmd === "nonumber" || cmd === "notag") {
          return parseAtom();
        }
        if (cmd === "big" || cmd === "Big" || cmd === "bigg" || cmd === "Bigg" || cmd === "bigl" || cmd === "bigr" || cmd === "Bigl" || cmd === "Bigr" || cmd === "biggl" || cmd === "biggr") {
          const d = readDelimSymbol();
          return d ? mEl("mo", d, { stretchy: "true" }) : null;
        }
        if (cmd === "left") {
          const openD = readDelimSymbol();
          const inner = parseSeq(["\\right"]);
          let closeD = "";
          if (src.slice(pos, pos + 6) === "\\right") {
            pos += 6;
            closeD = readDelimSymbol();
          }
          const kids = [];
          if (openD) kids.push(mEl("mo", openD, { stretchy: "true", fence: "true" }));
          kids.push(wrapMrow(inner));
          if (closeD) kids.push(mEl("mo", closeD, { stretchy: "true", fence: "true" }));
          return mEl("mrow", kids);
        }
        if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac" || cmd === "cfrac") {
          const num = parseAtom() || mEl("mrow");
          const den = parseAtom() || mEl("mrow");
          return mEl("mfrac", [num, den]);
        }
        if (cmd === "binom" || cmd === "dbinom" || cmd === "tbinom") {
          const num = parseAtom() || mEl("mrow");
          const den = parseAtom() || mEl("mrow");
          return mEl("mrow", [
            mEl("mo", "(", { stretchy: "true", fence: "true" }),
            mEl("mfrac", [num, den], { linethickness: "0" }),
            mEl("mo", ")", { stretchy: "true", fence: "true" }),
          ]);
        }
        if (cmd === "sqrt") {
          const idx = readBracketArg();
          const rad = parseAtom() || mEl("mrow");
          return idx ? mEl("mroot", [rad, idx]) : mEl("msqrt", [rad]);
        }
        if (cmd === "text" || cmd === "textrm" || cmd === "mbox" || cmd === "hbox") {
          return mEl("mtext", readBraceText());
        }
        if (cmd === "operatorname" || cmd === "mathrm" || cmd === "rm") {
          const txt = readBraceText();
          return mEl("mi", txt, { mathvariant: "normal" });
        }
        if (cmd === "mathbf" || cmd === "bf" || cmd === "boldsymbol" || cmd === "bm") {
          const inner = parseAtom() || mEl("mrow");
          return applyMathFont(inner, "bold");
        }
        if (cmd === "mathit" || cmd === "it") {
          const inner = parseAtom() || mEl("mrow");
          return applyMathFont(inner, "italic");
        }
        if (cmd === "mathsf") {
          const inner = parseAtom() || mEl("mrow");
          return applyMathFont(inner, "sans-serif");
        }
        if (cmd === "texttt" || cmd === "mathtt") {
          const inner = parseAtom() || mEl("mrow");
          return applyMathFont(inner, "monospace");
        }
        if (cmd === "mathbb") {
          const inner = parseAtom() || mEl("mrow");
          return applyMathFont(inner, "double-struck");
        }
        if (cmd === "mathcal" || cmd === "mathscr") {
          const inner = parseAtom() || mEl("mrow");
          return applyMathFont(inner, "script");
        }
        if (cmd === "color" || cmd === "textcolor") {
          const col = readBraceText();
          if (cmd === "textcolor") {
            const inner = parseAtom() || mEl("mrow");
            return mEl("mstyle", [inner], col ? { mathcolor: col } : null);
          }
          return parseAtom();
        }
        if (LATEX_ACCENTS[cmd]) {
          const base = parseAtom() || mEl("mrow");
          return mEl("mover", [base, mEl("mo", LATEX_ACCENTS[cmd], { stretchy: cmd.startsWith("wide") || cmd === "overline" || cmd === "overbrace" ? "true" : "false" })], { accent: "true" });
        }
        if (LATEX_UNDER[cmd]) {
          const base = parseAtom() || mEl("mrow");
          return mEl("munder", [base, mEl("mo", LATEX_UNDER[cmd], { stretchy: "true" })]);
        }
        if (cmd === "overset") {
          const top = parseAtom() || mEl("mrow");
          const base = parseAtom() || mEl("mrow");
          return mEl("mover", [base, top]);
        }
        if (cmd === "underset" || cmd === "stackrel") {
          const first = parseAtom() || mEl("mrow");
          const second = parseAtom() || mEl("mrow");
          return cmd === "underset" ? mEl("munder", [second, first]) : mEl("mover", [second, first]);
        }
        if (cmd === "not") {
          const nextAtom = parseAtom();
          if (nextAtom && nextAtom.text === "=") return mEl("mo", "≠");
          if (nextAtom && nextAtom.text === "∈") return mEl("mo", "∉");
          return wrapMrow([mEl("mo", "¬"), ...(nextAtom ? [nextAtom] : [])]);
        }
        if (cmd === "begin") {
          const env = readBraceText().trim();
          if (env === "array") {
            // Skip column spec like {cc}
            readBraceText();
          }
          const rows = [];
          let curRow = [];
          let curCell = [];
          const flushCell = () => {
            curRow.push(mEl("mtd", [wrapMrow(curCell)]));
            curCell = [];
          };
          const flushRow = () => {
            if (curCell.length || curRow.length) {
              flushCell();
              rows.push(mEl("mtr", curRow));
              curRow = [];
            }
          };
          const endToken = `\\end{${env}}`;
          while (pos < len) {
            skipWs();
            if (src.startsWith(endToken, pos)) {
              pos += endToken.length;
              break;
            }
            if (src[pos] === "&") {
              pos += 1;
              flushCell();
              continue;
            }
            if (src.startsWith("\\\\", pos)) {
              pos += 2;
              // Optional row spacing [2pt]
              readBracketArg();
              flushRow();
              continue;
            }
            const before = pos;
            const item = parseScriptedAtom();
            if (item) curCell.push(item);
            else if (pos === before) pos += 1;
          }
          flushRow();
          const table = mEl("mtable", rows);
          const delims = ENV_DELIMS[env];
          if (delims) {
            const kids = [];
            if (delims[0]) kids.push(mEl("mo", delims[0], { stretchy: "true", fence: "true" }));
            kids.push(table);
            if (delims[1]) kids.push(mEl("mo", delims[1], { stretchy: "true", fence: "true" }));
            return mEl("mrow", kids);
          }
          return table;
        }
        if (LATEX_BIG_OPS[cmd]) {
          return mEl("mo", LATEX_BIG_OPS[cmd], { largeop: "true", movablelimits: "true", _isLimitOp: true });
        }
        if (LATEX_STD_FUNCS.has(cmd)) {
          const label = cmd === "bmod" || cmd === "pmod" ? "mod" : cmd;
          const attrs = { mathvariant: "normal" };
          if (LATEX_LIMIT_FUNCS.has(cmd)) attrs._isLimitOp = true;
          return mEl("mi", label, attrs);
        }
        if (LATEX_SYMBOLS[cmd]) {
          const sym = LATEX_SYMBOLS[cmd];
          const isIdent = /^[α-ωΑ-Ωϵεϑϖϱςφ∞∂∇ℓℏıȷ∅ℵ℘ℜℑ]$/.test(sym);
          return mEl(isIdent ? "mi" : "mo", sym);
        }
        // Unknown command: render cleanly without raw backslash
        return mEl("mi", cmd, { mathvariant: "normal" });
      }

      // Number literal
      if (/[0-9]/.test(ch)) {
        const start = pos;
        while (pos < len && /[0-9.]/.test(src[pos])) pos += 1;
        return mEl("mn", src.slice(start, pos));
      }

      // Identifier letter
      if (/[a-zA-Z]/.test(ch)) {
        pos += 1;
        return mEl("mi", ch);
      }

      // Prime shortcut '
      if (ch === "'") {
        let primes = "";
        while (pos < len && src[pos] === "'") {
          primes += "′";
          pos += 1;
        }
        return mEl("mo", primes);
      }

      // Punctuation / operators
      pos += 1;
      if (ch === "-") return mEl("mo", "−");
      if ("()[]{}|".includes(ch)) return mEl("mo", ch, { stretchy: "false" });
      return mEl("mo", ch);
    };

    const parseScriptedAtom = () => {
      let base = parseAtom();
      if (!base) return null;

      let sub = null;
      let sup = null;
      let primes = "";

      while (pos < len) {
        skipWs();
        if (pos >= len) break;
        if (src[pos] === "'") {
          while (pos < len && src[pos] === "'") {
            primes += "′";
            pos += 1;
          }
          continue;
        }
        if (src[pos] === "_" && !sub) {
          pos += 1;
          sub = parseAtom() || mEl("mrow");
          continue;
        }
        if (src[pos] === "^" && !sup) {
          pos += 1;
          sup = parseAtom() || mEl("mrow");
          continue;
        }
        break;
      }

      if (primes) {
        const primeNode = mEl("mo", primes);
        sup = sup ? mEl("mrow", [primeNode, sup]) : primeNode;
      }

      const isLimitOp = Boolean(base.attrs && base.attrs._isLimitOp);
      if (isLimitOp && base.attrs) {
        delete base.attrs._isLimitOp;
        if (!Object.keys(base.attrs).length) delete base.attrs;
      }

      if (sub && sup) {
        return mEl(displayMode && isLimitOp ? "munderover" : "msubsup", [base, sub, sup]);
      }
      if (sub) {
        return mEl(displayMode && isLimitOp ? "munder" : "msub", [base, sub]);
      }
      if (sup) {
        return mEl(displayMode && isLimitOp ? "mover" : "msup", [base, sup]);
      }
      return base;
    };

    const parseSeq = (stopTokens = []) => {
      const nodes = [];
      while (pos < len) {
        skipWs();
        if (pos >= len) break;
        if (stopTokens.some((st) => src.startsWith(st, pos))) break;
        if (src[pos] === "}" || src[pos] === "&") break;
        if (src.startsWith("\\\\", pos)) break;
        const before = pos;
        const atom = parseScriptedAtom();
        if (atom) nodes.push(atom);
        else if (pos === before) pos += 1;
      }
      return nodes;
    };

    const children = parseSeq([]);
    const cleanInternal = (n) => {
      if (!n) return n;
      if (n.attrs && "_isLimitOp" in n.attrs) {
        delete n.attrs._isLimitOp;
        if (!Object.keys(n.attrs).length) delete n.attrs;
      }
      if (Array.isArray(n.children)) n.children.forEach(cleanInternal);
      return n;
    };
    children.forEach(cleanInternal);
    return mEl("math", children, displayMode ? { display: "block" } : null);
  }

  const UNICODE_SUB_MAP = {
    "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
    "+": "₊", "-": "₋", "−": "₋", "=": "₌", "(": "₍", ")": "₎",
    a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ",
    o: "ₒ", p: "ₚ", r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ",
  };

  const UNICODE_SUP_MAP = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾",
    "*": "∗", "∗": "∗", "′": "′", "″": "″",
    a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ",
    j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ", n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ",
    t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
    T: "ᵀ", H: "ᴴ",
  };

  const COMBINING_ACCENTS = {
    "^": "\u0302",
    "¯": "\u0304",
    "~": "\u0303",
    "→": "\u20D7",
    "˙": "\u0307",
    "¨": "\u0308",
  };

  const SPACED_BINARY_OPS = new Set([
    "=", "+", "−", "≤", "≥", "≠", "≈", "≡", "∼", "≃", "≅", "∝",
    "∈", "∉", "⊂", "⊃", "⊆", "⊇", "∪", "∩", "→", "←", "↔", "⇒", "⇐", "⇔", "↦", "×", "÷", "±", "∓", "<", ">",
  ]);

  function toScriptUnicode(text, mapObj, fallbackPrefix) {
    const clean = String(text || "").replace(/\s+/g, "").trim();
    if (!clean) return "";
    if (/^[′″]+$/.test(clean)) return clean;
    const chars = [...clean];
    let mappedCount = 0;
    let allOk = true;
    const out = [];
    for (const ch of chars) {
      if (mapObj[ch]) {
        out.push(mapObj[ch]);
        mappedCount += 1;
      } else if (ch === ",") {
        out.push(",");
      } else {
        allOk = false;
        break;
      }
    }
    if (allOk && mappedCount > 0) {
      return out.join("");
    }
    const raw = String(text || "").trim();
    if (/^[A-Za-z0-9_]+$/.test(raw)) {
      return `${fallbackPrefix}${raw}`;
    }
    return `${fallbackPrefix}(${raw})`;
  }

  function mathAstToUnicode(node, { compact = false } = {}) {
    if (!node) return "";
    const tag = node.tag;
    if (tag === "mspace") return " ";
    if (tag === "mi" || tag === "mn" || tag === "mtext") {
      return String(node.text || "");
    }
    if (tag === "mo") {
      const op = String(node.text || "");
      if (op === ",") return compact ? "," : ", ";
      if (!compact && SPACED_BINARY_OPS.has(op)) return ` ${op} `;
      return op;
    }
    const kids = Array.isArray(node.children) ? node.children : [];
    if (tag === "math" || tag === "mrow" || tag === "mstyle") {
      return kids.map((c) => mathAstToUnicode(c, { compact })).join("");
    }
    if (tag === "msub" || tag === "munder") {
      const base = mathAstToUnicode(kids[0], { compact });
      const sub = mathAstToUnicode(kids[1], { compact: true });
      return `${base}${toScriptUnicode(sub, UNICODE_SUB_MAP, "_")}`;
    }
    if (tag === "msup") {
      const base = mathAstToUnicode(kids[0], { compact });
      const sup = mathAstToUnicode(kids[1], { compact: true });
      return `${base}${toScriptUnicode(sup, UNICODE_SUP_MAP, "^")}`;
    }
    if (tag === "msubsup" || tag === "munderover") {
      const base = mathAstToUnicode(kids[0], { compact });
      const sub = mathAstToUnicode(kids[1], { compact: true });
      const sup = mathAstToUnicode(kids[2], { compact: true });
      return `${base}${toScriptUnicode(sub, UNICODE_SUB_MAP, "_")}${toScriptUnicode(sup, UNICODE_SUP_MAP, "^")}`;
    }
    if (tag === "mover") {
      const base = mathAstToUnicode(kids[0], { compact });
      const over = mathAstToUnicode(kids[1], { compact: true });
      if (COMBINING_ACCENTS[over] && [...base].length === 1) {
        return base + COMBINING_ACCENTS[over];
      }
      return over ? `${base}${toScriptUnicode(over, UNICODE_SUP_MAP, "^")}` : base;
    }
    if (tag === "mfrac") {
      const num = mathAstToUnicode(kids[0], { compact: false }).trim();
      const den = mathAstToUnicode(kids[1], { compact: false }).trim();
      const wrapIf = (s) => (/[\s+−]/.test(s) && !(s.startsWith("(") && s.endsWith(")")) ? `(${s})` : s);
      return `${wrapIf(num)} / ${wrapIf(den)}`;
    }
    if (tag === "msqrt") {
      const inner = mathAstToUnicode(kids[0], { compact: false }).trim();
      return [...inner].length <= 1 ? `√${inner}` : `√(${inner})`;
    }
    if (tag === "mroot") {
      const rad = mathAstToUnicode(kids[0], { compact: false }).trim();
      const idx = mathAstToUnicode(kids[1], { compact: true }).trim();
      const rootSym = idx === "3" ? "∛" : (idx === "4" ? "∜" : `${toScriptUnicode(idx, UNICODE_SUP_MAP, "^")}√`);
      return [...rad].length <= 1 ? `${rootSym}${rad}` : `${rootSym}(${rad})`;
    }
    if (tag === "mtable") {
      const rows = kids.map((row) => {
        const cells = (row && row.children) || [];
        return cells.map((cell) => mathAstToUnicode(cell, { compact: false }).trim()).filter(Boolean).join(", ");
      }).filter(Boolean);
      return rows.join("; ");
    }
    return kids.map((c) => mathAstToUnicode(c, { compact })).join("");
  }

  function latexToUnicodePlain(rawLatex) {
    const clean = String(rawLatex == null ? "" : rawLatex).trim();
    if (!clean) return "";
    try {
      const ast = parseLatexToMathAst(clean, { displayMode: false });
      return mathAstToUnicode(ast, { compact: false })
        .replace(/\(\s+/g, "(")
        .replace(/\s+\)/g, ")")
        .replace(/\|\s+([^|]+?)\s+\|/g, "|$1|")
        .replace(/[ \t]{2,}/g, " ")
        .trim();
    } catch {
      return clean;
    }
  }

  function findClosingInlineDollar(str, openIdx) {
    // openIdx points to the opening '$'. Reject if immediately followed by whitespace or another '$'
    const start = openIdx + 1;
    if (start >= str.length || /\s/.test(str[start]) || str[start] === "$") return -1;
    for (let i = start; i < str.length; i += 1) {
      const ch = str[i];
      if (ch === "\n") return -1;
      if (ch === "\\") { i += 1; continue; }
      if (ch === "$") {
        // Reject closing '$' preceded by whitespace or immediately followed by a digit (currency like "$5 to $10")
        if (/\s/.test(str[i - 1])) return -1;
        if (i + 1 < str.length && /[0-9]/.test(str[i + 1])) return -1;
        const body = str.slice(start, i);
        if (!body.trim()) return -1;
        return i;
      }
    }
    return -1;
  }

  function normalizePaperCiteVariants(rawText) {
    let s = String(rawText == null ? "" : rawText);
    // Normalize full-width brackets around paper citations like 【文献3】 or ［文献3 P4］
    s = s.replace(/[【［]\s*((?:文献|Paper)\s*\d+(?:\s*[,，·]?\s*(?:P\.?\s*\d+|第\s*\d+\s*页))?)\s*[】］]/gi, "[$1]");
    // Split grouped paper citations like [文献1、文献3] or [文献1, 文献2] into individual clickable badges
    s = s.replace(/\[(\s*(?:文献|Paper)\s*\d+(?:\s*[,，·]?\s*(?:P\.?\s*\d+|第\s*\d+\s*页))?(?:\s*[,，、;；]\s*(?:文献|Paper)\s*\d+(?:\s*[,，·]?\s*(?:P\.?\s*\d+|第\s*\d+\s*页))?)+)\s*\]/gi, (_m, inner) => {
      return inner
        .split(/\s*[,，、;；]\s*/)
        .map((part) => `[${part.trim()}]`)
        .join("、");
    });
    return s;
  }

  function tokenizeInlineMarkdown(text) {
    const src = normalizePaperCiteVariants(formatCitationsPlain(text));
    const tokens = [];
    let pos = 0;
    let textBuf = "";
    const flushText = () => {
      if (textBuf) {
        tokens.push({ type: "text", text: textBuf });
        textBuf = "";
      }
    };

    const paperCiteRe = /^(\[\s*(?:文献|Paper)\s*(\d+)(?:\s*[,，·]?\s*(?:P\.?\s*(\d+)|第\s*(\d+)\s*页))?\s*\])/i;
    const citeRe = /^(\[\s*第\s*\d+(?:\s*[-–—~至]\s*\d+)?\s*页\s*\]|\[\s*(?:pp?\.?|P)\s*\d+(?:\s*[-–—~]\s*\d+)?\s*\])/i;

    while (pos < src.length) {
      const ch = src[pos];

      // 1. Escaped dollar \$
      if (ch === "\\" && src[pos + 1] === "$") {
        textBuf += "$";
        pos += 2;
        continue;
      }

      // 2. Inline code `...` — unwrap citations accidentally wrapped in backticks by LLM (e.g. `[文献3]`, `[第4页]`)
      if (ch === "`") {
        const end = src.indexOf("`", pos + 1);
        if (end > pos + 1 && !src.slice(pos + 1, end).includes("\n")) {
          const codeInner = src.slice(pos + 1, end);
          const trimmedCode = codeInner.trim();
          const pmCode = trimmedCode.match(paperCiteRe);
          if (pmCode && pmCode[1].length === trimmedCode.length) {
            const pIdx = parseInt(pmCode[2], 10);
            const pPage = parseInt(pmCode[3] || pmCode[4] || "0", 10) || 0;
            if (Number.isFinite(pIdx) && pIdx > 0) {
              flushText();
              tokens.push({ type: "paper_cite", text: pmCode[1], paperIndex: pIdx, page: pPage });
              pos = end + 1;
              continue;
            }
          }
          const cmCode = trimmedCode.match(citeRe);
          if (cmCode && cmCode[1].length === trimmedCode.length) {
            const cPage = parseCitationPage(cmCode[1]);
            if (cPage) {
              flushText();
              tokens.push({ type: "cite", text: cmCode[1], page: cPage });
              pos = end + 1;
              continue;
            }
          }
          flushText();
          tokens.push({ type: "code", text: codeInner });
          pos = end + 1;
          continue;
        }
      }

      // 3. Inline double-dollar $$...$$
      if (ch === "$" && src[pos + 1] === "$") {
        const end = src.indexOf("$$", pos + 2);
        if (end > pos + 2) {
          const latex = src.slice(pos + 2, end).trim();
          if (latex) {
            flushText();
            tokens.push({ type: "math_inline", latex, display: true });
            pos = end + 2;
            continue;
          }
        }
      }

      // 4. Inline single-dollar $...$ (currency-safe)
      if (ch === "$" && (pos === 0 || src[pos - 1] !== "\\")) {
        const end = findClosingInlineDollar(src, pos);
        if (end > pos + 1) {
          flushText();
          tokens.push({ type: "math_inline", latex: src.slice(pos + 1, end), display: false });
          pos = end + 1;
          continue;
        }
      }

      // 5. Inline \(...\) and \[...\]
      if (ch === "\\" && (src[pos + 1] === "(" || src[pos + 1] === "[")) {
        const isDisp = src[pos + 1] === "[";
        const closeMarker = isDisp ? "\\]" : "\\)";
        const end = src.indexOf(closeMarker, pos + 2);
        if (end > pos + 2) {
          const latex = src.slice(pos + 2, end).trim();
          if (latex) {
            flushText();
            tokens.push({ type: "math_inline", latex, display: isDisp });
            pos = end + 2;
            continue;
          }
        }
      }

      // 6a. Cross-paper citation badge [文献N] / [文献N P#] / [文献N 第#页]
      if (ch === "[") {
        const pm = src.slice(pos).match(paperCiteRe);
        if (pm) {
          const raw = pm[1];
          const paperIndex = parseInt(pm[2], 10);
          const pageNum = parseInt(pm[3] || pm[4] || "0", 10) || 0;
          if (Number.isFinite(paperIndex) && paperIndex > 0) {
            flushText();
            tokens.push({ type: "paper_cite", text: raw, paperIndex, page: pageNum });
            pos += raw.length;
            continue;
          }
        }
        // 6b. Single-paper citation badge [第N页] / [p.N]
        const cm = src.slice(pos).match(citeRe);
        if (cm) {
          const raw = cm[1];
          const page = parseCitationPage(raw);
          if (page) {
            flushText();
            tokens.push({ type: "cite", text: raw, page });
            pos += raw.length;
            continue;
          }
        }
      }

      // 7. Bold **...**
      if (ch === "*" && src[pos + 1] === "*") {
        const end = src.indexOf("**", pos + 2);
        if (end > pos + 2 && !src.slice(pos + 2, end).includes("\n")) {
          flushText();
          tokens.push({ type: "strong", text: src.slice(pos + 2, end) });
          pos = end + 2;
          continue;
        }
      }

      // 8. Italic *...*
      if (ch === "*" && src[pos + 1] !== "*" && src[pos + 1] !== " ") {
        const end = src.indexOf("*", pos + 1);
        if (end > pos + 1 && src[end - 1] !== " " && !src.slice(pos + 1, end).includes("\n")) {
          flushText();
          tokens.push({ type: "em", text: src.slice(pos + 1, end) });
          pos = end + 1;
          continue;
        }
      }

      textBuf += ch;
      pos += 1;
    }

    flushText();
    return tokens;
  }

  function slicePagesText(
    pages,
    { scopeMode = "full", currentPage = 1, rangeStart = 1, rangeEnd = 1, maxChars = DEFAULT_CONTEXT_MAX_CHARS } = {}
  ) {
    const cleanPages = Array.isArray(pages) ? pages.map((p) => String(p == null ? "" : p).trim()) : [];
    const totalPages = cleanPages.length;
    if (!totalPages) {
      return { text: "", pageSummary: "", usedPages: [], totalPages: 0 };
    }
    const clamp = (n) => Math.max(1, Math.min(totalPages, Math.floor(Number(n) || 1)));
    const formatPageBlock = (pageNum) => {
      const body = cleanPages[pageNum - 1] || "";
      if (!body) return "";
      return `--- [第 ${pageNum} 页] ---\n${body}`;
    };

    if (scopeMode === "page") {
      const p = clamp(currentPage);
      const block = formatPageBlock(p);
      return {
        text: trimContextText(block, maxChars),
        pageSummary: `第 ${p} 页`,
        usedPages: [p],
        totalPages,
      };
    }

    if (scopeMode === "range") {
      let s = clamp(rangeStart);
      let e = clamp(rangeEnd);
      if (s > e) {
        const tmp = s;
        s = e;
        e = tmp;
      }
      const usedPages = [];
      const chunks = [];
      for (let p = s; p <= e; p += 1) {
        usedPages.push(p);
        const blk = formatPageBlock(p);
        if (blk) chunks.push(blk);
      }
      const label = s === e ? `第 ${s} 页` : `第 ${s}-${e} 页`;
      return {
        text: trimContextText(chunks.join("\n\n"), maxChars),
        pageSummary: label,
        usedPages,
        totalPages,
      };
    }

    const usedPages = [];
    const chunks = [];
    for (let p = 1; p <= totalPages; p += 1) {
      const blk = formatPageBlock(p);
      if (blk) {
        usedPages.push(p);
        chunks.push(blk);
      }
    }
    return {
      text: trimContextText(chunks.join("\n\n"), maxChars),
      pageSummary: `全文 · ${totalPages}页`,
      usedPages,
      totalPages,
    };
  }

  function mergeSelectionSnippet(existingList, incoming, maxSnippets = 6) {
    const list = Array.isArray(existingList) ? existingList.filter(Boolean).map((s) => ({ ...s })) : [];
    if (!incoming) return list;
    const text = String(incoming.text || "").trim().slice(0, 3500);
    if (!text) return list;
    const pageIndex =
      typeof incoming.pageIndex === "number" && Number.isFinite(incoming.pageIndex) && incoming.pageIndex >= 0
        ? Math.floor(incoming.pageIndex)
        : (incoming.annotation && incoming.annotation.position && typeof incoming.annotation.position.pageIndex === "number"
            ? Math.floor(incoming.annotation.position.pageIndex)
            : -1);
    const pageLabel = String(
      incoming.pageLabel ||
      (incoming.annotation && incoming.annotation.pageLabel) ||
      (pageIndex >= 0 ? String(pageIndex + 1) : "")
    ).trim();
    const normKey = `${pageIndex}:${text.replace(/\s+/g, " ")}`;
    const filtered = list.filter((item) => `${item.pageIndex}:${String(item.text || "").replace(/\s+/g, " ")}` !== normKey);
    const nextItem = {
      id: String(incoming.id || `snip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      text,
      pageIndex,
      pageLabel,
      attachmentID: incoming.attachmentID || null,
      annotation: incoming.annotation || null,
    };
    filtered.push(nextItem);
    const cap = Math.max(1, Number(maxSnippets) || 6);
    return filtered.length > cap ? filtered.slice(filtered.length - cap) : filtered;
  }

  function projectPdfRectToPercent(rect, viewport) {
    if (!Array.isArray(rect) || rect.length < 4 || !viewport) return null;
    const vw = Number(viewport.width || 0);
    const vh = Number(viewport.height || 0);
    if (!(vw > 0) || !(vh > 0)) return null;

    let x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN;
    if (typeof viewport.convertToViewportPoint === "function") {
      try {
        const p1 = viewport.convertToViewportPoint(rect[0], rect[1]);
        const p2 = viewport.convertToViewportPoint(rect[2], rect[3]);
        if (p1 && p2) {
          x1 = Math.min(Number(p1[0]), Number(p2[0]));
          y1 = Math.min(Number(p1[1]), Number(p2[1]));
          x2 = Math.max(Number(p1[0]), Number(p2[0]));
          y2 = Math.max(Number(p1[1]), Number(p2[1]));
        }
      } catch {}
    }
    if (!Number.isFinite(x1) && viewport.viewBox && viewport.viewBox.length >= 4) {
      const [vx0, vy0, vx1, vy1] = viewport.viewBox.map(Number);
      const bw = vx1 - vx0;
      const bh = vy1 - vy0;
      if (!(bw > 0) || !(bh > 0)) return null;
      const scaleX = vw / bw;
      const scaleY = vh / bh;
      x1 = (Math.min(rect[0], rect[2]) - vx0) * scaleX;
      x2 = (Math.max(rect[0], rect[2]) - vx0) * scaleX;
      y1 = (vy1 - Math.max(rect[1], rect[3])) * scaleY;
      y2 = (vy1 - Math.min(rect[1], rect[3])) * scaleY;
    }
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
      return null;
    }

    const leftPct = Math.max(0, Math.min(100, (x1 / vw) * 100));
    const topPct = Math.max(0, Math.min(100, (y1 / vh) * 100));
    const rightPct = Math.max(0, Math.min(100, (x2 / vw) * 100));
    const bottomPct = Math.max(0, Math.min(100, (y2 / vh) * 100));
    const widthPct = rightPct - leftPct;
    const heightPct = bottomPct - topPct;
    if (!(widthPct > 0.05) || !(heightPct > 0.05)) return null;
    return { leftPct, topPct, widthPct, heightPct };
  }

  function formatSelectedSnippetsForPrompt(snippets) {
    const clean = (Array.isArray(snippets) ? snippets : []).filter((s) => s && String(s.text || "").trim());
    if (!clean.length) return "";
    if (clean.length === 1) {
      const s = clean[0];
      const pageNum = s.pageIndex >= 0 ? s.pageIndex + 1 : 0;
      const prefix = pageNum > 0 ? `[第 ${pageNum} 页]\n` : "";
      return `${prefix}${String(s.text).trim()}`;
    }
    return clean
      .map((s, idx) => {
        const pageNum = s.pageIndex >= 0 ? s.pageIndex + 1 : 0;
        const pageTag = pageNum > 0 ? ` · 第 ${pageNum} 页` : "";
        return `[选段 ${idx + 1}${pageTag}]\n${String(s.text).trim()}`;
      })
      .join("\n\n");
  }

  function convertMathDelimitersToUnicode(text) {
    let out = String(text || "");
    // 1. Display math blocks $$...$$ and \[...\]
    out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner) => latexToUnicodePlain(inner));
    out = out.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner) => latexToUnicodePlain(inner));
    // 2. Inline \(...\)
    out = out.replace(/\\\((.+?)\\\)/g, (_m, inner) => latexToUnicodePlain(inner));
    // 3. Currency-safe inline $...$
    let res = "";
    let i = 0;
    while (i < out.length) {
      if (out[i] === "\\" && out[i + 1] === "$") {
        res += "$";
        i += 2;
        continue;
      }
      if (out[i] === "$") {
        const end = findClosingInlineDollar(out, i);
        if (end > i + 1) {
          res += latexToUnicodePlain(out.slice(i + 1, end));
          i = end + 1;
          continue;
        }
      }
      res += out[i];
      i += 1;
    }
    return res;
  }

  function buildAnnotationComment({ question = "", answerMarkdown = "", maxChars = 1600 } = {}) {
    const rawAns = formatCitationsPlain(String(answerMarkdown || ""));
    const withUnicodeMath = convertMathDelimitersToUnicode(rawAns);
    const plain = withUnicodeMath
      .replace(/\r\n?/g, "\n")
      .replace(/```[a-zA-Z0-9_-]*\n?/g, "")
      .replace(/```/g, "")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\*\*([^* \n][^*\n]*?)\*\*/g, "$1")
      .replace(/\*\*([^*]+?)\*\*/g, "$1")
      .replace(/\*([^*\n]+?)\*/g, "$1")
      .replace(/`([^`\n]+)`/g, "$1")
      .replace(/^>\s?/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (!plain) return "";
    const q = String(question || "").trim();
    const isGeneric = SELECTION_ACTIONS.some((a) => a.prompt === q) || QUICK_PROMPTS.some((p) => p.prompt === q);
    const header = q && !isGeneric ? `【明识 AI】问：${q.slice(0, 80)}\n` : "【明识 AI】\n";
    const full = `${header}${plain}`;
    const limit = Math.max(200, Number(maxChars) || 1600);
    return full.length > limit ? `${full.slice(0, limit - 1).trimEnd()}…` : full;
  }

  function splitMarkdownTableRow(line) {
    let s = String(line == null ? "" : line).trim();
    if (!s) return [];
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);

    const cells = [];
    let cur = "";
    let inCode = false;
    let inDollarMath = false;
    let inParenMath = false;

    for (let i = 0; i < s.length; i += 1) {
      const ch = s[i];
      // Escaped pipe \|
      if (ch === "\\" && i + 1 < s.length && s[i + 1] === "|") {
        cur += "|";
        i += 1;
        continue;
      }
      // Protect citation brackets like [P2|n000042] from splitting on internal pipe
      if (!inCode && !inDollarMath && !inParenMath && ch === "[") {
        const citeMatch = s.slice(i).match(/^\[P\d+\|[A-Za-z0-9_-]+\]/);
        if (citeMatch) {
          cur += citeMatch[0];
          i += citeMatch[0].length - 1;
          continue;
        }
      }
      // Inline code span `...`
      if (!inDollarMath && !inParenMath && ch === "`") {
        if (!inCode) {
          if (s.indexOf("`", i + 1) !== -1) inCode = true;
        } else {
          inCode = false;
        }
        cur += ch;
        continue;
      }
      // Inline math \(...\)
      if (!inCode && !inDollarMath && ch === "\\" && i + 1 < s.length) {
        if (!inParenMath && s[i + 1] === "(" && s.indexOf("\\)", i + 2) !== -1) {
          inParenMath = true;
          cur += "\\(";
          i += 1;
          continue;
        }
        if (inParenMath && s[i + 1] === ")") {
          inParenMath = false;
          cur += "\\)";
          i += 1;
          continue;
        }
      }
      // Inline math $...$ (or $$...$$)
      if (!inCode && !inParenMath && ch === "$" && (i === 0 || s[i - 1] !== "\\")) {
        if (!inDollarMath) {
          if (s.indexOf("$", i + 1) !== -1) inDollarMath = true;
        } else {
          inDollarMath = false;
        }
        cur += ch;
        continue;
      }
      if (ch === "|" && !inCode && !inDollarMath && !inParenMath) {
        cells.push(cur.trim());
        cur = "";
        continue;
      }
      cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  }

  function parseMarkdownTableSeparator(line) {
    const trimmed = String(line == null ? "" : line).trim();
    if (!trimmed || !trimmed.includes("|")) return null;
    const cells = splitMarkdownTableRow(trimmed);
    if (!cells.length) return null;
    if (cells.length === 1 && !(trimmed.startsWith("|") && trimmed.endsWith("|"))) return null;
    const aligns = [];
    for (const c of cells) {
      if (!/^:?-{2,}:?$/.test(c)) return null;
      if (c.startsWith(":") && c.endsWith(":")) aligns.push("center");
      else if (c.endsWith(":")) aligns.push("right");
      else aligns.push("left");
    }
    return aligns;
  }

  function isMarkdownTableStart(lines, idx) {
    if (idx + 1 >= lines.length) return null;
    const headLine = String(lines[idx] || "").trim();
    if (!headLine || !headLine.includes("|")) return null;
    const aligns = parseMarkdownTableSeparator(lines[idx + 1]);
    if (!aligns) return null;
    const headers = splitMarkdownTableRow(headLine);
    if (!headers.length) return null;
    if (headers.length === 1 && !(headLine.startsWith("|") || headLine.endsWith("|"))) return null;
    return { headers, aligns };
  }

  function parseMarkdownBlocks(markdown) {
    const lines = String(markdown == null ? "" : markdown).replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i += 1;
        continue;
      }

      // Fenced code block
      if (/^```/.test(trimmed)) {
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

      // Display math block: $$...$$ or \[...\] (single-line or multi-line)
      if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
        const isBracket = trimmed.startsWith("\\[");
        const openTok = isBracket ? "\\[" : "$$";
        const closeTok = isBracket ? "\\]" : "$$";
        const afterOpen = trimmed.slice(openTok.length);
        if (afterOpen.endsWith(closeTok) && afterOpen.length > closeTok.length) {
          blocks.push({ type: "math_block", latex: afterOpen.slice(0, -closeTok.length).trim() });
          i += 1;
          continue;
        }
        const mathLines = [];
        if (afterOpen.trim()) mathLines.push(afterOpen);
        i += 1;
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          const closeIdx = curTrim.lastIndexOf(closeTok);
          if (closeIdx !== -1 && (curTrim === closeTok || closeIdx === curTrim.length - closeTok.length)) {
            const beforeClose = curTrim.slice(0, closeIdx).trim();
            if (beforeClose) mathLines.push(beforeClose);
            i += 1;
            break;
          }
          mathLines.push(cur);
          i += 1;
        }
        blocks.push({ type: "math_block", latex: mathLines.join("\n").trim() });
        continue;
      }

      // Horizontal rule
      if (/^([-*_])\1{2,}$/.test(trimmed)) {
        blocks.push({ type: "hr" });
        i += 1;
        continue;
      }

      // Heading
      const hm = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hm) {
        blocks.push({ type: "heading", level: hm[1].length, text: hm[2].trim() });
        i += 1;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(trimmed)) {
        const qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i += 1;
        }
        blocks.push({ type: "blockquote", text: qLines.join("\n") });
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
          i += 1;
        }
        blocks.push({ type: "ul", items });
        continue;
      }

      // Ordered list (preserve start index for separated numbered blocks like 1. ... \n\n 2. ... \n\n 3. ...)
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const firstM = trimmed.match(/^(\d+)[.)]\s+/);
        const start = firstM ? Math.max(1, parseInt(firstM[1], 10) || 1) : 1;
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
          i += 1;
        }
        const blk = { type: "ol", items };
        if (start > 1) blk.start = start;
        blocks.push(blk);
        continue;
      }

      // GFM Markdown table
      const tblStart = isMarkdownTableStart(lines, i);
      if (tblStart) {
        const colCount = Math.max(tblStart.headers.length, tblStart.aligns.length);
        const headers = [];
        const alignments = [];
        for (let c = 0; c < colCount; c += 1) {
          headers.push(tblStart.headers[c] || "");
          alignments.push(tblStart.aligns[c] || "left");
        }
        i += 2;
        const rows = [];
        while (i < lines.length) {
          const rTrim = lines[i].trim();
          if (
            !rTrim ||
            !rTrim.includes("|") ||
            /^```/.test(rTrim) ||
            rTrim.startsWith("$$") ||
            rTrim.startsWith("\\[") ||
            /^#{1,4}\s+/.test(rTrim) ||
            /^([-*_])\1{2,}$/.test(rTrim)
          ) {
            break;
          }
          const rawCells = splitMarkdownTableRow(rTrim);
          const normRow = [];
          for (let c = 0; c < colCount; c += 1) {
            if (c === colCount - 1 && rawCells.length > colCount) {
              normRow.push(rawCells.slice(c).join(" | "));
            } else {
              normRow.push(rawCells[c] || "");
            }
          }
          rows.push(normRow);
          i += 1;
        }
        blocks.push({ type: "table", headers, alignments, rows });
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^```/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith("$$") &&
        !lines[i].trim().startsWith("\\[") &&
        !/^([-*_])\1{2,}$/.test(lines[i].trim()) &&
        !/^#{1,4}\s+/.test(lines[i].trim()) &&
        !/^>\s?/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim()) &&
        !isMarkdownTableStart(lines, i)
      ) {
        pLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: "paragraph", text: pLines.join("\n") });
    }

    return blocks;
  }

  function renderInlineTokensToHtml(text, { allowMathNodes = true } = {}) {
    return tokenizeInlineMarkdown(text)
      .map((tok) => {
        if (tok.type === "code") return `<code>${escapeHtml(tok.text)}</code>`;
        if (tok.type === "strong") return `<strong>${renderInlineTokensToHtml(tok.text, { allowMathNodes })}</strong>`;
        if (tok.type === "em") return `<em>${renderInlineTokensToHtml(tok.text, { allowMathNodes })}</em>`;
        if (tok.type === "paper_cite") return `<strong>${escapeHtml(tok.text)}</strong>`;
        if (tok.type === "cite") return `<strong>${escapeHtml(tok.text)}</strong>`;
        if (tok.type === "math_inline") {
          if (!allowMathNodes) return escapeHtml(latexToUnicodePlain(tok.latex));
          return `<span class="math">$${escapeHtml(tok.latex)}$</span>`;
        }
        return escapeHtml(tok.text).replace(/\n/g, "<br/>");
      })
      .join("");
  }

  function renderMarkdownToHtml(markdown) {
    const blocks = parseMarkdownBlocks(markdown);
    return blocks
      .map((blk) => {
        if (blk.type === "hr") {
          return "<hr/>";
        }
        if (blk.type === "code") {
          return `<pre><code>${escapeHtml(blk.text)}</code></pre>`;
        }
        if (blk.type === "math_block") {
          return `<pre class="math">$$${escapeHtml(blk.latex)}$$</pre>`;
        }
        if (blk.type === "heading") {
          const lvl = Math.min(4, Math.max(2, blk.level + 1));
          return `<h${lvl}>${renderInlineTokensToHtml(blk.text, { allowMathNodes: false })}</h${lvl}>`;
        }
        if (blk.type === "blockquote") {
          return `<blockquote><p>${renderInlineTokensToHtml(blk.text)}</p></blockquote>`;
        }
        if (blk.type === "ul") {
          return `<ul>${blk.items.map((it) => `<li>${renderInlineTokensToHtml(it)}</li>`).join("")}</ul>`;
        }
        if (blk.type === "ol") {
          const startAttr = blk.start > 1 ? ` start="${Math.floor(blk.start)}"` : "";
          return `<ol${startAttr}>${blk.items.map((it) => `<li>${renderInlineTokensToHtml(it)}</li>`).join("")}</ol>`;
        }
        if (blk.type === "table") {
          const aligns = Array.isArray(blk.alignments) ? blk.alignments : [];
          const thCells = (blk.headers || [])
            .map((h, idx) => {
              const al = aligns[idx] || "left";
              return `<th style="border:1px solid #d1d5db;padding:6px 8px;background:#f3f4f6;text-align:${al};font-weight:600;">${renderInlineTokensToHtml(h)}</th>`;
            })
            .join("");
          const bodyRows = (blk.rows || [])
            .map((row) => {
              const tds = row
                .map((cell, idx) => {
                  const al = aligns[idx] || "left";
                  return `<td style="border:1px solid #d1d5db;padding:6px 8px;text-align:${al};vertical-align:top;">${renderInlineTokensToHtml(cell)}</td>`;
                })
                .join("");
              return `<tr>${tds}</tr>`;
            })
            .join("");
          return `<table style="border-collapse:collapse;width:100%;margin:8px 0;font-size:13px;"><thead><tr>${thCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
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

  const PROMPT_CONTEXT_TYPES = [
    { id: "full", label: "全文", desc: "使用整篇论文（已精译优先走双语精读）" },
    { id: "page", label: "本页", desc: "仅提取 PDF 阅读器当前所在页文字" },
    { id: "range", label: "页段", desc: "点击时输入起止页码（如 2-5），仅读取该页段文字" },
    { id: "first_two_pages", label: "前两页", desc: "快速读取论文前两页（标题/摘要/引言）" },
    { id: "selection", label: "选区", desc: "聚焦当前划选或已叠加的多段选文" },
    { id: "page_image", label: "本页截图", desc: "截取当前 PDF 页面图片给多模态模型解读图表与公式" },
  ];

  const VALID_PROMPT_CONTEXT_IDS = new Set(PROMPT_CONTEXT_TYPES.map((t) => t.id));

  const DEFAULT_CUSTOM_PROMPTS = [
    {
      id: "summary",
      label: "总结全文",
      contextType: "full",
      prompt: "请用 3 句话概括这篇论文的研究问题、核心方法与最主要结论。",
      builtin: true,
    },
    {
      id: "method",
      label: "拆解方法",
      contextType: "full",
      prompt: "请分步骤拆解这篇论文的核心方法、关键技术设计或数学直觉，并指出相对前人的创新点。",
      builtin: true,
    },
    {
      id: "experiments",
      label: "实验与局限",
      contextType: "full",
      prompt: "请总结这篇论文的关键实验结果、对比基线，以及作者提到或隐含的局限性。",
      builtin: true,
    },
    {
      id: "page_figure",
      label: "解读本页图表",
      contextType: "page_image",
      prompt: "请仔细查看这篇论文当前页的截图，重点解读页面中的图表、表格关键数值、流程图或数学公式，提炼核心趋势与结论。",
      builtin: true,
    },
    {
      id: "explain_selection",
      label: "解释选区",
      contextType: "selection",
      requiresSelection: true,
      prompt: "请结合论文上下文，通俗准确地解释我当前划选的文字或公式；如有多段选文，请对比分析它们的联系与差异，并说明在全文中的作用。",
      builtin: true,
    },
  ];

  const DEFAULT_NOTE_TEMPLATES = [
    {
      id: "bmrc_card",
      name: "论文精读卡（BMRC）",
      desc: "背景 / 方法 / 实验结果 / 结论局限 / 关键术语",
      builtin: true,
      template: [
        "## 一句话核心贡献",
        "- （用 1-2 句话概括本文解决的问题、核心做法与关键突破）",
        "",
        "## 1. 研究背景与痛点",
        "- 现有方法存在哪些核心瓶颈？",
        "- 本文的研究动机与目标是什么？",
        "",
        "## 2. 核心方法与创新点",
        "- 整体框架与关键步骤（如有核心公式请用标准 LaTeX 写出并解释符号）",
        "- 相对前人工作的 2-3 个主要创新点",
        "",
        "## 3. 实验设置与主要结果",
        "- 数据集 / 算例、评价指标与主要对比基线",
        "- 核心量化提升与消融实验结论",
        "",
        "## 4. 局限性与个人启发",
        "- 作者提及或隐含的局限 / 适用边界",
        "- 可借鉴或延伸的研究思路",
      ].join("\n"),
    },
    {
      id: "method_math",
      name: "方法与公式拆解",
      desc: "问题建模 / 符号定义 / 算法流程 / 复杂度与细节",
      builtin: true,
      template: [
        "## 1. 问题定义与假设",
        "- 输入、输出、优化目标与核心约束条件",
        "",
        "## 2. 核心符号与数学模型",
        "- 列出关键变量/参数含义，并用标准 LaTeX 给出核心目标函数或更新方程",
        "",
        "## 3. 算法流程与关键算子",
        "- 按步骤拆解编码、搜索/推理、更新或解码流程",
        "",
        "## 4. 复杂度与实现要点",
        "- 时间/空间复杂度、关键超参数设置与工程实现注意事项",
      ].join("\n"),
    },
    {
      id: "reviewer_critique",
      name: "审稿人视角评价",
      desc: "主要优点 / 薄弱假设 / 实验缺口 / 改进建议",
      builtin: true,
      template: [
        "## 总体评价",
        "- 论文定位、新颖度与可读性简要判断",
        "",
        "## 主要优点（Strengths）",
        "- 列出 2-4 条最有说服力的贡献",
        "",
        "## 潜在局限与质疑（Weaknesses）",
        "- 理论假设、对比基线、统计显著性或泛化边界上的薄弱点",
        "",
        "## 可延伸改进方向",
        "- 如果作为后续工作，可从哪 2-3 个方向继续深化",
      ].join("\n"),
    },
    {
      id: "survey_extract",
      name: "文献综述速记表",
      desc: "高密度结构化摘录，适合写 Related Work 与横向对比",
      builtin: true,
      template: [
        "## 核心信息速览",
        "- **研究对象 / 场景**：",
        "- **核心方法 / 模型**：",
        "- **关键数据集 / 基线**：",
        "- **核心量化结果**：",
        "- **主要局限**：",
        "",
        "## 一段可直接引用进综述（Related Work）的中文概括",
        "- （控制在 120-180 字，客观学术口吻）",
      ].join("\n"),
    },
  ];

  function parseCustomPrompts(rawJson) {
    const defaults = DEFAULT_CUSTOM_PROMPTS.map((p) => ({ ...p }));
    if (rawJson == null || String(rawJson).trim() === "") {
      return defaults;
    }
    let parsed = null;
    try {
      parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    } catch {
      return defaults;
    }
    if (!Array.isArray(parsed) || !parsed.length) {
      return defaults;
    }
    const out = [];
    const seen = new Set();
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const label = String(item.label || "").trim().slice(0, 24);
      const prompt = String(item.prompt || "").trim().slice(0, 2000);
      if (!label || !prompt) continue;
      const contextType = VALID_PROMPT_CONTEXT_IDS.has(item.contextType) ? item.contextType : "full";
      let id = String(item.id || "").trim() || `custom-${out.length + 1}`;
      if (seen.has(id)) id = `${id}-${out.length + 1}`;
      seen.add(id);
      out.push({
        id,
        label,
        contextType,
        requiresSelection: contextType === "selection",
        prompt,
        builtin: Boolean(item.builtin),
        showInSelectionPopup: Boolean(item.showInSelectionPopup),
      });
      if (out.length >= 24) break;
    }
    return out.length ? out : defaults;
  }

  function upsertCustomPrompt(list, entry) {
    const cur = parseCustomPrompts(list);
    if (!entry || typeof entry !== "object") return cur;
    const label = String(entry.label || "").trim().slice(0, 24);
    const prompt = String(entry.prompt || "").trim().slice(0, 2000);
    if (!label || !prompt) return cur;
    const contextType = VALID_PROMPT_CONTEXT_IDS.has(entry.contextType) ? entry.contextType : "full";
    const cleanId = String(entry.id || "").trim() || `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nextItem = {
      id: cleanId,
      label,
      contextType,
      requiresSelection: contextType === "selection",
      prompt,
      builtin: Boolean(entry.builtin),
      showInSelectionPopup: Boolean(entry.showInSelectionPopup),
    };
    const idx = cur.findIndex((p) => p.id === cleanId);
    if (idx >= 0) {
      cur[idx] = nextItem;
      return cur;
    }
    return [...cur, nextItem].slice(0, 24);
  }

  function deleteCustomPrompt(list, id) {
    const cur = parseCustomPrompts(list);
    const next = cur.filter((p) => p.id !== String(id || ""));
    return next.length ? next : cur;
  }

  function moveCustomPrompt(list, id, direction) {
    const cur = parseCustomPrompts(list);
    const idx = cur.findIndex((p) => p.id === String(id || ""));
    if (idx < 0) return cur;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= cur.length) return cur;
    const copy = [...cur];
    const tmp = copy[idx];
    copy[idx] = copy[targetIdx];
    copy[targetIdx] = tmp;
    return copy;
  }

  function parseNoteTemplates(rawJson) {
    const defaults = DEFAULT_NOTE_TEMPLATES.map((t) => ({ ...t }));
    if (rawJson == null || String(rawJson).trim() === "") {
      return defaults;
    }
    let parsed = null;
    try {
      parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    } catch {
      return defaults;
    }
    if (!Array.isArray(parsed) || !parsed.length) {
      return defaults;
    }
    const out = [];
    const seen = new Set();
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const name = String(item.name || "").trim().slice(0, 32);
      const template = String(item.template || "").trim().slice(0, 2400);
      if (!name || !template) continue;
      let id = String(item.id || "").trim() || `tpl-${out.length + 1}`;
      if (seen.has(id)) id = `${id}-${out.length + 1}`;
      seen.add(id);
      out.push({
        id,
        name,
        desc: String(item.desc || "").trim().slice(0, 60),
        template,
        builtin: Boolean(item.builtin),
      });
      if (out.length >= 16) break;
    }
    return out.length ? out : defaults;
  }

  function upsertNoteTemplate(list, entry) {
    const cur = parseNoteTemplates(list);
    if (!entry || typeof entry !== "object") return cur;
    const name = String(entry.name || "").trim().slice(0, 32);
    const template = String(entry.template || "").trim().slice(0, 2400);
    if (!name || !template) return cur;
    const cleanId = String(entry.id || "").trim() || `tpl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nextItem = {
      id: cleanId,
      name,
      desc: String(entry.desc || "").trim().slice(0, 60),
      template,
      builtin: Boolean(entry.builtin),
    };
    const idx = cur.findIndex((t) => t.id === cleanId);
    if (idx >= 0) {
      cur[idx] = nextItem;
      return cur;
    }
    return [...cur, nextItem].slice(0, 16);
  }

  function deleteNoteTemplate(list, id) {
    const cur = parseNoteTemplates(list);
    const next = cur.filter((t) => t.id !== String(id || ""));
    return next.length ? next : cur;
  }

  function buildTemplateFillPrompt(templateObj, { extraInstruction = "" } = {}) {
    const tplName = String((templateObj && templateObj.name) || "学术精读笔记").trim();
    const tplBody = String((templateObj && templateObj.template) || "").trim().slice(0, 2400);
    const extra = String(extraInstruction || "").trim().slice(0, 300);
    const lines = [
      `请严格基于本篇论文内容，按照下方【${tplName}】模板结构逐项填充生成一份完整、精炼、可直接归档的中文 Markdown 精读笔记。`,
      "写作要求：",
      "1. 保留模板中的各小节标题，忠实于论文原文数据与结论，原文未提及处直接写「原文未提及」；",
      "2. 引用具体结论、表格或公式时尽量标注页码（如 [第3页]），公式使用标准 LaTeX（$...$ / $$...$$）；",
      "3. 直接输出填充后的笔记正文，不要输出寒暄或多余前后缀。",
      "",
      "【笔记模板】",
      tplBody,
    ];
    if (extra) {
      lines.push("", `【额外关注点】${extra}`);
    }
    return lines.join("\n").slice(0, 3900);
  }

  function buildTemplateNoteHtml({
    title = "",
    templateName = "论文精读卡",
    modeLabel = "本地全文",
    markdown = "",
    createdAt = Date.now(),
  }) {
    const cleanTitle = String(title || "未命名文献").trim();
    const cleanTpl = String(templateName || "精读笔记").trim();
    const parts = [
      `<h2>${escapeHtml(cleanTpl)} · ${escapeHtml(cleanTitle)}</h2>`,
      `<p><em>生成时间：${escapeHtml(formatTimestamp(createdAt))} ｜ 来源：明识 AI（${escapeHtml(modeLabel || "本地全文")}）</em></p>`,
      `<hr/>`,
      `<div>${renderMarkdownToHtml(markdown)}</div>`,
    ];
    return `<div class="mingseek-ai-note mingseek-template-note">\n${parts.join("\n")}\n</div>`;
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


  function parsePageRangeInput(rawInput, { maxPage = 0, maxSpan = 25 } = {}) {
    const raw = String(rawInput || "").trim();
    if (!raw) return null;
    const nums = raw.match(/\d+/g);
    if (!nums || !nums.length) return null;
    let start = parseInt(nums[0], 10);
    let end = nums.length >= 2 ? parseInt(nums[1], 10) : start;
    if (!Number.isFinite(start) || start < 1) return null;
    if (!Number.isFinite(end) || end < 1) end = start;
    const cap = Number(maxPage) > 0 ? Math.floor(Number(maxPage)) : 0;
    if (cap > 0) {
      start = Math.min(cap, Math.max(1, start));
      end = Math.min(cap, Math.max(1, end));
    }
    if (start > end) {
      const tmp = start;
      start = end;
      end = tmp;
    }
    const spanLimit = Math.max(1, Number(maxSpan) || 25);
    if (end - start + 1 > spanLimit) {
      end = start + spanLimit - 1;
    }
    return { start, end };
  }

  function buildActivePageHint({ pageNumber = 0, pagesCount = 0 } = {}) {
    const p = Math.floor(Number(pageNumber) || 0);
    if (p <= 0) return "";
    const total = Math.floor(Number(pagesCount) || 0);
    const totalText = total > 0 ? `（共 ${total} 页）` : "";
    return `当前阅读位置：用户当前正停留在 PDF 第 ${p} 页${totalText}。若用户提问中提到“本页 / 这页 / 这一页 / 当前页 / 此页”等指代，请优先结合第 ${p} 页内容并联系全文作答；否则按全文正常作答。`;
  }

  function appendActivePageHintToQuestion(question, { pageNumber = 0, pagesCount = 0, maxLen = 3980 } = {}) {
    const cleanQ = String(question || "").trim();
    const p = Math.floor(Number(pageNumber) || 0);
    if (!cleanQ || p <= 0) return cleanQ;
    const total = Math.floor(Number(pagesCount) || 0);
    const totalText = total > 0 ? `（共 ${total} 页）` : "";
    const suffix = `\n\n[阅读位置参考：用户当前在 Zotero PDF 阅读器停留在第 ${p} 页${totalText}；仅当问题指代“本页/这页/这一页/当前页/此页”时优先聚焦第 ${p} 页，否则基于全文正常作答]`;
    if (cleanQ.length + suffix.length > maxLen) return cleanQ;
    return `${cleanQ}${suffix}`;
  }


  const COPILOT_HISTORY_SCHEMA_VERSION = 1;
  const COPILOT_HISTORY_MAX_PAPERS = 80;
  const COPILOT_HISTORY_MAX_TURNS_PER_PAPER = 40;
  const COPILOT_HISTORY_MAX_CONTENT_CHARS = 16000;
  const COPILOT_HISTORY_MAX_REASONING_CHARS = 8000;
  const ONE_CLICK_CONFIG_PREFIX = "mskcfg_";

  function sanitizeTurnForStorage(turn) {
    if (!turn || typeof turn !== "object") return null;
    if (turn.pending) return null;
    const role = turn.role === "user" || turn.role === "assistant" ? turn.role : "";
    if (!role) return null;
    const content = String(turn.content || "").trim();
    const skillLabel = role === "user" && turn.skillLabel ? String(turn.skillLabel).trim().slice(0, 80) : "";
    if (!content && !skillLabel) return null;
    const out = {
      role,
      content: content.slice(0, COPILOT_HISTORY_MAX_CONTENT_CHARS),
    };
    if (role === "user") {
      if (skillLabel) out.skillLabel = skillLabel;
      if (turn.imagePage) out.imagePage = Number(turn.imagePage) || 0;
      if (turn.imageLabel) out.imageLabel = String(turn.imageLabel).slice(0, 120);
      if (turn.imageSizeKb) out.imageSizeKb = Number(turn.imageSizeKb) || 0;
      return out;
    }
    const reasoning = String(turn.reasoning || "").trim();
    if (reasoning) {
      out.reasoning = reasoning.slice(0, COPILOT_HISTORY_MAX_REASONING_CHARS);
      out.reasoningDurationMs = Math.max(0, Number(turn.reasoningDurationMs) || 0);
      out.reasoningOpen = false;
    }
    if (turn.scopeLabel) out.scopeLabel = String(turn.scopeLabel).slice(0, 60);
    if (turn.templateName) out.templateName = String(turn.templateName).slice(0, 80);
    if (turn.savedTemplateNote) out.savedTemplateNote = true;
    if (turn.visionUsed) out.visionUsed = true;
    if (turn.channel) out.channel = String(turn.channel).slice(0, 20);
    if (turn.model) out.model = String(turn.model).slice(0, 80);
    if (turn.selectedText) out.selectedText = String(turn.selectedText).slice(0, 2000);
    if (turn.ragMeta && typeof turn.ragMeta === "object") {
      out.ragMeta = {
        indexedCount: Number(turn.ragMeta.indexedCount) || 0,
        totalCount: Number(turn.ragMeta.totalCount) || 0,
        usedVector: Boolean(turn.ragMeta.usedVector),
        usedRerank: Boolean(turn.ragMeta.usedRerank),
      };
    }
    if (Array.isArray(turn.ragSources) && turn.ragSources.length) {
      out.ragSources = turn.ragSources
        .filter((s) => s && typeof s === "object")
        .slice(0, 12)
        .map((s) => ({
          paperIndex: Math.max(1, Number(s.paperIndex) || 1),
          canonicalKey: String(s.canonicalKey || "").slice(0, 80),
          shortLabel: String(s.shortLabel || "").slice(0, 48),
          title: String(s.title || "").slice(0, 180),
          pageNumber: Math.max(1, Number(s.pageNumber) || 1),
          score: Number(s.score) || 0,
          preview: String(s.preview || "").slice(0, 120),
        }));
    }
    if (Array.isArray(turn.ragCitedPapers) && turn.ragCitedPapers.length) {
      out.ragCitedPapers = turn.ragCitedPapers
        .map((p, i) => sanitizeMultiPaperRef(p, i))
        .filter(Boolean)
        .slice(0, 20);
    }
    if (turn.savedAnnotationKey) {
      out.savedAnnotationKey = String(turn.savedAnnotationKey).slice(0, 64);
      if (turn.savedAnnotationPage) out.savedAnnotationPage = Number(turn.savedAnnotationPage) || 0;
      if (turn.savedAnnotationLibraryID) out.savedAnnotationLibraryID = Number(turn.savedAnnotationLibraryID) || 0;
    }
    return out;
  }

  const MODE_HISTORY_MAX_SESSIONS = 30;

  function deriveSessionTitleFromTurns(turns = [], fallback = "历史对话") {
    for (const t of (Array.isArray(turns) ? turns : [])) {
      if (!t || t.role !== "user") continue;
      const raw = String(t.content || t.skillLabel || "").replace(/\s+/g, " ").trim();
      if (raw) return raw.length > 46 ? `${raw.slice(0, 45).trimEnd()}…` : raw;
    }
    return String(fallback || "历史对话").slice(0, 48);
  }

  function sanitizeChatSessionsMap(rawMap, { maxSessions = MODE_HISTORY_MAX_SESSIONS } = {}) {
    const out = {};
    if (!rawMap || typeof rawMap !== "object") return out;
    const entries = Object.entries(rawMap).slice(0, maxSessions * 2);
    for (const [id, rec] of entries) {
      if (!id || !rec || typeof rec !== "object") continue;
      const turns = Array.isArray(rec.turns)
        ? rec.turns.map(sanitizeTurnForStorage).filter(Boolean).slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER)
        : [];
      if (!turns.length) continue;
      const cleanId = String(id).slice(0, 64);
      const item = {
        id: cleanId,
        title: String(rec.title || deriveSessionTitleFromTurns(turns)).replace(/\s+/g, " ").trim().slice(0, 120),
        updatedAt: Number(rec.updatedAt) || Date.now(),
        turns,
      };
      if (rec.canonicalKey) item.canonicalKey = String(rec.canonicalKey).trim().slice(0, 80);
      if (rec.paperTitle) item.paperTitle = String(rec.paperTitle).replace(/\s+/g, " ").trim().slice(0, 120);
      if (rec.scope) item.scope = rec.scope === "collection" ? "collection" : "library";
      if (rec.collectionID) item.collectionID = Number(rec.collectionID) || 0;
      if (rec.scopeTitle) item.scopeTitle = String(rec.scopeTitle).replace(/\s+/g, " ").trim().slice(0, 80);
      out[cleanId] = item;
    }
    const sorted = Object.entries(out)
      .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
      .slice(0, Math.max(1, Number(maxSessions) || MODE_HISTORY_MAX_SESSIONS));
    const trimmed = {};
    for (const [k, v] of sorted) trimmed[k] = v;
    return trimmed;
  }

  function parsePersistedHistoryStore(rawJson) {
    const empty = { version: COPILOT_HISTORY_SCHEMA_VERSION, papers: {} };
    if (!rawJson) return empty;
    try {
      const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      if (!parsed || typeof parsed !== "object") {
        return empty;
      }
      const cleanPapers = {};
      if (parsed.papers && typeof parsed.papers === "object") {
        for (const [key, entry] of Object.entries(parsed.papers)) {
          if (!key || !entry || typeof entry !== "object") continue;
          const turns = Array.isArray(entry.turns)
            ? entry.turns.map(sanitizeTurnForStorage).filter(Boolean).slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER)
            : [];
          const outline = sanitizeOutlineForStorage(entry.outline);
          const autoAnnotations = sanitizeAutoAnnotationsForStorage(entry.autoAnnotations);
          const birdseye = sanitizeBirdseyeForStorage(entry.birdseye);
          if (!turns.length && !outline && !autoAnnotations && !birdseye) continue;
          const rec = {
            title: String(entry.title || "").slice(0, 240),
            updatedAt: Number(entry.updatedAt) || 0,
            turns,
          };
          if (outline) rec.outline = outline;
          if (autoAnnotations) rec.autoAnnotations = autoAnnotations;
          if (birdseye) rec.birdseye = birdseye;
          cleanPapers[key] = rec;
        }
      }
      const multiSessions = sanitizeMultiSessionsMap(parsed.multiSessions);
      const singleSessions = sanitizeChatSessionsMap(parsed.singleSessions);
      const radarSessions = sanitizeChatSessionsMap(parsed.radarSessions);
      const generalSessions = sanitizeChatSessionsMap(parsed.generalSessions);
      const multiBirdseyes = {};
      if (parsed.multiBirdseyes && typeof parsed.multiBirdseyes === "object") {
        const mbEntries = [];
        for (const [mKey, mVal] of Object.entries(parsed.multiBirdseyes)) {
          if (!mKey || !mVal || typeof mVal !== "object") continue;
          const cleanMb = sanitizeBirdseyeForStorage(mVal);
          if (!cleanMb || cleanMb.kind !== "multi") continue;
          mbEntries.push([String(mKey).slice(0, 320), cleanMb]);
        }
        mbEntries.sort((a, b) => (b[1].generatedAt || 0) - (a[1].generatedAt || 0));
        for (const [k, v] of mbEntries.slice(0, MULTI_BIRDSEYE_MAX_RECORDS)) {
          multiBirdseyes[k] = v;
        }
      }
      const generalTurns = Array.isArray(parsed.generalTurns)
        ? parsed.generalTurns.map(sanitizeTurnForStorage).filter(Boolean).slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER)
        : [];
      const out = { version: COPILOT_HISTORY_SCHEMA_VERSION, papers: cleanPapers };
      if (Object.keys(singleSessions).length) out.singleSessions = singleSessions;
      if (Object.keys(multiSessions).length) out.multiSessions = multiSessions;
      if (Object.keys(radarSessions).length) out.radarSessions = radarSessions;
      if (Object.keys(generalSessions).length) out.generalSessions = generalSessions;
      if (Object.keys(multiBirdseyes).length) out.multiBirdseyes = multiBirdseyes;
      if (generalTurns.length) out.generalTurns = generalTurns;
      return out;
    } catch {
      return empty;
    }
  }

  function upsertPersistedPaperHistory(
    store,
    canonicalKey,
    { title = "", turns = undefined, outline = undefined, autoAnnotations = undefined, birdseye = undefined, now = Date.now(), maxPapers = COPILOT_HISTORY_MAX_PAPERS } = {}
  ) {
    const base = parsePersistedHistoryStore(store);
    const key = String(canonicalKey || "").trim();
    if (!key) return base;
    const existing = base.papers[key] || null;
    const cleanTurns = turns === undefined
      ? (existing && Array.isArray(existing.turns) ? existing.turns : [])
      : (Array.isArray(turns) ? turns : []).map(sanitizeTurnForStorage).filter(Boolean).slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER);
    const cleanOutline = outline === undefined
      ? (existing ? sanitizeOutlineForStorage(existing.outline) : null)
      : sanitizeOutlineForStorage(outline);
    const cleanAutoAnns = autoAnnotations === undefined
      ? (existing ? sanitizeAutoAnnotationsForStorage(existing.autoAnnotations) : null)
      : sanitizeAutoAnnotationsForStorage(autoAnnotations);
    const cleanBirdseye = birdseye === undefined
      ? (existing ? sanitizeBirdseyeForStorage(existing.birdseye) : null)
      : sanitizeBirdseyeForStorage(birdseye);
    if (!cleanTurns.length && !cleanOutline && !cleanAutoAnns && !cleanBirdseye) {
      delete base.papers[key];
      return base;
    }
    const nextRec = {
      title: String(title || (existing && existing.title) || "").slice(0, 240),
      updatedAt: Number(now) || Date.now(),
      turns: cleanTurns,
    };
    if (cleanOutline) nextRec.outline = cleanOutline;
    if (cleanAutoAnns) nextRec.autoAnnotations = cleanAutoAnns;
    if (cleanBirdseye) nextRec.birdseye = cleanBirdseye;
    base.papers[key] = nextRec;
    const entries = Object.entries(base.papers);
    const limit = Math.max(1, Number(maxPapers) || COPILOT_HISTORY_MAX_PAPERS);
    if (entries.length > limit) {
      entries.sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
      const trimmed = {};
      for (const [k, v] of entries.slice(0, limit)) {
        trimmed[k] = v;
      }
      base.papers = trimmed;
    }
    return base;
  }

  function upsertPersistedMultiBirdseye(store, multiKey, birdseye, { maxRecords = MULTI_BIRDSEYE_MAX_RECORDS } = {}) {
    const base = parsePersistedHistoryStore(store);
    const key = String(multiKey || "").trim().slice(0, 320);
    if (!key) return base;
    const nextMap = { ...(base.multiBirdseyes || {}) };
    if (!birdseye) {
      delete nextMap[key];
    } else {
      const clean = sanitizeBirdseyeForStorage({ ...birdseye, kind: "multi" });
      if (!clean) {
        delete nextMap[key];
      } else {
        nextMap[key] = clean;
      }
    }
    const entries = Object.entries(nextMap);
    const limit = Math.max(1, Number(maxRecords) || MULTI_BIRDSEYE_MAX_RECORDS);
    if (entries.length > limit) {
      entries.sort((a, b) => (b[1].generatedAt || 0) - (a[1].generatedAt || 0));
      const trimmed = {};
      for (const [k, v] of entries.slice(0, limit)) trimmed[k] = v;
      base.multiBirdseyes = trimmed;
    } else if (entries.length) {
      base.multiBirdseyes = nextMap;
    } else {
      delete base.multiBirdseyes;
    }
    return base;
  }

  function deletePersistedMultiBirdseye(store, multiKey) {
    return upsertPersistedMultiBirdseye(store, multiKey, null);
  }

  function serializePersistedHistoryStore(store) {
    const clean = parsePersistedHistoryStore(store);
    return JSON.stringify(clean);
  }

  function _utf8ToBase64Url(str) {
    const bytes = typeof TextEncoder === "function"
      ? new TextEncoder().encode(str)
      : Uint8Array.from(unescape(encodeURIComponent(str)), (c) => c.charCodeAt(0));
    let bin = "";
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    const b64 = typeof btoa === "function"
      ? btoa(bin)
      : (typeof Buffer !== "undefined" ? Buffer.from(bytes).toString("base64") : "");
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function _base64UrlToUtf8(b64url) {
    const norm = String(b64url || "").replace(/-/g, "+").replace(/_/g, "/");
    const pad = norm.length % 4 ? "=".repeat(4 - (norm.length % 4)) : "";
    const full = norm + pad;
    if (typeof Buffer !== "undefined" && typeof atob !== "function") {
      return Buffer.from(full, "base64").toString("utf-8");
    }
    const bin = atob(full);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder === "function") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  function isValidMingSeekServerUrl(rawUrl) {
    const s = String(rawUrl || "").trim().replace(/\/+$/, "");
    if (!s) return false;
    try {
      const u = new URL(s);
      if (u.protocol === "https:") return true;
      if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return true;
      return false;
    } catch {
      return false;
    }
  }

  function isValidMingSeekToken(rawToken) {
    const t = String(rawToken || "").trim();
    return /^msk_[A-Za-z0-9_-]{20,}$/.test(t);
  }

  function encodeOneClickConfigCode({ serverUrl = "https://mingseek.com", apiToken = "" } = {}) {
    const cleanToken = String(apiToken || "").trim();
    const cleanServer = String(serverUrl || "https://mingseek.com").trim().replace(/\/+$/, "");
    if (!isValidMingSeekToken(cleanToken) || !isValidMingSeekServerUrl(cleanServer)) {
      return "";
    }
    const payload = JSON.stringify({ v: 1, s: cleanServer, t: cleanToken });
    return `${ONE_CLICK_CONFIG_PREFIX}${_utf8ToBase64Url(payload)}`;
  }

  function parseOneClickConfigInput(rawInput) {
    let raw = String(rawInput || "").trim();
    if (!raw) return null;

    // Accept zotero://mingseek/configure?code=mskcfg_... (or direct ?token=msk_...&server=...)
    if (/^zotero:\/\/mingseek\b/i.test(raw)) {
      const qIdx = raw.indexOf("?");
      if (qIdx === -1) return null;
      const params = new URLSearchParams(raw.slice(qIdx + 1));
      const code = params.get("code") || "";
      if (code) {
        raw = code.trim();
      } else {
        const t = String(params.get("token") || "").trim();
        const s = String(params.get("server") || "https://mingseek.com").trim().replace(/\/+$/, "");
        if (!isValidMingSeekToken(t) || !isValidMingSeekServerUrl(s)) return null;
        return { serverUrl: s, apiToken: t, isConfigCode: true };
      }
    }

    if (raw.startsWith(ONE_CLICK_CONFIG_PREFIX)) {
      try {
        const decoded = _base64UrlToUtf8(raw.slice(ONE_CLICK_CONFIG_PREFIX.length));
        const obj = JSON.parse(decoded);
        if (!obj || typeof obj !== "object") return null;
        const apiToken = String(obj.t || obj.apiToken || "").trim();
        const serverUrl = String(obj.s || obj.serverUrl || "https://mingseek.com").trim().replace(/\/+$/, "");
        if (!isValidMingSeekToken(apiToken) || !isValidMingSeekServerUrl(serverUrl)) return null;
        return { serverUrl, apiToken, isConfigCode: true };
      } catch {
        return null;
      }
    }

    if (isValidMingSeekToken(raw)) {
      return { serverUrl: "", apiToken: raw, isConfigCode: false };
    }
    return null;
  }

  function isAllowedLocalConfigureOrigin(origin) {
    const raw = String(origin || "").trim();
    if (!raw) return false;
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      if (u.protocol === "https:" && (host === "mingseek.com" || host === "www.mingseek.com")) {
        return true;
      }
      if ((u.protocol === "http:" || u.protocol === "https:") && (host === "127.0.0.1" || host === "localhost")) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }


  const AI_OUTLINE_MAX_SECTIONS = 45;
  const DEFAULT_OUTLINE_PRESETS = [
    {
      id: "default",
      name: "默认",
      prompt: "请按章节逐段提炼核心内容，每段总结高度凝练（40-90字），提炼主要观点、关键方法、核心指标或局限性，可采用“介绍了……”“讨论了……”“提出了……”“证实了……”等清晰学术句式；所有数学公式、变量上下标统一用标准 LaTeX 行内公式 $...$ 包裹，使用【中文】输出。",
    },
    {
      id: "deep",
      name: "深度精读",
      prompt: "请按章节深度拆解研究假设、数学建模/核心公式（使用 LaTeX 行内公式）、算法机制、对比实验数据与消融结论，每节拆出 2-4 条高信息密度段落，使用【中文】输出。",
    },
    {
      id: "brief",
      name: "极速速览",
      prompt: "请用极简中文概括每个章节最核心的一条结论或做法（每段不超过 45 字），帮助 30 秒快速筛选论文价值。",
    },
  ];
  const DEFAULT_OUTLINE_SETTINGS = {
    activePresetId: "default",
    presets: DEFAULT_OUTLINE_PRESETS,
    maxDepth: 0, // 0 = all levels, 1 = L1 only, 2 = L1-L2
    translateTitles: true,
    autoSaveNote: false,
    fontSize: 13,
  };

  function normalizeOutlineSettings(raw) {
    let parsed = raw;
    if (typeof raw === "string") {
      try { parsed = JSON.parse(raw); } catch { parsed = null; }
    }
    const obj = parsed && typeof parsed === "object" ? parsed : {};
    const rawPresets = Array.isArray(obj.presets) && obj.presets.length ? obj.presets : DEFAULT_OUTLINE_PRESETS;
    const seen = new Set();
    const presets = [];
    for (const p of rawPresets) {
      if (!p || typeof p !== "object") continue;
      const id = String(p.id || "").trim().slice(0, 40) || `preset-${presets.length + 1}`;
      const name = String(p.name || "").trim().slice(0, 24);
      const prompt = String(p.prompt || "").trim().slice(0, 1200);
      if (!name || !prompt || seen.has(id)) continue;
      seen.add(id);
      presets.push({ id, name, prompt });
      if (presets.length >= 10) break;
    }
    const safePresets = presets.length ? presets : DEFAULT_OUTLINE_PRESETS.map((p) => ({ ...p }));
    const activePresetId = safePresets.some((p) => p.id === obj.activePresetId)
      ? obj.activePresetId
      : safePresets[0].id;
    const rawDepth = Math.floor(Number(obj.maxDepth));
    const maxDepth = rawDepth === 1 || rawDepth === 2 ? rawDepth : 0;
    const rawFs = Math.round(Number(obj.fontSize));
    const fontSize = Number.isFinite(rawFs) ? Math.min(18, Math.max(11, rawFs)) : 13;
    return {
      activePresetId,
      presets: safePresets,
      maxDepth,
      translateTitles: obj.translateTitles !== false,
      autoSaveNote: Boolean(obj.autoSaveNote),
      fontSize,
    };
  }

  function sanitizeOutlineParagraph(p) {
    if (typeof p === "string") {
      const text = p.trim().slice(0, 320);
      return text ? { text, page: _extractPageFromText(text) } : null;
    }
    if (!p || typeof p !== "object") return null;
    const text = String(p.text || p.summary || p.content || "").trim().slice(0, 320);
    if (!text) return null;
    const rawPage = Math.floor(Number(p.page) || 0);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : _extractPageFromText(text);
    return { text, page };
  }

  function sanitizeOutlineSection(sec, idx = 0) {
    if (!sec || typeof sec !== "object") return null;
    const title = String(sec.title || sec.heading || "").replace(/\s+/g, " ").trim().slice(0, 160);
    if (!title) return null;
    const rawLevel = Math.floor(Number(sec.level) || 1);
    const level = Math.min(3, Math.max(1, rawLevel));
    const rawPage = Math.floor(Number(sec.page) || 0);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0;
    const summary = String(sec.summary || sec.abstract || sec.desc || "").trim().slice(0, 500);
    const keyPoints = Array.isArray(sec.keyPoints || sec.key_points || sec.points)
      ? (sec.keyPoints || sec.key_points || sec.points)
          .map((p) => String(p || "").trim().slice(0, 260))
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const rawParas = Array.isArray(sec.paragraphs) ? sec.paragraphs : [];
    const paragraphs = rawParas.map(sanitizeOutlineParagraph).filter(Boolean).slice(0, 8);
    if (!paragraphs.length) {
      if (summary) paragraphs.push({ text: summary, page });
      for (const kp of keyPoints) {
        if (kp !== summary) paragraphs.push({ text: kp, page: _extractPageFromText(kp) || page });
      }
    }
    return {
      id: String(sec.id || `sec-${idx + 1}`).slice(0, 40),
      level,
      title,
      page,
      summary: summary || (paragraphs[0] ? paragraphs[0].text : ""),
      keyPoints,
      paragraphs,
    };
  }

  function sanitizeOutlineForStorage(outline) {
    if (!outline || typeof outline !== "object" || !Array.isArray(outline.sections)) return null;
    const sections = outline.sections
      .map((s, i) => sanitizeOutlineSection(s, i))
      .filter(Boolean)
      .slice(0, AI_OUTLINE_MAX_SECTIONS);
    if (!sections.length) return null;
    return {
      oneLiner: String(outline.oneLiner || outline.one_liner || "").trim().slice(0, 320),
      sections,
      generatedAt: Number(outline.generatedAt) || Date.now(),
      model: String(outline.model || "").slice(0, 80),
      modeLabel: String(outline.modeLabel || "").slice(0, 40),
      presetName: String(outline.presetName || "").slice(0, 40),
      pageRangeLabel: String(outline.pageRangeLabel || "").slice(0, 40),
    };
  }

  function filterOutlineSectionsByDepth(sections, maxDepth = 0) {
    const list = Array.isArray(sections) ? sections : [];
    const depth = Math.floor(Number(maxDepth) || 0);
    if (depth !== 1 && depth !== 2) return list;
    return list.filter((s) => (Number(s && s.level) || 1) <= depth);
  }

  function buildAiOutlinePrompt({ title = "", nativeOutline = [], totalPages = 0, settings = null, pageRange = null } = {}) {
    const cleanTitle = String(title || "").trim().slice(0, 220);
    const normSettings = normalizeOutlineSettings(settings);
    const activePreset = normSettings.presets.find((p) => p.id === normSettings.activePresetId) || normSettings.presets[0];
    const depthRule = normSettings.maxDepth === 1
      ? "仅列出 level=1 一级章节，将子节核心内容合并进父级章节的 paragraphs 中。"
      : (normSettings.maxDepth === 2
        ? "列出 level=1 一级章节与 level=2 二级小节，更深层级内容合并进父节 paragraphs 中。"
        : "覆盖真实的 level=1 一级章、level=2 二级小节及必要的 level=3 三级小节。");
    const titleLangRule = normSettings.translateTitles
      ? "保留章节编号，并将英文标题译为自然准确的中文（如“摘要”“1. 引言”“2.1. 干细胞分离与培养”）。"
      : "保留论文原始章节编号与原始标题语言（不强行翻译标题）。";
    const rangeRule = pageRange && Number(pageRange.start) > 0 && Number(pageRange.end) >= Number(pageRange.start)
      ? `仅聚焦解析第 ${Number(pageRange.start)} 页至第 ${Number(pageRange.end)} 页的内容，不要编造范围外章节。`
      : "通读全文（参考文献与致谢可简略或省略，总节数控制在 5-28 节）。";

    const lines = [
      "请为当前学术论文生成一份树形逐段「AI 大纲」，供研究者在 PDF 左侧大纲栏对照原文逐节速读并点击直跳对应页码。",
      "",
      "【总结风格要求】",
      activePreset.prompt,
      "",
      "【严格输出要求】",
      "1. 仅输出一个 ```json ... ``` 代码块，不要在代码块外添加任何开场白或结束语。",
      "2. JSON 字段结构：",
      '   {"oneLiner":"一句话核心贡献（40-75字）","sections":[{"level":1,"title":"1. 引言","page":1,"paragraphs":[{"text":"该节第1段精炼总结（40-90字）","page":1},{"text":"该节第2段精炼总结（40-90字）","page":2}]}]}',
      `3. 层级与范围：${depthRule}${rangeRule}`,
      `4. 标题规范：${titleLangRule}`,
      "5. 逐段提炼：每个章节的 paragraphs 数组包含 1-5 条按原文顺序排列的段落级摘要（信息量大且各段不重复），每条尽量标注精准 1-based 整数 page 页码" + (totalPages > 0 ? `（全文共 ${totalPages} 页）` : "") + "。",
      "6. 公式规范：所有数学符号、变量上下标与等式必须使用标准 LaTeX 行内公式 $...$ 包裹（如 $C_{\\max} = \\max\\{C_{O_{ij}}\\}$、$R^2 = 0.94$），JSON 字符串中的反斜杠请写成双反斜杠 \\\\。",
    ];
    if (cleanTitle) {
      lines.push(`7. 当前论文标题：《${cleanTitle}》。`);
    }
    const anchors = Array.isArray(nativeOutline)
      ? nativeOutline
          .filter((a) => a && String(a.title || "").trim())
          .filter((a) => {
            if (!pageRange || !Number(pageRange.start) || !Number(pageRange.end)) return true;
            const p = Number(a.page) || 0;
            return p === 0 || (p >= Number(pageRange.start) && p <= Number(pageRange.end));
          })
          .slice(0, 36)
      : [];
    if (anchors.length) {
      lines.push("", "【PDF 原生书签目录锚点（请尽量保留这些真实章节层级与精确页码）】");
      for (const a of anchors) {
        const indent = "  ".repeat(Math.max(0, Math.min(2, (Number(a.level) || 1) - 1)));
        const pTag = Number(a.page) > 0 ? ` (第 ${Number(a.page)} 页)` : "";
        lines.push(`${indent}- ${String(a.title).trim()}${pTag}`);
      }
    }
    return lines.join("\n");
  }

  function _extractPageFromText(text) {
    const s = String(text || "");
    const m =
      s.match(/\[\s*P(\d+)(?:\|[A-Za-z0-9_-]+)?\s*\]/i) ||
      s.match(/\[\s*第\s*(\d+)\s*页\s*\]/) ||
      s.match(/[（(]\s*(?:第\s*(\d+)\s*页|P\.?\s*(\d+))\s*[）)]/i);
    if (!m) return 0;
    const n = parseInt(m[1] || m[2], 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function _stripPageMarkersFromHeading(text) {
    return String(text || "")
      .replace(/\[\s*P\d+(?:\|[A-Za-z0-9_-]+)?\s*\]/gi, "")
      .replace(/\[\s*第\s*\d+\s*页\s*\]/g, "")
      .replace(/[（(]\s*(?:第\s*\d+\s*页|P\.?\s*\d+)\s*[）)]/gi, "")
      .replace(/^\*\*(.+?)\*\*$/, "$1")
      .trim();
  }

  const LATEX_CTRL_PREFIX_RE = /^(?:frac|forall|flat|frown|text|textrm|textbf|textit|texttt|times|theta|Theta|tau|to|top|tilde|triangle|tan|tanh|beta|bar|bm|bf|begin|binom|bmod|big|Big|bigg|Bigg|bot|bullet|nu|nabla|neq|ne|notin|not|ni|nleq|ngeq|natural|rho|right|rightarrow|Rightarrow|rangle|rceil|rfloor|rm|mathrm|mathbb|mathcal|mathbf|mathit|mathsf|mathtt)(?![A-Za-z])/;

  function repairJsonLatexEscapes(rawJson) {
    const src = String(rawJson || "");
    if (!src) return src;
    let out = "";
    let inStr = false;
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (!inStr) {
        if (ch === '"') inStr = true;
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        inStr = false;
        out += ch;
        i += 1;
        continue;
      }
      if (ch === "\\") {
        const next = src[i + 1];
        if (next === undefined) {
          out += "\\\\";
          i += 1;
          continue;
        }
        // Already escaped backslash or quote or slash or unicode escape
        if (next === "\\" || next === '"' || next === "/") {
          out += ch + next;
          i += 2;
          continue;
        }
        if (next === "u" && /^[0-9a-fA-F]{4}/.test(src.slice(i + 2, i + 6))) {
          out += src.slice(i, i + 6);
          i += 6;
          continue;
        }
        // Protect LaTeX commands starting with f/t/b/n/r (e.g. \frac, \text, \beta, \neq, \rho) from becoming JSON control chars
        if ((next === "f" || next === "t" || next === "b" || next === "n" || next === "r") && LATEX_CTRL_PREFIX_RE.test(src.slice(i + 1))) {
          out += "\\\\" + next;
          i += 2;
          continue;
        }
        if (next === "b" || next === "f" || next === "n" || next === "r" || next === "t") {
          out += ch + next;
          i += 2;
          continue;
        }
        // Any other single backslash escape in JSON string (e.g. \max, \{, \}, \alpha, \sum, \_, \(, \)) -> double-escape it
        out += "\\\\" + next;
        i += 2;
        continue;
      }
      out += ch;
      i += 1;
    }
    return out;
  }

  function _normalizeBareFormulaLatex(expr) {
    let s = String(expr || "").trim();
    if (!s) return s;
    // Common bare optimization variable names & operators
    s = s.replace(/\bCmax\b/g, "C_{\\max}");
    s = s.replace(/\bCmin\b/g, "C_{\\min}");
    s = s.replace(/\b([A-Za-z])_(max|min|avg|opt|tot|sum|all)\b/g, "$1_{\\$2}");
    // Multi-char bare subscript like C_Oij or O_ij -> C_{Oij}, O_{ij} (avoid already braced _{...})
    s = s.replace(/\b([A-Za-z])_([A-Za-z0-9]{2,6})\b/g, "$1_{$2}");
    // Bare max{...} / min{...} / argmax{...} / argmin{...} -> \max\{...\}
    s = s.replace(/(^|[^\\])\b(max|min|arg\s*max|arg\s*min|sup|inf)\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g, (_m, pre, op, inner) => {
      const cleanOp = op.replace(/\s+/g, "");
      const opTex = cleanOp === "argmax" ? "\\operatorname{arg\\,max}" : (cleanOp === "argmin" ? "\\operatorname{arg\\,min}" : `\\${cleanOp}`);
      return `${pre}${opTex}\\{${inner}\\}`;
    });
    // Bare <=, >=, != -> LaTeX relations
    s = s.replace(/<=/g, "\\le ").replace(/>=/g, "\\ge ").replace(/!=/g, "\\ne ");
    return s;
  }

  function _wrapBareMathInPlainSegment(seg) {
    if (!seg || !/[_^\\=<>≤≥≈∈∑∏±×→{}]/.test(seg)) return seg;
    // Skip URLs completely
    const urlParts = seg.split(/(https?:\/\/[^\s)）\]】]+)/g);
    return urlParts.map((part, idx) => {
      if (idx % 2 === 1) return part;
      let s = part;
      // 1. Bare equations containing genuine math syntax (e.g. "Cmax = max{C_Oij}", "R^2 = 0.94", "C_{max} <= T_0")
      const eqRe = /([A-Za-zα-ωΑ-Ω](?:[A-Za-z0-9_^{}()\\,.\s+\-*/]*?(?:[_^\\{}]|\\?[A-Za-z]+\s*\{))[A-Za-z0-9_^{}()\\,.\s+\-*/]*?\s*(?:=|<=|>=|!=|≤|≥|≈|<|>)\s*[A-Za-z0-9α-ωΑ-Ω_^{}()\\,.+\-*/\s]+|[A-Za-z][A-Za-z0-9()]*\s*(?:=|<=|>=|!=|≤|≥|≈)\s*[A-Za-z0-9α-ωΑ-Ω_^{}()\\,.+\-*/\s]*?(?:[_^\\{}]|\b(?:max|min)\s*\{)[A-Za-z0-9α-ωΑ-Ω_^{}()\\,.+\-*/\s]*)/g;
      s = s.replace(eqRe, (m) => {
        const trimmed = m.trim().replace(/[.,;:!?。，；：！？]+$/, "");
        const trail = m.slice(m.indexOf(trimmed) + trimmed.length);
        const lead = m.slice(0, m.indexOf(trimmed));
        // Must contain clear math structure, not prose or snake_case identifier
        if (!trimmed || trimmed.length > 96) return m;
        if (/\b[a-z]{3,}_[a-z]{2,}\b/.test(trimmed)) return m;
        const latex = _normalizeBareFormulaLatex(trimmed);
        return `${lead}$${latex}$${trail}`;
      });

      // Split out already-wrapped $...$ before single-term passes
      const subParts = s.split(/(\$[^$\n]+\$)/g);
      return subParts.map((sp, sIdx) => {
        if (sIdx % 2 === 1) return sp;
        let t = sp;
        // 2. Standalone complexity / braced LaTeX sub/sup like O(N^2), 10^{-3}, C_{max}, O_{ij}, x_{i,j}^2
        t = t.replace(/(?<![A-Za-z0-9_$`\\])([A-Za-z]\([A-Za-z0-9^_{}\s+\-*/\\]+\)|[A-Za-z0-9α-ωΑ-Ω]+(?:_\{[^{}\n]{1,24}\}|\^\{[^{}\n]{1,24}\}|\^[A-Za-z0-9+-]+)+(?:\s*=\s*[0-9.+-]+)?)/g, (m) => {
          if (m.startsWith("http") || /^\d+(\.\d+)+$/.test(m)) return m;
          // For O(...) require ^, _, or \ inside parens so plain English acronyms like "(JSP)" are untouched
          if (/^[A-Za-z]\(/.test(m) && !/[_^\\]/.test(m)) return m;
          return `$${_normalizeBareFormulaLatex(m)}$`;
        });
        // 3. Standalone short single-letter math variable with subscript like C_max, C_Oij, O_ij, x_i, T_k (never snake_case like api_token)
        const subParts2 = t.split(/(\$[^$\n]+\$)/g);
        return subParts2.map((sp2, sIdx2) => {
          if (sIdx2 % 2 === 1) return sp2;
          return sp2.replace(/(?<![A-Za-z0-9_$`\\])([A-Za-zα-ωΑ-Ω])_([A-Za-z0-9]{1,5})(?![A-Za-z0-9_])/g, (_m, stem, sub) => {
            return `$${_normalizeBareFormulaLatex(`${stem}_${sub}`)}$`;
          });
        }).join("");
      }).join("");
    }).join("");
  }

  function normalizeBareMathInText(text) {
    const src = String(text == null ? "" : text);
    if (!src) return src;
    // Preserve code spans, existing $...$ / $$...$$ / \(...\) / \[...\], and [第N页] citations untouched
    const protectedRe = /(`[^`\n]+`|\$\$[\s\S]+?\$\$|\$(?!\s)[^$\n]+?(?<!\s)\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|\[\s*(?:第\s*\d+(?:\s*[-–—~至]\s*\d+)?\s*页|(?:pp?\.?|P)\s*\d+(?:\s*[-–—~]\s*\d+)?)\s*\])/g;
    return src.split(protectedRe).map((chunk, idx) => (idx % 2 === 1 ? chunk : _wrapBareMathInPlainSegment(chunk))).join("");
  }

  function parseAiOutlineResponse(rawText) {
    const raw = String(rawText || "").trim();
    if (!raw) return null;

    // 1) Try fenced JSON block or outermost JSON object
    const candidates = [];
    const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) candidates.push(fenceMatch[1].trim());
    const firstBrace = raw.indexOf("{");
    const lastBrace = raw.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidates.push(raw.slice(firstBrace, lastBrace + 1));
    }

    for (const cand of candidates) {
      try {
        const cleaned = repairJsonLatexEscapes(cand.replace(/,\s*([}\]])/g, "$1"));
        const obj = JSON.parse(cleaned);
        const sectionsRaw = Array.isArray(obj && obj.sections)
          ? obj.sections
          : (Array.isArray(obj && obj.outline) ? obj.outline : null);
        if (sectionsRaw && sectionsRaw.length) {
          const norm = sanitizeOutlineForStorage({
            oneLiner: obj.oneLiner || obj.one_liner || obj.summary || "",
            sections: sectionsRaw,
            generatedAt: Date.now(),
          });
          if (norm) return norm;
        }
      } catch {
        // fall through to next candidate / markdown fallback
      }
    }

    // 2) Graceful Markdown fallback (headings + bullet points)
    const lines = raw.replace(/\r\n?/g, "\n").split("\n");
    let oneLiner = "";
    const sections = [];
    let current = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || /^```/.test(trimmed)) continue;

      if (!current && !oneLiner && /^>/.test(trimmed)) {
        oneLiner = trimmed.replace(/^>\s*/, "").replace(/^\*\*[^*]+\*\*[:：]?\s*/, "").trim();
        continue;
      }

      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const lvl = Math.min(3, Math.max(1, hMatch[1].length - (hMatch[1].length >= 2 ? 1 : 0)));
        const page = _extractPageFromText(hMatch[2]);
        const title = _stripPageMarkersFromHeading(hMatch[2]);
        if (title) {
          current = { level: lvl, title, page, summary: "", keyPoints: [] };
          sections.push(current);
        }
        continue;
      }

      const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        const body = bulletMatch[1].trim();
        const boldSec = body.match(/^\*\*([^*]+)\*\*(?:\s*[（(][^）)]*[）)])?\s*[:：]\s*(.+)$/);
        if (boldSec && (!current || body.includes("第") || /\bP\d+/i.test(body))) {
          const page = _extractPageFromText(body);
          const title = _stripPageMarkersFromHeading(boldSec[1]);
          const sum = boldSec[2].trim();
          current = { level: current && current.level === 1 ? 2 : 1, title, page, summary: sum, keyPoints: [] };
          sections.push(current);
        } else if (current) {
          const p = _extractPageFromText(body);
          if (!current.page && p) current.page = p;
          if (!current.summary) current.summary = body;
          else if (current.keyPoints.length < 4) current.keyPoints.push(body);
        }
        continue;
      }

      if (current) {
        const p = _extractPageFromText(trimmed);
        if (!current.page && p) current.page = p;
        current.summary = current.summary ? `${current.summary} ${trimmed}` : trimmed;
      } else if (!oneLiner) {
        oneLiner = trimmed;
      }
    }

    return sanitizeOutlineForStorage({
      oneLiner,
      sections,
      generatedAt: Date.now(),
    });
  }

  function buildOutlineAskPrompt(section) {
    if (!section || !section.title) return "请深入拆解这一节的核心方法与结论。";
    const pStr = Number(section.page) > 0 ? `第 ${Number(section.page)} 页` : "";
    return `请结合全文深入拆解论文${pStr}「${section.title}」这一节的核心逻辑、关键技术或公式推导，并说明它与前后章节的联系及作用。`;
  }

  function buildOutlineNoteHtml({ title = "", modeLabel = "本地全文", outline = null, createdAt = Date.now() } = {}) {
    const clean = sanitizeOutlineForStorage(outline);
    if (!clean) return "";
    const parts = [
      `<h2>AI 大纲：${escapeHtml(title || "当前文献")}</h2>`,
      `<p><em>生成时间：${escapeHtml(formatTimestamp(createdAt))} ｜ 来源：明识 AI 大纲（${escapeHtml(modeLabel || "本地全文")}）</em></p>`,
    ];
    if (clean.oneLiner) {
      parts.push(`<blockquote><p><strong>核心贡献：</strong>${renderInlineTokensToHtml(normalizeBareMathInText(clean.oneLiner))}</p></blockquote>`);
    }
    for (const sec of clean.sections) {
      const tag = sec.level === 1 ? "h3" : "h4";
      const pTag = sec.page > 0 ? ` <strong>[第${sec.page}页]</strong>` : "";
      parts.push(`<${tag}>${renderInlineTokensToHtml(normalizeBareMathInText(sec.title))}${pTag}</${tag}>`);
      const paras = Array.isArray(sec.paragraphs) && sec.paragraphs.length ? sec.paragraphs : [];
      if (paras.length) {
        for (const para of paras) {
          parts.push(`<p>${renderInlineTokensToHtml(normalizeBareMathInText(para.text))}</p>`);
        }
      } else if (sec.summary) {
        parts.push(`<p>${renderInlineTokensToHtml(normalizeBareMathInText(sec.summary))}</p>`);
      }
    }
    return `<div class="mingseek-ai-note">
${parts.join("\n")}
</div>`;
  }

  function buildOutlinePlainMarkdown({ title = "", outline = null } = {}) {
    const clean = sanitizeOutlineForStorage(outline);
    if (!clean) return "";
    const out = [];
    if (title) out.push(`# AI 大纲：${title}`, "");
    if (clean.oneLiner) out.push(`> **核心贡献**：${formatCitationsPlain(clean.oneLiner)}`, "");
    for (const sec of clean.sections) {
      const hashes = "#".repeat(Math.min(4, Math.max(2, (sec.level || 1) + 1)));
      const pStr = sec.page > 0 ? ` [第${sec.page}页]` : "";
      out.push(`${hashes} ${sec.title}${pStr}`);
      const paras = Array.isArray(sec.paragraphs) && sec.paragraphs.length ? sec.paragraphs : [];
      if (paras.length) {
        for (const para of paras) {
          out.push(`- ${formatCitationsPlain(para.text)}`);
        }
      } else if (sec.summary) {
        out.push(`- ${formatCitationsPlain(sec.summary)}`);
      }
      out.push("");
    }
    return out.join("\n").trim();
  }


  const MULTI_PAPER_MAX_ITEMS = 15;
  const MULTI_PAPER_MAX_SESSIONS = 20;
  const MULTI_PAPER_CONTEXT_BUDGET = 30800; // Strictly under backend 32,000 max_length

  const MULTI_PAPER_PRESETS = [
    {
      id: "compare_table",
      label: "生成对比综述表",
      prompt: "请基于纳入的全部文献，生成一份结构化的 Markdown 横向对比表，列包含：`文献`、`研究问题`、`核心方法/模型`、`数据集与关键指标`、`主要结论`、`局限性`。表格下方再分 3 点总结这些文献的共同脉络与核心差异。所有结论请直接用 [文献1] 或 [文献1 P4] 格式标注（不要用反引号包裹），数学符号使用 `$...$`。",
    },
    {
      id: "related_work",
      label: "撰写 Related Work",
      prompt: "请以顶刊论文「相关工作（Related Work）」的学术风格，按技术路线或研究主题对这批文献进行分组综述，梳理演进脉络、逐一对比代表工作优缺点，并在末尾用单独一小节提炼当前尚未解决的研究空白（Research Gap）。行文中直接用 [文献1]、[文献2] 格式准确引用每篇文献（不要用反引号包裹）。",
    },
    {
      id: "methods_math",
      label: "方法与公式对比",
      prompt: "请深度横向拆解各篇文献的核心方法架构、关键假设、数学建模/目标函数（使用 `$...$` 行内公式）、计算复杂度与适用场景，最后给出一张简明的方法选型对比表。每条依据请直接用 [文献1] 或 [文献1 P4] 格式标注（不要用反引号包裹）。",
    },
    {
      id: "gaps_conflicts",
      label: "共识、分歧与空白",
      prompt: "请对比这批文献的实验设置与结论：1）哪些发现达成了跨文献共识；2）哪些方法假设或实验结果存在冲突/张力及可能原因；3）基于这些局限，提炼 2-3 个具体可落地的新研究切入点。所有论据请直接附 [文献1]、[文献2] 溯源（不要用反引号包裹）。",
    },
  ];

  function sanitizeMultiPaperRef(p, idx = 0) {
    if (!p || typeof p !== "object") return null;
    const canonicalKey = String(p.canonicalKey || p.key || "").trim().slice(0, 80);
    const title = String(p.title || "").replace(/\s+/g, " ").trim().slice(0, 220);
    if (!canonicalKey && !title) return null;
    return {
      canonicalKey: canonicalKey || `paper-${idx + 1}`,
      itemKey: String(p.itemKey || "").trim().slice(0, 40),
      libraryID: Number(p.libraryID) || 1,
      itemID: Number(p.itemID) || 0,
      title: title || `文献 ${idx + 1}`,
      shortLabel: String(p.shortLabel || title || `文献 ${idx + 1}`).trim().slice(0, 48),
      authors: String(p.authors || "").trim().slice(0, 120),
      year: String(p.year || "").trim().slice(0, 16),
      venue: String(p.venue || "").trim().slice(0, 100),
      modeLabel: String(p.modeLabel || "题录").trim().slice(0, 24),
    };
  }

  function sanitizeMultiSessionsMap(rawMap) {
    const out = {};
    if (!rawMap || typeof rawMap !== "object") return out;
    const entries = Object.entries(rawMap).slice(0, MULTI_PAPER_MAX_SESSIONS * 2);
    for (const [id, rec] of entries) {
      if (!id || !rec || typeof rec !== "object") continue;
      const papers = Array.isArray(rec.papers)
        ? rec.papers.map((p, i) => sanitizeMultiPaperRef(p, i)).filter(Boolean).slice(0, MULTI_PAPER_MAX_ITEMS)
        : [];
      const turns = Array.isArray(rec.turns)
        ? rec.turns.map(sanitizeTurnForStorage).filter(Boolean).slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER)
        : [];
      if (!papers.length || !turns.length) continue;
      out[String(id).slice(0, 64)] = {
        id: String(id).slice(0, 64),
        title: String(rec.title || `多文献综述（${papers.length} 篇）`).slice(0, 160),
        updatedAt: Number(rec.updatedAt) || Date.now(),
        papers,
        turns,
      };
    }
    const sorted = Object.entries(out).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, MULTI_PAPER_MAX_SESSIONS);
    const trimmed = {};
    for (const [k, v] of sorted) trimmed[k] = v;
    return trimmed;
  }

  function upsertPersistedMultiSession(store, sessionId, { title = "", papers = [], turns = [], now = Date.now() } = {}) {
    const base = parsePersistedHistoryStore(store);
    const id = String(sessionId || "").trim().slice(0, 64);
    if (!id) return base;
    const cleanPapers = (Array.isArray(papers) ? papers : [])
      .map((p, i) => sanitizeMultiPaperRef(p, i))
      .filter(Boolean)
      .slice(0, MULTI_PAPER_MAX_ITEMS);
    const cleanTurns = (Array.isArray(turns) ? turns : [])
      .map(sanitizeTurnForStorage)
      .filter(Boolean)
      .slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER);
    base.multiSessions = base.multiSessions && typeof base.multiSessions === "object" ? base.multiSessions : {};
    if (!cleanPapers.length || !cleanTurns.length) {
      delete base.multiSessions[id];
      if (!Object.keys(base.multiSessions).length) delete base.multiSessions;
      return base;
    }
    base.multiSessions[id] = {
      id,
      title: String(title || `多文献综述（${cleanPapers.length} 篇）`).slice(0, 160),
      updatedAt: Number(now) || Date.now(),
      papers: cleanPapers,
      turns: cleanTurns,
    };
    base.multiSessions = sanitizeMultiSessionsMap(base.multiSessions);
    return base;
  }

  function deletePersistedMultiSession(store, sessionId) {
    const base = parsePersistedHistoryStore(store);
    const id = String(sessionId || "").trim();
    if (id && base.multiSessions && base.multiSessions[id]) {
      delete base.multiSessions[id];
      if (!Object.keys(base.multiSessions).length) delete base.multiSessions;
    }
    return base;
  }

  function _formatOutlineForMultiBudget(outline, maxChars) {
    if (!outline || !Array.isArray(outline.sections) || !outline.sections.length || maxChars < 120) return "";
    const lines = ["【AI 结构化大纲】"];
    if (outline.oneLiner) lines.push(`核心贡献：${outline.oneLiner}`);
    for (const sec of outline.sections) {
      const pTag = sec.page > 0 ? ` [第${sec.page}页]` : "";
      lines.push(`- ${sec.title}${pTag}`);
      const paras = Array.isArray(sec.paragraphs) && sec.paragraphs.length ? sec.paragraphs : [];
      if (paras.length) {
        for (const pa of paras.slice(0, 3)) {
          lines.push(`  · ${pa.text}`);
        }
      } else if (sec.summary) {
        lines.push(`  · ${sec.summary}`);
      }
      if (lines.join("\n").length >= maxChars) break;
    }
    const joined = lines.join("\n");
    return joined.length > maxChars ? `${joined.slice(0, maxChars - 1)}…` : joined;
  }

  function buildMultiPaperContext(rawPapers, { maxChars = MULTI_PAPER_CONTEXT_BUDGET } = {}) {
    const seen = new Set();
    const papers = [];
    for (const p of Array.isArray(rawPapers) ? rawPapers : []) {
      const ref = sanitizeMultiPaperRef(p, papers.length);
      if (!ref || seen.has(ref.canonicalKey)) continue;
      seen.add(ref.canonicalKey);
      papers.push({
        ...ref,
        abstractText: String(p.abstractText || "").trim(),
        outline: sanitizeOutlineForStorage(p.outline),
        fulltext: String(p.fulltext || "").trim(),
      });
      if (papers.length >= MULTI_PAPER_MAX_ITEMS) break;
    }
    if (!papers.length) {
      return { title: "多文献综述", metadata: "", contextText: "", papers: [], totalChars: 0 };
    }

    const safeBudget = Math.max(4000, Math.min(31500, Number(maxChars) || MULTI_PAPER_CONTEXT_BUDGET));
    const headerNote = [
      `【多文献综合分析模式：共纳入 ${papers.length} 篇学术文献】`,
      "作答要求：请以横向对比与学术综合视角回答用户问题，明确区分各篇文献的观点与实验数据；每条论据请直接用 [文献1] 或 [文献2 P5] 格式精确溯源（不要用反引号包裹），严禁混淆文献编号或编造数据。",
      "",
    ].join("\n");

    const metaLines = [
      `多文献对比索引（共 ${papers.length} 篇，引用请用 [文献1]~[文献${papers.length}]）：`,
    ];
    for (let i = 0; i < papers.length; i += 1) {
      const p = papers[i];
      const yr = p.year ? ` (${p.year})` : "";
      metaLines.push(`[文献${i + 1}] ${p.shortLabel}${yr} — ${p.title.slice(0, 72)}`);
    }
    let metadata = metaLines.join("\n");
    if (metadata.length > 1950) metadata = `${metadata.slice(0, 1945)}…`;

    const titlePreview = papers.slice(0, 2).map((p) => p.shortLabel).join(" / ");
    const title = `多文献对比综述（${papers.length} 篇）：${titlePreview}${papers.length > 2 ? " 等" : ""}`.slice(0, 290);

    const remainingTotal = Math.max(1500, safeBudget - headerNote.length - papers.length * 48);
    const perPaperBudget = Math.floor(remainingTotal / papers.length);

    const blocks = [headerNote];
    for (let i = 0; i < papers.length; i += 1) {
      const p = papers[i];
      const headParts = [`========== [文献${i + 1}] ${p.title} ==========`];
      const infoBits = [];
      if (p.authors) infoBits.push(`作者：${p.authors}`);
      if (p.year) infoBits.push(`年份：${p.year}`);
      if (p.venue) infoBits.push(`期刊/会议：${p.venue}`);
      if (infoBits.length) headParts.push(infoBits.join(" ｜ "));
      if (p.abstractText) {
        const absMax = Math.min(900, Math.floor(perPaperBudget * 0.35));
        const abs = p.abstractText.length > absMax ? `${p.abstractText.slice(0, absMax - 1)}…` : p.abstractText;
        headParts.push(`摘要：${abs}`);
      }
      const headStr = headParts.join("\n");
      let leftForBody = Math.max(0, perPaperBudget - headStr.length - 12);
      const bodyParts = [headStr];

      if (p.outline && leftForBody >= 180) {
        const olBudget = p.fulltext ? Math.floor(leftForBody * 0.55) : leftForBody;
        const olText = _formatOutlineForMultiBudget(p.outline, olBudget);
        if (olText) {
          bodyParts.push(olText);
          leftForBody = Math.max(0, leftForBody - olText.length - 4);
        }
      }
      if (p.fulltext && leftForBody >= 200) {
        const trimmed = trimContextText(p.fulltext, leftForBody);
        if (trimmed) {
          bodyParts.push(`【正文节选】\n${trimmed}`);
        }
      }
      let paperBlk = bodyParts.join("\n");
      if (paperBlk.length > perPaperBudget) {
        paperBlk = `${paperBlk.slice(0, Math.max(80, perPaperBudget - 1))}…`;
      }
      blocks.push(paperBlk);
    }

    let contextText = blocks.join("\n\n");
    if (contextText.length > safeBudget) {
      contextText = contextText.slice(0, safeBudget);
    }

    return {
      title,
      metadata,
      contextText,
      papers: papers.map((p, i) => ({ ...sanitizeMultiPaperRef(p, i), index: i + 1 })),
      totalChars: contextText.length,
    };
  }

  function buildMultiPaperReviewNoteHtml({ title = "多文献对比综述", papers = [], turns = [], createdAt = Date.now() } = {}) {
    const cleanPapers = (Array.isArray(papers) ? papers : []).map((p, i) => sanitizeMultiPaperRef(p, i)).filter(Boolean);
    const cleanTurns = (Array.isArray(turns) ? turns : []).filter((t) => t && String(t.content || "").trim());
    if (!cleanTurns.length) return "";
    const parts = [
      `<h2>${escapeHtml(title || "明识 AI 多文献对比综述")}</h2>`,
      `<p><em>生成时间：${escapeHtml(formatTimestamp(createdAt))} ｜ 共纳入 ${cleanPapers.length} 篇文献 ｜ 来源：明识 AI 多文献综述</em></p>`,
    ];
    if (cleanPapers.length) {
      const refItems = cleanPapers.map((p, i) => {
        const yr = p.year ? ` (${escapeHtml(p.year)})` : "";
        const link = p.itemKey
          ? `<a href="zotero://select/library/items/${encodeURIComponent(p.itemKey)}">${escapeHtml(p.title)}</a>`
          : escapeHtml(p.title);
        return `<li><strong>[文献${i + 1}]</strong> ${link}${yr}</li>`;
      });
      parts.push(`<h3>纳入文献列表</h3><ol>${refItems.join("")}</ol><hr />`);
    }
    for (const t of cleanTurns) {
      if (t.role === "user") {
        parts.push(`<h3>问：${escapeHtml(t.content)}</h3>`);
      } else {
        parts.push(renderMarkdownToHtml(normalizeBareMathInText(t.content)));
      }
    }
    return `<div class="mingseek-ai-note">\n${parts.join("\n")}\n</div>`;
  }

  function buildMultiPaperPlainMarkdown({ title = "多文献对比综述", papers = [], turns = [] } = {}) {
    const cleanPapers = (Array.isArray(papers) ? papers : []).map((p, i) => sanitizeMultiPaperRef(p, i)).filter(Boolean);
    const cleanTurns = (Array.isArray(turns) ? turns : []).filter((t) => t && String(t.content || "").trim());
    const out = [`# ${title || "明识 AI 多文献对比综述"}`, ""];
    if (cleanPapers.length) {
      out.push("## 纳入文献");
      cleanPapers.forEach((p, i) => {
        out.push(`- [文献${i + 1}] ${p.title}${p.year ? ` (${p.year})` : ""}`);
      });
      out.push("");
    }
    for (const t of cleanTurns) {
      if (t.role === "user") {
        out.push(`## 问：${t.content}`, "");
      } else {
        out.push(formatCitationsPlain(t.content), "");
      }
    }
    return out.join("\n").trim();
  }


  function filterLibraryItemsForPicker(candidates, { query = "", selectedKeys = null, selectedOnly = false, limit = 80 } = {}) {
    const list = Array.isArray(candidates) ? candidates : [];
    const selSet = selectedKeys instanceof Set ? selectedKeys : new Set(Array.isArray(selectedKeys) ? selectedKeys : []);
    const terms = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const maxN = Math.max(1, Number(limit) || 80);

    const scored = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const isSel = selSet.has(item.canonicalKey);
      if (selectedOnly && !isSel) continue;
      const titleL = String(item.title || "").toLowerCase();
      const authorsL = String(item.authors || item.shortLabel || "").toLowerCase();
      const yearL = String(item.year || "").toLowerCase();
      const venueL = String(item.venue || "").toLowerCase();
      const tagsL = Array.isArray(item.tags) ? item.tags.join(" ").toLowerCase() : "";
      const hay = `${titleL} ${authorsL} ${yearL} ${venueL} ${tagsL}`;

      if (terms.length && !terms.every((t) => hay.includes(t))) continue;

      let score = 0;
      if (isSel) score += 20;
      if (item.hasOutline) score += 6;
      if (item.hasPdf) score += 3;
      if (terms.length) {
        for (const t of terms) {
          if (titleL.includes(t)) score += 10;
          else if (authorsL.includes(t)) score += 6;
          else if (yearL.includes(t) || venueL.includes(t)) score += 4;
          else score += 2;
        }
      }
      const yearNum = parseInt(String(item.year || "").slice(0, 4), 10) || 0;
      scored.push({ item, score, yearNum });
    }

    scored.sort((a, b) => (b.score - a.score) || (b.yearNum - a.yearNum) || String(a.item.title || "").localeCompare(String(b.item.title || "")));
    return scored.slice(0, maxN).map((x) => x.item);
  }


  /* ---------------- v0.6.0 Unified Floating Workspace, Context Capsules & Library Radar ---------------- */

  const GENERAL_CHAT_PRESETS = [
    {
      id: "polish_en",
      label: "学术英文润色",
      desc: "按顶刊标准改写表达并逐条说明改动原因",
      prompt: "请将我提供的段落润色为地道、简洁、严谨的英文顶刊学术表达（保持原意与专业术语），先给出润色后的完整版本，再简要说明 2-3 处关键改动。",
    },
    {
      id: "translate_academic",
      label: "精准中英互译",
      desc: "保留专业术语与公式符号的高精度学术互译",
      prompt: "请对我提供的学术文本进行精准、流畅的专业互译（中文译英文或英文译中文），严格保留专业术语、缩写与数学符号（$...$）。",
    },
    {
      id: "explain_math",
      label: "拆解概念与公式",
      desc: "通俗讲透核心直觉、符号含义与应用场景",
      prompt: "请用清晰直白、循序渐进的方式拆解我提问的概念、算法或数学公式，说明核心直觉、关键符号含义、常见误区及典型应用场景。",
    },
    {
      id: "rebuttal_letter",
      label: "润色审稿回复",
      desc: "礼貌专业地回应审稿人意见（Response to Reviewers）",
      prompt: "请帮我将以下审稿意见与回复要点整理为礼貌、专业、有理有据的英文审稿回复信（Response to Reviewers）段落，逻辑清晰、不卑不亢。",
    },
  ];

  const RADAR_PRESETS = [
    {
      id: "radar_screen",
      label: "按主题聚类梳理",
      desc: "纵览整个分类/文库，按研究方法分组梳理最新趋势",
      prompt: "请基于本分类/文库全部文献的题录与摘要，按核心研究主题与技术方法进行聚类分组，列出每组的代表文献（请直接用 [文献1]、[文献2] 格式标注（不要用反引号包裹）），并总结近 3 年的新趋势。",
    },
    {
      id: "radar_recommend",
      label: "推荐必读 Top 5",
      desc: "综合奠基性与前沿性，挑选最值得优先精读的论文",
      prompt: "请从这批文献中筛选出最值得优先精读的 5 篇核心论文（兼顾奠基经典与近期前沿突破），逐篇说明核心贡献与推荐理由，每篇请直接用 [文献1]、[文献2] 格式标注（不要用反引号包裹）。",
    },
    {
      id: "radar_timeline",
      label: "梳理演进时间线",
      desc: "按年份串联技术路线如何从经典走向最新突破",
      prompt: "请按时间演进脉络梳理这批文献的发展路线（早期基础 -> 改进变体 -> 近年前沿），清晰说明每个阶段解决了什么痛点，并直接用 [文献1]、[文献2] 格式标注（不要用反引号包裹）。",
    },
    {
      id: "radar_gap",
      label: "发现选题切入点",
      desc: "识别高价值研究空白与尚未充分探索的交叉方向",
      prompt: "请纵览这批文献的研究覆盖面，提炼出 3 个尚未被充分探索、具备发文价值的潜在选题切入点，并注明每个方向对应的相关背景文献（直接写 [文献1]、[文献2]，不要加反引号）。",
    },
  ];

  function upsertPersistedGeneralHistory(store, turns = [], now = Date.now()) {
    const base = parsePersistedHistoryStore(store);
    const cleanTurns = (Array.isArray(turns) ? turns : [])
      .map(sanitizeTurnForStorage)
      .filter(Boolean)
      .slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER);
    if (cleanTurns.length) {
      base.generalTurns = cleanTurns;
    } else {
      delete base.generalTurns;
    }
    return base;
  }

  function _upsertModeChatSession(store, mapField, sessionId, payload = {}) {
    const base = parsePersistedHistoryStore(store);
    const id = String(sessionId || "").trim().slice(0, 64);
    if (!id) return base;
    const cleanTurns = (Array.isArray(payload.turns) ? payload.turns : [])
      .map(sanitizeTurnForStorage)
      .filter(Boolean)
      .slice(-COPILOT_HISTORY_MAX_TURNS_PER_PAPER);
    const nextMap = base[mapField] && typeof base[mapField] === "object" ? { ...base[mapField] } : {};
    if (!cleanTurns.length) {
      delete nextMap[id];
    } else {
      const rec = {
        id,
        title: String(payload.title || deriveSessionTitleFromTurns(cleanTurns, payload.fallbackTitle || "历史对话")).replace(/\s+/g, " ").trim().slice(0, 120),
        updatedAt: Number(payload.now) || Date.now(),
        turns: cleanTurns,
      };
      if (payload.canonicalKey) rec.canonicalKey = String(payload.canonicalKey).trim().slice(0, 80);
      if (payload.paperTitle) rec.paperTitle = String(payload.paperTitle).replace(/\s+/g, " ").trim().slice(0, 120);
      if (payload.scope) rec.scope = payload.scope === "collection" ? "collection" : "library";
      if (payload.collectionID) rec.collectionID = Number(payload.collectionID) || 0;
      if (payload.scopeTitle) rec.scopeTitle = String(payload.scopeTitle).replace(/\s+/g, " ").trim().slice(0, 80);
      nextMap[id] = rec;
    }
    const cleaned = sanitizeChatSessionsMap(nextMap);
    if (Object.keys(cleaned).length) base[mapField] = cleaned;
    else delete base[mapField];
    return base;
  }

  function _deleteModeChatSession(store, mapField, sessionId) {
    const base = parsePersistedHistoryStore(store);
    const id = String(sessionId || "").trim();
    if (id && base[mapField] && base[mapField][id]) {
      delete base[mapField][id];
      if (!Object.keys(base[mapField]).length) delete base[mapField];
    }
    return base;
  }

  function upsertPersistedSingleSession(store, sessionId, { canonicalKey = "", paperTitle = "", title = "", turns = [], now = Date.now() } = {}) {
    return _upsertModeChatSession(store, "singleSessions", sessionId, {
      canonicalKey,
      paperTitle,
      title,
      fallbackTitle: paperTitle || "单篇研读",
      turns,
      now,
    });
  }

  function deletePersistedSingleSession(store, sessionId) {
    return _deleteModeChatSession(store, "singleSessions", sessionId);
  }

  function upsertPersistedRadarSession(store, sessionId, { scope = "library", collectionID = 0, scopeTitle = "", title = "", turns = [], now = Date.now() } = {}) {
    return _upsertModeChatSession(store, "radarSessions", sessionId, {
      scope,
      collectionID,
      scopeTitle,
      title,
      fallbackTitle: scopeTitle ? `${scopeTitle} 问答` : "知识库问答",
      turns,
      now,
    });
  }

  function deletePersistedRadarSession(store, sessionId) {
    return _deleteModeChatSession(store, "radarSessions", sessionId);
  }

  function upsertPersistedGeneralSession(store, sessionId, { title = "", turns = [], now = Date.now() } = {}) {
    return _upsertModeChatSession(store, "generalSessions", sessionId, {
      title,
      fallbackTitle: "通用对话",
      turns,
      now,
    });
  }

  function deletePersistedGeneralSession(store, sessionId) {
    return _deleteModeChatSession(store, "generalSessions", sessionId);
  }

  function stripNoteHtmlToText(html, maxChars = 1600) {
    let raw = String(html || "");
    if (!raw) return "";
    raw = raw
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/[ \t]+/g, " ")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    const limit = Math.max(120, Number(maxChars) || 1600);
    return raw.length > limit ? `${raw.slice(0, limit - 1).trimEnd()}…` : raw;
  }

  function formatAnnotationsAndNotesExtras({
    annotations = [],
    notes = [],
    clipboardText = "",
    maxChars = 6000,
  } = {}) {
    const budget = Math.max(400, Math.min(12000, Number(maxChars) || 6000));
    const sections = [];

    const cleanClip = String(clipboardText || "").trim();
    if (cleanClip) {
      const clipCap = Math.min(2800, Math.floor(budget * 0.5));
      const clipBody = cleanClip.length > clipCap ? `${cleanClip.slice(0, clipCap - 1).trimEnd()}…` : cleanClip;
      sections.push(`【用户附带的剪贴板文本】\n${clipBody}`);
    }

    const cleanAnns = (Array.isArray(annotations) ? annotations : [])
      .filter((a) => a && (String(a.text || "").trim() || String(a.comment || "").trim()));
    if (cleanAnns.length) {
      const annLines = [`【用户在论文中标记的高亮与批注（共 ${cleanAnns.length} 条）】`];
      let used = annLines[0].length;
      const annCap = Math.floor(budget * 0.55);
      for (const a of cleanAnns) {
        const paperTag = a.paperLabel ? `[${a.paperLabel}] ` : "";
        const pageTag = a.page > 0 ? `[第${a.page}页] ` : "";
        const txt = String(a.text || "").replace(/\s+/g, " ").trim().slice(0, 320);
        const cmt = String(a.comment || "").replace(/\s+/g, " ").trim().slice(0, 260);
        let line = `- ${paperTag}${pageTag}`;
        if (txt) line += `「${txt}」`;
        if (cmt) line += `${txt ? " → " : ""}批注：${cmt}`;
        if (used + line.length + 2 > annCap) break;
        annLines.push(line);
        used += line.length + 1;
      }
      if (annLines.length > 1) sections.push(annLines.join("\n"));
    }

    const cleanNotes = (Array.isArray(notes) ? notes : [])
      .map((n) => {
        if (!n) return null;
        const text = typeof n === "string"
          ? stripNoteHtmlToText(n, 900)
          : stripNoteHtmlToText(n.text || n.html || "", 900);
        if (!text) return null;
        return { paperLabel: typeof n === "object" ? String(n.paperLabel || "").trim() : "", text };
      })
      .filter(Boolean);
    if (cleanNotes.length) {
      const noteLines = [`【用户撰写的 Zotero 子笔记（共 ${cleanNotes.length} 篇）】`];
      let used = noteLines[0].length;
      const noteCap = Math.floor(budget * 0.45);
      for (let i = 0; i < cleanNotes.length; i += 1) {
        const n = cleanNotes[i];
        const prefix = n.paperLabel ? `[${n.paperLabel} 笔记${i + 1}] ` : `[笔记${i + 1}] `;
        const remain = noteCap - used - prefix.length - 4;
        if (remain < 60) break;
        const snippet = n.text.length > remain ? `${n.text.slice(0, remain - 1).trimEnd()}…` : n.text;
        noteLines.push(`${prefix}${snippet}`);
        used += prefix.length + snippet.length + 2;
      }
      if (noteLines.length > 1) sections.push(noteLines.join("\n"));
    }

    let joined = sections.join("\n\n");
    if (joined.length > budget) {
      joined = `${joined.slice(0, budget - 1).trimEnd()}…`;
    }
    return joined;
  }

  function buildLibraryRadarContext(rawItems, {
    collectionName = "",
    maxItems = 120,
    maxChars = MULTI_PAPER_CONTEXT_BUDGET,
  } = {}) {
    const capItems = Math.max(1, Math.min(160, Number(maxItems) || 120));
    const safeBudget = Math.max(4000, Math.min(31500, Number(maxChars) || MULTI_PAPER_CONTEXT_BUDGET));
    const seen = new Set();
    const papers = [];
    for (const raw of Array.isArray(rawItems) ? rawItems : []) {
      const ref = sanitizeMultiPaperRef(raw, papers.length);
      if (!ref || seen.has(ref.canonicalKey)) continue;
      seen.add(ref.canonicalKey);
      papers.push({
        ...ref,
        abstractText: String(raw.abstractText || "").replace(/\s+/g, " ").trim(),
        tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t || "").trim()).filter(Boolean).slice(0, 6) : [],
      });
      if (papers.length >= capItems) break;
    }
    const scopeTitle = String(collectionName || "").trim() || "我的文库";
    if (!papers.length) {
      return {
        title: `知识库：${scopeTitle}`.slice(0, 290),
        metadata: "",
        contextText: "",
        papers: [],
        totalChars: 0,
      };
    }

    const headerNote = [
      `【Zotero 个人文献知识库：${scopeTitle}（共纳入 ${papers.length} 篇文献题录与摘要）】`,
      "作答要求：请以全局文献调研视角回答用户的筛选、聚类、演进或推荐问题；提及任意具体论文时，请直接用 [文献1]、[文献12] 格式精确标注（不要用反引号包裹），严禁编造不在列表中的文献编号。",
      "",
    ].join("\n");

    const perBudget = Math.max(120, Math.floor((safeBudget - headerNote.length - 80) / papers.length));
    const blocks = [headerNote];
    for (let i = 0; i < papers.length; i += 1) {
      const p = papers[i];
      const bits = [];
      if (p.authors) bits.push(p.authors.slice(0, 60));
      if (p.year) bits.push(p.year);
      if (p.venue) bits.push(p.venue.slice(0, 56));
      if (p.tags.length) bits.push(`标签:${p.tags.join("/")}`);
      const head = `[文献${i + 1}] ${p.title}${bits.length ? ` (${bits.join(" | ")})` : ""}`;
      let entry = head;
      const absBudget = perBudget - head.length - 8;
      if (p.abstractText && absBudget >= 45) {
        const abs = p.abstractText.length > absBudget ? `${p.abstractText.slice(0, absBudget - 1)}…` : p.abstractText;
        entry += `\n摘要：${abs}`;
      }
      if (entry.length > perBudget) {
        entry = `${entry.slice(0, Math.max(60, perBudget - 1))}…`;
      }
      blocks.push(entry);
    }

    let contextText = blocks.join("\n\n");
    if (contextText.length > safeBudget) {
      contextText = contextText.slice(0, safeBudget);
    }

    const metaLines = [`知识库范围：${scopeTitle}（共 ${papers.length} 篇，引用请用 [文献1]~[文献${papers.length}]）`];
    for (let i = 0; i < Math.min(papers.length, 30); i += 1) {
      const p = papers[i];
      metaLines.push(`[文献${i + 1}] ${p.shortLabel}${p.year ? ` (${p.year})` : ""}`);
    }
    if (papers.length > 30) metaLines.push(`…及另外 ${papers.length - 30} 篇文献（详见正文索引）`);
    let metadata = metaLines.join("\n");
    if (metadata.length > 1950) metadata = `${metadata.slice(0, 1945)}…`;

    return {
      title: `知识库（${papers.length} 篇）：${scopeTitle}`.slice(0, 290),
      metadata,
      contextText,
      papers: papers.map((p, i) => ({ ...sanitizeMultiPaperRef(p, i), index: i + 1 })),
      totalChars: contextText.length,
    };
  }

  function extractCitedPaperIndices(markdown, maxIndex = 999) {
    const src = normalizePaperCiteVariants(String(markdown || ""));
    const limit = Math.max(1, Number(maxIndex) || 999);
    const seen = new Set();
    const out = [];
    const re = /\[\s*(?:文献|Paper|Doc)\s*(\d+)(?:\s*(?:P|p\.?|第)\s*\d+\s*页?)?\s*\]/gi;
    for (const m of src.matchAll(re)) {
      const idx = parseInt(m[1], 10);
      if (Number.isFinite(idx) && idx >= 1 && idx <= limit && !seen.has(idx)) {
        seen.add(idx);
        out.push(idx);
      }
    }
    return out;
  }

  function parseStudioRect(rawJson, { viewportW = 1280, viewportH = 800 } = {}) {
    const vw = Math.max(520, Number(viewportW) || 1280);
    const vh = Math.max(420, Number(viewportH) || 800);
    const minTop = 74; // Always strictly below Zotero OS titlebar/menu strip to prevent accidental window unmaximize!
    const maxW = Math.max(460, vw - 24);
    const maxH = Math.max(360, vh - minTop - 16);
    const defW = Math.min(maxW, Math.min(820, Math.max(520, Math.round(vw * 0.64))));
    const defH = Math.min(maxH, Math.min(600, Math.max(420, Math.round(vh * 0.72))));
    const defRect = {
      width: defW,
      height: defH,
      left: Math.max(12, Math.round((vw - defW) / 2)),
      top: Math.max(minTop, Math.round((vh - defH) / 2)),
    };
    if (!rawJson) return defRect;
    try {
      const obj = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      if (!obj || typeof obj !== "object") return defRect;
      const width = Math.max(460, Math.min(maxW, Math.round(Number(obj.width) || defW)));
      const height = Math.max(360, Math.min(maxH, Math.round(Number(obj.height) || defH)));
      const rawLeft = Number.isFinite(Number(obj.left)) ? Math.round(Number(obj.left)) : defRect.left;
      const rawTop = Number.isFinite(Number(obj.top)) ? Math.round(Number(obj.top)) : defRect.top;
      const left = Math.max(12, Math.min(Math.max(12, vw - width - 12), rawLeft));
      const top = Math.max(minTop, Math.min(Math.max(minTop, vh - height - 12), rawTop));
      return { left, top, width, height };
    } catch {
      return defRect;
    }
  }


  /* ---------------- v0.8.0 AI Auto-Annotate, Note Writing Assistant & Batch Queue ---------------- */

  const AI_ANNOTATE_COMMENT_PREFIX = "【明识 AI ·";
  const AUTO_ANNOTATE_MAX_HIGHLIGHTS = 12;
  const BATCH_MAX_ITEMS = 30;

  const AUTO_ANNOTATE_CATEGORIES = [
    { id: "problem", label: "研究问题", color: "#ff6666", desc: "核心痛点、研究缺口与动机" },
    { id: "method", label: "核心方法", color: "#2ea8e5", desc: "关键算法、模型架构与创新设计" },
    { id: "result", label: "关键结论", color: "#5fb236", desc: "核心实验结果、提升幅度与主要发现" },
    { id: "limitation", label: "局限反思", color: "#ffd400", desc: "假设限制、边界条件与未来方向" },
    { id: "concept", label: "定义公式", color: "#a28ae5", desc: "核心概念、关键公式与定理" },
  ];

  const AUTO_ANNOTATE_CATEGORY_MAP = Object.fromEntries(
    AUTO_ANNOTATE_CATEGORIES.map((c) => [c.id, c])
  );

  function normalizeAutoAnnotateCategory(raw) {
    const k = String(raw || "").trim().toLowerCase();
    if (AUTO_ANNOTATE_CATEGORY_MAP[k]) return AUTO_ANNOTATE_CATEGORY_MAP[k];
    if (/problem|motiv|gap|question|问题|动机|背景/.test(k)) return AUTO_ANNOTATE_CATEGORY_MAP.problem;
    if (/method|approach|model|alg|innov|design|方法|创新|模型|算法/.test(k)) return AUTO_ANNOTATE_CATEGORY_MAP.method;
    if (/result|conclu|finding|exp|eval|结论|结果|实验|发现/.test(k)) return AUTO_ANNOTATE_CATEGORY_MAP.result;
    if (/limit|weak|future|caveat|局限|不足|缺点|未来/.test(k)) return AUTO_ANNOTATE_CATEGORY_MAP.limitation;
    if (/concept|def|formula|theorem|定义|公式|概念|定理/.test(k)) return AUTO_ANNOTATE_CATEGORY_MAP.concept;
    return AUTO_ANNOTATE_CATEGORY_MAP.method;
  }

  function buildAutoAnnotatePrompt({
    title = "",
    totalPages = 0,
    categories = null,
    maxHighlights = 8,
    targetPdfLang = "auto",
  } = {}) {
    const activeCats = Array.isArray(categories) && categories.length
      ? categories.map((id) => normalizeAutoAnnotateCategory(id))
      : AUTO_ANNOTATE_CATEGORIES;
    const catIds = [...new Set(activeCats.map((c) => c.id))];
    const catDesc = activeCats
      .map((c) => `- "${c.id}"（${c.label}）：${c.desc}`)
      .join("\n");
    const cap = Math.max(3, Math.min(AUTO_ANNOTATE_MAX_HIGHLIGHTS, Number(maxHighlights) || 8));
    const pageHint = totalPages > 0 ? `全文共 ${totalPages} 页。` : "";
    let langRule = "quote 必须逐字照抄目标 PDF 对应页上真实存在的连续自然语言原句片段（18~160字符），严禁改写、省略中间词或翻译 quote。";
    if (targetPdfLang === "zh") {
      langRule = "目标 PDF 为中文版本：quote 必须逐字照抄中文 PDF 对应页上的连续中文自然语言原句片段（12~120字），严禁改写、补充括注缩写或写成英文！";
    } else if (targetPdfLang === "en") {
      langRule = "目标 PDF 为英文原版：quote 必须逐字照抄英文 PDF 对应页上的连续英文自然语言原句片段（25~170字符），严禁翻译或改写 quote！";
    } else if (targetPdfLang === "bilingual") {
      langRule = "目标 PDF 为中英对照版（含英文与中文正文）：quote 优先逐字照抄对应页上真实存在的中文自然语言原句（若该页该段仅英文则逐字照抄英文原句），严禁改写、自行重译或增删括号缩写！";
    }

    return [
      `请通读论文${title ? `《${String(title).slice(0, 180)}》` : ""}，完成「文献综合评价」并精选 ${cap} 处最值得高亮标注的关键原文句子。${pageHint}`,
      "",
      "可用标注类别（category 只能取以下枚举值之一）：",
      catDesc,
      "",
      "严格输出规范：",
      "1. 仅输出合法 JSON（不要 Markdown 解释文字，不要注释），结构如下：",
      '{"evaluation":{"score":8.5,"one_liner":"一句话总评核心贡献与价值","strengths":["优点1","优点2"],"weaknesses":["不足或局限1"],"reading_advice":"建议重点精读的章节与页码"},"highlights":[{"category":"problem","page":1,"quote":"逐字原文片段","comment":"简洁准确的中文解读（30~120字），点明为何关键及在全文中的作用"}]}',
      `2. ${langRule}`,
      "3. quote 必须是正文中可用鼠标直接划选的自然语言文字句子，严禁把数学公式转写为 LaTeX 源码（如 X^{\\prime}_{i}=...）放进 quote；如需标注核心公式或定义，请引用紧邻该公式的正文说明原句，把公式解释写在 comment 中。",
      `4. category 仅限：${catIds.join(" / ")}；highlights 数量控制在 ${Math.max(4, cap - 2)}~${cap} 条，均匀覆盖全文关键页。`,
      "5. page 必须是 1 开始的正整数页码；comment 必须使用通俗、精准的简体中文，公式可用简洁文本或标准 LaTeX。",
    ].join("\n");
  }

  function parseAutoAnnotateResponse(rawText, { totalPages = 0 } = {}) {
    const cleaned = String(rawText || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .trim();
    if (!cleaned) return null;

    const tryParseJson = (str) => {
      if (!str) return null;
      const attempts = [
        str,
        str.replace(/,\s*([}\]])/g, "$1"),
        repairJsonLatexEscapes(str),
        repairJsonLatexEscapes(str.replace(/,\s*([}\]])/g, "$1")),
      ];
      for (const candidate of attempts) {
        try {
          const obj = JSON.parse(candidate);
          if (obj && typeof obj === "object") return obj;
        } catch {
          // try next repair pass
        }
      }
      return null;
    };

    let parsed = null;
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) {
      parsed = tryParseJson(fenceMatch[1].trim());
    }
    if (!parsed) {
      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        parsed = tryParseJson(cleaned.slice(firstBrace, lastBrace + 1));
      }
    }
    if (!parsed || typeof parsed !== "object") return null;

    const rawEval = parsed.evaluation && typeof parsed.evaluation === "object" ? parsed.evaluation : {};
    const rawScore = Number(rawEval.score);
    const score = Number.isFinite(rawScore) && rawScore > 0
      ? Math.round(Math.max(1, Math.min(10, rawScore)) * 10) / 10
      : 0;
    const toStrList = (val) => (Array.isArray(val) ? val : [])
      .map((s) => String(s || "").trim())
      .filter(Boolean)
      .slice(0, 6);

    const evaluation = {
      score,
      oneLiner: String(rawEval.one_liner || rawEval.oneLiner || rawEval.summary || "").trim().slice(0, 400),
      strengths: toStrList(rawEval.strengths || rawEval.pros),
      weaknesses: toStrList(rawEval.weaknesses || rawEval.cons || rawEval.limitations),
      readingAdvice: String(rawEval.reading_advice || rawEval.readingAdvice || "").trim().slice(0, 400),
    };

    const rawList = Array.isArray(parsed.highlights)
      ? parsed.highlights
      : (Array.isArray(parsed.annotations) ? parsed.annotations : []);
    const seenQuotes = new Set();
    const highlights = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const h = rawList[i];
      if (!h || typeof h !== "object") continue;
      const quote = String(h.quote || h.text || h.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 320);
      const comment = String(h.comment || h.note || h.explanation || "").trim().slice(0, 800);
      if (!quote && !comment) continue;
      const dedupKey = quote.toLowerCase().slice(0, 80);
      if (dedupKey && seenQuotes.has(dedupKey)) continue;
      if (dedupKey) seenQuotes.add(dedupKey);
      const cat = normalizeAutoAnnotateCategory(h.category || h.type);
      let page = Math.floor(Number(h.page || h.pageNumber || 1));
      if (!Number.isFinite(page) || page < 1) page = 1;
      if (totalPages > 0 && page > totalPages) page = totalPages;
      highlights.push({
        id: `aa-${i + 1}-${Math.random().toString(36).slice(2, 6)}`,
        category: cat.id,
        categoryLabel: cat.label,
        color: cat.color,
        page,
        quote,
        comment,
        annotationKey: "",
        annotationItemID: null,
        attachmentID: null,
        matched: false,
        matchMode: "",
      });
      if (highlights.length >= AUTO_ANNOTATE_MAX_HIGHLIGHTS) break;
    }

    if (!highlights.length && !evaluation.oneLiner && !evaluation.strengths.length) {
      return null;
    }
    return {
      evaluation,
      highlights,
      generatedAt: Date.now(),
    };
  }

  function sanitizeAutoAnnotationsForStorage(raw) {
    if (!raw || typeof raw !== "object") return null;
    const ev = raw.evaluation && typeof raw.evaluation === "object" ? {
      score: Number.isFinite(Number(raw.evaluation.score)) ? Number(raw.evaluation.score) : 0,
      oneLiner: String(raw.evaluation.oneLiner || "").slice(0, 400),
      strengths: (Array.isArray(raw.evaluation.strengths) ? raw.evaluation.strengths : []).map((s) => String(s || "").slice(0, 240)).filter(Boolean).slice(0, 6),
      weaknesses: (Array.isArray(raw.evaluation.weaknesses) ? raw.evaluation.weaknesses : []).map((s) => String(s || "").slice(0, 240)).filter(Boolean).slice(0, 6),
      readingAdvice: String(raw.evaluation.readingAdvice || "").slice(0, 400),
    } : null;
    const highlights = (Array.isArray(raw.highlights) ? raw.highlights : [])
      .filter((h) => h && typeof h === "object" && (h.quote || h.comment))
      .slice(0, AUTO_ANNOTATE_MAX_HIGHLIGHTS)
      .map((h) => {
        const cat = normalizeAutoAnnotateCategory(h.category);
        return {
          id: String(h.id || ""),
          category: cat.id,
          categoryLabel: cat.label,
          color: cat.color,
          page: Math.max(1, Math.floor(Number(h.page) || 1)),
          quote: String(h.quote || "").slice(0, 320),
          comment: String(h.comment || "").slice(0, 800),
          annotationKey: String(h.annotationKey || ""),
          annotationItemID: Number.isFinite(Number(h.annotationItemID)) ? Number(h.annotationItemID) : null,
          attachmentID: Number.isFinite(Number(h.attachmentID)) ? Number(h.attachmentID) : null,
          position: (h.position && typeof h.position === "object" && Number.isInteger(Number(h.position.pageIndex)))
            ? {
                pageIndex: Math.max(0, Math.floor(Number(h.position.pageIndex))),
                rects: Array.isArray(h.position.rects)
                  ? h.position.rects
                      .filter((r) => Array.isArray(r) && r.length >= 4)
                      .slice(0, 8)
                      .map((r) => [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])])
                  : [],
              }
            : null,
          matched: Boolean(h.matched),
          matchMode: String(h.matchMode || ""),
        };
      });
    if (!highlights.length && (!ev || !ev.oneLiner)) return null;
    return {
      evaluation: ev,
      highlights,
      model: String(raw.model || "").slice(0, 80),
      modeLabel: String(raw.modeLabel || "").slice(0, 40),
      generatedAt: Number(raw.generatedAt || 0) || Date.now(),
    };
  }

  function buildAutoAnnotateComment({ categoryLabel = "重点", comment = "" } = {}) {
    const cleanComment = latexToUnicodePlain(String(comment || "").trim()).slice(0, 1400);
    const cleanCat = String(categoryLabel || "重点").trim();
    return `${AI_ANNOTATE_COMMENT_PREFIX} ${cleanCat}】\n${cleanComment}`.trim();
  }

  function _normalizePdfMatchCharStr(str) {
    let s = String(str || "");
    if (typeof s.normalize === "function") {
      try { s = s.normalize("NFKC"); } catch {}
    }
    return s
      .replace(/ﬁ/g, "fi")
      .replace(/ﬂ/g, "fl")
      .replace(/ﬀ/g, "ff")
      .replace(/ﬃ/g, "ffi")
      .replace(/ﬄ/g, "ffl")
      .replace(/[“”„‟]/g, '"')
      .replace(/[‘’‚‛]/g, "'")
      .replace(/[–—−‐‑]/g, "-")
      .toLowerCase();
  }

  function _normalizePdfMatchText(str) {
    return _normalizePdfMatchCharStr(str)
      .replace(/\s+/g, " ")
      .trim();
  }

  function _stripLatexForMatch(str) {
    return _normalizePdfMatchCharStr(str)
      .replace(/\$\$/g, " ")
      .replace(/\$/g, " ")
      .replace(/\\(?:prime|left|right|mathrm|mathbf|mathit|text|textbf|textit|operatorname|cdot|times|le|ge|leq|geq|neq|approx|sum|prod|frac|sqrt|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|sigma|omega)\b/g, " ")
      .replace(/\\[a-z]+/g, " ")
      .replace(/[\^_{}]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function _isCjkChar(ch) {
    const code = ch ? ch.charCodeAt(0) : 0;
    return (code >= 0x4e00 && code <= 0x9fff)
      || (code >= 0x3400 && code <= 0x4dbf)
      || (code >= 0xf900 && code <= 0xfaff);
  }

  function _extractMatchTokens(normStr) {
    const tokens = [];
    const wordRe = /[a-z0-9]{2,}|[\u4e00-\u9fff]{2}/g;
    let m;
    while ((m = wordRe.exec(normStr)) !== null) {
      tokens.push(m[0]);
    }
    // Also add overlapping CJK bigrams for Chinese phrases
    const cjkRuns = normStr.match(/[\u4e00-\u9fff]{2,}/g) || [];
    for (const run of cjkRuns) {
      for (let i = 0; i < run.length - 1; i += 1) {
        tokens.push(run.slice(i, i + 2));
      }
    }
    return [...new Set(tokens)];
  }

  function _prepareNormalizedQuote(rawQuote) {
    let normQuote = _normalizePdfMatchText(rawQuote)
      .replace(/([a-z])-\s+([a-z])/g, "$1$2")
      .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, "$1$2");
    while (/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/.test(normQuote)) {
      normQuote = normQuote.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, "$1$2");
    }
    return normQuote;
  }

  function _findBestPdfMatchSpan(pageNorm, rawQuote) {
    if (!pageNorm || !rawQuote) return null;
    const normQuote = _prepareNormalizedQuote(rawQuote);
    if (!normQuote) return null;

    let matchStart = -1;
    let matchEnd = -1;
    let matchScore = 0;
    let matchMode = "";

    // Tier 1: Exact normalized substring match
    const exactIdx = pageNorm.indexOf(normQuote);
    if (exactIdx >= 0) {
      matchStart = exactIdx;
      matchEnd = exactIdx + normQuote.length - 1;
      matchScore = 1.0;
      matchMode = "exact";
    }

    // Build punctuation-stripped compact stream once for Tier 1b / 2 / 2b
    let compactPage = "";
    let compactToNorm = null;
    const ensureCompact = () => {
      if (compactToNorm) return;
      const compactChars = [];
      compactToNorm = [];
      for (let i = 0; i < pageNorm.length; i += 1) {
        if (/[a-z0-9\u4e00-\u9fff]/.test(pageNorm[i])) {
          compactChars.push(pageNorm[i]);
          compactToNorm.push(i);
        }
      }
      compactPage = compactChars.join("");
    };

    // Tier 1b & 2: Punctuation-stripped exact + head/tail anchor match (also tries LaTeX-cleaned quote)
    if (matchStart < 0) {
      ensureCompact();
      const rawCompact = normQuote.replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
      const latexCleanCompact = _stripLatexForMatch(rawQuote).replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
      const compactCandidates = [rawCompact];
      if (latexCleanCompact && latexCleanCompact !== rawCompact && latexCleanCompact.length >= 6) {
        compactCandidates.push(latexCleanCompact);
      }
      for (const compactQuote of compactCandidates) {
        if (compactQuote.length >= 8) {
          const ci = compactPage.indexOf(compactQuote);
          if (ci >= 0) {
            matchStart = compactToNorm[ci];
            matchEnd = compactToNorm[ci + compactQuote.length - 1];
            matchScore = 0.96;
            matchMode = "compact";
            break;
          }
        }
        if (compactQuote.length >= 20) {
          // Tier 2: Head + Tail anchor match on compact stream (try tighter then shorter anchors)
          for (const ratio of [0.28, 0.2]) {
            const anchorLen = Math.min(20, Math.max(8, Math.floor(compactQuote.length * ratio)));
            const headAnchor = compactQuote.slice(0, anchorLen);
            const tailAnchor = compactQuote.slice(-anchorLen);
            let searchPos = 0;
            while (searchPos < compactPage.length) {
              const hi = compactPage.indexOf(headAnchor, searchPos);
              if (hi < 0) break;
              const winMax = Math.min(compactPage.length, hi + Math.ceil(compactQuote.length * 1.55) + 28);
              const ti = compactPage.indexOf(tailAnchor, hi + Math.floor(anchorLen * 0.5));
              if (ti >= 0 && ti + anchorLen <= winMax) {
                matchStart = compactToNorm[hi];
                matchEnd = compactToNorm[ti + anchorLen - 1];
                matchScore = 0.88;
                matchMode = "anchor";
                break;
              }
              searchPos = hi + 1;
            }
            if (matchStart >= 0) break;
          }
          if (matchStart >= 0) break;
        }
      }
    }

    // Tier 2b: Longest verbatim sub-clause match (handles minor AI parenthetical additions like "(MCP)" or clipped formula heads)
    if (matchStart < 0) {
      ensureCompact();
      const rawCompact2b = normQuote.replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
      const latexCompact2b = _stripLatexForMatch(rawQuote).replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
      const candList2b = [rawCompact2b];
      if (latexCompact2b && latexCompact2b !== rawCompact2b && latexCompact2b.length >= 12) {
        candList2b.push(latexCompact2b);
      }
      let bestSpan = null;
      for (const compactQuote of candList2b) {
        if (compactQuote.length < 14 || compactPage.length < 10) continue;
        const probeLen = Math.min(18, Math.max(8, Math.floor(compactQuote.length * 0.36)));
        const offsets = [0, Math.floor((compactQuote.length - probeLen) / 2), compactQuote.length - probeLen];
        const isLatexCand = compactQuote === latexCompact2b && latexCompact2b !== rawCompact2b;
        const refNorm = isLatexCand ? _stripLatexForMatch(rawQuote) : normQuote;
        for (const off of offsets) {
          if (off < 0 || off + probeLen > compactQuote.length) continue;
          const probe = compactQuote.slice(off, off + probeLen);
          const idx = compactPage.indexOf(probe);
          if (idx < 0) continue;
          const estStart = Math.max(0, idx - Math.min(off, 24));
          const estEnd = Math.min(compactPage.length - 1, idx + probeLen - 1 + Math.min(compactQuote.length - off - probeLen, 24));
          const winStart = compactToNorm[estStart];
          const winEnd = compactToNorm[estEnd];
          const sliceNorm = pageNorm.slice(winStart, winEnd + 1);
          const sliceCompact = compactPage.slice(estStart, estEnd + 1);
          const qToks = _extractMatchTokens(refNorm);
          const sToks = new Set(_extractMatchTokens(sliceNorm));
          let hits = 0;
          for (const tk of qToks) {
            if (sToks.has(tk)) hits += 1;
          }
          const tokScore = qToks.length ? hits / qToks.length : 0;
          const overlapRatio = compactQuote.length ? Math.min(1, sliceCompact.length / compactQuote.length) : 0;
          const score = isLatexCand ? Math.max(tokScore, overlapRatio * 0.85) : tokScore;
          if (score >= 0.5 && (!bestSpan || score > bestSpan.score)) {
            let spanStart = compactToNorm[idx];
            let spanEnd = compactToNorm[idx + probeLen - 1];
            let firstHit = -1;
            let lastHitEnd = -1;
            for (const tk of qToks) {
              const i1 = sliceNorm.indexOf(tk);
              if (i1 >= 0 && (firstHit < 0 || i1 < firstHit)) firstHit = i1;
              const i2 = sliceNorm.lastIndexOf(tk);
              if (i2 >= 0 && i2 + tk.length > lastHitEnd) lastHitEnd = i2 + tk.length;
            }
            if (firstHit >= 0 && lastHitEnd > firstHit) {
              spanStart = Math.min(spanStart, winStart + firstHit);
              spanEnd = Math.max(spanEnd, winStart + lastHitEnd - 1);
            }
            bestSpan = { start: spanStart, end: spanEnd, score };
          }
        }
      }
      if (bestSpan) {
        matchStart = bestSpan.start;
        matchEnd = bestSpan.end;
        matchScore = Math.round(Math.min(0.86, bestSpan.score) * 100) / 100;
        matchMode = "clause";
      }
    }

    // Tier 3: Sliding-window token overlap match
    if (matchStart < 0) {
      const qTokens = _extractMatchTokens(normQuote);
      if (qTokens.length >= 3) {
        const qSet = new Set(qTokens);
        const winLen = Math.max(24, Math.min(pageNorm.length, Math.round(normQuote.length * 1.2)));
        const step = Math.max(6, Math.floor(winLen * 0.12));
        let bestScore = 0;
        let bestStart = -1;
        let bestEnd = -1;
        for (let s = 0; s < pageNorm.length; s += step) {
          const e = Math.min(pageNorm.length, s + winLen);
          const slice = pageNorm.slice(s, e);
          const sTokens = _extractMatchTokens(slice);
          if (!sTokens.length) continue;
          let hits = 0;
          for (const tk of sTokens) {
            if (qSet.has(tk)) hits += 1;
          }
          const recall = hits / qSet.size;
          if (recall > bestScore) {
            bestScore = recall;
            bestStart = s;
            bestEnd = e - 1;
          }
          if (e >= pageNorm.length) break;
        }
        if (bestScore >= 0.54 && bestStart >= 0) {
          const seg = pageNorm.slice(bestStart, bestEnd + 1);
          let firstHit = -1;
          let lastHitEnd = -1;
          for (const tk of qSet) {
            const idx1 = seg.indexOf(tk);
            if (idx1 >= 0 && (firstHit < 0 || idx1 < firstHit)) firstHit = idx1;
            const idx2 = seg.lastIndexOf(tk);
            if (idx2 >= 0 && idx2 + tk.length > lastHitEnd) lastHitEnd = idx2 + tk.length;
          }
          if (firstHit >= 0 && lastHitEnd > firstHit) {
            matchStart = bestStart + firstHit;
            matchEnd = bestStart + lastHitEnd - 1;
          } else {
            matchStart = bestStart;
            matchEnd = bestEnd;
          }
          matchScore = Math.round(bestScore * 100) / 100;
          matchMode = "fuzzy";
        }
      }
    }

    if (matchStart < 0 || matchEnd < matchStart) return null;
    return { matchStart, matchEnd, matchScore, matchMode };
  }

  function _isValidRect4(r) {
    return r
      && typeof r.length === "number"
      && r.length >= 4
      && Number.isFinite(Number(r[0]))
      && Number.isFinite(Number(r[1]))
      && Number.isFinite(Number(r[2]))
      && Number.isFinite(Number(r[3]))
      && Number(r[2]) > Number(r[0]) + 0.2
      && Number(r[3]) > Number(r[1]) + 0.2;
  }

  function matchQuoteToZoteroChars(quote, zoteroChars, { pageIndex = 0 } = {}) {
    const rawQuote = String(quote || "").trim();
    if (!rawQuote || !zoteroChars || typeof zoteroChars.length !== "number" || !zoteroChars.length) {
      return null;
    }

    const normChars = [];
    const map = [];
    const pushChar = (ch, charIdx) => {
      if (ch === " ") {
        if (!normChars.length || normChars[normChars.length - 1] === " ") return;
        if (_isCjkChar(normChars[normChars.length - 1])) return;
      } else if (
        _isCjkChar(ch)
        && normChars.length >= 2
        && normChars[normChars.length - 1] === " "
        && _isCjkChar(normChars[normChars.length - 2])
      ) {
        normChars.pop();
        map.pop();
      }
      normChars.push(ch);
      map.push(charIdx);
    };

    for (let i = 0; i < zoteroChars.length; i += 1) {
      const chObj = zoteroChars[i];
      if (!chObj || chObj.ignorable) continue;
      const rawC = typeof chObj.c === "string" ? chObj.c : "";
      if (!rawC) continue;
      // Handle line-end hyphenation ("schedul-" + lineBreakAfter + "ing")
      if (
        rawC === "-"
        && chObj.lineBreakAfter
        && normChars.length > 0
        && /[a-z]/.test(normChars[normChars.length - 1])
      ) {
        continue;
      }
      const normalized = _normalizePdfMatchCharStr(rawC);
      for (let k = 0; k < normalized.length; k += 1) {
        const ch = /\s/.test(normalized[k]) ? " " : normalized[k];
        pushChar(ch, i);
      }
      if (chObj.spaceAfter || chObj.lineBreakAfter || chObj.paragraphBreakAfter) {
        pushChar(" ", i);
      }
    }

    const pageNorm = normChars.join("").trimEnd();
    if (!pageNorm) return null;

    const span = _findBestPdfMatchSpan(pageNorm, rawQuote);
    if (!span || map[span.matchStart] == null || map[span.matchEnd] == null) return null;

    const startCharIdx = map[span.matchStart];
    const endCharIdx = map[span.matchEnd];
    if (startCharIdx < 0 || endCharIdx < startCharIdx) return null;

    // Build native Zotero highlight line rects from char.inlineRect / char.rect (exact same model as Zotero selection.js)
    const lineRects = [];
    let currentLine = null;
    for (let i = startCharIdx; i <= endCharIdx && i < zoteroChars.length; i += 1) {
      const chObj = zoteroChars[i];
      if (!chObj) continue;
      const srcRect = _isValidRect4(chObj.inlineRect) ? chObj.inlineRect : (_isValidRect4(chObj.rect) ? chObj.rect : null);
      if (srcRect) {
        const r = [Number(srcRect[0]), Number(srcRect[1]), Number(srcRect[2]), Number(srcRect[3])];
        if (!currentLine) {
          currentLine = r;
        } else {
          const prevH = Math.max(4, currentLine[3] - currentLine[1]);
          const curH = Math.max(4, r[3] - r[1]);
          const minH = Math.min(prevH, curH);
          const sameVisualLine = Math.abs(currentLine[1] - r[1]) <= Math.max(5, minH * 0.7)
            && Math.abs(currentLine[3] - r[3]) <= Math.max(5, minH * 0.7)
            && r[0] <= currentLine[2] + Math.max(26, minH * 3.5)
            && r[2] >= currentLine[0] - Math.max(12, minH * 1.5);
          if (sameVisualLine) {
            currentLine[0] = Math.min(currentLine[0], r[0]);
            currentLine[1] = Math.min(currentLine[1], r[1]);
            currentLine[2] = Math.max(currentLine[2], r[2]);
            currentLine[3] = Math.max(currentLine[3], r[3]);
          } else {
            lineRects.push(currentLine);
            currentLine = r;
          }
        }
      }
      if (chObj.lineBreakAfter && currentLine) {
        lineRects.push(currentLine);
        currentLine = null;
      }
    }
    if (currentLine) {
      lineRects.push(currentLine);
    }

    if (!lineRects.length) return null;
    const rounded = lineRects.map((r) => r.map((v) => Math.round(v * 1000) / 1000));
    const safePageIdx = Math.max(0, Math.floor(Number(pageIndex) || 0));
    const sortIndex = `${String(safePageIdx).padStart(5, "0")}|${String(Math.max(0, startCharIdx)).padStart(6, "0")}|00000`;

    return {
      rects: rounded,
      matchedText: pageNorm.slice(span.matchStart, span.matchEnd + 1).trim(),
      score: span.matchScore,
      matchMode: `zotero_${span.matchMode}`,
      sortIndex,
    };
  }

  function matchQuoteToPdfTextItems(quote, textItems, { pageIndex = 0, viewBox = null } = {}) {
    const rawQuote = String(quote || "").trim();
    if (!rawQuote || !textItems || typeof textItems.length !== "number" || !textItems.length) return null;

    // Build normalized stream with char -> { itemIdx, charOffset, itemLen } provenance
    const chars = [];
    const map = [];
    const pushChar = (ch, itemIdx, charOffset, itemLen) => {
      if (ch === " ") {
        if (!chars.length || chars[chars.length - 1] === " ") return;
        // Skip spaces between CJK characters (PDF.js splits Chinese runs with spaces)
        if (_isCjkChar(chars[chars.length - 1])) return;
      } else if (_isCjkChar(ch) && chars.length >= 2 && chars[chars.length - 1] === " " && _isCjkChar(chars[chars.length - 2])) {
        chars.pop();
        map.pop();
      }
      chars.push(ch);
      map.push({ itemIdx, charOffset, itemLen });
    };

    for (let idx = 0; idx < textItems.length; idx += 1) {
      const it = textItems[idx];
      if (!it || typeof it.str !== "string" || !it.str.length) continue;
      const raw = _normalizePdfMatchCharStr(it.str);
      const len = raw.length;
      if (!len) continue;
      // Handle line-end hyphenation ("schedul-" + hasEOL + "ing")
      const stripTrailingHyphen = Boolean(it.hasEOL && len >= 2 && raw[len - 1] === "-" && /[a-z]/.test(raw[len - 2]));
      const effectiveLen = stripTrailingHyphen ? len - 1 : len;
      for (let c = 0; c < effectiveLen; c += 1) {
        const ch = /\s/.test(raw[c]) ? " " : raw[c];
        pushChar(ch, idx, c, Math.max(1, len));
      }
      if (!stripTrailingHyphen) {
        pushChar(" ", idx, Math.max(0, len - 1), Math.max(1, len));
      }
    }

    const pageNorm = chars.join("").trimEnd();
    if (!pageNorm) return null;

    const span = _findBestPdfMatchSpan(pageNorm, rawQuote);
    if (!span || !map[span.matchStart] || !map[span.matchEnd]) return null;

    const { matchStart, matchEnd, matchScore, matchMode } = span;

    // Collect per-item char spans and compute exact PDF bottom-left rects
    const itemSpans = new Map();
    for (let pos = matchStart; pos <= matchEnd && pos < map.length; pos += 1) {
      const entry = map[pos];
      if (!entry) continue;
      const cur = itemSpans.get(entry.itemIdx);
      if (!cur) {
        itemSpans.set(entry.itemIdx, {
          minChar: entry.charOffset,
          maxChar: entry.charOffset,
          itemLen: entry.itemLen,
        });
      } else {
        if (entry.charOffset < cur.minChar) cur.minChar = entry.charOffset;
        if (entry.charOffset > cur.maxChar) cur.maxChar = entry.charOffset;
      }
    }

    const vb = _isValidRect4(viewBox) ? viewBox.map(Number) : null;
    const rawRects = [];
    let firstItemIdx = Infinity;
    for (const [itemIdx, itSpan] of itemSpans.entries()) {
      if (itemIdx < firstItemIdx) firstItemIdx = itemIdx;
      const it = textItems[itemIdx];
      const t = it && it.transform;
      if (!t || typeof t.length !== "number" || t.length < 6) continue;
      const baseX = Number(t[4]);
      const baseY = Number(t[5]);
      const itemH = Math.abs(Number(it.height || 0))
        || Math.hypot(Number(t[2] || 0), Number(t[3] || 0))
        || Math.hypot(Number(t[0] || 0), Number(t[1] || 0))
        || 10;
      let itemW = Math.abs(Number(it.width || 0));
      if (!(itemW > 0)) {
        const rawStr = String(it.str || "");
        const cjkCnt = (rawStr.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length;
        const otherCnt = Math.max(0, rawStr.length - cjkCnt);
        itemW = Math.max(itemH * 0.5, (cjkCnt * 0.96 + otherCnt * 0.52) * itemH);
      }
      if (!Number.isFinite(baseX) || !Number.isFinite(baseY) || !(itemW > 0)) continue;
      const len = Math.max(1, itSpan.itemLen);
      const fracStart = Math.max(0, Math.min(1, itSpan.minChar / len));
      const fracEnd = Math.max(fracStart + (1 / len), Math.min(1, (itSpan.maxChar + 1) / len));
      let x1 = baseX + itemW * fracStart;
      let x2 = baseX + itemW * fracEnd;
      let y1 = baseY - itemH * 0.16;
      let y2 = baseY + itemH * 0.94;
      if (vb) {
        x1 = Math.max(vb[0], Math.min(vb[2], x1));
        x2 = Math.max(vb[0], Math.min(vb[2], x2));
        y1 = Math.max(vb[1], Math.min(vb[3], y1));
        y2 = Math.max(vb[1], Math.min(vb[3], y2));
      }
      if (x2 > x1 + 0.5 && y2 > y1 + 0.5) {
        rawRects.push([x1, y1, x2, y2]);
      }
    }

    if (!rawRects.length) return null;

    // Merge rects belonging to the same visual text line
    rawRects.sort((a, b) => {
      const yDiff = b[1] - a[1]; // PDF y increases upward -> higher y is earlier on page
      if (Math.abs(yDiff) > 4.5) return yDiff;
      return a[0] - b[0];
    });
    const merged = [];
    for (const r of rawRects) {
      const prev = merged[merged.length - 1];
      if (prev) {
        const minH = Math.min(prev[3] - prev[1], r[3] - r[1]);
        const sameLine = Math.abs(prev[1] - r[1]) <= Math.max(4, minH * 0.65)
          && Math.abs(prev[3] - r[3]) <= Math.max(4, minH * 0.65)
          && r[0] <= prev[2] + Math.max(22, minH * 3.0)
          && r[0] >= prev[0] - 4;
        if (sameLine) {
          prev[0] = Math.min(prev[0], r[0]);
          prev[1] = Math.min(prev[1], r[1]);
          prev[2] = Math.max(prev[2], r[2]);
          prev[3] = Math.max(prev[3], r[3]);
          continue;
        }
      }
      merged.push([...r]);
    }

    const rounded = merged.map((r) => r.map((v) => Math.round(v * 100) / 100));
    const safePageIdx = Math.max(0, Math.floor(Number(pageIndex) || 0));
    const safeOffset = Number.isFinite(firstItemIdx) ? Math.max(0, firstItemIdx) : 0;
    const sortIndex = `${String(safePageIdx).padStart(5, "0")}|${String(safeOffset).padStart(6, "0")}|00000`;

    return {
      rects: rounded,
      matchedText: pageNorm.slice(matchStart, matchEnd + 1).trim(),
      score: matchScore,
      matchMode,
      sortIndex,
    };
  }

  function buildAutoAnnotateSummaryNoteHtml({ title = "", modeLabel = "", evaluation = null, highlights = [] } = {}) {
    const parts = [];
    parts.push(`<h1>明识 AI 文献评价与重点标注${title ? `：${escapeHtml(title)}` : ""}</h1>`);
    if (modeLabel) {
      parts.push(`<p><em>解析通道：${escapeHtml(modeLabel)} · 共 ${highlights.length} 处标注</em></p>`);
    }
    if (evaluation) {
      parts.push("<h2>综合评价</h2>");
      if (evaluation.score > 0) {
        parts.push(`<p><strong>推荐评分：</strong>${escapeHtml(String(evaluation.score))} / 10</p>`);
      }
      if (evaluation.oneLiner) {
        parts.push(`<p><strong>核心总评：</strong>${renderInlineTokensToHtml(evaluation.oneLiner)}</p>`);
      }
      if (Array.isArray(evaluation.strengths) && evaluation.strengths.length) {
        parts.push(`<p><strong>主要亮点：</strong></p><ul>${evaluation.strengths.map((s) => `<li>${renderInlineTokensToHtml(s)}</li>`).join("")}</ul>`);
      }
      if (Array.isArray(evaluation.weaknesses) && evaluation.weaknesses.length) {
        parts.push(`<p><strong>局限与不足：</strong></p><ul>${evaluation.weaknesses.map((s) => `<li>${renderInlineTokensToHtml(s)}</li>`).join("")}</ul>`);
      }
      if (evaluation.readingAdvice) {
        parts.push(`<p><strong>阅读建议：</strong>${renderInlineTokensToHtml(evaluation.readingAdvice)}</p>`);
      }
    }
    if (Array.isArray(highlights) && highlights.length) {
      parts.push("<h2>原文重点标注</h2>");
      for (const h of highlights) {
        const cat = normalizeAutoAnnotateCategory(h.category);
        parts.push(
          `<blockquote style="border-left: 3px solid ${escapeHtml(cat.color)}; padding-left: 10px; margin: 8px 0;">`
          + `<p><strong>[${escapeHtml(cat.label)} · 第 ${Math.max(1, Number(h.page) || 1)} 页]</strong> ${escapeHtml(h.quote || "")}</p>`
          + (h.comment ? `<p>${renderInlineTokensToHtml(h.comment)}</p>` : "")
          + `</blockquote>`
        );
      }
    }
    return `<div data-schema-version="9">${parts.join("")}</div>`;
  }

  /* ---------------- Feature 2: Note AI Writing Assistant Helpers ---------------- */

  const NOTE_WRITING_PRESETS = [
    {
      id: "note_polish",
      label: "学术润色",
      desc: "润色为地道严谨的学术表达，保留原意与语言",
      requiresSelection: true,
      defaultAction: "replace",
      prompt: "请将我选中的笔记段落润色为地道、流畅、严谨的学术表达（保持原语言与核心含义不变）。请直接输出润色后的正文内容，不要添加客套话或额外解释。",
    },
    {
      id: "note_expand",
      label: "逻辑扩写",
      desc: "结合上下文与论文信息补充论证细节",
      requiresSelection: true,
      defaultAction: "replace",
      prompt: "请结合当前笔记上下文和关联文献，对选中的段落进行有理有据的学术扩写，补充逻辑衔接、机制解释或关键细节。请直接输出可直接替换的完整段落。",
    },
    {
      id: "note_concise",
      label: "精简提炼",
      desc: "压缩冗余，保留核心论点与关键数据",
      requiresSelection: true,
      defaultAction: "replace",
      prompt: "请将我选中的笔记段落大幅精简，去除冗余措辞，保留核心观点、方法与关键数据。请直接输出精炼后的正文。",
    },
    {
      id: "note_translate",
      label: "中英互译",
      desc: "中文转顶刊英文，英文转流畅学术中文",
      requiresSelection: true,
      defaultAction: "replace",
      prompt: "请自动识别选中段落的语言：若是中文则译为地道、自然的英文顶刊学术表达；若是英文则译为流畅准确的中文学术表达。请直接输出译文。",
    },
    {
      id: "note_continue",
      label: "顺着续写",
      desc: "衔接笔记当前思路继续往下写 1–2 段",
      requiresSelection: false,
      defaultAction: "insert",
      prompt: "请顺着当前笔记的写作思路、语气与结构，结合关联文献上下文，自然衔接并续写 1–2 段高质量内容。请直接输出续写正文。",
    },
    {
      id: "note_structure",
      label: "整理条理",
      desc: "把零散草稿整理成带小标题的结构化要点",
      requiresSelection: false,
      defaultAction: "replace",
      prompt: "请将当前选中内容（若未选中则整理整篇笔记草稿）重排为逻辑清晰、层次分明的结构化 Markdown 笔记（含小标题与要点列表），不要遗漏重要信息。请直接输出整理后的正文。",
    },
  ];

  function buildNoteWritingContext({
    noteTitle = "",
    noteText = "",
    selectedText = "",
    parentPaperTitle = "",
    parentPaperMeta = "",
    maxChars = 16000,
  } = {}) {
    const cleanTitle = String(noteTitle || "Zotero 笔记").trim().slice(0, 200);
    const cleanSel = String(selectedText || "").trim().slice(0, 3800);
    const cleanNote = String(noteText || "").trim();
    const metaLines = [
      `角色：Zotero 笔记内 AI 写作助手。`,
      `当前笔记标题：${cleanTitle}`,
    ];
    if (parentPaperTitle) metaLines.push(`所属论文：${String(parentPaperTitle).slice(0, 220)}`);
    if (parentPaperMeta) metaLines.push(String(parentPaperMeta).slice(0, 1000));
    metaLines.push("输出规范：直接给出可插入/替换到笔记中的高质量内容，语言简洁精准，公式使用标准 LaTeX ($...$ / $$...$$)，除非用户明确要求否则不要写多余寒暄。");

    const contextSections = [];
    if (cleanNote) {
      contextSections.push(`=== 当前笔记全文上下文 ===\n${trimContextText(cleanNote, maxChars)}`);
    }
    return {
      title: `笔记写作：${cleanTitle}`.slice(0, 300),
      metadata: metaLines.join("\n").slice(0, 2000),
      contextText: contextSections.join("\n\n").slice(0, 31000),
      selectedText: cleanSel,
    };
  }

  function buildNoteInsertHtml(markdown) {
    const clean = String(markdown || "")
      .replace(/^```(?:markdown|md|html)?\s*\n/i, "")
      .replace(/\n```\s*$/i, "")
      .trim();
    if (!clean) return "";
    return renderMarkdownToHtml(formatCitationsPlain(clean));
  }

  /* ---------------- Feature 3: Main-List Batch Task Queue Helpers ---------------- */

  const BATCH_TASK_TYPES = [
    { id: "birdseye", label: "文献鸟瞰画布", desc: "生成彩色分组白板与概念连线，在 Zotero 内直接浏览、回跳原文或导出 Obsidian" },
    { id: "annotate", label: "AI 自动标注与评价", desc: "自动在 PDF 原文打多色高亮并写中文解读 + 文献综合评价" },
    { id: "outline", label: "AI 章节大纲", desc: "按章节提炼逐段摘要与页码直跳，自动缓存至本地" },
    { id: "template", label: "AI 精读笔记", desc: "按所选结构化模板生成精读卡，自动写入 Zotero 子笔记" },
  ];

  function createBatchJobQueue(
    papers,
    {
      taskTypes = ["annotate"],
      templateId = "",
      templateName = "",
      skipExisting = true,
      saveOutlineNote = false,
      saveEvalNote = true,
    } = {}
  ) {
    const validTypes = new Set(BATCH_TASK_TYPES.map((t) => t.id));
    const cleanTasks = [...new Set((Array.isArray(taskTypes) ? taskTypes : [taskTypes]).filter((t) => validTypes.has(t)))];
    const effectiveTasks = cleanTasks.length ? cleanTasks : ["annotate"];
    const seenKeys = new Set();
    const items = [];
    for (const raw of Array.isArray(papers) ? papers : []) {
      if (!raw || !raw.canonicalKey) continue;
      const key = String(raw.canonicalKey);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      items.push({
        canonicalKey: key,
        canonicalItem: raw.canonicalItem || null,
        itemID: raw.itemID || (raw.canonicalItem && raw.canonicalItem.id) || null,
        title: String(raw.title || raw.shortLabel || "未命名文献").slice(0, 180),
        shortLabel: String(raw.shortLabel || raw.title || "文献").slice(0, 48),
        status: "pending", // pending | running | done | skipped | error | cancelled
        stepLabel: "",
        detail: "",
        error: "",
        startedAt: 0,
        finishedAt: 0,
      });
      if (items.length >= BATCH_MAX_ITEMS) break;
    }
    return {
      id: `batch-${Date.now().toString(36)}`,
      taskTypes: effectiveTasks,
      templateId: String(templateId || ""),
      templateName: String(templateName || ""),
      skipExisting: Boolean(skipExisting),
      saveOutlineNote: Boolean(saveOutlineNote),
      saveEvalNote: Boolean(saveEvalNote),
      items,
      running: false,
      cancelled: false,
      startedAt: 0,
      finishedAt: 0,
    };
  }

  function summarizeBatchProgress(queue) {
    const items = (queue && Array.isArray(queue.items)) ? queue.items : [];
    let pending = 0, running = 0, done = 0, skipped = 0, error = 0, cancelled = 0;
    for (const it of items) {
      if (!it) continue;
      if (it.status === "running") running += 1;
      else if (it.status === "done") done += 1;
      else if (it.status === "skipped") skipped += 1;
      else if (it.status === "error") error += 1;
      else if (it.status === "cancelled") cancelled += 1;
      else pending += 1;
    }
    const total = items.length;
    const completed = done + skipped + error + cancelled;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, pending, running, done, skipped, error, cancelled, completed, percent };
  }

  /* ---------------- v0.8.5 Daily Productivity Trio Helpers ---------------- */

  const MAX_POPUP_CUSTOM_PROMPTS = 4;
  const DEFAULT_TOGGLE_SHORTCUT = "Ctrl+/";
  const SHORTCUT_PRESETS = [
    { id: "Ctrl+/", label: "Ctrl + /（默认，Mac 支持 ⌘ + /）" },
    { id: "Alt+M", label: "Alt + M（Mac 为 Option + M）" },
    { id: "Ctrl+Shift+M", label: "Ctrl + Shift + M" },
    { id: "Alt+A", label: "Alt + A（Mac 为 Option + A）" },
    { id: "off", label: "禁用全局快捷键" },
  ];

  function getSelectionPopupCustomPrompts(list, maxCount = MAX_POPUP_CUSTOM_PROMPTS) {
    const cap = Math.max(1, Math.min(6, Number(maxCount) || MAX_POPUP_CUSTOM_PROMPTS));
    return parseCustomPrompts(list)
      .filter((p) => Boolean(p && p.showInSelectionPopup))
      .slice(0, cap);
  }

  function toggleCustomPromptInPopup(list, id, enabled, maxCount = MAX_POPUP_CUSTOM_PROMPTS) {
    const cap = Math.max(1, Math.min(6, Number(maxCount) || MAX_POPUP_CUSTOM_PROMPTS));
    const cur = parseCustomPrompts(list);
    const targetId = String(id || "");
    const idx = cur.findIndex((p) => p.id === targetId);
    if (idx < 0) return { list: cur, capped: false };
    const want = Boolean(enabled);
    if (want && !cur[idx].showInSelectionPopup) {
      const activeCount = cur.filter((p) => p.showInSelectionPopup).length;
      if (activeCount >= cap) {
        return { list: cur, capped: true };
      }
    }
    const next = cur.map((p, i) => (i === idx ? { ...p, showInSelectionPopup: want } : p));
    return { list: next, capped: false };
  }

  function _normalizeShortcutKeyName(rawKey) {
    const k = String(rawKey || "").trim();
    if (!k) return "";
    const low = k.toLowerCase();
    if (low === "slash" || k === "/") return "/";
    if (low === "backslash" || k === "\\") return "\\";
    if (low === "space" || low === "spacebar" || k === " ") return "Space";
    if (low === "backquote" || k === "`") return "`";
    if (low === "semicolon" || k === ";") return ";";
    if (low === "period" || k === ".") return ".";
    if (low === "comma" || k === ",") return ",";
    if (low === "minus" || k === "-") return "-";
    if (low === "equal" || k === "=") return "=";
    if (/^[a-z0-9]$/.test(low)) return low.toUpperCase();
    if (/^f([1-9]|1[0-2])$/.test(low)) return low.toUpperCase();
    return "";
  }

  function normalizeShortcutSpec(rawSpec, fallback = DEFAULT_TOGGLE_SHORTCUT) {
    const str = String(rawSpec == null ? "" : rawSpec).trim();
    if (!str) return fallback;
    if (str.toLowerCase() === "off" || str.toLowerCase() === "none" || str.toLowerCase() === "disabled") {
      return "off";
    }
    const parts = str.split("+").map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return fallback;
    let ctrl = false;
    let alt = false;
    let shift = false;
    let meta = false;
    let key = "";
    for (const part of parts) {
      const low = part.toLowerCase();
      if (low === "ctrl" || low === "control" || low === "accel") ctrl = true;
      else if (low === "alt" || low === "option" || low === "opt") alt = true;
      else if (low === "shift") shift = true;
      else if (low === "meta" || low === "cmd" || low === "command" || low === "super") meta = true;
      else {
        const nk = _normalizeShortcutKeyName(part);
        if (nk) key = nk;
      }
    }
    if (!key || (!ctrl && !alt && !meta)) return fallback;
    const out = [];
    if (ctrl) out.push("Ctrl");
    if (meta) out.push("Meta");
    if (alt) out.push("Alt");
    if (shift) out.push("Shift");
    out.push(key);
    return out.join("+");
  }

  function formatShortcutLabel(rawSpec, { isMac = false } = {}) {
    const spec = normalizeShortcutSpec(rawSpec);
    if (spec === "off") return "已禁用";
    if (!isMac) return spec;
    return spec
      .replace(/^Ctrl\+/, "⌘+")
      .replace(/Meta\+/g, "⌘+")
      .replace(/Alt\+/g, "⌥+")
      .replace(/Shift\+/g, "⇧+");
  }

  function _eventKeyMatchesTarget(ev, targetKey) {
    if (!ev || !targetKey) return false;
    const code = String(ev.code || "");
    const rawKey = String(ev.key || "");
    if (targetKey === "/") return rawKey === "/" || code === "Slash" || code === "NumpadDivide";
    if (targetKey === "\\") return rawKey === "\\" || code === "Backslash";
    if (targetKey === "Space") return rawKey === " " || code === "Space";
    if (targetKey === "`") return rawKey === "`" || code === "Backquote";
    if (targetKey === ";") return rawKey === ";" || code === "Semicolon";
    if (targetKey === ".") return rawKey === "." || code === "Period";
    if (targetKey === ",") return rawKey === "," || code === "Comma";
    if (targetKey === "-") return rawKey === "-" || code === "Minus";
    if (targetKey === "=") return rawKey === "=" || code === "Equal";
    if (/^[A-Z]$/.test(targetKey)) {
      return rawKey.toUpperCase() === targetKey || code === `Key${targetKey}`;
    }
    if (/^[0-9]$/.test(targetKey)) {
      return rawKey === targetKey || code === `Digit${targetKey}`;
    }
    if (/^F([1-9]|1[0-2])$/.test(targetKey)) {
      return rawKey.toUpperCase() === targetKey || code === targetKey;
    }
    return false;
  }

  function matchesShortcutEvent(ev, rawSpec, { isMac = false } = {}) {
    if (!ev || ev.isComposing || ev.repeat) return false;
    const spec = normalizeShortcutSpec(rawSpec);
    if (spec === "off") return false;
    const parts = spec.split("+");
    const targetKey = parts[parts.length - 1];
    const mods = new Set(parts.slice(0, -1));
    const wantCtrl = mods.has("Ctrl");
    const wantMeta = mods.has("Meta");
    const wantAlt = mods.has("Alt");
    const wantShift = mods.has("Shift");

    if (Boolean(ev.altKey) !== wantAlt) return false;
    if (Boolean(ev.shiftKey) !== wantShift) return false;

    if (isMac && wantCtrl && !wantMeta) {
      // On macOS, "Ctrl+/" works with either Cmd+/ or Ctrl+/ for natural desktop UX
      const hasCmdOrCtrl = Boolean(ev.metaKey) || Boolean(ev.ctrlKey);
      if (!hasCmdOrCtrl) return false;
    } else {
      if (Boolean(ev.ctrlKey) !== wantCtrl) return false;
      if (Boolean(ev.metaKey) !== wantMeta) return false;
    }
    return _eventKeyMatchesTarget(ev, targetKey);
  }

  function formatKeyEventAsShortcut(ev) {
    if (!ev) return "";
    const rawKey = String(ev.key || "");
    if (["Control", "Alt", "Shift", "Meta", "OS", "Dead", "Process"].includes(rawKey)) return "";
    let key = _normalizeShortcutKeyName(rawKey);
    if (!key && ev.code) {
      const code = String(ev.code);
      if (/^Key([A-Z])$/.test(code)) key = code.slice(3);
      else if (/^Digit([0-9])$/.test(code)) key = code.slice(5);
      else if (code === "Slash") key = "/";
      else if (code === "Backslash") key = "\\";
      else if (code === "Backquote") key = "`";
      else if (code === "Semicolon") key = ";";
      else if (code === "Period") key = ".";
      else if (code === "Comma") key = ",";
      else if (code === "Minus") key = "-";
      else if (code === "Equal") key = "=";
      else if (code === "Space") key = "Space";
      else if (/^F([1-9]|1[0-2])$/.test(code)) key = code;
    }
    if (!key) return "";
    if (!ev.ctrlKey && !ev.altKey && !ev.metaKey) return "";
    const parts = [];
    if (ev.ctrlKey) parts.push("Ctrl");
    if (ev.metaKey) parts.push("Meta");
    if (ev.altKey) parts.push("Alt");
    if (ev.shiftKey) parts.push("Shift");
    parts.push(key);
    return normalizeShortcutSpec(parts.join("+"), "");
  }

  // ==================== v0.9.0 Native Zotero Bird's-Eye Canvas & Optional Obsidian Export ====================
  const BIRDSEYE_MAX_GROUPS = 7;
  const BIRDSEYE_MAX_CARDS_PER_GROUP = 5;
  const BIRDSEYE_MAX_CONCEPTS = 5;
  const BIRDSEYE_MAX_EDGES = 14;
  const MULTI_BIRDSEYE_MIN_ITEMS = 2;
  const MULTI_BIRDSEYE_MAX_ITEMS = 8;
  const MULTI_BIRDSEYE_MAX_RECORDS = 24;

  // Distinct per-paper pill badges for Multi-Paper Comparative Bird's-Eye Canvas (①..⑧)
  const BIRDSEYE_PAPER_BADGE_COLORS = [
    { bg: "#dbeafe", border: "#93c5fd", text: "#1d4ed8" },
    { bg: "#ede9fe", border: "#c4b5fd", text: "#6d28d9" },
    { bg: "#dcfce7", border: "#86efac", text: "#15803d" },
    { bg: "#ffedd5", border: "#fdba74", text: "#c2410c" },
    { bg: "#fee2e2", border: "#fca5a5", text: "#b91c1c" },
    { bg: "#cffafe", border: "#67e8f9", text: "#0e7490" },
    { bg: "#fae8ff", border: "#f0abfc", text: "#a21caf" },
    { bg: "#e2e8f0", border: "#94a3b8", text: "#334155" },
  ];

  const BIRDSEYE_CIRCLE_DIGITS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];

  function formatBirdseyePaperCircle(paperIndex) {
    const idx = Math.floor(Number(paperIndex) || 0);
    if (idx >= 1 && idx <= BIRDSEYE_CIRCLE_DIGITS.length) return BIRDSEYE_CIRCLE_DIGITS[idx - 1];
    return idx > 0 ? `#${idx}` : "综合";
  }

  function getBirdseyePaperBadgeStyle(paperIndex) {
    const idx = Math.floor(Number(paperIndex) || 0);
    if (idx <= 0) return { bg: "#eef2ff", border: "#a5b4fc", text: "#4338ca" };
    return BIRDSEYE_PAPER_BADGE_COLORS[(idx - 1) % BIRDSEYE_PAPER_BADGE_COLORS.length];
  }

  function buildMultiBirdseyeKey(canonicalKeys = []) {
    const clean = [...new Set(
      (Array.isArray(canonicalKeys) ? canonicalKeys : [])
        .map((k) => String(k || "").trim())
        .filter(Boolean)
    )].sort();
    if (!clean.length) return "";
    return `multi:${clean.slice(0, MULTI_BIRDSEYE_MAX_ITEMS).join("|")}`;
  }

  // Palette aligned with Obsidian JSON Canvas 1.0 color codes ("1"-"6")
  const BIRDSEYE_GROUP_PALETTE = [
    { code: "1", name: "red", accent: "#ef4444", bg: "#fef2f2", border: "#fca5a5", badgeText: "#ffffff" },
    { code: "2", name: "orange", accent: "#f59e0b", bg: "#fffbeb", border: "#fcd34d", badgeText: "#ffffff" },
    { code: "4", name: "green", accent: "#10b981", bg: "#ecfdf5", border: "#6ee7b7", badgeText: "#ffffff" },
    { code: "5", name: "cyan", accent: "#06b6d4", bg: "#ecfeff", border: "#67e8f9", badgeText: "#ffffff" },
    { code: "6", name: "purple", accent: "#8b5cf6", bg: "#f5f3ff", border: "#c4b5fd", badgeText: "#ffffff" },
    { code: "3", name: "yellow", accent: "#d97706", bg: "#fefce8", border: "#fde047", badgeText: "#ffffff" },
  ];

  function _normalizeBirdseyeColorCode(rawColor, fallbackIndex = 0) {
    const s = String(rawColor == null ? "" : rawColor).trim().toLowerCase();
    const byCode = BIRDSEYE_GROUP_PALETTE.find((c) => c.code === s || c.name === s);
    if (byCode) return byCode.code;
    return BIRDSEYE_GROUP_PALETTE[Math.abs(Number(fallbackIndex) || 0) % BIRDSEYE_GROUP_PALETTE.length].code;
  }

  function getBirdseyePaletteByCode(code, fallbackIndex = 0) {
    const norm = _normalizeBirdseyeColorCode(code, fallbackIndex);
    return BIRDSEYE_GROUP_PALETTE.find((c) => c.code === norm) || BIRDSEYE_GROUP_PALETTE[0];
  }

  function _estimateBirdseyeCardHeight(title, body, width = 336) {
    const cleanTitle = String(title || "").trim();
    const cleanBody = String(body || "").trim();
    const charsPerLine = Math.max(16, Math.floor((width - 32) / 14.5));
    const countVisualLines = (str) => {
      if (!str) return 0;
      const lines = str.split(/\r?\n/);
      let total = 0;
      for (const ln of lines) {
        const trimmed = ln.trim();
        if (!trimmed) {
          total += 0.55;
          continue;
        }
        // CJK chars count ~1, ASCII ~0.58
        let units = 0;
        for (let i = 0; i < trimmed.length; i += 1) {
          units += trimmed.charCodeAt(i) > 127 ? 1.05 : 0.6;
        }
        total += Math.max(1, Math.ceil(units / charsPerLine));
      }
      return total;
    };
    const titleLines = Math.max(1, countVisualLines(cleanTitle));
    const bodyLines = Math.max(1, countVisualLines(cleanBody));
    const formulaBoost = (/\$\$[\s\S]+?\$\$/.test(cleanBody) ? 24 : 0) + (cleanBody.includes("$") ? 8 : 0);
    return Math.min(440, Math.max(118, Math.round(54 + titleLines * 22 + bodyLines * 21 + formulaBoost)));
  }

  function buildBirdseyeCanvasPrompt({ title = "", authors = "", year = "", venue = "", maxGroups = 6 } = {}) {
    const cap = Math.max(3, Math.min(BIRDSEYE_MAX_GROUPS, Number(maxGroups) || 6));
    const metaHint = [
      title ? `标题：${title}` : "",
      authors ? `作者：${authors}` : "",
      year ? `年份：${year}` : "",
      venue ? `来源：${venue}` : "",
    ].filter(Boolean).join(" | ");

    return [
      "你是资深科研论文可视化架构师。请通读这篇论文内容（正文带有 `[第X页]` 标记），提炼出一张高密度、脉络清晰的「文献鸟瞰知识白板」，用于可视化呈现整篇论文的逻辑骨架。",
      metaHint ? `已知文献元信息：${metaHint}` : "",
      `请将论文拆解为 4~${cap} 个彩色主题分组（groups），典型结构如：「1. 研究背景与动机」「2. 模型构建 / 核心方法」「3. 理论机制与关键设计」「4. 实验验证与特性」「5. 结论、局限与展望」，也可根据论文体裁灵活命名。每个分组内放 2~4 张精炼要点卡片（cards）。`,
      "此外，提炼 2~4 个最关键的专有术语/指标/核心概念放进 `concepts`（侧边概念卡），并用 `linkTo` 指向与其最相关的一张卡片 `id`；如有跨分组的因果/推导脉络，可在 `edges` 中补充 1~5 条有向连线。",
      "严格要求：",
      "1. 仅输出合法 JSON 对象，禁止在 JSON 外附加开场白、结语或注释。",
      "2. 卡片正文（body）使用精炼简体中文，允许使用标准 LaTeX 行内公式 `$...$` 或块级公式 `$$...$$` 与简短无序分点（`- `），单卡正文控制在 40~160 字，信息密度高、不空话。",
      "3. 每张卡片的 `page` 填论文对应的 1 基阿拉伯页码整数；`quote` 填该页原文中连续 6~16 个词（或 10~26 个汉字）的**原样纯文本锚点短语**（不要编造，不要放 LaTeX 源码），用于点击直跳 PDF 并精准定位段落。",
      "4. 分组 `color` 从 `\"1\"`(红) / `\"2\"`(橙) / `\"4\"`(绿) / `\"5\"`(青) / `\"6\"`(紫) / `\"3\"`(黄) 中按顺序选取不同色号。",
      "5. JSON 结构严格如下：",
      '{',
      '  "meta": { "title": "论文标题", "authors": "作者", "affiliation": "机构（可选）", "year": "年份", "venue": "期刊或来源", "tldr": "2句以内高密度核心摘要" },',
      '  "groups": [',
      '    {',
      '      "id": "g1",',
      '      "title": "1. 研究背景与动机",',
      '      "color": "1",',
      '      "cards": [',
      '        { "id": "c1", "title": "卡片标题", "body": "精炼中文要点，可含 $公式$", "page": 1, "quote": "verbatim anchor phrase from page 1" }',
      '      ]',
      '    }',
      '  ],',
      '  "concepts": [',
      '    { "id": "k1", "title": "关键概念/指标", "body": "一句话解释与公式含义", "page": 3, "quote": "verbatim phrase", "linkTo": "c2" }',
      '  ],',
      '  "edges": [',
      '    { "from": "c1", "to": "c3", "label": "引出" }',
      '  ]',
      '}',
    ].filter(Boolean).join("\n");
  }

  function _pickEdgeSides(fromRect, toRect) {
    if (!fromRect || !toRect) return { fromSide: "right", toSide: "left" };
    const fcx = fromRect.x + fromRect.width / 2;
    const fcy = fromRect.y + fromRect.height / 2;
    const tcx = toRect.x + toRect.width / 2;
    const tcy = toRect.y + toRect.height / 2;
    const dx = tcx - fcx;
    const dy = tcy - fcy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? { fromSide: "right", toSide: "left" } : { fromSide: "left", toSide: "right" };
    }
    return dy >= 0 ? { fromSide: "bottom", toSide: "top" } : { fromSide: "top", toSide: "bottom" };
  }

  function computeBirdseyeCanvasLayout(data, { preserveCustomCoords = false } = {}) {
    if (!data || typeof data !== "object") return data;
    const groups = Array.isArray(data.groups) ? data.groups : [];
    const concepts = Array.isArray(data.concepts) ? data.concepts : [];
    const edges = Array.isArray(data.edges) ? data.edges : [];

    const GROUP_W = 376;
    const CARD_PAD_X = 18;
    const CARD_W = GROUP_W - CARD_PAD_X * 2;
    const GROUP_HDR_H = 44;
    const CARD_GAP_Y = 24;
    const LINKED_CARD_GAP_Y = 38;
    const GROUP_PAD_BOTTOM = 20;
    const COL_GAP_X = 66;
    const ROW_GAP_Y = 58;

    const colCount = groups.length <= 2 ? Math.max(1, groups.length) : 3;
    const totalGridW = colCount * GROUP_W + (colCount - 1) * COL_GAP_X;

    // Pre-index explicit edges so vertically adjacent linked cards inside the same group get extra breathing room for arrows & labels
    const edgePairSet = new Set();
    for (const e of edges) {
      if (!e || typeof e !== "object") continue;
      const f = String(e.from || e.fromNode || "").trim();
      const t = String(e.to || e.toNode || "").trim();
      if (f && t) {
        edgePairSet.add(`${f}->${t}`);
        edgePairSet.add(`${t}->${f}`);
      }
    }

    // 1. Top centered Meta Card
    const meta = data.meta && typeof data.meta === "object" ? { ...data.meta } : {};
    const isMulti = data.kind === "multi" || (Array.isArray(data.sources) && data.sources.length >= 2);
    const metaW = isMulti
      ? Math.min(760, Math.max(540, Math.round(totalGridW * 0.66)))
      : Math.min(620, Math.max(480, Math.round(totalGridW * 0.56)));
    const metaBody = [meta.authors, meta.affiliation, meta.venue, meta.tldr].filter(Boolean).join("\n");
    const sourcesBoost = isMulti && Array.isArray(data.sources) ? Math.min(96, Math.ceil(data.sources.length / 3) * 30 + 14) : 0;
    const metaH = Math.min(320, Math.max(128, _estimateBirdseyeCardHeight(meta.title || "文献鸟瞰", metaBody, metaW) + sourcesBoost));
    const metaX = (preserveCustomCoords && Number.isFinite(Number(meta.x)))
      ? Number(meta.x)
      : Math.round((totalGridW - metaW) / 2);
    const metaY = (preserveCustomCoords && Number.isFinite(Number(meta.y)))
      ? Number(meta.y)
      : 20;
    meta.x = metaX;
    meta.y = metaY;
    meta.width = metaW;
    meta.height = metaH;

    // 2. Masonry 3-column layout for Colored Groups
    const colTopY = new Array(colCount).fill(metaY + metaH + 62);
    const nodeRects = new Map();
    nodeRects.set("meta", { x: metaX, y: metaY, width: metaW, height: metaH });

    const laidOutGroups = groups.map((g, gIdx) => {
      // Pick shortest column so visual balance stays tight (like Obsidian Canvas overview)
      let bestCol = 0;
      for (let c = 1; c < colCount; c += 1) {
        if (colTopY[c] < colTopY[bestCol]) bestCol = c;
      }
      const autoGx = bestCol * (GROUP_W + COL_GAP_X);
      const autoGy = colTopY[bestCol];
      const gx = (preserveCustomCoords && Number.isFinite(Number(g.x))) ? Number(g.x) : autoGx;
      const gy = (preserveCustomCoords && Number.isFinite(Number(g.y))) ? Number(g.y) : autoGy;

      let cursorY = gy + GROUP_HDR_H;
      const gCards = Array.isArray(g.cards) ? g.cards : [];
      const laidCards = gCards.map((card, cIdx) => {
        const ch = _estimateBirdseyeCardHeight(card.title, card.body, CARD_W);
        const cx = (preserveCustomCoords && Number.isFinite(Number(card.x))) ? Number(card.x) : (gx + CARD_PAD_X);
        const cy = (preserveCustomCoords && Number.isFinite(Number(card.y))) ? Number(card.y) : cursorY;
        const cw = (preserveCustomCoords && Number.isFinite(Number(card.width)) && Number(card.width) >= 220)
          ? Number(card.width)
          : CARD_W;
        const nextCard = gCards[cIdx + 1];
        const linkedToNext = Boolean(nextCard && edgePairSet.has(`${card.id}->${nextCard.id}`));
        cursorY = Math.max(cursorY, cy) + ch + (linkedToNext ? LINKED_CARD_GAP_Y : CARD_GAP_Y);
        const outCard = { ...card, x: cx, y: cy, width: cw, height: ch };
        nodeRects.set(outCard.id, { x: cx, y: cy, width: cw, height: ch });
        return outCard;
      });

      const minBottom = laidCards.length
        ? Math.max(...laidCards.map((c) => c.y + c.height)) + GROUP_PAD_BOTTOM
        : gy + GROUP_HDR_H + 80;
      const gh = Math.max(150, minBottom - gy);
      colTopY[bestCol] = autoGy + gh + ROW_GAP_Y;

      const outGroup = {
        ...g,
        color: _normalizeBirdseyeColorCode(g.color, gIdx),
        x: gx,
        y: gy,
        width: GROUP_W,
        height: gh,
        cards: laidCards,
      };
      nodeRects.set(outGroup.id, { x: gx, y: gy, width: GROUP_W, height: gh });
      return outGroup;
    });

    // 3. Smart left/right concept side-rails: concepts linked to left-column cards sit on the left rail,
    //    concepts linked to middle/right-column cards sit on the right rail -> dramatically fewer cross-canvas lines!
    const CONCEPT_W = 276;
    const rightConceptX = totalGridW + COL_GAP_X + 12;
    const leftConceptX = -CONCEPT_W - COL_GAP_X - 12;
    const startRailY = metaY + metaH + 62;
    const leftBucket = [];
    const rightBucket = [];
    concepts.forEach((k, idx) => {
      const linkedRect = k.linkTo ? nodeRects.get(k.linkTo) : null;
      const linkedCx = linkedRect ? (linkedRect.x + linkedRect.width / 2) : totalGridW;
      const preferLeft = colCount >= 2 && Boolean(linkedRect) && linkedCx < totalGridW * 0.42;
      const entry = { k, idx, sortY: linkedRect ? linkedRect.y : (startRailY + idx * 140), preferLeft };
      if (preferLeft) leftBucket.push(entry);
      else rightBucket.push(entry);
    });
    leftBucket.sort((a, b) => a.sortY - b.sortY);
    rightBucket.sort((a, b) => a.sortY - b.sortY);

    const laidConceptByIdx = new Array(concepts.length);
    const placeRail = (bucket, baseX) => {
      let curY = startRailY;
      for (const item of bucket) {
        const { k, idx } = item;
        const kh = _estimateBirdseyeCardHeight(k.title, k.body, CONCEPT_W);
        const linkedRect = k.linkTo ? nodeRects.get(k.linkTo) : null;
        const idealY = linkedRect ? Math.max(curY, Math.round(linkedRect.y)) : curY;
        const kx = (preserveCustomCoords && Number.isFinite(Number(k.x))) ? Number(k.x) : baseX;
        const ky = (preserveCustomCoords && Number.isFinite(Number(k.y))) ? Number(k.y) : idealY;
        curY = Math.max(curY, ky) + kh + 26;
        const outK = { ...k, x: kx, y: ky, width: CONCEPT_W, height: kh };
        nodeRects.set(outK.id, { x: kx, y: ky, width: CONCEPT_W, height: kh });
        laidConceptByIdx[idx] = outK;
      }
    };
    placeRail(leftBucket, leftConceptX);
    placeRail(rightBucket, rightConceptX);
    const laidConcepts = laidConceptByIdx.filter(Boolean);

    // 4. Resolve clean edges (explicit edges + concept linkTo edges, deduplicated & valid)
    const seenEdgeKeys = new Set();
    const cleanEdges = [];
    const pushEdge = (fromId, toId, label = "") => {
      const f = String(fromId || "").trim();
      const t = String(toId || "").trim();
      if (!f || !t || f === t) return;
      if (!nodeRects.has(f) || !nodeRects.has(t)) return;
      const ek = `${f}->${t}`;
      if (seenEdgeKeys.has(ek)) return;
      seenEdgeKeys.add(ek);
      const sides = _pickEdgeSides(nodeRects.get(f), nodeRects.get(t));
      cleanEdges.push({
        id: `e_${cleanEdges.length + 1}`,
        from: f,
        to: t,
        fromSide: sides.fromSide,
        toSide: sides.toSide,
        label: String(label || "").trim().slice(0, 24),
      });
    };

    for (const k of laidConcepts) {
      if (k.linkTo && nodeRects.has(k.linkTo)) {
        pushEdge(k.linkTo, k.id, "");
      }
    }
    for (const e of edges) {
      if (cleanEdges.length >= BIRDSEYE_MAX_EDGES) break;
      if (!e || typeof e !== "object") continue;
      pushEdge(e.from || e.fromNode, e.to || e.toNode, e.label || "");
    }

    // Compute total canvas bounding box for fit-to-view
    let minX = meta.x;
    let minY = meta.y;
    let maxX = meta.x + meta.width;
    let maxY = meta.y + meta.height;
    for (const r of nodeRects.values()) {
      if (r.x < minX) minX = r.x;
      if (r.y < minY) minY = r.y;
      if (r.x + r.width > maxX) maxX = r.x + r.width;
      if (r.y + r.height > maxY) maxY = r.y + r.height;
    }

    return {
      ...data,
      meta,
      groups: laidOutGroups,
      concepts: laidConcepts,
      edges: cleanEdges,
      bounds: {
        minX: Math.round(minX),
        minY: Math.round(minY),
        maxX: Math.round(maxX),
        maxY: Math.round(maxY),
        width: Math.max(400, Math.round(maxX - minX)),
        height: Math.max(300, Math.round(maxY - minY)),
      },
    };
  }

  // ==================== v0.10.4 Collision-Aware Rounded Orthogonal Edge Router ====================
  function _segmentIntersectsRect(x1, y1, x2, y2, r, pad = 6) {
    const minX = r.x - pad;
    const maxX = r.x + r.width + pad;
    const minY = r.y - pad;
    const maxY = r.y + r.height + pad;
    if (Math.max(x1, x2) < minX || Math.min(x1, x2) > maxX || Math.max(y1, y2) < minY || Math.min(y1, y2) > maxY) {
      return false;
    }
    // Liang-Barsky exact clipping test
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    const checks = [
      [-dx, x1 - minX],
      [dx, maxX - x1],
      [-dy, y1 - minY],
      [dy, maxY - y1],
    ];
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-6) {
        if (q < 0) return false;
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  function _simplifyPolyline(pts) {
    if (!Array.isArray(pts) || pts.length <= 2) return pts || [];
    const dedup = [pts[0]];
    for (let i = 1; i < pts.length; i += 1) {
      const prev = dedup[dedup.length - 1];
      const cur = pts[i];
      if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0.75) {
        dedup.push(cur);
      }
    }
    if (dedup.length <= 2) return dedup;
    const out = [dedup[0]];
    for (let i = 1; i < dedup.length - 1; i += 1) {
      const a = out[out.length - 1];
      const b = dedup[i];
      const c = dedup[i + 1];
      const sameX = Math.abs(a.x - b.x) < 0.75 && Math.abs(b.x - c.x) < 0.75;
      const sameY = Math.abs(a.y - b.y) < 0.75 && Math.abs(b.y - c.y) < 0.75;
      if (!sameX && !sameY) out.push(b);
    }
    out.push(dedup[dedup.length - 1]);
    return out;
  }

  function _polylineToRoundedSvgPath(rawPts, radius = 14) {
    const pts = _simplifyPolyline(rawPts);
    if (!pts.length) return "";
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    if (pts.length === 2) {
      return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
    }
    const parts = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];
    for (let i = 1; i < pts.length - 1; i += 1) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const r = Math.min(radius, d1 * 0.45, d2 * 0.45);
      if (r < 2) {
        parts.push(`L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`);
        continue;
      }
      const ax = p1.x - ((p1.x - p0.x) / d1) * r;
      const ay = p1.y - ((p1.y - p0.y) / d1) * r;
      const bx = p1.x + ((p2.x - p1.x) / d2) * r;
      const by = p1.y + ((p2.y - p1.y) / d2) * r;
      parts.push(`L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${bx.toFixed(1)} ${by.toFixed(1)}`);
    }
    const last = pts[pts.length - 1];
    parts.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
    return parts.join(" ");
  }

  function _collectFreeGaps(intervals, minGap = 16) {
    if (!intervals.length) return [];
    const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
    const merged = [sorted[0].slice()];
    for (let i = 1; i < sorted.length; i += 1) {
      const top = merged[merged.length - 1];
      if (sorted[i][0] <= top[1]) {
        top[1] = Math.max(top[1], sorted[i][1]);
      } else {
        merged.push(sorted[i].slice());
      }
    }
    const gaps = [];
    for (let i = 0; i < merged.length - 1; i += 1) {
      const gStart = merged[i][1];
      const gEnd = merged[i + 1][0];
      if (gEnd - gStart >= minGap) {
        gaps.push((gStart + gEnd) / 2);
      }
    }
    return gaps;
  }

  function computeBirdseyeEdgeRoute({
    fromId = "",
    toId = "",
    fromRect = null,
    toRect = null,
    obstacles = [],
    edgeIndex = 0,
  } = {}) {
    if (!fromRect || !toRect) {
      return { pathD: "", points: [], labelX: 0, labelY: 0, collisions: 0 };
    }
    // Filter out source & target rectangles from obstacle list
    const obs = (Array.isArray(obstacles) ? obstacles : []).filter(
      (o) => o && o.id !== fromId && o.id !== toId && o.width > 0 && o.height > 0
    );
    const allRects = [fromRect, toRect, ...obs];

    const laneShift = ((Math.abs(Number(edgeIndex) || 0) % 5) - 2) * 7;
    const stubShift = ((Math.abs(Number(edgeIndex) || 0) % 3) - 1) * 10;

    const anchor = (r, side, offset = 0) => {
      const clampX = Math.max(r.x + 18, Math.min(r.x + r.width - 18, r.x + r.width / 2 + offset));
      const clampY = Math.max(r.y + 18, Math.min(r.y + r.height - 18, r.y + r.height / 2 + offset));
      if (side === "left") return { x: r.x, y: clampY, nx: -1, ny: 0 };
      if (side === "right") return { x: r.x + r.width, y: clampY, nx: 1, ny: 0 };
      if (side === "top") return { x: clampX, y: r.y, nx: 0, ny: -1 };
      return { x: clampX, y: r.y + r.height, nx: 0, ny: 1 };
    };

    const scoreCandidate = (rawPts) => {
      const pts = _simplifyPolyline(rawPts);
      let hits = 0;
      let length = 0;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        length += Math.hypot(b.x - a.x, b.y - a.y);
        for (const o of obs) {
          if (_segmentIntersectsRect(a.x, a.y, b.x, b.y, o, 7)) {
            hits += 1;
          }
        }
        // Prevent intermediate segments from cutting back through source or target bodies
        if (i > 0 && i < pts.length - 2) {
          if (_segmentIntersectsRect(a.x, a.y, b.x, b.y, fromRect, 2)) hits += 2;
          if (_segmentIntersectsRect(a.x, a.y, b.x, b.y, toRect, 2)) hits += 2;
        }
      }
      const bends = Math.max(0, pts.length - 2);
      return { pts, hits, length, bends, score: hits * 100000 + length + bends * 42 };
    };

    // Global bounds + free vertical & horizontal corridors between cards
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const xIntervals = [];
    const yIntervals = [];
    for (const r of allRects) {
      if (r.x < minX) minX = r.x;
      if (r.x + r.width > maxX) maxX = r.x + r.width;
      if (r.y < minY) minY = r.y;
      if (r.y + r.height > maxY) maxY = r.y + r.height;
      xIntervals.push([r.x, r.x + r.width]);
      yIntervals.push([r.y, r.y + r.height]);
    }

    const freeXs = _collectFreeGaps(xIntervals, 18);
    const freeYs = _collectFreeGaps(yIntervals, 16);
    const outerLeftX = minX - 30 + laneShift * 0.6;
    const outerRightX = maxX + 30 + laneShift * 0.6;
    const outerTopY = minY - 28 + laneShift * 0.5;
    const outerBottomY = maxY + 32 + laneShift * 0.5;

    const candXs = [...freeXs.map((x) => x + laneShift * 0.45), outerLeftX, outerRightX];
    const candYs = [...freeYs.map((y) => y + laneShift * 0.45), outerTopY, outerBottomY];

    // Add direct midpoint X / Y when source & target don't overlap along that axis
    if (toRect.x > fromRect.x + fromRect.width + 12) {
      candXs.unshift((fromRect.x + fromRect.width + toRect.x) / 2 + laneShift * 0.4);
    } else if (fromRect.x > toRect.x + toRect.width + 12) {
      candXs.unshift((toRect.x + toRect.width + fromRect.x) / 2 + laneShift * 0.4);
    }
    if (toRect.y > fromRect.y + fromRect.height + 12) {
      candYs.unshift((fromRect.y + fromRect.height + toRect.y) / 2 + laneShift * 0.4);
    } else if (fromRect.y > toRect.y + toRect.height + 12) {
      candYs.unshift((toRect.y + toRect.height + fromRect.y) / 2 + laneShift * 0.4);
    }

    const candidates = [];
    const horizOverlap = Math.min(fromRect.x + fromRect.width, toRect.x + toRect.width) - Math.max(fromRect.x, toRect.x);
    const vertOverlap = Math.min(fromRect.y + fromRect.height, toRect.y + toRect.height) - Math.max(fromRect.y, toRect.y);

    // 1. Clean direct vertical connection (same column / same group adjacent cards)
    if (horizOverlap > 40) {
      const fSide = toRect.y >= fromRect.y ? "bottom" : "top";
      const tSide = toRect.y >= fromRect.y ? "top" : "bottom";
      const sharedX = (Math.max(fromRect.x, toRect.x) + Math.min(fromRect.x + fromRect.width, toRect.x + toRect.width)) / 2 + stubShift;
      const p1 = { x: sharedX, y: fSide === "bottom" ? fromRect.y + fromRect.height : fromRect.y };
      const p2 = { x: sharedX, y: tSide === "top" ? toRect.y : toRect.y + toRect.height };
      candidates.push(scoreCandidate([p1, p2]));
    }

    // 2. Clean direct horizontal connection (adjacent columns aligned vertically)
    if (vertOverlap > 36) {
      const fSide = toRect.x >= fromRect.x ? "right" : "left";
      const tSide = toRect.x >= fromRect.x ? "left" : "right";
      const sharedY = (Math.max(fromRect.y, toRect.y) + Math.min(fromRect.y + fromRect.height, toRect.y + toRect.height)) / 2 + stubShift;
      const p1 = { x: fSide === "right" ? fromRect.x + fromRect.width : fromRect.x, y: sharedY };
      const p2 = { x: tSide === "left" ? toRect.x : toRect.x + toRect.width, y: sharedY };
      candidates.push(scoreCandidate([p1, p2]));
    }

    // 3. Vertical-channel Z / C routes: exit left or right -> vertical corridor chX -> enter left or right
    const sidePairsH = [
      ["right", "left"],
      ["left", "right"],
      ["right", "right"],
      ["left", "left"],
    ];
    for (const [fs, ts] of sidePairsH) {
      const p1 = anchor(fromRect, fs, stubShift);
      const p2 = anchor(toRect, ts, stubShift);
      for (const chX of candXs) {
        if (fs === "right" && chX < p1.x + 12) continue;
        if (fs === "left" && chX > p1.x - 12) continue;
        if (ts === "left" && chX > p2.x - 12) continue;
        if (ts === "right" && chX < p2.x + 12) continue;
        candidates.push(scoreCandidate([p1, { x: chX, y: p1.y }, { x: chX, y: p2.y }, p2]));
      }
    }

    // 4. Horizontal-channel Z / U routes: exit top or bottom -> horizontal corridor chY -> enter top or bottom
    const sidePairsV = [
      ["bottom", "top"],
      ["top", "bottom"],
      ["bottom", "bottom"],
      ["top", "top"],
    ];
    for (const [fs, ts] of sidePairsV) {
      const p1 = anchor(fromRect, fs, stubShift);
      const p2 = anchor(toRect, ts, stubShift);
      for (const chY of candYs) {
        if (fs === "bottom" && chY < p1.y + 12) continue;
        if (fs === "top" && chY > p1.y - 12) continue;
        if (ts === "top" && chY > p2.y - 12) continue;
        if (ts === "bottom" && chY < p2.y + 12) continue;
        candidates.push(scoreCandidate([p1, { x: p1.x, y: chY }, { x: p2.x, y: chY }, p2]));
      }
    }

    // 5. Two-corridor dog-leg routes (exit left/right -> nearest vertical corridor -> horizontal corridor -> target vertical corridor -> enter target)
    //    Guarantees 0-collision clean routing even across packed multi-column grids!
    const hasZeroHit = candidates.some((c) => c.hits === 0);
    if (!hasZeroHit) {
      const pickNearest = (arr, refVal, isRight) => {
        const filtered = arr.filter((v) => (isRight ? v >= refVal + 10 : v <= refVal - 10));
        filtered.sort((a, b) => Math.abs(a - refVal) - Math.abs(b - refVal));
        return filtered.slice(0, 2);
      };
      for (const fs of ["right", "left"]) {
        const p1 = anchor(fromRect, fs, stubShift);
        const startXs = pickNearest(candXs, p1.x, fs === "right");
        for (const ts of ["left", "right"]) {
          const p2 = anchor(toRect, ts, stubShift);
          const endXs = pickNearest(candXs, p2.x, ts === "right");
          for (const sx of startXs) {
            for (const ex of endXs) {
              for (const hy of candYs) {
                candidates.push(scoreCandidate([
                  p1,
                  { x: sx, y: p1.y },
                  { x: sx, y: hy },
                  { x: ex, y: hy },
                  { x: ex, y: p2.y },
                  p2,
                ]));
              }
            }
          }
        }
      }
    }

    candidates.sort((a, b) => a.score - b.score);
    const best = candidates[0] || scoreCandidate([
      anchor(fromRect, "right", 0),
      anchor(toRect, "left", 0),
    ]);

    // Pick label position on the longest collision-free segment midpoint so labels NEVER cover card text!
    let bestLbl = { x: (best.pts[0].x + best.pts[best.pts.length - 1].x) / 2, y: (best.pts[0].y + best.pts[best.pts.length - 1].y) / 2, rank: -Infinity };
    for (let i = 0; i < best.pts.length - 1; i += 1) {
      const a = best.pts[i];
      const b = best.pts[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 12) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const lblRect = { x: mx - 46, y: my - 11, width: 92, height: 22 };
      const collidesAny = allRects.some((r) => _segmentIntersectsRect(lblRect.x, lblRect.y + 11, lblRect.x + lblRect.width, lblRect.y + 11, r, 2));
      const rank = (collidesAny ? -10000 : 0) + segLen;
      if (rank > bestLbl.rank) {
        bestLbl = { x: mx, y: my, rank };
      }
    }

    return {
      pathD: _polylineToRoundedSvgPath(best.pts, 14),
      points: best.pts,
      labelX: Math.round(bestLbl.x),
      labelY: Math.round(bestLbl.y),
      collisions: best.hits,
    };
  }

  function parseBirdseyeCanvasResponse(rawText, { fallbackMeta = {} } = {}) {
    const raw = String(rawText || "").trim();
    if (!raw) return null;

    const tryParseObj = (cand) => {
      if (!cand) return null;
      const attempts = [
        cand,
        repairJsonLatexEscapes(cand),
        repairJsonLatexEscapes(cand).replace(/,\s*([}\]])/g, "$1"),
      ];
      for (const s of attempts) {
        try {
          const obj = JSON.parse(s);
          if (obj && typeof obj === "object") return obj;
        } catch {}
      }
      return null;
    };

    let parsed = null;
    const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) parsed = tryParseObj(fenceMatch[1].trim());
    if (!parsed) {
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start >= 0 && end > start) {
        parsed = tryParseObj(raw.slice(start, end + 1));
      }
    }
    if (!parsed) parsed = tryParseObj(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const rawGroups = Array.isArray(parsed.groups) ? parsed.groups : [];
    const usedIds = new Set(["meta"]);
    const allocId = (preferred, prefix, idx) => {
      let base = String(preferred || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
      if (!base || usedIds.has(base)) base = `${prefix}${idx + 1}`;
      while (usedIds.has(base)) base += "_";
      usedIds.add(base);
      return base;
    };

    let cardSeq = 0;
    const groups = [];
    for (let gi = 0; gi < rawGroups.length && groups.length < BIRDSEYE_MAX_GROUPS; gi += 1) {
      const g = rawGroups[gi];
      if (!g || typeof g !== "object") continue;
      const gTitle = String(g.title || g.label || g.name || `模块 ${gi + 1}`).trim().slice(0, 60);
      const rawCards = Array.isArray(g.cards) ? g.cards : (Array.isArray(g.items) ? g.items : []);
      const cards = [];
      for (let ci = 0; ci < rawCards.length && cards.length < BIRDSEYE_MAX_CARDS_PER_GROUP; ci += 1) {
        const c = rawCards[ci];
        if (!c || typeof c !== "object") continue;
        const cTitle = String(c.title || c.heading || "").trim().slice(0, 80);
        const cBody = String(c.body || c.summary || c.content || c.text || "").trim().slice(0, 700);
        if (!cTitle && !cBody) continue;
        const pageNum = Math.max(1, Math.floor(Number(c.page || c.pageNumber || 1) || 1));
        cards.push({
          id: allocId(c.id, "c", cardSeq++),
          title: cTitle || `要点 ${ci + 1}`,
          body: cBody,
          page: pageNum,
          quote: String(c.quote || c.anchor || "").trim().slice(0, 260),
        });
      }
      if (!cards.length) continue;
      groups.push({
        id: allocId(g.id, "g", gi),
        title: gTitle,
        color: _normalizeBirdseyeColorCode(g.color, gi),
        cards,
      });
    }
    if (!groups.length) return null;

    const rawConcepts = Array.isArray(parsed.concepts) ? parsed.concepts : [];
    const concepts = [];
    for (let ki = 0; ki < rawConcepts.length && concepts.length < BIRDSEYE_MAX_CONCEPTS; ki += 1) {
      const k = rawConcepts[ki];
      if (!k || typeof k !== "object") continue;
      const kTitle = String(k.title || k.term || k.name || "").trim().slice(0, 80);
      const kBody = String(k.body || k.definition || k.summary || "").trim().slice(0, 420);
      if (!kTitle && !kBody) continue;
      concepts.push({
        id: allocId(k.id, "k", ki),
        title: kTitle || `概念 ${ki + 1}`,
        body: kBody,
        page: Math.max(1, Math.floor(Number(k.page || 1) || 1)),
        quote: String(k.quote || "").trim().slice(0, 240),
        linkTo: String(k.linkTo || k.target || "").trim(),
      });
    }

    const rawMeta = parsed.meta && typeof parsed.meta === "object" ? parsed.meta : {};
    const meta = {
      title: String(rawMeta.title || fallbackMeta.title || "文献鸟瞰").trim().slice(0, 220),
      authors: String(rawMeta.authors || fallbackMeta.authors || "").trim().slice(0, 220),
      affiliation: String(rawMeta.affiliation || "").trim().slice(0, 180),
      year: String(rawMeta.year || fallbackMeta.year || "").trim().slice(0, 24),
      venue: String(rawMeta.venue || fallbackMeta.venue || "").trim().slice(0, 140),
      tldr: String(rawMeta.tldr || rawMeta.summary || "").trim().slice(0, 420),
    };

    const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
    return computeBirdseyeCanvasLayout({
      meta,
      groups,
      concepts,
      edges: rawEdges,
    }, { preserveCustomCoords: false });
  }

  function _sanitizeBirdseyeSources(rawSources) {
    if (!Array.isArray(rawSources)) return [];
    const out = [];
    for (let i = 0; i < rawSources.length && out.length < MULTI_BIRDSEYE_MAX_ITEMS; i += 1) {
      const s = rawSources[i];
      if (!s || typeof s !== "object") continue;
      const idx = out.length + 1;
      const title = String(s.title || `文献 ${idx}`).trim().slice(0, 200);
      const shortLabel = String(s.shortLabel || title.slice(0, 22)).trim().slice(0, 48);
      out.push({
        index: idx,
        canonicalKey: String(s.canonicalKey || "").trim().slice(0, 80),
        itemKey: String(s.itemKey || "").trim().slice(0, 32),
        libraryID: Number.isFinite(Number(s.libraryID)) ? Number(s.libraryID) : 1,
        itemID: Number.isFinite(Number(s.itemID)) ? Number(s.itemID) : 0,
        attachmentID: Number.isFinite(Number(s.attachmentID)) ? Number(s.attachmentID) : null,
        attachmentKey: String(s.attachmentKey || "").trim().slice(0, 32),
        librarySegment: String(s.librarySegment || "library").trim().slice(0, 48) || "library",
        title,
        shortLabel,
        authors: String(s.authors || "").trim().slice(0, 140),
        year: String(s.year || "").trim().slice(0, 16),
        venue: String(s.venue || "").trim().slice(0, 120),
      });
    }
    return out;
  }

  function _normalizeCardPaperIndex(rawIndex, maxPaperCount) {
    const n = Math.floor(Number(rawIndex));
    if (!Number.isFinite(n) || n <= 0) return 0;
    if (maxPaperCount > 0 && n > maxPaperCount) return 0;
    return n;
  }

  function _normalizeCardPaperIndices(rawArr, primaryIdx, maxPaperCount) {
    const set = new Set();
    if (primaryIdx > 0) set.add(primaryIdx);
    if (Array.isArray(rawArr)) {
      for (const v of rawArr) {
        const n = _normalizeCardPaperIndex(v, maxPaperCount);
        if (n > 0) set.add(n);
      }
    }
    return [...set].sort((a, b) => a - b).slice(0, MULTI_BIRDSEYE_MAX_ITEMS);
  }

  function sanitizeBirdseyeForStorage(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.groups) || !raw.groups.length) return null;
    const cleanNum = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : undefined);
    const sources = _sanitizeBirdseyeSources(raw.sources);
    const isMulti = raw.kind === "multi" || sources.length >= 2;
    const maxPaperCount = sources.length;
    const rawMeta = raw.meta && typeof raw.meta === "object" ? raw.meta : {};
    const meta = {
      title: String(rawMeta.title || "").slice(0, 220),
      authors: String(rawMeta.authors || "").slice(0, 220),
      affiliation: String(rawMeta.affiliation || "").slice(0, 180),
      year: String(rawMeta.year || "").slice(0, 24),
      venue: String(rawMeta.venue || "").slice(0, 140),
      tldr: String(rawMeta.tldr || "").slice(0, 420),
    };
    if (cleanNum(rawMeta.x) !== undefined) meta.x = cleanNum(rawMeta.x);
    if (cleanNum(rawMeta.y) !== undefined) meta.y = cleanNum(rawMeta.y);

    const groups = raw.groups.slice(0, BIRDSEYE_MAX_GROUPS).map((g, gi) => {
      if (!g || typeof g !== "object") return null;
      const cards = (Array.isArray(g.cards) ? g.cards : []).slice(0, BIRDSEYE_MAX_CARDS_PER_GROUP).map((c, ci) => {
        if (!c || typeof c !== "object") return null;
        const outC = {
          id: String(c.id || `c_${gi}_${ci}`).slice(0, 40),
          title: String(c.title || "").slice(0, 80),
          body: String(c.body || "").slice(0, 700),
          page: Math.max(1, Math.floor(Number(c.page) || 1)),
          quote: String(c.quote || "").slice(0, 260),
        };
        if (isMulti) {
          const pIdx = _normalizeCardPaperIndex(c.paperIndex, maxPaperCount);
          outC.paperIndex = pIdx;
          const pList = _normalizeCardPaperIndices(c.paperIndices, pIdx, maxPaperCount);
          if (pList.length) outC.paperIndices = pList;
        }
        if (cleanNum(c.x) !== undefined) outC.x = cleanNum(c.x);
        if (cleanNum(c.y) !== undefined) outC.y = cleanNum(c.y);
        if (cleanNum(c.width) !== undefined) outC.width = cleanNum(c.width);
        return outC;
      }).filter(Boolean);
      if (!cards.length) return null;
      const outG = {
        id: String(g.id || `g_${gi}`).slice(0, 40),
        title: String(g.title || "").slice(0, 60),
        color: _normalizeBirdseyeColorCode(g.color, gi),
        cards,
      };
      if (cleanNum(g.x) !== undefined) outG.x = cleanNum(g.x);
      if (cleanNum(g.y) !== undefined) outG.y = cleanNum(g.y);
      return outG;
    }).filter(Boolean);
    if (!groups.length) return null;

    const concepts = (Array.isArray(raw.concepts) ? raw.concepts : []).slice(0, BIRDSEYE_MAX_CONCEPTS).map((k, ki) => {
      if (!k || typeof k !== "object") return null;
      const outK = {
        id: String(k.id || `k_${ki}`).slice(0, 40),
        title: String(k.title || "").slice(0, 80),
        body: String(k.body || "").slice(0, 420),
        page: Math.max(1, Math.floor(Number(k.page) || 1)),
        quote: String(k.quote || "").slice(0, 240),
        linkTo: String(k.linkTo || "").slice(0, 40),
      };
      if (isMulti) {
        const pIdx = _normalizeCardPaperIndex(k.paperIndex, maxPaperCount);
        outK.paperIndex = pIdx;
        const pList = _normalizeCardPaperIndices(k.paperIndices, pIdx, maxPaperCount);
        if (pList.length) outK.paperIndices = pList;
      }
      if (cleanNum(k.x) !== undefined) outK.x = cleanNum(k.x);
      if (cleanNum(k.y) !== undefined) outK.y = cleanNum(k.y);
      return outK;
    }).filter(Boolean);

    const edges = (Array.isArray(raw.edges) ? raw.edges : []).slice(0, BIRDSEYE_MAX_EDGES).map((e) => {
      if (!e || typeof e !== "object") return null;
      return {
        from: String(e.from || e.fromNode || "").slice(0, 40),
        to: String(e.to || e.toNode || "").slice(0, 40),
        label: String(e.label || "").slice(0, 24),
      };
    }).filter((e) => e && e.from && e.to);

    const laid = computeBirdseyeCanvasLayout(
      isMulti ? { kind: "multi", sources, meta, groups, concepts, edges } : { meta, groups, concepts, edges },
      { preserveCustomCoords: true }
    );
    const out = {
      ...laid,
      model: String(raw.model || "").slice(0, 80),
      modeLabel: String(raw.modeLabel || "").slice(0, 40),
      attachmentID: Number.isFinite(Number(raw.attachmentID)) ? Number(raw.attachmentID) : null,
      attachmentKey: String(raw.attachmentKey || "").slice(0, 32),
      canvasAttachmentKey: String(raw.canvasAttachmentKey || "").slice(0, 32),
      generatedAt: Number(raw.generatedAt || 0) || Date.now(),
    };
    if (isMulti) {
      out.kind = "multi";
      out.sources = sources;
      if (raw.multiKey) out.multiKey = String(raw.multiKey).slice(0, 320);
    }
    return out;
  }

  function buildMultiBirdseyeCanvasPrompt({ papers = [], focus = "", maxGroups = 6 } = {}) {
    const list = (Array.isArray(papers) ? papers : []).slice(0, MULTI_BIRDSEYE_MAX_ITEMS);
    const cap = Math.max(4, Math.min(BIRDSEYE_MAX_GROUPS, Number(maxGroups) || 6));
    const paperLines = list.map((p, idx) => {
      const n = idx + 1;
      const metaBits = [p.shortLabel, p.year, p.venue].filter(Boolean).join(" · ");
      return `- [文献${n}] ${p.title || `文献 ${n}`}${metaBits ? ` (${metaBits})` : ""}`;
    }).join("\n");
    const focusLine = String(focus || "").trim() ? `用户特别关注的对比焦点：${String(focus).trim()}` : "";

    return [
      `你是资深科研文献综述与对比白板架构师。请通读上方提供的 ${list.length} 篇论文材料（每篇以 [文献1]~[文献${list.length}] 编号，正文含页码标记），构建一张高密度、结构化的「多篇联合鸟瞰对比画布」。`,
      paperLines ? `本次参与对比的文献列表：\n${paperLines}` : "",
      focusLine,
      `请按横向对比维度拆分为 4~${cap} 个彩色分组（groups），推荐结构（可依主题微调）：`,
      "  - 分组 1：研究问题与切入点对比",
      "  - 分组 2：核心方法与技术路线对比",
      "  - 分组 3：实验设置、数据集与关键指标对比",
      "  - 分组 4：核心结论、优势与局限对比",
      "  - 分组 5：跨篇共识、分歧与未来研究空白（可含综合卡片）",
      `每个分组放 2~${BIRDSEYE_MAX_CARDS_PER_GROUP} 张精炼卡片（cards），尽量覆盖所有 ${list.length} 篇论文；单篇支撑卡填写对应 \`paperIndex\`（1~${list.length} 整数）和 \`page\`（该论文页码）及 \`quote\`（该页 6~16 词原样纯文本锚点）；跨多篇总结/空白卡将 \`paperIndex\` 设为 0，并在 \`paperIndices\` 列出涉及的文献编号数组（如 \`[1, 2, 3]\`）。`,
      "在 `concepts` 放 2~4 个跨篇共用的关键基准/核心指标/代表概念，用 `linkTo` 指向最相关卡片；在 `edges` 补充 2~6 条跨卡片有向对比连线（`label` 简短，如 `改进自` / `优于` / `互补` / `分歧` / `共同空白`）。",
      "严格要求：",
      "1. 仅输出合法 JSON 对象，禁止在 JSON 外附加任何文字或说明。",
      "2. 卡片正文（body）用精炼简体中文，可含标准 LaTeX 公式 `$...$` 与分点 `- `，每卡 40~160 字，重点突出跨篇差异与量化对比。",
      "3. 分组 `color` 从 `\"1\"` / `\"2\"` / `\"4\"` / `\"5\"` / `\"6\"` / `\"3\"` 中依次选取。",
      "4. JSON 结构严格如下：",
      "{",
      '  "meta": { "title": "多篇对比主题标题（简洁，30字内）", "tldr": "2-3句概括这批论文的演进主线、核心分歧与共同空白" },',
      '  "groups": [',
      "    {",
      '      "id": "g1",',
      '      "title": "1. 研究问题与切入点对比",',
      '      "color": "1",',
      '      "cards": [',
      '        { "id": "c1", "title": "卡片标题", "body": "精炼中文要点", "paperIndex": 1, "paperIndices": [1], "page": 2, "quote": "verbatim phrase from paper 1" },',
      '        { "id": "c2", "title": "跨篇空白", "body": "综合多篇得出的共同局限", "paperIndex": 0, "paperIndices": [1, 2], "page": 1, "quote": "" }',
      "      ]",
      "    }",
      "  ],",
      '  "concepts": [',
      '    { "id": "k1", "title": "共用基准/关键指标", "body": "简要说明其在各篇中的作用", "paperIndex": 1, "page": 4, "quote": "verbatim phrase", "linkTo": "c1" }',
      "  ],",
      '  "edges": [',
      '    { "from": "c1", "to": "c2", "label": "改进自" }',
      "  ]",
      "}",
    ].filter(Boolean).join("\n");
  }

  function parseMultiBirdseyeCanvasResponse(rawText, { papers = [] } = {}) {
    const raw = String(rawText || "").trim();
    if (!raw) return null;

    const tryParseObj = (cand) => {
      if (!cand) return null;
      const attempts = [
        cand,
        repairJsonLatexEscapes(cand),
        repairJsonLatexEscapes(cand).replace(/,\s*([}\]])/g, "$1"),
      ];
      for (const s of attempts) {
        try {
          const obj = JSON.parse(s);
          if (obj && typeof obj === "object") return obj;
        } catch {}
      }
      return null;
    };

    let parsed = null;
    const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch) parsed = tryParseObj(fenceMatch[1].trim());
    if (!parsed) {
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start >= 0 && end > start) parsed = tryParseObj(raw.slice(start, end + 1));
    }
    if (!parsed) parsed = tryParseObj(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const sources = _sanitizeBirdseyeSources(papers);
    const maxPaperCount = sources.length;
    const rawGroups = Array.isArray(parsed.groups) ? parsed.groups : [];
    const usedIds = new Set(["meta"]);
    const allocId = (preferred, prefix, idx) => {
      let base = String(preferred || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
      if (!base || usedIds.has(base)) base = `${prefix}${idx + 1}`;
      while (usedIds.has(base)) base += "_";
      usedIds.add(base);
      return base;
    };

    let cardSeq = 0;
    const groups = [];
    for (let gi = 0; gi < rawGroups.length && groups.length < BIRDSEYE_MAX_GROUPS; gi += 1) {
      const g = rawGroups[gi];
      if (!g || typeof g !== "object") continue;
      const gTitle = String(g.title || g.label || g.name || `对比维度 ${gi + 1}`).trim().slice(0, 60);
      const rawCards = Array.isArray(g.cards) ? g.cards : (Array.isArray(g.items) ? g.items : []);
      const cards = [];
      for (let ci = 0; ci < rawCards.length && cards.length < BIRDSEYE_MAX_CARDS_PER_GROUP; ci += 1) {
        const c = rawCards[ci];
        if (!c || typeof c !== "object") continue;
        const cTitle = String(c.title || c.heading || "").trim().slice(0, 80);
        const cBody = String(c.body || c.summary || c.content || c.text || "").trim().slice(0, 700);
        if (!cTitle && !cBody) continue;
        const pIdx = _normalizeCardPaperIndex(c.paperIndex != null ? c.paperIndex : c.paper, maxPaperCount);
        const pList = _normalizeCardPaperIndices(c.paperIndices || c.papers, pIdx, maxPaperCount);
        const pageNum = Math.max(1, Math.floor(Number(c.page || c.pageNumber || 1) || 1));
        cards.push({
          id: allocId(c.id, "c", cardSeq++),
          title: cTitle || `对比要点 ${ci + 1}`,
          body: cBody,
          paperIndex: pIdx,
          paperIndices: pList,
          page: pageNum,
          quote: String(c.quote || c.anchor || "").trim().slice(0, 260),
        });
      }
      if (!cards.length) continue;
      groups.push({
        id: allocId(g.id, "g", gi),
        title: gTitle,
        color: _normalizeBirdseyeColorCode(g.color, gi),
        cards,
      });
    }
    if (!groups.length) return null;

    const rawConcepts = Array.isArray(parsed.concepts) ? parsed.concepts : [];
    const concepts = [];
    for (let ki = 0; ki < rawConcepts.length && concepts.length < BIRDSEYE_MAX_CONCEPTS; ki += 1) {
      const k = rawConcepts[ki];
      if (!k || typeof k !== "object") continue;
      const kTitle = String(k.title || k.term || k.name || "").trim().slice(0, 80);
      const kBody = String(k.body || k.definition || k.summary || "").trim().slice(0, 420);
      if (!kTitle && !kBody) continue;
      const pIdx = _normalizeCardPaperIndex(k.paperIndex != null ? k.paperIndex : k.paper, maxPaperCount);
      const pList = _normalizeCardPaperIndices(k.paperIndices || k.papers, pIdx, maxPaperCount);
      concepts.push({
        id: allocId(k.id, "k", ki),
        title: kTitle || `概念 ${ki + 1}`,
        body: kBody,
        paperIndex: pIdx,
        paperIndices: pList,
        page: Math.max(1, Math.floor(Number(k.page || 1) || 1)),
        quote: String(k.quote || "").trim().slice(0, 240),
        linkTo: String(k.linkTo || k.target || "").trim(),
      });
    }

    const rawMeta = parsed.meta && typeof parsed.meta === "object" ? parsed.meta : {};
    const defaultTitle = sources.length
      ? `多篇对比鸟瞰（${sources.length} 篇）`
      : "多篇联合鸟瞰对比";
    const yearSpan = sources.map((s) => s.year).filter(Boolean).sort();
    const yearSummary = yearSpan.length >= 2 && yearSpan[0] !== yearSpan[yearSpan.length - 1]
      ? `${yearSpan[0]}–${yearSpan[yearSpan.length - 1]}`
      : (yearSpan[0] || "");
    const meta = {
      title: String(rawMeta.title || defaultTitle).trim().slice(0, 220),
      authors: sources.map((s) => `${formatBirdseyePaperCircle(s.index)} ${s.shortLabel}`).join(" · ").slice(0, 220),
      affiliation: "",
      year: yearSummary,
      venue: sources.length ? `共 ${sources.length} 篇联合对比` : "",
      tldr: String(rawMeta.tldr || rawMeta.summary || "").trim().slice(0, 420),
    };

    const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
    const multiKey = buildMultiBirdseyeKey(sources.map((s) => s.canonicalKey));
    return computeBirdseyeCanvasLayout({
      kind: "multi",
      multiKey,
      sources,
      meta,
      groups,
      concepts,
      edges: rawEdges,
    }, { preserveCustomCoords: false });
  }

  function sanitizeSafeFilename(rawName, fallback = "birdseye") {
    const clean = String(rawName || "")
      .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 72);
    return clean || fallback;
  }

  function buildZoteroOpenPdfUrl(attachmentKey, page = 1, { librarySegment = "library", annotationKey = "" } = {}) {
    const key = String(attachmentKey || "").trim();
    if (!key) return "";
    const p = Math.max(1, Math.floor(Number(page) || 1));
    const seg = String(librarySegment || "library").trim() || "library";
    let url = `zotero://open-pdf/${seg}/items/${encodeURIComponent(key)}?page=${p}`;
    if (annotationKey) url += `&annotation=${encodeURIComponent(String(annotationKey).trim())}`;
    return url;
  }

  function buildObsidianOpenUri({ vaultPath = "", vaultName = "", fileRelPath = "" } = {}) {
    let vName = String(vaultName || "").trim();
    if (!vName && vaultPath) {
      const normalized = String(vaultPath).trim().replace(/[\\/]+$/, "");
      const parts = normalized.split(/[\\/]/).filter(Boolean);
      vName = parts.length ? parts[parts.length - 1] : "";
    }
    const rel = String(fileRelPath || "").trim().replace(/\\/g, "/").replace(/^\/+/, "");
    if (!vName || !rel) return "";
    return `obsidian://open?vault=${encodeURIComponent(vName)}&file=${encodeURIComponent(rel)}`;
  }

  function _resolveCardSourceRef(birdseye, card, { attachmentKey = "", librarySegment = "library" } = {}) {
    const isMulti = birdseye && (birdseye.kind === "multi" || (Array.isArray(birdseye.sources) && birdseye.sources.length >= 2));
    const page = Math.max(1, Math.floor(Number(card && card.page) || 1));
    if (!isMulti) {
      const attKey = String(attachmentKey || (birdseye && birdseye.attachmentKey) || "").trim();
      const url = attKey ? buildZoteroOpenPdfUrl(attKey, page, { librarySegment }) : "";
      return { isMulti: false, source: null, page, url, badgeText: `P${page}` };
    }
    const sources = Array.isArray(birdseye.sources) ? birdseye.sources : [];
    const pIdx = Math.floor(Number(card && card.paperIndex) || 0);
    const src = pIdx >= 1 ? (sources[pIdx - 1] || null) : null;
    if (src) {
      const sAtt = String(src.attachmentKey || "").trim();
      const sLib = String(src.librarySegment || librarySegment || "library").trim() || "library";
      const url = sAtt ? buildZoteroOpenPdfUrl(sAtt, page, { librarySegment: sLib }) : "";
      const circle = formatBirdseyePaperCircle(pIdx);
      const badgeText = `${circle} ${src.shortLabel || `文献${pIdx}`} · P${page}`;
      return { isMulti: true, source: src, page, url, badgeText };
    }
    const indices = Array.isArray(card && card.paperIndices) && card.paperIndices.length
      ? card.paperIndices.map((i) => formatBirdseyePaperCircle(i)).join("")
      : "综合";
    return { isMulti: true, source: null, page, url: "", badgeText: `跨篇 ${indices}` };
  }

  function exportBirdseyeToObsidianCanvasJson(birdseye, { attachmentKey = "", librarySegment = "library" } = {}) {
    if (!birdseye || typeof birdseye !== "object") return { nodes: [], edges: [] };
    const laid = computeBirdseyeCanvasLayout(birdseye, { preserveCustomCoords: true });
    const isMulti = laid.kind === "multi" || (Array.isArray(laid.sources) && laid.sources.length >= 2);
    const attKey = String(attachmentKey || laid.attachmentKey || "").trim();
    const nodes = [];

    // 1. Paper / Multi-paper meta node
    const m = laid.meta || {};
    const metaLines = [isMulti ? `**对比主题**：${m.title || "多篇联合鸟瞰对比"}` : `**论文标题**：${m.title || "文献鸟瞰"}`];
    if (isMulti && Array.isArray(laid.sources) && laid.sources.length) {
      metaLines.push("", "**对比文献**：");
      for (const s of laid.sources) {
        const sUrl = s.attachmentKey ? buildZoteroOpenPdfUrl(s.attachmentKey, 1, { librarySegment: s.librarySegment || librarySegment }) : "";
        const label = `${formatBirdseyePaperCircle(s.index)} ${s.title}${s.year ? ` (${s.year})` : ""}`;
        metaLines.push(sUrl ? `- [${label}](${sUrl})` : `- ${label}`);
      }
    } else {
      if (m.authors) metaLines.push(`**作者**：${m.authors}`);
      if (m.affiliation) metaLines.push(`**机构**：${m.affiliation}`);
      if (m.year || m.venue) metaLines.push(`**来源**：${[m.year, m.venue].filter(Boolean).join(" · ")}`);
    }
    if (m.tldr) metaLines.push("", m.tldr);
    if (!isMulti && attKey) {
      const pdfUrl = buildZoteroOpenPdfUrl(attKey, 1, { librarySegment });
      metaLines.push("", `[📄 在 Zotero 中打开 PDF 原文](${pdfUrl})`);
    }
    nodes.push({
      id: "meta",
      type: "text",
      x: m.x,
      y: m.y,
      width: m.width,
      height: m.height,
      color: "6",
      text: metaLines.join("\n"),
    });

    // 2. Group nodes + child card nodes
    for (const g of laid.groups || []) {
      nodes.push({
        id: g.id,
        type: "group",
        label: g.title,
        x: g.x,
        y: g.y,
        width: g.width,
        height: g.height,
        color: g.color || "1",
      });
      for (const c of g.cards || []) {
        const ref = _resolveCardSourceRef(laid, c, { attachmentKey: attKey, librarySegment });
        const jumpSuffix = ref.url ? ` [↗ ${ref.badgeText}](${ref.url})` : ` [${ref.badgeText}]`;
        const cardText = `### ${c.title}\n\n${c.body || ""}${jumpSuffix}`;
        nodes.push({
          id: c.id,
          type: "text",
          x: c.x,
          y: c.y,
          width: c.width,
          height: c.height,
          text: cardText,
        });
      }
    }

    // 3. Side concept nodes
    for (const k of laid.concepts || []) {
      const ref = _resolveCardSourceRef(laid, k, { attachmentKey: attKey, librarySegment });
      const jumpSuffix = ref.url ? ` [↗ ${ref.badgeText}](${ref.url})` : ` [${ref.badgeText}]`;
      nodes.push({
        id: k.id,
        type: "text",
        x: k.x,
        y: k.y,
        width: k.width,
        height: k.height,
        color: "3",
        text: `**${k.title}**\n\n${k.body || ""}${jumpSuffix}`,
      });
    }

    // 4. Edges
    const edges = (laid.edges || []).map((e, idx) => {
      const out = {
        id: e.id || `e_${idx + 1}`,
        fromNode: e.from,
        fromSide: e.fromSide || "right",
        toNode: e.to,
        toSide: e.toSide || "left",
      };
      if (e.label) out.label = e.label;
      return out;
    });

    return { nodes, edges };
  }

  function buildBirdseyeMarkdown(birdseye, { attachmentKey = "", librarySegment = "library", includeYaml = true } = {}) {
    if (!birdseye || typeof birdseye !== "object") return "";
    const isMulti = birdseye.kind === "multi" || (Array.isArray(birdseye.sources) && birdseye.sources.length >= 2);
    const m = birdseye.meta || {};
    const attKey = String(attachmentKey || birdseye.attachmentKey || "").trim();
    const lines = [];
    if (includeYaml) {
      const safeTitle = String(m.title || (isMulti ? "多篇联合鸟瞰对比" : "文献鸟瞰")).replace(/"/g, '\\"');
      const created = new Date(Number(birdseye.generatedAt) || Date.now()).toISOString().slice(0, 10);
      lines.push("---");
      lines.push(`title: "${safeTitle}"`);
      lines.push(`type: ${isMulti ? "multi-literature-birdseye" : "literature-birdseye"}`);
      if (m.year) lines.push(`year: "${String(m.year).replace(/"/g, '\\"')}"`);
      if (isMulti && Array.isArray(birdseye.sources)) lines.push(`paper_count: ${birdseye.sources.length}`);
      lines.push("tags:");
      lines.push(isMulti ? "  - 明识多篇文献鸟瞰" : "  - 明识文献鸟瞰");
      lines.push(`created: ${created}`);
      lines.push("---", "");
    }
    lines.push(`# ${m.title || (isMulti ? "多篇联合鸟瞰对比" : "文献鸟瞰")}`, "");
    if (isMulti && Array.isArray(birdseye.sources) && birdseye.sources.length) {
      lines.push("## 对比文献清单", "");
      for (const s of birdseye.sources) {
        const sUrl = s.attachmentKey ? buildZoteroOpenPdfUrl(s.attachmentKey, 1, { librarySegment: s.librarySegment || librarySegment }) : "";
        const metaTxt = [s.authors, s.year, s.venue].filter(Boolean).join(" · ");
        lines.push(`- **${formatBirdseyePaperCircle(s.index)} ${s.title}**${metaTxt ? `（${metaTxt}）` : ""}${sUrl ? ` — [打开 PDF](${sUrl})` : ""}`);
      }
    } else {
      if (m.authors) lines.push(`- **作者**：${m.authors}`);
      if (m.affiliation) lines.push(`- **机构**：${m.affiliation}`);
      if (m.year || m.venue) lines.push(`- **来源**：${[m.year, m.venue].filter(Boolean).join(" · ")}`);
      if (attKey) {
        lines.push(`- **Zotero 原文**：[打开 PDF](${buildZoteroOpenPdfUrl(attKey, 1, { librarySegment })})`);
      }
    }
    if (m.tldr) {
      lines.push("", `> **核心速览**：${m.tldr}`);
    }
    lines.push("");

    for (const g of birdseye.groups || []) {
      lines.push(`## ${g.title}`, "");
      for (const c of g.cards || []) {
        const refInfo = _resolveCardSourceRef(birdseye, c, { attachmentKey: attKey, librarySegment });
        const ref = refInfo.url ? ` ([↗ ${refInfo.badgeText}](${refInfo.url}))` : ` [${refInfo.badgeText}]`;
        lines.push(`### ${c.title}${ref}`, "", c.body || "", "");
      }
    }

    if (Array.isArray(birdseye.concepts) && birdseye.concepts.length) {
      lines.push("## 关键术语与概念", "");
      for (const k of birdseye.concepts) {
        const refInfo = _resolveCardSourceRef(birdseye, k, { attachmentKey: attKey, librarySegment });
        const ref = refInfo.url ? ` ([↗ ${refInfo.badgeText}](${refInfo.url}))` : ` [${refInfo.badgeText}]`;
        lines.push(`- **${k.title}**${ref}：${k.body || ""}`);
      }
      lines.push("");
    }
    return lines.join("\n").trim();
  }

  function buildBirdseyeNoteHtml(birdseye) {
    if (!birdseye || typeof birdseye !== "object") return "";
    const isMulti = birdseye.kind === "multi" || (Array.isArray(birdseye.sources) && birdseye.sources.length >= 2);
    const m = birdseye.meta || {};
    const parts = [
      `<h1>${isMulti ? "明识多篇文献对比鸟瞰" : "明识文献鸟瞰"} · ${escapeHtml(m.title || "未命名文献")}</h1>`,
    ];
    if (isMulti && Array.isArray(birdseye.sources) && birdseye.sources.length) {
      parts.push("<h2>对比文献</h2><ul>");
      for (const s of birdseye.sources) {
        const metaTxt = [s.authors, s.year, s.venue].filter(Boolean).join(" · ");
        parts.push(`<li><strong>${escapeHtml(formatBirdseyePaperCircle(s.index))} ${escapeHtml(s.title)}</strong>${metaTxt ? `（${escapeHtml(metaTxt)}）` : ""}</li>`);
      }
      parts.push("</ul>");
    } else {
      const metaBits = [m.authors, m.year, m.venue].filter(Boolean);
      if (metaBits.length) {
        parts.push(`<p><em>${escapeHtml(metaBits.join(" · "))}</em></p>`);
      }
    }
    if (m.tldr) {
      parts.push(`<blockquote>${renderMarkdownToHtml(normalizeBareMathInText(m.tldr))}</blockquote>`);
    }
    for (const g of birdseye.groups || []) {
      parts.push(`<h2>${escapeHtml(g.title)}</h2>`);
      for (const c of g.cards || []) {
        const refInfo = _resolveCardSourceRef(birdseye, c);
        parts.push(`<h3>${escapeHtml(c.title)} <small>[${escapeHtml(refInfo.badgeText)}]</small></h3>`);
        parts.push(renderMarkdownToHtml(normalizeBareMathInText(c.body || "")));
      }
    }
    if (Array.isArray(birdseye.concepts) && birdseye.concepts.length) {
      parts.push("<h2>关键术语与概念</h2><ul>");
      for (const k of birdseye.concepts) {
        const refInfo = _resolveCardSourceRef(birdseye, k);
        parts.push(`<li><strong>${escapeHtml(k.title)}</strong> [${escapeHtml(refInfo.badgeText)}]：${renderMarkdownToHtml(normalizeBareMathInText(k.body || ""))}</li>`);
      }
      parts.push("</ul>");
    }
    return parts.join("\n");
  }

  function buildBirdseyeCardAskPrompt(card, groupTitle = "", { sources = null } = {}) {
    if (!card || typeof card !== "object") return "请详细解释这个要点。";
    const gPart = groupTitle ? `（所属模块：${groupTitle}）` : "";
    const isMulti = Array.isArray(sources) && sources.length >= 2;
    if (isMulti) {
      const pIdx = Math.floor(Number(card.paperIndex) || 0);
      const src = pIdx >= 1 ? sources[pIdx - 1] : null;
      const srcPart = src
        ? `（对应 [文献${pIdx}]《${src.title}》，第 ${card.page || 1} 页）`
        : (Array.isArray(card.paperIndices) && card.paperIndices.length
          ? `（涉及文献 ${card.paperIndices.map((i) => `[文献${i}]`).join("、")}）`
          : "");
      const quotePart = card.quote ? `\n原文锚点：「${card.quote}」` : "";
      return `请结合这批对比文献原文，进一步深入分析「${card.title || "该对比要点"}」${gPart}${srcPart}：\n当前对比卡片内容：${card.body || ""}${quotePart}\n请展开跨篇差异、实验数据支撑与方法优劣，并标注 [文献# P页码]。`;
    }
    const pPart = card.page ? `，对应第 ${card.page} 页` : "";
    const quotePart = card.quote ? `\n原文锚点：「${card.quote}」` : "";
    return `请结合论文原文，进一步深入讲解「${card.title || "该要点"}」${gPart}${pPart}：\n当前鸟瞰要点：${card.body || ""}${quotePart}\n请补充原文的详细推导、前提条件或实验支撑，并标注页码 [P页码]。`;
  }

  // ==================== v0.10.0 PDF Interactive Region Screenshot (Multimodal Chart & Formula Q&A) ====================
  const REGION_CROP_PRESETS = [
    {
      id: "explain_chart",
      label: "解读图表",
      prompt: "请仔细观察这张 PDF 截图中的图表或插图，并结合同页正文上下文，按以下要点用简体中文清晰解读：\n1. 图中横纵坐标、图例、子图结构与实验变量分别代表什么；\n2. 关键曲线/柱状/数据趋势与最重要对比结论是什么；\n3. 作者借此图证明的核心观点或潜在局限。",
    },
    {
      id: "explain_formula",
      label: "拆解公式",
      prompt: "请仔细识别这张 PDF 截图中的数学公式或算法推导，并结合同页正文上下文用简体中文拆解：\n1. 用标准 LaTeX 完整准确还原截图中的公式；\n2. 逐个解释每个符号、下标和参数的物理/数学含义；\n3. 说明公式的直觉、适用前提以及它在论文方法中的作用。",
    },
    {
      id: "extract_table",
      label: "提取数据",
      prompt: "请准确识别这张 PDF 截图中的表格或图表数值，先输出结构整齐的 Markdown 表格（保留关键指标、加粗最优值与单位），再用 2–3 条简明要点总结最核心的数值对比规律。",
    },
  ];

  function computeRegionCropRect(selectionRect, canvasRect, canvasPixels, { maxEdge = 1560, minSize = 12 } = {}) {
    if (!selectionRect || !canvasRect || !canvasPixels) return null;
    const cwCss = Number(canvasRect.width) || 0;
    const chCss = Number(canvasRect.height) || 0;
    const cwPx = Number(canvasPixels.width) || 0;
    const chPx = Number(canvasPixels.height) || 0;
    if (!(cwCss > 1) || !(chCss > 1) || !(cwPx > 1) || !(chPx > 1)) return null;

    const selL = Number(selectionRect.left) || 0;
    const selT = Number(selectionRect.top) || 0;
    const selR = selL + Math.max(0, Number(selectionRect.width) || 0);
    const selB = selT + Math.max(0, Number(selectionRect.height) || 0);

    const canL = Number(canvasRect.left) || 0;
    const canT = Number(canvasRect.top) || 0;
    const canR = canL + cwCss;
    const canB = canT + chCss;

    const ixL = Math.max(selL, canL);
    const ixT = Math.max(selT, canT);
    const ixR = Math.min(selR, canR);
    const ixB = Math.min(selB, canB);
    const ixW = ixR - ixL;
    const ixH = ixB - ixT;
    if (ixW < minSize || ixH < minSize) return null;

    const scaleX = cwPx / cwCss;
    const scaleY = chPx / chCss;
    const sx = Math.max(0, Math.min(cwPx - 1, Math.floor((ixL - canL) * scaleX)));
    const sy = Math.max(0, Math.min(chPx - 1, Math.floor((ixT - canT) * scaleY)));
    const sw = Math.max(1, Math.min(cwPx - sx, Math.ceil(ixW * scaleX)));
    const sh = Math.max(1, Math.min(chPx - sy, Math.ceil(ixH * scaleY)));
    if (sw < minSize || sh < minSize) return null;

    const cap = Math.max(256, Number(maxEdge) || 1560);
    const ratio = Math.min(1, cap / Math.max(sw, sh));
    const dw = Math.max(1, Math.round(sw * ratio));
    const dh = Math.max(1, Math.round(sh * ratio));
    return {
      sx,
      sy,
      sw,
      sh,
      dw,
      dh,
      cssLeft: ixL - selL,
      cssTop: ixT - selT,
      cssWidth: ixW,
      cssHeight: ixH,
    };
  }

  function buildRegionScreenshotPrompt(presetId, { pageNumber = 0, customQuestion = "" } = {}) {
    const pNum = Math.max(0, Math.floor(Number(pageNumber) || 0));
    const pagePrefix = pNum > 0 ? `第 ${pNum} 页` : "当前页";
    const custom = String(customQuestion || "").trim();
    if (custom) {
      return {
        presetId: "custom",
        label: "截图提问",
        displayQuestion: `【截图提问】${pagePrefix}：${custom.length > 48 ? `${custom.slice(0, 48)}…` : custom}`,
        prompt: `${pNum > 0 ? `（截图来自论文第 ${pNum} 页，请优先结合图片内容与同页文字回答）\n` : ""}${custom}`,
      };
    }
    const preset = REGION_CROP_PRESETS.find((p) => p.id === presetId) || REGION_CROP_PRESETS[0];
    return {
      presetId: preset.id,
      label: preset.label,
      displayQuestion: `【${preset.label}】${pagePrefix}划框截图`,
      prompt: `${pNum > 0 ? `（截图来自论文第 ${pNum} 页，请优先以截图视觉细节为准并结合同页正文作答）\n` : ""}${preset.prompt}`,
    };
  }

  function parseObsidianCanvasToBirdseye(canvasObjOrJson, { fallbackMeta = {} } = {}) {
    let obj = null;
    if (typeof canvasObjOrJson === "string") {
      try { obj = JSON.parse(canvasObjOrJson); } catch { return null; }
    } else if (canvasObjOrJson && typeof canvasObjOrJson === "object") {
      obj = canvasObjOrJson;
    }
    if (!obj || typeof obj !== "object") return null;

    // 1. Prefer lossless embedded MingSeek snapshot when present (e.g. synced Zotero .canvas attachment)
    if (obj._mingseek && obj._mingseek.birdseye && typeof obj._mingseek.birdseye === "object") {
      const restored = sanitizeBirdseyeForStorage(obj._mingseek.birdseye);
      if (restored && Array.isArray(restored.groups) && restored.groups.length) {
        return restored;
      }
    }

    // 2. Fallback: reconstruct cleanly from pure Obsidian JSON Canvas 1.0 { nodes, edges }
    const nodes = Array.isArray(obj.nodes) ? obj.nodes : [];
    const edgesRaw = Array.isArray(obj.edges) ? obj.edges : [];
    if (!nodes.length) return null;

    const groupNodes = nodes.filter((n) => n && n.type === "group");
    const textNodes = nodes.filter((n) => n && n.type === "text");
    const metaNode = textNodes.find((n) => n.id === "meta") || null;

    const meta = {
      title: String(fallbackMeta.title || "文献鸟瞰").slice(0, 220),
      authors: String(fallbackMeta.authors || "").slice(0, 220),
      affiliation: "",
      year: String(fallbackMeta.year || "").slice(0, 24),
      venue: String(fallbackMeta.venue || "").slice(0, 140),
      tldr: "",
    };
    if (metaNode) {
      if (Number.isFinite(Number(metaNode.x))) meta.x = Math.round(Number(metaNode.x));
      if (Number.isFinite(Number(metaNode.y))) meta.y = Math.round(Number(metaNode.y));
      const mText = String(metaNode.text || "");
      const tM = mText.match(/\*\*论文标题\*\*：([^\n]+)/);
      const aM = mText.match(/\*\*作者\*\*：([^\n]+)/);
      const afM = mText.match(/\*\*机构\*\*：([^\n]+)/);
      const sM = mText.match(/\*\*来源\*\*：([^\n]+)/);
      if (tM) meta.title = tM[1].trim().slice(0, 220);
      if (aM) meta.authors = aM[1].trim().slice(0, 220);
      if (afM) meta.affiliation = afM[1].trim().slice(0, 180);
      if (sM) {
        const sp = sM[1].split("·").map((x) => x.trim()).filter(Boolean);
        if (sp[0] && /^\d{4}$/.test(sp[0])) {
          meta.year = sp[0];
          meta.venue = sp.slice(1).join(" · ").slice(0, 140);
        } else {
          meta.venue = sM[1].trim().slice(0, 140);
        }
      }
      const paras = mText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter((p) => p && !p.startsWith("**论文标题**") && !p.startsWith("[📄"));
      if (paras.length) meta.tldr = paras[0].slice(0, 420);
    }

    const parseCardText = (rawText, fallbackTitle) => {
      let s = String(rawText || "").trim();
      let page = 1;
      const pageM = s.match(/\[↗\s*P(\d+)\]\([^)]+\)\s*$/) || s.match(/\[P(\d+)\]\s*$/);
      if (pageM) {
        page = Math.max(1, parseInt(pageM[1], 10) || 1);
        s = s.slice(0, pageM.index).trim();
      }
      let title = fallbackTitle;
      let body = s;
      const hM = s.match(/^#{1,4}\s+([^\n]+)\n*([\s\S]*)$/);
      const bM = !hM ? s.match(/^\*\*([^\n*]+)\*\*\n*([\s\S]*)$/) : null;
      if (hM) {
        title = hM[1].trim();
        body = hM[2].trim();
      } else if (bM) {
        title = bM[1].trim();
        body = bM[2].trim();
      }
      return { title: title.slice(0, 80), body: body.slice(0, 700), page };
    };

    const usedCardIds = new Set();
    const groups = groupNodes.slice(0, BIRDSEYE_MAX_GROUPS).map((gn, gi) => {
      const gx = Number(gn.x) || 0;
      const gy = Number(gn.y) || 0;
      const gw = Number(gn.width) || 376;
      const gh = Number(gn.height) || 260;
      const inside = textNodes.filter((tn) => {
        if (!tn || tn.id === "meta" || usedCardIds.has(tn.id)) return false;
        const cx = (Number(tn.x) || 0) + (Number(tn.width) || 200) / 2;
        const cy = (Number(tn.y) || 0) + (Number(tn.height) || 100) / 2;
        return cx >= gx - 8 && cx <= gx + gw + 8 && cy >= gy - 8 && cy <= gy + gh + 8;
      });
      const cards = inside.slice(0, BIRDSEYE_MAX_CARDS_PER_GROUP).map((tn, ci) => {
        usedCardIds.add(tn.id);
        const parsed = parseCardText(tn.text, `要点 ${ci + 1}`);
        return {
          id: String(tn.id || `c_${gi}_${ci}`),
          title: parsed.title,
          body: parsed.body,
          page: parsed.page,
          quote: "",
          x: Math.round(Number(tn.x) || 0),
          y: Math.round(Number(tn.y) || 0),
          width: Math.round(Number(tn.width) || 340),
        };
      });
      return {
        id: String(gn.id || `g_${gi + 1}`),
        title: String(gn.label || `模块 ${gi + 1}`).slice(0, 60),
        color: _normalizeBirdseyeColorCode(gn.color, gi),
        x: Math.round(gx),
        y: Math.round(gy),
        cards,
      };
    }).filter((g) => g.cards.length > 0);

    const concepts = textNodes
      .filter((tn) => tn && tn.id !== "meta" && !usedCardIds.has(tn.id))
      .slice(0, BIRDSEYE_MAX_CONCEPTS)
      .map((tn, ki) => {
        const parsed = parseCardText(tn.text, `概念 ${ki + 1}`);
        return {
          id: String(tn.id || `k_${ki + 1}`),
          title: parsed.title,
          body: parsed.body,
          page: parsed.page,
          quote: "",
          linkTo: "",
          x: Math.round(Number(tn.x) || 0),
          y: Math.round(Number(tn.y) || 0),
        };
      });

    if (!groups.length && concepts.length) {
      groups.push({ id: "g1", title: "核心要点", color: "1", cards: concepts.splice(0, BIRDSEYE_MAX_CARDS_PER_GROUP) });
    }
    if (!groups.length) return null;

    const edges = edgesRaw.slice(0, BIRDSEYE_MAX_EDGES).map((e) => ({
      from: String(e.fromNode || e.from || ""),
      to: String(e.toNode || e.to || ""),
      label: String(e.label || ""),
    })).filter((e) => e.from && e.to);

    return sanitizeBirdseyeForStorage({ meta, groups, concepts, edges });
  }


  // =========================================================================
  // v0.9.4: AI Auto-Organize (AI Tagging + Smart Collection Filing + Undo)
  // =========================================================================

  const ORGANIZE_MAX_ITEMS = 100;
  const ORGANIZE_CHUNK_SIZE = 18;
  const ORGANIZE_MAX_COLLECTIONS_PROMPT = 160;
  const ORGANIZE_MAX_EXISTING_TAGS_PROMPT = 80;
  const ORGANIZE_SYSTEM_TAG_RE = /^(明识|mingseek)/i;

  const ORGANIZE_DEFAULT_OPTIONS = {
    enableTags: true,
    enableCollections: true,
    tagLanguage: "mixed", // "mixed" | "zh" | "en"
    maxTagsPerItem: 4,
    reuseExistingTags: true,
    allowNewCollections: true,
    removeFromSourceCollection: false,
    customInstruction: "",
  };

  function normalizeOrganizeOptions(raw = {}) {
    const src = raw && typeof raw === "object" ? raw : {};
    const enableTags = src.enableTags !== undefined ? Boolean(src.enableTags) : true;
    const enableCollections = src.enableCollections !== undefined ? Boolean(src.enableCollections) : true;
    const lang = ["mixed", "zh", "en"].includes(src.tagLanguage) ? src.tagLanguage : "mixed";
    const maxTagsRaw = Number(src.maxTagsPerItem);
    const maxTagsPerItem = Number.isFinite(maxTagsRaw) ? Math.max(1, Math.min(8, Math.round(maxTagsRaw))) : 4;
    return {
      enableTags: enableTags || !enableCollections,
      enableCollections,
      tagLanguage: lang,
      maxTagsPerItem,
      reuseExistingTags: src.reuseExistingTags !== undefined ? Boolean(src.reuseExistingTags) : true,
      allowNewCollections: src.allowNewCollections !== undefined ? Boolean(src.allowNewCollections) : true,
      removeFromSourceCollection: Boolean(src.removeFromSourceCollection),
      customInstruction: String(src.customInstruction || "").trim().slice(0, 500),
    };
  }

  function normalizeCollectionPath(rawPath) {
    const text = String(rawPath || "")
      .replace(/\\/g, "/")
      .replace(/\s*(?:->|→|»|>)\s*/g, "/")
      .trim();
    if (!text) return "";
    const parts = text
      .split("/")
      .map((seg) => seg.trim().replace(/^["'「『【\[]+|["'」』】\]]+$/g, "").trim())
      .filter(Boolean)
      .slice(0, 5);
    return parts.join(" / ");
  }

  function normalizeCollectionPathKey(rawPath) {
    return normalizeCollectionPath(rawPath).toLowerCase();
  }

  function splitCollectionPathSegments(rawPath) {
    const clean = normalizeCollectionPath(rawPath);
    return clean ? clean.split(" / ").filter(Boolean) : [];
  }

  function buildCollectionPathIndex(collections = []) {
    const list = Array.isArray(collections) ? collections : [];
    const byId = new Map();
    for (const c of list) {
      if (!c || c.id === undefined || c.id === null) continue;
      const id = Number(c.id) || String(c.id);
      const name = String(c.name || "").trim();
      if (!name) continue;
      byId.set(id, {
        id,
        key: String(c.key || ""),
        name,
        parentID: c.parentID ? (Number(c.parentID) || String(c.parentID)) : null,
      });
    }

    const resolvePath = (id) => {
      const segs = [];
      const visited = new Set();
      let cur = byId.get(id);
      while (cur && !visited.has(cur.id) && segs.length < 8) {
        visited.add(cur.id);
        segs.unshift(cur.name);
        cur = cur.parentID ? byId.get(cur.parentID) : null;
      }
      return normalizeCollectionPath(segs.join(" / "));
    };

    const entries = [];
    const byPathKey = new Map();
    const byIdPath = new Map();
    const byLeafLower = new Map();

    for (const [id, rec] of byId.entries()) {
      const path = resolvePath(id);
      if (!path) continue;
      const pathKey = path.toLowerCase();
      const entry = {
        id,
        key: rec.key,
        name: rec.name,
        parentID: rec.parentID,
        path,
        pathKey,
        depth: path.split(" / ").length,
      };
      entries.push(entry);
      if (!byPathKey.has(pathKey)) byPathKey.set(pathKey, entry);
      byIdPath.set(id, entry);
      const leafKey = rec.name.toLowerCase();
      if (!byLeafLower.has(leafKey)) byLeafLower.set(leafKey, []);
      byLeafLower.get(leafKey).push(entry);
    }

    entries.sort((a, b) => a.path.localeCompare(b.path, "zh-CN"));

    return {
      entries,
      byId: byIdPath,
      byPathKey,
      byLeafLower,
    };
  }

  function resolveCollectionCandidate(rawPath, collectionIndex) {
    const normalized = normalizeCollectionPath(rawPath);
    if (!normalized) return null;
    const key = normalized.toLowerCase();
    if (collectionIndex && collectionIndex.byPathKey && collectionIndex.byPathKey.has(key)) {
      const hit = collectionIndex.byPathKey.get(key);
      return { path: hit.path, collectionId: hit.id, isNew: false };
    }
    // If single segment matches a unique existing leaf collection name, map to that existing folder
    const segs = splitCollectionPathSegments(normalized);
    if (segs.length === 1 && collectionIndex && collectionIndex.byLeafLower) {
      const matches = collectionIndex.byLeafLower.get(segs[0].toLowerCase()) || [];
      if (matches.length === 1) {
        return { path: matches[0].path, collectionId: matches[0].id, isNew: false };
      }
    }
    // If parent prefix matches an existing leaf name, canonicalize parent path casing
    if (segs.length >= 2 && collectionIndex && collectionIndex.byPathKey) {
      for (let i = segs.length - 1; i >= 1; i -= 1) {
        const prefixKey = segs.slice(0, i).join(" / ").toLowerCase();
        if (collectionIndex.byPathKey.has(prefixKey)) {
          const hit = collectionIndex.byPathKey.get(prefixKey);
          const tail = segs.slice(i);
          return {
            path: normalizeCollectionPath(`${hit.path} / ${tail.join(" / ")}`),
            collectionId: null,
            isNew: true,
          };
        }
      }
    }
    return { path: normalized, collectionId: null, isNew: true };
  }

  function sanitizeOrganizeTag(rawTag) {
    const cleaned = String(rawTag || "")
      .replace(/^[#＃\s·•\-]+/, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 48);
    if (!cleaned || cleaned.length < 1) return "";
    if (ORGANIZE_SYSTEM_TAG_RE.test(cleaned)) return "";
    return cleaned;
  }

  function collectTopExistingTags(items = [], maxTags = ORGANIZE_MAX_EXISTING_TAGS_PROMPT) {
    const counts = new Map();
    const canonical = new Map();
    for (const item of Array.isArray(items) ? items : []) {
      const tags = Array.isArray(item && item.tags) ? item.tags : [];
      for (const raw of tags) {
        const name = sanitizeOrganizeTag(typeof raw === "string" ? raw : (raw && raw.tag) || "");
        if (!name) continue;
        const lower = name.toLowerCase();
        counts.set(lower, (counts.get(lower) || 0) + 1);
        if (!canonical.has(lower)) canonical.set(lower, name);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || canonical.get(a[0]).localeCompare(canonical.get(b[0]), "zh-CN"))
      .slice(0, Math.max(10, Number(maxTags) || ORGANIZE_MAX_EXISTING_TAGS_PROMPT))
      .map(([lower, count]) => ({ tag: canonical.get(lower), count }));
  }

  function buildOrganizePrompt({
    papers = [],
    collectionIndex = null,
    existingTags = [],
    options = {},
    sourceCollectionPath = "",
  } = {}) {
    const opts = normalizeOrganizeOptions(options);
    const colEntries = collectionIndex && Array.isArray(collectionIndex.entries)
      ? collectionIndex.entries.slice(0, ORGANIZE_MAX_COLLECTIONS_PROMPT)
      : [];
    const tagList = (Array.isArray(existingTags) ? existingTags : [])
      .map((t) => (typeof t === "string" ? t : (t && t.tag) || ""))
      .filter(Boolean)
      .slice(0, ORGANIZE_MAX_EXISTING_TAGS_PROMPT);

    const langRule = opts.tagLanguage === "zh"
      ? "所有标签必须使用简洁规范的简体中文。"
      : opts.tagLanguage === "en"
        ? "All tags must be concise, standard English academic terms."
        : "标签采用中英混合风格：通用英文专业术语/模型名保留英文缩写（如 LLM、Diffusion、RLHF、GNN），概念/领域/任务用简洁中文。";

    const lines = [
      "你是一位资深科研文献管理专家，请对下面这批 Zotero 文献进行结构化整理。",
      "",
      "【任务开关】",
      `- AI 智能打标签：${opts.enableTags ? `开启（每篇建议 2-${opts.maxTagsPerItem} 个高辨识度标签，不要超过 ${opts.maxTagsPerItem} 个）` : "关闭（items 中 tags 返回空数组 []）"}`,
      `- AI 智能归类到文件夹：${opts.enableCollections ? "开启（每篇归入 1-2 个最贴切的分类路径）" : "关闭（items 中 collections 返回空数组 []，new_collections 返回 []）"}`,
    ];

    if (opts.enableTags) {
      lines.push(`- 标签语言：${langRule}`);
      lines.push("- 标签维度建议覆盖：研究领域/主题、核心方法或模型、应用场景/数据集（避免过于宽泛的“论文/研究/方法”等无效词，禁止重复该文献已有的标签）。");
      if (opts.reuseExistingTags && tagList.length) {
        lines.push(`- 优先复用文献库已有高频标签（语义相同时请直接沿用原拼写）：${tagList.join("、")}`);
      }
    }

    if (opts.enableCollections) {
      if (colEntries.length) {
        lines.push("- 文献库现有文件夹（路径用 ` / ` 分隔层级，请优先精准匹配现有路径）：");
        lines.push(colEntries.map((c) => `  · ${c.path}`).join("\n"));
      } else {
        lines.push("- 文献库目前尚未建立任何自定义文件夹。");
      }
      if (sourceCollectionPath) {
        lines.push(`- 当前待整理来源文件夹：「${sourceCollectionPath}」（除非该论文确实属于此分类，否则请优先归入更具体的主题文件夹或子文件夹）。`);
      }
      if (opts.allowNewCollections) {
        lines.push("- 允许新建文件夹：如果某批论文无法准确归入现有文件夹，可以在 `new_collections` 中建议新建精炼的顶层或二级子文件夹（层级用 ` / ` 分隔，如 `多模态 / 视觉语言模型`，数量保持克制、高内聚，避免一篇论文建一个文件夹）。");
      } else {
        lines.push("- 禁止新建文件夹：所有 `collections` 必须严格从上方「现有文件夹」中精确选取原路径，`new_collections` 必须为 `[]`；如实在无匹配则该篇 `collections` 返回 `[]`。");
      }
    }

    if (opts.customInstruction) {
      lines.push("", `【用户自定义整理要求（高优先级遵循）】`, opts.customInstruction);
    }

    lines.push(
      "",
      "【严格输出格式】",
      "请只输出一个合法 JSON 对象，不要输出额外解释或 Markdown 废话，结构如下：",
      "```json",
      "{",
      '  "new_collections": [',
      '    { "path": "父分类 / 新子分类", "reason": "简短说明为什么需要新建" }',
      "  ],",
      '  "items": [',
      "    {",
      '      "index": 1,',
      '      "tags": ["标签1", "标签2"],',
      '      "collections": ["已有分类路径或上面建议的新路径"],',
      '      "reason": "不超过25字的一句话归类与打标依据"',
      "    }",
      "  ]",
      "}",
      "```",
      `注意：items 必须覆盖下面全部 ${papers.length} 篇文献，每篇用对应的 index（1 到 ${papers.length}）。`,
    );

    const paperLines = [];
    papers.forEach((p, idx) => {
      const num = idx + 1;
      const parts = [`[${num}] 标题：${String(p.title || "未命名文献").trim()}`];
      const metaBits = [];
      if (p.year) metaBits.push(`年份:${p.year}`);
      if (p.authors) metaBits.push(`作者:${String(p.authors).slice(0, 80)}`);
      if (p.venue) metaBits.push(`出处:${String(p.venue).slice(0, 80)}`);
      if (metaBits.length) parts.push(`    元信息：${metaBits.join(" | ")}`);
      if (Array.isArray(p.existingTags) && p.existingTags.length) {
        parts.push(`    已有标签：${p.existingTags.slice(0, 12).join("、")}`);
      }
      if (Array.isArray(p.existingCollectionPaths) && p.existingCollectionPaths.length) {
        parts.push(`    当前所在文件夹：${p.existingCollectionPaths.slice(0, 6).join("；")}`);
      }
      const snippet = String(p.abstract || p.pdfExcerpt || "").replace(/\s+/g, " ").trim().slice(0, 680);
      if (snippet) {
        parts.push(`    ${p.abstract ? "摘要" : "正文摘录"}：${snippet}`);
      }
      paperLines.push(parts.join("\n"));
    });

    return {
      question: lines.join("\n"),
      contextText: paperLines.join("\n\n").slice(0, 31000),
      title: `AI 文献自动整理（${papers.length} 篇）`,
    };
  }

  function _extractOrganizeJsonObject(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return null;
    const candidates = [];
    const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
    let match;
    while ((match = fenceRe.exec(text)) !== null) {
      if (match[1] && match[1].trim()) candidates.push(match[1].trim());
    }
    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidates.push(text.slice(firstBrace, lastBrace + 1));
    }
    candidates.push(text);

    for (const cand of candidates) {
      const attempts = [
        cand,
        repairJsonLatexEscapes(cand),
        repairJsonLatexEscapes(cand).replace(/,\s*([}\]])/g, "$1"),
      ];
      for (const src of attempts) {
        try {
          const parsed = JSON.parse(src);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return parsed;
          }
        } catch {
          // try next repair attempt
        }
      }
    }
    return null;
  }

  function parseOrganizeResponse(
    rawText,
    { papers = [], collectionIndex = null, existingTags = [], options = {} } = {}
  ) {
    const opts = normalizeOrganizeOptions(options);
    const parsed = _extractOrganizeJsonObject(rawText);
    if (!parsed) return null;

    const rawItems = Array.isArray(parsed.items)
      ? parsed.items
      : (Array.isArray(parsed.papers) ? parsed.papers : []);
    if (!rawItems.length && !Array.isArray(parsed.items)) return null;

    // Canonical existing tag map for case-preserving reuse
    const existingTagMap = new Map();
    for (const t of Array.isArray(existingTags) ? existingTags : []) {
      const name = sanitizeOrganizeTag(typeof t === "string" ? t : (t && t.tag) || "");
      if (name && !existingTagMap.has(name.toLowerCase())) {
        existingTagMap.set(name.toLowerCase(), name);
      }
    }

    const rawByIndex = new Map();
    rawItems.forEach((entry, fallbackPos) => {
      if (!entry || typeof entry !== "object") return;
      const idx = Number(entry.index || entry.id || (fallbackPos + 1));
      if (Number.isInteger(idx) && idx >= 1 && idx <= papers.length && !rawByIndex.has(idx)) {
        rawByIndex.set(idx, entry);
      }
    });

    const newColReasonMap = new Map();
    const rawNewCols = Array.isArray(parsed.new_collections)
      ? parsed.new_collections
      : (Array.isArray(parsed.newCollections) ? parsed.newCollections : []);
    for (const nc of rawNewCols) {
      if (!nc) continue;
      const rawPath = typeof nc === "string" ? nc : (nc.path || nc.name || "");
      const resolved = resolveCollectionCandidate(rawPath, collectionIndex);
      if (resolved && resolved.isNew) {
        const key = resolved.path.toLowerCase();
        if (!newColReasonMap.has(key)) {
          newColReasonMap.set(key, {
            path: resolved.path,
            reason: typeof nc === "object" ? String(nc.reason || "").trim().slice(0, 120) : "",
          });
        }
      }
    }

    const discoveredNewCols = new Map();
    const items = papers.map((paper, pos) => {
      const idx = pos + 1;
      const ai = rawByIndex.get(idx) || {};
      const paperExistingTagSet = new Set(
        (Array.isArray(paper.existingTags) ? paper.existingTags : [])
          .map((t) => String(t || "").trim().toLowerCase())
          .filter(Boolean)
      );
      const paperExistingColIdSet = new Set(
        (Array.isArray(paper.existingCollectionIds) ? paper.existingCollectionIds : [])
          .map((id) => String(id))
      );

      // Process tags
      const tagProposals = [];
      const seenTags = new Set();
      if (opts.enableTags && Array.isArray(ai.tags)) {
        for (const rawTag of ai.tags) {
          if (tagProposals.length >= opts.maxTagsPerItem) break;
          let clean = sanitizeOrganizeTag(rawTag);
          if (!clean) continue;
          const lower = clean.toLowerCase();
          if (seenTags.has(lower) || paperExistingTagSet.has(lower)) continue;
          seenTags.add(lower);
          const isExisting = existingTagMap.has(lower);
          if (opts.reuseExistingTags && isExisting) {
            clean = existingTagMap.get(lower);
          }
          tagProposals.push({
            tag: clean,
            selected: true,
            isExisting,
          });
        }
      }

      // Process collections
      const colProposals = [];
      const seenColKeys = new Set();
      if (opts.enableCollections) {
        const rawCols = Array.isArray(ai.collections)
          ? ai.collections
          : (ai.collection ? [ai.collection] : []);
        for (const rawPath of rawCols) {
          if (colProposals.length >= 3) break;
          const resolved = resolveCollectionCandidate(rawPath, collectionIndex);
          if (!resolved) continue;
          if (resolved.isNew && !opts.allowNewCollections) continue;
          if (!resolved.isNew && resolved.collectionId !== null && paperExistingColIdSet.has(String(resolved.collectionId))) {
            continue;
          }
          const pKey = resolved.path.toLowerCase();
          if (seenColKeys.has(pKey)) continue;
          seenColKeys.add(pKey);
          if (resolved.isNew && !discoveredNewCols.has(pKey)) {
            const declared = newColReasonMap.get(pKey);
            discoveredNewCols.set(pKey, {
              path: resolved.path,
              pathKey: pKey,
              enabled: true,
              reason: (declared && declared.reason) || "",
            });
          }
          colProposals.push({
            path: resolved.path,
            pathKey: pKey,
            collectionId: resolved.collectionId,
            isNew: resolved.isNew,
            selected: true,
          });
        }
      }

      const hasAny = tagProposals.length > 0 || colProposals.length > 0;
      return {
        index: paper.globalIndex || idx,
        canonicalKey: String(paper.canonicalKey || ""),
        itemID: paper.itemID || 0,
        title: String(paper.title || "未命名文献"),
        year: String(paper.year || ""),
        existingTags: Array.isArray(paper.existingTags) ? [...paper.existingTags] : [],
        existingCollectionPaths: Array.isArray(paper.existingCollectionPaths) ? [...paper.existingCollectionPaths] : [],
        existingCollectionIds: Array.isArray(paper.existingCollectionIds) ? [...paper.existingCollectionIds] : [],
        selected: hasAny,
        tags: tagProposals,
        targetCollections: colProposals,
        reason: String(ai.reason || "").trim().slice(0, 120),
      };
    });

    return {
      newCollections: [...discoveredNewCols.values()].sort((a, b) => a.path.localeCompare(b.path, "zh-CN")),
      items,
    };
  }

  function mergeOrganizeChunkPlans(chunkPlans = []) {
    const newColMap = new Map();
    const items = [];
    for (const plan of Array.isArray(chunkPlans) ? chunkPlans : []) {
      if (!plan) continue;
      for (const nc of Array.isArray(plan.newCollections) ? plan.newCollections : []) {
        const key = normalizeCollectionPathKey(nc.path);
        if (!key) continue;
        if (!newColMap.has(key)) {
          newColMap.set(key, {
            path: normalizeCollectionPath(nc.path),
            pathKey: key,
            enabled: nc.enabled !== false,
            reason: String(nc.reason || ""),
          });
        } else if (nc.reason && !newColMap.get(key).reason) {
          newColMap.get(key).reason = String(nc.reason);
        }
      }
      for (const item of Array.isArray(plan.items) ? plan.items : []) {
        items.push(item);
      }
    }
    items.sort((a, b) => (a.index || 0) - (b.index || 0));
    return {
      newCollections: [...newColMap.values()].sort((a, b) => a.path.localeCompare(b.path, "zh-CN")),
      items,
    };
  }

  function computeOrganizePlanSummary(plan) {
    const p = plan && typeof plan === "object" ? plan : { newCollections: [], items: [] };
    const enabledNewColKeys = new Set(
      (Array.isArray(p.newCollections) ? p.newCollections : [])
        .filter((c) => c && c.enabled !== false)
        .map((c) => normalizeCollectionPathKey(c.path))
    );

    const items = Array.isArray(p.items) ? p.items : [];
    let selectedItems = 0;
    let itemsWithChanges = 0;
    let totalNewTags = 0;
    let totalReusedTags = 0;
    let totalAssignments = 0;
    const activeNewColKeys = new Set();

    for (const item of items) {
      if (!item || !item.selected) continue;
      selectedItems += 1;
      const activeTags = (Array.isArray(item.tags) ? item.tags : []).filter((t) => t && t.selected && t.tag);
      const activeCols = (Array.isArray(item.targetCollections) ? item.targetCollections : []).filter(
        (c) => c && c.selected && (!c.isNew || enabledNewColKeys.has(normalizeCollectionPathKey(c.path)))
      );
      if (activeTags.length || activeCols.length) {
        itemsWithChanges += 1;
      }
      totalNewTags += activeTags.length;
      totalReusedTags += activeTags.filter((t) => t.isExisting).length;
      totalAssignments += activeCols.length;
      for (const c of activeCols) {
        if (c.isNew) activeNewColKeys.add(normalizeCollectionPathKey(c.path));
      }
    }

    return {
      totalItems: items.length,
      selectedItems,
      itemsWithChanges,
      totalNewTags,
      totalReusedTags,
      totalAssignments,
      newCollectionCount: activeNewColKeys.size,
    };
  }

  function buildOrganizeApplyOps(plan, { sourceCollectionId = null, removeFromSourceCollection = false } = {}) {
    const p = plan && typeof plan === "object" ? plan : { newCollections: [], items: [] };
    const enabledNewColKeys = new Set(
      (Array.isArray(p.newCollections) ? p.newCollections : [])
        .filter((c) => c && c.enabled !== false)
        .map((c) => normalizeCollectionPathKey(c.path))
    );

    const pathsToCreateSet = new Set();
    const itemOps = [];
    const srcColStr = sourceCollectionId !== null && sourceCollectionId !== undefined && sourceCollectionId !== ""
      ? String(sourceCollectionId)
      : "";

    for (const item of Array.isArray(p.items) ? p.items : []) {
      if (!item || !item.selected) continue;
      const addTags = [];
      const seenTags = new Set();
      for (const t of Array.isArray(item.tags) ? item.tags : []) {
        if (!t || !t.selected) continue;
        const clean = sanitizeOrganizeTag(t.tag);
        if (!clean || seenTags.has(clean.toLowerCase())) continue;
        seenTags.add(clean.toLowerCase());
        addTags.push(clean);
      }

      const addCollections = [];
      const seenCols = new Set();
      for (const c of Array.isArray(item.targetCollections) ? item.targetCollections : []) {
        if (!c || !c.selected) continue;
        const normPath = normalizeCollectionPath(c.path);
        const normKey = normPath.toLowerCase();
        if (!normPath || seenCols.has(normKey)) continue;
        if (c.isNew && !enabledNewColKeys.has(normKey)) continue;
        seenCols.add(normKey);
        if (c.isNew) {
          // Ensure parent path segments are also scheduled top-down
          const segs = splitCollectionPathSegments(normPath);
          for (let i = 1; i <= segs.length; i += 1) {
            pathsToCreateSet.add(segs.slice(0, i).join(" / "));
          }
        }
        addCollections.push({
          path: normPath,
          collectionId: c.isNew ? null : c.collectionId,
          isNew: Boolean(c.isNew),
        });
      }

      const removeCollectionIds = [];
      if (removeFromSourceCollection && srcColStr && addCollections.length > 0) {
        const staysInSource = addCollections.some(
          (c) => !c.isNew && c.collectionId !== null && String(c.collectionId) === srcColStr
        );
        const isCurrentlyInSource = (Array.isArray(item.existingCollectionIds) ? item.existingCollectionIds : [])
          .some((id) => String(id) === srcColStr);
        if (!staysInSource && isCurrentlyInSource) {
          removeCollectionIds.push(sourceCollectionId);
        }
      }

      if (addTags.length || addCollections.length || removeCollectionIds.length) {
        itemOps.push({
          itemID: item.itemID,
          canonicalKey: item.canonicalKey,
          title: item.title,
          addTags,
          addCollections,
          removeCollectionIds,
        });
      }
    }

    // Order collectionsToCreate top-down (shorter depth first, then lexicographical)
    const collectionsToCreate = [...pathsToCreateSet].sort((a, b) => {
      const da = splitCollectionPathSegments(a).length;
      const db = splitCollectionPathSegments(b).length;
      return da !== db ? da - db : a.localeCompare(b, "zh-CN");
    });

    return {
      collectionsToCreate,
      itemOps,
    };
  }

  // =========================================================================
  // Local Hybrid RAG Engine (v0.11.0): Chunking, Bilingual BM25, Vector Cosine,
  // Weighted RRF, Cross-Encoder Rerank Fusion, Binary Float32 Codec & Packing
  // =========================================================================

  const RAG_INDEX_SCHEMA_VERSION = 1;
  const RAG_DEFAULT_EMBED_DIMS = 512;
  const RAG_EMBED_BATCH_SIZE = 10;
  const RAG_DEFAULT_CHUNK_CHARS = 880;
  const RAG_DEFAULT_OVERLAP_CHARS = 140;
  const RAG_MAX_CHUNKS_PER_PAPER = 90;
  const RAG_SINGLE_LONG_THRESHOLD_CHARS = 21000;
  const RAG_AUTO_INDEX_SMALL_SCOPE_MAX = 15;
  const RAG_AUTO_INDEX_LARGE_SCOPE_BATCH = 12;

  const _RAG_STOPWORDS_EN = new Set([
    "the", "and", "for", "that", "with", "this", "from", "are", "was", "were", "have", "has",
    "had", "not", "but", "can", "will", "into", "their", "they", "which", "these", "those",
    "also", "been", "such", "than", "then", "when", "where", "what", "who", "how", "why",
    "our", "your", "its", "more", "most", "some", "any", "all", "each", "other", "about",
    "over", "under", "between", "through", "during", "before", "after", "above", "below",
    "paper", "study", "using", "used", "based", "propose", "proposed", "show", "shown", "results",
  ]);
  const _RAG_STOPWORDS_ZH = new Set([
    "的", "了", "在", "是", "和", "与", "或", "及", "对", "为", "以", "中", "上", "下",
    "从", "到", "有", "我", "你", "他", "它", "这", "那", "个", "种", "被", "把", "将",
    "请", "帮", "吗", "呢", "啊", "吧", "什么", "哪些", "如何", "怎么", "怎样", "论文",
    "文献", "文章", "研究", "介绍", "说明", "关于", "问题", "一下", "一下儿",
  ]);

  function hashRagContent(text) {
    const s = String(text || "");
    let h = 0x811c9dc5;
    const step = s.length > 80000 ? Math.max(1, Math.floor(s.length / 40000)) : 1;
    for (let i = 0; i < s.length; i += step) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return `${(h >>> 0).toString(16).padStart(8, "0")}-${s.length}`;
  }

  function stripTrailingReferencesFromPages(pages) {
    const list = Array.isArray(pages) ? pages.map((p) => String(p || "")) : [];
    if (list.length < 3) return list;
    const startScan = Math.max(1, Math.floor(list.length * 0.58));
    let refPageIdx = -1;
    let refLineOffset = -1;
    const refHeadingRe = /^\s*(?:\d+(?:\.\d+)*\.?\s*)?(?:references|bibliography|works\s+cited|literature\s+cited|参考文献)\s*$/i;
    for (let i = startScan; i < list.length; i += 1) {
      const lines = list[i].split(/\r?\n/);
      for (let li = 0; li < lines.length; li += 1) {
        const ln = lines[li].trim();
        if (ln.length <= 40 && refHeadingRe.test(ln)) {
          refPageIdx = i;
          refLineOffset = li;
          break;
        }
      }
      if (refPageIdx >= 0) break;
    }
    if (refPageIdx < 0) return list;
    const trimmed = list.slice(0, refPageIdx + 1);
    const keepHead = list[refPageIdx].split(/\r?\n/).slice(0, refLineOffset).join("\n").trim();
    trimmed[refPageIdx] = keepHead;
    // Safety: never drop almost the entire document
    const keptChars = trimmed.reduce((acc, s) => acc + s.trim().length, 0);
    const origChars = list.reduce((acc, s) => acc + s.trim().length, 0);
    if (origChars > 0 && keptChars < origChars * 0.25) return list;
    return trimmed;
  }

  function _normalizePagesForRag(pages, fullText, totalPages) {
    if (Array.isArray(pages) && pages.some((p) => String(p || "").trim().length > 0)) {
      return pages.map((p, idx) => ({ pageNumber: idx + 1, text: String(p || "").trim() }));
    }
    const raw = String(fullText || "").trim();
    if (!raw) return [];
    // Parse existing `--- [第 N 页] ---` markers if present
    const markerRe = /^---\s*\[第\s*(\d+)\s*页\]\s*---\s*$/gm;
    const matches = [];
    let m;
    while ((m = markerRe.exec(raw)) !== null) {
      matches.push({ pageNumber: Math.max(1, parseInt(m[1], 10) || 1), start: m.index, end: m.index + m[0].length });
    }
    if (matches.length >= 2) {
      const out = [];
      for (let i = 0; i < matches.length; i += 1) {
        const nextStart = i + 1 < matches.length ? matches[i + 1].start : raw.length;
        const body = raw.slice(matches[i].end, nextStart).trim();
        if (body) out.push({ pageNumber: matches[i].pageNumber, text: body });
      }
      if (out.length) return out;
    }
    if (raw.includes("\f")) {
      const parts = raw.split("\f").map((s) => s.trim());
      if (parts.length >= 2) {
        return parts.map((text, idx) => ({ pageNumber: idx + 1, text }));
      }
    }
    // Pseudo-page split proportional to totalPages so citations still land near the right page
    const estPages = Math.max(1, Math.min(200, Number(totalPages) || Math.ceil(raw.length / 3200)));
    if (estPages === 1) return [{ pageNumber: 1, text: raw }];
    const perPage = Math.ceil(raw.length / estPages);
    const out = [];
    for (let i = 0; i < estPages; i += 1) {
      const seg = raw.slice(i * perPage, (i + 1) * perPage).trim();
      if (seg) out.push({ pageNumber: i + 1, text: seg });
    }
    return out;
  }

  function _splitTextIntoRagWindows(text, maxChunkChars, overlapChars) {
    const clean = String(text || "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (!clean) return [];
    if (clean.length <= maxChunkChars) return [clean];

    const stepMin = Math.max(180, maxChunkChars - Math.min(overlapChars, Math.floor(maxChunkChars * 0.35)));
    const chunks = [];
    let pos = 0;
    while (pos < clean.length) {
      let end = Math.min(clean.length, pos + maxChunkChars);
      if (end < clean.length) {
        const searchFrom = Math.min(end, pos + Math.floor(maxChunkChars * 0.6));
        const slice = clean.slice(searchFrom, end);
        let cutRel = slice.lastIndexOf("\n\n");
        if (cutRel < 0) cutRel = slice.lastIndexOf("\n");
        if (cutRel < 0) {
          const sentM = slice.match(/.*[.!?。！？;；]\s+/s);
          if (sentM) cutRel = sentM[0].length - 1;
        }
        if (cutRel < 0) cutRel = slice.lastIndexOf(" ");
        if (cutRel > 20) end = searchFrom + cutRel + 1;
      }
      const piece = clean.slice(pos, end).trim();
      if (piece.length >= 24) chunks.push(piece);
      if (end >= clean.length) break;
      const nextPos = Math.max(pos + Math.floor(stepMin * 0.5), end - overlapChars);
      pos = nextPos > pos ? nextPos : end;
    }
    return chunks;
  }

  function chunkPaperForRag({
    canonicalKey = "",
    title = "",
    shortLabel = "",
    authors = "",
    year = "",
    pages = null,
    fullText = "",
    totalPages = 0,
    abstractText = "",
    maxChunkChars = RAG_DEFAULT_CHUNK_CHARS,
    overlapChars = RAG_DEFAULT_OVERLAP_CHARS,
    maxChunks = RAG_MAX_CHUNKS_PER_PAPER,
  } = {}) {
    const cleanTitle = String(title || "未命名文献").trim().slice(0, 180);
    const cleanShort = String(shortLabel || cleanTitle.slice(0, 32)).trim();
    const cleanAuthors = String(authors || "").trim().slice(0, 100);
    const cleanYear = String(year || "").trim().slice(0, 8);
    const headerPrefix = `[${cleanTitle}${cleanAuthors ? ` | ${cleanAuthors}` : ""}${cleanYear ? ` (${cleanYear})` : ""}]`;

    const rawPageObjs = _normalizePagesForRag(pages, fullText, totalPages);
    const strippedTexts = stripTrailingReferencesFromPages(rawPageObjs.map((p) => p.text));
    const pageObjs = rawPageObjs
      .slice(0, strippedTexts.length)
      .map((p, idx) => ({ pageNumber: p.pageNumber, text: strippedTexts[idx] }))
      .filter((p) => p.text && p.text.trim().length >= 20);

    const hashSeed = `${cleanTitle}|${String(abstractText || "").slice(0, 300)}|${pageObjs.map((p) => p.text).join("\n")}`;
    const contentHash = hashRagContent(hashSeed);

    const chunks = [];
    const safeMax = Math.max(4, Math.min(200, Number(maxChunks) || RAG_MAX_CHUNKS_PER_PAPER));
    const safeChunkChars = Math.max(300, Math.min(1800, Number(maxChunkChars) || RAG_DEFAULT_CHUNK_CHARS));
    const safeOverlap = Math.max(0, Math.min(Math.floor(safeChunkChars * 0.35), Number(overlapChars) || RAG_DEFAULT_OVERLAP_CHARS));

    const cleanAbs = String(abstractText || "").trim();
    if (cleanAbs.length >= 30) {
      const absText = cleanAbs.slice(0, safeChunkChars);
      chunks.push({
        chunkId: `${canonicalKey}::0`,
        canonicalKey,
        pageNumber: 1,
        chunkIndex: 0,
        isAbstract: true,
        text: absText,
        embedText: `${headerPrefix} [摘要 / Abstract]\n${absText}`,
        charLen: absText.length,
      });
    }

    let nextIdx = chunks.length;
    for (const po of pageObjs) {
      if (chunks.length >= safeMax) break;
      const windows = _splitTextIntoRagWindows(po.text, safeChunkChars, safeOverlap);
      for (const w of windows) {
        if (chunks.length >= safeMax) break;
        chunks.push({
          chunkId: `${canonicalKey}::${nextIdx}`,
          canonicalKey,
          pageNumber: po.pageNumber,
          chunkIndex: nextIdx,
          isAbstract: false,
          text: w,
          embedText: `${headerPrefix} [第 ${po.pageNumber} 页]\n${w}`,
          charLen: w.length,
        });
        nextIdx += 1;
      }
    }

    const resolvedPages = Math.max(
      Number(totalPages) || 0,
      rawPageObjs.length ? rawPageObjs[rawPageObjs.length - 1].pageNumber : 0
    );

    return {
      canonicalKey,
      title: cleanTitle,
      shortLabel: cleanShort,
      authors: cleanAuthors,
      year: cleanYear,
      totalPages: resolvedPages,
      contentHash,
      chunks,
    };
  }

  function tokenizeForRagBm25(text) {
    const s = String(text || "").toLowerCase();
    if (!s) return [];
    const tokens = [];

    // 1. Alphanumeric & technical hyphenated words (FJSP, NSGA-II, bge-m3, resnet50, etc.)
    const enMatches = s.match(/[a-z0-9]+(?:[-_./][a-z0-9]+)*/g);
    if (enMatches) {
      for (let i = 0; i < enMatches.length; i += 1) {
        const raw = enMatches[i];
        if (raw.length < 2 || raw.length > 48) continue;
        if (_RAG_STOPWORDS_EN.has(raw)) continue;
        tokens.push(raw);
        // Also emit sub-parts for hyphenated terms like `nsga-ii` -> `nsga`
        if (raw.includes("-") || raw.includes("_")) {
          const parts = raw.split(/[-_]+/);
          for (const p of parts) {
            if (p.length >= 2 && !_RAG_STOPWORDS_EN.has(p)) tokens.push(p);
          }
        }
        // Lightweight plural stem (`algorithms` -> `algorithm`, `networks` -> `network`)
        if (raw.length >= 5 && raw.endsWith("s") && !raw.endsWith("ss") && !raw.endsWith("us") && !raw.endsWith("is")) {
          tokens.push(raw.slice(0, -1));
        }
      }
    }

    // 2. CJK runs: emit bigrams + unigrams for strong Chinese recall without external tokenizer
    const zhMatches = s.match(/[\u4e00-\u9fff]{1,}/g);
    if (zhMatches) {
      for (let i = 0; i < zhMatches.length; i += 1) {
        const run = zhMatches[i];
        if (run.length === 1) {
          if (!_RAG_STOPWORDS_ZH.has(run)) tokens.push(run);
          continue;
        }
        for (let j = 0; j < run.length; j += 1) {
          const ch = run[j];
          if (!_RAG_STOPWORDS_ZH.has(ch)) tokens.push(ch);
          if (j + 1 < run.length) {
            const bg = run.slice(j, j + 2);
            if (!_RAG_STOPWORDS_ZH.has(bg)) tokens.push(bg);
          }
        }
      }
    }
    return tokens;
  }

  function cosineSimilarityFloat32(vecA, vecB) {
    if (!vecA || !vecB || !vecA.length || vecA.length !== vecB.length) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i += 1) {
      const a = vecA[i];
      const b = vecB[i];
      dot += a * b;
      normA += a * a;
      normB += b * b;
    }
    if (normA <= 0 || normB <= 0) return 0;
    return dot / Math.sqrt(normA * normB);
  }

  function searchRagHybrid({
    query = "",
    queryVector = null,
    chunks = [],
    vectorsByChunkId = null,
    topK = 20,
    rrfK = 60,
    maxPerPaper = 5,
    bm25Weight = 1.0,
    vectorWeight = 1.35,
  } = {}) {
    const list = Array.isArray(chunks) ? chunks : [];
    if (!list.length) return [];

    const qTokens = tokenizeForRagBm25(query);
    const qTermSet = new Set(qTokens);
    const N = list.length;

    // 1. BM25 lexical scoring
    const bm25Scores = new Float64Array(N);
    const bm25Ranked = [];
    if (qTermSet.size > 0) {
      const df = new Map();
      const docTfs = new Array(N);
      let totalLen = 0;
      for (let i = 0; i < N; i += 1) {
        const c = list[i];
        const toks = tokenizeForRagBm25(c.embedText || c.text || "");
        totalLen += toks.length;
        const tf = new Map();
        for (let j = 0; j < toks.length; j += 1) {
          const tk = toks[j];
          if (!qTermSet.has(tk)) continue;
          tf.set(tk, (tf.get(tk) || 0) + 1);
        }
        docTfs[i] = { tf, len: Math.max(1, toks.length) };
        for (const tk of tf.keys()) {
          df.set(tk, (df.get(tk) || 0) + 1);
        }
      }
      const avgdl = Math.max(1, totalLen / N);
      const k1 = 1.5;
      const b = 0.75;
      for (let i = 0; i < N; i += 1) {
        const { tf, len } = docTfs[i];
        if (!tf.size) continue;
        let score = 0;
        for (const [tk, freq] of tf.entries()) {
          const d = df.get(tk) || 0;
          const idf = Math.log(1 + (N - d + 0.5) / (d + 0.5));
          const boost = tk.length >= 2 ? 1.25 : 0.6;
          score += boost * idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (len / avgdl))));
        }
        if (score > 0) {
          bm25Scores[i] = score;
          bm25Ranked.push({ idx: i, score });
        }
      }
      bm25Ranked.sort((a, b2) => b2.score - a.score);
    }

    // 2. Dense vector cosine scoring
    const vecScores = new Float64Array(N);
    const vecRanked = [];
    const hasQVec = Boolean(queryVector && queryVector.length >= 32);
    if (hasQVec) {
      for (let i = 0; i < N; i += 1) {
        const c = list[i];
        let v = c.vector || null;
        if (!v && vectorsByChunkId) {
          v = typeof vectorsByChunkId.get === "function"
            ? vectorsByChunkId.get(c.chunkId)
            : vectorsByChunkId[c.chunkId];
        }
        if (!v || v.length !== queryVector.length) continue;
        const sim = cosineSimilarityFloat32(queryVector, v);
        vecScores[i] = sim;
        if (sim > 0.08) vecRanked.push({ idx: i, score: sim });
      }
      vecRanked.sort((a, b2) => b2.score - a.score);
    }

    // 3. Reciprocal Rank Fusion (RRF)
    const bm25RankMap = new Map();
    const vecRankMap = new Map();
    const candidateIdxSet = new Set();
    const bm25Pool = Math.max(topK * 2, 40);
    const vecPool = Math.max(topK * 2, 40);
    for (let r = 0; r < Math.min(bm25Ranked.length, bm25Pool); r += 1) {
      bm25RankMap.set(bm25Ranked[r].idx, r + 1);
      candidateIdxSet.add(bm25Ranked[r].idx);
    }
    for (let r = 0; r < Math.min(vecRanked.length, vecPool); r += 1) {
      vecRankMap.set(vecRanked[r].idx, r + 1);
      candidateIdxSet.add(vecRanked[r].idx);
    }

    // If neither produced hits (e.g., ultra-short vague query), take top vector or first chunks
    if (!candidateIdxSet.size) {
      for (let i = 0; i < Math.min(N, topK); i += 1) candidateIdxSet.add(i);
    }

    const fused = [];
    for (const idx of candidateIdxSet) {
      const br = bm25RankMap.get(idx) || 0;
      const vr = vecRankMap.get(idx) || 0;
      const rrfScore = (br ? (bm25Weight / (rrfK + br)) : 0) + (vr ? (vectorWeight / (rrfK + vr)) : 0);
      const channels = [];
      if (vr) channels.push("vector");
      if (br) channels.push("bm25");
      fused.push({
        chunk: list[idx],
        rrfScore,
        bm25Score: bm25Scores[idx] || 0,
        vectorScore: vecScores[idx] || 0,
        bm25Rank: br,
        vectorRank: vr,
        channels,
      });
    }
    fused.sort((a, b2) => {
      if (b2.rrfScore !== a.rrfScore) return b2.rrfScore - a.rrfScore;
      return (b2.vectorScore - a.vectorScore) || (b2.bm25Score - a.bm25Score);
    });

    // Diversity cap per paper (when maxPerPaper > 0)
    const cap = Math.max(1, Number(topK) || 20);
    const perPaperCap = Number(maxPerPaper) > 0 ? Number(maxPerPaper) : 0;
    if (!perPaperCap) return fused.slice(0, cap);

    const out = [];
    const overflow = [];
    const paperCounts = new Map();
    for (const item of fused) {
      const pk = (item.chunk && item.chunk.canonicalKey) || "";
      const cnt = paperCounts.get(pk) || 0;
      if (cnt < perPaperCap) {
        paperCounts.set(pk, cnt + 1);
        out.push(item);
        if (out.length >= cap) break;
      } else {
        overflow.push(item);
      }
    }
    if (out.length < cap && overflow.length) {
      for (const item of overflow) {
        out.push(item);
        if (out.length >= cap) break;
      }
    }
    return out;
  }

  function applyRagRerankResults(candidates, rerankResults, { topN = 8, maxPerPaper = 3 } = {}) {
    const cands = Array.isArray(candidates) ? candidates : [];
    const res = Array.isArray(rerankResults) ? rerankResults : [];
    const limit = Math.max(1, Number(topN) || 8);
    if (!cands.length) return [];
    if (!res.length) return cands.slice(0, limit);

    const scored = [];
    const seen = new Set();
    for (const item of res) {
      if (!item || typeof item.index !== "number") continue;
      const idx = item.index;
      if (idx < 0 || idx >= cands.length || seen.has(idx)) continue;
      seen.add(idx);
      scored.push({
        ...cands[idx],
        rerankScore: Number(item.relevance_score) || 0,
        reranked: true,
      });
    }
    scored.sort((a, b2) => b2.rerankScore - a.rerankScore);

    const perCap = Number(maxPerPaper) > 0 ? Number(maxPerPaper) : 0;
    if (!perCap) return scored.slice(0, limit);

    const out = [];
    const overflow = [];
    const counts = new Map();
    for (const item of scored) {
      const pk = (item.chunk && item.chunk.canonicalKey) || "";
      const cnt = counts.get(pk) || 0;
      if (cnt < perCap) {
        counts.set(pk, cnt + 1);
        out.push(item);
        if (out.length >= limit) break;
      } else {
        overflow.push(item);
      }
    }
    if (out.length < limit && overflow.length) {
      for (const item of overflow) {
        out.push(item);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  function packRagKnowledgeBaseContext({
    scopeTitle = "全部文库",
    query = "",
    evidenceItems = [],
    scopePapers = [],
    indexedPaperCount = 0,
    totalPaperCount = 0,
    usedVector = false,
    usedRerank = false,
    maxChars = 28500,
  } = {}) {
    const safeScope = String(scopeTitle || "全部文库").trim() || "全部文库";
    const paperByKey = new Map();
    for (const p of (Array.isArray(scopePapers) ? scopePapers : [])) {
      if (p && p.canonicalKey) paperByKey.set(p.canonicalKey, p);
    }

    // Assign 1-based [文献#] indices first to cited evidence papers, then remaining scope papers
    const citedPapers = [];
    const keyToPaperIndex = new Map();
    const ensurePaperIdx = (canonicalKey, fallbackChunk = null) => {
      if (keyToPaperIndex.has(canonicalKey)) return keyToPaperIndex.get(canonicalKey);
      const base = paperByKey.get(canonicalKey) || {
        canonicalKey,
        title: (fallbackChunk && fallbackChunk.title) || "未命名文献",
        shortLabel: (fallbackChunk && fallbackChunk.shortLabel) || "文献",
        authors: (fallbackChunk && fallbackChunk.authors) || "",
        year: (fallbackChunk && fallbackChunk.year) || "",
      };
      const idx = citedPapers.length + 1;
      citedPapers.push({ ...base, index: idx });
      keyToPaperIndex.set(canonicalKey, idx);
      return idx;
    };

    const evidenceSummary = [];
    const evidenceBlocks = [];
    for (const ev of (Array.isArray(evidenceItems) ? evidenceItems : [])) {
      const ch = ev && ev.chunk;
      if (!ch || !ch.text) continue;
      const pIdx = ensurePaperIdx(ch.canonicalKey, ch);
      const pRef = citedPapers[pIdx - 1];
      const pNum = Math.max(1, Number(ch.pageNumber) || 1);
      const scoreVal = typeof ev.rerankScore === "number"
        ? ev.rerankScore
        : (typeof ev.vectorScore === "number" && ev.vectorScore > 0 ? ev.vectorScore : 0);
      const scoreTag = scoreVal > 0 ? ` · 相关度 ${(scoreVal * 100).toFixed(0)}%` : "";
      const head = `[文献${pIdx} P${pNum}] ${pRef.title}${pRef.authors ? ` (${pRef.authors}${pRef.year ? `, ${pRef.year}` : ""})` : (pRef.year ? ` (${pRef.year})` : "")}${scoreTag}`;
      evidenceBlocks.push(`${head}\n${String(ch.text).trim()}`);
      evidenceSummary.push({
        paperIndex: pIdx,
        canonicalKey: ch.canonicalKey,
        shortLabel: pRef.shortLabel || pRef.title.slice(0, 20),
        title: pRef.title,
        pageNumber: pNum,
        score: scoreVal,
        reranked: Boolean(ev.reranked),
        preview: String(ch.text).replace(/\s+/g, " ").trim().slice(0, 110),
      });
    }

    const modeTags = [];
    if (usedVector) modeTags.push("语义向量");
    modeTags.push("BM25关键词");
    if (usedRerank) modeTags.push("Qwen3精排");
    const header = [
      `【Zotero 个人文献知识库 RAG 全文检索：${safeScope}（已建全文索引 ${indexedPaperCount}/${Math.max(totalPaperCount, indexedPaperCount)} 篇 · ${modeTags.join("+")} · 命中 ${evidenceBlocks.length} 处原文段落）】`,
      "作答要求：",
      "1. 请优先严格依据下方检索到的原文证据作答，不要编造原文未提及的实验数据、方法细节或文献编号。",
      "2. 每次引用具体论文或结论时，请直接用 [文献1 P5]、[文献2 P12] 格式精确标注对应文献与页码（不要用反引号包裹），便于用户点击直跳原文 PDF 对应页。",
      "3. 如原文证据不足以回答某子问题，请如实说明并结合下方文库目录补充线索。",
      "",
      "=== 高相关原文证据段落 ===",
    ].join("\n");

    let contextText = `${header}\n\n${evidenceBlocks.join("\n\n---\n\n")}`;

    // Append compact library catalog of remaining papers so macro/listing queries also have full visibility
    const extraLines = [];
    for (const p of (Array.isArray(scopePapers) ? scopePapers : [])) {
      if (!p || !p.canonicalKey) continue;
      if (citedPapers.length >= 120) break;
      const idx = ensurePaperIdx(p.canonicalKey);
      const absShort = String(p.abstractText || "").replace(/\s+/g, " ").trim().slice(0, 140);
      extraLines.push(`[文献${idx}] ${p.title}${p.year ? ` (${p.year})` : ""}${absShort ? ` — ${absShort}` : ""}`);
    }
    if (extraLines.length) {
      const catHeader = "\n\n=== 当前范围文献目录概览（按题录与摘要补充） ===\n";
      const remain = Math.max(0, maxChars - contextText.length - catHeader.length);
      if (remain >= 400) {
        const catBody = extraLines.join("\n").slice(0, remain);
        contextText += catHeader + catBody;
      }
    }
    if (contextText.length > maxChars) {
      contextText = contextText.slice(0, maxChars);
    }

    const metaLines = [
      `知识库 RAG 检索范围：${safeScope}（全文已索引 ${indexedPaperCount}/${Math.max(totalPaperCount, indexedPaperCount)} 篇，核心命中 ${evidenceSummary.length} 处原文）`,
    ];
    for (let i = 0; i < Math.min(citedPapers.length, 25); i += 1) {
      const cp = citedPapers[i];
      metaLines.push(`[文献${cp.index}] ${cp.shortLabel || cp.title.slice(0, 26)}${cp.year ? ` (${cp.year})` : ""}`);
    }
    let metadata = metaLines.join("\n");
    if (metadata.length > 1950) metadata = `${metadata.slice(0, 1945)}…`;

    return {
      title: `知识库 RAG（${indexedPaperCount} 篇全文）：${safeScope}`.slice(0, 290),
      metadata,
      contextText,
      citedPapers,
      evidenceSummary,
      totalChars: contextText.length,
    };
  }

  function packSinglePaperRagContext({
    canonicalKey = "single",
    title = "",
    pages = null,
    fullText = "",
    totalPages = 0,
    abstractText = "",
    query = "",
    queryVector = null,
    cachedChunks = null,
    cachedVectors = null,
    maxChars = 22500,
  } = {}) {
    let chunks = Array.isArray(cachedChunks) && cachedChunks.length ? cachedChunks : null;
    if (!chunks) {
      const built = chunkPaperForRag({
        canonicalKey,
        title,
        pages,
        fullText,
        totalPages,
        abstractText,
        maxChunkChars: 1100,
        overlapChars: 160,
        maxChunks: 140,
      });
      chunks = built.chunks;
    }
    if (!chunks.length) {
      return { contextText: String(fullText || "").slice(0, maxChars), hitPages: [], usedRag: false };
    }

    const ranked = searchRagHybrid({
      query,
      queryVector,
      chunks,
      vectorsByChunkId: cachedVectors,
      topK: 16,
      maxPerPaper: 0,
    });

    // Always anchor Page 1 (title/abstract/intro) + top retrieved chunks ordered by pageNumber
    const picked = [];
    const seenIds = new Set();
    const p1Chunk = chunks.find((c) => c.pageNumber === 1 && !c.isAbstract) || chunks[0];
    if (p1Chunk) {
      picked.push(p1Chunk);
      seenIds.add(p1Chunk.chunkId);
    }
    let curChars = p1Chunk ? p1Chunk.text.length + 40 : 0;
    for (const r of ranked) {
      if (!r || !r.chunk || seenIds.has(r.chunk.chunkId)) continue;
      if (curChars + r.chunk.text.length + 40 > maxChars) continue;
      picked.push(r.chunk);
      seenIds.add(r.chunk.chunkId);
      curChars += r.chunk.text.length + 40;
    }
    picked.sort((a, b2) => (a.pageNumber - b2.pageNumber) || (a.chunkIndex - b2.chunkIndex));
    const hitPages = [...new Set(picked.map((c) => c.pageNumber))].sort((a, b2) => a - b2);
    const body = picked
      .map((c) => `--- [第 ${c.pageNumber} 页] ---\n${c.text}`)
      .join("\n\n");
    const banner = `【长论文智能分段检索：已按问题从全文 ${chunks.length} 个片段中精准召回第 ${hitPages.join("、")} 页核心内容，回答请标注 [P页码]】\n\n`;
    return {
      contextText: (banner + body).slice(0, maxChars),
      hitPages,
      usedRag: true,
    };
  }

  function selectRagPapersForAutoIndex({
    query = "",
    unindexedPapers = [],
    smallScopeLimit = RAG_AUTO_INDEX_SMALL_SCOPE_MAX,
    largeScopeBatch = RAG_AUTO_INDEX_LARGE_SCOPE_BATCH,
  } = {}) {
    const list = (Array.isArray(unindexedPapers) ? unindexedPapers : []).filter((p) => p && p.canonicalKey);
    const totalUnindexed = list.length;
    if (!totalUnindexed) {
      return { papers: [], mode: "none", totalUnindexed: 0 };
    }
    const safeSmall = Math.max(1, Number(smallScopeLimit) || RAG_AUTO_INDEX_SMALL_SCOPE_MAX);
    if (totalUnindexed <= safeSmall) {
      return { papers: list.slice(), mode: "all", totalUnindexed };
    }
    const safeBatch = Math.max(1, Math.min(totalUnindexed, Number(largeScopeBatch) || RAG_AUTO_INDEX_LARGE_SCOPE_BATCH));
    const pseudoChunks = list.map((p, idx) => ({
      chunkId: `${p.canonicalKey}::meta`,
      canonicalKey: p.canonicalKey,
      paper: p,
      origIdx: idx,
      text: `${p.title || ""} ${p.authors || ""} ${p.year || ""} ${p.abstractText || ""}`.trim(),
      embedText: `${p.title || ""} ${p.authors || ""} ${p.year || ""} ${p.abstractText || ""}`.trim(),
    }));
    const ranked = searchRagHybrid({
      query,
      queryVector: null,
      chunks: pseudoChunks,
      topK: safeBatch,
      maxPerPaper: 1,
    });
    const selected = [];
    const seen = new Set();
    for (const item of ranked) {
      if (!item || !item.chunk || !item.chunk.paper) continue;
      if ((item.bm25Score || 0) <= 0) continue;
      const pk = item.chunk.canonicalKey;
      if (seen.has(pk)) continue;
      seen.add(pk);
      selected.push(item.chunk.paper);
      if (selected.length >= safeBatch) break;
    }
    if (selected.length < safeBatch) {
      const rest = list
        .map((p, idx) => ({ p, idx, yr: parseInt(String(p.year || "0"), 10) || 0 }))
        .filter((x) => !seen.has(x.p.canonicalKey))
        .sort((a, b) => (b.yr - a.yr) || (a.idx - b.idx));
      for (const item of rest) {
        selected.push(item.p);
        if (selected.length >= safeBatch) break;
      }
    }
    return { papers: selected, mode: "top_relevant", totalUnindexed };
  }

  function packVectorsToFloat32Bytes(vectors, dims) {
    const list = Array.isArray(vectors) ? vectors : [];
    const d = Math.max(1, Number(dims) || (list[0] && list[0].length) || RAG_DEFAULT_EMBED_DIMS);
    const f32 = new Float32Array(list.length * d);
    for (let i = 0; i < list.length; i += 1) {
      const row = list[i];
      if (!row) continue;
      const base = i * d;
      const lim = Math.min(d, row.length);
      for (let j = 0; j < lim; j += 1) {
        f32[base + j] = Number(row[j]) || 0;
      }
    }
    return new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
  }

  function unpackFloat32BytesToVectors(bytes, count, dims) {
    if (!bytes || !count || !dims) return [];
    const u8 = bytes instanceof Uint8Array
      ? bytes
      : (ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes));
    const expectedBytes = count * dims * 4;
    if (u8.byteLength < expectedBytes) return [];
    const aligned = new Uint8Array(expectedBytes);
    aligned.set(u8.subarray(0, expectedBytes));
    const f32 = new Float32Array(aligned.buffer);
    const out = new Array(count);
    for (let i = 0; i < count; i += 1) {
      out[i] = f32.subarray(i * dims, (i + 1) * dims);
    }
    return out;
  }

  // =========================================================================
  // v0.11.8 Privacy-Safe Anonymous Feature Telemetry Sanitizer & Batcher
  // =========================================================================

  const _TELEMETRY_EVENT_RE = /^[a-z][a-z0-9_]{1,63}$/;
  const _TELEMETRY_KEY_RE = /^[a-z][a-z0-9_]{0,31}$/;
  const _TELEMETRY_FORBIDDEN_KEY_PARTS = [
    "title", "text", "content", "prompt", "question", "answer", "query",
    "path", "file", "author", "email", "phone", "token", "secret",
    "note", "quote", "abstract", "url", "ip", "body", "snippet",
  ];

  function sanitizeTelemetryProps(rawProps) {
    if (!rawProps || typeof rawProps !== "object") return {};
    const out = {};
    let cnt = 0;
    for (const [rawK, rawV] of Object.entries(rawProps)) {
      if (cnt >= 10) break;
      const k = String(rawK || "").trim().toLowerCase();
      if (!k || !_TELEMETRY_KEY_RE.test(k)) continue;
      if (_TELEMETRY_FORBIDDEN_KEY_PARTS.some((bad) => k.includes(bad))) continue;
      if (typeof rawV === "boolean") {
        out[k] = rawV;
        cnt += 1;
      } else if (typeof rawV === "number" && Number.isFinite(rawV)) {
        out[k] = Math.max(-1000000, Math.min(1000000, Math.round(rawV * 1000) / 1000));
        cnt += 1;
      } else if (typeof rawV === "string") {
        const v = rawV.trim();
        if (v && v.length <= 48 && !/[\r\n]/.test(v)) {
          out[k] = v;
          cnt += 1;
        }
      }
    }
    return out;
  }

  function sanitizeTelemetryEvent(eventName, props = {}, tsMs = Date.now()) {
    const name = String(eventName || "").trim().toLowerCase();
    if (!_TELEMETRY_EVENT_RE.test(name)) return null;
    const safeTs = Number.isFinite(Number(tsMs)) ? Math.round(Number(tsMs)) : Date.now();
    return {
      event_name: name,
      props: sanitizeTelemetryProps(props),
      ts_ms: safeTs,
    };
  }

  function createTelemetryBatcher({
    maxBatch = 10,
    maxQueue = 80,
    flushIntervalMs = 25000,
    onFlush = null,
    setTimeoutFn = null,
    clearTimeoutFn = null,
  } = {}) {
    const queue = [];
    let timer = null;
    let flushing = false;
    const safeMaxBatch = Math.max(1, Math.min(50, Number(maxBatch) || 10));
    const safeMaxQueue = Math.max(safeMaxBatch, Number(maxQueue) || 80);
    const safeInterval = Math.max(500, Number(flushIntervalMs) || 25000);

    const cancelTimer = () => {
      if (timer && typeof clearTimeoutFn === "function") {
        try { clearTimeoutFn(timer); } catch {}
      }
      timer = null;
    };

    const flush = async () => {
      cancelTimer();
      if (flushing || !queue.length || typeof onFlush !== "function") return 0;
      flushing = true;
      const batch = queue.splice(0, Math.min(50, queue.length));
      try {
        await onFlush(batch);
        return batch.length;
      } catch {
        return 0;
      } finally {
        flushing = false;
        if (queue.length && typeof setTimeoutFn === "function") {
          try { timer = setTimeoutFn(() => { void flush(); }, safeInterval); } catch {}
        }
      }
    };

    const track = (eventName, props = {}, tsMs = Date.now()) => {
      const ev = sanitizeTelemetryEvent(eventName, props, tsMs);
      if (!ev) return false;
      if (queue.length >= safeMaxQueue) queue.shift();
      queue.push(ev);
      if (queue.length >= safeMaxBatch) {
        void flush();
      } else if (!timer && typeof setTimeoutFn === "function") {
        try { timer = setTimeoutFn(() => { void flush(); }, safeInterval); } catch {}
      }
      return true;
    };

    const clear = () => {
      cancelTimer();
      queue.length = 0;
    };

    return {
      track,
      flush,
      clear,
      size: () => queue.length,
    };
  }

  const exportsObj = {
    COMPLETED_JOB_RETENTION_MS,
    COMPLETED_JOB_PRUNE_MS,
    MAX_COMPLETED_JOB_ENTRIES,
    DEFAULT_CONTEXT_MAX_CHARS,
    QUICK_PROMPTS,
    PROMPT_CONTEXT_TYPES,
    DEFAULT_CUSTOM_PROMPTS,
    DEFAULT_NOTE_TEMPLATES,
    SELECTION_ACTIONS,
    escapeHtml,
    formatCitationsPlain,
    parseCompletedJobs,
    recordCompletedJob,
    getActiveJobForItemKeys,
    removeCompletedJobById,
    trimContextText,
    buildShortPaperPill,
    formatCompactCredits,
    buildItemMetadataSummary,
    parseSseEventBlock,
    parseSseStream,
    parseCitationPage,
    parseLatexToMathAst,
    latexToUnicodePlain,
    tokenizeInlineMarkdown,
    slicePagesText,
    parsePageRangeInput,
    buildActivePageHint,
    appendActivePageHintToQuestion,
    mergeSelectionSnippet,
    projectPdfRectToPercent,
    formatSelectedSnippetsForPrompt,
    buildAnnotationComment,
    splitMarkdownTableRow,
    parseMarkdownTableSeparator,
    parseMarkdownBlocks,
    parseCustomPrompts,
    upsertCustomPrompt,
    deleteCustomPrompt,
    moveCustomPrompt,
    parseNoteTemplates,
    upsertNoteTemplate,
    deleteNoteTemplate,
    buildTemplateFillPrompt,
    buildTemplateNoteHtml,
    renderMarkdownToHtml,
    buildZoteroNoteHtml,
    COPILOT_HISTORY_SCHEMA_VERSION,
    COPILOT_HISTORY_MAX_PAPERS,
    COPILOT_HISTORY_MAX_TURNS_PER_PAPER,
    ONE_CLICK_CONFIG_PREFIX,
    sanitizeTurnForStorage,
    parsePersistedHistoryStore,
    upsertPersistedPaperHistory,
    serializePersistedHistoryStore,
    isValidMingSeekServerUrl,
    isValidMingSeekToken,
    encodeOneClickConfigCode,
    parseOneClickConfigInput,
    isAllowedLocalConfigureOrigin,
    AI_OUTLINE_MAX_SECTIONS,
    sanitizeOutlineSection,
    sanitizeOutlineForStorage,
    DEFAULT_OUTLINE_PRESETS,
    DEFAULT_OUTLINE_SETTINGS,
    normalizeOutlineSettings,
    filterOutlineSectionsByDepth,
    repairJsonLatexEscapes,
    normalizeBareMathInText,
    buildAiOutlinePrompt,
    parseAiOutlineResponse,
    buildOutlineAskPrompt,
    buildOutlineNoteHtml,
    buildOutlinePlainMarkdown,
    MULTI_PAPER_MAX_ITEMS,
    MULTI_PAPER_MAX_SESSIONS,
    MULTI_PAPER_CONTEXT_BUDGET,
    MULTI_PAPER_PRESETS,
    sanitizeMultiPaperRef,
    upsertPersistedMultiSession,
    deletePersistedMultiSession,
    buildMultiPaperContext,
    buildMultiPaperReviewNoteHtml,
    buildMultiPaperPlainMarkdown,
    filterLibraryItemsForPicker,
    GENERAL_CHAT_PRESETS,
    RADAR_PRESETS,
    upsertPersistedGeneralHistory,
    MODE_HISTORY_MAX_SESSIONS,
    deriveSessionTitleFromTurns,
    upsertPersistedSingleSession,
    deletePersistedSingleSession,
    upsertPersistedRadarSession,
    deletePersistedRadarSession,
    upsertPersistedGeneralSession,
    deletePersistedGeneralSession,
    stripNoteHtmlToText,
    formatAnnotationsAndNotesExtras,
    buildLibraryRadarContext,
    extractCitedPaperIndices,
    parseStudioRect,
    DEFAULT_SSE_IDLE_TIMEOUT_MS,
    createSseTimeoutError,
    AI_ANNOTATE_COMMENT_PREFIX,
    AUTO_ANNOTATE_MAX_HIGHLIGHTS,
    AUTO_ANNOTATE_CATEGORIES,
    normalizeAutoAnnotateCategory,
    buildAutoAnnotatePrompt,
    parseAutoAnnotateResponse,
    sanitizeAutoAnnotationsForStorage,
    buildAutoAnnotateComment,
    matchQuoteToZoteroChars,
    matchQuoteToPdfTextItems,
    buildAutoAnnotateSummaryNoteHtml,
    NOTE_WRITING_PRESETS,
    buildNoteWritingContext,
    buildNoteInsertHtml,
    BATCH_MAX_ITEMS,
    BATCH_TASK_TYPES,
    createBatchJobQueue,
    summarizeBatchProgress,
    MAX_POPUP_CUSTOM_PROMPTS,
    DEFAULT_TOGGLE_SHORTCUT,
    SHORTCUT_PRESETS,
    getSelectionPopupCustomPrompts,
    toggleCustomPromptInPopup,
    normalizeShortcutSpec,
    formatShortcutLabel,
    matchesShortcutEvent,
    formatKeyEventAsShortcut,
    BIRDSEYE_MAX_GROUPS,
    BIRDSEYE_MAX_CARDS_PER_GROUP,
    BIRDSEYE_MAX_CONCEPTS,
    BIRDSEYE_MAX_EDGES,
    BIRDSEYE_GROUP_PALETTE,
    MULTI_BIRDSEYE_MIN_ITEMS,
    MULTI_BIRDSEYE_MAX_ITEMS,
    MULTI_BIRDSEYE_MAX_RECORDS,
    BIRDSEYE_PAPER_BADGE_COLORS,
    formatBirdseyePaperCircle,
    getBirdseyePaperBadgeStyle,
    buildMultiBirdseyeKey,
    getBirdseyePaletteByCode,
    buildBirdseyeCanvasPrompt,
    buildMultiBirdseyeCanvasPrompt,
    computeBirdseyeCanvasLayout,
    computeBirdseyeEdgeRoute,
    parseBirdseyeCanvasResponse,
    parseMultiBirdseyeCanvasResponse,
    sanitizeBirdseyeForStorage,
    upsertPersistedMultiBirdseye,
    deletePersistedMultiBirdseye,
    sanitizeSafeFilename,
    buildZoteroOpenPdfUrl,
    buildObsidianOpenUri,
    exportBirdseyeToObsidianCanvasJson,
    buildBirdseyeMarkdown,
    buildBirdseyeNoteHtml,
    buildBirdseyeCardAskPrompt,
    parseObsidianCanvasToBirdseye,
    REGION_CROP_PRESETS,
    computeRegionCropRect,
    buildRegionScreenshotPrompt,
    ORGANIZE_MAX_ITEMS,
    ORGANIZE_CHUNK_SIZE,
    ORGANIZE_DEFAULT_OPTIONS,
    normalizeOrganizeOptions,
    normalizeCollectionPath,
    normalizeCollectionPathKey,
    splitCollectionPathSegments,
    buildCollectionPathIndex,
    resolveCollectionCandidate,
    sanitizeOrganizeTag,
    collectTopExistingTags,
    buildOrganizePrompt,
    parseOrganizeResponse,
    mergeOrganizeChunkPlans,
    computeOrganizePlanSummary,
    buildOrganizeApplyOps,
    RAG_INDEX_SCHEMA_VERSION,
    RAG_DEFAULT_EMBED_DIMS,
    RAG_EMBED_BATCH_SIZE,
    RAG_DEFAULT_CHUNK_CHARS,
    RAG_DEFAULT_OVERLAP_CHARS,
    RAG_MAX_CHUNKS_PER_PAPER,
    RAG_SINGLE_LONG_THRESHOLD_CHARS,
    RAG_AUTO_INDEX_SMALL_SCOPE_MAX,
    RAG_AUTO_INDEX_LARGE_SCOPE_BATCH,
    hashRagContent,
    stripTrailingReferencesFromPages,
    chunkPaperForRag,
    tokenizeForRagBm25,
    cosineSimilarityFloat32,
    searchRagHybrid,
    applyRagRerankResults,
    packRagKnowledgeBaseContext,
    packSinglePaperRagContext,
    selectRagPapersForAutoIndex,
    packVectorsToFloat32Bytes,
    unpackFloat32BytesToVectors,
    sanitizeTelemetryProps,
    sanitizeTelemetryEvent,
    createTelemetryBatcher,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  globalScope.MingSeekCopilot = exportsObj;
})(typeof _globalThis !== "undefined" ? _globalThis : (typeof globalThis !== "undefined" ? globalThis : this));
