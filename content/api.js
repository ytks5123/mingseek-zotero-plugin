/* MingSeek SaaS API client for Zotero 7-11 plugin (also importable in Node tests). */
(function (globalScope) {
  "use strict";

  const FALLBACK_WEBP_BASE64 = "UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=";

  function isFormDataObject(val, FormDataCtor) {
    if (!val || typeof val !== "object") return false;
    if (FormDataCtor && val instanceof FormDataCtor) return true;
    return Object.prototype.toString.call(val) === "[object FormData]" && typeof val.append === "function";
  }

  function toByteArray(input, TargetUint8Array = Uint8Array) {
    const Ctor = typeof TargetUint8Array === "function" ? TargetUint8Array : Uint8Array;
    if (!input || typeof input !== "object") return null;

    const tag = Object.prototype.toString.call(input);
    const isArrayBuf = tag === "[object ArrayBuffer]" || tag === "[object SharedArrayBuffer]";
    if (isArrayBuf) {
      const len = Number(input.byteLength || 0);
      try {
        const direct = new Ctor(input);
        if (direct.byteLength === len) return direct;
      } catch {
        // fallback copy below
      }
      const src = new Uint8Array(input);
      const out = new Ctor(len);
      try {
        out.set(src);
      } catch {
        for (let i = 0; i < len; i++) out[i] = src[i];
      }
      return out;
    }

    const isView = ArrayBuffer.isView(input) || tag === "[object Uint8Array]" || (typeof input.byteLength === "number" && input.buffer && typeof input.byteOffset === "number");
    if (!isView) return null;

    const len = Number(input.byteLength || 0);
    if (
      input instanceof Ctor &&
      Number(input.byteOffset || 0) === 0 &&
      input.buffer &&
      Number(input.buffer.byteLength || 0) === len
    ) {
      return input;
    }

    if (tag === "[object Uint8Array]" || input.BYTES_PER_ELEMENT === 1) {
      const out = new Ctor(len);
      try {
        out.set(input);
      } catch {
        for (let i = 0; i < len; i++) out[i] = input[i];
      }
      return out;
    }

    const src = new Uint8Array(input.buffer, Number(input.byteOffset || 0), len);
    const out = new Ctor(len);
    try {
      out.set(src);
    } catch {
      for (let i = 0; i < len; i++) out[i] = src[i];
    }
    return out;
  }

  function decodeBase64ToBytes(b64, atobFn = null, Uint8ArrayCtor = Uint8Array) {
    const Ctor = typeof Uint8ArrayCtor === "function" ? Uint8ArrayCtor : Uint8Array;
    const decoder = atobFn || (typeof atob === "function" ? atob : null);
    if (decoder) {
      const bin = decoder(b64);
      const out = new Ctor(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    if (typeof Buffer !== "undefined") {
      const buf = Buffer.from(b64, "base64");
      const out = new Ctor(buf.length);
      for (let i = 0; i < buf.length; i++) out[i] = buf[i];
      return out;
    }
    throw new Error("Base64 decoder unavailable");
  }

  function normalizeServerUrl(url) {
    const cleaned = String(url || "https://mingseek.com").trim().replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(cleaned)) {
      throw new Error("明识服务地址必须以 http:// 或 https:// 开头");
    }
    return cleaned;
  }

  function extractErrorMessage(payload, status) {
    if (payload && typeof payload === "object") {
      if (typeof payload.detail === "string" && payload.detail.trim()) return payload.detail.trim();
      if (Array.isArray(payload.detail) && payload.detail.length) {
        return payload.detail.map((d) => (d && d.msg ? d.msg : String(d))).join("; ");
      }
      if (typeof payload.message === "string" && payload.message.trim()) return payload.message.trim();
    }
    if (status === 401) return "API 密钥无效或已撤销，请在明识网页端重新生成。";
    if (status === 402) return "账户积分不足，请先在明识网页端充值积分。";
    if (status === 403) return "无权执行此操作，请检查 API 密钥权限。";
    if (status === 404) return "请求的资源不存在或已过期。";
    if (status === 409) return "该任务的双语结构化数据暂不可用。";
    if (status === 410) return "该翻译任务的云端文件已超过 7 天保留期。";
    if (status === 413) return "文件体积超过服务端上限（200 MB）。";
    if (status === 429) return "请求过于频繁，请稍后再试。";
    if (status === 503) return "AI 研读服务暂不可用，请稍后再试。";
    return `明识服务请求失败（HTTP ${status}）`;
  }

  function createIdempotencyKey(cryptoObj = null) {
    const c = cryptoObj || (typeof crypto !== "undefined" ? crypto : null);
    if (c && typeof c.randomUUID === "function") {
      return `zotero-${c.randomUUID()}`;
    }
    return `zotero-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  function sanitizeFilename(name, fallback = "document.pdf") {
    const cleaned = String(name || "")
      .replace(/[\\/:*?"<>|\x00-\x1f]+/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
    return cleaned || fallback;
  }

  class MingSeekApiClient {
    constructor({
      serverUrl,
      apiToken,
      fetchImpl = null,
      FormDataCtor = null,
      BlobCtor = null,
      Uint8ArrayCtor = null,
      atobFn = null,
      cryptoObj = null,
      TextDecoderCtor = null,
    }) {
      this.serverUrl = normalizeServerUrl(serverUrl);
      this.apiToken = String(apiToken || "").trim();
      this.fetchImpl = fetchImpl || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
      this.FormDataCtor = FormDataCtor || (typeof FormData === "function" ? FormData : null);
      this.BlobCtor = BlobCtor || (typeof Blob === "function" ? Blob : null);
      this.Uint8ArrayCtor = Uint8ArrayCtor || Uint8Array;
      this.atobFn = atobFn || (typeof atob === "function" ? atob : null);
      this.cryptoObj = cryptoObj || (typeof crypto !== "undefined" ? crypto : null);
      this.TextDecoderCtor = TextDecoderCtor || (typeof TextDecoder === "function" ? TextDecoder : null);
      if (!this.fetchImpl) {
        throw new Error("当前 Zotero 环境缺少 fetch 接口");
      }
      if (!this.apiToken) {
        throw new Error("请先在「设置 → 明识翻译」中填入个人 API 密钥（msk_...）");
      }
    }

    _authHeaders(extra = {}) {
      return {
        Authorization: `Bearer ${this.apiToken}`,
        ...extra,
      };
    }

    async requestJson(path, { method = "GET", body = undefined, headers = {} } = {}) {
      const reqHeaders = this._authHeaders(headers);
      let reqBody = body;
      if (body !== undefined && typeof body === "object" && !isFormDataObject(body, this.FormDataCtor)) {
        reqHeaders["Content-Type"] = "application/json";
        reqBody = JSON.stringify(body);
      }
      const resp = await this.fetchImpl(`${this.serverUrl}${path}`, {
        method,
        headers: reqHeaders,
        body: reqBody,
      });
      const text = await resp.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { detail: text.slice(0, 300) };
        }
      }
      if (!resp.ok) {
        const err = new Error(extractErrorMessage(data, resp.status));
        err.status = resp.status;
        err.payload = data;
        throw err;
      }
      return data;
    }

    async testConnection() {
      const [me, usage, models, glossaries] = await Promise.all([
        this.requestJson("/v1/me"),
        this.requestJson("/v1/usage"),
        this.requestJson("/v1/llm-models").catch(() => []),
        this.requestJson("/v1/glossaries").catch(() => []),
      ]);
      const activeGlossaries = Array.isArray(glossaries)
        ? glossaries.filter((g) => g && g.status === "active" && g.published_version)
        : [];
      return {
        user: me && me.user ? me.user : {},
        usage: usage || {},
        models: Array.isArray(models) ? models : [],
        glossaries: activeGlossaries,
      };
    }

    async uploadToSignedPost(uploadUrl, fields, bytes, filename, contentType) {
      const FD = this.FormDataCtor;
      const BL = this.BlobCtor;
      if (!FD || !BL) {
        throw new Error("当前 Zotero 环境缺少 FormData/Blob 接口");
      }
      const safeBytes = toByteArray(bytes, this.Uint8ArrayCtor);
      if (!safeBytes || safeBytes.byteLength === 0) {
        throw new Error("上传内容为空");
      }
      const form = new FD();
      for (const [k, v] of Object.entries(fields || {})) {
        form.append(k, String(v));
      }
      const blob = new BL([safeBytes], { type: contentType });
      form.append("file", blob, filename);

      const targetUrl = /^https?:\/\//i.test(uploadUrl)
        ? uploadUrl
        : `${this.serverUrl}${uploadUrl.startsWith("/") ? "" : "/"}${uploadUrl}`;
      const resp = await this.fetchImpl(targetUrl, {
        method: "POST",
        body: form,
      });
      if (!resp.ok && resp.status !== 204) {
        const preview = (await resp.text().catch(() => "")).slice(0, 240);
        throw new Error(`对象存储上传失败（HTTP ${resp.status}）${preview ? `: ${preview}` : ""}`);
      }
    }

    async uploadPdfAndCreateJob({
      pdfBytes,
      filename,
      sourceLanguage = "auto",
      targetLanguage = "zh",
      llmModelId = "",
      glossaryId = "",
      translateImages = true,
      thumbnailBytes = null,
    }) {
      const normalizedPdf = toByteArray(pdfBytes, this.Uint8ArrayCtor);
      if (!normalizedPdf || normalizedPdf.byteLength === 0) {
        throw new Error("PDF 文件为空，无法上传");
      }
      const safeName = sanitizeFilename(filename, "paper.pdf");
      const finalName = safeName.toLowerCase().endsWith(".pdf") ? safeName : `${safeName}.pdf`;

      const init = await this.requestJson("/v1/uploads", {
        method: "POST",
        body: {
          filename: finalName,
          content_type: "application/pdf",
          content_length: normalizedPdf.byteLength,
        },
      });

      const normalizedThumb = toByteArray(thumbnailBytes, this.Uint8ArrayCtor);
      const thumbBytes = normalizedThumb && normalizedThumb.byteLength >= 12
        ? normalizedThumb
        : decodeBase64ToBytes(FALLBACK_WEBP_BASE64, this.atobFn, this.Uint8ArrayCtor);

      await Promise.all([
        this.uploadToSignedPost(
          init.upload_url,
          init.upload_fields,
          normalizedPdf,
          finalName,
          "application/pdf"
        ),
        this.uploadToSignedPost(
          init.thumbnail_upload_url,
          init.thumbnail_upload_fields,
          thumbBytes,
          "thumbnail.webp",
          "image/webp"
        ),
      ]);

      const doc = await this.requestJson(`/v1/documents/${init.document_id}/complete`, {
        method: "POST",
      });

      const srcLang = ["auto", "en", "zh"].includes(sourceLanguage) ? sourceLanguage : "auto";
      const tgtLang = ["zh", "en"].includes(targetLanguage) ? targetLanguage : "zh";
      const normalizedSrc = srcLang !== "auto" && srcLang === tgtLang ? "auto" : srcLang;

      const jobPayload = {
        document_id: init.document_id,
        source_language: normalizedSrc,
        target_language: tgtLang,
        output_format: "translated_pdf",
        translate_images: Boolean(translateImages),
      };
      if (llmModelId) jobPayload.llm_model_id = llmModelId;
      if (glossaryId) jobPayload.glossary_ids = [glossaryId];

      const job = await this.requestJson("/v1/jobs", {
        method: "POST",
        headers: { "Idempotency-Key": createIdempotencyKey(this.cryptoObj) },
        body: jobPayload,
      });

      return { document: doc, job };
    }

    async getJob(jobId) {
      return this.requestJson(`/v1/jobs/${jobId}`);
    }

    async downloadTranslatedPdf(jobId) {
      const link = await this.requestJson(`/v1/jobs/${jobId}/download`);
      const targetUrl = /^https?:\/\//i.test(link.url)
        ? link.url
        : `${this.serverUrl}${link.url.startsWith("/") ? "" : "/"}${link.url}`;
      const resp = await this.fetchImpl(targetUrl, { method: "GET" });
      if (!resp.ok) {
        throw new Error(`下载译文 PDF 失败（HTTP ${resp.status}）`);
      }
      return toByteArray(await resp.arrayBuffer(), this.Uint8ArrayCtor);
    }

    async downloadComparisonPdf(jobId) {
      const resp = await this.fetchImpl(`${this.serverUrl}/v1/jobs/${jobId}/comparison-download`, {
        method: "GET",
        headers: this._authHeaders(),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        let data = null;
        try { data = JSON.parse(text); } catch { /* ignore */ }
        throw new Error(extractErrorMessage(data, resp.status));
      }
      return toByteArray(await resp.arrayBuffer(), this.Uint8ArrayCtor);
    }

    _resolveCopilotHelper() {
      if (globalScope.MingSeekCopilot && typeof globalScope.MingSeekCopilot.parseSseStream === "function") {
        return globalScope.MingSeekCopilot;
      }
      if (typeof require === "function") {
        try {
          return require("./copilot.js");
        } catch {
          // ignore
        }
      }
      throw new Error("缺少 MingSeekCopilot 流式解析模块");
    }

    async getCopilotQuota() {
      return this.requestJson("/v1/copilot/quota");
    }

    async _postSse(path, payload, { signal = undefined, onDelta = null, onReasoning = null, onDone = null, onError = null } = {}) {
      const copilotHelper = this._resolveCopilotHelper();
      const resp = await this.fetchImpl(`${this.serverUrl}${path}`, {
        method: "POST",
        headers: this._authHeaders({
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        }),
        body: JSON.stringify(payload),
        signal,
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        let data = null;
        if (text) {
          try {
            data = JSON.parse(text);
          } catch {
            data = { detail: text.slice(0, 300) };
          }
        }
        const err = new Error(extractErrorMessage(data, resp.status));
        err.status = resp.status;
        err.payload = data;
        throw err;
      }
      return copilotHelper.parseSseStream(resp, {
        onDelta,
        onReasoning,
        onDone,
        onError,
        TextDecoderCtor: this.TextDecoderCtor,
      });
    }

    async streamJobCopilotChat(
      jobId,
      { question, selectedText = "", imageDataUrl = "", blockId = null, history = [], signal = undefined, onDelta = null, onReasoning = null, onDone = null } = {}
    ) {
      const body = {
        question: String(question || "").trim(),
        history: Array.isArray(history) ? history : [],
      };
      if (blockId) body.block_id = String(blockId);
      const cleanSel = String(selectedText || "").trim();
      if (cleanSel) body.selected_text = cleanSel.slice(0, 4000);
      const cleanImg = String(imageDataUrl || "").trim();
      if (cleanImg) body.image_data_url = cleanImg;
      return this._postSse(`/v1/jobs/${jobId}/copilot/chat`, body, { signal, onDelta, onReasoning, onDone });
    }

    async streamTextCopilotChat({
      question,
      title = "",
      metadata = "",
      contextText = "",
      selectedText = "",
      imageDataUrl = "",
      history = [],
      sourceApp = "zotero",
      signal = undefined,
      onDelta = null,
      onReasoning = null,
      onDone = null,
    } = {}) {
      const body = {
        question: String(question || "").trim(),
        title: String(title || "").trim().slice(0, 300),
        metadata: String(metadata || "").trim().slice(0, 2000),
        context_text: String(contextText || "").trim().slice(0, 32000),
        selected_text: String(selectedText || "").trim().slice(0, 4000),
        history: Array.isArray(history) ? history : [],
        source_app: String(sourceApp || "zotero").slice(0, 32),
      };
      const cleanImg = String(imageDataUrl || "").trim();
      if (cleanImg) body.image_data_url = cleanImg;
      return this._postSse("/v1/copilot/text-chat", body, { signal, onDelta, onReasoning, onDone });
    }

    async streamDualChannelCopilotChat({
      jobId = "",
      question,
      title = "",
      metadata = "",
      contextText = "",
      selectedText = "",
      imageDataUrl = "",
      history = [],
      signal = undefined,
      onDelta = null,
      onReasoning = null,
      onDone = null,
      onFallbackToText = null,
    } = {}) {
      const cleanJobId = String(jobId || "").trim();
      if (cleanJobId) {
        let emittedDelta = false;
        try {
          const res = await this.streamJobCopilotChat(cleanJobId, {
            question,
            selectedText,
            imageDataUrl,
            history,
            signal,
            onReasoning: (piece, full) => {
              emittedDelta = true;
              if (typeof onReasoning === "function") onReasoning(piece, full);
            },
            onDelta: (piece, full) => {
              emittedDelta = true;
              if (typeof onDelta === "function") onDelta(piece, full);
            },
            onDone,
          });
          return { ...res, channel: "job", fellBackFromJob: false };
        } catch (err) {
          const st = err && typeof err.status === "number" ? err.status : 0;
          if (!emittedDelta && (st === 404 || st === 409 || st === 410)) {
            if (typeof onFallbackToText === "function") {
              try {
                onFallbackToText(st, err);
              } catch {
                // ignore callback error
              }
            }
            const fallbackRes = await this.streamTextCopilotChat({
              question,
              title,
              metadata,
              contextText,
              selectedText,
              imageDataUrl,
              history,
              signal,
              onDelta,
              onReasoning,
              onDone,
            });
            return { ...fallbackRes, channel: "text", fellBackFromJob: true };
          }
          throw err;
        }
      }
      const res = await this.streamTextCopilotChat({
        question,
        title,
        metadata,
        contextText,
        selectedText,
        imageDataUrl,
        history,
        signal,
        onDelta,
        onReasoning,
        onDone,
      });
      return { ...res, channel: "text", fellBackFromJob: false };
    }
  }

  const exportsObj = {
    MingSeekApiClient,
    FALLBACK_WEBP_BASE64,
    decodeBase64ToBytes,
    toByteArray,
    normalizeServerUrl,
    sanitizeFilename,
    extractErrorMessage,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  globalScope.MingSeekApi = exportsObj;
})(typeof _globalThis !== "undefined" ? _globalThis : (typeof globalThis !== "undefined" ? globalThis : this));
