/* MingSeek Zotero 7-11 Plugin Core Controller */
(function (globalScope) {
  "use strict";

  const PREF_PREFIX = "extensions.mingseek.";
  const POLL_INTERVAL_MS = 4000;
  const MAX_POLL_AGE_MS = 24 * 60 * 60 * 1000;
  const TRANSLATED_TITLE_PREFIX = "[明识译文] ";
  const COMPARISON_TITLE_PREFIX = "[明识对照] ";
  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  const COPILOT_PANE_ID = "mingseek-copilot-section";
  const COPILOT_STYLE_ID = "mingseek-copilot-style";
  const FULLTEXT_CACHE_LIMIT = 20;
  const QUOTA_CACHE_TTL_MS = 60 * 1000;

  function createHtmlEl(doc, tag, className = "", text = "") {
    const el = typeof doc.createElementNS === "function"
      ? doc.createElementNS(XHTML_NS, tag)
      : doc.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function ensureCopilotStyles(doc) {
    if (!doc || doc.getElementById(COPILOT_STYLE_ID)) return;
    const style = createHtmlEl(doc, "style");
    style.id = COPILOT_STYLE_ID;
    style.textContent = `
      .ms-cp-root {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12.5px;
        line-height: 1.5;
        color: var(--fill-primary, #1f2937);
        padding: 4px 2px 6px;
        box-sizing: border-box;
      }
      .ms-cp-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ms-cp-badges {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ms-cp-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        border: 1px solid transparent;
      }
      .ms-cp-badge-job {
        background: rgba(16, 185, 129, 0.14);
        color: #047857;
        border-color: rgba(16, 185, 129, 0.32);
      }
      .ms-cp-badge-text {
        background: rgba(59, 130, 246, 0.14);
        color: #1d4ed8;
        border-color: rgba(59, 130, 246, 0.30);
      }
      .ms-cp-badge-meta {
        background: rgba(245, 158, 11, 0.14);
        color: #b45309;
        border-color: rgba(245, 158, 11, 0.32);
      }
      .ms-cp-quota {
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
      }
      .ms-cp-top-actions {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .ms-cp-mini-btn {
        appearance: none;
        background: transparent;
        border: 1px solid var(--color-border, rgba(128, 128, 128, 0.32));
        border-radius: 5px;
        padding: 2px 7px;
        font-size: 11px;
        color: var(--fill-primary, inherit);
        cursor: pointer;
      }
      .ms-cp-mini-btn:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.12);
      }
      .ms-cp-mini-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .ms-cp-banner {
        padding: 7px 9px;
        border-radius: 6px;
        font-size: 11.5px;
        background: rgba(245, 158, 11, 0.12);
        border: 1px solid rgba(245, 158, 11, 0.30);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ms-cp-banner-err {
        background: rgba(239, 68, 68, 0.10);
        border-color: rgba(239, 68, 68, 0.30);
        color: #b91c1c;
      }
      .ms-cp-quote {
        padding: 6px 8px;
        border-left: 3px solid var(--accent-blue, #2563eb);
        background: rgba(37, 99, 235, 0.08);
        border-radius: 0 6px 6px 0;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 6px;
      }
      .ms-cp-quote-text {
        font-size: 11.5px;
        color: var(--fill-primary, inherit);
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        word-break: break-word;
      }
      .ms-cp-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .ms-cp-chip {
        appearance: none;
        border: 1px solid var(--color-border, rgba(128, 128, 128, 0.32));
        background: transparent;
        color: var(--fill-primary, inherit);
        border-radius: 999px;
        padding: 2px 9px;
        font-size: 11.5px;
        cursor: pointer;
      }
      .ms-cp-chip:hover:not(:disabled) {
        border-color: var(--accent-blue, #2563eb);
        color: var(--accent-blue, #2563eb);
      }
      .ms-cp-chip-highlight {
        border-color: rgba(37, 99, 235, 0.55);
        background: rgba(37, 99, 235, 0.09);
      }
      .ms-cp-messages {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 120px;
        max-height: 360px;
        overflow-y: auto;
        padding: 6px;
        border: 1px solid var(--color-border, rgba(128, 128, 128, 0.25));
        border-radius: 7px;
        background: var(--material-background, rgba(128, 128, 128, 0.04));
      }
      .ms-cp-empty {
        font-size: 11.5px;
        color: var(--fill-secondary, #6b7280);
        text-align: center;
        padding: 24px 10px;
      }
      .ms-cp-msg {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 7px 9px;
        border-radius: 7px;
        word-break: break-word;
      }
      .ms-cp-msg-user {
        align-self: flex-end;
        max-width: 92%;
        background: rgba(37, 99, 235, 0.13);
        border: 1px solid rgba(37, 99, 235, 0.22);
      }
      .ms-cp-msg-assistant {
        align-self: stretch;
        background: rgba(128, 128, 128, 0.07);
        border: 1px solid var(--color-border, rgba(128, 128, 128, 0.20));
      }
      .ms-cp-msg-body p { margin: 0 0 5px; }
      .ms-cp-msg-body p:last-child { margin-bottom: 0; }
      .ms-cp-msg-body h4 { margin: 6px 0 4px; font-size: 12.5px; font-weight: 700; }
      .ms-cp-msg-body ul, .ms-cp-msg-body ol { margin: 3px 0 5px 16px; padding: 0; }
      .ms-cp-msg-body li { margin: 2px 0; }
      .ms-cp-msg-body blockquote {
        margin: 4px 0;
        padding: 3px 8px;
        border-left: 2px solid var(--color-border, #9ca3af);
        opacity: 0.9;
      }
      .ms-cp-msg-body pre {
        margin: 4px 0;
        padding: 6px 8px;
        border-radius: 5px;
        background: rgba(15, 23, 42, 0.08);
        overflow-x: auto;
        font-size: 11.5px;
      }
      .ms-cp-msg-body code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11.5px;
        padding: 1px 4px;
        border-radius: 3px;
        background: rgba(128, 128, 128, 0.14);
      }
      .ms-cp-msg-body pre code { padding: 0; background: transparent; }
      .ms-cp-cite {
        display: inline-block;
        padding: 0 4px;
        margin: 0 1px;
        border-radius: 4px;
        font-size: 10.5px;
        font-weight: 600;
        background: rgba(37, 99, 235, 0.14);
        color: #1d4ed8;
      }
      .ms-cp-msg-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-top: 2px;
        padding-top: 4px;
        border-top: 1px dashed var(--color-border, rgba(128, 128, 128, 0.20));
        font-size: 10.5px;
        color: var(--fill-secondary, #6b7280);
      }
      .ms-cp-msg-btns {
        display: flex;
        gap: 4px;
      }
      .ms-cp-composer {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ms-cp-input {
        width: 100%;
        min-height: 52px;
        max-height: 120px;
        resize: vertical;
        padding: 6px 8px;
        box-sizing: border-box;
        font: inherit;
        font-size: 12px;
        color: var(--fill-primary, inherit);
        background: var(--material-background, transparent);
        border: 1px solid var(--color-border, rgba(128, 128, 128, 0.35));
        border-radius: 6px;
      }
      .ms-cp-composer-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .ms-cp-hint {
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
      }
      .ms-cp-send-btn {
        appearance: none;
        border: none;
        border-radius: 6px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 600;
        color: #ffffff;
        background: var(--accent-blue, #2563eb);
        cursor: pointer;
      }
      .ms-cp-send-btn:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .ms-cp-stop-btn {
        background: #dc2626;
      }
      @media (prefers-color-scheme: dark) {
        .ms-cp-badge-job { color: #6ee7b7; }
        .ms-cp-badge-text { color: #93c5fd; }
        .ms-cp-badge-meta { color: #fcd34d; }
        .ms-cp-banner-err { color: #fca5a5; }
        .ms-cp-cite { color: #93c5fd; }
      }
    `;
    const parent = doc.head || doc.documentElement;
    if (parent) parent.appendChild(style);
  }

  function appendInlineMarkdownNodes(doc, parent, text, copilotMod) {
    const tokens = copilotMod.tokenizeInlineMarkdown(text);
    for (const tok of tokens) {
      if (tok.type === "code") {
        parent.appendChild(createHtmlEl(doc, "code", "", tok.text));
      } else if (tok.type === "strong") {
        parent.appendChild(createHtmlEl(doc, "strong", "", tok.text));
      } else if (tok.type === "em") {
        parent.appendChild(createHtmlEl(doc, "em", "", tok.text));
      } else if (tok.type === "cite") {
        parent.appendChild(createHtmlEl(doc, "span", "ms-cp-cite", tok.text));
      } else {
        const lines = String(tok.text || "").split("\n");
        lines.forEach((line, idx) => {
          if (idx > 0) parent.appendChild(createHtmlEl(doc, "br"));
          if (line) parent.appendChild(doc.createTextNode(line));
        });
      }
    }
  }

  function renderMarkdownToElement(doc, container, markdown, copilotMod) {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    const blocks = copilotMod.parseMarkdownBlocks(markdown || "");
    if (!blocks.length) {
      container.appendChild(createHtmlEl(doc, "p", "", "…"));
      return;
    }
    for (const blk of blocks) {
      if (blk.type === "code") {
        const pre = createHtmlEl(doc, "pre");
        pre.appendChild(createHtmlEl(doc, "code", "", blk.text));
        container.appendChild(pre);
      } else if (blk.type === "heading") {
        const h = createHtmlEl(doc, "h4");
        appendInlineMarkdownNodes(doc, h, blk.text, copilotMod);
        container.appendChild(h);
      } else if (blk.type === "blockquote") {
        const bq = createHtmlEl(doc, "blockquote");
        const p = createHtmlEl(doc, "p");
        appendInlineMarkdownNodes(doc, p, blk.text, copilotMod);
        bq.appendChild(p);
        container.appendChild(bq);
      } else if (blk.type === "ul" || blk.type === "ol") {
        const list = createHtmlEl(doc, blk.type);
        for (const itemText of blk.items) {
          const li = createHtmlEl(doc, "li");
          appendInlineMarkdownNodes(doc, li, itemText, copilotMod);
          list.appendChild(li);
        }
        container.appendChild(list);
      } else {
        const p = createHtmlEl(doc, "p");
        appendInlineMarkdownNodes(doc, p, blk.text, copilotMod);
        container.appendChild(p);
      }
    }
  }

  function getPref(key, fallback) {
    try {
      const val = Zotero.Prefs.get(PREF_PREFIX + key, true);
      return val === undefined ? fallback : val;
    } catch {
      return fallback;
    }
  }

  function setPref(key, value) {
    Zotero.Prefs.set(PREF_PREFIX + key, value, true);
  }

  function log(msg) {
    try {
      Zotero.debug(`[MingSeek] ${msg}`);
    } catch {
      // ignore
    }
  }

  function getHostWindow(preferredWin = null) {
    if (preferredWin) return preferredWin;
    try {
      return Zotero.getMainWindow() || (Zotero.getMainWindows && Zotero.getMainWindows()[0]) || null;
    } catch {
      return null;
    }
  }

  function getWinGlobal(name, preferredWin = null) {
    const win = getHostWindow(preferredWin);
    if (win && typeof win[name] !== "undefined") return win[name];
    if (typeof globalThis !== "undefined" && typeof globalThis[name] !== "undefined") return globalThis[name];
    return undefined;
  }

  function isGeneratedAttachment(att) {
    try {
      const title = String(att.getField("title") || "");
      return title.startsWith(TRANSLATED_TITLE_PREFIX) || title.startsWith(COMPARISON_TITLE_PREFIX);
    } catch {
      return false;
    }
  }

  async function resolveSourcePdfForItem(item) {
    if (!item) return null;
    if (item.isAttachment()) {
      if (item.attachmentContentType !== "application/pdf") return null;
      const path = await item.getFilePathAsync();
      if (!path) return null;
      const parentItem = item.parentItemID ? Zotero.Items.get(item.parentItemID) : null;
      return {
        attachment: item,
        parentItem,
        filePath: path,
        title: parentItem ? String(parentItem.getField("title") || item.getField("title") || "paper") : String(item.getField("title") || "paper"),
      };
    }

    if (!item.isRegularItem()) return null;
    const attachmentIDs = item.getAttachments();
    let fallbackCandidate = null;
    for (const attID of attachmentIDs) {
      const att = Zotero.Items.get(attID);
      if (!att || att.attachmentContentType !== "application/pdf") continue;
      const path = await att.getFilePathAsync();
      if (!path) continue;
      const candidate = {
        attachment: att,
        parentItem: item,
        filePath: path,
        title: String(item.getField("title") || att.getField("title") || "paper"),
      };
      if (!isGeneratedAttachment(att)) {
        return candidate;
      }
      if (!fallbackCandidate) fallbackCandidate = candidate;
    }
    return fallbackCandidate;
  }

  function listAlertWindows() {
    const out = new Set();
    try {
      const svc = (typeof Services !== "undefined" ? Services : null) ||
        globalScope.Services ||
        getWinGlobal("Services");
      if (!svc || !svc.wm) return out;
      // Use null so newly opened openDialog() windows are captured before windowtype="alert:alert" is parsed
      const en = svc.wm.getEnumerator(null);
      while (en.hasMoreElements()) {
        out.add(en.getNext());
      }
    } catch (err) {
      log(`listAlertWindows failed: ${err}`);
    }
    return out;
  }

  function isToastAlive(activeUi) {
    if (!activeUi || !activeUi.toast) return false;
    if (activeUi.toast._msClosed) return false;
    if (activeUi.toast._msPopupWindow && activeUi.toast._msPopupWindow.closed) return false;
    return true;
  }

  function createProgressToast(headline, iconUrl, onClose = null) {
    const beforeWins = listAlertWindows();
    const win = new Zotero.ProgressWindow({ closeOnClick: false });
    win._msClosed = false;
    win._msPopupWindow = null;

    const origClose = typeof win.close === "function" ? win.close.bind(win) : null;
    win.close = function () {
      if (win._msClosed) return;
      win._msClosed = true;
      if (origClose) {
        try {
          origClose();
        } catch {
          // ignore if already closed
        }
      }
      if (typeof onClose === "function") {
        try { onClose(); } catch {}
      }
    };

    win.changeHeadline(headline);
    win.show();

    let pwWin = null;
    for (const candidate of listAlertWindows()) {
      if (!beforeWins.has(candidate)) {
        pwWin = candidate;
      }
    }
    win._msPopupWindow = pwWin;

    if (pwWin) {
      const enhancePopup = () => {
        try {
          if (pwWin.closed || win._msClosed) return;
          const doc = pwWin.document;
          if (!doc || doc.getElementById("ms-progress-close-btn")) return;
          const box = doc.getElementById("zotero-progress-text-box");
          const headlineBox = doc.getElementById("zotero-progress-text-headline");
          if (!headlineBox) return;

          if (box) {
            box.style.minWidth = "300px";
            box.style.maxWidth = "360px";
            box.style.boxSizing = "border-box";
          }
          headlineBox.setAttribute("align", "center");
          headlineBox.style.display = "flex";
          headlineBox.style.alignItems = "center";
          headlineBox.style.gap = "6px";
          headlineBox.style.width = "100%";

          if (iconUrl) {
            const logo = doc.createElementNS("http://www.w3.org/1999/xhtml", "img");
            logo.src = iconUrl;
            logo.alt = "";
            logo.style.cssText = "width:16px;height:16px;flex:0 0 16px;display:block;";
            headlineBox.insertBefore(logo, headlineBox.firstChild);
          }

          const lbl = headlineBox.querySelector("label");
          if (lbl) {
            lbl.setAttribute("flex", "1");
            lbl.setAttribute("crop", "end");
            lbl.style.minWidth = "0";
            lbl.style.flex = "1 1 auto";
            lbl.style.maxWidth = "270px";
            lbl.style.overflow = "hidden";
            lbl.style.textOverflow = "ellipsis";
          }

          const closeBtn = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
          closeBtn.id = "ms-progress-close-btn";
          closeBtn.type = "button";
          closeBtn.textContent = "×";
          closeBtn.title = "关闭提示（不影响后台翻译）";
          closeBtn.setAttribute("aria-label", "关闭");
          closeBtn.style.cssText =
            "margin-left:auto;flex:0 0 20px;width:20px;height:20px;padding:0;" +
            "border:none;border-radius:4px;background:transparent;color:inherit;" +
            "opacity:0.65;font-size:15px;line-height:18px;text-align:center;" +
            "cursor:pointer;display:inline-flex;align-items:center;justify-content:center;";
          closeBtn.addEventListener("mouseenter", () => {
            closeBtn.style.opacity = "1";
            closeBtn.style.background = "rgba(128,128,128,0.18)";
          });
          closeBtn.addEventListener("mouseleave", () => {
            closeBtn.style.opacity = "0.65";
            closeBtn.style.background = "transparent";
          });
          closeBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            win.close();
          });
          headlineBox.appendChild(closeBtn);

          const retile = () => {
            try {
              if (pwWin.closed || win._msClosed) return;
              pwWin.sizeToContent();
              if (Zotero.ProgressWindowSet && typeof Zotero.ProgressWindowSet.tile === "function") {
                Zotero.ProgressWindowSet.tile(pwWin);
              }
            } catch {}
          };
          retile();
          if (typeof pwWin.setTimeout === "function") {
            pwWin.setTimeout(retile, 50);
          }

          // Attach unload ONLY after progressWindow.xhtml has loaded (never during initial about:blank swap!)
          pwWin.addEventListener("unload", () => {
            win._msClosed = true;
            if (typeof onClose === "function") {
              try { onClose(); } catch {}
            }
          }, false);
        } catch (err) {
          log(`enhancePopup skipped: ${err}`);
        }
      };

      const isProgressDocReady = () => {
        try {
          return Boolean(
            pwWin.location &&
            String(pwWin.location.href || "").includes("progressWindow.xhtml") &&
            pwWin.document &&
            pwWin.document.readyState === "complete" &&
            pwWin.document.getElementById("zotero-progress-text-headline")
          );
        } catch {
          return false;
        }
      };

      if (isProgressDocReady()) {
        enhancePopup();
      } else {
        pwWin.addEventListener("load", () => {
          // Run after Zotero's own _onWindowLoaded (which executes changeHeadline & ItemProgress)
          if (typeof pwWin.setTimeout === "function") {
            pwWin.setTimeout(enhancePopup, 0);
          } else {
            enhancePopup();
          }
        }, { once: true });
      }
    }

    return win;
  }

  class MingSeekPlugin {
    constructor({ id, version, rootURI, prefPaneID = "zotero-prefpane-mingseek", apiModule = null, copilotModule = null }) {
      this.id = id;
      this.version = version;
      this.rootURI = rootURI;
      this.prefPaneID = prefPaneID;
      this._apiModule = apiModule || globalScope.MingSeekApi;
      this._copilotModule = copilotModule || globalScope.MingSeekCopilot;
      this.iconUrl = "chrome://mingseek/content/icons/icon.svg";
      this._pollTimer = null;
      this._pollWin = null;
      this._polling = false;
      this._activeToasts = new Map();
      this._injectedWindows = new Set();
      this._registeredMenuIDs = [];
      this._registeredPaneID = null;
      this._readerSelectionHandler = null;
      this._copilotSessions = new Map();
      this._fulltextCache = new Map();
      this._paneBindings = new Set();
      this._quotaCache = { data: null, fetchedAt: 0 };
    }

    getConfig() {
      return {
        serverUrl: String(getPref("serverUrl", "https://mingseek.com") || "https://mingseek.com").trim(),
        apiToken: String(getPref("apiToken", "") || "").trim(),
        sourceLanguage: String(getPref("sourceLanguage", "auto") || "auto"),
        targetLanguage: String(getPref("targetLanguage", "zh") || "zh"),
        llmModelId: String(getPref("llmModelId", "") || "").trim(),
        glossaryId: String(getPref("glossaryId", "") || "").trim(),
        translateImages: Boolean(getPref("translateImages", true)),
        attachMode: String(getPref("attachMode", "both") || "both"),
        addTag: Boolean(getPref("addTag", true)),
        tagName: String(getPref("tagName", "明识已译") || "明识已译").trim(),
      };
    }

    createClient(overrideConfig = null, preferredWin = null) {
      const cfg = overrideConfig || this.getConfig();
      const win = getHostWindow(preferredWin);
      const rawFetch = getWinGlobal("fetch", win);
      const fetchImpl = rawFetch ? (win ? rawFetch.bind(win) : rawFetch) : null;
      const rawAtob = getWinGlobal("atob", win);
      const atobFn = rawAtob ? (win ? rawAtob.bind(win) : rawAtob) : null;
      const { MingSeekApiClient } = this._apiModule;
      return new MingSeekApiClient({
        serverUrl: cfg.serverUrl,
        apiToken: cfg.apiToken,
        fetchImpl,
        FormDataCtor: getWinGlobal("FormData", win),
        BlobCtor: getWinGlobal("Blob", win),
        Uint8ArrayCtor: getWinGlobal("Uint8Array", win),
        atobFn,
        cryptoObj: getWinGlobal("crypto", win),
        TextDecoderCtor: getWinGlobal("TextDecoder", win),
      });
    }

    initPreferences(prefWin) {
      try {
        const doc = prefWin.document;
        const byId = (id) => doc.getElementById(id);
        const serverUrlEl = byId("ms-server-url");
        if (!serverUrlEl || serverUrlEl.dataset.msBound === "1") return;
        serverUrlEl.dataset.msBound = "1";

        const tokenEl = byId("ms-api-token");
        const srcEl = byId("ms-source-lang");
        const tgtEl = byId("ms-target-lang");
        const modelEl = byId("ms-llm-model");
        const glossaryEl = byId("ms-glossary");
        const attachModeEl = byId("ms-attach-mode");
        const imgEl = byId("ms-translate-images");
        const addTagEl = byId("ms-add-tag");
        const tagNameEl = byId("ms-tag-name");
        const statusEl = byId("ms-status");

        const setStatus = (message, tone = "") => {
          if (!statusEl) return;
          statusEl.textContent = message;
          statusEl.className = `ms-status${tone ? " " + tone : ""}`;
        };

        const cfg = this.getConfig();
        serverUrlEl.value = cfg.serverUrl;
        tokenEl.value = cfg.apiToken;
        srcEl.value = cfg.sourceLanguage;
        tgtEl.value = cfg.targetLanguage;
        attachModeEl.value = cfg.attachMode;
        imgEl.checked = cfg.translateImages;
        addTagEl.checked = cfg.addTag;
        tagNameEl.value = cfg.tagName;

        const saveServerUrl = () => setPref("serverUrl", serverUrlEl.value.trim() || "https://mingseek.com");
        const saveApiToken = () => setPref("apiToken", tokenEl.value.trim());
        serverUrlEl.addEventListener("input", saveServerUrl);
        serverUrlEl.addEventListener("change", saveServerUrl);
        tokenEl.addEventListener("input", saveApiToken);
        tokenEl.addEventListener("change", saveApiToken);
        srcEl.addEventListener("change", () => setPref("sourceLanguage", srcEl.value));
        tgtEl.addEventListener("change", () => setPref("targetLanguage", tgtEl.value));
        modelEl.addEventListener("change", () => setPref("llmModelId", modelEl.value));
        glossaryEl.addEventListener("change", () => setPref("glossaryId", glossaryEl.value));
        attachModeEl.addEventListener("change", () => setPref("attachMode", attachModeEl.value));
        imgEl.addEventListener("change", () => setPref("translateImages", imgEl.checked));
        addTagEl.addEventListener("change", () => setPref("addTag", addTagEl.checked));
        const saveTagName = () => setPref("tagName", tagNameEl.value.trim() || "明识已译");
        tagNameEl.addEventListener("input", saveTagName);
        tagNameEl.addEventListener("change", saveTagName);

        const testAndRefresh = async () => {
          const serverUrl = serverUrlEl.value.trim() || "https://mingseek.com";
          const apiToken = tokenEl.value.trim();
          setPref("serverUrl", serverUrl);
          setPref("apiToken", apiToken);
          if (!apiToken) {
            setStatus("请先输入个人 API 密钥（msk_...）。", "is-err");
            return;
          }
          setStatus("正在连接明识服务器…");
          try {
            const client = this.createClient({ serverUrl, apiToken }, prefWin);
            const info = await client.testConnection();
            const userLabel = info.user.display_name || info.user.email || "已登录用户";
            const credits = typeof info.usage.available_credits === "number" ? info.usage.available_credits : "-";
            setStatus(`连接成功：${userLabel} · 当前可用积分 ${credits}`, "is-ok");

            const savedModel = String(getPref("llmModelId", ""));
            modelEl.textContent = "";
            const defaultOpt = doc.createElementNS("http://www.w3.org/1999/xhtml", "option");
            defaultOpt.value = "";
            defaultOpt.textContent = "默认推荐模型";
            modelEl.appendChild(defaultOpt);
            for (const m of info.models) {
              const opt = doc.createElementNS("http://www.w3.org/1999/xhtml", "option");
              opt.value = m.id;
              opt.textContent = `${m.display_name}（${m.credits_per_page} 积分/页）`;
              modelEl.appendChild(opt);
            }
            modelEl.value = info.models.some((m) => m.id === savedModel) ? savedModel : "";

            const savedGlossary = String(getPref("glossaryId", ""));
            glossaryEl.textContent = "";
            const noneOpt = doc.createElementNS("http://www.w3.org/1999/xhtml", "option");
            noneOpt.value = "";
            noneOpt.textContent = "不使用术语表";
            glossaryEl.appendChild(noneOpt);
            for (const g of info.glossaries) {
              const opt = doc.createElementNS("http://www.w3.org/1999/xhtml", "option");
              opt.value = g.id;
              opt.textContent = g.name;
              glossaryEl.appendChild(opt);
            }
            glossaryEl.value = info.glossaries.some((g) => g.id === savedGlossary) ? savedGlossary : "";
          } catch (err) {
            setStatus(`连接失败：${err.message || String(err)}`, "is-err");
          }
        };

        byId("ms-test-btn").addEventListener("click", () => {
          void testAndRefresh();
        });
        byId("ms-open-web-btn").addEventListener("click", () => {
          const base = (serverUrlEl.value.trim() || "https://mingseek.com").replace(/\/+$/, "");
          Zotero.launchURL(`${base}/dashboard`);
        });

        if (tokenEl.value.trim()) {
          void testAndRefresh();
        }
      } catch (err) {
        if (typeof Zotero.logError === "function") Zotero.logError(err);
      }
    }

    loadPendingJobs() {
      try {
        const raw = String(getPref("pendingJobsJson", "[]") || "[]");
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const cutoff = Date.now() - MAX_POLL_AGE_MS;
        return parsed.filter((item) => item && item.jobId && (!item.createdAt || item.createdAt >= cutoff));
      } catch {
        return [];
      }
    }

    savePendingJobs(jobs) {
      setPref("pendingJobsJson", JSON.stringify(jobs));
    }

    addPendingJob(record) {
      const jobs = this.loadPendingJobs().filter((j) => j.jobId !== record.jobId);
      jobs.push(record);
      this.savePendingJobs(jobs);
      this.ensurePollerRunning();
    }

    removePendingJob(jobId) {
      const jobs = this.loadPendingJobs().filter((j) => j.jobId !== jobId);
      this.savePendingJobs(jobs);
      if (!jobs.length) this.stopPoller();
    }

    loadCompletedJobsMap() {
      const raw = String(getPref("completedJobsJson", "{}") || "{}");
      return this._copilotModule ? this._copilotModule.parseCompletedJobs(raw) : {};
    }

    saveCompletedJobsMap(mapObj) {
      setPref("completedJobsJson", JSON.stringify(mapObj || {}));
    }

    recordCompletedJobMapping({ itemKeys = [], jobId, title = "" }) {
      if (!this._copilotModule || !jobId) return;
      const next = this._copilotModule.recordCompletedJob(this.loadCompletedJobsMap(), {
        itemKeys,
        jobId,
        title,
      });
      this.saveCompletedJobsMap(next);
      this._refreshCopilotPanesForKeys(itemKeys);
    }

    removeCompletedJobMapping(jobId) {
      if (!this._copilotModule || !jobId) return;
      const next = this._copilotModule.removeCompletedJobById(this.loadCompletedJobsMap(), jobId);
      this.saveCompletedJobsMap(next);
    }

    attachToWindow(win) {
      if (!win || !win.document) return;
      const doc = win.document;
      if (doc.getElementById("mingseek-itemmenu")) return;
      const itemMenu = doc.getElementById("zotero-itemmenu");
      if (!itemMenu) {
        this._registerMenuManagerFallback();
        return;
      }

      const menu = doc.createXULElement("menu");
      menu.id = "mingseek-itemmenu";
      menu.setAttribute("label", "明识翻译 (MingSeek)");
      menu.setAttribute("class", "menu-iconic");
      menu.setAttribute("image", this.iconUrl);

      const popup = doc.createXULElement("menupopup");
      popup.id = "mingseek-itemmenu-popup";

      const addItem = (id, label, onClick) => {
        const mi = doc.createXULElement("menuitem");
        mi.id = id;
        mi.setAttribute("label", label);
        mi.addEventListener("command", () => {
          void onClick(win);
        });
        popup.appendChild(mi);
      };

      addItem("mingseek-translate-default", "按默认设置翻译", (w) => this.translateSelectedItems(w, null));
      addItem("mingseek-translate-mono", "翻译为译文", (w) => this.translateSelectedItems(w, "translated"));
      addItem("mingseek-translate-comparison", "翻译为对照文", (w) => this.translateSelectedItems(w, "comparison"));
      addItem("mingseek-translate-both", "翻译为译文 + 对照文", (w) => this.translateSelectedItems(w, "both"));

      popup.appendChild(doc.createXULElement("menuseparator"));
      addItem("mingseek-open-copilot", "明识 AI 研读对话", (w) => this.openCopilotForSelectedItem(w));

      popup.appendChild(doc.createXULElement("menuseparator"));
      addItem("mingseek-open-web", "打开明识网页端（历史与积分）", () => this.openWebDashboard());
      addItem("mingseek-open-prefs", "明识翻译设置…", (w) => this.openPreferences(w));

      menu.appendChild(popup);
      itemMenu.appendChild(menu);
      this._injectedWindows.add(win);
    }

    detachFromWindow(win) {
      if (!win || !win.document) return;
      const el = win.document.getElementById("mingseek-itemmenu");
      if (el && el.parentNode) el.parentNode.removeChild(el);
      this._injectedWindows.delete(win);
    }

    openWebDashboard() {
      const cfg = this.getConfig();
      const base = cfg.serverUrl.replace(/\/+$/, "");
      Zotero.launchURL(`${base}/dashboard`);
    }

    openPreferences(win) {
      try {
        const paneID = this.prefPaneID || "zotero-prefpane-mingseek";
        if (Zotero.Utilities && Zotero.Utilities.Internal && typeof Zotero.Utilities.Internal.openPreferences === "function") {
          Zotero.Utilities.Internal.openPreferences(paneID);
          return;
        }
        const targetWin = getHostWindow(win);
        if (targetWin && typeof targetWin.openPreferences === "function") {
          targetWin.openPreferences(paneID);
        }
      } catch (err) {
        log(`openPreferences failed: ${err}`);
      }
    }

    async translateSelectedItems(win, overrideAttachMode = null) {
      const hostWin = getHostWindow(win);
      const cfg = this.getConfig();
      if (!cfg.apiToken) {
        const toast = createProgressToast("明识翻译：请先配置 API 密钥", this.iconUrl);
        toast.addDescription("请前往「设置 → 明识翻译」粘贴个人 API 密钥（msk_...）。");
        toast.startCloseTimer(5000);
        this.openPreferences(hostWin);
        return;
      }

      const zoteroPane = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
      const selectedItems = zoteroPane ? zoteroPane.getSelectedItems() : [];
      if (!selectedItems.length) return;

      const targets = [];
      const seenAttachments = new Set();
      for (const item of selectedItems) {
        const resolved = await resolveSourcePdfForItem(item);
        if (resolved && !seenAttachments.has(resolved.attachment.id)) {
          seenAttachments.add(resolved.attachment.id);
          targets.push(resolved);
        }
      }

      if (!targets.length) {
        const toast = createProgressToast("明识翻译：未找到本地 PDF 附件", this.iconUrl);
        toast.addDescription("所选条目下没有可用的本地 PDF 文件，请先下载 PDF 附件。");
        toast.startCloseTimer(4500);
        return;
      }

      const attachMode = overrideAttachMode || cfg.attachMode || "both";
      const client = this.createClient(cfg, hostWin);
      const IOUtilsRef = getWinGlobal("IOUtils", hostWin);
      const PathUtilsRef = getWinGlobal("PathUtils", hostWin);

      for (const target of targets) {
        const shortTitle = target.title.length > 26 ? `${target.title.slice(0, 26)}…` : target.title;
        let jobIdRef = null;
        const toast = createProgressToast(`明识翻译：${shortTitle}`, this.iconUrl, () => {
          if (jobIdRef) this._activeToasts.delete(jobIdRef);
        });
        const progressLine = new toast.ItemProgress("attachment-pdf", "正在读取并上传本地 PDF…");
        progressLine.setProgress(10);

        try {
          const pdfBytes = await IOUtilsRef.read(target.filePath);
          const fileName = (PathUtilsRef ? PathUtilsRef.filename(target.filePath) : target.filePath.split(/[\\/]/).pop()) || `${target.title}.pdf`;

          const { job } = await client.uploadPdfAndCreateJob({
            pdfBytes,
            filename: fileName,
            sourceLanguage: cfg.sourceLanguage,
            targetLanguage: cfg.targetLanguage,
            llmModelId: cfg.llmModelId,
            glossaryId: cfg.glossaryId,
            translateImages: cfg.translateImages,
          });

          jobIdRef = job.id;
          if (!toast._msClosed) {
            progressLine.setText(`已提交（共 ${job.page_count || "?"} 页），正在翻译…`);
            progressLine.setProgress(20);
            this._activeToasts.set(job.id, { toast, progressLine, shortTitle });
          }
          this.addPendingJob({
            jobId: job.id,
            libraryID: target.attachment.libraryID,
            parentItemID: target.parentItem ? target.parentItem.id : null,
            parentItemKey: target.parentItem ? target.parentItem.key : null,
            sourceAttachmentID: target.attachment.id,
            sourceAttachmentKey: target.attachment.key || null,
            title: target.title,
            filename: fileName,
            attachMode,
            addTag: cfg.addTag,
            tagName: cfg.tagName,
            createdAt: Date.now(),
          });
        } catch (err) {
          log(`Submit failed for ${target.title}: ${err}`);
          if (!toast._msClosed) {
            progressLine.setError();
            progressLine.setText(`提交失败：${err.message || String(err)}`);
            toast.startCloseTimer(6500);
          }
        }
      }
    }

    ensurePollerRunning() {
      if (this._pollTimer) return;
      const pending = this.loadPendingJobs();
      if (!pending.length) return;
      const win = getHostWindow();
      const setInt = getWinGlobal("setInterval", win);
      if (!setInt) return;
      this._pollWin = win;
      this._pollTimer = (win ? setInt.bind(win) : setInt)(() => {
        void this.pollPendingJobs();
      }, POLL_INTERVAL_MS);
      void this.pollPendingJobs();
    }

    stopPoller() {
      if (this._pollTimer) {
        const clearInt = getWinGlobal("clearInterval", this._pollWin);
        if (clearInt) {
          try {
            (this._pollWin ? clearInt.bind(this._pollWin) : clearInt)(this._pollTimer);
          } catch {}
        }
        this._pollTimer = null;
        this._pollWin = null;
      }
    }

    async pollPendingJobs() {
      if (this._polling) return;
      const pending = this.loadPendingJobs();
      if (!pending.length) {
        this.stopPoller();
        return;
      }

      const cfg = this.getConfig();
      if (!cfg.apiToken) return;

      this._polling = true;
      try {
        const client = this.createClient(cfg);
        for (const record of pending) {
          try {
            const job = await client.getJob(record.jobId);
            const activeUi = this._activeToasts.get(record.jobId);

            if (job.status === "waiting" || job.status === "translating") {
              if (isToastAlive(activeUi)) {
                const pct = typeof job.progress_percent === "number"
                  ? Math.max(15, Math.min(95, Math.round(job.progress_percent)))
                  : (job.status === "waiting" ? 18 : 45);
                activeUi.progressLine.setProgress(pct);
                activeUi.progressLine.setText(job.message || (job.status === "waiting" ? "排队等待翻译中…" : `正在翻译 ${pct}%…`));
              }
              continue;
            }

            if (job.status === "completed") {
              await this._finalizeCompletedJob(client, record, job);
              this.removePendingJob(record.jobId);
              continue;
            }

            const reason = job.message || `任务状态：${job.status}`;
            if (isToastAlive(activeUi)) {
              activeUi.progressLine.setError();
              activeUi.progressLine.setText(`翻译未完成：${reason}`);
              activeUi.toast.startCloseTimer(6500);
              this._activeToasts.delete(record.jobId);
            } else {
              const toast = createProgressToast(`明识翻译失败：${record.title.slice(0, 24)}`, this.iconUrl);
              toast.addDescription(reason);
              toast.startCloseTimer(6000);
            }
            this.removePendingJob(record.jobId);
          } catch (err) {
            log(`Poll error for job ${record.jobId}: ${err}`);
            if (err && (err.status === 401 || err.status === 404)) {
              this.removePendingJob(record.jobId);
            }
          }
        }
      } finally {
        this._polling = false;
      }
    }

    async _attachBytesToZotero(record, pdfBytes, prefix) {
      const { sanitizeFilename, toByteArray } = this._apiModule;
      const IOUtilsRef = getWinGlobal("IOUtils");
      const PathUtilsRef = getWinGlobal("PathUtils");
      const WinUint8Array = getWinGlobal("Uint8Array");
      const baseTitle = String(record.title || "paper").replace(/\.pdf$/i, "").trim() || "paper";
      const displayTitle = `${prefix}${baseTitle}`;
      const tempName = sanitizeFilename(`${displayTitle}.pdf`, "mingseek_result.pdf");
      const tempDir = Zotero.getTempDirectory().path;
      const tempPath = PathUtilsRef.join(tempDir, `${Date.now()}-${tempName}`);

      const writeBytes = toByteArray(pdfBytes, WinUint8Array) || pdfBytes;
      await IOUtilsRef.write(tempPath, writeBytes);
      try {
        return await Zotero.Attachments.importFromFile({
          libraryID: record.libraryID || Zotero.Libraries.userLibraryID,
          parentItemID: record.parentItemID || undefined,
          file: tempPath,
          title: displayTitle,
        });
      } finally {
        try {
          await IOUtilsRef.remove(tempPath, { ignoreAbsent: true });
        } catch {
          // ignore cleanup failure
        }
      }
    }

    async _finalizeCompletedJob(client, record, job) {
      let activeUi = this._activeToasts.get(record.jobId);
      if (!isToastAlive(activeUi)) {
        const shortTitle = record.title.length > 26 ? `${record.title.slice(0, 26)}…` : record.title;
        const toast = createProgressToast(`明识翻译：${shortTitle}`, this.iconUrl);
        const progressLine = new toast.ItemProgress("attachment-pdf", "翻译完成，正在下载结果…");
        progressLine.setProgress(92);
        activeUi = { toast, progressLine, shortTitle };
      } else {
        activeUi.progressLine.setProgress(92);
        activeUi.progressLine.setText("翻译完成，正在下载结果…");
      }

      try {
        const mode = record.attachMode || "both";
        const attachedLabels = [];
        const completedKeys = [record.parentItemKey, record.sourceAttachmentKey].filter(Boolean);

        if (mode === "translated" || mode === "both") {
          const monoBytes = await client.downloadTranslatedPdf(record.jobId);
          const monoAtt = await this._attachBytesToZotero(record, monoBytes, TRANSLATED_TITLE_PREFIX);
          if (monoAtt && monoAtt.key) completedKeys.push(monoAtt.key);
          attachedLabels.push("译文");
        }

        if (mode === "comparison" || mode === "both") {
          const compBytes = await client.downloadComparisonPdf(record.jobId);
          const compAtt = await this._attachBytesToZotero(record, compBytes, COMPARISON_TITLE_PREFIX);
          if (compAtt && compAtt.key) completedKeys.push(compAtt.key);
          attachedLabels.push("对照文");
        }

        try {
          if (record.parentItemID) {
            const p = Zotero.Items.get(record.parentItemID);
            if (p && p.key) completedKeys.push(p.key);
          }
          if (record.sourceAttachmentID) {
            const sa = Zotero.Items.get(record.sourceAttachmentID);
            if (sa && sa.key) completedKeys.push(sa.key);
          }
          this.recordCompletedJobMapping({
            itemKeys: [...new Set(completedKeys)],
            jobId: record.jobId,
            title: record.title || "",
          });
        } catch (mapErr) {
          log(`Record completed job mapping skipped: ${mapErr}`);
        }

        if (record.addTag && record.tagName && record.parentItemID) {
          try {
            const parent = Zotero.Items.get(record.parentItemID);
            if (parent) {
              parent.addTag(record.tagName);
              await parent.saveTx();
            }
          } catch (tagErr) {
            log(`Tag add skipped: ${tagErr}`);
          }
        }

        if (isToastAlive(activeUi)) {
          activeUi.progressLine.setProgress(100);
          activeUi.progressLine.setText(`翻译完成：${attachedLabels.join(" + ")}`);
          activeUi.toast.startCloseTimer(5000);
        }
      } catch (err) {
        log(`Finalize failed for job ${record.jobId}: ${err}`);
        if (isToastAlive(activeUi)) {
          activeUi.progressLine.setError();
          activeUi.progressLine.setText(`下载结果失败：${err.message || String(err)}`);
          activeUi.toast.startCloseTimer(7000);
        }
      } finally {
        this._activeToasts.delete(record.jobId);
      }
    }

    _registerMenuManagerFallback() {
      if (this._registeredMenuIDs.length) return;
      if (!Zotero.MenuManager || typeof Zotero.MenuManager.registerMenu !== "function") return;
      try {
        const regID = Zotero.MenuManager.registerMenu({
          menuID: "mingseek-itemmenu-mm",
          pluginID: this.id,
          target: "main/library/item",
          menus: [
            {
              menuType: "submenu",
              label: "明识翻译 (MingSeek)",
              icon: this.iconUrl,
              menus: [
                {
                  menuType: "menuitem",
                  label: "按默认设置翻译",
                  onCommand: (_ev, ctx) => void this.translateSelectedItems(ctx?.window || getHostWindow(), null),
                },
                {
                  menuType: "menuitem",
                  label: "翻译为译文",
                  onCommand: (_ev, ctx) => void this.translateSelectedItems(ctx?.window || getHostWindow(), "translated"),
                },
                {
                  menuType: "menuitem",
                  label: "翻译为对照文",
                  onCommand: (_ev, ctx) => void this.translateSelectedItems(ctx?.window || getHostWindow(), "comparison"),
                },
                {
                  menuType: "menuitem",
                  label: "翻译为译文 + 对照文",
                  onCommand: (_ev, ctx) => void this.translateSelectedItems(ctx?.window || getHostWindow(), "both"),
                },
                { menuType: "separator" },
                {
                  menuType: "menuitem",
                  label: "明识 AI 研读对话",
                  onCommand: (_ev, ctx) => void this.openCopilotForSelectedItem(ctx?.window || getHostWindow()),
                },
                { menuType: "separator" },
                {
                  menuType: "menuitem",
                  label: "打开明识网页端（历史与积分）",
                  onCommand: () => this.openWebDashboard(),
                },
                {
                  menuType: "menuitem",
                  label: "明识翻译设置…",
                  onCommand: (_ev, ctx) => this.openPreferences(ctx?.window || getHostWindow()),
                },
              ],
            },
          ],
        });
        if (regID) this._registeredMenuIDs.push(regID);
      } catch (err) {
        log(`MenuManager fallback skipped: ${err}`);
      }
    }

    _resolveCanonicalTarget(item) {
      if (!item) return null;
      let canonicalItem = item;
      if (item.isAttachment() && item.parentItemID) {
        const parent = Zotero.Items.get(item.parentItemID);
        if (parent && parent.isRegularItem()) {
          canonicalItem = parent;
        }
      }
      const keys = new Set();
      if (item.key) keys.add(item.key);
      if (canonicalItem.key) keys.add(canonicalItem.key);
      if (typeof canonicalItem.getAttachments === "function") {
        try {
          for (const attID of canonicalItem.getAttachments()) {
            const att = Zotero.Items.get(attID);
            if (att && att.key && att.attachmentContentType === "application/pdf") {
              keys.add(att.key);
            }
          }
        } catch {
          // ignore
        }
      }
      const canonicalKey = `${canonicalItem.libraryID || 1}:${canonicalItem.key || canonicalItem.id}`;
      return {
        canonicalItem,
        canonicalKey,
        itemKeys: [...keys],
      };
    }

    _getCopilotSession(canonicalKey) {
      if (!this._copilotSessions.has(canonicalKey)) {
        this._copilotSessions.set(canonicalKey, {
          turns: [],
          selectedText: "",
          streaming: false,
          abortController: null,
          errorMessage: "",
          errorStatus: 0,
          contextInfo: null,
        });
      }
      return this._copilotSessions.get(canonicalKey);
    }

    async _readAttachmentFulltext(att) {
      if (!att || !att.id) return "";
      if (this._fulltextCache.has(att.id)) {
        return this._fulltextCache.get(att.id);
      }
      let text = "";
      try {
        if (Zotero.Fulltext && typeof Zotero.Fulltext.getItemContent === "function") {
          let res = await Zotero.Fulltext.getItemContent(att.id);
          text = String((res && res.content) || "").trim();
          if (!text && typeof Zotero.Fulltext.indexItems === "function") {
            const win = getHostWindow();
            const setTo = getWinGlobal("setTimeout", win);
            const indexPromise = Promise.resolve(Zotero.Fulltext.indexItems([att.id])).catch(() => {});
            if (setTo) {
              await Promise.race([
                indexPromise,
                new Promise((resolve) => (win ? setTo.bind(win) : setTo)(resolve, 3500)),
              ]);
            } else {
              await indexPromise;
            }
            res = await Zotero.Fulltext.getItemContent(att.id);
            text = String((res && res.content) || "").trim();
          }
        }
      } catch (err) {
        log(`Fulltext read skipped for attachment ${att.id}: ${err}`);
      }
      if (text) {
        if (this._fulltextCache.size >= FULLTEXT_CACHE_LIMIT) {
          const oldestKey = this._fulltextCache.keys().next().value;
          if (oldestKey !== undefined) this._fulltextCache.delete(oldestKey);
        }
        this._fulltextCache.set(att.id, text);
      }
      return text;
    }

    async _resolveCopilotContext(item) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return null;
      const { canonicalItem, canonicalKey, itemKeys } = target;
      const copilotMod = this._copilotModule;

      const safeField = (it, field) => {
        try {
          return String(it.getField(field) || "").trim();
        } catch {
          return "";
        }
      };

      const title = safeField(canonicalItem, "title") || safeField(item, "title") || "未命名文献";
      let authors = [];
      try {
        if (typeof canonicalItem.getCreators === "function") {
          authors = canonicalItem.getCreators().map((c) => {
            if (!c) return "";
            if (c.name) return c.name;
            return [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
          }).filter(Boolean);
        }
      } catch {
        // ignore
      }
      let tags = [];
      try {
        if (typeof canonicalItem.getTags === "function") {
          tags = canonicalItem.getTags().map((t) => (t && t.tag ? String(t.tag) : "")).filter(Boolean);
        }
      } catch {
        // ignore
      }

      const metadata = copilotMod.buildItemMetadataSummary({
        title,
        authors,
        date: safeField(canonicalItem, "date"),
        publicationTitle: safeField(canonicalItem, "publicationTitle") || safeField(canonicalItem, "proceedingsTitle") || safeField(canonicalItem, "bookTitle"),
        doi: safeField(canonicalItem, "DOI"),
        tags,
        abstractNote: safeField(canonicalItem, "abstractNote"),
      });

      const activeJob = copilotMod.getActiveJobForItemKeys(this.loadCompletedJobsMap(), itemKeys);
      const jobId = activeJob ? activeJob.jobId : "";

      let contextText = "";
      let sourceAttachment = null;
      try {
        const resolvedPdf = await resolveSourcePdfForItem(canonicalItem);
        if (resolvedPdf && resolvedPdf.attachment) {
          sourceAttachment = resolvedPdf.attachment;
          const rawFulltext = await this._readAttachmentFulltext(resolvedPdf.attachment);
          if (rawFulltext) {
            contextText = copilotMod.trimContextText(rawFulltext, copilotMod.DEFAULT_CONTEXT_MAX_CHARS);
          }
        }
      } catch (err) {
        log(`Context PDF extraction skipped: ${err}`);
      }

      const mode = jobId ? "job" : (contextText ? "text" : "meta");
      const modeLabel = mode === "job" ? "双语精读" : (mode === "text" ? "本地全文" : "题录摘要");

      return {
        canonicalItem,
        canonicalKey,
        itemKeys,
        sourceAttachment,
        title,
        metadata,
        contextText,
        hasFulltext: Boolean(contextText),
        jobId,
        mode,
        modeLabel,
      };
    }

    async _fetchQuotaCached(force = false, preferredWin = null) {
      const cfg = this.getConfig();
      if (!cfg.apiToken) return null;
      if (!force && this._quotaCache.data && Date.now() - this._quotaCache.fetchedAt < QUOTA_CACHE_TTL_MS) {
        return this._quotaCache.data;
      }
      try {
        const client = this.createClient(cfg, preferredWin);
        const [quota, usage] = await Promise.all([
          client.getCopilotQuota(),
          client.requestJson("/v1/usage").catch(() => null),
        ]);
        const merged = {
          ...(quota || {}),
          available_credits: usage && typeof usage.available_credits === "number" ? usage.available_credits : null,
        };
        this._quotaCache = { data: merged, fetchedAt: Date.now() };
        return merged;
      } catch (err) {
        log(`Quota fetch skipped: ${err}`);
        return this._quotaCache.data;
      }
    }

    _refreshCopilotPanesForKeys(itemKeys = []) {
      const keySet = new Set((itemKeys || []).filter(Boolean));
      for (const binding of [...this._paneBindings]) {
        if (!binding || !binding.body || !binding.body.isConnected) {
          this._paneBindings.delete(binding);
          continue;
        }
        const match = !keySet.size || (binding.itemKeys || []).some((k) => keySet.has(k));
        if (match && typeof binding.refresh === "function") {
          void binding.refresh({ refreshContext: true });
        }
      }
    }

    _notifyPanesForCanonicalKey(canonicalKey, { messagesOnly = false } = {}) {
      for (const binding of [...this._paneBindings]) {
        if (!binding || !binding.body || !binding.body.isConnected) {
          this._paneBindings.delete(binding);
          continue;
        }
        if (binding.canonicalKey !== canonicalKey) continue;
        if (messagesOnly && typeof binding.renderMessages === "function") {
          binding.renderMessages();
        } else if (typeof binding.syncUi === "function") {
          binding.syncUi();
        }
      }
    }

    async saveTurnsAsNote(canonicalItem, { title, modeLabel, selectedText = "", turns = [] }) {
      if (!canonicalItem || !this._copilotModule) {
        throw new Error("当前条目无法保存笔记");
      }
      const cleanTurns = (turns || []).filter((t) => t && String(t.content || "").trim());
      if (!cleanTurns.length) {
        throw new Error("暂无可保存的对话内容");
      }
      const html = this._copilotModule.buildZoteroNoteHtml({
        title,
        modeLabel,
        selectedText,
        turns: cleanTurns,
        createdAt: Date.now(),
      });
      const note = new Zotero.Item("note");
      note.libraryID = canonicalItem.libraryID || Zotero.Libraries.userLibraryID;
      if (canonicalItem.isRegularItem()) {
        note.parentID = canonicalItem.id;
      } else if (canonicalItem.parentItemID) {
        note.parentID = canonicalItem.parentItemID;
      }
      note.setNote(html);
      try {
        note.addTag("明识AI笔记");
      } catch {
        // ignore tag error
      }
      await note.saveTx();
      const toast = createProgressToast("明识 AI：已保存为 Zotero 笔记", this.iconUrl);
      toast.addDescription(`已添加到「${String(title || "当前文献").slice(0, 26)}」下，标签：明识AI笔记`);
      toast.startCloseTimer(3500);
      return note;
    }

    _copyTextToClipboard(text, preferredWin = null) {
      try {
        const helper = Components.classes["@mozilla.org/widget/clipboardhelper;1"]
          .getService(Components.interfaces.nsIClipboardHelper);
        helper.copyString(String(text || ""));
        return true;
      } catch {
        try {
          const nav = getWinGlobal("navigator", preferredWin);
          if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
            void nav.clipboard.writeText(String(text || ""));
            return true;
          }
        } catch {
          // ignore
        }
        return false;
      }
    }

    async openCopilotForSelectedItem(win) {
      const hostWin = getHostWindow(win);
      const zoteroPane = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
      const selected = zoteroPane ? zoteroPane.getSelectedItems() : [];
      if (!selected.length) return;
      const target = this._resolveCanonicalTarget(selected[0]);
      let focused = false;
      if (target) {
        for (const binding of [...this._paneBindings]) {
          if (binding && binding.body && binding.body.isConnected && binding.canonicalKey === target.canonicalKey) {
            if (typeof binding.focusInput === "function") {
              binding.focusInput();
              focused = true;
              break;
            }
          }
        }
      }
      if (!focused) {
        const toast = createProgressToast("明识 AI 研读", this.iconUrl);
        toast.addDescription("请在右侧条目信息栏展开「明识 AI 研读」面板即可直接提问。");
        toast.startCloseTimer(4000);
      }
    }

    async askAboutReaderSelection(reader, selectedText) {
      const cleanSel = String(selectedText || "").trim().slice(0, 4000);
      if (!cleanSel) return;
      const att = reader && reader.itemID ? Zotero.Items.get(reader.itemID) : null;
      const target = this._resolveCanonicalTarget(att);
      if (!target) return;
      const session = this._getCopilotSession(target.canonicalKey);
      session.selectedText = cleanSel;

      let updatedVisible = false;
      for (const binding of [...this._paneBindings]) {
        if (!binding || !binding.body || !binding.body.isConnected) {
          this._paneBindings.delete(binding);
          continue;
        }
        if (binding.canonicalKey === target.canonicalKey) {
          updatedVisible = true;
          if (typeof binding.applySelection === "function") {
            binding.applySelection(cleanSel);
          }
        }
      }
      if (!updatedVisible) {
        const toast = createProgressToast("明识 AI：已捕获划选文字", this.iconUrl);
        toast.addDescription("请展开阅读器右侧「明识 AI 研读」侧栏，按回车即可直接解读选区。");
        toast.startCloseTimer(4000);
      }
    }

    _registerCopilotItemPane() {
      if (!Zotero.ItemPaneManager || typeof Zotero.ItemPaneManager.registerSection !== "function") {
        log("Zotero.ItemPaneManager.registerSection unavailable; skipping Copilot section");
        return;
      }
      if (this._registeredPaneID) return;
      try {
        if (typeof Zotero.ItemPaneManager.unregisterSection === "function") {
          try {
            Zotero.ItemPaneManager.unregisterSection(COPILOT_PANE_ID);
          } catch {
            // ignore if not registered yet
          }
        }
        const self = this;
        const paneID = Zotero.ItemPaneManager.registerSection({
          paneID: COPILOT_PANE_ID,
          pluginID: this.id,
          header: {
            label: "明识 AI 研读",
            icon: this.iconUrl,
          },
          sidenav: {
            label: "明识 AI 研读",
            icon: this.iconUrl,
          },
          onItemChange({ item, setEnabled }) {
            const enabled = Boolean(
              item && (item.isRegularItem() || (item.isAttachment() && item.attachmentContentType === "application/pdf"))
            );
            if (typeof setEnabled === "function") {
              setEnabled(enabled);
            }
            return enabled;
          },
          onRender({ body, item }) {
            self._renderCopilotSection(body, item);
          },
          onDestroy({ body }) {
            for (const binding of [...self._paneBindings]) {
              if (binding.body === body) {
                self._paneBindings.delete(binding);
              }
            }
          },
        });
        this._registeredPaneID = paneID || COPILOT_PANE_ID;
      } catch (err) {
        log(`registerSection failed: ${err}`);
      }
    }

    _registerReaderSelectionListener() {
      if (!Zotero.Reader || typeof Zotero.Reader.registerEventListener !== "function") {
        log("Zotero.Reader.registerEventListener unavailable; skipping Reader popup button");
        return;
      }
      if (this._readerSelectionHandler) return;
      const handler = (event) => {
        try {
          const { reader, doc, params, append } = event || {};
          const selectedText = String(params?.annotation?.text || params?.text || "").trim();
          if (!selectedText || !doc || typeof append !== "function") return;
          const btn = createHtmlEl(doc, "button", "toolbar-button", "问明识 AI");
          btn.type = "button";
          btn.title = "用明识 AI 研读并解释这段选区";
          btn.style.cssText = "padding: 0 8px; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;";
          btn.addEventListener("click", () => {
            void this.askAboutReaderSelection(reader, selectedText);
          });
          append(btn);
        } catch (err) {
          log(`renderTextSelectionPopup handler error: ${err}`);
        }
      };
      try {
        Zotero.Reader.registerEventListener("renderTextSelectionPopup", handler, this.id);
        this._readerSelectionHandler = handler;
      } catch (err) {
        log(`registerEventListener(renderTextSelectionPopup) failed: ${err}`);
      }
    }

    _renderCopilotSection(body, item) {
      if (!body || !item) return;
      const doc = body.ownerDocument;
      const hostWin = doc.defaultView || getHostWindow();
      ensureCopilotStyles(doc);

      for (const old of [...this._paneBindings]) {
        if (old.body === body) this._paneBindings.delete(old);
      }

      const target = this._resolveCanonicalTarget(item);
      if (!target) return;
      const { canonicalItem, canonicalKey, itemKeys } = target;
      const session = this._getCopilotSession(canonicalKey);
      const copilotMod = this._copilotModule;

      while (body.firstChild) body.removeChild(body.firstChild);

      const root = createHtmlEl(doc, "div", "ms-cp-root");
      body.appendChild(root);

      // Top bar
      const topBar = createHtmlEl(doc, "div", "ms-cp-topbar");
      const badges = createHtmlEl(doc, "div", "ms-cp-badges");
      const modeBadge = createHtmlEl(doc, "span", "ms-cp-badge ms-cp-badge-text", "加载中…");
      const quotaEl = createHtmlEl(doc, "span", "ms-cp-quota", "");
      badges.appendChild(modeBadge);
      badges.appendChild(quotaEl);

      const topActions = createHtmlEl(doc, "div", "ms-cp-top-actions");
      const saveAllBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "存整段笔记");
      saveAllBtn.type = "button";
      const clearBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "清空");
      clearBtn.type = "button";
      topActions.appendChild(saveAllBtn);
      topActions.appendChild(clearBtn);
      topBar.appendChild(badges);
      topBar.appendChild(topActions);
      root.appendChild(topBar);

      // Token / warning / error banner slot
      const bannerSlot = createHtmlEl(doc, "div");
      bannerSlot.style.display = "none";
      root.appendChild(bannerSlot);

      // Selected quote box
      const quoteBox = createHtmlEl(doc, "div", "ms-cp-quote");
      quoteBox.style.display = "none";
      const quoteTextEl = createHtmlEl(doc, "div", "ms-cp-quote-text", "");
      const quoteClearBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "×");
      quoteClearBtn.type = "button";
      quoteClearBtn.title = "清除划选内容";
      quoteBox.appendChild(quoteTextEl);
      quoteBox.appendChild(quoteClearBtn);
      root.appendChild(quoteBox);

      // Quick prompt chips
      const chipsWrap = createHtmlEl(doc, "div", "ms-cp-chips");
      const chipButtons = [];
      for (const qp of (copilotMod ? copilotMod.QUICK_PROMPTS : [])) {
        const chip = createHtmlEl(doc, "button", "ms-cp-chip", qp.label);
        chip.type = "button";
        chip.dataset.promptId = qp.id;
        chip.addEventListener("click", () => {
          if (session.streaming) return;
          if (qp.requiresSelection && !session.selectedText) {
            session.errorMessage = "请先在 PDF 阅读器中划选一段文字，并点击「问明识 AI」。";
            session.errorStatus = 0;
            syncUi();
            return;
          }
          void sendQuestion(qp.prompt);
        });
        chipsWrap.appendChild(chip);
        chipButtons.push({ qp, el: chip });
      }
      root.appendChild(chipsWrap);

      // Messages list
      const msgList = createHtmlEl(doc, "div", "ms-cp-messages");
      root.appendChild(msgList);

      // Composer
      const composer = createHtmlEl(doc, "div", "ms-cp-composer");
      const inputEl = createHtmlEl(doc, "textarea", "ms-cp-input");
      inputEl.placeholder = "向明识 AI 追问这篇论文的方法、公式或实验…（Enter 发送，Shift+Enter 换行）";
      const composerRow = createHtmlEl(doc, "div", "ms-cp-composer-row");
      const hintEl = createHtmlEl(doc, "span", "ms-cp-hint", "");
      const sendBtn = createHtmlEl(doc, "button", "ms-cp-send-btn", "发送");
      sendBtn.type = "button";
      composerRow.appendChild(hintEl);
      composerRow.appendChild(sendBtn);
      composer.appendChild(inputEl);
      composer.appendChild(composerRow);
      root.appendChild(composer);

      const renderQuotaText = (qData) => {
        if (!root.isConnected) return;
        if (!qData) {
          quotaEl.textContent = "";
          return;
        }
        const rem = typeof qData.daily_free_chats_remaining === "number" ? qData.daily_free_chats_remaining : null;
        const tot = typeof qData.daily_free_chats_total === "number" ? qData.daily_free_chats_total : 10;
        const avail = typeof qData.available_credits === "number" ? qData.available_credits : null;
        const parts = [];
        if (rem !== null) parts.push(`今日免费 ${rem}/${tot}`);
        if (avail !== null) parts.push(`积分 ${avail}`);
        quotaEl.textContent = parts.join(" · ");
      };

      const renderBanner = () => {
        while (bannerSlot.firstChild) bannerSlot.removeChild(bannerSlot.firstChild);
        const cfg = this.getConfig();
        if (!cfg.apiToken) {
          bannerSlot.className = "ms-cp-banner";
          bannerSlot.style.display = "flex";
          bannerSlot.appendChild(createHtmlEl(doc, "span", "", "请先配置个人 API 密钥（msk_...）"));
          const btn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "打开设置");
          btn.type = "button";
          btn.addEventListener("click", () => this.openPreferences(hostWin));
          bannerSlot.appendChild(btn);
          return;
        }
        if (session.errorMessage) {
          bannerSlot.className = "ms-cp-banner ms-cp-banner-err";
          bannerSlot.style.display = "flex";
          bannerSlot.appendChild(createHtmlEl(doc, "span", "", session.errorMessage));
          if (session.errorStatus === 402) {
            const topupBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "去充值");
            topupBtn.type = "button";
            topupBtn.addEventListener("click", () => this.openWebDashboard());
            bannerSlot.appendChild(topupBtn);
          } else if (session.errorStatus === 401) {
            const prefBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "检查密钥");
            prefBtn.type = "button";
            prefBtn.addEventListener("click", () => this.openPreferences(hostWin));
            bannerSlot.appendChild(prefBtn);
          }
          return;
        }
        bannerSlot.style.display = "none";
      };

      const renderMessages = () => {
        if (!root.isConnected) return;
        while (msgList.firstChild) msgList.removeChild(msgList.firstChild);
        if (!session.turns.length) {
          const emptyText = session.contextInfo && session.contextInfo.mode === "job"
            ? "已关联明识双语精翻结果，可直接点击上方快捷问题或在下方提问。"
            : "可直接基于本地论文内容提问；在 PDF 阅读器中划选文字点击「问明识 AI」可精准解读选区。";
          msgList.appendChild(createHtmlEl(doc, "div", "ms-cp-empty", emptyText));
          return;
        }
        session.turns.forEach((turn, idx) => {
          const card = createHtmlEl(
            doc,
            "div",
            turn.role === "user" ? "ms-cp-msg ms-cp-msg-user" : "ms-cp-msg ms-cp-msg-assistant"
          );
          const bodyEl = createHtmlEl(doc, "div", "ms-cp-msg-body");
          if (turn.role === "user") {
            const p = createHtmlEl(doc, "p", "", turn.content);
            bodyEl.appendChild(p);
          } else {
            renderMarkdownToElement(doc, bodyEl, turn.content || (turn.pending ? "思考中…" : ""), copilotMod);
          }
          card.appendChild(bodyEl);

          if (turn.role === "assistant" && !turn.pending && turn.content) {
            const footer = createHtmlEl(doc, "div", "ms-cp-msg-footer");
            const metaText = [];
            if (turn.model) metaText.push(turn.model);
            if (turn.channel === "job") metaText.push("双语精读");
            if (turn.usedFreeQuota === true) metaText.push("免费");
            else if (typeof turn.creditCost === "number" && turn.creditCost > 0) metaText.push(`-${turn.creditCost}积分`);
            footer.appendChild(createHtmlEl(doc, "span", "", metaText.join(" · ")));

            const btns = createHtmlEl(doc, "div", "ms-cp-msg-btns");
            const copyBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "复制");
            copyBtn.type = "button";
            copyBtn.addEventListener("click", () => {
              const ok = this._copyTextToClipboard(copilotMod.formatCitationsPlain(turn.content), hostWin);
              copyBtn.textContent = ok ? "已复制" : "失败";
            });
            const noteBtn = createHtmlEl(doc, "button", "ms-cp-mini-btn", "存为笔记");
            noteBtn.type = "button";
            noteBtn.addEventListener("click", async () => {
              noteBtn.disabled = true;
              try {
                const pair = [];
                if (idx > 0 && session.turns[idx - 1].role === "user") {
                  pair.push(session.turns[idx - 1]);
                }
                pair.push(turn);
                await this.saveTurnsAsNote(canonicalItem, {
                  title: (session.contextInfo && session.contextInfo.title) || "",
                  modeLabel: (session.contextInfo && session.contextInfo.modeLabel) || "本地全文",
                  selectedText: turn.selectedText || "",
                  turns: pair,
                });
                noteBtn.textContent = "已存笔记 ✓";
              } catch (err) {
                noteBtn.textContent = "保存失败";
                log(`Save single note failed: ${err}`);
              } finally {
                noteBtn.disabled = false;
              }
            });
            btns.appendChild(copyBtn);
            btns.appendChild(noteBtn);
            footer.appendChild(btns);
            card.appendChild(footer);
          }

          msgList.appendChild(card);
        });
        msgList.scrollTop = msgList.scrollHeight;
      };

      const syncUi = () => {
        if (!root.isConnected) return;
        const ctxInfo = session.contextInfo;
        if (ctxInfo) {
          modeBadge.textContent = ctxInfo.modeLabel;
          modeBadge.className = `ms-cp-badge ${
            ctxInfo.mode === "job"
              ? "ms-cp-badge-job"
              : (ctxInfo.mode === "text" ? "ms-cp-badge-text" : "ms-cp-badge-meta")
          }`;
          if (ctxInfo.mode === "meta") {
            hintEl.textContent = "未检出本地全文（可能为扫描件），可先右键明识翻译。";
          } else if (ctxInfo.mode === "job") {
            hintEl.textContent = "双语精读通道 · 支持页码定位";
          } else {
            hintEl.textContent = `本地全文已就绪（${ctxInfo.contextText.length} 字）`;
          }
        }
        renderQuotaText(this._quotaCache.data);
        renderBanner();

        if (session.selectedText) {
          quoteBox.style.display = "flex";
          quoteTextEl.textContent = `选区：${session.selectedText}`;
        } else {
          quoteBox.style.display = "none";
        }

        for (const { qp, el } of chipButtons) {
          el.disabled = session.streaming;
          if (qp.requiresSelection) {
            el.className = session.selectedText ? "ms-cp-chip ms-cp-chip-highlight" : "ms-cp-chip";
          }
        }

        const hasAssistantTurns = session.turns.some((t) => t.role === "assistant" && !t.pending && t.content);
        saveAllBtn.disabled = session.streaming || !hasAssistantTurns;
        clearBtn.disabled = session.streaming || !session.turns.length;

        if (session.streaming) {
          inputEl.disabled = true;
          sendBtn.textContent = "停止";
          sendBtn.className = "ms-cp-send-btn ms-cp-stop-btn";
          sendBtn.disabled = false;
        } else {
          inputEl.disabled = false;
          sendBtn.textContent = "发送";
          sendBtn.className = "ms-cp-send-btn";
          sendBtn.disabled = false;
        }
        renderMessages();
      };

      const sendQuestion = async (rawQuestion) => {
        const question = String(rawQuestion || "").trim();
        if (!question || session.streaming) return;
        const cfg = this.getConfig();
        if (!cfg.apiToken) {
          this.openPreferences(hostWin);
          return;
        }

        session.errorMessage = "";
        session.errorStatus = 0;

        if (!session.contextInfo) {
          session.contextInfo = await this._resolveCopilotContext(item);
        }
        const ctxInfo = session.contextInfo;
        const historyPayload = session.turns
          .filter((t) => (t.role === "user" || t.role === "assistant") && !t.pending && String(t.content || "").trim())
          .slice(-12)
          .map((t) => ({ role: t.role, content: String(t.content).slice(0, 4000) }));

        const usedSelection = session.selectedText || "";
        const userTurn = { role: "user", content: question };
        const assistantTurn = {
          role: "assistant",
          content: "",
          pending: true,
          selectedText: usedSelection,
          channel: ctxInfo && ctxInfo.jobId ? "job" : "text",
        };
        session.turns.push(userTurn, assistantTurn);
        session.streaming = true;

        const ACCtor = getWinGlobal("AbortController", hostWin);
        const abortController = ACCtor ? new ACCtor() : null;
        session.abortController = abortController;
        this._notifyPanesForCanonicalKey(canonicalKey);

        let lastRenderAt = 0;
        const client = this.createClient(cfg, hostWin);
        try {
          const result = await client.streamDualChannelCopilotChat({
            jobId: ctxInfo ? ctxInfo.jobId : "",
            question,
            title: ctxInfo ? ctxInfo.title : "",
            metadata: ctxInfo ? ctxInfo.metadata : "",
            contextText: ctxInfo ? ctxInfo.contextText : "",
            selectedText: usedSelection,
            history: historyPayload,
            signal: abortController ? abortController.signal : undefined,
            onFallbackToText: () => {
              if (ctxInfo && ctxInfo.jobId) {
                this.removeCompletedJobMapping(ctxInfo.jobId);
                ctxInfo.jobId = "";
                ctxInfo.mode = ctxInfo.hasFulltext ? "text" : "meta";
                ctxInfo.modeLabel = ctxInfo.hasFulltext ? "本地全文" : "题录摘要";
                assistantTurn.channel = "text";
                this._notifyPanesForCanonicalKey(canonicalKey);
              }
            },
            onDelta: (_piece, fullText) => {
              assistantTurn.content = fullText;
              const now = Date.now();
              if (now - lastRenderAt >= 65) {
                lastRenderAt = now;
                this._notifyPanesForCanonicalKey(canonicalKey, { messagesOnly: true });
              }
            },
          });

          assistantTurn.content = result.text || assistantTurn.content || "（模型未返回内容）";
          assistantTurn.pending = false;
          assistantTurn.channel = result.channel || assistantTurn.channel;
          if (result.doneEvent) {
            assistantTurn.model = result.doneEvent.model || "";
            assistantTurn.creditCost = result.doneEvent.credit_cost;
            assistantTurn.usedFreeQuota = result.doneEvent.used_free_quota;
            if (typeof result.doneEvent.daily_free_chats_remaining === "number") {
              const prevAvail = this._quotaCache.data ? this._quotaCache.data.available_credits : null;
              const nextAvail =
                typeof prevAvail === "number" && typeof result.doneEvent.credit_cost === "number"
                  ? Math.max(0, prevAvail - result.doneEvent.credit_cost)
                  : prevAvail;
              this._quotaCache = {
                data: {
                  ...(this._quotaCache.data || {}),
                  daily_free_chats_remaining: result.doneEvent.daily_free_chats_remaining,
                  daily_free_chats_total: result.doneEvent.daily_free_chats_total || 10,
                  available_credits: nextAvail,
                },
                fetchedAt: Date.now(),
              };
            }
          }
          // Clear one-shot selection after a successful turn so next question doesn't accidentally stick
          if (usedSelection && session.selectedText === usedSelection) {
            session.selectedText = "";
          }
        } catch (err) {
          assistantTurn.pending = false;
          const aborted = err && (err.name === "AbortError" || (abortController && abortController.signal.aborted));
          if (aborted) {
            if (!assistantTurn.content) {
              session.turns.pop();
            } else {
              assistantTurn.content += "\n\n（已停止生成）";
            }
          } else {
            if (!assistantTurn.content) {
              session.turns.pop();
            }
            session.errorMessage = (err && err.message) || String(err);
            session.errorStatus = (err && typeof err.status === "number") ? err.status : 0;
          }
        } finally {
          session.streaming = false;
          session.abortController = null;
          this._notifyPanesForCanonicalKey(canonicalKey);
        }
      };

      quoteClearBtn.addEventListener("click", () => {
        session.selectedText = "";
        syncUi();
      });

      clearBtn.addEventListener("click", () => {
        if (session.streaming) return;
        session.turns = [];
        session.errorMessage = "";
        session.errorStatus = 0;
        syncUi();
      });

      saveAllBtn.addEventListener("click", async () => {
        saveAllBtn.disabled = true;
        try {
          await this.saveTurnsAsNote(canonicalItem, {
            title: (session.contextInfo && session.contextInfo.title) || "",
            modeLabel: (session.contextInfo && session.contextInfo.modeLabel) || "本地全文",
            turns: session.turns.filter((t) => !t.pending),
          });
          saveAllBtn.textContent = "已存笔记 ✓";
        } catch (err) {
          session.errorMessage = (err && err.message) || "保存笔记失败";
          session.errorStatus = 0;
          syncUi();
        } finally {
          saveAllBtn.disabled = false;
        }
      });

      sendBtn.addEventListener("click", () => {
        if (session.streaming) {
          if (session.abortController) {
            try { session.abortController.abort(); } catch {}
          }
          return;
        }
        const q = inputEl.value;
        if (!q.trim()) return;
        inputEl.value = "";
        void sendQuestion(q);
      });

      inputEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
          ev.preventDefault();
          if (session.streaming) return;
          const q = inputEl.value;
          if (!q.trim()) return;
          inputEl.value = "";
          void sendQuestion(q);
        }
      });

      const refresh = async ({ refreshContext = false } = {}) => {
        if (refreshContext || !session.contextInfo) {
          session.contextInfo = await this._resolveCopilotContext(item);
        }
        syncUi();
        const qData = await this._fetchQuotaCached(false, hostWin);
        if (body.isConnected && qData) {
          renderQuotaText(qData);
        }
      };

      const binding = {
        body,
        doc,
        canonicalKey,
        itemKeys,
        refresh,
        syncUi,
        renderMessages,
        focusInput: () => {
          try {
            inputEl.scrollIntoView({ block: "nearest" });
            inputEl.focus();
          } catch {
            // ignore
          }
        },
        applySelection: (selText) => {
          session.selectedText = selText;
          if (!inputEl.value.trim()) {
            inputEl.value = "请结合论文上下文，详细解释这段选区内容：";
          }
          syncUi();
          try {
            inputEl.scrollIntoView({ block: "nearest" });
            inputEl.focus();
            inputEl.select();
          } catch {
            // ignore
          }
        },
      };
      this._paneBindings.add(binding);
      syncUi();
      void refresh({ refreshContext: true });
    }

    startup() {
      for (const win of Zotero.getMainWindows()) {
        this.attachToWindow(win);
      }
      this._registerCopilotItemPane();
      this._registerReaderSelectionListener();
      this.ensurePollerRunning();
    }

    shutdown() {
      this.stopPoller();
      for (const session of this._copilotSessions.values()) {
        if (session && session.abortController) {
          try { session.abortController.abort(); } catch {}
        }
      }
      this._copilotSessions.clear();
      this._fulltextCache.clear();
      this._paneBindings.clear();
      if (this._registeredPaneID && Zotero.ItemPaneManager && typeof Zotero.ItemPaneManager.unregisterSection === "function") {
        try { Zotero.ItemPaneManager.unregisterSection(this._registeredPaneID); } catch {}
        this._registeredPaneID = null;
      }
      if (this._readerSelectionHandler && Zotero.Reader && typeof Zotero.Reader.unregisterEventListener === "function") {
        try { Zotero.Reader.unregisterEventListener("renderTextSelectionPopup", this._readerSelectionHandler); } catch {}
        this._readerSelectionHandler = null;
      }
      if (this._registeredMenuIDs.length && Zotero.MenuManager && typeof Zotero.MenuManager.unregisterMenu === "function") {
        for (const regID of this._registeredMenuIDs) {
          try { Zotero.MenuManager.unregisterMenu(regID); } catch {}
        }
        this._registeredMenuIDs = [];
      }
      for (const win of [...this._injectedWindows]) {
        this.detachFromWindow(win);
      }
      this._activeToasts.clear();
    }
  }

  globalScope.MingSeekPlugin = MingSeekPlugin;
})(typeof _globalThis !== "undefined" ? _globalThis : (typeof globalThis !== "undefined" ? globalThis : this));
