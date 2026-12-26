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
  const COPILOT_CSS_VERSION = "0.6.7-v1";
  const LEFT_OUTLINE_STYLE_ID = "mingseek-left-outline-style";
  const LEFT_OUTLINE_CSS_VERSION = "0.8.0-lo-v1";
  const MULTI_STUDIO_STYLE_ID = "mingseek-multi-studio-style";
  const MULTI_STUDIO_CSS_VERSION = "0.10.1-mp-v1";
  const SIDE_DOCK_SHELL_ID = "mingseek-side-dock-shell";
  const BATCH_PANEL_ID = "mingseek-batch-panel";
  const BATCH_STYLE_ID = "mingseek-batch-style";
  const BATCH_CSS_VERSION = "0.8.0-batch-v1";
  const ORGANIZE_PANEL_ID = "mingseek-organize-panel";
  const ORGANIZE_STYLE_ID = "mingseek-organize-style";
  const ORGANIZE_CSS_VERSION = "0.9.7-org-v3";
  const MULTI_STUDIO_BACKDROP_ID = "mingseek-multi-backdrop";
  const MULTI_STUDIO_ROOT_ID = "mingseek-multi-studio";
  const PREF_OUTLINE_SETTINGS = "extensions.mingseek.outlineSettings";
  const IMG_HOVER_POP_ID = "mingseek-img-hover-pop";
  const IMG_LIGHTBOX_ID = "mingseek-img-lightbox";
  const MATHML_NS = "http://www.w3.org/1998/Math/MathML";
  const TOAST_CSS_VERSION = "0.2.1-toast-v2";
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

  const SVG_NS = "http://www.w3.org/2000/svg";

  function createSvgIcon(doc, paths, size = 15, { strokeWidth = 1.8 } = {}) {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(strokeWidth));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.display = "block";
    svg.style.flex = "0 0 auto";
    for (const def of paths) {
      const node = doc.createElementNS(SVG_NS, def.tag || "path");
      for (const [k, v] of Object.entries(def)) {
        if (k === "tag") continue;
        node.setAttribute(k, String(v));
      }
      svg.appendChild(node);
    }
    return svg;
  }

  const MINGSEEK_LOGO_PATHS = [
    {
      d: "M176.24 176.18a102.91 102.91 0 0 1-76.44 30.16c-8.75-.29-10.94-10.72-6.79-17 17.92-27.07 75.72-28.09 101.23-60a56.23 56.23 0 0 0 10.57-21.88c.56-2.21 1.26-4.67 1.63-6.42a102.92 102.92 0 0 1-30.2 75.1z",
      fill: "#03b2de",
      opacity: ".52",
    },
    {
      d: "M176.18 176.24a102.92 102.92 0 0 0 30.16-76.44c-.29-8.76-10.73-10.94-17-6.79C168.21 107 163 145.3 146.5 173.56c-9.44 16.21-25.92 31.19-45.38 32.82a102.78 102.78 0 0 0 75.06-30.14z",
      fill: "#8e03ff",
      opacity: ".52",
    },
    {
      d: "M30.22 30.28A102.94 102.94 0 0 1 106.66.12c8.77.29 10.94 10.73 6.79 17-17.91 27.07-75.72 28.09-101.23 60A56.23 56.23 0 0 0 1.65 99c-.56 2.17-1.25 4.63-1.65 6.38a102.93 102.93 0 0 1 30.2-75.1z",
      fill: "#00deb9",
      opacity: ".52",
    },
    {
      d: "M30.28 30.22A102.94 102.94 0 0 0 .12 106.66c.29 8.77 10.73 10.94 17 6.79 27.07-17.91 28.09-75.72 60-101.23A56.23 56.23 0 0 1 99 1.65c2.21-.56 4.67-1.25 6.42-1.63a102.93 102.93 0 0 0-75.1 30.2z",
      fill: "#1d88e1",
      opacity: ".52",
    },
    {
      d: "M44 187.8c-32.11-55.4 181.83-82.46 145-142a103.71 103.71 0 0 0-26.5-27.07c25.84 44.36-100 69.18-138.89 106.54C12.3 136.12 10.9 151.63 20 164.34a103.82 103.82 0 0 0 24 23.46z",
      fill: "#8e03ff",
      opacity: ".52",
    },
    {
      d: "M187.75 44c-51.41-29.78-77.2 148.08-127.43 150-4.47.18-9.6-2-14.56-5a103.71 103.71 0 0 1-27.07-26.5C71.5 193.28 96.63 9 148.17 12.54c4.69.32 10.6 3.57 16.11 7.51a104.32 104.32 0 0 1 23.47 24z",
      fill: "#1d88e1",
      opacity: ".52",
    },
  ];

  function createMingSeekLogoSvg(doc, size = 18, className = "") {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 206.46 206.46");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    svg.style.display = "block";
    svg.style.flex = "0 0 auto";
    svg.style.pointerEvents = "none";
    const g = doc.createElementNS(SVG_NS, "g");
    g.setAttribute("fill-rule", "evenodd");
    for (const def of MINGSEEK_LOGO_PATHS) {
      const p = doc.createElementNS(SVG_NS, "path");
      p.setAttribute("d", def.d);
      p.setAttribute("fill", def.fill);
      p.setAttribute("opacity", def.opacity);
      g.appendChild(p);
    }
    svg.appendChild(g);
    return svg;
  }


  function ensureBatchPanelStyles(doc) {
    if (!doc) return;
    let style = doc.getElementById(BATCH_STYLE_ID);
    if (style && style.dataset && style.dataset.cssVersion === BATCH_CSS_VERSION) return;
    if (!style) {
      style = createHtmlEl(doc, "style");
      style.id = BATCH_STYLE_ID;
      const parent = doc.head || doc.documentElement;
      if (parent) parent.appendChild(style);
    }
    style.dataset.cssVersion = BATCH_CSS_VERSION;
    style.textContent = `
      #${BATCH_PANEL_ID} {
        position: fixed;
        right: 22px;
        bottom: 22px;
        width: 440px;
        max-width: calc(100vw - 32px);
        max-height: calc(100vh - 90px);
        z-index: 2147483000;
        display: flex;
        flex-direction: column;
        border-radius: 14px;
        border: 1px solid rgba(15, 23, 42, 0.13);
        background: var(--material-background, #ffffff);
        color: var(--fill-primary, #111827);
        box-shadow: 0 18px 46px rgba(15, 23, 42, 0.18), 0 2px 8px rgba(15, 23, 42, 0.08);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
        overflow: hidden;
      }
      #${BATCH_PANEL_ID}.is-minimized {
        width: auto;
        min-width: 240px;
        max-height: none;
        border-radius: 999px;
      }
      #${BATCH_PANEL_ID} .ms-bp-hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 11px 14px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        background: rgba(248, 250, 252, 0.92);
      }
      #${BATCH_PANEL_ID}.is-minimized .ms-bp-hdr {
        border-bottom: none;
        padding: 8px 14px;
        cursor: pointer;
      }
      #${BATCH_PANEL_ID} .ms-bp-hdr-l {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-size: 13.5px;
        font-weight: 700;
      }
      #${BATCH_PANEL_ID} .ms-bp-hdr-r {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 0 0 auto;
      }
      #${BATCH_PANEL_ID} button.ms-bp-ico {
        appearance: none !important;
        -moz-appearance: none !important;
        width: 26px;
        height: 26px;
        border-radius: 7px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #6b7280) !important;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 14px;
      }
      #${BATCH_PANEL_ID} button.ms-bp-ico:hover {
        background: rgba(15, 23, 42, 0.07) !important;
        color: var(--fill-primary, #111827) !important;
      }
      #${BATCH_PANEL_ID} .ms-bp-body {
        padding: 12px 14px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-height: 460px;
      }
      #${BATCH_PANEL_ID} .ms-bp-sub {
        font-size: 12px;
        color: var(--fill-secondary, #6b7280);
        margin: 0;
      }
      #${BATCH_PANEL_ID} .ms-bp-task-card {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        padding: 9px 11px;
        border-radius: 10px;
        border: 1px solid rgba(15, 23, 42, 0.10);
        background: rgba(249, 250, 251, 0.7);
        cursor: pointer;
        transition: border-color 120ms ease, background 120ms ease;
      }
      #${BATCH_PANEL_ID} .ms-bp-task-card.is-checked {
        border-color: rgba(37, 99, 235, 0.42);
        background: rgba(37, 99, 235, 0.05);
      }
      #${BATCH_PANEL_ID} .ms-bp-task-copy {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      #${BATCH_PANEL_ID} .ms-bp-task-copy strong {
        font-size: 12.5px;
        color: var(--fill-primary, #111827);
      }
      #${BATCH_PANEL_ID} .ms-bp-task-copy span {
        font-size: 11.5px;
        color: var(--fill-secondary, #6b7280);
        line-height: 1.4;
      }
      #${BATCH_PANEL_ID} .ms-bp-tpl-select {
        margin-top: 6px;
        width: 100%;
        padding: 5px 8px;
        border-radius: 7px;
        border: 1px solid rgba(15, 23, 42, 0.18);
        background: #ffffff;
        color: #111827;
        font-size: 12px;
      }
      #${BATCH_PANEL_ID} .ms-bp-opts {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        font-size: 12px;
        color: var(--fill-secondary, #4b5563);
        padding: 2px 2px;
      }
      #${BATCH_PANEL_ID} .ms-bp-opts label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
      }
      #${BATCH_PANEL_ID} .ms-bp-prog-wrap {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      #${BATCH_PANEL_ID} .ms-bp-prog-bar {
        height: 7px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.08);
        overflow: hidden;
      }
      #${BATCH_PANEL_ID} .ms-bp-prog-fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #2563eb, #0ea5e9);
        transition: width 220ms ease;
      }
      #${BATCH_PANEL_ID} .ms-bp-prog-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        color: var(--fill-secondary, #4b5563);
      }
      #${BATCH_PANEL_ID} .ms-bp-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 290px;
        overflow-y: auto;
      }
      #${BATCH_PANEL_ID} .ms-bp-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 9px;
        border-radius: 8px;
        border: 1px solid rgba(15, 23, 42, 0.08);
        background: rgba(255, 255, 255, 0.9);
        font-size: 12px;
      }
      #${BATCH_PANEL_ID} .ms-bp-row-main {
        min-width: 0;
        flex: 1 1 auto;
        cursor: pointer;
      }
      #${BATCH_PANEL_ID} .ms-bp-row-title {
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--fill-primary, #111827);
      }
      #${BATCH_PANEL_ID} .ms-bp-row-detail {
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
        margin-top: 2px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${BATCH_PANEL_ID} .ms-bp-row-detail.is-err {
        color: #b91c1c;
      }
      #${BATCH_PANEL_ID} .ms-bp-badge {
        flex: 0 0 auto;
        font-size: 11px;
        font-weight: 600;
        padding: 2px 7px;
        border-radius: 999px;
      }
      #${BATCH_PANEL_ID} .ms-bp-badge.is-pending { background: rgba(107,114,128,0.12); color: #4b5563; }
      #${BATCH_PANEL_ID} .ms-bp-badge.is-running { background: rgba(37,99,235,0.12); color: #1d4ed8; }
      #${BATCH_PANEL_ID} .ms-bp-badge.is-done { background: rgba(16,185,129,0.13); color: #047857; }
      #${BATCH_PANEL_ID} .ms-bp-badge.is-skipped { background: rgba(107,114,128,0.12); color: #6b7280; }
      #${BATCH_PANEL_ID} .ms-bp-badge.is-error { background: rgba(220,38,38,0.12); color: #b91c1c; }
      #${BATCH_PANEL_ID} .ms-bp-badge.is-cancelled { background: rgba(156,163,175,0.15); color: #6b7280; }
      #${BATCH_PANEL_ID} .ms-bp-foot {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        padding: 10px 14px;
        border-top: 1px solid rgba(15, 23, 42, 0.08);
        background: rgba(248, 250, 252, 0.85);
      }
      #${BATCH_PANEL_ID} button.ms-bp-btn {
        appearance: none !important;
        -moz-appearance: none !important;
        padding: 6px 13px !important;
        border-radius: 8px !important;
        border: 1px solid rgba(15, 23, 42, 0.16) !important;
        background: #ffffff !important;
        color: #1f2937 !important;
        font-size: 12.5px !important;
        font-weight: 600 !important;
        cursor: pointer;
      }
      #${BATCH_PANEL_ID} button.ms-bp-btn-primary {
        border-color: #2563eb !important;
        background: #2563eb !important;
        color: #ffffff !important;
      }
      #${BATCH_PANEL_ID} button.ms-bp-btn-primary:hover:not(:disabled) {
        background: #1d4ed8 !important;
      }
      #${BATCH_PANEL_ID} button.ms-bp-btn-danger {
        border-color: rgba(220, 38, 38, 0.35) !important;
        background: rgba(220, 38, 38, 0.08) !important;
        color: #b91c1c !important;
      }
      #${BATCH_PANEL_ID} button.ms-bp-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      #${BATCH_PANEL_ID} button.ms-bp-row-retry {
        appearance: none !important;
        -moz-appearance: none !important;
        padding: 2px 7px !important;
        border-radius: 6px !important;
        border: 1px solid rgba(220, 38, 38, 0.35) !important;
        background: #ffffff !important;
        color: #b91c1c !important;
        font-size: 11px !important;
        font-weight: 600 !important;
        cursor: pointer;
      }
    `;
  }


  function ensureOrganizePanelStyles(doc) {
    if (!doc) return;
    let style = doc.getElementById(ORGANIZE_STYLE_ID);
    if (style && style.dataset && style.dataset.msCssVersion === ORGANIZE_CSS_VERSION) return;
    if (!style) {
      style = createHtmlEl(doc, "style");
      style.id = ORGANIZE_STYLE_ID;
      (doc.head || doc.documentElement).appendChild(style);
    }
    if (style.dataset) style.dataset.msCssVersion = ORGANIZE_CSS_VERSION;
    style.textContent = `
      #${ORGANIZE_PANEL_ID} {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 460px;
        max-width: calc(100vw - 36px);
        max-height: 84vh;
        z-index: 2147483050;
        display: flex;
        flex-direction: column;
        border-radius: 14px;
        background: var(--material-background, #ffffff);
        color: var(--fill-primary, #0f172a);
        border: 1px solid rgba(15, 23, 42, 0.14);
        box-shadow: 0 20px 56px rgba(15, 23, 42, 0.24);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        overflow: hidden;
        transition: width 160ms ease;
      }
      #${ORGANIZE_PANEL_ID}.is-wide {
        width: 680px;
      }
      #${ORGANIZE_PANEL_ID}.is-minimized {
        top: auto;
        left: auto;
        right: 22px;
        bottom: 22px;
        transform: none;
        width: auto;
        min-width: 220px;
        max-width: 380px;
        max-height: none;
        border-radius: 999px;
        cursor: pointer;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.08);
      }
      #${ORGANIZE_PANEL_ID}.is-minimized .ms-org-mini-bar {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 9px 15px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--fill-primary, #0f172a);
        white-space: nowrap;
      }
      #${ORGANIZE_PANEL_ID}.is-minimized .ms-org-mini-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #2563eb;
        flex-shrink: 0;
      }
      #${ORGANIZE_PANEL_ID}.is-minimized .ms-org-mini-dot.is-ready {
        background: #16a34a;
      }
      #${ORGANIZE_PANEL_ID}.is-minimized .ms-org-mini-hint {
        font-size: 11.5px;
        font-weight: 500;
        color: #2563eb;
        margin-left: 2px;
      }
      #${ORGANIZE_PANEL_ID} * { box-sizing: border-box; }
      #${ORGANIZE_PANEL_ID} .ms-org-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 16px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-title {
        font-size: 14.5px;
        font-weight: 700;
        color: var(--fill-primary, #0f172a);
        white-space: nowrap;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-scope {
        font-size: 11.5px;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(37, 99, 235, 0.1);
        color: #1d4ed8;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 220px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-body {
        padding: 14px 16px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        flex: 1;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-undo-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 11px;
        border-radius: 9px;
        border: 1px solid rgba(217, 119, 6, 0.28);
        background: rgba(254, 243, 199, 0.5);
        font-size: 12px;
        color: #92400e;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-mode-row {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-toggle-pill {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(15, 23, 42, 0.12);
        background: rgba(248, 250, 252, 0.8);
        font-size: 13.5px;
        font-weight: 600;
        color: var(--fill-primary, #0f172a);
        cursor: pointer;
        user-select: none;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-toggle-pill.is-on {
        border-color: rgba(37, 99, 235, 0.48);
        background: rgba(37, 99, 235, 0.06);
        color: #1d4ed8;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-field {
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 12px;
        color: var(--fill-secondary, #475569);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-field select,
      #${ORGANIZE_PANEL_ID} .ms-org-field input[type="text"] {
        width: 100%;
        padding: 7px 10px;
        border-radius: 8px;
        border: 1px solid rgba(15, 23, 42, 0.16);
        background: #ffffff;
        color: #0f172a;
        font-size: 12.5px;
        font-family: inherit;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-adv-toggle {
        appearance: none !important;
        -moz-appearance: none !important;
        align-self: flex-start;
        padding: 2px 0 !important;
        border: none !important;
        background: transparent !important;
        color: #64748b !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-adv-toggle:hover {
        color: #2563eb !important;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-adv-box {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 9px;
        border: 1px solid rgba(15, 23, 42, 0.08);
        background: rgba(248, 250, 252, 0.65);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-check-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        font-size: 12.5px;
        color: var(--fill-primary, #1e293b);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-check-row label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-prog-wrap {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 2px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-prog-status {
        font-size: 13px;
        color: var(--fill-primary, #1e293b);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-prog-bar {
        height: 7px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.08);
        overflow: hidden;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-prog-fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #2563eb, #0ea5e9);
        transition: width 220ms ease;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-summary-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-pill {
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        background: rgba(241, 245, 249, 0.9);
        color: #334155;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-pill.accent {
        background: rgba(37, 99, 235, 0.1);
        color: #1d4ed8;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-pill.new {
        background: rgba(124, 58, 237, 0.1);
        color: #6d28d9;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-newcols-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        padding: 8px 10px;
        border-radius: 9px;
        background: rgba(245, 243, 255, 0.75);
        border: 1px solid rgba(124, 58, 237, 0.22);
        font-size: 12px;
        color: #5b21b6;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-newcol-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 7px;
        background: #ffffff;
        border: 1px solid rgba(124, 58, 237, 0.28);
        font-size: 11.5px;
        color: #4c1d95;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-newcol-chip.is-off {
        opacity: 0.42;
        text-decoration: line-through;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-items {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-item {
        padding: 9px 11px;
        border-radius: 10px;
        border: 1px solid rgba(15, 23, 42, 0.1);
        background: #ffffff;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-item.is-unchecked {
        opacity: 0.48;
        background: rgba(248, 250, 252, 0.7);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-item-head {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-item-title {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.38;
        flex: 1;
        min-width: 0;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-item-year {
        font-size: 11.5px;
        color: #64748b;
        margin-left: 5px;
        font-weight: 500;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-row-line {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 5px;
        padding-left: 22px;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-tag-chip {
        appearance: none !important;
        -moz-appearance: none !important;
        padding: 2px 8px !important;
        border-radius: 999px !important;
        border: 1px solid rgba(37, 99, 235, 0.35) !important;
        background: rgba(239, 246, 255, 0.95) !important;
        color: #1d4ed8 !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-tag-chip.is-existing {
        border-color: rgba(16, 185, 129, 0.4) !important;
        background: rgba(236, 253, 245, 0.95) !important;
        color: #047857 !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-tag-chip.is-off {
        border-color: rgba(148, 163, 184, 0.4) !important;
        background: rgba(241, 245, 249, 0.8) !important;
        color: #94a3b8 !important;
        text-decoration: line-through;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-col-chip {
        appearance: none !important;
        -moz-appearance: none !important;
        padding: 2px 8px !important;
        border-radius: 7px !important;
        border: 1px solid rgba(15, 23, 42, 0.18) !important;
        background: rgba(248, 250, 252, 0.95) !important;
        color: #1e293b !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-col-chip.is-new {
        border-color: rgba(124, 58, 237, 0.38) !important;
        background: rgba(245, 243, 255, 0.95) !important;
        color: #6d28d9 !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-col-chip.is-off {
        opacity: 0.42;
        text-decoration: line-through;
      }
      #${ORGANIZE_PANEL_ID} select.ms-org-col-add {
        max-width: 150px;
        padding: 2px 6px;
        border-radius: 6px;
        border: 1px dashed rgba(15, 23, 42, 0.25);
        background: #ffffff;
        color: #475569;
        font-size: 11px;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-mini-add {
        appearance: none !important;
        -moz-appearance: none !important;
        padding: 2px 7px !important;
        border-radius: 999px !important;
        border: 1px dashed rgba(37, 99, 235, 0.38) !important;
        background: transparent !important;
        color: #2563eb !important;
        font-size: 11px !important;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 16px;
        border-top: 1px solid rgba(15, 23, 42, 0.08);
        background: rgba(248, 250, 252, 0.85);
      }
      #${ORGANIZE_PANEL_ID} .ms-org-foot-right {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: auto;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn {
        appearance: none !important;
        -moz-appearance: none !important;
        padding: 6px 13px !important;
        border-radius: 8px !important;
        border: 1px solid rgba(15, 23, 42, 0.16) !important;
        background: #ffffff !important;
        color: #1f2937 !important;
        font-size: 12.5px !important;
        font-weight: 600 !important;
        cursor: pointer;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn.is-sm {
        padding: 3px 9px !important;
        font-size: 11.5px !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn-primary {
        border-color: #2563eb !important;
        background: #2563eb !important;
        color: #ffffff !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn-primary:hover:not(:disabled) {
        background: #1d4ed8 !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn-warn {
        border-color: rgba(217, 119, 6, 0.45) !important;
        background: rgba(254, 243, 199, 0.9) !important;
        color: #92400e !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn-danger {
        border-color: rgba(220, 38, 38, 0.35) !important;
        background: rgba(220, 38, 38, 0.08) !important;
        color: #b91c1c !important;
      }
      #${ORGANIZE_PANEL_ID} button.ms-org-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-err {
        padding: 9px 11px;
        border-radius: 9px;
        border: 1px solid rgba(220, 38, 38, 0.3);
        background: rgba(254, 242, 242, 0.95);
        color: #991b1b;
        font-size: 12.5px;
      }
      #${ORGANIZE_PANEL_ID} .ms-org-done-box {
        padding: 12px 14px;
        border-radius: 10px;
        border: 1px solid rgba(16, 185, 129, 0.35);
        background: rgba(236, 253, 245, 0.85);
        color: #065f46;
        font-size: 13px;
        line-height: 1.5;
      }
    `;
  }

  function ensureMultiPaperStyles(doc) {
    if (!doc) return;
    let style = doc.getElementById(MULTI_STUDIO_STYLE_ID);
    if (style && style.dataset && style.dataset.cssVersion === MULTI_STUDIO_CSS_VERSION) {
      return;
    }
    if (!style) {
      style = createHtmlEl(doc, "style");
      style.id = MULTI_STUDIO_STYLE_ID;
      const parent = doc.head || doc.documentElement;
      if (parent) parent.appendChild(style);
    }
    style.dataset.cssVersion = MULTI_STUDIO_CSS_VERSION;
    style.textContent = `
      /* Non-modal workspace: never block Zotero library or PDF behind the floating window */
      #${MULTI_STUDIO_BACKDROP_ID} {
        display: none !important;
        pointer-events: none !important;
      }

      #${MULTI_STUDIO_ROOT_ID} {
        position: fixed !important;
        top: 56px;
        left: 160px;
        width: min(820px, 68vw);
        height: min(600px, 74vh);
        background: var(--material-sidepane, #f8fafc);
        color: var(--fill-primary, #1f2328);
        border: 1px solid rgba(15, 23, 42, 0.15);
        border-radius: 15px;
        box-shadow: 0 20px 54px rgba(15, 23, 42, 0.22), 0 2px 10px rgba(15, 23, 42, 0.08);
        z-index: 99981;
        display: none;
        flex-direction: column;
        overflow: hidden;
        -moz-window-dragging: no-drag !important;
        app-region: no-drag !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        font-size: 13.5px;
        line-height: 1.5;
      }
      #${MULTI_STUDIO_ROOT_ID} * {
        -moz-window-dragging: no-drag !important;
        app-region: no-drag !important;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-open { display: flex; }
      #${MULTI_STUDIO_ROOT_ID}.is-docked {
        top: 74px !important;
        left: auto !important;
        right: 12px !important;
        bottom: 12px !important;
        width: 480px;
        min-width: 360px !important;
        max-width: calc(100vw - 24px) !important;
        height: auto !important;
        border-radius: 14px;
        box-shadow: 0 14px 40px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(15, 23, 42, 0.10);
      }
      #${MULTI_STUDIO_ROOT_ID}.is-tab {
        position: relative !important;
        top: auto !important;
        left: auto !important;
        right: auto !important;
        bottom: auto !important;
        width: 100% !important;
        height: 100% !important;
        min-height: 0 !important;
        max-width: none !important;
        max-height: none !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        z-index: 1 !important;
        flex: 1 1 0 !important;
      }
      /* Independent MingSeek Flex Side Dock (sits cleanly beside #tabs-deck, pushes PDF/library left without Zotero's built-in item pane!) */
      #${SIDE_DOCK_SHELL_ID} {
        display: none;
        flex: 0 0 auto;
        flex-direction: row;
        align-items: stretch;
        align-self: stretch;
        position: relative;
        width: 440px;
        min-width: 340px;
        max-width: 72vw;
        height: 100%;
        min-height: 0;
        background: var(--material-sidepane, #f8fafc);
        border-left: 1px solid var(--color-panedivider, rgba(15, 23, 42, 0.12));
        box-sizing: border-box;
        z-index: 15;
        overflow: hidden;
        -moz-window-dragging: no-drag !important;
      }
      #${SIDE_DOCK_SHELL_ID}.is-open {
        display: flex;
      }
      #${SIDE_DOCK_SHELL_ID} .ms-side-dock-resizer {
        flex: 0 0 6px;
        width: 6px;
        margin-left: -1px;
        cursor: ew-resize;
        background: transparent;
        position: relative;
        z-index: 30;
        user-select: none;
        -moz-user-select: none;
        transition: background 0.14s;
      }
      #${SIDE_DOCK_SHELL_ID} .ms-side-dock-resizer::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 2px;
        width: 2px;
        height: 36px;
        transform: translateY(-50%);
        border-radius: 999px;
        background: rgba(100, 116, 139, 0.22);
        transition: background 0.14s, height 0.14s;
      }
      #${SIDE_DOCK_SHELL_ID} .ms-side-dock-resizer:hover,
      #${SIDE_DOCK_SHELL_ID}.is-resizing .ms-side-dock-resizer {
        background: rgba(37, 99, 235, 0.14);
      }
      #${SIDE_DOCK_SHELL_ID} .ms-side-dock-resizer:hover::after,
      #${SIDE_DOCK_SHELL_ID}.is-resizing .ms-side-dock-resizer::after {
        background: #2563eb;
        height: 56px;
      }
      #${SIDE_DOCK_SHELL_ID} .ms-side-dock-host {
        flex: 1 1 0;
        min-width: 0;
        min-height: 0;
        height: 100%;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-side-dock {
        position: relative !important;
        top: auto !important;
        left: auto !important;
        right: auto !important;
        bottom: auto !important;
        width: 100% !important;
        height: 100% !important;
        min-width: 0 !important;
        min-height: 0 !important;
        max-width: none !important;
        max-height: none !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        z-index: 1 !important;
        flex: 1 1 0 !important;
      }
      /* Native Zotero Right Sidebar docking (legacy fallback) */
      #${MULTI_STUDIO_ROOT_ID}.is-sidebar {
        position: relative !important;
        top: auto !important;
        left: auto !important;
        right: auto !important;
        bottom: auto !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        height: clamp(520px, calc(100vh - 144px), 980px) !important;
        min-height: 440px !important;
        max-height: calc(100vh - 116px) !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        z-index: 1 !important;
      }
      .ms-sb-placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 10px;
        padding: 36px 16px;
        min-height: 220px;
        color: var(--fill-secondary, #64748b);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        font-size: 12.5px;
      }
      .ms-sb-placeholder strong {
        color: var(--fill-primary, #0f172a);
        font-size: 13.5px;
      }
      .ms-sb-ph-acts {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 4px;
      }
      button.ms-sb-ph-btn {
        appearance: none !important;
        -moz-appearance: none !important;
        height: 30px !important;
        max-height: 30px !important;
        padding: 0 12px !important;
        border-radius: 8px !important;
        border: 1px solid rgba(15, 23, 42, 0.12) !important;
        background: var(--material-background, #ffffff) !important;
        color: var(--fill-primary, #1e293b) !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        cursor: pointer;
      }
      button.ms-sb-ph-btn.is-primary {
        border-color: transparent !important;
        background: var(--accent-blue, #2563eb) !important;
        color: #ffffff !important;
        font-weight: 600 !important;
      }
      button.ms-sb-ph-btn:hover { filter: brightness(0.95); }
      tab-content.ms-zotero-tab-host {
        display: flex !important;
        flex-direction: column !important;
        width: 100% !important;
        height: 100% !important;
        min-height: 0 !important;
        overflow: hidden !important;
      }
      #tab-bar-container .tab[data-type="mingseek"] .tab-icon,
      .tabs .tab[data-type="mingseek"] .tab-icon {
        background-image: url("chrome://mingseek/content/icons/icon-16.svg") !important;
        background-size: 16px 16px !important;
        background-repeat: no-repeat !important;
        background-position: center !important;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-header {
        cursor: grab;
        user-select: none;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-float.is-dragging .ms-mp-header {
        cursor: grabbing;
      }
      /* Full 8-direction desktop window resize handles (all 4 edges + all 4 corners) */
      /* z-index 50/55 sits strictly above .ms-mp-header (40) & .ms-mp-dock (35), below dropdown menus (65) */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz {
        display: none;
        position: absolute;
        z-index: 50;
        user-select: none;
        -moz-window-dragging: no-drag !important;
        transition: background 0.14s;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-rsz { display: block; }
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-rsz-n:hover,
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-rsz-s:hover,
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-rsz-w:hover,
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-rsz-e:hover {
        background: rgba(37, 99, 235, 0.18);
      }
      #${MULTI_STUDIO_ROOT_ID}.is-docked .ms-mp-rsz-w {
        display: block;
        top: 0;
        bottom: 0;
        left: 0;
        width: 8px;
        cursor: ew-resize;
        transition: background 0.14s;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-docked .ms-mp-rsz-w:hover,
      #${MULTI_STUDIO_ROOT_ID}.is-docked.is-resizing-dock .ms-mp-rsz-w {
        background: rgba(37, 99, 235, 0.28);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-n { top: 0; left: 16px; right: 16px; height: 8px; cursor: ns-resize; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-s { bottom: 0; left: 16px; right: 16px; height: 8px; cursor: ns-resize; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-w { left: 0; top: 16px; bottom: 16px; width: 8px; cursor: ew-resize; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-e { right: 0; top: 16px; bottom: 16px; width: 8px; cursor: ew-resize; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-nw { top: 0; left: 0; width: 16px; height: 16px; cursor: nwse-resize; z-index: 55; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-ne { top: 0; right: 0; width: 16px; height: 16px; cursor: nesw-resize; z-index: 55; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-sw { bottom: 0; left: 0; width: 16px; height: 16px; cursor: nesw-resize; z-index: 55; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-se {
        bottom: 0; right: 0; width: 22px; height: 22px; cursor: nwse-resize; z-index: 55;
        color: rgba(100, 116, 139, 0.78);
        align-items: center; justify-content: center; border-radius: 4px 0 12px 0;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-float .ms-mp-rsz-se { display: inline-flex; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-rsz-se:hover {
        color: var(--accent-blue, #2563eb);
        background: rgba(37, 99, 235, 0.10);
      }
      #${MULTI_STUDIO_ROOT_ID} * {
        box-sizing: border-box;
      }
      /* Shield all buttons & inputs inside Studio from Zotero XUL global chrome rules */
      #${MULTI_STUDIO_ROOT_ID} button {
        appearance: none !important;
        -moz-appearance: none !important;
        min-width: 0 !important;
        min-height: 0 !important;
        max-height: none !important;
        margin: 0 !important;
        font-family: inherit !important;
        box-shadow: none;
      }

      /* Header (v0.6.5 Plan A: clean single-row chrome even at 360px docked width) */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-header {
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 14px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.07);
        background: var(--material-background, #ffffff);
        flex: 0 0 auto;
        position: relative;
        z-index: 40;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow .ms-mp-header {
        padding: 7px 10px;
        gap: 4px;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow .ms-mp-narrow-hide {
        display: none !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-hdr-left {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow .ms-mp-hdr-left {
        gap: 6px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-title {
        font-size: 14.5px;
        font-weight: 700;
        letter-spacing: -0.01em;
        color: var(--fill-primary, #0f172a);
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-count {
        font-size: 11.5px;
        font-weight: 600;
        padding: 2px 9px;
        border-radius: 999px;
        background: rgba(37, 99, 235, 0.10);
        color: var(--accent-blue, #2563eb);
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-hdr-acts {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 0 0 auto;
        justify-content: flex-end;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow .ms-mp-hdr-acts {
        gap: 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-icon-btn {
        position: relative;
        width: 28px !important;
        height: 28px !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 8px !important;
        background: transparent !important;
        color: var(--fill-secondary, #475569) !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        transition: background 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow button.ms-mp-icon-btn {
        width: 26px !important;
        height: 26px !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-icon-btn:hover:not(:disabled) {
        background: rgba(15, 23, 42, 0.06) !important;
        color: var(--fill-primary, #0f172a) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-icon-btn.is-active {
        background: rgba(37, 99, 235, 0.10) !important;
        color: var(--accent-blue, #1d4ed8) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-icon-btn.is-close:hover:not(:disabled) {
        background: rgba(220, 38, 38, 0.10) !important;
        color: #dc2626 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-icon-btn:disabled {
        opacity: 0.34;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-icon-badge {
        position: absolute;
        top: 1px;
        right: 1px;
        min-width: 13px;
        height: 13px;
        padding: 0 3px;
        border-radius: 999px;
        background: var(--accent-blue, #2563eb);
        color: #ffffff;
        font-size: 9px;
        font-weight: 700;
        line-height: 13px;
        text-align: center;
        pointer-events: none;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-popover {
        position: absolute;
        z-index: 65;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.11);
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16), 0 2px 8px rgba(15, 23, 42, 0.06);
        padding: 5px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-popover.is-down {
        top: calc(100% + 6px);
        right: 0;
        min-width: 196px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-popover.is-up {
        bottom: calc(100% + 8px);
        left: 0;
        min-width: 244px;
        max-width: min(312px, calc(100vw - 44px));
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-hdr {
        font-size: 10.5px;
        font-weight: 600;
        color: var(--fill-secondary, #94a3b8);
        padding: 4px 9px 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-sep {
        height: 1px;
        margin: 3px 6px;
        background: rgba(15, 23, 42, 0.07);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-menu-item {
        width: 100% !important;
        height: auto !important;
        min-height: 34px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-primary, #1e293b) !important;
        border-radius: 8px !important;
        padding: 6px 9px !important;
        font-size: 12.5px !important;
        font-weight: 500 !important;
        text-align: left !important;
        cursor: pointer;
        display: flex !important;
        align-items: center !important;
        gap: 9px;
        transition: background 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-menu-item:hover:not(:disabled) {
        background: rgba(37, 99, 235, 0.07) !important;
        color: var(--accent-blue, #1d4ed8) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-menu-item.is-selected {
        background: rgba(37, 99, 235, 0.09) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        font-weight: 600 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-menu-item:disabled {
        opacity: 0.42;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-ico {
        width: 18px;
        height: 18px;
        flex: 0 0 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--fill-secondary, #64748b);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-menu-item.is-selected .ms-mp-menu-ico,
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-menu-item:hover:not(:disabled) .ms-mp-menu-ico {
        color: var(--accent-blue, #2563eb);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-copy {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 1px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-copy strong {
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.3;
        color: inherit;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-copy span {
        font-size: 11px;
        font-weight: 400;
        line-height: 1.35;
        color: var(--fill-secondary, #64748b);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-menu-tail {
        flex: 0 0 auto;
        font-size: 11px;
        font-weight: 600;
        color: var(--accent-blue, #2563eb);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn {
        height: 30px !important;
        border: 1px solid rgba(15, 23, 42, 0.10) !important;
        background: var(--material-background, #ffffff) !important;
        color: var(--fill-primary, #334155) !important;
        border-radius: 8px !important;
        padding: 0 10px !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        gap: 5px;
        white-space: nowrap;
        transition: background 0.12s, border-color 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn:hover:not(:disabled) {
        background: rgba(37, 99, 235, 0.06) !important;
        border-color: rgba(37, 99, 235, 0.32) !important;
        color: var(--accent-blue, #1d4ed8) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn.is-ghost {
        border-color: transparent !important;
        background: transparent !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn.is-ghost:hover:not(:disabled) {
        background: rgba(15, 23, 42, 0.06) !important;
        color: var(--fill-primary, #0f172a) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn.is-primary {
        border-color: transparent !important;
        background: var(--accent-blue, #2563eb) !important;
        color: #ffffff !important;
        font-weight: 600 !important;
        box-shadow: 0 1px 3px rgba(37, 99, 235, 0.25);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn.is-primary:hover:not(:disabled) {
        filter: brightness(0.94);
        color: #ffffff !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hbtn:disabled {
        opacity: 0.42;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-close {
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #64748b) !important;
        width: 30px !important;
        height: 30px !important;
        padding: 0 !important;
        border-radius: 8px !important;
        font-size: 16px !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-close:hover {
        background: rgba(220, 38, 38, 0.10) !important;
        color: #dc2626 !important;
      }

      /* History dropdown strip */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-hist-panel {
        padding: 10px 18px;
        background: var(--material-sidepane, #f1f5f9);
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 210px;
        overflow-y: auto;
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-hist-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 10px;
        border-radius: 8px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.07);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hist-load {
        border: none !important;
        background: transparent !important;
        color: var(--fill-primary, #1f2328) !important;
        text-align: left;
        flex: 1 1 auto;
        min-width: 0;
        height: auto !important;
        padding: 2px 0 !important;
        cursor: pointer;
        font-size: 12.5px !important;
        display: flex !important;
        align-items: center;
        justify-content: space-between;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-hist-load:hover {
        color: var(--accent-blue, #2563eb) !important;
      }

      /* Collapsible context summary strip (v0.6.5) */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-papers-bar {
        padding: 6px 14px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        background: var(--material-background, #ffffff);
        display: flex;
        flex-direction: column;
        gap: 7px;
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow .ms-mp-papers-bar {
        padding: 6px 10px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ctx-summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 26px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ctx-left {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1 1 auto;
        color: var(--fill-secondary, #64748b);
        font-size: 12px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ctx-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 500;
        color: var(--fill-primary, #1e293b);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-ctx-link {
        border: none !important;
        background: transparent !important;
        padding: 0 !important;
        height: auto !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        color: var(--fill-primary, #1e293b) !important;
        cursor: pointer;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
        text-align: left;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-ctx-link:hover {
        color: var(--accent-blue, #2563eb) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ctx-sub {
        font-size: 11px;
        color: var(--fill-secondary, #64748b);
        white-space: nowrap;
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ctx-right {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mini-btn {
        height: 24px !important;
        border: 1px solid rgba(15, 23, 42, 0.09) !important;
        background: transparent !important;
        color: var(--fill-secondary, #475569) !important;
        border-radius: 7px !important;
        padding: 0 8px !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        gap: 3px;
        white-space: nowrap;
        transition: background 0.12s, border-color 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mini-btn:hover:not(:disabled) {
        background: rgba(15, 23, 42, 0.05) !important;
        color: var(--fill-primary, #0f172a) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mini-btn.is-accent {
        border-color: rgba(37, 99, 235, 0.30) !important;
        background: rgba(37, 99, 235, 0.06) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        font-weight: 600 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mini-btn.is-accent:hover:not(:disabled) {
        background: rgba(37, 99, 235, 0.13) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mini-btn.is-active {
        border-color: var(--accent-blue, #2563eb) !important;
        background: var(--accent-blue, #2563eb) !important;
        color: #ffffff !important;
        font-weight: 600 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mini-btn:disabled {
        opacity: 0.42;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-scope-pill {
        height: 20px !important;
        border: 1px solid rgba(37, 99, 235, 0.22) !important;
        background: rgba(37, 99, 235, 0.08) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        border-radius: 5px !important;
        padding: 0 6px !important;
        font-size: 10.5px !important;
        font-weight: 600 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        gap: 2px;
        flex: 0 0 auto;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-scope-pill:hover {
        background: rgba(37, 99, 235, 0.15) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-popover.is-down-left {
        top: calc(100% + 5px);
        left: 0;
        min-width: 186px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-drawer-view {
        flex: 1 1 0;
        display: flex;
        flex-direction: column;
        min-height: 0;
        background: var(--material-sidepane, #f8fafc);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 14px;
        background: var(--material-background, #ffffff);
        border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-drawer-title {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--fill-primary, #0f172a);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-drawer-body {
        flex: 1 1 0;
        overflow-y: auto;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-drawer-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 14px;
        background: var(--material-background, #ffffff);
        border-top: 1px solid rgba(15, 23, 42, 0.08);
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-form-box {
        padding: 12px;
        border-radius: 10px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(37, 99, 235, 0.30);
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-form-label {
        font-size: 11.5px;
        font-weight: 600;
        color: var(--fill-secondary, #475569);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-field {
        width: 100%;
        border: 1px solid rgba(15, 23, 42, 0.15) !important;
        border-radius: 8px !important;
        padding: 7px 10px !important;
        font-size: 12.5px !important;
        font-family: inherit !important;
        color: var(--fill-primary, #0f172a) !important;
        background: var(--material-sidepane, #f8fafc) !important;
        outline: none !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-field:focus {
        border-color: var(--accent-blue, #2563eb) !important;
        background: var(--material-background, #ffffff) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-card-row {
        padding: 10px 12px;
        border-radius: 10px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.08);
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-card-row.is-clickable { cursor: pointer; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-card-row.is-selected {
        border-color: rgba(37, 99, 235, 0.55);
        background: rgba(37, 99, 235, 0.04);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-card-preview {
        font-size: 11.5px;
        color: var(--fill-secondary, #64748b);
        line-height: 1.45;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-check-row {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12px;
        color: var(--fill-primary, #334155);
        cursor: pointer;
        padding: 4px 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        align-items: center;
        max-height: 86px;
        overflow-y: auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 7px 0 4px;
        border-radius: 8px;
        background: var(--material-sidepane, #f1f5f9);
        border: 1px solid rgba(15, 23, 42, 0.08);
        font-size: 12px;
        max-width: 245px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-idx {
        font-size: 10.5px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(37, 99, 235, 0.13);
        color: var(--accent-blue, #1d4ed8);
        flex: 0 0 auto;
        line-height: 1.1;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-chip-lbl {
        border: none !important;
        background: transparent !important;
        color: var(--fill-primary, #1e293b) !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        height: auto !important;
        padding: 0 !important;
        cursor: pointer;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-chip-lbl:hover {
        color: var(--accent-blue, #2563eb) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-src-tag {
        font-size: 10px;
        color: var(--fill-secondary, #64748b);
        background: rgba(15, 23, 42, 0.06);
        padding: 1px 5px;
        border-radius: 4px;
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-chip-x {
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #94a3b8) !important;
        cursor: pointer;
        font-size: 14px !important;
        line-height: 1 !important;
        height: 18px !important;
        width: 18px !important;
        padding: 0 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        border-radius: 4px !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-chip-x:hover {
        background: rgba(220, 38, 38, 0.10) !important;
        color: #dc2626 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-add-btn {
        height: 28px !important;
        border: 1px dashed rgba(37, 99, 235, 0.50) !important;
        background: rgba(37, 99, 235, 0.06) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        border-radius: 8px !important;
        padding: 0 11px !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        gap: 4px;
        transition: background 0.12s, border-color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-add-btn:hover:not(:disabled) {
        background: rgba(37, 99, 235, 0.13) !important;
        border-color: rgba(37, 99, 235, 0.75) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-add-btn.is-active {
        background: var(--accent-blue, #2563eb) !important;
        border-style: solid !important;
        border-color: var(--accent-blue, #2563eb) !important;
        color: #ffffff !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ctx-meta {
        font-size: 11.5px;
        color: var(--fill-secondary, #64748b);
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      /* Built-in In-Modal Library Paper Picker */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker {
        flex: 1 1 0;
        display: flex;
        flex-direction: column;
        min-height: 0;
        background: var(--material-sidepane, #f8fafc);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 18px;
        background: var(--material-background, #ffffff);
        border-bottom: 1px solid rgba(15, 23, 42, 0.07);
        flex-wrap: wrap;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-search-wrap {
        flex: 1 1 240px;
        display: flex;
        align-items: center;
        gap: 7px;
        height: 34px;
        padding: 0 11px;
        border-radius: 9px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        background: var(--material-sidepane, #f8fafc);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-search-wrap:focus-within {
        border-color: var(--accent-blue, #2563eb);
        background: var(--material-background, #ffffff);
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
      }
      #${MULTI_STUDIO_ROOT_ID} input.ms-mp-picker-input {
        appearance: none !important;
        -moz-appearance: none !important;
        border: none !important;
        outline: none !important;
        background: transparent !important;
        box-shadow: none !important;
        color: var(--fill-primary, #0f172a) !important;
        font-size: 13px !important;
        flex: 1 1 auto;
        min-width: 0;
        height: 28px !important;
        padding: 0 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-scope-seg {
        display: inline-flex;
        padding: 3px;
        border-radius: 9px;
        background: rgba(15, 23, 42, 0.06);
        gap: 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-scope-btn {
        height: 28px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #475569) !important;
        border-radius: 7px !important;
        padding: 0 11px !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        cursor: pointer;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-scope-btn.is-active {
        background: var(--material-background, #ffffff) !important;
        color: var(--fill-primary, #0f172a) !important;
        font-weight: 600 !important;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.10);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-list {
        flex: 1 1 0;
        overflow-y: auto;
        padding: 12px 18px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-row {
        display: flex;
        align-items: flex-start;
        gap: 11px;
        padding: 10px 13px;
        border-radius: 10px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.08);
        cursor: pointer;
        transition: border-color 0.12s, background 0.12s, box-shadow 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-row:hover {
        border-color: rgba(37, 99, 235, 0.35);
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-row.is-selected {
        border-color: rgba(37, 99, 235, 0.55);
        background: rgba(37, 99, 235, 0.04);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-chkbox {
        width: 18px;
        height: 18px;
        margin-top: 2px;
        border-radius: 5px;
        border: 1.5px solid rgba(15, 23, 42, 0.25);
        background: var(--material-background, #ffffff);
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        flex: 0 0 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-row.is-selected .ms-mp-chkbox {
        border-color: var(--accent-blue, #2563eb);
        background: var(--accent-blue, #2563eb);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-info {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--fill-primary, #0f172a);
        line-height: 1.4;
        word-break: break-word;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-meta {
        font-size: 11.5px;
        color: var(--fill-secondary, #64748b);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-tags {
        display: flex;
        align-items: center;
        gap: 5px;
        flex: 0 0 auto;
        margin-top: 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-badge-ol {
        font-size: 10.5px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(37, 99, 235, 0.11);
        color: #1d4ed8;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-badge-pdf {
        font-size: 10.5px;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(16, 185, 129, 0.12);
        color: #047857;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-picker-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 11px 18px;
        background: var(--material-background, #ffffff);
        border-top: 1px solid rgba(15, 23, 42, 0.08);
      }

      /* Messages canvas */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-messages {
        flex: 1 1 0;
        overflow-y: auto;
        padding: 20px 24px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        background: var(--material-sidepane, #f8fafc);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-welcome {
        margin: auto;
        max-width: 720px;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 10px;
        padding: 18px 8px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-welcome h3 {
        margin: 2px 0 0;
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.015em;
        color: var(--fill-primary, #0f172a);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-welcome p {
        margin: 0;
        max-width: 540px;
        font-size: 13px;
        color: var(--fill-secondary, #64748b);
        line-height: 1.6;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        width: 100%;
        margin-top: 14px;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-docked .ms-mp-preset-grid {
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      }
      /* Use div[role=button] so Zotero XUL global button height rules can NEVER squish multi-line cards */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-card {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        text-align: left;
        padding: 14px 16px;
        min-height: 82px;
        border-radius: 12px;
        border: 1px solid rgba(15, 23, 42, 0.08);
        background: var(--material-background, #ffffff);
        color: var(--fill-primary, #1e293b);
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
        cursor: pointer;
        user-select: none;
        transition: border-color 0.15s, box-shadow 0.15s, transform 0.14s, background 0.15s;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-card:hover:not(.is-disabled) {
        border-color: rgba(37, 99, 235, 0.42);
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.10);
        transform: translateY(-1px);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-card.is-selected {
        border-color: rgba(37, 99, 235, 0.62);
        background: rgba(37, 99, 235, 0.04);
        box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-card.is-disabled {
        opacity: 0.5;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-ico {
        width: 34px;
        height: 34px;
        border-radius: 9px;
        flex: 0 0 34px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-ico.is-blue { background: rgba(37, 99, 235, 0.11); color: #2563eb; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-ico.is-indigo { background: rgba(99, 102, 241, 0.12); color: #4f46e5; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-ico.is-teal { background: rgba(13, 148, 136, 0.11); color: #0f766e; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-ico.is-amber { background: rgba(217, 119, 6, 0.12); color: #b45309; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-copy {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
        flex: 1 1 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-copy strong {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--fill-primary, #0f172a);
        line-height: 1.35;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-preset-copy span {
        font-size: 12px;
        line-height: 1.48;
        color: var(--fill-secondary, #64748b);
        white-space: normal;
      }

      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-msg {
        align-self: flex-end;
        max-width: 78%;
        padding: 10px 14px;
        border-radius: 14px 14px 4px 14px;
        background: rgba(37, 99, 235, 0.11);
        color: var(--fill-primary, #0f172a);
        line-height: 1.55;
        font-size: 13.5px;
        white-space: pre-wrap;
        word-break: break-word;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-msg {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 14px 16px;
        border-radius: 12px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.07);
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-head {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--fill-primary, #0f172a);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-sub {
        font-weight: 400;
        color: var(--fill-secondary, #64748b);
        font-size: 11.5px;
      }
      /* Override Zotero 7 XUL chrome global -moz-user-select: none so AI answers & chats are freely selectable! */
      item-pane-custom-section[data-pane*="mingseek"],
      #${MULTI_STUDIO_ROOT_ID},
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-messages,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-msg,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-msg,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-msg *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think-body,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-err {
        -moz-user-select: text !important;
        -webkit-user-select: text !important;
        user-select: text !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-header,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-header *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-papers-bar,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-papers-bar *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-head,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-head *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think-head,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think-head *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-acts,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-acts *,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body button.ms-cp-cite,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body button.ms-mp-cite,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-dock button,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-meta {
        -moz-user-select: none !important;
        -webkit-user-select: none !important;
        user-select: none !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body ::selection,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-msg ::selection,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think-body::selection {
        background: rgba(37, 99, 235, 0.24);
        color: inherit;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body {
        font-size: 13.5px;
        line-height: 1.66;
        color: var(--fill-primary, #1e293b);
        word-break: break-word;
        cursor: text;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-msg {
        cursor: text;
      }
      #mingseek-sel-ctxmenu {
        position: fixed;
        z-index: 2147483646;
        min-width: 148px;
        padding: 4px;
        border-radius: 10px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.13);
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18), 0 2px 6px rgba(15, 23, 42, 0.08);
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      #mingseek-sel-ctxmenu button.ms-ctx-btn {
        appearance: none !important;
        -moz-appearance: none !important;
        width: 100% !important;
        height: 30px !important;
        max-height: 30px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-primary, #1e293b) !important;
        border-radius: 7px !important;
        padding: 0 10px !important;
        font-size: 12.5px !important;
        font-weight: 500 !important;
        text-align: left !important;
        cursor: pointer;
        display: flex !important;
        align-items: center !important;
        gap: 7px;
      }
      #mingseek-sel-ctxmenu button.ms-ctx-btn:hover {
        background: rgba(37, 99, 235, 0.09) !important;
        color: var(--accent-blue, #1d4ed8) !important;
      }
      #mingseek-mode-tip {
        position: fixed;
        z-index: 2147483647;
        pointer-events: none;
        max-width: 268px;
        padding: 9px 11px;
        border-radius: 10px;
        background: var(--material-background, #ffffff);
        border: 1px solid rgba(15, 23, 42, 0.12);
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.06);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        color: var(--fill-primary, #0f172a);
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      #mingseek-mode-tip .ms-mt-title {
        font-size: 12.5px;
        font-weight: 700;
        color: var(--fill-primary, #0f172a);
        line-height: 1.3;
      }
      #mingseek-mode-tip .ms-mt-desc {
        font-size: 11.5px;
        font-weight: 400;
        color: var(--fill-secondary, #475569);
        line-height: 1.5;
      }
      #mingseek-mode-tip .ms-mt-run {
        margin-top: 2px;
        font-size: 11px;
        font-weight: 600;
        color: var(--accent-blue, #2563eb);
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body h4 {
        margin: 12px 0 6px;
        font-size: 14.5px;
        font-weight: 700;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body p { margin: 0 0 8px; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body ul,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body ol {
        margin: 4px 0 8px;
        padding-left: 20px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body li { margin-bottom: 4px; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body blockquote {
        margin: 8px 0;
        padding: 7px 12px;
        border-left: 3px solid var(--accent-blue, #2563eb);
        background: rgba(37, 99, 235, 0.05);
        border-radius: 0 7px 7px 0;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body .ms-cp-table-wrap {
        width: 100%;
        overflow-x: auto;
        margin: 8px 0 12px;
        border: 1px solid rgba(15, 23, 42, 0.11);
        border-radius: 9px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body table.ms-cp-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
        line-height: 1.52;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body table.ms-cp-table th {
        background: var(--material-sidepane, #f1f5f9);
        font-weight: 600;
        padding: 8px 11px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.10);
        border-right: 1px solid rgba(15, 23, 42, 0.05);
        white-space: nowrap;
        text-align: left;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body table.ms-cp-table td {
        padding: 8px 11px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        border-right: 1px solid rgba(15, 23, 42, 0.04);
        vertical-align: top;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body table.ms-cp-table tr:nth-child(even) td {
        background: rgba(15, 23, 42, 0.02);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body .ms-cp-cite {
        display: inline-block !important;
        white-space: nowrap !important;
        height: auto !important;
        border: none !important;
        background: rgba(37, 99, 235, 0.11) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        border-radius: 5px !important;
        padding: 1px 6px !important;
        font-size: 11.5px !important;
        font-weight: 600 !important;
        cursor: pointer;
        margin: 0 2px !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body .ms-cp-cite:hover {
        background: rgba(37, 99, 235, 0.22) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-ai-body .ms-cp-math-inline math { font-size: 1.04em; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think {
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: var(--material-sidepane, #f8fafc);
        border-radius: 8px;
        overflow: hidden;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-think-head {
        width: 100% !important;
        height: auto !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #475569) !important;
        padding: 7px 11px !important;
        font-size: 12px !important;
        display: flex !important;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        text-align: left;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think-body {
        display: none;
        padding: 0 12px 10px;
        font-size: 12px;
        line-height: 1.55;
        color: var(--fill-secondary, #64748b);
        white-space: pre-wrap;
        max-height: 220px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-gutter: stable;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-think.is-open .ms-mp-think-body { display: block; }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-acts {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 2px;
        padding-top: 6px;
        border-top: 1px solid rgba(15, 23, 42, 0.05);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-msg-btn {
        height: 26px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #64748b) !important;
        border-radius: 7px !important;
        padding: 0 8px !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        gap: 4px;
        white-space: nowrap;
        transition: background 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-msg-btn:hover:not(:disabled) {
        background: rgba(15, 23, 42, 0.06) !important;
        color: var(--fill-primary, #0f172a) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-msg-btn.is-done {
        color: #047857 !important;
        background: rgba(16, 185, 129, 0.09) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-msg-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-err {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 12px;
        border-radius: 10px;
        border: 1px solid rgba(220, 38, 38, 0.20);
        background: rgba(220, 38, 38, 0.07);
        color: #b91c1c;
        font-size: 12.5px;
        line-height: 1.5;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-err-main {
        display: flex;
        align-items: flex-start;
        gap: 7px;
        min-width: 0;
        flex: 1 1 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-err-ico {
        flex: 0 0 auto;
        margin-top: 2px;
        color: #dc2626;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-err-text {
        min-width: 0;
        word-break: break-word;
        -moz-user-select: text !important;
        user-select: text !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-err-retry {
        appearance: none !important;
        -moz-appearance: none !important;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 10px !important;
        border-radius: 7px !important;
        border: 1px solid rgba(220, 38, 38, 0.32) !important;
        background: #ffffff !important;
        color: #b91c1c !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        line-height: 1.3 !important;
        cursor: pointer;
        white-space: nowrap;
        transition: background 120ms ease, border-color 120ms ease;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-err-retry:hover:not(:disabled) {
        background: rgba(220, 38, 38, 0.12) !important;
        border-color: rgba(220, 38, 38, 0.5) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-err-retry:disabled {
        opacity: 0.45;
        cursor: default;
      }

      /* Unified ChatGPT/Gemini rounded composer (v0.6.5) */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-dock {
        padding: 8px 14px 12px;
        background: var(--material-sidepane, #f8fafc);
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 0 0 auto;
        position: relative;
        z-index: 35;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow .ms-mp-dock {
        padding: 6px 10px 10px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-attached-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-attached-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 24px;
        padding: 0 5px 0 9px;
        border-radius: 999px;
        border: 1px solid rgba(37, 99, 235, 0.28);
        background: rgba(37, 99, 235, 0.08);
        color: #1d4ed8;
        font-size: 11.5px;
        font-weight: 500;
        max-width: 240px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-attached-pill.is-jumpable {
        cursor: pointer;
        transition: background 0.14s, border-color 0.14s, box-shadow 0.14s;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-attached-pill.is-jumpable:hover {
        background: rgba(37, 99, 235, 0.16);
        border-color: rgba(37, 99, 235, 0.52);
        box-shadow: 0 1px 4px rgba(37, 99, 235, 0.15);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-attached-pill.is-green {
        border-color: rgba(16, 185, 129, 0.34);
        background: rgba(16, 185, 129, 0.10);
        color: #047857;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-attached-pill span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-input-box {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 5px;
        padding: 10px 10px 8px 12px;
        border-radius: 16px;
        border: 1px solid rgba(15, 23, 42, 0.13);
        background: var(--material-background, #ffffff);
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
        transition: border-color 0.14s, box-shadow 0.14s;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-input-box:focus-within {
        border-color: rgba(37, 99, 235, 0.55);
        box-shadow: 0 2px 12px rgba(37, 99, 235, 0.10), 0 0 0 3px rgba(37, 99, 235, 0.10);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-skill-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        padding: 0 2px 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-skill-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 26px;
        padding: 0 5px 0 8px;
        border-radius: 8px;
        border: 1px solid rgba(37, 99, 235, 0.28);
        background: linear-gradient(135deg, rgba(37, 99, 235, 0.10), rgba(99, 102, 241, 0.11));
        color: var(--accent-blue, #1d4ed8);
        font-size: 12px;
        font-weight: 600;
        line-height: 1;
        max-width: 100%;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-skill-ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
        color: #2563eb;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-skill-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-skill-x {
        border: none !important;
        background: transparent !important;
        color: rgba(29, 78, 216, 0.68) !important;
        cursor: pointer;
        font-size: 14px !important;
        line-height: 1 !important;
        width: 18px !important;
        height: 18px !important;
        padding: 0 !important;
        border-radius: 5px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-skill-x:hover {
        background: rgba(37, 99, 235, 0.14) !important;
        color: #1e3a8a !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-skill-hint {
        font-size: 11px;
        color: var(--fill-secondary, #94a3b8);
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-skill-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 6px;
        background: rgba(37, 99, 235, 0.14);
        border: 1px solid rgba(37, 99, 235, 0.22);
        color: #1d4ed8;
        font-size: 11.5px;
        font-weight: 600;
      }
      #${MULTI_STUDIO_ROOT_ID} textarea.ms-mp-textarea {
        appearance: none !important;
        -moz-appearance: none !important;
        width: 100%;
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
        background: transparent !important;
        color: var(--fill-primary, #0f172a) !important;
        font-family: inherit !important;
        font-size: 13.5px !important;
        line-height: 1.55 !important;
        resize: none !important;
        padding: 2px 2px !important;
        min-height: 52px !important;
        max-height: 240px !important;
        overflow-y: hidden;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-composer-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-top: 2px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-composer-left {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cbtn {
        position: relative;
        height: 28px !important;
        min-width: 28px !important;
        padding: 0 7px !important;
        border-radius: 8px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #475569) !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 4px;
        transition: background 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cbtn:hover:not(:disabled) {
        background: rgba(15, 23, 42, 0.06) !important;
        color: var(--fill-primary, #0f172a) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cbtn.is-open,
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cbtn.has-active {
        background: rgba(37, 99, 235, 0.10) !important;
        color: var(--accent-blue, #1d4ed8) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cbtn:disabled {
        opacity: 0.38;
        cursor: default;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-cbtn-dot {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent-blue, #2563eb);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-send {
        width: 30px !important;
        height: 30px !important;
        padding: 0 !important;
        border-radius: 999px !important;
        border: none !important;
        background: var(--accent-blue, #2563eb) !important;
        color: #ffffff !important;
        cursor: pointer;
        flex: 0 0 30px;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-send.is-stop {
        background: #dc2626 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-send:disabled {
        opacity: 0.38;
        cursor: default;
        box-shadow: none;
      }
      /* v0.6.0 Mode Switchers, Window Mode Toggle, Context Capsules & Radar Promote */
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-mode-seg,
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-win-seg {
        display: inline-flex;
        align-items: center;
        padding: 2px;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.06);
        gap: 2px;
        flex: 0 0 auto;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mode-btn,
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-win-btn {
        height: 26px !important;
        border: none !important;
        background: transparent !important;
        color: var(--fill-secondary, #475569) !important;
        border-radius: 6px !important;
        padding: 0 9px !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex !important;
        align-items: center !important;
        gap: 2px;
        transition: background 0.12s, color 0.12s, box-shadow 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID}.is-narrow button.ms-mp-mode-btn {
        padding: 0 6.5px !important;
        font-size: 11.5px !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-mode-cnt {
        font-size: 10.5px;
        opacity: 0.78;
      }
      @keyframes msMpRunPulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.35; transform: scale(0.76); }
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-run-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent-blue, #2563eb);
        flex: 0 0 6px;
        margin-left: 2px;
        animation: msMpRunPulse 1.2s ease-in-out infinite;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mode-btn:hover,
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-win-btn:hover {
        color: var(--fill-primary, #0f172a) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-mode-btn.is-active,
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-win-btn.is-active {
        background: var(--material-background, #ffffff) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        font-weight: 600 !important;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.10);
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-cap-bar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cap-chip {
        height: 26px !important;
        border: 1px solid rgba(15, 23, 42, 0.11) !important;
        background: var(--material-background, #ffffff) !important;
        color: var(--fill-secondary, #475569) !important;
        border-radius: 999px !important;
        padding: 0 10px !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
        transition: border-color 0.12s, background 0.12s, color 0.12s;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cap-chip:hover:not(:disabled) {
        border-color: rgba(37, 99, 235, 0.42) !important;
        color: var(--accent-blue, #1d4ed8) !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-cap-chip.is-on {
        border-color: rgba(37, 99, 235, 0.48) !important;
        background: rgba(37, 99, 235, 0.10) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        font-weight: 600 !important;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-clip-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 26px;
        padding: 0 8px 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(16, 185, 129, 0.35);
        background: rgba(16, 185, 129, 0.10);
        color: #047857;
        font-size: 11.5px;
        font-weight: 600;
        max-width: 240px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-clip-pill span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-img-tray {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-img-tile {
        position: relative;
        width: 48px;
        height: 48px;
        border-radius: 8px;
        cursor: zoom-in;
      }
      #${MULTI_STUDIO_ROOT_ID} img.ms-mp-img-thumb {
        width: 48px;
        height: 48px;
        object-fit: cover;
        border-radius: 8px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        display: block;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-img-rm {
        position: absolute;
        top: -6px;
        right: -6px;
        width: 18px !important;
        height: 18px !important;
        padding: 0 !important;
        border-radius: 50% !important;
        border: 1.5px solid #ffffff !important;
        background: rgba(15, 23, 42, 0.85) !important;
        color: #ffffff !important;
        font-size: 12px !important;
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-bottom: 5px;
      }
      #${MULTI_STUDIO_ROOT_ID} .ms-mp-user-badge {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 1px 7px;
        border-radius: 5px;
        background: rgba(37, 99, 235, 0.13);
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 600;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-promote-btn {
        height: 29px !important;
        border: 1px solid rgba(37, 99, 235, 0.35) !important;
        background: rgba(37, 99, 235, 0.10) !important;
        color: #1d4ed8 !important;
        border-radius: 8px !important;
        padding: 0 11px !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        cursor: pointer;
        display: inline-flex !important;
        align-items: center;
        gap: 5px;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-promote-btn:hover {
        background: var(--accent-blue, #2563eb) !important;
        color: #ffffff !important;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-sync-btn {
        height: 26px !important;
        border: 1px dashed rgba(37, 99, 235, 0.48) !important;
        background: rgba(37, 99, 235, 0.06) !important;
        color: var(--accent-blue, #1d4ed8) !important;
        border-radius: 999px !important;
        padding: 0 10px !important;
        font-size: 11.5px !important;
        font-weight: 600 !important;
        cursor: pointer;
        white-space: nowrap;
      }
      #${MULTI_STUDIO_ROOT_ID} button.ms-mp-sync-btn:hover {
        background: rgba(37, 99, 235, 0.14) !important;
      }
    `;
  }

  function ensureLeftOutlineStyles(doc) {
    if (!doc) return;
    let style = doc.getElementById(LEFT_OUTLINE_STYLE_ID);
    if (style && style.dataset && style.dataset.cssVersion === LEFT_OUTLINE_CSS_VERSION) {
      return;
    }
    if (!style) {
      style = createHtmlEl(doc, "style");
      style.id = LEFT_OUTLINE_STYLE_ID;
      const parent = doc.head || doc.documentElement;
      if (parent) parent.appendChild(style);
    }
    style.dataset.cssVersion = LEFT_OUTLINE_CSS_VERSION;
    style.textContent = `
      .viewWrapper[data-ms-outline-mode="ai"] > #outlineView,
      .viewWrapper[data-ms-outline-mode="annotate"] > #outlineView {
        display: none !important;
      }
      .viewWrapper:not([data-ms-outline-mode="ai"]):not([data-ms-outline-mode="annotate"]) > #mingseek-lo-pane {
        display: none !important;
      }

      #mingseek-lo-switcher {
        position: sticky;
        top: 0;
        z-index: 6;
        padding: 6px 8px;
        background: var(--material-sidepane, #f6f6f7);
        box-sizing: border-box;
      }
      #mingseek-lo-switcher .ms-lo-seg {
        display: flex;
        align-items: center;
        padding: 2px;
        border-radius: 7px;
        background: var(--fill-quinary, rgba(128, 128, 128, 0.13));
        gap: 2px;
      }
      #mingseek-lo-switcher button.ms-lo-seg-btn {
        appearance: none;
        -moz-appearance: none;
        flex: 1 1 0;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #525866);
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
        padding: 6px 8px;
        border-radius: 5.5px;
        cursor: pointer;
        transition: background 0.12s, color 0.12s, box-shadow 0.12s;
        white-space: nowrap;
      }
      #mingseek-lo-switcher button.ms-lo-seg-btn:hover {
        color: var(--fill-primary, #1f2328);
      }
      #mingseek-lo-switcher button.ms-lo-seg-btn.is-active {
        background: var(--material-background, #ffffff);
        color: var(--fill-primary, #111827);
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.10), 0 0 0 0.5px rgba(0, 0, 0, 0.05);
      }

      #mingseek-lo-pane {
        display: flex;
        flex-direction: column;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        color: var(--fill-primary, #1f2328);
        font-size: var(--ms-lo-fs, 13px);
        box-sizing: border-box;
      }
      #mingseek-lo-pane * {
        box-sizing: border-box;
      }

      #mingseek-lo-pane .ms-lo-bar-wrap {
        position: sticky;
        top: 38px;
        z-index: 5;
        padding: 0 8px 6px;
        background: var(--material-sidepane, #f6f6f7);
      }
      #mingseek-lo-pane .ms-lo-bar {
        display: flex;
        align-items: center;
        justify-content: space-around;
        height: 28px;
        padding: 0 4px;
        border-radius: 6px;
        background: var(--fill-quinary, rgba(128, 128, 128, 0.09));
      }
      #mingseek-lo-pane button.ms-lo-tool-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        height: 24px;
        min-width: 28px;
        padding: 0 6px;
        border-radius: 5px;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        transition: background 0.12s, color 0.12s;
      }
      #mingseek-lo-pane button.ms-lo-tool-btn:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.14);
        color: var(--fill-primary, #111827);
      }
      #mingseek-lo-pane button.ms-lo-tool-btn.is-active {
        background: rgba(37, 99, 235, 0.14);
        color: var(--accent-blue, #2563eb);
      }
      #mingseek-lo-pane button.ms-lo-tool-btn:disabled {
        opacity: 0.42;
        cursor: default;
      }

      /* Inline GPT Pro-style settings panel */
      #mingseek-lo-pane .ms-lo-settings {
        margin: 0 8px 8px;
        padding: 10px 10px 9px;
        border-radius: 8px;
        background: var(--material-background, #ffffff);
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.10));
        box-shadow: 0 3px 12px rgba(0, 0, 0, 0.08);
        display: flex;
        flex-direction: column;
        gap: 9px;
        font-size: 12px;
      }
      #mingseek-lo-pane .ms-lo-set-hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--fill-primary, #111827);
      }
      #mingseek-lo-pane .ms-lo-set-lbl {
        font-size: 11.5px;
        font-weight: 600;
        color: var(--fill-primary, #374151);
        margin-bottom: 3px;
      }
      #mingseek-lo-pane .ms-lo-set-sub {
        font-size: 10.5px;
        color: var(--fill-secondary, #6b7280);
        line-height: 1.4;
      }
      #mingseek-lo-pane .ms-lo-preset-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        align-items: center;
        margin-bottom: 5px;
      }
      #mingseek-lo-pane button.ms-lo-preset-chip {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.12));
        background: transparent;
        color: var(--fill-primary, #374151);
        border-radius: 5px;
        padding: 3px 8px;
        font-size: 11.5px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      #mingseek-lo-pane button.ms-lo-preset-chip.is-active {
        background: rgba(37, 99, 235, 0.12);
        border-color: rgba(37, 99, 235, 0.45);
        color: var(--accent-blue, #1d4ed8);
        font-weight: 600;
      }
      #mingseek-lo-pane textarea.ms-lo-textarea {
        width: 100%;
        min-height: 64px;
        resize: vertical;
        padding: 6px 8px;
        border-radius: 6px;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.14));
        background: var(--material-sidepane, #f9fafb);
        color: var(--fill-primary, #1f2328);
        font-family: inherit;
        font-size: 11.5px;
        line-height: 1.45;
      }
      #mingseek-lo-pane .ms-lo-row-inline {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #mingseek-lo-pane select.ms-lo-select,
      #mingseek-lo-pane input.ms-lo-num {
        padding: 3px 6px;
        border-radius: 5px;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.16));
        background: var(--material-sidepane, #f9fafb);
        color: var(--fill-primary, #1f2328);
        font-size: 11.5px;
      }
      #mingseek-lo-pane input.ms-lo-num {
        width: 52px;
        text-align: center;
      }
      #mingseek-lo-pane label.ms-lo-chk {
        display: flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        user-select: none;
        color: var(--fill-primary, #1f2328);
        font-size: 11.5px;
      }
      #mingseek-lo-pane .ms-lo-range-seg {
        display: inline-flex;
        padding: 2px;
        border-radius: 5px;
        background: var(--fill-quinary, rgba(128, 128, 128, 0.12));
        gap: 2px;
      }
      #mingseek-lo-pane button.ms-lo-range-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        padding: 3px 8px;
        border-radius: 4px;
        font-size: 11px;
        cursor: pointer;
      }
      #mingseek-lo-pane button.ms-lo-range-btn.is-active {
        background: var(--material-background, #ffffff);
        color: var(--fill-primary, #111827);
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
      }
      #mingseek-lo-pane .ms-lo-set-foot {
        display: flex;
        justify-content: flex-end;
        gap: 6px;
        padding-top: 4px;
        border-top: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.07));
      }
      #mingseek-lo-pane button.ms-lo-btn {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.14));
        background: var(--material-sidepane, #f3f4f6);
        color: var(--fill-primary, #1f2328);
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
      }
      #mingseek-lo-pane button.ms-lo-btn-primary {
        border: none;
        background: var(--accent-blue, #2563eb);
        color: #ffffff;
        font-weight: 600;
      }
      #mingseek-lo-pane button.ms-lo-btn-primary:hover {
        filter: brightness(0.95);
      }

      /* Borderless native-tree outline matching Zotero + GPT Pro */
      #mingseek-lo-pane .ms-lo-tree {
        padding: 2px 8px 18px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      #mingseek-lo-pane .ms-lo-node {
        display: flex;
        flex-direction: column;
      }
      #mingseek-lo-pane .ms-lo-node.is-l2 { padding-left: 14px; }
      #mingseek-lo-pane .ms-lo-node.is-l3 { padding-left: 26px; }
      #mingseek-lo-pane .ms-lo-head {
        display: flex;
        align-items: flex-start;
        gap: 2px;
        padding: 2px 2px;
        border-radius: 5px;
      }
      #mingseek-lo-pane .ms-lo-head:hover {
        background: rgba(128, 128, 128, 0.07);
      }
      #mingseek-lo-pane button.ms-lo-chev {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        width: 16px;
        height: 20px;
        padding: 0;
        margin-top: 1px;
        flex: 0 0 16px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.12s;
      }
      #mingseek-lo-pane .ms-lo-node.is-collapsed > .ms-lo-head > button.ms-lo-chev svg {
        transform: rotate(-90deg);
      }
      #mingseek-lo-pane .ms-lo-node.is-collapsed > .ms-lo-paras {
        display: none;
      }
      #mingseek-lo-pane .ms-lo-title-wrap {
        flex: 1 1 auto;
        min-width: 0;
      }
      #mingseek-lo-pane button.ms-lo-title {
        appearance: none;
        -moz-appearance: none;
        display: inline-block;
        max-width: 100%;
        border: none;
        background: transparent;
        color: var(--fill-primary, #1f2328);
        text-align: left;
        font-family: inherit;
        font-size: var(--ms-lo-fs, 13px);
        font-weight: 600;
        line-height: 1.42;
        padding: 2px 6px;
        border-radius: 5px;
        cursor: pointer;
        word-break: break-word;
      }
      #mingseek-lo-pane .ms-lo-node.is-l2 button.ms-lo-title,
      #mingseek-lo-pane .ms-lo-node.is-l3 button.ms-lo-title {
        font-weight: 500;
      }
      #mingseek-lo-pane button.ms-lo-title.is-active {
        outline: 2.5px solid var(--accent-blue50, rgba(0, 122, 255, 0.45));
        outline-offset: -1px;
        background: rgba(0, 122, 255, 0.06);
      }
      #mingseek-lo-pane .ms-lo-row-acts {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        flex: 0 0 auto;
        margin-top: 2px;
        opacity: 0.48;
        transition: opacity 0.12s;
      }
      #mingseek-lo-pane .ms-lo-head:hover .ms-lo-row-acts,
      #mingseek-lo-pane .ms-lo-head.is-active-row .ms-lo-row-acts {
        opacity: 1;
      }
      #mingseek-lo-pane button.ms-lo-mini {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        font-size: 10.5px;
        padding: 1px 4px;
        border-radius: 4px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1.3;
      }
      #mingseek-lo-pane button.ms-lo-mini:hover {
        background: rgba(37, 99, 235, 0.12);
        color: var(--accent-blue, #2563eb);
      }

      #mingseek-lo-pane .ms-lo-paras {
        padding-left: 20px;
        margin: 2px 0 8px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      #mingseek-lo-pane .ms-lo-sec-title,
      #mingseek-lo-pane .ms-lo-para,
      #mingseek-lo-pane .ms-lo-para * {
        -moz-user-select: text !important;
        -webkit-user-select: text !important;
        user-select: text !important;
      }
      #mingseek-lo-pane .ms-lo-para {
        padding: 3px 5px;
        border-radius: 4px;
        font-size: var(--ms-lo-fs, 13px);
        line-height: 1.56;
        color: var(--fill-primary, #24292f);
        cursor: pointer;
        word-break: break-word;
        transition: background 0.1s;
      }
      #mingseek-lo-pane .ms-lo-para:hover {
        background: rgba(128, 128, 128, 0.08);
      }
      #mingseek-lo-pane .ms-lo-para .ms-cp-cite {
        border: none;
        background: rgba(37, 99, 235, 0.11);
        color: var(--accent-blue, #2563eb);
        border-radius: 4px;
        padding: 0 4px;
        font-size: 0.86em;
        font-weight: 500;
        cursor: pointer;
        margin: 0 1px;
      }
      #mingseek-lo-pane .ms-lo-para .ms-cp-cite:hover {
        background: rgba(37, 99, 235, 0.22);
      }
      #mingseek-lo-pane .ms-lo-para code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.9em;
        padding: 0 3px;
        border-radius: 3px;
        background: rgba(128, 128, 128, 0.12);
      }
      #mingseek-lo-pane .ms-cp-math-inline {
        display: inline;
        vertical-align: baseline;
      }
      #mingseek-lo-pane .ms-cp-math-inline math {
        font-size: 1.03em;
      }
      #mingseek-lo-pane .ms-cp-math-block {
        display: block;
        overflow-x: auto;
        margin: 4px 0;
        padding: 4px 6px;
        text-align: center;
      }

      #mingseek-lo-pane .ms-lo-empty {
        padding: 28px 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 10px;
      }
      #mingseek-lo-pane .ms-lo-empty-title {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--fill-primary, #1f2328);
        margin: 0;
      }
      #mingseek-lo-pane .ms-lo-empty-sub {
        font-size: 12px;
        line-height: 1.55;
        color: var(--fill-secondary, #6b7280);
        margin: 0;
      }
      #mingseek-lo-pane .ms-lo-err {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 4px 8px 6px;
        padding: 7px 9px;
        border-radius: 7px;
        border: 1px solid rgba(220, 38, 38, 0.20);
        background: rgba(220, 38, 38, 0.08);
        color: #b91c1c;
        font-size: 11.5px;
        line-height: 1.45;
      }
      #mingseek-lo-pane .ms-lo-err-text {
        min-width: 0;
        flex: 1 1 auto;
        word-break: break-word;
      }
      #mingseek-lo-pane button.ms-lo-err-retry {
        appearance: none !important;
        -moz-appearance: none !important;
        flex: 0 0 auto;
        padding: 3px 8px !important;
        border-radius: 6px !important;
        border: 1px solid rgba(220, 38, 38, 0.32) !important;
        background: #ffffff !important;
        color: #b91c1c !important;
        font-size: 11px !important;
        font-weight: 600 !important;
        cursor: pointer;
        white-space: nowrap;
      }
      #mingseek-lo-pane button.ms-lo-err-retry:hover:not(:disabled) {
        background: rgba(220, 38, 38, 0.12) !important;
      }
      #mingseek-lo-pane .ms-aa-eval {
        margin: 6px 8px 8px;
        padding: 10px 11px;
        border-radius: 9px;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.08));
        background: var(--material-background, rgba(255, 255, 255, 0.86));
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      #mingseek-lo-pane .ms-aa-eval-hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #mingseek-lo-pane .ms-aa-eval-title {
        font-size: 12px;
        font-weight: 700;
        color: var(--fill-primary, #1f2328);
      }
      #mingseek-lo-pane .ms-aa-score {
        font-size: 11px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 999px;
        background: rgba(37, 99, 235, 0.12);
        color: #1d4ed8;
      }
      #mingseek-lo-pane .ms-aa-oneliner {
        font-size: 12px;
        line-height: 1.5;
        color: var(--fill-primary, #1f2328);
        margin: 0;
      }
      #mingseek-lo-pane .ms-aa-eval-list {
        margin: 0;
        padding-left: 16px;
        font-size: 11.5px;
        line-height: 1.48;
        color: var(--fill-secondary, #4b5563);
      }
      #mingseek-lo-pane .ms-aa-eval-sub {
        font-size: 11px;
        font-weight: 600;
        color: var(--fill-secondary, #6b7280);
        margin-top: 2px;
      }
      #mingseek-lo-pane .ms-aa-cats {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        padding: 2px 8px 6px;
      }
      #mingseek-lo-pane button.ms-aa-cat-pill {
        appearance: none !important;
        -moz-appearance: none !important;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 8px !important;
        border-radius: 999px !important;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.10)) !important;
        background: transparent !important;
        color: var(--fill-secondary, #4b5563) !important;
        font-size: 11px !important;
        cursor: pointer;
      }
      #mingseek-lo-pane button.ms-aa-cat-pill.is-active {
        background: rgba(37, 99, 235, 0.12) !important;
        border-color: rgba(37, 99, 235, 0.35) !important;
        color: #1d4ed8 !important;
        font-weight: 600;
      }
      #mingseek-lo-pane .ms-aa-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex: 0 0 auto;
      }
      #mingseek-lo-pane .ms-aa-list {
        display: flex;
        flex-direction: column;
        gap: 7px;
        padding: 2px 8px 10px;
      }
      #mingseek-lo-pane .ms-aa-card {
        border-radius: 8px;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.08));
        border-left-width: 3.5px;
        background: var(--material-background, rgba(255, 255, 255, 0.9));
        padding: 8px 10px;
        cursor: pointer;
        transition: background 120ms ease, box-shadow 120ms ease;
      }
      #mingseek-lo-pane .ms-aa-card:hover {
        background: rgba(37, 99, 235, 0.04);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
      }
      #mingseek-lo-pane .ms-aa-card.is-active {
        box-shadow: 0 0 0 1.5px rgba(37, 99, 235, 0.45), 0 2px 8px rgba(37, 99, 235, 0.12);
        background: rgba(37, 99, 235, 0.06);
      }
      #mingseek-lo-pane .ms-aa-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 4px;
      }
      #mingseek-lo-pane .ms-aa-card-cat {
        font-size: 11px;
        font-weight: 700;
        color: var(--fill-primary, #1f2328);
      }
      #mingseek-lo-pane .ms-aa-card-pg {
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(128, 128, 128, 0.12);
        color: var(--fill-secondary, #4b5563);
        font-weight: 600;
      }
      #mingseek-lo-pane .ms-aa-card-quote {
        font-size: 11.5px;
        line-height: 1.45;
        color: var(--fill-secondary, #6b7280);
        margin: 0 0 5px;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      #mingseek-lo-pane .ms-aa-card-cmt {
        font-size: 12px;
        line-height: 1.5;
        color: var(--fill-primary, #1f2328);
        margin: 0;
      }
      #mingseek-lo-pane .ms-lo-think {
        margin: 4px 8px 6px;
        border-radius: 7px;
        border: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.10));
        background: var(--material-background, #ffffff);
        overflow: hidden;
      }
      #mingseek-lo-pane button.ms-lo-think-head {
        appearance: none;
        -moz-appearance: none;
        width: 100%;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        padding: 6px 8px;
        font-size: 11.5px;
        display: flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        text-align: left;
      }
      #mingseek-lo-pane .ms-lo-think-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--accent-blue, #2563eb);
        flex: 0 0 6px;
      }
      #mingseek-lo-pane .ms-lo-think-body {
        display: none;
        padding: 0 9px 8px;
        font-size: 11.5px;
        line-height: 1.48;
        color: var(--fill-secondary, #6b7280);
        white-space: pre-wrap;
        max-height: 180px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-gutter: stable;
      }
      #mingseek-lo-pane .ms-lo-think.is-open .ms-lo-think-body {
        display: block;
      }
      #mingseek-lo-pane .ms-lo-foot {
        padding: 6px 10px 10px;
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
        display: flex;
        justify-content: space-between;
        border-top: 1px solid var(--fill-quinary, rgba(0, 0, 0, 0.06));
        margin-top: 6px;
      }
    `;
  }

  function ensureCopilotStyles(doc) {
    if (!doc) return;
    let style = doc.getElementById(COPILOT_STYLE_ID);
    if (style && style.dataset && style.dataset.cssVersion === COPILOT_CSS_VERSION) {
      return;
    }
    if (!style) {
      style = createHtmlEl(doc, "style");
      style.id = COPILOT_STYLE_ID;
      const parent = doc.head || doc.documentElement;
      if (parent) parent.appendChild(style);
    }
    style.dataset.cssVersion = COPILOT_CSS_VERSION;
    style.textContent = `
      /* Top main items toolbar MingSeek AI logo button (v0.6.0) */
      #mingseek-toolbar-ai-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        min-width: 28px !important;
        height: 26px !important;
        padding: 0 5px !important;
        margin: 0 2px !important;
        border-radius: 6px !important;
        border: 1px solid transparent !important;
        background: transparent !important;
        cursor: pointer !important;
        transition: background 0.14s, border-color 0.14s, box-shadow 0.14s;
      }
      #mingseek-toolbar-ai-btn:hover {
        background: rgba(37, 99, 235, 0.10) !important;
      }
      #mingseek-toolbar-ai-btn.is-active {
        background: rgba(37, 99, 235, 0.14) !important;
        border-color: rgba(37, 99, 235, 0.34) !important;
        box-shadow: 0 1px 3px rgba(37, 99, 235, 0.16);
      }
      #mingseek-toolbar-ai-btn .toolbarbutton-icon,
      #mingseek-toolbar-ai-btn .toolbarbutton-text,
      #mingseek-toolbar-ai-btn .toolbarbutton-multiline-text {
        display: none !important;
      }
      #mingseek-toolbar-ai-btn svg.ms-tb-logo-svg {
        display: block !important;
        width: 18px !important;
        height: 18px !important;
        flex: 0 0 18px !important;
      }
      /* Native Zotero 7 Tab Strip MingSeek Logo (exact TabBar.jsx data-id & CSSItemTypeIcon data-item-type!) */
      #tab-bar-container .tab[data-id="mingseek-ai-workspace-tab"] .tab-icon,
      .tabs .tab[data-id="mingseek-ai-workspace-tab"] .tab-icon,
      #tab-bar-container .tab[data-id^="mingseek-birdseye-"] .tab-icon,
      .tabs .tab[data-id^="mingseek-birdseye-"] .tab-icon,
      .icon-item-type[data-item-type="mingseek"] {
        background: url("chrome://mingseek/content/icons/icon-16.svg") center / 16px 16px no-repeat !important;
        background-image: url("chrome://mingseek/content/icons/icon-16.svg") !important;
        -moz-context-properties: none !important;
        mask-image: none !important;
        -webkit-mask-image: none !important;
        width: 16px !important;
        height: 16px !important;
        flex: 0 0 16px !important;
        display: inline-block !important;
      }
      #tab-bar-container .tab[data-id="mingseek-ai-workspace-tab"] .tab-icon::before,
      #tab-bar-container .tab[data-id="mingseek-ai-workspace-tab"] .tab-icon::after,
      #tab-bar-container .tab[data-id^="mingseek-birdseye-"] .tab-icon::before,
      #tab-bar-container .tab[data-id^="mingseek-birdseye-"] .tab-icon::after,
      .icon-item-type[data-item-type="mingseek"]::before,
      .icon-item-type[data-item-type="mingseek"]::after {
        content: none !important;
        display: none !important;
      }

      /* Ensure right sidenav & section header MingSeek icons always scale cleanly at 20x20 / 16x16 across hot-reloads & HiDPI */
      item-pane-sidenav .btn[custom][data-pane*="mingseek"] {
        background-image: url("chrome://mingseek/content/icons/icon-20.svg") !important;
        background-size: 20px 20px !important;
        background-position: center !important;
        background-repeat: no-repeat !important;
      }
      item-pane-custom-section[data-pane*="mingseek"] {
        position: relative;
        z-index: 2;
        flex: 0 0 auto;
        background: var(--material-sidepane, #f5f5f5);
        isolation: isolate;
      }
      item-pane-custom-section[data-pane*="mingseek"] collapsible-section[custom] > .head .title::before {
        background-image: url("chrome://mingseek/content/icons/icon-16.svg") !important;
        background-size: 16px 16px !important;
        background-position: center !important;
        background-repeat: no-repeat !important;
      }

      /* Scoped GPT / Gemini style MingSeek AI Sidebar */
      .ms-cp-root {
        position: relative;
        display: flex;
        flex-direction: column;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        height: clamp(540px, calc(100vh - 128px), 960px);
        min-height: 460px;
        max-height: 92vh;
        resize: vertical;
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
        font-size: 13px;
        line-height: 1.6;
        color: var(--fill-primary, #1f2937);
        padding: 2px 2px 10px;
        box-sizing: border-box;
      }
      .ms-cp-root *, .ms-cp-root *::before, .ms-cp-root *::after {
        box-sizing: border-box;
      }
      .ms-cp-root button {
        min-width: 0;
        min-height: 0;
        margin: 0;
        font-family: inherit;
      }
      /* Minimalist top icon toolbar */
      .ms-cp-root .ms-cp-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 2px 2px 8px;
        flex: 0 0 auto;
        border-bottom: 1px solid rgba(128, 128, 128, 0.12);
      }
      .ms-cp-root .ms-cp-top-left,
      .ms-cp-root .ms-cp-top-right {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .ms-cp-root button.ms-cp-icon-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 7px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 120ms ease, color 120ms ease;
      }
      .ms-cp-root button.ms-cp-icon-btn:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.14);
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root button.ms-cp-icon-btn:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .ms-cp-root .ms-cp-mode-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.3;
        background: rgba(128, 128, 128, 0.10);
        color: var(--fill-primary, #374151);
      }
      .ms-cp-root .ms-cp-mode-job {
        background: rgba(16, 185, 129, 0.14);
        color: #047857;
      }
      .ms-cp-root .ms-cp-mode-text {
        background: rgba(37, 99, 235, 0.12);
        color: #1d4ed8;
      }
      .ms-cp-root .ms-cp-mode-meta {
        background: rgba(245, 158, 11, 0.15);
        color: #b45309;
      }
      /* Banner (error / missing key) */
      .ms-cp-root .ms-cp-banner {
        flex: 0 0 auto;
        margin: 8px 2px 0;
        padding: 8px 10px;
        border-radius: 10px;
        font-size: 12px;
        background: rgba(245, 158, 11, 0.12);
        border: 1px solid rgba(245, 158, 11, 0.28);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ms-cp-root .ms-cp-banner-err {
        background: rgba(239, 68, 68, 0.09);
        border-color: rgba(239, 68, 68, 0.28);
        color: #b91c1c;
      }
      .ms-cp-root button.ms-cp-banner-btn {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid currentColor;
        background: transparent;
        color: inherit;
        border-radius: 6px;
        padding: 2px 8px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      /* Borderless full-bleed chat canvas (GPT / Gemini flow) */
      .ms-cp-root .ms-cp-messages {
        flex: 1 1 auto;
        min-height: 92px;
        overflow-y: auto;
        padding: 10px 4px 14px;
        background: transparent;
        border: none;
        border-radius: 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      /* Centered Welcome & Guided Onboarding */
      .ms-cp-root .ms-cp-welcome {
        margin: auto 0;
        padding: 16px 8px 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 6px;
      }
      .ms-cp-root .ms-cp-welcome-logo {
        width: 38px;
        height: 38px;
        margin-bottom: 4px;
        filter: drop-shadow(0 2px 6px rgba(37, 99, 235, 0.18));
      }
      .ms-cp-root .ms-cp-welcome-title {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
        letter-spacing: -0.01em;
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root .ms-cp-welcome-sub {
        margin: 0 0 12px;
        font-size: 12.5px;
        color: var(--fill-secondary, #6b7280);
      }
      .ms-cp-root .ms-cp-guide-list {
        width: 100%;
        max-width: 340px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ms-cp-root .ms-cp-guide-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 12px;
        border-radius: 10px;
        text-align: left;
        font-size: 12px;
        line-height: 1.45;
        color: var(--fill-secondary, #4b5563);
        background: rgba(128, 128, 128, 0.06);
        border: 1px solid rgba(128, 128, 128, 0.14);
      }
      .ms-cp-root .ms-cp-guide-ico {
        color: var(--accent-blue, #2563eb);
        flex: 0 0 auto;
        opacity: 0.82;
      }
      /* User bubble: clean right-aligned soft pill */
      .ms-cp-root .ms-cp-msg-user {
        align-self: flex-end;
        max-width: 88%;
        padding: 9px 13px;
        border-radius: 16px 16px 4px 16px;
        background: rgba(37, 99, 235, 0.11);
        color: var(--fill-primary, #111827);
        word-break: break-word;
      }
      .ms-cp-root .ms-cp-msg-user p {
        margin: 0;
        white-space: pre-wrap;
      }
      /* Assistant turn: borderless full-width ChatGPT / Gemini editorial flow */
      .ms-cp-root .ms-cp-msg-assistant {
        align-self: stretch;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 2px 4px;
        word-break: break-word;
      }
      .ms-cp-root .ms-cp-ai-head {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 600;
        color: var(--fill-primary, #1f2937);
      }
      .ms-cp-root .ms-cp-ai-model {
        font-size: 11px;
        font-weight: 400;
        color: var(--fill-secondary, #6b7280);
      }
      .ms-cp-root .ms-cp-msg-body {
        font-size: 13px;
        line-height: 1.65;
        color: var(--fill-primary, #1f2937);
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .ms-cp-root .ms-cp-msg-body p { margin: 0 0 7px; }
      .ms-cp-root .ms-cp-msg-body p:last-child { margin-bottom: 0; }
      .ms-cp-root .ms-cp-msg-body h4 { margin: 10px 0 5px; font-size: 13.5px; font-weight: 700; }
      .ms-cp-root .ms-cp-msg-body ul,
      .ms-cp-root .ms-cp-msg-body ol { margin: 4px 0 8px 18px; padding: 0; }
      .ms-cp-root .ms-cp-msg-body li { margin: 3px 0; }
      .ms-cp-root .ms-cp-msg-body hr {
        border: none;
        border-top: 1px solid rgba(128, 128, 128, 0.22);
        margin: 8px 0;
      }
      .ms-cp-root .ms-cp-msg-body blockquote {
        margin: 6px 0;
        padding: 4px 10px;
        border-left: 2.5px solid #2563eb;
        background: rgba(128, 128, 128, 0.06);
        border-radius: 0 6px 6px 0;
      }
      .ms-cp-root .ms-cp-msg-body pre {
        margin: 6px 0;
        padding: 8px 10px;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.07);
        overflow-x: auto;
        font-size: 12px;
        line-height: 1.5;
      }
      .ms-cp-root .ms-cp-msg-body code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12px;
        padding: 1px 5px;
        border-radius: 4px;
        background: rgba(128, 128, 128, 0.13);
      }
      .ms-cp-root .ms-cp-msg-body pre code { padding: 0; background: transparent; }
      .ms-cp-root .ms-cp-table-wrap {
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        margin: 8px 0;
        border: 1px solid rgba(128, 128, 128, 0.24);
        border-radius: 8px;
        background: var(--material-background, #ffffff);
      }
      .ms-cp-root table.ms-cp-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
        line-height: 1.5;
        text-align: left;
      }
      .ms-cp-root table.ms-cp-table th,
      .ms-cp-root table.ms-cp-table td {
        padding: 6px 8px;
        border-bottom: 1px solid rgba(128, 128, 128, 0.18);
        border-right: 1px solid rgba(128, 128, 128, 0.14);
        vertical-align: top;
        word-break: break-word;
      }
      .ms-cp-root table.ms-cp-table th:last-child,
      .ms-cp-root table.ms-cp-table td:last-child {
        border-right: none;
      }
      .ms-cp-root table.ms-cp-table tbody tr:last-child td {
        border-bottom: none;
      }
      .ms-cp-root table.ms-cp-table thead th {
        background: rgba(37, 99, 235, 0.06);
        font-weight: 600;
        color: var(--fill-primary, #111827);
        white-space: nowrap;
      }
      .ms-cp-root table.ms-cp-table tbody tr:nth-child(even) td {
        background: rgba(128, 128, 128, 0.03);
      }
      .ms-cp-root .ms-cp-think {
        margin: 2px 0 8px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ms-cp-root button.ms-cp-think-head {
        appearance: none;
        -moz-appearance: none;
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 9px;
        border-radius: 999px;
        border: 1px solid rgba(128, 128, 128, 0.22);
        background: rgba(128, 128, 128, 0.07);
        color: var(--fill-secondary, #4b5563);
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.4;
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
      }
      .ms-cp-root button.ms-cp-think-head:hover {
        background: rgba(37, 99, 235, 0.09);
        border-color: rgba(37, 99, 235, 0.30);
        color: #1d4ed8;
      }
      .ms-cp-root .ms-cp-think-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: #9ca3af;
        flex: 0 0 6px;
      }
      .ms-cp-root .ms-cp-think-dot.is-live {
        background: #2563eb;
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
      }
      .ms-cp-root .ms-cp-think-chev {
        font-size: 10px;
        opacity: 0.78;
      }
      .ms-cp-root .ms-cp-think-body {
        display: none;
        margin-left: 4px;
        padding: 6px 10px;
        border-left: 2px solid rgba(37, 99, 235, 0.35);
        background: rgba(128, 128, 128, 0.05);
        border-radius: 0 6px 6px 0;
        font-size: 11.5px;
        line-height: 1.55;
        color: var(--fill-secondary, #6b7280);
        white-space: pre-wrap;
        word-break: break-word;
        max-height: 220px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-gutter: stable;
      }
      .ms-cp-root .ms-cp-think.is-open .ms-cp-think-body {
        display: block;
      }
      /* Compact top-bar view switcher: 对话 | 大纲 */
      .ms-cp-root .ms-cp-view-tabs {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border-radius: 8px;
        background: rgba(128, 128, 128, 0.11);
        flex: 0 0 auto;
      }
      .ms-cp-root button.ms-cp-view-tab {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        border-radius: 6px;
        padding: 3px 9px;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.35;
        cursor: pointer;
        white-space: nowrap;
        transition: background 120ms ease, color 120ms ease, box-shadow 120ms ease;
      }
      .ms-cp-root button.ms-cp-view-tab:hover:not(.is-active) {
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root button.ms-cp-view-tab.is-active {
        background: #ffffff;
        color: #1d4ed8;
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.10);
      }
      /* AI Outline view */
      .ms-cp-root .ms-cp-outline-view {
        display: none;
        flex: 1 1 auto;
        min-height: 0;
        flex-direction: column;
        overflow: hidden;
      }
      .ms-cp-root .ms-cp-outline-view.is-active {
        display: flex;
      }
      .ms-cp-root .ms-cp-ol-toolbar {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 7px 10px;
        border-bottom: 1px solid rgba(128, 128, 128, 0.14);
        flex: 0 0 auto;
      }
      .ms-cp-root input.ms-cp-ol-search {
        flex: 1 1 auto;
        min-width: 0;
        height: 26px;
        padding: 0 8px;
        border-radius: 7px;
        border: 1px solid rgba(128, 128, 128, 0.24);
        background: var(--material-background, #ffffff);
        color: var(--fill-primary, #111827);
        font-size: 12px;
        outline: none;
      }
      .ms-cp-root input.ms-cp-ol-search:focus {
        border-color: #2563eb;
      }
      .ms-cp-root .ms-cp-ol-body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 10px 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ms-cp-root .ms-cp-ol-empty {
        margin: auto 0;
        padding: 20px 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 10px;
      }
      .ms-cp-root .ms-cp-ol-empty-title {
        margin: 0;
        font-size: 15px;
        font-weight: 700;
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root .ms-cp-ol-empty-sub {
        margin: 0;
        font-size: 12px;
        line-height: 1.55;
        color: var(--fill-secondary, #6b7280);
        max-width: 280px;
      }
      .ms-cp-root .ms-cp-ol-oneliner {
        padding: 9px 11px;
        border-radius: 9px;
        border: 1px solid rgba(37, 99, 235, 0.20);
        background: rgba(37, 99, 235, 0.06);
        font-size: 12.2px;
        line-height: 1.55;
        color: var(--fill-primary, #1e293b);
      }
      .ms-cp-root .ms-cp-ol-oneliner-lbl {
        display: block;
        font-size: 11px;
        font-weight: 700;
        color: #1d4ed8;
        margin-bottom: 3px;
      }
      .ms-cp-root .ms-cp-ol-item {
        border: 1px solid rgba(128, 128, 128, 0.16);
        border-radius: 9px;
        background: var(--material-background, #ffffff);
        padding: 7px 9px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        transition: border-color 120ms ease, box-shadow 120ms ease;
      }
      .ms-cp-root .ms-cp-ol-item:hover {
        border-color: rgba(37, 99, 235, 0.34);
      }
      .ms-cp-root .ms-cp-ol-item.is-l1 {
        border-left: 3px solid #2563eb;
      }
      .ms-cp-root .ms-cp-ol-item.is-l2 {
        margin-left: 12px;
        border-left: 2px solid rgba(37, 99, 235, 0.42);
      }
      .ms-cp-root .ms-cp-ol-item.is-l3 {
        margin-left: 22px;
        border-left: 2px solid rgba(128, 128, 128, 0.35);
      }
      .ms-cp-root .ms-cp-ol-item-head {
        display: flex;
        align-items: flex-start;
        gap: 6px;
      }
      .ms-cp-root button.ms-cp-ol-toggle {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        width: 18px;
        height: 18px;
        padding: 0;
        margin-top: 2px;
        cursor: pointer;
        font-size: 11px;
        flex: 0 0 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
      }
      .ms-cp-root button.ms-cp-ol-toggle:hover {
        background: rgba(128, 128, 128, 0.14);
      }
      .ms-cp-root button.ms-cp-ol-title-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        padding: 0;
        margin: 0;
        text-align: left;
        flex: 1 1 auto;
        min-width: 0;
        font-size: 12.6px;
        font-weight: 600;
        line-height: 1.4;
        color: var(--fill-primary, #111827);
        cursor: pointer;
        word-break: break-word;
      }
      .ms-cp-root .ms-cp-ol-item.is-l2 button.ms-cp-ol-title-btn,
      .ms-cp-root .ms-cp-ol-item.is-l3 button.ms-cp-ol-title-btn {
        font-size: 12.2px;
        font-weight: 600;
      }
      .ms-cp-root button.ms-cp-ol-title-btn:hover {
        color: #1d4ed8;
      }
      .ms-cp-root .ms-cp-ol-item-acts {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex: 0 0 auto;
      }
      .ms-cp-root button.ms-cp-ol-page {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid rgba(37, 99, 235, 0.25);
        background: rgba(37, 99, 235, 0.08);
        color: #1d4ed8;
        border-radius: 5px;
        padding: 1px 6px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1.45;
        cursor: pointer;
        white-space: nowrap;
      }
      .ms-cp-root button.ms-cp-ol-page:hover {
        background: #2563eb;
        color: #ffffff;
        border-color: #2563eb;
      }
      .ms-cp-root button.ms-cp-ol-ask {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid rgba(128, 128, 128, 0.22);
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        border-radius: 5px;
        padding: 1px 6px;
        font-size: 10.5px;
        font-weight: 500;
        line-height: 1.45;
        cursor: pointer;
        white-space: nowrap;
      }
      .ms-cp-root button.ms-cp-ol-ask:hover {
        border-color: rgba(37, 99, 235, 0.40);
        color: #1d4ed8;
        background: rgba(37, 99, 235, 0.08);
      }
      .ms-cp-root .ms-cp-ol-item-body {
        padding-left: 24px;
        font-size: 12px;
        line-height: 1.55;
        color: var(--fill-secondary, #4b5563);
        word-break: break-word;
      }
      .ms-cp-root .ms-cp-ol-item.is-collapsed .ms-cp-ol-item-body {
        display: none;
      }
      .ms-cp-root .ms-cp-ol-kps {
        margin: 4px 0 0 14px;
        padding: 0;
        font-size: 11.5px;
        color: var(--fill-secondary, #4b5563);
      }
      .ms-cp-root .ms-cp-ol-kps li {
        margin: 2px 0;
      }
      .ms-cp-root .ms-cp-ol-foot {
        padding: 6px 12px;
        border-top: 1px solid rgba(128, 128, 128, 0.14);
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex: 0 0 auto;
      }
      .ms-cp-root .ms-cp-cite {
        display: inline-block;
        padding: 0 5px !important;
        margin: 0 2px !important;
        border-radius: 4px;
        font-size: 11px !important;
        font-weight: 600;
        line-height: 1.45 !important;
        height: auto !important;
        min-height: 0 !important;
        min-width: 0 !important;
        background: rgba(37, 99, 235, 0.11);
        color: #1d4ed8;
        vertical-align: baseline;
      }
      .ms-cp-root button.ms-cp-cite-btn {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid rgba(37, 99, 235, 0.22);
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease, transform 100ms ease;
      }
      .ms-cp-root .ms-cp-math-inline {
        display: inline-flex;
        align-items: baseline;
        margin: 0 1px;
        vertical-align: baseline;
        font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif;
        font-size: 1.04em;
        line-height: 1.2;
      }
      .ms-cp-root .ms-cp-math-block {
        margin: 8px 0;
        padding: 8px 10px;
        border-radius: 8px;
        background: rgba(128, 128, 128, 0.05);
        overflow-x: auto;
        text-align: center;
        font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif;
        font-size: 1.08em;
        line-height: 1.35;
      }
      .ms-cp-root .ms-cp-math-inline math,
      .ms-cp-root .ms-cp-math-block math {
        font-family: inherit;
        color: inherit;
      }
      .ms-cp-root button.ms-cp-cite-btn:hover {
        background: rgba(37, 99, 235, 0.22);
        border-color: rgba(37, 99, 235, 0.50);
        text-decoration: underline;
      }
      .ms-cp-root button.ms-cp-cite-btn:active {
        transform: translateY(0.5px);
      }
      .ms-cp-root .ms-cp-msg-actions {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-top: 2px;
      }
      .ms-cp-root button.ms-cp-act-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        border-radius: 6px;
        padding: 3px 7px;
        font-size: 11.5px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        transition: background 120ms ease, color 120ms ease;
      }
      .ms-cp-root button.ms-cp-act-btn:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.12);
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root button.ms-cp-act-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .ms-cp-root .ms-cp-cost-tag {
        margin-left: auto;
        font-size: 11px;
        color: var(--fill-secondary, #9ca3af);
      }
      /* Docked bottom area: quick pills + unified GPT/Gemini composer card */
      .ms-cp-root .ms-cp-dock {
        flex: 0 0 auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 6px;
      }
      .ms-cp-root .ms-cp-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .ms-cp-root button.ms-cp-chip {
        appearance: none;
        -moz-appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        border: 1px solid rgba(128, 128, 128, 0.16);
        background: rgba(128, 128, 128, 0.07);
        color: var(--fill-primary, #374151);
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 12px;
        line-height: 1.35;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      .ms-cp-root button.ms-cp-chip:hover:not(:disabled) {
        background: rgba(37, 99, 235, 0.12);
        border-color: rgba(37, 99, 235, 0.28);
        color: #1d4ed8;
      }
      .ms-cp-root button.ms-cp-chip:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .ms-cp-root button.ms-cp-chip-highlight {
        background: rgba(37, 99, 235, 0.14);
        border-color: rgba(37, 99, 235, 0.34);
        color: #1d4ed8;
        font-weight: 600;
      }
      .ms-cp-root button.ms-cp-chip-manage {
        border-style: dashed;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        padding: 4px 8px;
      }
      .ms-cp-root button.ms-cp-chip-manage:hover:not(:disabled) {
        border-style: solid;
      }
      /* P1-A: Compact thumbnail tile inside composer card + user message bubble */
      .ms-cp-root .ms-cp-img-tray {
        display: none;
        align-items: center;
        gap: 8px;
        padding: 4px 2px 2px;
      }
      .ms-cp-root .ms-cp-img-tray.is-open {
        display: flex;
      }
      .ms-cp-root .ms-cp-img-tile {
        position: relative;
        width: 54px;
        height: 54px;
        flex: 0 0 54px;
        border-radius: 9px;
        cursor: zoom-in;
      }
      .ms-cp-root img.ms-cp-img-thumb {
        width: 54px;
        height: 54px;
        object-fit: cover;
        display: block;
        border-radius: 9px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        background: #ffffff;
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
        transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
      }
      .ms-cp-root .ms-cp-img-tile:hover img.ms-cp-img-thumb {
        border-color: #2563eb;
        box-shadow: 0 3px 10px rgba(37, 99, 235, 0.18);
      }
      .ms-cp-root button.ms-cp-img-rm {
        appearance: none;
        -moz-appearance: none;
        position: absolute;
        top: -6px;
        right: -6px;
        width: 18px;
        height: 18px;
        padding: 0;
        border-radius: 50%;
        border: 1.5px solid #ffffff;
        background: rgba(17, 24, 39, 0.86);
        color: #ffffff;
        font-size: 12px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24);
        transition: background 120ms ease, transform 120ms ease;
      }
      .ms-cp-root button.ms-cp-img-rm:hover {
        background: #dc2626;
        transform: scale(1.08);
      }
      .ms-cp-root .ms-cp-user-img-wrap {
        margin-bottom: 6px;
        display: inline-block;
      }
      .ms-cp-root img.ms-cp-user-img-thumb {
        width: 52px;
        height: 52px;
        object-fit: cover;
        display: block;
        border-radius: 8px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        background: #ffffff;
        cursor: zoom-in;
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.10);
        transition: border-color 140ms ease, transform 140ms ease;
      }
      .ms-cp-root img.ms-cp-user-img-thumb:hover {
        border-color: #2563eb;
      }
      .ms-cp-root .ms-cp-user-img-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-bottom: 5px;
        padding: 2px 7px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 600;
        background: rgba(37, 99, 235, 0.14);
        color: #1d4ed8;
      }
      /* Global floating hover preview popover & click-to-zoom lightbox (mounted on documentElement) */
      #${IMG_HOVER_POP_ID} {
        position: fixed;
        z-index: 2147483645;
        display: none;
        padding: 6px;
        border-radius: 12px;
        background: #ffffff;
        border: 1px solid rgba(15, 23, 42, 0.12);
        box-shadow: 0 14px 36px rgba(15, 23, 42, 0.24), 0 2px 8px rgba(15, 23, 42, 0.08);
        max-width: 292px;
        box-sizing: border-box;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
      }
      #${IMG_HOVER_POP_ID}.is-open {
        display: block;
      }
      #${IMG_HOVER_POP_ID} .ms-img-pop-stage {
        position: relative;
        border-radius: 8px;
        overflow: hidden;
        background: #f8fafc;
        line-height: 0;
      }
      #${IMG_HOVER_POP_ID} img.ms-img-pop-img {
        display: block;
        max-width: 280px;
        max-height: 340px;
        min-width: 120px;
        min-height: 80px;
        width: auto;
        height: auto;
        object-fit: contain;
        cursor: zoom-in;
        background: #ffffff;
      }
      #${IMG_HOVER_POP_ID} .ms-img-pop-top {
        padding: 2px 2px 6px 4px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        line-height: 1.3;
      }
      #${IMG_HOVER_POP_ID} .ms-img-pop-title {
        font-size: 11.5px;
        font-weight: 600;
        color: #374151;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }
      #${IMG_HOVER_POP_ID} button.ms-img-pop-expand {
        appearance: none;
        -moz-appearance: none;
        border: none;
        width: 24px;
        height: 24px;
        padding: 0;
        border-radius: 6px;
        background: rgba(15, 23, 42, 0.08);
        color: #374151;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex: 0 0 24px;
        transition: background 120ms ease, color 120ms ease, transform 120ms ease;
      }
      #${IMG_HOVER_POP_ID} button.ms-img-pop-expand:hover {
        background: #2563eb;
        color: #ffffff;
        transform: scale(1.06);
      }
      #${IMG_LIGHTBOX_ID} {
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 28px;
        background: rgba(15, 23, 42, 0.78);
        box-sizing: border-box;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
      }
      #${IMG_LIGHTBOX_ID}.is-open {
        display: flex;
      }
      #${IMG_LIGHTBOX_ID} .ms-img-lb-box {
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-width: 90vw;
        max-height: 90vh;
        padding: 12px;
        border-radius: 14px;
        background: #ffffff;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
        box-sizing: border-box;
      }
      #${IMG_LIGHTBOX_ID} .ms-img-lb-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      #${IMG_LIGHTBOX_ID} .ms-img-lb-title {
        font-size: 13px;
        font-weight: 600;
        color: #111827;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #${IMG_LIGHTBOX_ID} button.ms-img-lb-close {
        appearance: none;
        -moz-appearance: none;
        border: none;
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.08);
        color: #374151;
        font-size: 18px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex: 0 0 28px;
      }
      #${IMG_LIGHTBOX_ID} button.ms-img-lb-close:hover {
        background: rgba(239, 68, 68, 0.14);
        color: #dc2626;
      }
      #${IMG_LIGHTBOX_ID} img.ms-img-lb-img {
        display: block;
        max-width: 84vw;
        max-height: 78vh;
        width: auto;
        height: auto;
        object-fit: contain;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px solid rgba(15, 23, 42, 0.08);
      }
      /* P1-B / P1-C: In-sidebar overlay drawer (Prompts Manager & Template Notes) */
      .ms-cp-root .ms-cp-drawer {
        position: absolute;
        inset: 0;
        z-index: 20;
        display: none;
        flex-direction: column;
        background: var(--material-sidepane, #f8fafc);
        border-radius: 10px;
        overflow: hidden;
      }
      .ms-cp-root .ms-cp-drawer.is-open {
        display: flex;
      }
      .ms-cp-root .ms-cp-drawer-head {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 8px 10px;
        border-bottom: 1px solid rgba(128, 128, 128, 0.16);
        background: rgba(255, 255, 255, 0.72);
      }
      .ms-cp-root .ms-cp-drawer-title {
        font-size: 13px;
        font-weight: 700;
        color: var(--fill-primary, #111827);
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .ms-cp-root .ms-cp-drawer-head-right {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .ms-cp-root .ms-cp-drawer-body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 9px 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ms-cp-root .ms-cp-drawer-foot {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-top: 1px solid rgba(128, 128, 128, 0.16);
        background: rgba(255, 255, 255, 0.72);
      }
      .ms-cp-root .ms-cp-item-card {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 8px 10px;
        border-radius: 10px;
        background: #ffffff;
        border: 1px solid rgba(15, 23, 42, 0.11);
        transition: border-color 120ms ease, box-shadow 120ms ease, background 120ms ease;
      }
      .ms-cp-root .ms-cp-item-card.is-clickable {
        cursor: pointer;
      }
      .ms-cp-root .ms-cp-item-card.is-selected {
        border-color: #2563eb;
        background: rgba(37, 99, 235, 0.05);
        box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.22);
      }
      .ms-cp-root .ms-cp-item-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .ms-cp-root .ms-cp-item-title-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .ms-cp-root .ms-cp-item-title {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--fill-primary, #111827);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ms-cp-root .ms-cp-ctx-tag {
        flex: 0 0 auto;
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1.45;
        background: rgba(37, 99, 235, 0.11);
        color: #1d4ed8;
      }
      .ms-cp-root .ms-cp-ctx-tag.is-vision {
        background: rgba(139, 92, 246, 0.14);
        color: #6d28d9;
      }
      .ms-cp-root .ms-cp-item-preview {
        font-size: 11.5px;
        line-height: 1.42;
        color: var(--fill-secondary, #6b7280);
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        word-break: break-word;
      }
      .ms-cp-root .ms-cp-item-btns {
        display: flex;
        align-items: center;
        gap: 2px;
        flex: 0 0 auto;
      }
      .ms-cp-root button.ms-cp-mini-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        border-radius: 5px;
        padding: 2px 5px;
        font-size: 11px;
        line-height: 1.3;
        cursor: pointer;
      }
      .ms-cp-root button.ms-cp-mini-btn:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.14);
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root button.ms-cp-mini-btn.is-danger:hover:not(:disabled) {
        background: rgba(239, 68, 68, 0.12);
        color: #dc2626;
      }
      .ms-cp-root button.ms-cp-mini-btn:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .ms-cp-root .ms-cp-form-box {
        display: flex;
        flex-direction: column;
        gap: 7px;
        padding: 10px;
        border-radius: 10px;
        background: #ffffff;
        border: 1px solid rgba(37, 99, 235, 0.30);
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.08);
      }
      .ms-cp-root .ms-cp-form-label {
        font-size: 11.5px;
        font-weight: 600;
        color: var(--fill-primary, #374151);
        margin-bottom: -3px;
      }
      .ms-cp-root .ms-cp-field {
        width: 100%;
        padding: 6px 8px;
        border-radius: 7px;
        border: 1px solid rgba(15, 23, 42, 0.16);
        background: #ffffff;
        color: var(--fill-primary, #111827);
        font: inherit;
        font-size: 12px;
        line-height: 1.45;
        outline: none;
      }
      .ms-cp-root .ms-cp-field:focus {
        border-color: #2563eb;
      }
      .ms-cp-root textarea.ms-cp-field {
        min-height: 76px;
        resize: vertical;
      }
      .ms-cp-root .ms-cp-field-hint {
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
        margin-top: -3px;
      }
      .ms-cp-root .ms-cp-form-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        margin-top: 2px;
      }
      .ms-cp-root button.ms-cp-btn-primary {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: #2563eb;
        color: #ffffff;
        border-radius: 8px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 600;
        line-height: 1.35;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        transition: background 120ms ease, opacity 120ms ease;
      }
      .ms-cp-root button.ms-cp-btn-primary:hover:not(:disabled) {
        background: #1d4ed8;
      }
      .ms-cp-root button.ms-cp-btn-primary:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .ms-cp-root button.ms-cp-btn-ghost {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid rgba(128, 128, 128, 0.24);
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        border-radius: 7px;
        padding: 5px 10px;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.35;
        cursor: pointer;
      }
      .ms-cp-root button.ms-cp-btn-ghost:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.10);
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root label.ms-cp-check-row {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11.5px;
        color: var(--fill-primary, #374151);
        cursor: pointer;
        user-select: none;
      }
      /* Unified Composer Card */
      .ms-cp-root .ms-cp-card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px 9px;
        border-radius: 14px;
        background: #ffffff;
        border: 1px solid rgba(15, 23, 42, 0.14);
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
        transition: border-color 140ms ease, box-shadow 140ms ease;
      }
      .ms-cp-root .ms-cp-card:focus-within {
        border-color: rgba(37, 99, 235, 0.50);
        box-shadow: 0 3px 14px rgba(37, 99, 235, 0.11);
      }
      .ms-cp-root .ms-cp-card.is-dragover {
        border-color: #2563eb;
        border-style: dashed;
        background: rgba(37, 99, 235, 0.05);
        box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.18);
      }
      .ms-cp-root .ms-cp-ctx-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ms-cp-root .ms-cp-paper-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        min-width: 0;
        padding: 2px 8px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.4;
        background: rgba(37, 99, 235, 0.09);
        color: #1d4ed8;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      /* Multi-snippet stacked quote container (pinned header + clean scroll list) */
      .ms-cp-root .ms-cp-quote-stack {
        display: none;
        flex-direction: column;
        gap: 5px;
      }
      .ms-cp-root .ms-cp-quote-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
        padding: 0 2px;
        flex: 0 0 auto;
      }
      .ms-cp-root .ms-cp-quote-list {
        display: flex;
        flex-direction: column;
        gap: 5px;
        max-height: 122px;
        overflow-y: auto;
        padding-right: 2px;
      }
      .ms-cp-root .ms-cp-quote {
        flex: 0 0 auto;
      }
      .ms-cp-root button.ms-cp-quote-clear-all {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: #2563eb;
        font-size: 11px;
        cursor: pointer;
        padding: 0 4px;
      }
      .ms-cp-root button.ms-cp-quote-clear-all:hover {
        text-decoration: underline;
      }
      .ms-cp-root .ms-cp-quote {
        padding: 5px 8px;
        border-left: 2.5px solid #2563eb;
        background: rgba(37, 99, 235, 0.07);
        border-radius: 0 7px 7px 0;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 6px;
      }
      .ms-cp-root .ms-cp-quote-body {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .ms-cp-root button.ms-cp-quote-page {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: rgba(37, 99, 235, 0.14);
        color: #1d4ed8;
        border-radius: 4px;
        padding: 1px 5px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1.4;
        cursor: pointer;
        flex: 0 0 auto;
      }
      .ms-cp-root button.ms-cp-quote-page:hover {
        background: rgba(37, 99, 235, 0.24);
      }
      .ms-cp-root .ms-cp-quote-text {
        font-size: 11.5px;
        line-height: 1.42;
        color: var(--fill-primary, #374151);
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        word-break: break-word;
      }
      .ms-cp-root button.ms-cp-quote-x {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #6b7280);
        cursor: pointer;
        font-size: 14px;
        line-height: 1;
        padding: 0 2px;
        flex: 0 0 auto;
      }
      .ms-cp-root button.ms-cp-quote-x:hover {
        color: #dc2626;
      }
      /* Minimal icon-only composer tool buttons (attach image / auto-annotate) */
      .ms-cp-root button.ms-cp-attach-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        background: transparent;
        color: var(--fill-secondary, #4b5563);
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 7px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 28px;
        transition: background 120ms ease, color 120ms ease, box-shadow 120ms ease;
      }
      .ms-cp-root button.ms-cp-attach-btn:hover:not(:disabled) {
        background: rgba(128, 128, 128, 0.14);
        color: var(--fill-primary, #111827);
      }
      .ms-cp-root button.ms-cp-attach-btn.is-on {
        background: rgba(37, 99, 235, 0.13);
        color: #1d4ed8;
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.28);
      }
      .ms-cp-root button.ms-cp-attach-btn:disabled {
        opacity: 0.40;
        cursor: default;
      }
      .ms-cp-root button.ms-cp-act-btn.is-done {
        color: #047857;
        background: rgba(16, 185, 129, 0.12);
        font-weight: 600;
      }
      .ms-cp-root textarea.ms-cp-input {
        width: 100%;
        height: 48px;
        min-height: 48px;
        max-height: 200px;
        overflow-y: hidden;
        resize: none !important;
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
        padding: 2px 0 !important;
        margin: 0 !important;
        font: inherit;
        font-size: 13px;
        line-height: 1.5;
        color: var(--fill-primary, #111827);
        background: transparent !important;
      }
      .ms-cp-root .ms-cp-card-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-top: 2px;
      }
      .ms-cp-root .ms-cp-card-tools {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 5px 6px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .ms-cp-root button.ms-cp-translate-pill {
        appearance: none;
        -moz-appearance: none;
        border: 1px solid rgba(128, 128, 128, 0.16);
        background: rgba(128, 128, 128, 0.08);
        color: var(--fill-primary, #374151);
        border-radius: 7px;
        padding: 3px 8px;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.35;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
        flex: 0 0 auto;
        transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      .ms-cp-root button.ms-cp-translate-pill:hover {
        background: rgba(37, 99, 235, 0.12);
        border-color: rgba(37, 99, 235, 0.28);
        color: #1d4ed8;
      }
      .ms-cp-root .ms-cp-quota {
        font-size: 11px;
        color: var(--fill-secondary, #6b7280);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ms-cp-root button.ms-cp-send-btn {
        appearance: none;
        -moz-appearance: none;
        border: none;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        padding: 0;
        flex: 0 0 28px;
        color: #ffffff;
        background: #111827;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: opacity 120ms ease, background 120ms ease, transform 100ms ease;
      }
      .ms-cp-root button.ms-cp-send-btn:hover:not(:disabled) {
        background: #2563eb;
      }
      .ms-cp-root button.ms-cp-send-btn:disabled {
        opacity: 0.30;
        cursor: default;
      }
      .ms-cp-root button.ms-cp-stop-btn {
        background: #dc2626;
      }
      .ms-cp-root button.ms-cp-stop-btn:hover:not(:disabled) {
        background: #b91c1c;
      }
      .ms-cp-root .ms-cp-foot-note {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 2px 4px 2px;
        font-size: 11px;
        line-height: 1.45;
        flex: 0 0 auto;
        color: var(--fill-secondary, #9ca3af);
      }
      @media (prefers-color-scheme: dark) {
        .ms-cp-root .ms-cp-mode-job { color: #6ee7b7; }
        .ms-cp-root .ms-cp-mode-text { color: #93c5fd; }
        .ms-cp-root .ms-cp-mode-meta { color: #fcd34d; }
        .ms-cp-root .ms-cp-banner-err { color: #fca5a5; }
        .ms-cp-root .ms-cp-cite { color: #93c5fd; }
        .ms-cp-root .ms-cp-card {
          background: #1e2430;
          border-color: rgba(255, 255, 255, 0.14);
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
        }
        .ms-cp-root .ms-cp-paper-chip {
          background: rgba(59, 130, 246, 0.18);
          color: #93c5fd;
        }
        .ms-cp-root button.ms-cp-attach-btn.is-on {
          background: rgba(59, 130, 246, 0.22);
          color: #93c5fd;
          box-shadow: inset 0 0 0 1px rgba(147, 197, 253, 0.34);
        }
        .ms-cp-root button.ms-cp-act-btn.is-done {
          color: #6ee7b7;
          background: rgba(16, 185, 129, 0.18);
        }
        .ms-cp-root button.ms-cp-send-btn {
          background: #3b82f6;
        }
        .ms-cp-root .ms-cp-msg-body pre {
          background: rgba(0, 0, 0, 0.32);
        }
        .ms-cp-root .ms-cp-table-wrap {
          background: #171c26;
          border-color: rgba(255, 255, 255, 0.14);
        }
        .ms-cp-root table.ms-cp-table thead th {
          background: rgba(59, 130, 246, 0.16);
          color: #f3f4f6;
        }
        .ms-cp-root table.ms-cp-table tbody tr:nth-child(even) td {
          background: rgba(255, 255, 255, 0.03);
        }
        .ms-cp-root button.ms-cp-think-head {
          background: rgba(255, 255, 255, 0.07);
          border-color: rgba(255, 255, 255, 0.14);
          color: #cbd5e1;
        }
        .ms-cp-root .ms-cp-think-body {
          background: rgba(255, 255, 255, 0.04);
          border-left-color: rgba(96, 165, 250, 0.45);
          color: #9ca3af;
        }
        .ms-cp-root button.ms-cp-view-tab.is-active {
          background: #2b3446;
          color: #93c5fd;
        }
        .ms-cp-root .ms-cp-ol-item,
        .ms-cp-root input.ms-cp-ol-search {
          background: #1a202c;
          border-color: rgba(255, 255, 255, 0.12);
          color: #f3f4f6;
        }
        .ms-cp-root .ms-cp-ol-oneliner {
          background: rgba(59, 130, 246, 0.14);
          border-color: rgba(96, 165, 250, 0.30);
          color: #e5e7eb;
        }
        .ms-cp-root .ms-cp-ol-oneliner-lbl,
        .ms-cp-root button.ms-cp-ol-page {
          color: #93c5fd;
        }
        .ms-cp-root .ms-cp-img-title,
        .ms-cp-root .ms-cp-user-img-tag,
        .ms-cp-root .ms-cp-ctx-tag {
          color: #93c5fd;
        }
        .ms-cp-root .ms-cp-ctx-tag.is-vision {
          background: rgba(167, 139, 250, 0.20);
          color: #c4b5fd;
        }
        .ms-cp-root .ms-cp-drawer {
          background: #161b24;
        }
        .ms-cp-root .ms-cp-drawer-head,
        .ms-cp-root .ms-cp-drawer-foot {
          background: #1c2230;
        }
        .ms-cp-root .ms-cp-item-card,
        .ms-cp-root .ms-cp-form-box {
          background: #1e2533;
          border-color: rgba(255, 255, 255, 0.12);
        }
        .ms-cp-root .ms-cp-item-card.is-selected {
          border-color: #3b82f6;
          background: rgba(59, 130, 246, 0.14);
        }
        .ms-cp-root .ms-cp-field {
          background: #141923;
          color: #f3f4f6;
          border-color: rgba(255, 255, 255, 0.16);
        }
        #${IMG_HOVER_POP_ID},
        #${IMG_LIGHTBOX_ID} .ms-img-lb-box {
          background: #1e2430;
          border-color: rgba(255, 255, 255, 0.14);
        }
        #${IMG_LIGHTBOX_ID} .ms-img-lb-title,
        #${IMG_HOVER_POP_ID} .ms-img-pop-title {
          color: #f3f4f6;
        }
        #${IMG_LIGHTBOX_ID} button.ms-img-lb-close,
        #${IMG_HOVER_POP_ID} button.ms-img-pop-expand {
          background: rgba(255, 255, 255, 0.10);
          color: #d1d5db;
        }
      }
    `;
  }

  function ensureImageOverlayWidgets(doc, hostWin = null) {
    if (!doc || !doc.documentElement) return null;
    if (doc._msImgOverlayApi && doc._msImgOverlayApi.popEl && doc._msImgOverlayApi.popEl.isConnected && doc._msImgOverlayApi.lbEl && doc._msImgOverlayApi.lbEl.isConnected) {
      return doc._msImgOverlayApi;
    }

    const win = hostWin || doc.defaultView || getHostWindow();
    const setTo = getWinGlobal("setTimeout", win);
    const clearTo = getWinGlobal("clearTimeout", win);

    // 1. Floating hover preview popover (positioned via fixed coords so it is never clipped by sidebar overflow)
    let popEl = doc.getElementById(IMG_HOVER_POP_ID);
    if (popEl && popEl.parentNode) popEl.parentNode.removeChild(popEl);
    popEl = createHtmlEl(doc, "div");
    popEl.id = IMG_HOVER_POP_ID;

    const popStage = createHtmlEl(doc, "div", "ms-img-pop-stage");
    const popImg = createHtmlEl(doc, "img", "ms-img-pop-img");
    popImg.alt = "图片预览";
    const popTop = createHtmlEl(doc, "div", "ms-img-pop-top");
    const popTitle = createHtmlEl(doc, "span", "ms-img-pop-title", "");
    const popExpandBtn = createHtmlEl(doc, "button", "ms-img-pop-expand");
    popExpandBtn.type = "button";
    popExpandBtn.title = "点击放大查看原图";
    popExpandBtn.appendChild(createSvgIcon(doc, [
      { d: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" },
    ], 14, { strokeWidth: 2 }));
    popTop.appendChild(popTitle);
    popTop.appendChild(popExpandBtn);
    popEl.appendChild(popTop);
    popStage.appendChild(popImg);
    popEl.appendChild(popStage);
    doc.documentElement.appendChild(popEl);

    // 2. Fullscreen click-to-zoom lightbox modal
    let lbEl = doc.getElementById(IMG_LIGHTBOX_ID);
    if (lbEl && lbEl.parentNode) lbEl.parentNode.removeChild(lbEl);
    lbEl = createHtmlEl(doc, "div");
    lbEl.id = IMG_LIGHTBOX_ID;

    const lbBox = createHtmlEl(doc, "div", "ms-img-lb-box");
    const lbHead = createHtmlEl(doc, "div", "ms-img-lb-head");
    const lbTitle = createHtmlEl(doc, "span", "ms-img-lb-title", "");
    const lbClose = createHtmlEl(doc, "button", "ms-img-lb-close", "×");
    lbClose.type = "button";
    lbClose.title = "关闭预览（Esc）";
    lbHead.appendChild(lbTitle);
    lbHead.appendChild(lbClose);
    const lbImg = createHtmlEl(doc, "img", "ms-img-lb-img");
    lbImg.alt = "放大预览";
    lbBox.appendChild(lbHead);
    lbBox.appendChild(lbImg);
    lbEl.appendChild(lbBox);
    doc.documentElement.appendChild(lbEl);

    let hideTimer = null;
    let activeMeta = null;
    let activeAnchor = null;

    const cancelHide = () => {
      if (hideTimer && clearTo) {
        try { (win ? clearTo.bind(win) : clearTo)(hideTimer); } catch {}
        hideTimer = null;
      }
    };

    const positionHover = () => {
      if (!activeAnchor || !activeAnchor.isConnected || !popEl.classList.contains("is-open")) return;
      const r = activeAnchor.getBoundingClientRect();
      const vw = Number(win && win.innerWidth) || doc.documentElement.clientWidth || 1200;
      const vh = Number(win && win.innerHeight) || doc.documentElement.clientHeight || 800;
      const popRect = popEl.getBoundingClientRect();
      const pw = popRect.width || 240;
      const ph = popRect.height || 220;
      const gap = 8;

      let left = r.left - 8;
      left = Math.max(12, Math.min(vw - pw - 12, left));

      let top = r.top - ph - gap;
      if (top < 12) {
        const below = r.bottom + gap;
        top = below + ph <= vh - 12 ? below : Math.max(12, vh - ph - 12);
      }

      popEl.style.left = `${Math.round(left)}px`;
      popEl.style.top = `${Math.round(top)}px`;
    };

    const hideHover = () => {
      cancelHide();
      activeAnchor = null;
      popEl.classList.remove("is-open");
    };

    const scheduleHide = (delay = 170) => {
      cancelHide();
      if (!setTo) {
        hideHover();
        return;
      }
      hideTimer = (win ? setTo.bind(win) : setTo)(() => {
        hideTimer = null;
        hideHover();
      }, delay);
    };

    const closeLightbox = () => {
      lbEl.classList.remove("is-open");
    };

    const openLightbox = (meta) => {
      if (!meta || !meta.dataUrl) return;
      hideHover();
      const label = meta.label || "附图预览";
      lbTitle.textContent = meta.sizeKb ? `${label} · ${meta.sizeKb} KB` : label;
      lbImg.src = meta.dataUrl;
      lbEl.classList.add("is-open");
    };

    const showHover = (anchorEl, meta) => {
      if (!anchorEl || !meta || !meta.dataUrl) return;
      if (lbEl.classList.contains("is-open")) return;
      cancelHide();
      activeAnchor = anchorEl;
      activeMeta = meta;
      popTitle.textContent = meta.label || "附图预览";
      if (popImg.src !== meta.dataUrl) {
        popImg.src = meta.dataUrl;
      }
      popEl.classList.add("is-open");
      positionHover();
    };

    popImg.addEventListener("load", positionHover);
    popEl.addEventListener("mouseenter", cancelHide);
    popEl.addEventListener("mouseleave", () => scheduleHide(140));
    popImg.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (activeMeta) openLightbox(activeMeta);
    });
    popExpandBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (activeMeta) openLightbox(activeMeta);
    });
    lbClose.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      closeLightbox();
    });
    lbEl.addEventListener("click", (ev) => {
      if (ev.target === lbEl) closeLightbox();
    });
    if (win && !doc._msImgEscBound) {
      doc._msImgEscBound = true;
      win.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && lbEl.isConnected && lbEl.classList.contains("is-open")) {
          ev.stopPropagation();
          closeLightbox();
        }
      });
    }

    const api = { popEl, lbEl, showHover, scheduleHide, hideHover, openLightbox, closeLightbox };
    doc._msImgOverlayApi = api;
    return api;
  }

  function bindInteractiveImageThumb(thumbEl, doc, hostWin, getMetaFn) {
    if (!thumbEl) return;
    thumbEl.addEventListener("mouseenter", () => {
      const meta = typeof getMetaFn === "function" ? getMetaFn() : null;
      if (!meta || !meta.dataUrl) return;
      const overlay = ensureImageOverlayWidgets(doc, hostWin);
      if (overlay) overlay.showHover(thumbEl, meta);
    });
    thumbEl.addEventListener("mouseleave", () => {
      const overlay = ensureImageOverlayWidgets(doc, hostWin);
      if (overlay) overlay.scheduleHide(170);
    });
    thumbEl.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const meta = typeof getMetaFn === "function" ? getMetaFn() : null;
      if (!meta || !meta.dataUrl) return;
      const overlay = ensureImageOverlayWidgets(doc, hostWin);
      if (overlay) overlay.openLightbox(meta);
    });
  }

  function buildMathMlNode(doc, ast) {
    if (!ast || !ast.tag) return null;
    const el = typeof doc.createElementNS === "function"
      ? doc.createElementNS(MATHML_NS, ast.tag)
      : doc.createElement(ast.tag);
    if (ast.attrs) {
      for (const [k, v] of Object.entries(ast.attrs)) {
        if (k.startsWith("_") || v == null) continue;
        el.setAttribute(k, String(v));
      }
    }
    if (typeof ast.text === "string") {
      el.textContent = ast.text;
    } else if (Array.isArray(ast.children)) {
      for (const child of ast.children) {
        const childEl = buildMathMlNode(doc, child);
        if (childEl) el.appendChild(childEl);
      }
    }
    return el;
  }

  function updateLiveThinkText(bodyEl, nextText) {
    if (!bodyEl) return;
    const str = String(nextText || "");
    const fc = bodyEl.firstChild;
    if (fc && fc.nodeType === 3 && bodyEl.childNodes.length === 1) {
      const cur = fc.data || "";
      if (cur === str) return;
      if (str.length > cur.length && str.startsWith(cur)) {
        fc.appendData(str.slice(cur.length));
      } else {
        fc.data = str;
      }
    } else {
      bodyEl.textContent = str;
    }
  }

  function bindThinkBodySmartScroll(bodyEl) {
    if (!bodyEl || bodyEl.dataset.msScrollBound) return;
    bodyEl.dataset.msScrollBound = "1";
    bodyEl.dataset.msThinkStick = "1";
    bodyEl.dataset.msThinkPointer = "0";
    const recomputeStick = () => {
      const dist = bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight;
      bodyEl.dataset.msThinkStick = dist <= 24 ? "1" : "0";
    };
    const onPointerStart = () => {
      bodyEl.dataset.msThinkPointer = "1";
      const d = bodyEl.ownerDocument;
      const onEnd = () => {
        bodyEl.dataset.msThinkPointer = "0";
        recomputeStick();
        if (d) {
          d.removeEventListener("pointerup", onEnd, true);
          d.removeEventListener("mouseup", onEnd, true);
          d.removeEventListener("pointercancel", onEnd, true);
        }
      };
      if (d) {
        d.addEventListener("pointerup", onEnd, true);
        d.addEventListener("mouseup", onEnd, true);
        d.addEventListener("pointercancel", onEnd, true);
      }
    };
    bodyEl.addEventListener("pointerdown", onPointerStart, { passive: true });
    bodyEl.addEventListener("mousedown", onPointerStart, { passive: true });
    bodyEl.addEventListener("wheel", (ev) => {
      if (ev && ev.deltaY < 0) {
        bodyEl.dataset.msThinkStick = "0";
      }
    }, { passive: true });
    bodyEl.addEventListener("scroll", () => {
      if (bodyEl.dataset.msThinkPointer === "1") return;
      recomputeStick();
    }, { passive: true });
  }

  function syncThinkBodyScroll(bodyEl, isOpen) {
    if (!bodyEl || !isOpen) return;
    if (bodyEl.dataset.msThinkPointer === "1") return;
    if (bodyEl.dataset.msThinkStick !== "0") {
      try { bodyEl.scrollTop = bodyEl.scrollHeight; } catch {}
    }
  }

  function createRenderedMathElement(doc, latex, copilotMod, { displayMode = false } = {}) {
    const wrap = createHtmlEl(doc, displayMode ? "div" : "span", displayMode ? "ms-cp-math-block" : "ms-cp-math-inline");
    try {
      if (copilotMod && typeof copilotMod.parseLatexToMathAst === "function") {
        const ast = copilotMod.parseLatexToMathAst(latex, { displayMode });
        const mathNode = buildMathMlNode(doc, ast);
        if (mathNode) {
          wrap.appendChild(mathNode);
          return wrap;
        }
      }
    } catch (err) {
      log(`MathML render fallback: ${err}`);
    }
    wrap.textContent = String(latex || "");
    return wrap;
  }

  function appendInlineMarkdownNodes(doc, parent, text, copilotMod, onCiteClick = null, depth = 0, onPaperCiteClick = null) {
    const tokens = copilotMod.tokenizeInlineMarkdown(text);
    for (const tok of tokens) {
      if (tok.type === "code") {
        parent.appendChild(createHtmlEl(doc, "code", "", tok.text));
      } else if (tok.type === "math_inline") {
        parent.appendChild(createRenderedMathElement(doc, tok.latex, copilotMod, { displayMode: Boolean(tok.display) }));
      } else if (tok.type === "strong") {
        const strongEl = createHtmlEl(doc, "strong");
        if (depth < 2 && /[$\[`【［]/.test(tok.text)) {
          appendInlineMarkdownNodes(doc, strongEl, tok.text, copilotMod, onCiteClick, depth + 1, onPaperCiteClick);
        } else {
          strongEl.textContent = tok.text;
        }
        parent.appendChild(strongEl);
      } else if (tok.type === "em") {
        const emEl = createHtmlEl(doc, "em");
        if (depth < 2 && /[$\[`【［]/.test(tok.text)) {
          appendInlineMarkdownNodes(doc, emEl, tok.text, copilotMod, onCiteClick, depth + 1, onPaperCiteClick);
        } else {
          emEl.textContent = tok.text;
        }
        parent.appendChild(emEl);
      } else if (tok.type === "paper_cite") {
        if (typeof onPaperCiteClick === "function" && tok.paperIndex > 0) {
          const btn = createHtmlEl(doc, "button", "ms-cp-cite ms-cp-cite-btn ms-mp-cite", tok.text);
          btn.type = "button";
          btn.title = tok.page > 0 ? `点击跳转到文献 ${tok.paperIndex} 第 ${tok.page} 页` : `点击定位到文献 ${tok.paperIndex}`;
          btn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            onPaperCiteClick(tok.paperIndex, tok.page || 0);
          });
          parent.appendChild(btn);
        } else {
          parent.appendChild(createHtmlEl(doc, "span", "ms-cp-cite", tok.text));
        }
      } else if (tok.type === "cite") {
        const pageNum = tok.page || (typeof copilotMod.parseCitationPage === "function" ? copilotMod.parseCitationPage(tok.text) : null);
        if (pageNum && typeof onCiteClick === "function") {
          const btn = createHtmlEl(doc, "button", "ms-cp-cite ms-cp-cite-btn", tok.text);
          btn.type = "button";
          btn.title = `点击跳转到 PDF 第 ${pageNum} 页`;
          btn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            onCiteClick(pageNum);
          });
          parent.appendChild(btn);
        } else {
          parent.appendChild(createHtmlEl(doc, "span", "ms-cp-cite", tok.text));
        }
      } else {
        const lines = String(tok.text || "").split("\n");
        lines.forEach((line, idx) => {
          if (idx > 0) parent.appendChild(createHtmlEl(doc, "br"));
          if (line) parent.appendChild(doc.createTextNode(line));
        });
      }
    }
  }

  function renderMarkdownToElement(doc, container, markdown, copilotMod, { onCiteClick = null, onPaperCiteClick = null } = {}) {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    const blocks = copilotMod.parseMarkdownBlocks(markdown || "");
    if (!blocks.length) {
      container.appendChild(createHtmlEl(doc, "p", "", "…"));
      return;
    }
    for (const blk of blocks) {
      if (blk.type === "hr") {
        container.appendChild(createHtmlEl(doc, "hr"));
      } else if (blk.type === "code") {
        const pre = createHtmlEl(doc, "pre");
        pre.appendChild(createHtmlEl(doc, "code", "", blk.text));
        container.appendChild(pre);
      } else if (blk.type === "math_block") {
        container.appendChild(createRenderedMathElement(doc, blk.latex, copilotMod, { displayMode: true }));
      } else if (blk.type === "heading") {
        const h = createHtmlEl(doc, "h4");
        appendInlineMarkdownNodes(doc, h, blk.text, copilotMod, onCiteClick, 0, onPaperCiteClick);
        container.appendChild(h);
      } else if (blk.type === "blockquote") {
        const bq = createHtmlEl(doc, "blockquote");
        const p = createHtmlEl(doc, "p");
        appendInlineMarkdownNodes(doc, p, blk.text, copilotMod, onCiteClick, 0, onPaperCiteClick);
        bq.appendChild(p);
        container.appendChild(bq);
      } else if (blk.type === "ul" || blk.type === "ol") {
        const list = createHtmlEl(doc, blk.type);
        if (blk.type === "ol" && blk.start > 1) list.start = blk.start;
        for (const itemText of blk.items) {
          const li = createHtmlEl(doc, "li");
          appendInlineMarkdownNodes(doc, li, itemText, copilotMod, onCiteClick, 0, onPaperCiteClick);
          list.appendChild(li);
        }
        container.appendChild(list);
      } else if (blk.type === "table") {
        const wrap = createHtmlEl(doc, "div", "ms-cp-table-wrap");
        const tbl = createHtmlEl(doc, "table", "ms-cp-table");
        const aligns = Array.isArray(blk.alignments) ? blk.alignments : [];
        const thead = createHtmlEl(doc, "thead");
        const headTr = createHtmlEl(doc, "tr");
        for (let ci = 0; ci < (blk.headers || []).length; ci += 1) {
          const th = createHtmlEl(doc, "th");
          if (aligns[ci] && aligns[ci] !== "left") th.style.textAlign = aligns[ci];
          appendInlineMarkdownNodes(doc, th, blk.headers[ci] || "", copilotMod, onCiteClick, 0, onPaperCiteClick);
          headTr.appendChild(th);
        }
        thead.appendChild(headTr);
        tbl.appendChild(thead);
        const tbody = createHtmlEl(doc, "tbody");
        for (const row of blk.rows || []) {
          const tr = createHtmlEl(doc, "tr");
          for (let ci = 0; ci < row.length; ci += 1) {
            const td = createHtmlEl(doc, "td");
            if (aligns[ci] && aligns[ci] !== "left") td.style.textAlign = aligns[ci];
            appendInlineMarkdownNodes(doc, td, row[ci] || "", copilotMod, onCiteClick, 0, onPaperCiteClick);
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);
        container.appendChild(wrap);
      } else {
        const p = createHtmlEl(doc, "p");
        appendInlineMarkdownNodes(doc, p, blk.text, copilotMod, onCiteClick, 0, onPaperCiteClick);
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

  function waiveXray(obj) {
    if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return obj;
    try {
      if (typeof Components !== "undefined" && Components.utils && typeof Components.utils.waiveXrays === "function") {
        return Components.utils.waiveXrays(obj);
      }
    } catch {}
    try {
      if (typeof Cu !== "undefined" && typeof Cu.waiveXrays === "function") {
        return Cu.waiveXrays(obj);
      }
    } catch {}
    try {
      if (obj.wrappedJSObject) return obj.wrappedJSObject;
    } catch {}
    return obj;
  }

  function cloneIntoContent(obj, targetWin) {
    if (!obj || typeof obj !== "object" || !targetWin) return obj;
    try {
      const cu = (typeof Cu !== "undefined" && Cu) || (typeof Components !== "undefined" && Components.utils);
      if (cu && typeof cu.cloneInto === "function") {
        return cu.cloneInto(obj, targetWin);
      }
    } catch {}
    return obj;
  }

  function clonePlainRect4(rawRect) {
    const r = waiveXray(rawRect);
    if (!r || typeof r.length !== "number" || r.length < 4) return null;
    const x1 = Number(r[0]);
    const y1 = Number(r[1]);
    const x2 = Number(r[2]);
    const y2 = Number(r[3]);
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return null;
    return [x1, y1, x2, y2];
  }

  function clonePlainZoteroChars(rawChars) {
    const arr = waiveXray(rawChars);
    if (!arr || typeof arr.length !== "number" || arr.length <= 0) return [];
    const out = [];
    for (let i = 0; i < arr.length; i += 1) {
      const ch = waiveXray(arr[i]);
      if (!ch) continue;
      out.push({
        c: typeof ch.c === "string" ? ch.c : "",
        rect: clonePlainRect4(ch.rect),
        inlineRect: clonePlainRect4(ch.inlineRect),
        spaceAfter: Boolean(ch.spaceAfter),
        lineBreakAfter: Boolean(ch.lineBreakAfter),
        paragraphBreakAfter: Boolean(ch.paragraphBreakAfter),
        ignorable: Boolean(ch.ignorable),
        rotation: Number(ch.rotation || 0) || 0,
      });
    }
    return out;
  }

  function clonePlainPdfTextItems(rawItems) {
    const arr = waiveXray(rawItems);
    if (!arr || typeof arr.length !== "number" || arr.length <= 0) return [];
    const out = [];
    for (let i = 0; i < arr.length; i += 1) {
      const it = waiveXray(arr[i]);
      if (!it || typeof it.str !== "string") continue;
      const rt = waiveXray(it.transform);
      let transform = null;
      if (rt && typeof rt.length === "number" && rt.length >= 6) {
        transform = [
          Number(rt[0]) || 0,
          Number(rt[1]) || 0,
          Number(rt[2]) || 0,
          Number(rt[3]) || 0,
          Number(rt[4]) || 0,
          Number(rt[5]) || 0,
        ];
      }
      out.push({
        str: String(it.str),
        width: Number(it.width || 0) || 0,
        height: Number(it.height || 0) || 0,
        hasEOL: Boolean(it.hasEOL),
        transform,
      });
    }
    return out;
  }

  function zoteroCharsToPlainText(chars) {
    if (!Array.isArray(chars) || !chars.length) return "";
    const parts = [];
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];
      if (!ch || ch.ignorable) continue;
      if (ch.c) parts.push(ch.c);
      if (ch.lineBreakAfter) {
        parts.push("\n");
      } else if (ch.spaceAfter) {
        parts.push(" ");
      }
      if (ch.paragraphBreakAfter) {
        parts.push("\n");
      }
    }
    let text = parts.join("");
    if (typeof text.normalize === "function") {
      try { text = text.normalize("NFKC"); } catch {}
    }
    return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function pdfTextItemsToPlainText(items) {
    if (!Array.isArray(items) || !items.length) return "";
    let out = "";
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!it || typeof it.str !== "string") continue;
      out += it.str;
      out += it.hasEOL ? "\n" : " ";
    }
    if (typeof out.normalize === "function") {
      try { out = out.normalize("NFKC"); } catch {}
    }
    return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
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

  const TOAST_STYLE_ID = "mingseek-toast-style";
  const TOAST_STACK_ID = "mingseek-toast-stack";

  function ensureToastContainer(hostWin) {
    if (!hostWin || !hostWin.document || !hostWin.document.documentElement) return null;
    const doc = hostWin.document;
    const rootEl = doc.documentElement;
    let style = doc.getElementById(TOAST_STYLE_ID);
    if (!style || !style.dataset || style.dataset.cssVersion !== TOAST_CSS_VERSION) {
      if (!style) {
        style = createHtmlEl(doc, "style");
        style.id = TOAST_STYLE_ID;
        (doc.head || rootEl).appendChild(style);
      }
      style.dataset.cssVersion = TOAST_CSS_VERSION;
      style.textContent = `
        #${TOAST_STACK_ID} {
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 2147483647;
          display: flex;
          flex-direction: column;
          gap: 10px;
          pointer-events: none;
          max-width: 360px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
        }
        .ms-toast-card {
          pointer-events: auto;
          min-width: 296px;
          max-width: 356px;
          padding: 11px 13px;
          border-radius: 10px;
          background: #ffffff;
          color: #1f2937;
          border: 1px solid rgba(15, 23, 42, 0.12);
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.06);
          display: flex;
          flex-direction: column;
          gap: 6px;
          box-sizing: border-box;
        }
        .ms-toast-head {
          display: flex;
          align-items: center;
          gap: 7px;
          width: 100%;
        }
        .ms-toast-icon {
          width: 16px;
          height: 16px;
          flex: 0 0 16px;
          display: block;
        }
        .ms-toast-title {
          flex: 1 1 auto;
          min-width: 0;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.35;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .ms-toast-close {
          appearance: none;
          border: none;
          background: transparent;
          color: inherit;
          opacity: 0.55;
          width: 20px;
          height: 20px;
          padding: 0;
          border-radius: 5px;
          font-size: 15px;
          line-height: 18px;
          cursor: pointer;
          flex: 0 0 20px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .ms-toast-close:hover {
          opacity: 1;
          background: rgba(128, 128, 128, 0.16);
        }
        .ms-toast-desc {
          font-size: 12px;
          line-height: 1.5;
          color: #4b5563;
          word-break: break-word;
        }
        .ms-toast-prog-wrap {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .ms-toast-prog-text {
          font-size: 12px;
          line-height: 1.45;
          color: #4b5563;
          word-break: break-word;
        }
        .ms-toast-prog-text.is-err {
          color: #dc2626;
        }
        .ms-toast-prog-track {
          width: 100%;
          height: 4px;
          border-radius: 999px;
          background: rgba(128, 128, 128, 0.18);
          overflow: hidden;
        }
        .ms-toast-prog-bar {
          height: 100%;
          width: 8%;
          border-radius: 999px;
          background: #2563eb;
          transition: width 180ms ease;
        }
        .ms-toast-prog-bar.is-done {
          background: #16a34a;
        }
        .ms-toast-prog-bar.is-err {
          background: #dc2626;
        }
        @media (prefers-color-scheme: dark) {
          .ms-toast-card {
            background: #1f2937;
            color: #f3f4f6;
            border-color: rgba(255, 255, 255, 0.14);
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
          }
          .ms-toast-desc, .ms-toast-prog-text {
            color: #d1d5db;
          }
          .ms-toast-prog-text.is-err {
            color: #f87171;
          }
        }
      `;
    }
    let stack = doc.getElementById(TOAST_STACK_ID);
    if (!stack) {
      stack = createHtmlEl(doc, "div");
      stack.id = TOAST_STACK_ID;
      rootEl.appendChild(stack);
    }
    return { doc, stack };
  }

  function isToastAlive(activeUi) {
    if (!activeUi || !activeUi.toast) return false;
    if (activeUi.toast._msClosed) return false;
    if (activeUi.toast._msCardEl && !activeUi.toast._msCardEl.isConnected) return false;
    return true;
  }

  function createProgressToast(headline, iconUrl, onClose = null) {
    const hostWin = getHostWindow();
    const mounted = ensureToastContainer(hostWin);
    if (!mounted) {
      // Fallback to native ProgressWindow only when no host window is available
      const fallback = new Zotero.ProgressWindow({ closeOnClick: true });
      fallback._msClosed = false;
      fallback.changeHeadline(headline);
      fallback.show();
      return fallback;
    }

    const { doc, stack } = mounted;
    const setTo = getWinGlobal("setTimeout", hostWin);
    const clearTo = getWinGlobal("clearTimeout", hostWin);

    const card = createHtmlEl(doc, "div", "ms-toast-card");
    const head = createHtmlEl(doc, "div", "ms-toast-head");
    if (iconUrl) {
      head.appendChild(createMingSeekLogoSvg(doc, 18, "ms-toast-icon"));
    }
    const titleEl = createHtmlEl(doc, "div", "ms-toast-title", String(headline || ""));
    const closeBtn = createHtmlEl(doc, "button", "ms-toast-close", "×");
    closeBtn.type = "button";
    closeBtn.title = "关闭提示";
    closeBtn.setAttribute("aria-label", "关闭");
    head.appendChild(titleEl);
    head.appendChild(closeBtn);
    card.appendChild(head);
    stack.appendChild(card);

    let closeTimer = null;
    let pendingMs = 0;
    let hovering = false;

    const api = {
      _msClosed: false,
      _msCardEl: card,
      changeHeadline(text) {
        titleEl.textContent = String(text || "");
      },
      addDescription(text) {
        if (api._msClosed) return;
        const desc = createHtmlEl(doc, "div", "ms-toast-desc", String(text || ""));
        card.appendChild(desc);
      },
      startCloseTimer(ms = 4000) {
        if (api._msClosed) return;
        pendingMs = Number(ms) || 4000;
        if (closeTimer && clearTo) {
          try { (hostWin ? clearTo.bind(hostWin) : clearTo)(closeTimer); } catch {}
          closeTimer = null;
        }
        if (hovering || !setTo) return;
        closeTimer = (hostWin ? setTo.bind(hostWin) : setTo)(() => {
          api.close();
        }, pendingMs);
      },
      close() {
        if (api._msClosed) return;
        api._msClosed = true;
        if (closeTimer && clearTo) {
          try { (hostWin ? clearTo.bind(hostWin) : clearTo)(closeTimer); } catch {}
          closeTimer = null;
        }
        try {
          if (card.parentNode) card.parentNode.removeChild(card);
        } catch {}
        if (typeof onClose === "function") {
          try { onClose(); } catch {}
        }
      },
      ItemProgress: function (_itemType, text) {
        const wrap = createHtmlEl(doc, "div", "ms-toast-prog-wrap");
        const txt = createHtmlEl(doc, "div", "ms-toast-prog-text", String(text || ""));
        const track = createHtmlEl(doc, "div", "ms-toast-prog-track");
        const bar = createHtmlEl(doc, "div", "ms-toast-prog-bar");
        track.appendChild(bar);
        wrap.appendChild(txt);
        wrap.appendChild(track);
        card.appendChild(wrap);

        this.setText = (nextText) => {
          txt.textContent = String(nextText || "");
        };
        this.setProgress = (pct) => {
          const val = Math.max(0, Math.min(100, Number(pct) || 0));
          bar.style.width = `${val}%`;
          if (val >= 100) {
            bar.classList.add("is-done");
          } else {
            bar.classList.remove("is-done");
          }
        };
        this.setError = () => {
          txt.classList.add("is-err");
          bar.classList.remove("is-done");
          bar.classList.add("is-err");
          bar.style.width = "100%";
        };
      },
    };

    closeBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      api.close();
    });
    card.addEventListener("mouseenter", () => {
      hovering = true;
      if (closeTimer && clearTo) {
        try { (hostWin ? clearTo.bind(hostWin) : clearTo)(closeTimer); } catch {}
        closeTimer = null;
      }
    });
    card.addEventListener("mouseleave", () => {
      hovering = false;
      if (pendingMs > 0 && !api._msClosed) {
        api.startCloseTimer(pendingMs);
      }
    });

    return api;
  }

  const BIRDSEYE_CSS_VERSION = "0.10.4-be-v3";

  function ensureBirdseyeCanvasStyles(doc) {
    if (!doc) return;
    const oldStyle = doc.getElementById("mingseek-birdseye-style");
    if (oldStyle && oldStyle.dataset && oldStyle.dataset.msVer === BIRDSEYE_CSS_VERSION) return;
    if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle);
    const st = createHtmlEl(doc, "style");
    st.id = "mingseek-birdseye-style";
    if (st.dataset) st.dataset.msVer = BIRDSEYE_CSS_VERSION;
    st.textContent = `
      .ms-be-root {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        min-height: 0;
        background: #f8fafc;
        color: #0f172a;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        position: relative;
        overflow: hidden;
      }
      .ms-be-topbar {
        flex: 0 0 auto;
        height: 46px;
        padding: 0 14px;
        background: rgba(255, 255, 255, 0.96);
        border-bottom: 1px solid #e2e8f0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        z-index: 20;
      }
      .ms-be-top-l {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .ms-be-title-btn {
        appearance: none;
        border: none;
        background: transparent;
        padding: 3px 6px;
        border-radius: 6px;
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
        cursor: pointer;
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 460px;
      }
      .ms-be-title-btn:hover {
        background: #eff6ff;
        color: #2563eb;
      }
      .ms-be-stat-pill {
        flex: 0 0 auto;
        font-size: 11px;
        font-weight: 600;
        color: #475569;
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        padding: 2px 8px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .ms-be-top-r {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 0 0 auto;
      }
      button.ms-be-btn {
        appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 29px;
        padding: 0 10px;
        border-radius: 7px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.14s, border-color 0.14s, color 0.14s;
      }
      button.ms-be-btn:hover:not(:disabled) {
        background: #f1f5f9;
        border-color: #94a3b8;
        color: #0f172a;
      }
      button.ms-be-btn:disabled {
        opacity: 0.52;
        cursor: default;
      }
      button.ms-be-btn.is-primary {
        border-color: transparent;
        background: #2563eb;
        color: #ffffff;
      }
      button.ms-be-btn.is-primary:hover:not(:disabled) {
        background: #1d4ed8;
        color: #ffffff;
      }
      button.ms-be-btn.is-danger {
        border-color: #fecaca;
        background: #fef2f2;
        color: #b91c1c;
      }
      button.ms-be-btn.is-ob {
        border-color: rgba(124, 58, 237, 0.42);
        background: rgba(124, 58, 237, 0.08);
        color: #6d28d9;
      }
      button.ms-be-btn.is-ob:hover:not(:disabled) {
        background: rgba(124, 58, 237, 0.16);
        color: #5b21b6;
      }
      button.ms-be-btn.is-done {
        border-color: #86efac;
        background: #f0fdf4;
        color: #15803d;
      }
      .ms-be-menu-wrap {
        position: relative;
      }
      .ms-be-menu {
        position: absolute;
        right: 0;
        top: 34px;
        width: 286px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.16);
        padding: 6px;
        z-index: 60;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
        box-sizing: border-box;
      }
      .ms-be-root button.ms-be-menu-item {
        appearance: none !important;
        -moz-appearance: none !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: flex-start !important;
        justify-content: flex-start !important;
        flex: 0 0 auto !important;
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        margin: 0 !important;
        padding: 8px 10px !important;
        box-sizing: border-box !important;
        border: none !important;
        background: transparent !important;
        border-radius: 7px !important;
        text-align: left !important;
        font-size: 12.5px !important;
        font-weight: 600 !important;
        line-height: 1.4 !important;
        color: #1e293b !important;
        white-space: normal !important;
        overflow: visible !important;
        cursor: pointer !important;
        gap: 3px !important;
      }
      .ms-be-root button.ms-be-menu-item:hover {
        background: #f5f3ff !important;
        color: #5b21b6 !important;
      }
      .ms-be-root button.ms-be-menu-item > span {
        display: block !important;
        font-size: 12.5px !important;
        font-weight: 600 !important;
        line-height: 1.35 !important;
        white-space: nowrap !important;
      }
      .ms-be-root button.ms-be-menu-item > small {
        display: block !important;
        font-size: 11px !important;
        line-height: 1.4 !important;
        color: #64748b !important;
        font-weight: 400 !important;
        white-space: normal !important;
        word-break: break-word !important;
      }
      .ms-be-stage {
        flex: 1 1 auto;
        min-height: 0;
        position: relative;
        overflow: hidden;
        background-color: #f8fafc;
        background-image: radial-gradient(#cbd5e1 1.1px, transparent 1.1px);
        background-size: 22px 22px;
        cursor: grab;
        user-select: none;
      }
      .ms-be-stage.is-panning,
      .ms-be-stage.is-dragging {
        cursor: grabbing;
      }
      .ms-be-stage.is-panning .ms-be-card,
      .ms-be-stage.is-panning .ms-be-meta,
      .ms-be-stage.is-panning .ms-be-concept,
      .ms-be-stage.is-panning .ms-be-group,
      .ms-be-stage.is-dragging .ms-be-card,
      .ms-be-stage.is-dragging .ms-be-meta,
      .ms-be-stage.is-dragging .ms-be-concept,
      .ms-be-stage.is-dragging .ms-be-group {
        transition: none !important;
        pointer-events: none !important;
      }
      .ms-be-hist-menu {
        position: absolute;
        left: 0;
        top: 34px;
        width: 340px;
        max-height: 400px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 11px;
        box-shadow: 0 14px 32px rgba(15, 23, 42, 0.18);
        padding: 8px;
        z-index: 65;
        display: flex;
        flex-direction: column;
        gap: 6px;
        box-sizing: border-box;
      }
      .ms-be-hist-search {
        width: 100%;
        height: 30px;
        padding: 0 9px;
        border: 1px solid #cbd5e1;
        border-radius: 7px;
        font-size: 12px;
        color: #0f172a;
        background: #f8fafc;
        box-sizing: border-box;
      }
      .ms-be-hist-list {
        overflow-y: auto;
        max-height: 330px;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .ms-be-hist-row {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 7px 8px;
        border-radius: 7px;
        cursor: pointer;
        border: 1px solid transparent;
      }
      .ms-be-hist-row:hover {
        background: #eff6ff;
        border-color: #bfdbfe;
      }
      .ms-be-hist-row.is-cur {
        background: #f5f3ff;
        border-color: #c4b5fd;
      }
      .ms-be-hist-main {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .ms-be-hist-title {
        font-size: 12px;
        font-weight: 600;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ms-be-hist-meta {
        font-size: 10.5px;
        color: #64748b;
      }
      .ms-be-root button.ms-be-hist-del {
        appearance: none !important;
        -moz-appearance: none !important;
        flex: 0 0 auto !important;
        width: 22px !important;
        height: 22px !important;
        min-height: 0 !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 6px !important;
        background: transparent !important;
        color: #94a3b8 !important;
        font-size: 13px !important;
        cursor: pointer !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .ms-be-root button.ms-be-hist-del:hover {
        background: #fee2e2 !important;
        color: #dc2626 !important;
      }
      .ms-be-world {
        position: absolute;
        left: 0;
        top: 0;
        transform-origin: 0 0;
        will-change: transform;
      }
      .ms-be-edges {
        position: absolute;
        left: 0;
        top: 0;
        overflow: visible;
        pointer-events: none;
        z-index: 2;
        transition: opacity 0.14s;
      }
      .ms-be-edges.is-hover-only {
        opacity: 0;
      }
      .ms-be-edges.has-focus {
        opacity: 0.22;
      }
      .ms-be-edges-hl {
        position: absolute;
        left: 0;
        top: 0;
        overflow: visible;
        pointer-events: none;
        z-index: 9;
      }
      .ms-be-edge-pill-bg {
        fill: rgba(255, 255, 255, 0.94);
        stroke: #c7d2fe;
        stroke-width: 1;
      }
      .ms-be-edges-hl .ms-be-edge-pill-bg {
        fill: #eef2ff;
        stroke: #6366f1;
        stroke-width: 1.25;
      }
      .ms-be-edge-pill-txt {
        fill: #4338ca;
        font-size: 11px;
        font-weight: 600;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      .ms-be-group {
        position: absolute;
        border-radius: 14px;
        border: 1.5px solid #cbd5e1;
        background: rgba(255, 255, 255, 0.65);
        z-index: 1;
        box-sizing: border-box;
      }
      .ms-be-group-hdr {
        position: absolute;
        left: 12px;
        top: -15px;
        padding: 4px 12px;
        border-radius: 8px;
        font-size: 12.5px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: 0.2px;
        box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14);
        cursor: grab;
        user-select: none;
        white-space: nowrap;
        max-width: 340px;
        overflow: hidden;
        text-overflow: ellipsis;
        z-index: 5;
      }
      .ms-be-group-hdr:active {
        cursor: grabbing;
      }
      .ms-be-meta,
      .ms-be-card,
      .ms-be-concept {
        position: absolute;
        box-sizing: border-box;
        border-radius: 11px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        box-shadow: 0 3px 12px rgba(15, 23, 42, 0.06);
        z-index: 4;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        transition: box-shadow 0.14s, border-color 0.14s;
      }
      .ms-be-meta:hover,
      .ms-be-card:hover,
      .ms-be-concept:hover {
        box-shadow: 0 8px 22px rgba(15, 23, 42, 0.11);
        border-color: #6366f1;
        z-index: 8;
      }
      .ms-be-card-title .ms-cp-math-inline math {
        font-size: 1em;
      }
      button.ms-be-zbtn.is-active {
        background: #eef2ff;
        color: #4f46e5;
      }
      .ms-be-meta {
        border: 1.5px solid #c4b5fd;
        background: linear-gradient(180deg, #faf5ff 0%, #ffffff 38%);
      }
      .ms-be-concept {
        border: 1.5px solid #fcd34d;
        background: linear-gradient(180deg, #fffbeb 0%, #ffffff 34%);
      }
      .ms-be-card-hdr {
        padding: 9px 12px 6px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: grab;
        user-select: none;
      }
      .ms-be-card-hdr:active {
        cursor: grabbing;
      }
      .ms-be-card-title {
        font-size: 13px;
        font-weight: 800;
        color: #0f172a;
        line-height: 1.35;
      }
      .ms-be-card-tag {
        flex: 0 0 auto;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 999px;
        background: #ede9fe;
        color: #6d28d9;
      }
      .ms-be-concept .ms-be-card-tag {
        background: #fef3c7;
        color: #b45309;
      }
      .ms-be-card-body {
        padding: 0 12px 8px;
        font-size: 12.2px;
        line-height: 1.6;
        color: #334155;
        overflow-y: auto;
        flex: 1 1 auto;
        user-select: text;
        cursor: text;
      }
      .ms-be-card-body p { margin: 0 0 5px; }
      .ms-be-card-body p:last-child { margin-bottom: 0; }
      .ms-be-card-body ul, .ms-be-card-body ol { margin: 3px 0 5px 16px; padding: 0; }
      .ms-be-card-body li { margin: 2px 0; }
      .ms-be-meta-kv {
        font-size: 11.5px;
        color: #475569;
        line-height: 1.5;
        margin-bottom: 5px;
      }
      .ms-be-meta-tldr {
        font-size: 12.2px;
        color: #1e293b;
        background: rgba(139, 92, 246, 0.06);
        border-left: 3px solid #8b5cf6;
        padding: 6px 9px;
        border-radius: 0 6px 6px 0;
        line-height: 1.55;
      }
      .ms-be-card-foot {
        flex: 0 0 auto;
        padding: 5px 10px 7px;
        border-top: 1px solid #f1f5f9;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        background: rgba(248, 250, 252, 0.72);
      }
      .ms-be-root button.ms-be-chip-btn {
        appearance: none !important;
        -moz-appearance: none !important;
        height: auto !important;
        min-height: 0 !important;
        margin: 0 !important;
        border: 1px solid #dbeafe !important;
        background: #eff6ff !important;
        color: #1d4ed8 !important;
        border-radius: 999px !important;
        padding: 3px 9px !important;
        font-size: 11px !important;
        line-height: 1.3 !important;
        font-weight: 700 !important;
        cursor: pointer !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 3px !important;
        transition: background 0.12s, color 0.12s;
      }
      .ms-be-root button.ms-be-chip-btn:hover {
        background: #2563eb !important;
        border-color: #2563eb !important;
        color: #ffffff !important;
      }
      .ms-be-root button.ms-be-chip-btn.is-ask {
        border-color: #e2e8f0 !important;
        background: #ffffff !important;
        color: #475569 !important;
        font-weight: 600 !important;
      }
      .ms-be-root button.ms-be-chip-btn.is-ask:hover {
        border-color: #93c5fd !important;
        background: #eff6ff !important;
        color: #1d4ed8 !important;
      }
      .ms-be-zoombar {
        position: absolute;
        right: 16px;
        bottom: 16px;
        z-index: 25;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 5px 8px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.97);
        border: 1px solid #cbd5e1;
        box-shadow: 0 6px 18px rgba(15, 23, 42, 0.12);
      }
      button.ms-be-zbtn {
        appearance: none;
        border: none;
        background: transparent;
        color: #334155;
        height: 26px;
        min-width: 26px;
        padding: 0 7px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      button.ms-be-zbtn:hover {
        background: #eff6ff;
        color: #2563eb;
      }
      .ms-be-zval {
        font-size: 11.5px;
        font-weight: 700;
        color: #475569;
        min-width: 42px;
        text-align: center;
      }
      .ms-be-center-card {
        position: absolute;
        left: 50%;
        top: 46%;
        transform: translate(-50%, -50%);
        width: min(500px, calc(100% - 40px));
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 16px;
        padding: 24px 26px;
        box-shadow: 0 18px 42px rgba(15, 23, 42, 0.12);
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 12px;
        z-index: 15;
      }
      .ms-be-center-card h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
        color: #0f172a;
      }
      .ms-be-center-card p {
        margin: 0;
        font-size: 12.5px;
        color: #475569;
        line-height: 1.6;
      }
      .ms-be-err {
        width: 100%;
        padding: 10px 12px;
        border-radius: 9px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
        font-size: 12px;
        text-align: left;
      }
      .ms-be-think {
        width: 100%;
        text-align: left;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        background: #f8fafc;
        overflow: hidden;
      }
      .ms-be-think-head {
        width: 100%;
        appearance: none;
        border: none;
        background: transparent;
        padding: 8px 11px;
        font-size: 12px;
        font-weight: 600;
        color: #334155;
        display: flex;
        align-items: center;
        gap: 7px;
        cursor: pointer;
      }
      .ms-be-think-body {
        display: none;
        max-height: 160px;
        overflow-y: auto;
        padding: 0 11px 10px;
        font-size: 11.5px;
        line-height: 1.55;
        color: #475569;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .ms-be-think.is-open .ms-be-think-body {
        display: block;
      }
      .ms-be-src-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 6px 0 8px;
      }
      button.ms-be-src-pill {
        appearance: none;
        -moz-appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 210px;
        padding: 3px 8px;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #1e293b;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: filter 0.12s;
      }
      button.ms-be-src-pill:hover {
        filter: brightness(0.95);
      }
      .ms-be-hist-tag {
        display: inline-block;
        margin-right: 5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: #ede9fe;
        color: #6d28d9;
        font-size: 10px;
        font-weight: 700;
        vertical-align: middle;
      }
      @media (prefers-color-scheme: dark) {
        .ms-be-root { background: #0f172a; color: #f1f5f9; }
        .ms-be-topbar { background: rgba(15, 23, 42, 0.96); border-bottom-color: #1e293b; }
        .ms-be-title-btn { color: #f1f5f9; }
        .ms-be-title-btn:hover { background: rgba(59, 130, 246, 0.2); color: #93c5fd; }
        .ms-be-stat-pill { background: #1e293b; border-color: #334155; color: #cbd5e1; }
        button.ms-be-btn { background: #1e293b; border-color: #334155; color: #e2e8f0; }
        button.ms-be-btn:hover:not(:disabled) { background: #334155; color: #ffffff; }
        .ms-be-menu { background: #1e293b; border-color: #334155; }
        .ms-be-root button.ms-be-menu-item { color: #e2e8f0 !important; }
        .ms-be-root button.ms-be-menu-item > small { color: #94a3b8 !important; }
        .ms-be-root button.ms-be-menu-item:hover { background: rgba(139, 92, 246, 0.24) !important; color: #ddd6fe !important; }
        .ms-be-stage { background-color: #0b1120; background-image: radial-gradient(#334155 1.1px, transparent 1.1px); }
        .ms-be-meta, .ms-be-card, .ms-be-concept { background: #1e293b; border-color: #334155; color: #f1f5f9; }
        .ms-be-card-title { color: #f8fafc; }
        .ms-be-card-body { color: #cbd5e1; }
        .ms-be-card-foot { background: rgba(15, 23, 42, 0.55); border-top-color: #334155; }
        .ms-be-zoombar { background: rgba(15, 23, 42, 0.96); border-color: #334155; }
        .ms-be-hist-menu { background: #1e293b; border-color: #334155; }
        .ms-be-hist-search { background: #0f172a; border-color: #334155; color: #f1f5f9; }
        .ms-be-hist-title { color: #f8fafc; }
        .ms-be-hist-row:hover { background: rgba(59, 130, 246, 0.18); border-color: rgba(96, 165, 250, 0.4); }
        .ms-be-hist-row.is-cur { background: rgba(139, 92, 246, 0.22); border-color: rgba(167, 139, 250, 0.45); }
        .ms-be-edge-pill-bg { fill: rgba(15, 23, 42, 0.94); stroke: #475569; }
        .ms-be-edges-hl .ms-be-edge-pill-bg { fill: #1e1b4b; stroke: #818cf8; }
        .ms-be-edge-pill-txt { fill: #c7d2fe; }
        button.ms-be-zbtn { color: #e2e8f0; }
        .ms-be-zval { color: #cbd5e1; }
        .ms-be-center-card { background: #1e293b; border-color: #334155; }
        .ms-be-center-card h3 { color: #f8fafc; }
        .ms-be-center-card p { color: #cbd5e1; }
        .ms-be-think { background: #0f172a; border-color: #334155; }
        .ms-be-think-head, .ms-be-think-body { color: #cbd5e1; }
      }
    `;
    (doc.head || doc.documentElement).appendChild(st);
  }

  class MingSeekPlugin {
    constructor({ id, version, rootURI, prefPaneID = "zotero-prefpane-mingseek", apiModule = null, copilotModule = null }) {
      this.id = id;
      this.version = version;
      this.rootURI = rootURI;
      this.prefPaneID = prefPaneID;
      this._apiModule = apiModule || globalScope.MingSeekApi;
      this._copilotModule = copilotModule || globalScope.MingSeekCopilot;
      this.iconUrl = "chrome://mingseek/content/icons/icon-16.svg";
      this.icon20Url = "chrome://mingseek/content/icons/icon-20.svg";
      this._pollTimer = null;
      this._pollWin = null;
      this._polling = false;
      this._activeToasts = new Map();
      this._injectedWindows = new Set();
      this._registeredMenuIDs = [];
      this._registeredPaneID = null;
      this._readerSelectionHandler = null;
      this._readerToolbarHandler = null;
      this._copilotSessions = new Map();
      this._fulltextCache = new Map();
      this._paneBindings = new Set();
      this._sidebarHosts = new Set();
      this._tabNotifierID = null;
      this._leftOutlineBindings = new Set();
      this._leftOutlineObservers = new Map();
      this._leftOutlineClickCleanups = new Map();
      this._multiPaperState = null;
      this._organizeState = null;
      this._lastOrganizeUndo = null;
      this._pdfHighlightHooks = new Map();
      this._annotationNotifierID = null;
      this._quotaCache = { data: null, fetchedAt: 0 };
      this._historyStore = { version: 1, papers: {} };
      this._historyLoaded = false;
      this._historyLoadPromise = null;
      this._historyWriteChain = Promise.resolve();
      this._prefRefreshers = new Set();
      this._localConfigureRegistered = false;
      this._protocolHandlerRegistered = false;
      this._shortcutCleanups = new Map();
      this._selectionFollowCleanups = new Map();
      this._readerKeyCleanups = new Map();
      this._altHeldState = { held: false, lastAltMouseUpAt: 0 };
      this._lastShortcutToggleAt = 0;
      this._birdseyeTabs = new Map();
      this._birdseyeBindings = new Set();
      this._multiBirdseyeSessions = new Map();
      this._activeRegionCropCleanups = new Set();
      this._activeRegionCropByDoc = new Map();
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
        toggleShortcut: (this._copilotModule && typeof this._copilotModule.normalizeShortcutSpec === "function")
          ? this._copilotModule.normalizeShortcutSpec(getPref("toggleShortcut", "Ctrl+/"))
          : String(getPref("toggleShortcut", "Ctrl+/") || "Ctrl+/"),
        altMultiSelect: Boolean(getPref("altMultiSelect", true)),
        obsidianVaultPath: String(getPref("obsidianVaultPath", "") || "").trim(),
        obsidianSubdir: String(getPref("obsidianSubdir", "MingSeek/文献鸟瞰") || "MingSeek/文献鸟瞰").trim(),
        obsidianAutoOpen: Boolean(getPref("obsidianAutoOpen", true)),
        birdseyeAttachCanvas: Boolean(getPref("birdseyeAttachCanvas", true)),
      };
    }

    createClient(overrideConfig = null, preferredWin = null) {
      const cfg = overrideConfig || this.getConfig();
      const win = getHostWindow(preferredWin);
      const rawFetch = getWinGlobal("fetch", win);
      const fetchImpl = rawFetch ? (win ? rawFetch.bind(win) : rawFetch) : null;
      const rawAtob = getWinGlobal("atob", win);
      const atobFn = rawAtob ? (win ? rawAtob.bind(win) : rawAtob) : null;
      const rawSetTo = getWinGlobal("setTimeout", win);
      const setTimeoutFn = rawSetTo ? (win ? rawSetTo.bind(win) : rawSetTo) : null;
      const rawClearTo = getWinGlobal("clearTimeout", win);
      const clearTimeoutFn = rawClearTo ? (win ? rawClearTo.bind(win) : rawClearTo) : null;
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
        AbortControllerCtor: getWinGlobal("AbortController", win),
        setTimeoutFn,
        clearTimeoutFn,
      });
    }

    initPreferences(prefWin) {
      try {
        const doc = prefWin.document;
        const byId = (id) => doc.getElementById(id);
        const serverUrlEl = byId("ms-server-url");
        if (!serverUrlEl) return;
        if (serverUrlEl.dataset.msBound === "1") {
          if (typeof serverUrlEl._msRefresh === "function") {
            void serverUrlEl._msRefresh();
          }
          return;
        }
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
        const quotaGridEl = byId("ms-quota-grid");
        const creditsValEl = byId("ms-pref-credits");
        const creditsSubEl = byId("ms-pref-credits-sub");
        const freeValEl = byId("ms-pref-free-chats");
        const freeSubEl = byId("ms-pref-free-sub");

        const setStatus = (message, tone = "") => {
          if (!statusEl) return;
          statusEl.textContent = message;
          statusEl.className = `ms-status${tone ? " " + tone : ""}`;
        };

        const formatInt = (n) => {
          const num = Number(n);
          if (!Number.isFinite(num)) return "—";
          try { return Math.round(num).toLocaleString("en-US"); } catch { return String(Math.round(num)); }
        };

        const renderPrefQuota = (usage, quota) => {
          if (!quotaGridEl) return;
          if (!usage && !quota) {
            quotaGridEl.className = "ms-quota-grid";
            return;
          }
          quotaGridEl.className = "ms-quota-grid is-visible";
          if (creditsValEl) {
            const avail = usage && typeof usage.available_credits === "number" ? usage.available_credits : null;
            creditsValEl.textContent = avail !== null ? `${formatInt(avail)} 积分` : "—";
          }
          if (creditsSubEl) {
            const gifted = usage && typeof usage.gifted_credits === "number" ? usage.gifted_credits : null;
            const recharged = usage && typeof usage.recharged_credits === "number" ? usage.recharged_credits : null;
            if (gifted !== null && recharged !== null) {
              creditsSubEl.textContent = `赠送 ${formatInt(gifted)} · 充值 ${formatInt(recharged)}`;
            } else {
              creditsSubEl.textContent = "与明识网页端共用积分额度";
            }
          }
          if (freeValEl) {
            const rem = quota && typeof quota.daily_free_chats_remaining === "number" ? quota.daily_free_chats_remaining : null;
            const tot = quota && typeof quota.daily_free_chats_total === "number" ? quota.daily_free_chats_total : 10;
            freeValEl.textContent = rem !== null ? `${rem} / ${tot} 次` : "—";
          }
          if (freeSubEl) {
            const cost = quota && typeof quota.chat_credits === "number" && quota.chat_credits > 0 ? quota.chat_credits : 10;
            freeSubEl.textContent = `每日 0 点刷新 · 超出后 ${cost} 积分/次`;
          }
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
        const handleTokenInput = () => {
          const rawVal = tokenEl.value.trim();
          const copilotMod = this._copilotModule;
          if (copilotMod && typeof copilotMod.parseOneClickConfigInput === "function") {
            const parsed = copilotMod.parseOneClickConfigInput(rawVal);
            if (parsed && parsed.isConfigCode) {
              if (parsed.serverUrl) {
                serverUrlEl.value = parsed.serverUrl;
                setPref("serverUrl", parsed.serverUrl);
              }
              tokenEl.value = parsed.apiToken;
              setPref("apiToken", parsed.apiToken);
              setStatus("已识别官网一键配置码，正在验证连接…");
              void testAndRefresh();
              return;
            }
          }
          setPref("apiToken", rawVal);
        };
        serverUrlEl.addEventListener("input", saveServerUrl);
        serverUrlEl.addEventListener("change", saveServerUrl);
        tokenEl.addEventListener("input", handleTokenInput);
        tokenEl.addEventListener("change", handleTokenInput);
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
            renderPrefQuota(null, null);
            setStatus("请先输入个人 API 密钥（msk_...）。", "is-err");
            return;
          }
          setStatus("正在连接明识服务器…");
          try {
            const client = this.createClient({ serverUrl, apiToken }, prefWin);
            const [info, quota] = await Promise.all([
              client.testConnection(),
              client.getCopilotQuota().catch(() => null),
            ]);
            const userLabel = info.user.display_name || info.user.email || "已登录用户";
            setStatus(`连接成功：${userLabel}`, "is-ok");
            renderPrefQuota(info.usage, quota);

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
            renderPrefQuota(null, null);
            setStatus(`连接失败：${err.message || String(err)}`, "is-err");
          }
        };

        const historySummaryEl = byId("ms-history-summary");
        const clearHistoryBtn = byId("ms-clear-history-btn");
        const refreshHistorySummary = async () => {
          await this._ensurePersistedHistoryLoaded();
          const paperKeys = Object.keys((this._historyStore && this._historyStore.papers) || {});
          let totalTurns = 0;
          for (const k of paperKeys) {
            const entry = this._historyStore.papers[k];
            if (entry && Array.isArray(entry.turns)) {
              totalTurns += Math.max(1, Math.floor(entry.turns.length / 2));
            }
          }
          if (historySummaryEl) {
            historySummaryEl.textContent = paperKeys.length
              ? `当前本机已保存 ${paperKeys.length} 篇论文、共 ${totalTurns} 轮 AI 研读记录（重启 Zotero 自动保留）。`
              : "当前暂无本地保存的 AI 研读记录；每篇论文的对话会自动落盘，重启 Zotero 后可无缝续聊。";
          }
          if (clearHistoryBtn) {
            clearHistoryBtn.disabled = paperKeys.length === 0;
          }
        };
        if (clearHistoryBtn) {
          clearHistoryBtn.addEventListener("click", async () => {
            clearHistoryBtn.disabled = true;
            try {
              await this._clearAllPersistedHistory();
              await refreshHistorySummary();
              setStatus("已清空全部本地 AI 研读历史记录。", "is-ok");
            } catch (err) {
              setStatus(`清空失败：${(err && err.message) || String(err)}`, "is-err");
            }
          });
        }

        // v0.8.5 Daily Productivity Trio settings (shortcut + Alt cross-page select + popup custom prompts)
        const shortcutSelEl = byId("ms-toggle-shortcut");
        const shortcutCustomEl = byId("ms-toggle-shortcut-custom");
        const shortcutHintEl = byId("ms-shortcut-hint");
        const altMultiEl = byId("ms-alt-multi-select");
        const popupPromptsBoxEl = byId("ms-popup-prompts-box");
        const popupPromptsHintEl = byId("ms-popup-prompts-hint");
        const copilotModRef = this._copilotModule;
        const isMacPref = this._isMacPlatform();

        const syncShortcutUi = () => {
          if (!shortcutSelEl) return;
          const curSpec = this.getConfig().toggleShortcut || "Ctrl+/";
          const presetIds = ["Ctrl+/", "Alt+M", "Ctrl+Shift+M", "Alt+A", "off"];
          if (presetIds.includes(curSpec)) {
            shortcutSelEl.value = curSpec;
            if (shortcutCustomEl) {
              shortcutCustomEl.className = "ms-shortcut-capture";
              shortcutCustomEl.value = "";
            }
          } else {
            shortcutSelEl.value = "__custom__";
            if (shortcutCustomEl) {
              shortcutCustomEl.className = "ms-shortcut-capture is-visible";
              shortcutCustomEl.value = curSpec;
            }
          }
          if (shortcutHintEl) {
            const lbl = copilotModRef && typeof copilotModRef.formatShortcutLabel === "function"
              ? copilotModRef.formatShortcutLabel(curSpec, { isMac: isMacPref })
              : curSpec;
            shortcutHintEl.textContent = curSpec === "off"
              ? "全局快捷键已禁用；随时可在此重新启用。"
              : `当前快捷键：${lbl}（在 Zotero 主界面和 PDF 阅读器内均可用）。`;
          }
        };

        const applyShortcutPref = (nextSpec) => {
          const clean = copilotModRef && typeof copilotModRef.normalizeShortcutSpec === "function"
            ? copilotModRef.normalizeShortcutSpec(nextSpec)
            : String(nextSpec || "Ctrl+/");
          setPref("toggleShortcut", clean);
          syncShortcutUi();
          this._refreshAllToolbarButtonTooltips();
        };

        if (shortcutSelEl) {
          shortcutSelEl.addEventListener("change", () => {
            const v = shortcutSelEl.value;
            if (v === "__custom__") {
              if (shortcutCustomEl) {
                shortcutCustomEl.className = "ms-shortcut-capture is-visible";
                shortcutCustomEl.focus();
              }
              return;
            }
            applyShortcutPref(v);
          });
        }
        if (shortcutCustomEl) {
          shortcutCustomEl.addEventListener("keydown", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (ev.key === "Escape") {
              syncShortcutUi();
              return;
            }
            const formatted = copilotModRef && typeof copilotModRef.formatKeyEventAsShortcut === "function"
              ? copilotModRef.formatKeyEventAsShortcut(ev)
              : "";
            if (!formatted) {
              if (shortcutHintEl) shortcutHintEl.textContent = "请按下包含 Ctrl / Alt / Cmd 的组合键（例如 Ctrl+Shift+K）。";
              return;
            }
            applyShortcutPref(formatted);
          });
        }
        if (altMultiEl) {
          altMultiEl.checked = Boolean(this.getConfig().altMultiSelect);
          altMultiEl.addEventListener("change", () => {
            setPref("altMultiSelect", Boolean(altMultiEl.checked));
          });
        }

        const renderPopupPromptsSetting = () => {
          if (!popupPromptsBoxEl) return;
          while (popupPromptsBoxEl.firstChild) popupPromptsBoxEl.removeChild(popupPromptsBoxEl.firstChild);
          const list = this.loadCustomPrompts();
          const maxCap = (copilotModRef && copilotModRef.MAX_POPUP_CUSTOM_PROMPTS) || 4;
          const activeCount = list.filter((p) => p && p.showInSelectionPopup).length;
          for (const qp of list) {
            const lblEl = doc.createElementNS(XHTML_NS, "label");
            lblEl.className = "ms-checkbox";
            const cb = doc.createElementNS(XHTML_NS, "input");
            cb.type = "checkbox";
            cb.checked = Boolean(qp.showInSelectionPopup);
            cb.disabled = !cb.checked && activeCount >= maxCap;
            cb.addEventListener("change", () => {
              if (copilotModRef && typeof copilotModRef.toggleCustomPromptInPopup === "function") {
                const res = copilotModRef.toggleCustomPromptInPopup(this.loadCustomPrompts(), qp.id, cb.checked, maxCap);
                this.saveCustomPrompts(res.list);
                if (res.capped && popupPromptsHintEl) {
                  popupPromptsHintEl.textContent = `划词浮窗最多挂载 ${maxCap} 个自定义指令，请先取消一个再勾选。`;
                }
              }
              renderPopupPromptsSetting();
              if (this._multiPaperState && typeof this._multiPaperState.render === "function") {
                try { this._multiPaperState.render(); } catch {}
              }
            });
            const sp = doc.createElementNS(XHTML_NS, "span");
            sp.textContent = qp.label;
            lblEl.appendChild(cb);
            lblEl.appendChild(sp);
            popupPromptsBoxEl.appendChild(lblEl);
          }
          if (popupPromptsHintEl) {
            popupPromptsHintEl.textContent = `已选 ${activeCount}/${maxCap} 个；勾选后在 PDF 划选文字弹出的明识浮窗中可直接一键触发。`;
          }
        };

        // v0.9.0 Optional Obsidian Vault settings for Bird's-Eye Canvas export
        const obVaultEl = byId("ms-obsidian-vault");
        const obBrowseEl = byId("ms-obsidian-browse");
        const obSubdirEl = byId("ms-obsidian-subdir");
        const obAutoOpenEl = byId("ms-obsidian-auto-open");
        const beAttachEl = byId("ms-birdseye-attach-canvas");
        const obHintEl = byId("ms-obsidian-hint");

        const syncObsidianUi = () => {
          const latest = this.getConfig();
          if (obVaultEl) obVaultEl.value = latest.obsidianVaultPath || "";
          if (obSubdirEl) obSubdirEl.value = latest.obsidianSubdir || "MingSeek/文献鸟瞰";
          if (obAutoOpenEl) obAutoOpenEl.checked = Boolean(latest.obsidianAutoOpen);
          if (beAttachEl) beAttachEl.checked = Boolean(latest.birdseyeAttachCanvas);
          if (obHintEl) {
            obHintEl.textContent = latest.obsidianVaultPath
              ? `已配置 Obsidian 仓库：${latest.obsidianVaultPath}（可一键导出 .canvas 画布或 .md 文档）`
              : "未配置 Obsidian 目录；仍可在 Zotero 原生「文献鸟瞰」页签中完整查看、拖拽与回跳原文。";
          }
        };

        if (obVaultEl) {
          obVaultEl.addEventListener("change", () => {
            setPref("obsidianVaultPath", String(obVaultEl.value || "").trim());
            syncObsidianUi();
          });
        }
        if (obSubdirEl) {
          obSubdirEl.addEventListener("change", () => {
            setPref("obsidianSubdir", String(obSubdirEl.value || "").trim() || "MingSeek/文献鸟瞰");
            syncObsidianUi();
          });
        }
        if (beAttachEl) {
          beAttachEl.addEventListener("change", () => {
            setPref("birdseyeAttachCanvas", Boolean(beAttachEl.checked));
          });
        }
        if (obAutoOpenEl) {
          obAutoOpenEl.addEventListener("change", () => {
            setPref("obsidianAutoOpen", Boolean(obAutoOpenEl.checked));
          });
        }
        if (obBrowseEl) {
          obBrowseEl.addEventListener("click", async () => {
            try {
              const FP = typeof Components !== "undefined" && Components.classes && Components.classes["@mozilla.org/filepicker;1"]
                ? Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker)
                : null;
              if (!FP) return;
              const modeGetFolder = Components.interfaces.nsIFilePicker.modeGetFolder;
              FP.init(prefWin.browsingContext || prefWin, "选择 Obsidian 仓库根目录（Vault）", modeGetFolder);
              const rv = await new Promise((resolve) => FP.open(resolve));
              if (rv === Components.interfaces.nsIFilePicker.returnOK && FP.file && FP.file.path) {
                setPref("obsidianVaultPath", String(FP.file.path).trim());
                syncObsidianUi();
              }
            } catch (fpErr) {
              if (obHintEl) obHintEl.textContent = `打开目录选择器失败，可手动粘贴路径：${fpErr}`;
            }
          });
        }

        syncShortcutUi();
        renderPopupPromptsSetting();
        syncObsidianUi();

        const syncFromPrefsAndTest = () => {
          const latest = this.getConfig();
          serverUrlEl.value = latest.serverUrl;
          tokenEl.value = latest.apiToken;
          syncShortcutUi();
          if (altMultiEl) altMultiEl.checked = Boolean(latest.altMultiSelect);
          renderPopupPromptsSetting();
          syncObsidianUi();
          void refreshHistorySummary();
          if (latest.apiToken) return testAndRefresh();
          return Promise.resolve();
        };
        serverUrlEl._msRefresh = syncFromPrefsAndTest;
        this._prefRefreshers.add(syncFromPrefsAndTest);
        prefWin.addEventListener("unload", () => {
          this._prefRefreshers.delete(syncFromPrefsAndTest);
        }, { once: true });

        byId("ms-test-btn").addEventListener("click", () => {
          void testAndRefresh();
        });
        byId("ms-open-web-btn").addEventListener("click", () => {
          const base = (serverUrlEl.value.trim() || "https://mingseek.com").replace(/\/+$/, "");
          Zotero.launchURL(`${base}/dashboard#zotero`);
        });

        void refreshHistorySummary();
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
      try {
        if (win.MozXULElement && typeof win.MozXULElement.insertFTLIfNeeded === "function") {
          win.MozXULElement.insertFTLIfNeeded("mingseek.ftl");
        }
      } catch (ftlErr) {
        log(`insertFTLIfNeeded skipped: ${ftlErr}`);
      }
      const doc = win.document;
      ensureCopilotStyles(doc);
      this._syncSidenavIconsInWindow(win);
      this._mountMainToolbarLogoButton(win);
      try {
        const setTo = getWinGlobal("setTimeout", win);
        if (setTo) {
          setTo.call(win, () => {
            try { this._mountMainToolbarLogoButton(win); this._syncSidenavIconsInWindow(win); } catch {}
          }, 350);
          setTo.call(win, () => {
            try { this._mountMainToolbarLogoButton(win); this._syncSidenavIconsInWindow(win); } catch {}
          }, 1200);
        }
      } catch {}
      this._cleanupStaleNoteAiTriggers(win);
      this._installWindowShortcuts(win);
      this._installSelectionFollowMonitor(win);
      this._injectedWindows.add(win);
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
      addItem("mingseek-open-copilot", "明识 AI 研读对话", (w) => this.openCopilotForSelectedItem(w, { view: "chat" }));
      addItem("mingseek-open-birdseye", "明识 AI 文献鸟瞰（交互画布）", (w) => this.runBirdseyeForSelectedItems(w));
      addItem("mingseek-open-multi-birdseye", "明识 AI 多篇对比鸟瞰（2–8 篇）", (w) => this.runMultiBirdseyeForSelectedItems(w));
      addItem("mingseek-open-outline", "明识 AI 大纲（章节摘要与跳转）", (w) => this.openCopilotForSelectedItem(w, { view: "outline", autoGenerateOutline: true }));
      addItem("mingseek-open-auto-annotate", "明识 AI 自动标注与评价", (w) => this.runAutoAnnotateForSelectedItems(w));
      addItem("mingseek-open-organize", "明识 AI 自动整理（打标签 / 智能归类）…", (w) => this.openOrganizePanelForSelectedItems(w));
      addItem("mingseek-open-batch-tasks", "明识 AI 批量任务（鸟瞰 / 大纲 / 标注 / 精读笔记）…", (w) => this.openBatchTaskPanelForSelectedItems(w));
      addItem("mingseek-open-multi-paper", "明识 AI 多文献对比与综述…", (w) => this.openMultiPaperStudioForSelectedItems(w));
      popup.addEventListener("popupshowing", () => {
        try {
          const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane();
          const sel = zp ? zp.getSelectedItems() : [];
          const mi = doc.getElementById("mingseek-open-multi-paper");
          if (mi) {
            mi.setAttribute("label", sel.length >= 2 ? `明识 AI 多文献对比与综述（已选 ${sel.length} 篇）` : "明识 AI 多文献对比与综述…");
          }
          const oi = doc.getElementById("mingseek-open-organize");
          if (oi) {
            oi.setAttribute("label", sel.length >= 2 ? `明识 AI 自动整理（已选 ${sel.length} 篇：打标签 / 归类）…` : "明识 AI 自动整理（打标签 / 智能归类）…");
          }
          const bi = doc.getElementById("mingseek-open-batch-tasks");
          if (bi) {
            bi.setAttribute("label", sel.length >= 2 ? `明识 AI 批量任务（已选 ${sel.length} 篇）…` : "明识 AI 批量任务（大纲 / 标注 / 精读笔记）…");
          }
          const bei = doc.getElementById("mingseek-open-birdseye");
          if (bei) {
            if (sel.length >= 2) {
              bei.setAttribute("label", `明识 AI 文献鸟瞰画布（批量 ${sel.length} 篇）…`);
            } else if (sel.length === 1) {
              const tBe = this._resolveCanonicalTarget(sel[0]);
              const hasBe = Boolean(tBe && this._hasExistingPaperResult(tBe.canonicalItem, tBe.canonicalKey, "birdseye"));
              bei.setAttribute("label", hasBe ? "打开已有文献鸟瞰（画布）" : "明识 AI 文献鸟瞰（交互画布）");
            } else {
              bei.setAttribute("label", "明识 AI 文献鸟瞰（交互画布）");
            }
          }
          const mbei = doc.getElementById("mingseek-open-multi-birdseye");
          if (mbei) {
            if (sel.length >= 2 && sel.length <= 8) {
              mbei.setAttribute("label", `明识 AI 多篇对比鸟瞰（已选 ${sel.length} 篇）`);
            } else if (sel.length > 8) {
              mbei.setAttribute("label", "明识 AI 多篇对比鸟瞰（前 8 篇）");
            } else {
              mbei.setAttribute("label", "明识 AI 多篇对比鸟瞰（2–8 篇）");
            }
          }
          const ai = doc.getElementById("mingseek-open-auto-annotate");
          if (ai) {
            ai.setAttribute("label", sel.length >= 2 ? `明识 AI 自动标注与评价（批量 ${sel.length} 篇）…` : "明识 AI 自动标注与评价");
          }
        } catch {}
      });

      popup.appendChild(doc.createXULElement("menuseparator"));
      addItem("mingseek-open-web", "打开明识网页端（历史与积分）", () => this.openWebDashboard());
      addItem("mingseek-open-prefs", "明识翻译设置…", (w) => this.openPreferences(w));

      menu.appendChild(popup);
      itemMenu.appendChild(menu);

      // Also expose collection-level right-click entry for one-click folder literature review
      try {
        const colMenu = doc.getElementById("zotero-collectionmenu");
        if (colMenu && !doc.getElementById("mingseek-collection-multi-item")) {
          const cmi = doc.createXULElement("menuitem");
          cmi.id = "mingseek-collection-multi-item";
          cmi.setAttribute("label", "明识 AI 综述本分类文献…");
          cmi.setAttribute("class", "menuitem-iconic");
          cmi.setAttribute("image", this.iconUrl);
          cmi.addEventListener("command", () => {
            void this.openMultiPaperStudioForSelectedCollection(win);
          });
          colMenu.appendChild(cmi);
        }
        if (colMenu && !doc.getElementById("mingseek-collection-batch-item")) {
          const cbmi = doc.createXULElement("menuitem");
          cbmi.id = "mingseek-collection-batch-item";
          cbmi.setAttribute("label", "明识 AI 批量处理本分类文献…");
          cbmi.setAttribute("class", "menuitem-iconic");
          cbmi.setAttribute("image", this.iconUrl);
          cbmi.addEventListener("command", () => {
            void this.openBatchTaskPanelForSelectedCollection(win);
          });
          colMenu.appendChild(cbmi);
        }
        if (colMenu && !doc.getElementById("mingseek-collection-organize-item")) {
          const comi = doc.createXULElement("menuitem");
          comi.id = "mingseek-collection-organize-item";
          comi.setAttribute("label", "明识 AI 自动整理本分类文献（打标签 / 归类）…");
          comi.setAttribute("class", "menuitem-iconic");
          comi.setAttribute("image", this.iconUrl);
          comi.addEventListener("command", () => {
            void this.openOrganizePanelForSelectedCollection(win);
          });
          colMenu.appendChild(comi);
        }
      } catch (colErr) {
        log(`collection menu inject skipped: ${colErr}`);
      }

      this._injectedWindows.add(win);
    }

    _syncSidenavIconsInWindow(win) {
      if (!win || !win.document) return;
      const doc = win.document;
      try {
        const btns = doc.querySelectorAll('item-pane-sidenav .btn[data-pane*="mingseek"]');
        for (const btn of btns) {
          btn.style.setProperty("--custom-sidenav-icon-light", `url('${this.icon20Url}')`);
          btn.style.setProperty("--custom-sidenav-icon-dark", `url('${this.icon20Url}')`);
          btn.style.backgroundImage = `url('${this.icon20Url}')`;
          btn.style.backgroundSize = "20px 20px";
          btn.style.backgroundPosition = "center";
          btn.style.backgroundRepeat = "no-repeat";
        }
        const sections = doc.querySelectorAll('item-pane-custom-section[data-pane*="mingseek"]');
        for (const sec of sections) {
          sec.style.setProperty("--custom-section-icon-light", `url('${this.iconUrl}')`);
          sec.style.setProperty("--custom-section-icon-dark", `url('${this.iconUrl}')`);
        }
      } catch {}
    }

    detachFromWindow(win) {
      if (!win || !win.document) return;
      try {
        const tbBtns = win.document.querySelectorAll(".mingseek-toolbar-ai-btn, #mingseek-toolbar-ai-btn");
        for (const b of tbBtns) {
          if (b && b.parentNode) b.parentNode.removeChild(b);
        }
      } catch {}
      for (const id of ["mingseek-toolbar-ai-btn", "mingseek-itemmenu", "mingseek-collection-multi-item", "mingseek-collection-batch-item", "mingseek-collection-organize-item", SIDE_DOCK_SHELL_ID, ORGANIZE_PANEL_ID, ORGANIZE_STYLE_ID, BATCH_PANEL_ID, BATCH_STYLE_ID, MULTI_STUDIO_BACKDROP_ID, MULTI_STUDIO_ROOT_ID, MULTI_STUDIO_STYLE_ID, COPILOT_STYLE_ID, TOAST_STACK_ID, TOAST_STYLE_ID, IMG_HOVER_POP_ID, IMG_LIGHTBOX_ID]) {
        const el = win.document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      }
      this._uninstallWindowShortcuts(win);
      this._uninstallSelectionFollowMonitor(win);
      this._injectedWindows.delete(win);
    }

    _isMacPlatform() {
      try {
        if (typeof Zotero !== "undefined" && typeof Zotero.isMac === "boolean") return Zotero.isMac;
        const nav = getWinGlobal("navigator");
        if (nav && typeof nav.platform === "string" && /Mac/i.test(nav.platform)) return true;
      } catch {}
      return false;
    }

    _getToggleShortcutTip() {
      const copilotMod = this._copilotModule;
      const spec = this.getConfig().toggleShortcut;
      if (!spec || spec === "off") return "";
      const lbl = copilotMod && typeof copilotMod.formatShortcutLabel === "function"
        ? copilotMod.formatShortcutLabel(spec, { isMac: this._isMacPlatform() })
        : spec;
      return lbl ? `（${lbl}）` : "";
    }

    _refreshAllToolbarButtonTooltips() {
      const tipSuffix = this._getToggleShortcutTip();
      const mainTip = `明识 AI 工作台${tipSuffix}（点击呼出 / 隐藏 · 单篇 / 多文献 / 分类快筛 / 通用对话）`;
      const readerTip = `明识 AI 研读${tipSuffix}（点击展开右侧对话）`;
      try {
        for (const win of this._injectedWindows) {
          const doc = win && win.document;
          if (!doc) continue;
          const btns = doc.querySelectorAll(".mingseek-toolbar-ai-btn, #mingseek-toolbar-ai-btn");
          for (const b of btns) {
            b.setAttribute("tooltiptext", mainTip);
            b.setAttribute("title", mainTip);
          }
        }
      } catch {}
      try {
        const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
        for (const r of readers) {
          const rDoc = r && r._iframeWindow && r._iframeWindow.document;
          const rBtn = rDoc && rDoc.getElementById("mingseek-reader-toolbar-ai-btn");
          if (rBtn) rBtn.title = readerTip;
        }
      } catch {}
    }

    _bindKeyHooksOnTarget(target, hostWin) {
      if (!target || typeof target.addEventListener !== "function") return null;
      const onKeyDown = (ev) => {
        try {
          if (ev && (ev.key === "Alt" || ev.altKey)) {
            this._altHeldState.held = true;
          }
          const copilotMod = this._copilotModule;
          const spec = this.getConfig().toggleShortcut;
          if (!copilotMod || typeof copilotMod.matchesShortcutEvent !== "function" || !spec || spec === "off") {
            return;
          }
          if (ev && ev.target && ev.target.id === "ms-toggle-shortcut-custom") {
            return;
          }
          if (copilotMod.matchesShortcutEvent(ev, spec, { isMac: this._isMacPlatform() })) {
            ev.preventDefault();
            ev.stopPropagation();
            const nowTs = Date.now();
            if (nowTs - (this._lastShortcutToggleAt || 0) < 160) return;
            this._lastShortcutToggleAt = nowTs;
            void this.toggleUnifiedWorkspace(hostWin || getHostWindow(), { fromShortcut: true });
          }
        } catch {}
      };
      const onKeyUp = (ev) => {
        try {
          if (ev && (ev.key === "Alt" || !ev.altKey)) {
            this._altHeldState.held = false;
          }
        } catch {}
      };
      const onPointerUp = (ev) => {
        try {
          if (ev && ev.altKey) {
            this._altHeldState.lastAltMouseUpAt = Date.now();
          }
        } catch {}
      };
      const onBlur = () => {
        this._altHeldState.held = false;
      };
      target.addEventListener("keydown", onKeyDown, true);
      target.addEventListener("keyup", onKeyUp, true);
      target.addEventListener("mouseup", onPointerUp, true);
      target.addEventListener("pointerup", onPointerUp, true);
      target.addEventListener("blur", onBlur, false);
      return () => {
        try { target.removeEventListener("keydown", onKeyDown, true); } catch {}
        try { target.removeEventListener("keyup", onKeyUp, true); } catch {}
        try { target.removeEventListener("mouseup", onPointerUp, true); } catch {}
        try { target.removeEventListener("pointerup", onPointerUp, true); } catch {}
        try { target.removeEventListener("blur", onBlur, false); } catch {}
      };
    }

    _installWindowShortcuts(win) {
      if (!win) return;
      if (this._shortcutCleanups.has(win)) return;
      const keyCleanup = this._bindKeyHooksOnTarget(win, win);

      // v0.9.2 Intercept double-click / Enter on [明识鸟瞰] .canvas child attachments in Zotero item tree
      const tryOpenSelectedBirdseyeAttachment = (ev) => {
        try {
          const tgt = ev && ev.target;
          const inTree = Boolean(
            tgt && typeof tgt.closest === "function"
            && tgt.closest("#zotero-items-tree, .virtualized-table, .item-tree")
          );
          if (!inTree) return false;
          const zp = (win && win.ZoteroPane) || (Zotero.getActiveZoteroPane && Zotero.getActiveZoteroPane());
          const sel = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
          if (sel.length !== 1 || !this._isBirdseyeCanvasAttachment(sel[0])) return false;
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          void this.openBirdseyeCanvasForItem(sel[0], { hostWin: win, autoGenerate: false });
          return true;
        } catch {
          return false;
        }
      };
      const onTreeDblClick = (ev) => {
        if (ev && ev.button === 0) tryOpenSelectedBirdseyeAttachment(ev);
      };
      const onTreeKeyDown = (ev) => {
        if (ev && ev.key === "Enter" && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey) {
          tryOpenSelectedBirdseyeAttachment(ev);
        }
      };
      try {
        win.addEventListener("dblclick", onTreeDblClick, true);
        win.addEventListener("keydown", onTreeKeyDown, true);
      } catch {}

      this._shortcutCleanups.set(win, () => {
        try { if (typeof keyCleanup === "function") keyCleanup(); } catch {}
        try { win.removeEventListener("dblclick", onTreeDblClick, true); } catch {}
        try { win.removeEventListener("keydown", onTreeKeyDown, true); } catch {}
      });
    }

    _uninstallWindowShortcuts(win) {
      if (!win || !this._shortcutCleanups.has(win)) return;
      const fn = this._shortcutCleanups.get(win);
      this._shortcutCleanups.delete(win);
      try { if (typeof fn === "function") fn(); } catch {}
    }

    _installReaderKeyHooks(reader, rDoc) {
      if (!reader || !rDoc) return;
      const hostWin = (reader && reader._window) || getHostWindow();
      const bindOne = (keyTarget) => {
        if (!keyTarget || this._readerKeyCleanups.has(keyTarget)) return;
        const cleanup = this._bindKeyHooksOnTarget(keyTarget, hostWin);
        if (cleanup) {
          this._readerKeyCleanups.set(keyTarget, cleanup);
          try {
            if (typeof keyTarget.addEventListener === "function") {
              keyTarget.addEventListener("unload", () => {
                const fn = this._readerKeyCleanups.get(keyTarget);
                this._readerKeyCleanups.delete(keyTarget);
                try { if (typeof fn === "function") fn(); } catch {}
              }, { once: true });
            }
          } catch {}
        }
      };
      bindOne(rDoc);
      const bindPdfViews = () => {
        try {
          for (const pvWin of this._getReaderPdfViewWindows(reader)) {
            bindOne(pvWin);
          }
        } catch {}
      };
      bindPdfViews();
      try {
        const setTo = getWinGlobal("setTimeout", hostWin);
        if (setTo) {
          (hostWin ? setTo.bind(hostWin) : setTo)(bindPdfViews, 450);
          (hostWin ? setTo.bind(hostWin) : setTo)(bindPdfViews, 1500);
        }
      } catch {}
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

    async translateSelectedItems(win, overrideAttachMode = null, explicitItems = null) {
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
      const selectedItems = Array.isArray(explicitItems) && explicitItems.length
        ? explicitItems
        : (zoteroPane ? zoteroPane.getSelectedItems() : []);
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
                  onCommand: (_ev, ctx) => void this.openCopilotForSelectedItem(ctx?.window || getHostWindow(), { view: "chat" }),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 文献鸟瞰（交互画布）",
                  onCommand: (_ev, ctx) => void this.runBirdseyeForSelectedItems(ctx?.window || getHostWindow()),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 多篇对比鸟瞰（2–8 篇）",
                  onCommand: (_ev, ctx) => void this.runMultiBirdseyeForSelectedItems(ctx?.window || getHostWindow()),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 大纲（章节摘要与跳转）",
                  onCommand: (_ev, ctx) => void this.openCopilotForSelectedItem(ctx?.window || getHostWindow(), { view: "outline", autoGenerateOutline: true }),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 自动标注与评价",
                  onCommand: (_ev, ctx) => void this.runAutoAnnotateForSelectedItems(ctx?.window || getHostWindow()),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 自动整理（打标签 / 智能归类）…",
                  onCommand: (_ev, ctx) => void this.openOrganizePanelForSelectedItems(ctx?.window || getHostWindow()),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 批量任务（大纲 / 标注 / 精读笔记）…",
                  onCommand: (_ev, ctx) => void this.openBatchTaskPanelForSelectedItems(ctx?.window || getHostWindow()),
                },
                {
                  menuType: "menuitem",
                  label: "明识 AI 多文献对比与综述…",
                  onCommand: (_ev, ctx) => void this.openMultiPaperStudioForSelectedItems(ctx?.window || getHostWindow()),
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
        try {
          const colRegID = Zotero.MenuManager.registerMenu({
            menuID: "mingseek-collection-organize-mm",
            pluginID: this.id,
            target: "main/library/collection",
            menus: [
              {
                menuType: "menuitem",
                label: "明识 AI 自动整理本分类文献（打标签 / 归类）…",
                icon: this.iconUrl,
                onCommand: (_ev, ctx) => void this.openOrganizePanelForSelectedCollection(ctx?.window || getHostWindow()),
              },
            ],
          });
          if (colRegID) this._registeredMenuIDs.push(colRegID);
        } catch {}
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

    _getHistoryFilePath(preferredWin = null) {
      try {
        const PathUtilsRef = getWinGlobal("PathUtils", preferredWin);
        const dataDir = Zotero.DataDirectory && Zotero.DataDirectory.dir;
        if (PathUtilsRef && typeof PathUtilsRef.join === "function" && dataDir) {
          return PathUtilsRef.join(dataDir, "mingseek-copilot-history.json");
        }
      } catch {
        // ignore
      }
      return "";
    }

    async _ensurePersistedHistoryLoaded() {
      if (this._historyLoaded) return this._historyStore;
      if (this._historyLoadPromise) return this._historyLoadPromise;
      const copilotMod = this._copilotModule;
      this._historyLoadPromise = (async () => {
        let raw = "";
        const filePath = this._getHistoryFilePath();
        const IOUtilsRef = getWinGlobal("IOUtils");
        if (filePath && IOUtilsRef && typeof IOUtilsRef.readUTF8 === "function") {
          try {
            const exists = typeof IOUtilsRef.exists === "function" ? await IOUtilsRef.exists(filePath) : true;
            if (exists) {
              raw = await IOUtilsRef.readUTF8(filePath);
            }
          } catch (err) {
            log(`Read persisted copilot history file failed: ${err}`);
          }
        }
        if (!raw) {
          try {
            raw = String(getPref("copilotHistoryJson", "") || "");
          } catch {
            raw = "";
          }
        }
        if (copilotMod && typeof copilotMod.parsePersistedHistoryStore === "function") {
          this._historyStore = copilotMod.parsePersistedHistoryStore(raw);
        }
        this._historyLoaded = true;
        // Hydrate any already-open empty sessions after async cold-start load
        for (const [canonicalKey, sess] of this._copilotSessions.entries()) {
          const saved = this._historyStore && this._historyStore.papers && this._historyStore.papers[canonicalKey];
          if (!saved || !sess) continue;
          let changed = false;
          if (Array.isArray(saved.turns) && saved.turns.length && !sess.streaming && (!sess.turns || !sess.turns.length)) {
            sess.turns = saved.turns.map((t) => ({ ...t }));
            sess.restoredFromHistory = true;
            changed = true;
          }
          if (saved.outline && !sess.outline && !sess.outlineStreaming) {
            sess.outline = saved.outline;
            changed = true;
          }
          if (saved.autoAnnotations && !sess.autoAnnotations && !sess.autoAnnotateStreaming) {
            sess.autoAnnotations = saved.autoAnnotations;
            changed = true;
          }
          if (changed) this._notifyPanesForCanonicalKey(canonicalKey);
        }
        return this._historyStore;
      })();
      try {
        return await this._historyLoadPromise;
      } finally {
        this._historyLoadPromise = null;
      }
    }

    _schedulePersistHistoryWrite() {
      const copilotMod = this._copilotModule;
      const serialized = copilotMod && typeof copilotMod.serializePersistedHistoryStore === "function"
        ? copilotMod.serializePersistedHistoryStore(this._historyStore)
        : JSON.stringify(this._historyStore || { version: 1, papers: {} });
      this._historyWriteChain = this._historyWriteChain.then(async () => {
        const filePath = this._getHistoryFilePath();
        const IOUtilsRef = getWinGlobal("IOUtils");
        if (filePath && IOUtilsRef && typeof IOUtilsRef.writeUTF8 === "function") {
          try {
            await IOUtilsRef.writeUTF8(filePath, serialized);
            return;
          } catch (err) {
            log(`Write persisted copilot history file failed: ${err}`);
          }
        }
        // Fallback to prefs only when file IO is unavailable (bounded to 150 KB)
        if (serialized.length <= 150000) {
          try { setPref("copilotHistoryJson", serialized); } catch {}
        }
      });
      return this._historyWriteChain;
    }

    _persistPaperHistory(canonicalKey, session) {
      const copilotMod = this._copilotModule;
      if (!canonicalKey || !session || !copilotMod || typeof copilotMod.upsertPersistedPaperHistory !== "function") {
        return;
      }
      const title = (session.contextInfo && session.contextInfo.title) || "";
      this._historyStore = copilotMod.upsertPersistedPaperHistory(this._historyStore, canonicalKey, {
        title,
        turns: session.turns || [],
        outline: session.outline || null,
        autoAnnotations: session.autoAnnotations || null,
        birdseye: session.birdseye || null,
        now: Date.now(),
      });
      if (!session.turns || !session.turns.length) {
        session.restoredFromHistory = false;
      }
      void this._schedulePersistHistoryWrite();
    }

    async _clearAllPersistedHistory() {
      await this._ensurePersistedHistoryLoaded();
      this._historyStore = { version: 1, papers: {} };
      for (const [canonicalKey, sess] of this._copilotSessions.entries()) {
        if (sess && !sess.streaming && !sess.outlineStreaming && !sess.birdseyeStreaming && ((Array.isArray(sess.turns) && sess.turns.length) || sess.outline || sess.birdseye)) {
          sess.turns = [];
          sess.outline = null;
          sess.birdseye = null;
          sess.restoredFromHistory = false;
          this._notifyPanesForCanonicalKey(canonicalKey);
        }
      }
      await this._schedulePersistHistoryWrite();
    }

    async _applyOneClickConfig({ serverUrl = "", apiToken = "", source = "web", hostWin = null } = {}) {
      const copilotMod = this._copilotModule;
      const cleanToken = String(apiToken || "").trim();
      const cleanServer = (String(serverUrl || "").trim() || this.getConfig().serverUrl || "https://mingseek.com").replace(/\/+$/, "");
      if (!copilotMod || !copilotMod.isValidMingSeekToken(cleanToken)) {
        throw new Error("无效的明识 API 密钥格式");
      }
      if (!copilotMod.isValidMingSeekServerUrl(cleanServer)) {
        throw new Error("无效的服务地址");
      }
      setPref("serverUrl", cleanServer);
      setPref("apiToken", cleanToken);
      this._quotaCache = { data: null, fetchedAt: 0 };

      const win = getHostWindow(hostWin);
      let userLabel = "已登录用户";
      let availableCredits = null;
      try {
        const client = this.createClient({ serverUrl: cleanServer, apiToken: cleanToken }, win);
        const [info, quota] = await Promise.all([
          client.testConnection(),
          client.getCopilotQuota().catch(() => null),
        ]);
        userLabel = (info && info.user && (info.user.display_name || info.user.email)) || "已登录用户";
        availableCredits = info && info.usage && typeof info.usage.available_credits === "number"
          ? info.usage.available_credits
          : null;
        if (quota) {
          this._quotaCache = {
            data: {
              ...quota,
              available_credits: availableCredits,
            },
            fetchedAt: Date.now(),
          };
        }
      } catch (err) {
        log(`One-click config verification failed (${source}): ${err}`);
        throw new Error(`密钥已保存，但连通测试失败：${(err && err.message) || String(err)}`);
      }

      // Refresh any open preference panes & AI reading sidebars immediately
      for (const fn of [...this._prefRefreshers]) {
        try { void fn(); } catch {}
      }
      for (const b of [...this._paneBindings]) {
        try {
          if (b && b.body && b.body.isConnected && typeof b.syncUi === "function") {
            b.syncUi();
          }
        } catch {}
      }
      if (this._multiPaperState && this._multiPaperState.visible && typeof this._multiPaperState.render === "function") {
        try { this._multiPaperState.render(); } catch {}
      }
      try {
        const toast = createProgressToast("明识账号已一键绑定", this.iconUrl);
        toast.addDescription(`${userLabel} · 可直接开始 PDF 精翻与 AI 研读`);
        toast.startCloseTimer(4500);
      } catch {
        // ignore toast error
      }
      return {
        ok: true,
        version: this.version,
        user: userLabel,
        available_credits: availableCredits,
      };
    }

    _registerOneClickLocalConfigureEndpoint() {
      const self = this;
      try {
        if (!Zotero.Server || !Zotero.Server.Endpoints) return;
        const EndpointCtor = function () {};
        EndpointCtor.prototype = {
          supportedMethods: ["GET", "POST"],
          supportedDataTypes: ["text/plain", "application/json", "application/x-www-form-urlencoded"],
          allowRequestsFromUnsafeWebContent: true,
          async init(request) {
            const headers = (request && request.headers) || {};
            const origin = String(headers.origin || headers.Origin || "").trim();
            const copilotMod = self._copilotModule;
            const allowedOrigin = copilotMod && copilotMod.isAllowedLocalConfigureOrigin(origin) ? origin : "";
            const baseHeaders = {
              "Content-Type": "application/json; charset=utf-8",
              ...(allowedOrigin ? {
                "Access-Control-Allow-Origin": allowedOrigin,
                "Access-Control-Allow-Private-Network": "true",
                "Vary": "Origin",
              } : {}),
            };
            if (origin && !allowedOrigin) {
              return [403, baseHeaders, JSON.stringify({ ok: false, error: "Forbidden origin" })];
            }
            if (request.method === "GET") {
              return [
                200,
                baseHeaders,
                JSON.stringify({
                  ok: true,
                  plugin: "mingseek",
                  version: self.version,
                  configured: Boolean(self.getConfig().apiToken),
                }),
              ];
            }
            try {
              let payload = request.data;
              if (typeof payload === "string") {
                payload = JSON.parse(payload);
              }
              if (!payload || typeof payload !== "object") {
                return [400, baseHeaders, JSON.stringify({ ok: false, error: "Invalid payload" })];
              }
              let parsed = null;
              if (payload.code && copilotMod) {
                parsed = copilotMod.parseOneClickConfigInput(payload.code);
              } else {
                const s = String(payload.serverUrl || payload.s || "https://mingseek.com").trim();
                const t = String(payload.apiToken || payload.t || "").trim();
                if (copilotMod && copilotMod.isValidMingSeekToken(t) && copilotMod.isValidMingSeekServerUrl(s)) {
                  parsed = { serverUrl: s, apiToken: t };
                }
              }
              if (!parsed) {
                return [400, baseHeaders, JSON.stringify({ ok: false, error: "Invalid config payload" })];
              }
              const res = await self._applyOneClickConfig({
                serverUrl: parsed.serverUrl,
                apiToken: parsed.apiToken,
                source: "localhost-http",
              });
              return [200, baseHeaders, JSON.stringify(res)];
            } catch (err) {
              return [
                400,
                baseHeaders,
                JSON.stringify({ ok: false, error: (err && err.message) || String(err) }),
              ];
            }
          },
        };
        Zotero.Server.Endpoints["/mingseek/configure"] = EndpointCtor;
        this._localConfigureRegistered = true;
      } catch (err) {
        log(`Register /mingseek/configure endpoint skipped: ${err}`);
      }
    }

    _registerOneClickProtocolHandler() {
      const self = this;
      try {
        const Svc = getWinGlobal("Services");
        if (!Svc || !Svc.io || typeof Svc.io.getProtocolHandler !== "function") return;
        const rawHandler = Svc.io.getProtocolHandler("zotero");
        const handler = rawHandler && (rawHandler.wrappedJSObject || rawHandler);
        if (!handler || !handler._extensions || typeof handler._extensions !== "object") return;
        handler._extensions["zotero://mingseek"] = {
          noContent: true,
          doAction: async (uri) => {
            try {
              const spec = typeof uri === "string" ? uri : (uri && uri.spec ? String(uri.spec) : "");
              const copilotMod = self._copilotModule;
              const parsed = copilotMod && typeof copilotMod.parseOneClickConfigInput === "function"
                ? copilotMod.parseOneClickConfigInput(spec)
                : null;
              if (!parsed || !parsed.apiToken) return;
              await self._applyOneClickConfig({
                serverUrl: parsed.serverUrl,
                apiToken: parsed.apiToken,
                source: "zotero-protocol",
              });
            } catch (err) {
              log(`zotero://mingseek handler failed: ${err}`);
              try {
                const toast = createProgressToast("明识一键配置未完成", self.iconUrl);
                toast.addDescription((err && err.message) || String(err));
                toast.startCloseTimer(5000);
              } catch {}
            }
          },
        };
        this._protocolHandlerRegistered = true;
      } catch (err) {
        log(`Register zotero://mingseek protocol skipped: ${err}`);
      }
    }

    _getCopilotSession(canonicalKey) {
      if (!this._copilotSessions.has(canonicalKey)) {
        const saved = this._historyStore && this._historyStore.papers && this._historyStore.papers[canonicalKey];
        const initialTurns = saved && Array.isArray(saved.turns) && saved.turns.length
          ? saved.turns.map((t) => ({ ...t }))
          : [];
        const initialOutline = saved && saved.outline ? saved.outline : null;
        const initialAutoAnns = saved && saved.autoAnnotations ? saved.autoAnnotations : null;
        const initialBirdseye = saved && saved.birdseye ? saved.birdseye : null;
        this._copilotSessions.set(canonicalKey, {
          turns: initialTurns,
          restoredFromHistory: initialTurns.length > 0,
          activeView: "chat", // "chat" | "outline"
          outline: initialOutline,
          outlineStreaming: false,
          outlineAbortController: null,
          outlineReasoning: "",
          outlineReasoningStartedAt: 0,
          outlineReasoningDurationMs: 0,
          outlineReasoningOpen: true,
          outlineReasoningUserToggled: false,
          outlineError: "",
          outlineFilter: "",
          outlineCollapsedIds: new Set(),
          pendingGenerateOutline: false,
          autoAnnotations: initialAutoAnns,
          autoAnnotateStreaming: false,
          autoAnnotateAbortController: null,
          autoAnnotateReasoning: "",
          autoAnnotateReasoningStartedAt: 0,
          autoAnnotateReasoningDurationMs: 0,
          autoAnnotateReasoningOpen: true,
          autoAnnotateReasoningUserToggled: false,
          autoAnnotateError: "",
          autoAnnotateProgress: "",
          birdseye: initialBirdseye,
          birdseyeStreaming: false,
          birdseyeAbortController: null,
          birdseyeReasoning: "",
          birdseyeReasoningStartedAt: 0,
          birdseyeReasoningDurationMs: 0,
          birdseyeReasoningOpen: true,
          birdseyeReasoningUserToggled: false,
          birdseyeError: "",
          birdseyeProgress: "",
          selectedText: "",
          selectedSnippets: [],
          attachedImage: null, // { dataUrl, pageNumber, sizeKb }
          rangeStart: 1,
          rangeEnd: 3,
          activeDrawer: null, // null | "prompts" | "templates"
          selectedTemplateId: "bmrc_card",
          pendingAction: null,
          streaming: false,
          abortController: null,
          errorMessage: "",
          errorStatus: 0,
          contextInfo: null,
        });
      }
      return this._copilotSessions.get(canonicalKey);
    }

    _getAutoAnnotatePref() {
      return Boolean(getPref("autoAnnotateSelection", false));
    }

    _setAutoAnnotatePref(val) {
      setPref("autoAnnotateSelection", Boolean(val));
    }

    _getAutoSaveTemplateNotePref() {
      return Boolean(getPref("autoSaveTemplateNote", true));
    }

    _setAutoSaveTemplateNotePref(val) {
      setPref("autoSaveTemplateNote", Boolean(val));
    }

    loadCustomPrompts() {
      const raw = String(getPref("customPromptsJson", "") || "");
      if (this._copilotModule && typeof this._copilotModule.parseCustomPrompts === "function") {
        return this._copilotModule.parseCustomPrompts(raw);
      }
      return (this._copilotModule && this._copilotModule.QUICK_PROMPTS) || [];
    }

    saveCustomPrompts(list) {
      setPref("customPromptsJson", JSON.stringify(Array.isArray(list) ? list : []));
      for (const binding of [...this._paneBindings]) {
        if (!binding || !binding.body || !binding.body.isConnected) {
          this._paneBindings.delete(binding);
          continue;
        }
        if (typeof binding.syncUi === "function") binding.syncUi();
      }
      if (this._multiPaperState && this._multiPaperState.visible && typeof this._multiPaperState.render === "function") {
        try { this._multiPaperState.render(); } catch {}
      }
    }

    resetCustomPrompts() {
      setPref("customPromptsJson", "");
      for (const binding of [...this._paneBindings]) {
        if (!binding || !binding.body || !binding.body.isConnected) {
          this._paneBindings.delete(binding);
          continue;
        }
        if (typeof binding.syncUi === "function") binding.syncUi();
      }
      if (this._multiPaperState && this._multiPaperState.visible && typeof this._multiPaperState.render === "function") {
        try { this._multiPaperState.render(); } catch {}
      }
    }

    loadNoteTemplates() {
      const raw = String(getPref("noteTemplatesJson", "") || "");
      if (this._copilotModule && typeof this._copilotModule.parseNoteTemplates === "function") {
        return this._copilotModule.parseNoteTemplates(raw);
      }
      return [];
    }

    saveNoteTemplates(list) {
      setPref("noteTemplatesJson", JSON.stringify(Array.isArray(list) ? list : []));
    }

    resetNoteTemplates() {
      setPref("noteTemplatesJson", "");
    }

    _collectAttachmentIdsForCanonical(canonicalItem) {
      const ids = new Set();
      if (!canonicalItem) return ids;
      if (canonicalItem.isAttachment && canonicalItem.isAttachment()) {
        ids.add(canonicalItem.id);
      }
      if (typeof canonicalItem.getAttachments === "function") {
        for (const aid of canonicalItem.getAttachments()) {
          ids.add(aid);
        }
      }
      return ids;
    }

    _findReaderForCanonicalTarget(canonicalItem, hostWin = null) {
      try {
        const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
        if (!readers.length || !canonicalItem) return null;
        const attIds = this._collectAttachmentIdsForCanonical(canonicalItem);
        const targetWin = hostWin || getHostWindow();
        const selectedTabID = targetWin && targetWin.Zotero_Tabs ? targetWin.Zotero_Tabs.selectedID : null;

        const targetCanonKey = `${canonicalItem.libraryID || 1}:${canonicalItem.key || canonicalItem.id}`;
        let fallbackMatch = null;
        for (const r of readers) {
          if (!r || !r.itemID) continue;
          const rAtt = Zotero.Items.get(r.itemID);
          const rTarget = rAtt ? this._resolveCanonicalTarget(rAtt) : null;
          const matched =
            attIds.has(r.itemID) ||
            (rTarget && rTarget.canonicalKey && rTarget.canonicalKey === targetCanonKey);
          if (!matched) continue;
          if (selectedTabID && r.tabID === selectedTabID) {
            return r;
          }
          if (!fallbackMatch) fallbackMatch = r;
        }
        return fallbackMatch;
      } catch {
        return null;
      }
    }

    _getReaderPdfContext(reader) {
      try {
        const ir = waiveXray(reader && reader._internalReader);
        const primaryView = waiveXray(ir && ir._primaryView);
        const viewWin = primaryView && primaryView._iframeWindow;
        const rawWin = waiveXray(viewWin);
        const app = waiveXray(rawWin && rawWin.PDFViewerApplication);
        const pdfViewer = waiveXray(app && app.pdfViewer);
        const pdfDoc = waiveXray((app && app.pdfDocument) || (pdfViewer && pdfViewer.pdfDocument) || null);
        if (!primaryView && !pdfDoc) return null;
        return { reader, internalReader: ir, primaryView, viewWin, rawWin, app, pdfViewer, pdfDoc };
      } catch {
        return null;
      }
    }

    _getReaderPdfDocument(reader) {
      const ctx = this._getReaderPdfContext(reader);
      return (ctx && ctx.pdfDoc) || null;
    }

    _getReaderPdfViewWindows(reader) {
      const wins = [];
      try {
        const ir = reader && reader._internalReader;
        if (!ir) return wins;
        const pvWin = ir._primaryView && ir._primaryView._iframeWindow;
        if (pvWin && pvWin.document) wins.push(pvWin);
        const svWin = ir._secondaryView && ir._secondaryView._iframeWindow;
        if (svWin && svWin.document && svWin !== pvWin) wins.push(svWin);
      } catch {}
      return wins;
    }

    _findAllReadersForCanonicalTarget(canonicalItem) {
      const matched = [];
      try {
        const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
        if (!readers.length || !canonicalItem) return matched;
        const attIds = this._collectAttachmentIdsForCanonical(canonicalItem);
        for (const r of readers) {
          if (!r || !r.itemID) continue;
          const rAtt = Zotero.Items.get(r.itemID);
          const rTarget = rAtt ? this._resolveCanonicalTarget(rAtt) : null;
          if (
            attIds.has(r.itemID) ||
            (rTarget && rTarget.canonicalKey && canonicalItem.key && rTarget.canonicalKey === canonicalItem.key)
          ) {
            matched.push(r);
          }
        }
      } catch {}
      return matched;
    }

    _ensurePdfQuoteHighlightStyle(pdfDocDom) {
      if (!pdfDocDom || pdfDocDom.getElementById("mingseek-pdf-quote-hl-style")) return;
      const style = createHtmlEl(pdfDocDom, "style");
      style.id = "mingseek-pdf-quote-hl-style";
      style.textContent = `
        .ms-quote-hl-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 4;
          overflow: visible;
        }
        .ms-quote-hl-rect {
          position: absolute;
          background: rgba(37, 99, 235, 0.22);
          border-bottom: 1.5px solid rgba(37, 99, 235, 0.72);
          border-radius: 2px;
          box-sizing: border-box;
          mix-blend-mode: multiply;
          transition: background 160ms ease, box-shadow 160ms ease;
        }
        .ms-quote-hl-rect.is-focus {
          background: rgba(37, 99, 235, 0.36);
          border-bottom-color: #1d4ed8;
          box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.38);
        }
        .ms-quote-hl-badge {
          position: absolute;
          transform: translate(-100%, -2px);
          margin-left: -3px;
          min-width: 15px;
          height: 15px;
          padding: 0 4px;
          border-radius: 999px;
          background: #2563eb;
          color: #ffffff;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 10px;
          font-weight: 700;
          line-height: 15px;
          text-align: center;
          box-shadow: 0 1px 4px rgba(37, 99, 235, 0.38);
          pointer-events: none;
          transition: transform 140ms ease, background 140ms ease;
        }
        .ms-quote-hl-badge.is-focus {
          background: #1d4ed8;
          transform: translate(-100%, -2px) scale(1.16);
        }
        @media (prefers-color-scheme: dark) {
          .ms-quote-hl-rect {
            mix-blend-mode: normal;
            background: rgba(59, 130, 246, 0.30);
          }
          .ms-quote-hl-rect.is-focus {
            background: rgba(59, 130, 246, 0.48);
          }
        }
      `;
      (pdfDocDom.head || pdfDocDom.documentElement).appendChild(style);
    }

    _ensurePdfQuoteHighlightHooks(reader, pdfViewWin, canonicalItem, canonicalKey) {
      if (!pdfViewWin || !pdfViewWin.document) return;
      if (!this._pdfHighlightHooks) this._pdfHighlightHooks = new Map();
      const existing = this._pdfHighlightHooks.get(pdfViewWin);
      if (existing) {
        existing.canonicalItem = canonicalItem;
        existing.canonicalKey = canonicalKey;
        return;
      }

      const hookRec = {
        reader,
        pdfViewWin,
        canonicalItem,
        canonicalKey,
        timer: null,
        cleanups: [],
      };
      const scheduleRepaint = () => {
        try {
          if (hookRec.timer) {
            const clearTo = getWinGlobal("clearTimeout", pdfViewWin);
            if (clearTo) clearTo.call(pdfViewWin, hookRec.timer);
          }
          const setTo = getWinGlobal("setTimeout", pdfViewWin);
          const doPaint = () => {
            hookRec.timer = null;
            const sess = this._copilotSessions.get(hookRec.canonicalKey);
            if (!sess) return;
            this._paintQuoteHighlightsOnPdfWindow(hookRec.reader, hookRec.pdfViewWin, sess.selectedSnippets || []);
          };
          if (setTo) hookRec.timer = setTo.call(pdfViewWin, doPaint, 90);
          else doPaint();
        } catch {}
      };

      const pdfDocDom = pdfViewWin.document;
      const vc = pdfDocDom.getElementById("viewerContainer");
      if (vc) {
        vc.addEventListener("scroll", scheduleRepaint, { passive: true });
        hookRec.cleanups.push(() => vc.removeEventListener("scroll", scheduleRepaint));
      }
      pdfViewWin.addEventListener("resize", scheduleRepaint);
      hookRec.cleanups.push(() => pdfViewWin.removeEventListener("resize", scheduleRepaint));

      // Also hook PDF.js eventBus via Cu.exportFunction (Xray-safe) for immediate repaint after lazy page render or zoom
      try {
        const rawWin = pdfViewWin.wrappedJSObject || pdfViewWin;
        const eb = rawWin && rawWin.PDFViewerApplication && rawWin.PDFViewerApplication.eventBus;
        if (eb && typeof eb.on === "function") {
          const exported = (typeof Cu !== "undefined" && typeof Cu.exportFunction === "function")
            ? Cu.exportFunction(scheduleRepaint, rawWin)
            : scheduleRepaint;
          for (const evName of ["pagerendered", "textlayerrendered", "scalechanging", "rotationchanging"]) {
            try {
              eb.on(evName, exported);
              hookRec.cleanups.push(() => {
                try { if (typeof eb.off === "function") eb.off(evName, exported); } catch {}
              });
            } catch {}
          }
        }
      } catch {}

      this._pdfHighlightHooks.set(pdfViewWin, hookRec);
    }

    _paintQuoteHighlightsOnPdfWindow(reader, pdfViewWin, snippets, { focusSnippetId = null } = {}) {
      if (!pdfViewWin || !pdfViewWin.document) return;
      const pdfDocDom = pdfViewWin.document;
      // Clear previous overlay layers on this PDF viewer window
      for (const old of [...pdfDocDom.querySelectorAll(".ms-quote-hl-layer")]) {
        try { if (old.parentNode) old.parentNode.removeChild(old); } catch {}
      }

      const relevant = (Array.isArray(snippets) ? snippets : [])
        .map((sn, idx) => ({ sn, index: idx + 1 }))
        .filter(({ sn }) => {
          if (!sn || !sn.annotation || !sn.annotation.position) return false;
          if (sn.attachmentID && reader && reader.itemID && sn.attachmentID !== reader.itemID) return false;
          const pos = sn.annotation.position;
          return (Array.isArray(pos.rects) && pos.rects.length > 0) || (Array.isArray(pos.nextPageRects) && pos.nextPageRects.length > 0);
        });
      if (!relevant.length) return;

      this._ensurePdfQuoteHighlightStyle(pdfDocDom);
      const rawWin = pdfViewWin.wrappedJSObject || pdfViewWin;
      const pdfViewer = rawWin && rawWin.PDFViewerApplication && rawWin.PDFViewerApplication.pdfViewer;
      if (!pdfViewer || typeof pdfViewer.getPageView !== "function") return;

      // Group rects by 0-based pageIndex (supports both single-page rects & cross-page nextPageRects)
      const byPage = new Map();
      const pushPageEntry = (pIdx, entry) => {
        if (!byPage.has(pIdx)) byPage.set(pIdx, []);
        byPage.get(pIdx).push(entry);
      };

      for (const { sn, index } of relevant) {
        const pos = sn.annotation.position;
        const pIdx = Number.isInteger(pos.pageIndex) ? pos.pageIndex : (sn.pageIndex >= 0 ? sn.pageIndex : -1);
        if (pIdx < 0) continue;
        const isFocus = Boolean(focusSnippetId && sn.id === focusSnippetId);
        if (Array.isArray(pos.rects) && pos.rects.length) {
          pushPageEntry(pIdx, { rects: pos.rects, index, isFocus, showBadge: true });
        }
        if (Array.isArray(pos.nextPageRects) && pos.nextPageRects.length) {
          pushPageEntry(pIdx + 1, { rects: pos.nextPageRects, index, isFocus, showBadge: false });
        }
      }

      const projector = this._copilotModule && this._copilotModule.projectPdfRectToPercent;
      if (typeof projector !== "function") return;

      for (const [pIdx, entries] of byPage.entries()) {
        let pageView = null;
        try { pageView = pdfViewer.getPageView(pIdx); } catch {}
        const pageDiv = pdfDocDom.querySelector(`.page[data-page-number="${pIdx + 1}"]`) || (pageView && pageView.div) || null;
        if (!pageDiv) continue;
        const viewport = (pageView && pageView.viewport) || (pageView && pageView.pdfPage && typeof pageView.pdfPage.getViewport === "function" ? pageView.pdfPage.getViewport({ scale: 1 }) : null);
        if (!viewport) continue;

        const layer = createHtmlEl(pdfDocDom, "div", "ms-quote-hl-layer");
        let drawnAny = false;
        for (const entry of entries) {
          let badgePlaced = false;
          for (const rect of entry.rects) {
            const box = projector(rect, viewport);
            if (!box) continue;
            const hl = createHtmlEl(pdfDocDom, "div", entry.isFocus ? "ms-quote-hl-rect is-focus" : "ms-quote-hl-rect");
            hl.style.left = `${box.leftPct.toFixed(3)}%`;
            hl.style.top = `${box.topPct.toFixed(3)}%`;
            hl.style.width = `${box.widthPct.toFixed(3)}%`;
            hl.style.height = `${box.heightPct.toFixed(3)}%`;
            layer.appendChild(hl);
            drawnAny = true;

            if (entry.showBadge && !badgePlaced) {
              badgePlaced = true;
              const badge = createHtmlEl(pdfDocDom, "span", entry.isFocus ? "ms-quote-hl-badge is-focus" : "ms-quote-hl-badge", String(entry.index));
              badge.style.left = `${Math.max(2.2, box.leftPct).toFixed(3)}%`;
              badge.style.top = `${box.topPct.toFixed(3)}%`;
              layer.appendChild(badge);
            }
          }
        }
        if (drawnAny) {
          pageDiv.appendChild(layer);
        }
      }
    }

    _syncQuoteHighlightsForSession(canonicalItem, session, { focusSnippetId = null } = {}) {
      if (!canonicalItem || !session) return;
      const readers = this._findAllReadersForCanonicalTarget(canonicalItem);
      const snippets = Array.isArray(session.selectedSnippets) ? session.selectedSnippets : [];
      for (const reader of readers) {
        if (!snippets.length) {
          const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
          if (rDoc) this._hideReaderAltCollector(rDoc);
        }
        const wins = this._getReaderPdfViewWindows(reader);
        for (const pdfViewWin of wins) {
          if (snippets.length > 0) {
            this._ensurePdfQuoteHighlightHooks(reader, pdfViewWin, canonicalItem, canonicalItem.key || "");
          }
          this._paintQuoteHighlightsOnPdfWindow(reader, pdfViewWin, snippets, { focusSnippetId });
        }
      }
    }

    _clearAllPdfQuoteHighlights() {
      if (this._pdfHighlightHooks) {
        for (const [pdfViewWin, rec] of this._pdfHighlightHooks.entries()) {
          try {
            for (const fn of rec.cleanups || []) {
              try { fn(); } catch {}
            }
            const pdfDocDom = pdfViewWin && pdfViewWin.document;
            if (pdfDocDom) {
              for (const el of [...pdfDocDom.querySelectorAll(".ms-quote-hl-layer")]) {
                try { if (el.parentNode) el.parentNode.removeChild(el); } catch {}
              }
              const st = pdfDocDom.getElementById("mingseek-pdf-quote-hl-style");
              if (st && st.parentNode) st.parentNode.removeChild(st);
            }
          } catch {}
        }
        this._pdfHighlightHooks.clear();
      }
    }

    _getReaderPageInfo(canonicalItem, hostWin = null) {
      const reader = this._findReaderForCanonicalTarget(canonicalItem, hostWin);
      if (!reader) return null;
      try {
        const state = reader._internalReader && reader._internalReader._state;
        const stats = state && (state.primary === false ? state.secondaryViewStats : state.primaryViewStats);
        let pageIndex = stats && Number.isInteger(stats.pageIndex) ? stats.pageIndex : null;
        if (pageIndex === null) {
          const pv = typeof reader.getPrimaryViewState === "function" ? reader.getPrimaryViewState() : reader._primaryViewState;
          if (pv && Number.isInteger(pv.pageIndex)) pageIndex = pv.pageIndex;
        }
        if (pageIndex === null) pageIndex = 0;
        const pdfDoc = this._getReaderPdfDocument(reader);
        const pagesCount =
          (stats && Number(stats.pagesCount)) ||
          (pdfDoc && Number(pdfDoc.numPages)) ||
          0;
        const pageLabel = String((stats && stats.pageLabel) || (pageIndex + 1));
        return {
          reader,
          itemID: reader.itemID,
          pageIndex,
          pageNumber: pageIndex + 1,
          pageLabel,
          pagesCount,
        };
      } catch {
        return {
          reader,
          itemID: reader.itemID,
          pageIndex: 0,
          pageNumber: 1,
          pageLabel: "1",
          pagesCount: 0,
        };
      }
    }

    async _extractPageDataFromReaderContext(ctx, pageNumber) {
      if (!ctx) return { chars: [], items: [], viewBox: null, source: "" };
      const pdfDoc = waiveXray(ctx.pdfDoc);
      const primaryView = waiveXray(ctx.primaryView);
      const total = Number((pdfDoc && pdfDoc.numPages) || 0);
      const p = Math.max(1, total ? Math.min(total, Math.floor(Number(pageNumber) || 1)) : Math.floor(Number(pageNumber) || 1));
      const pageIndex = p - 1;

      // Tier 1: Zotero Reader native pageData.chars (exact same inlineRect coords Zotero uses for mouse highlights!)
      let chars = [];
      let viewBox = null;
      let source = "";
      if (primaryView) {
        try {
          let rawPageData = null;
          const pdfPages = waiveXray(primaryView._pdfPages);
          if (pdfPages && pdfPages[pageIndex]) {
            const cachedPd = waiveXray(pdfPages[pageIndex]);
            const cachedChars = waiveXray(cachedPd && cachedPd.chars);
            if (cachedChars && typeof cachedChars.length === "number" && cachedChars.length > 0) {
              rawPageData = cachedPd;
              source = "zotero_cached_chars";
            }
          }
          if (!rawPageData) {
            const docData = waiveXray(primaryView._documentData);
            if (docData && typeof docData.ensurePage === "function") {
              rawPageData = waiveXray(await docData.ensurePage(pageIndex));
              if (rawPageData) source = "zotero_document_data";
            } else if (typeof primaryView._ensureBasicPageData === "function") {
              rawPageData = waiveXray(await primaryView._ensureBasicPageData(pageIndex));
              if (rawPageData) source = "zotero_basic_page_data";
            } else if (typeof primaryView._ensurePageData === "function") {
              rawPageData = waiveXray(await primaryView._ensurePageData(pageIndex));
              if (rawPageData) source = "zotero_ensure_page_data";
            }
          }
          if (rawPageData) {
            chars = clonePlainZoteroChars(rawPageData.chars);
            viewBox = clonePlainRect4(rawPageData.viewBox);
          }
        } catch (err) {
          log(`Zotero reader ensurePage(${pageIndex}) skipped: ${err}`);
        }
      }

      if (!chars.length && pdfDoc && typeof pdfDoc.getPageData === "function") {
        try {
          const arg = cloneIntoContent({ pageIndex }, ctx.rawWin || ctx.viewWin);
          const rawPd = waiveXray(await pdfDoc.getPageData(arg));
          if (rawPd) {
            chars = clonePlainZoteroChars(rawPd.chars);
            if (!viewBox) viewBox = clonePlainRect4(rawPd.viewBox);
            if (chars.length) source = "zotero_pdfdoc_pagedata";
          }
        } catch (err) {
          log(`pdfDoc.getPageData(${pageIndex}) skipped: ${err}`);
        }
      }

      if (chars.length) {
        return { chars, items: [], viewBox, source };
      }

      // Tier 2: Unwrapped PDF.js page.getTextContent()
      if (pdfDoc && typeof pdfDoc.getPage === "function") {
        try {
          const rawPage = waiveXray(await pdfDoc.getPage(p));
          if (!viewBox) viewBox = clonePlainRect4(rawPage && rawPage.view);
          if (rawPage && typeof rawPage.getTextContent === "function") {
            const rawTc = waiveXray(await rawPage.getTextContent());
            const items = clonePlainPdfTextItems(rawTc && rawTc.items);
            if (items.length) {
              return { chars: [], items, viewBox, source: "pdfjs_text_content" };
            }
          }
        } catch (err) {
          log(`PDF.js getPage(${p}).getTextContent skipped: ${err}`);
        }
      }

      return { chars: [], items: [], viewBox, source: "" };
    }

    async _extractSinglePageTextFromReader(reader, pageNumber) {
      const ctx = this._getReaderPdfContext(reader);
      if (!ctx) return "";
      try {
        const pd = await this._extractPageDataFromReaderContext(ctx, pageNumber);
        if (pd.chars && pd.chars.length) return zoteroCharsToPlainText(pd.chars);
        if (pd.items && pd.items.length) return pdfTextItemsToPlainText(pd.items);
        return "";
      } catch (err) {
        log(`PDF.js page(${pageNumber}) text extraction skipped: ${err}`);
        return "";
      }
    }

    async _extractNativeOutlineFromReader(reader) {
      const pdfDoc = this._getReaderPdfDocument(reader);
      if (!pdfDoc || typeof pdfDoc.getOutline !== "function") return [];
      try {
        const rawOutline = waiveXray(await pdfDoc.getOutline());
        if (!rawOutline || typeof rawOutline.length !== "number" || !rawOutline.length) return [];
        const flat = [];
        const walk = async (rawItems, level) => {
          const items = waiveXray(rawItems);
          if (!items || typeof items.length !== "number") return;
          for (let i = 0; i < items.length; i += 1) {
            if (flat.length >= 40) return;
            const node = waiveXray(items[i]);
            if (!node) continue;
            const title = String(node.title || "").replace(/\s+/g, " ").trim();
            let page = 0;
            try {
              let dest = waiveXray(node.dest);
              if (typeof dest === "string" && typeof pdfDoc.getDestination === "function") {
                dest = waiveXray(await pdfDoc.getDestination(dest));
              }
              if (dest && typeof dest.length === "number" && dest[0] && typeof pdfDoc.getPageIndex === "function") {
                const idx = await pdfDoc.getPageIndex(dest[0]);
                if (Number.isInteger(idx) && idx >= 0) page = idx + 1;
              }
            } catch {
              // ignore unresolved destination
            }
            if (title) {
              flat.push({ level: Math.min(3, level), title: title.slice(0, 140), page });
            }
            const children = waiveXray(node.items);
            if (children && typeof children.length === "number" && children.length && level < 3) {
              await walk(children, level + 1);
            }
          }
        };
        await walk(rawOutline, 1);
        return flat;
      } catch (err) {
        log(`PDF.js getOutline skipped: ${err}`);
        return [];
      }
    }

    async _extractPagesFromReader(reader, pageNumbers) {
      const results = [];
      for (const p of pageNumbers || []) {
        const text = await this._extractSinglePageTextFromReader(reader, p);
        if (text) {
          results.push(`--- [第 ${p} 页] ---\n${text}`);
        }
      }
      return results.join("\n\n");
    }

    async _captureCurrentReaderPageImage(canonicalItem, hostWin = null) {
      const pageInfo = this._getReaderPageInfo(canonicalItem, hostWin);
      if (!pageInfo || !pageInfo.reader) {
        throw new Error("请先打开这篇论文的 PDF 阅读器标签页，再使用「截本页」识图。");
      }
      const reader = pageInfo.reader;
      const pageNumber = pageInfo.pageNumber || 1;
      const ir = reader._internalReader;
      const state = ir && ir._state;
      const preferredViewWin =
        (state && state.primary === false && ir._secondaryView && ir._secondaryView._iframeWindow) ||
        (ir && ir._primaryView && ir._primaryView._iframeWindow) ||
        this._getReaderPdfViewWindows(reader)[0] ||
        null;
      const rawWin = (preferredViewWin && preferredViewWin.wrappedJSObject) || preferredViewWin;
      const rawDoc = (rawWin && rawWin.document) || (preferredViewWin && preferredViewWin.document) || (hostWin && hostWin.document) || null;
      if (!rawDoc) {
        throw new Error("无法访问 PDF 阅读器画布，请刷新或重新打开 PDF 标签页。");
      }

      const encodeCanvasAsJpeg = (srcCanvas) => {
        const sw = Number(srcCanvas && srcCanvas.width) || 0;
        const sh = Number(srcCanvas && srcCanvas.height) || 0;
        if (!(sw > 20) || !(sh > 20)) return "";
        const maxDim = 1360;
        const ratio = Math.min(1, maxDim / Math.max(sw, sh));
        const tw = Math.max(1, Math.round(sw * ratio));
        const th = Math.max(1, Math.round(sh * ratio));
        const outCanvas = rawDoc.createElement("canvas");
        outCanvas.width = tw;
        outCanvas.height = th;
        const ctx = outCanvas.getContext("2d");
        if (!ctx) return "";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, tw, th);
        ctx.drawImage(srcCanvas, 0, 0, sw, sh, 0, 0, tw, th);
        let quality = 0.84;
        let dataUrl = outCanvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 1750000 && quality > 0.44) {
          quality -= 0.12;
          dataUrl = outCanvas.toDataURL("image/jpeg", quality);
        }
        return dataUrl;
      };

      const pdfViewer = rawWin && rawWin.PDFViewerApplication && rawWin.PDFViewerApplication.pdfViewer;
      let existingCanvas = null;
      try {
        const pv = pdfViewer && typeof pdfViewer.getPageView === "function" ? pdfViewer.getPageView(pageInfo.pageIndex) : null;
        existingCanvas = (pv && pv.canvas) || rawDoc.querySelector(`.page[data-page-number="${pageNumber}"] canvas`) || null;
      } catch {}

      let dataUrl = "";
      // Strategy A: Instant capture from live HiDPI rendered PDF.js canvas when resolution is sharp
      if (existingCanvas && Number(existingCanvas.width) >= 720 && Number(existingCanvas.height) >= 400) {
        try {
          dataUrl = encodeCanvasAsJpeg(existingCanvas);
        } catch (err) {
          log(`Strategy A canvas capture fallback: ${err}`);
        }
      }

      // Strategy B: Offscreen crisp PDF.js render inside same compartment (Xray-safe via rawWin.Object)
      if (!dataUrl) {
        const pdfDoc = this._getReaderPdfDocument(reader);
        if (pdfDoc && typeof pdfDoc.getPage === "function") {
          try {
            const page = waiveXray(await pdfDoc.getPage(pageNumber));
            const makeWinObj = (props) => {
              const o = rawWin && typeof rawWin.Object === "function" ? new rawWin.Object() : {};
              for (const [k, v] of Object.entries(props)) o[k] = v;
              return o;
            };
            const baseVp = page.getViewport(makeWinObj({ scale: 1 }));
            const scale = Math.min(2.0, Math.max(1.0, 1280 / Math.max(Number(baseVp.width) || 600, 1)));
            const vp = page.getViewport(makeWinObj({ scale }));
            const renderCanvas = rawDoc.createElement("canvas");
            renderCanvas.width = Math.max(1, Math.round(vp.width));
            renderCanvas.height = Math.max(1, Math.round(vp.height));
            const rCtx = renderCanvas.getContext("2d");
            if (rCtx) {
              rCtx.fillStyle = "#ffffff";
              rCtx.fillRect(0, 0, renderCanvas.width, renderCanvas.height);
              const task = page.render(makeWinObj({ canvasContext: rCtx, viewport: vp }));
              await (task && task.promise ? task.promise : task);
              dataUrl = encodeCanvasAsJpeg(renderCanvas);
            }
          } catch (err) {
            log(`Strategy B PDF.js render capture failed: ${err}`);
          }
        }
      }

      // Strategy C: Lower-res existing canvas fallback if offscreen render failed
      if (!dataUrl && existingCanvas) {
        try {
          dataUrl = encodeCanvasAsJpeg(existingCanvas);
        } catch (err) {
          log(`Strategy C canvas fallback failed: ${err}`);
        }
      }

      if (!dataUrl || !dataUrl.startsWith("data:image/")) {
        throw new Error(`未能截取第 ${pageNumber} 页画面，请确认该页已加载完成后重试。`);
      }

      const sizeKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
      return {
        dataUrl,
        source: "page",
        pageNumber,
        label: `第 ${pageNumber} 页截图`,
        sizeKb,
      };
    }

    async startPdfRegionScreenshotFromReader(reader) {
      if (!reader) return false;
      const hostWin = (reader && reader._window) || getHostWindow();
      const att = reader.itemID && Zotero.Items ? Zotero.Items.get(reader.itemID) : null;
      const target = this._resolveCanonicalTarget(att);
      return this._startPdfRegionScreenshotCapture(reader, {
        hostWin,
        canonicalItem: (target && target.canonicalItem) || att,
      });
    }

    async startPdfRegionScreenshotForItem(canonicalItem, hostWin = null) {
      const win = getHostWindow(hostWin);
      if (!canonicalItem) {
        const toast = createProgressToast("明识 AI：拉框截图问图表", this.iconUrl);
        toast.addDescription("请先选择或打开一篇 PDF 论文。");
        toast.startCloseTimer(2800);
        return false;
      }
      let reader = this._findReaderForCanonicalTarget(canonicalItem, win);
      if (!reader) {
        await this.navigateToPaperPage(canonicalItem, 1, win);
        const setTo = getWinGlobal("setTimeout", win);
        if (setTo) {
          await new Promise((r) => (win ? setTo.bind(win) : setTo)(r, 420));
        }
        reader = this._findReaderForCanonicalTarget(canonicalItem, win);
      }
      if (!reader) {
        const toast = createProgressToast("明识 AI：请先打开 PDF 阅读器", this.iconUrl);
        toast.addDescription("打开论文 PDF 后可在输入框「+」菜单中点击「拉框截图问图表 / 公式」。");
        toast.startCloseTimer(3200);
        return false;
      }
      // Focus the reader tab when workspace is in tab mode or user is on library tab
      try {
        const ZTabs = (win && win.Zotero_Tabs) || (typeof Zotero_Tabs !== "undefined" ? Zotero_Tabs : null);
        if (ZTabs && reader._tabID && typeof ZTabs.select === "function") {
          ZTabs.select(reader._tabID);
        }
      } catch {}
      return this._startPdfRegionScreenshotCapture(reader, { hostWin: win, canonicalItem });
    }

    _startPdfRegionScreenshotCapture(reader, { hostWin = null, canonicalItem = null } = {}) {
      const win = hostWin || (reader && reader._window) || getHostWindow();
      const copilotMod = this._copilotModule;
      const ir = reader && reader._internalReader;
      const rState = ir && ir._state;
      const preferredViewWin =
        (rState && rState.primary === false && ir._secondaryView && ir._secondaryView._iframeWindow) ||
        (ir && ir._primaryView && ir._primaryView._iframeWindow) ||
        this._getReaderPdfViewWindows(reader)[0] ||
        null;
      const rawWin = (preferredViewWin && preferredViewWin.wrappedJSObject) || preferredViewWin;
      const pdfDocDom = (preferredViewWin && preferredViewWin.document) || (rawWin && rawWin.document) || null;
      const rawDoc = (rawWin && rawWin.document) || pdfDocDom;
      if (!pdfDocDom || !pdfDocDom.body) {
        const toast = createProgressToast("明识 AI：无法进入截图模式", this.iconUrl);
        toast.addDescription("请确认 PDF 页面已加载完成后再试。");
        toast.startCloseTimer(3000);
        return false;
      }

      // Clean up any existing crop overlay first (toggle off cleanly if already active!)
      const existingCleanup = this._activeRegionCropByDoc && this._activeRegionCropByDoc.get(pdfDocDom);
      const existingOverlay = pdfDocDom.getElementById("mingseek-region-crop-overlay");
      if (existingCleanup || existingOverlay) {
        try {
          if (typeof existingCleanup === "function") existingCleanup();
          else if (existingOverlay && existingOverlay.parentNode) existingOverlay.parentNode.removeChild(existingOverlay);
        } catch {}
        return false;
      }

      // Temporarily tuck floating workspace out of the way so the full PDF page is unobstructed while dragging!
      const stBeforeCrop = this._multiPaperState;
      const hadFloatingVisible = Boolean(stBeforeCrop && stBeforeCrop.visible && stBeforeCrop.viewMode === "float");
      if (hadFloatingVisible && typeof stBeforeCrop.hideWorkspace === "function") {
        try { stBeforeCrop.hideWorkspace(); } catch {}
      }

      let styleEl = pdfDocDom.getElementById("mingseek-region-crop-style");
      if (!styleEl) {
        styleEl = createHtmlEl(pdfDocDom, "style");
        styleEl.id = "mingseek-region-crop-style";
        styleEl.textContent = `
          #mingseek-region-crop-overlay {
            position: fixed;
            inset: 0;
            z-index: 2147483600;
            background: rgba(15, 23, 42, 0.16);
            cursor: crosshair;
            user-select: none;
            -moz-user-select: none;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
          }
          #mingseek-region-crop-overlay.has-selection {
            cursor: default;
          }
          .ms-crop-tip {
            position: fixed;
            top: 14px;
            left: 50%;
            transform: translateX(-50%);
            padding: 6px 14px;
            border-radius: 999px;
            background: rgba(15, 23, 42, 0.88);
            color: #f8fafc;
            font-size: 12px;
            font-weight: 600;
            letter-spacing: 0.2px;
            box-shadow: 0 8px 22px rgba(15, 23, 42, 0.28);
            pointer-events: none;
            white-space: nowrap;
            z-index: 3;
          }
          .ms-crop-box {
            position: fixed;
            display: none;
            border: 2px solid #2563eb;
            background: rgba(37, 99, 235, 0.08);
            box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.24), 0 0 0 1px rgba(255, 255, 255, 0.85) inset;
            border-radius: 3px;
            pointer-events: none;
            z-index: 2;
          }
          .ms-crop-dim {
            position: absolute;
            right: 4px;
            bottom: 4px;
            padding: 1px 6px;
            border-radius: 4px;
            background: rgba(15, 23, 42, 0.82);
            color: #f8fafc;
            font-size: 10.5px;
            font-weight: 600;
          }
          .ms-crop-bar {
            position: fixed;
            display: none;
            align-items: center;
            gap: 5px;
            padding: 5px 6px;
            border-radius: 10px;
            background: #ffffff;
            border: 1px solid #cbd5e1;
            box-shadow: 0 12px 30px rgba(15, 23, 42, 0.22);
            z-index: 4;
          }
          button.ms-crop-act {
            appearance: none !important;
            -moz-appearance: none !important;
            border: 1px solid #e2e8f0;
            background: #ffffff;
            color: #1e293b;
            height: 28px;
            padding: 0 10px;
            border-radius: 7px;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            white-space: nowrap;
          }
          button.ms-crop-act:hover:not(:disabled) {
            background: #f1f5f9;
            border-color: #94a3b8;
          }
          button.ms-crop-act.is-primary {
            border-color: transparent;
            background: #2563eb;
            color: #ffffff;
          }
          button.ms-crop-act.is-primary:hover:not(:disabled) {
            background: #1d4ed8;
          }
          button.ms-crop-act.is-ghost {
            border-color: transparent;
            color: #64748b;
            padding: 0 7px;
          }
          button.ms-crop-act.is-ghost:hover {
            background: #f1f5f9;
            color: #0f172a;
          }
        `;
        (pdfDocDom.head || pdfDocDom.documentElement).appendChild(styleEl);
      }

      const overlay = createHtmlEl(pdfDocDom, "div");
      overlay.id = "mingseek-region-crop-overlay";
      const tipEl = createHtmlEl(pdfDocDom, "div", "ms-crop-tip", "拖动框选公式或图表 · Esc / 右键取消");
      const boxEl = createHtmlEl(pdfDocDom, "div", "ms-crop-box");
      const dimEl = createHtmlEl(pdfDocDom, "span", "ms-crop-dim", "");
      boxEl.appendChild(dimEl);
      const barEl = createHtmlEl(pdfDocDom, "div", "ms-crop-bar");
      overlay.appendChild(tipEl);
      overlay.appendChild(boxEl);
      overlay.appendChild(barEl);

      let dragging = false;
      let startX = 0;
      let startY = 0;
      let capturedAttachment = null;
      let cleanedUp = false;

      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        try { pdfDocDom.removeEventListener("keydown", onKeyDown, true); } catch {}
        try { if (win && win.document) win.document.removeEventListener("keydown", onKeyDown, true); } catch {}
        try { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); } catch {}
        try { if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl); } catch {}
        if (this._activeRegionCropCleanups) this._activeRegionCropCleanups.delete(cleanup);
        if (this._activeRegionCropByDoc && this._activeRegionCropByDoc.get(pdfDocDom) === cleanup) {
          this._activeRegionCropByDoc.delete(pdfDocDom);
        }
      };
      if (this._activeRegionCropCleanups) this._activeRegionCropCleanups.add(cleanup);
      if (this._activeRegionCropByDoc) this._activeRegionCropByDoc.set(pdfDocDom, cleanup);

      const onKeyDown = (ev) => {
        if (ev && ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          cleanup();
        }
      };
      pdfDocDom.addEventListener("keydown", onKeyDown, true);
      if (win && win.document) win.document.addEventListener("keydown", onKeyDown, true);

      const resetSelection = () => {
        capturedAttachment = null;
        overlay.classList.remove("has-selection");
        boxEl.style.display = "none";
        barEl.style.display = "none";
        tipEl.textContent = "拖动框选公式或图表 · Esc / 右键取消";
        tipEl.style.display = "";
      };

      const renderRegionFromDomRect = async (selRect) => {
        const pageEls = [...pdfDocDom.querySelectorAll(".page[data-page-number]")];
        const pdfViewer = rawWin && rawWin.PDFViewerApplication && rawWin.PDFViewerApplication.pdfViewer;
        const pdfDoc = this._getReaderPdfDocument(reader);
        const pieces = [];
        let primaryPage = 0;
        let maxArea = 0;

        for (const pageEl of pageEls) {
          const pNum = parseInt(pageEl.getAttribute("data-page-number") || "0", 10) || 0;
          if (!pNum) continue;
          const pRect = pageEl.getBoundingClientRect();
          if (!pRect || pRect.width < 10 || pRect.height < 10) continue;
          const ixL = Math.max(selRect.left, pRect.left);
          const ixT = Math.max(selRect.top, pRect.top);
          const ixR = Math.min(selRect.left + selRect.width, pRect.right);
          const ixB = Math.min(selRect.top + selRect.height, pRect.bottom);
          if (ixR - ixL < 12 || ixB - ixT < 12) continue;

          let srcCanvas = pageEl.querySelector("canvas");
          let canvasRect = srcCanvas ? srcCanvas.getBoundingClientRect() : null;
          if (!srcCanvas || !(Number(srcCanvas.width) > 20) || !(Number(srcCanvas.height) > 20) || !canvasRect || canvasRect.width < 10) {
            try {
              const pv = pdfViewer && typeof pdfViewer.getPageView === "function" ? pdfViewer.getPageView(pNum - 1) : null;
              if (pv && pv.canvas && Number(pv.canvas.width) > 20) {
                srcCanvas = pv.canvas;
                canvasRect = srcCanvas.getBoundingClientRect();
              }
            } catch {}
          }
          // Fallback: offscreen crisp PDF.js render when live canvas isn't painted yet
          if ((!srcCanvas || !(Number(srcCanvas.width) > 20)) && pdfDoc && typeof pdfDoc.getPage === "function") {
            try {
              const page = waiveXray(await pdfDoc.getPage(pNum));
              const makeWinObj = (props) => {
                const o = rawWin && typeof rawWin.Object === "function" ? new rawWin.Object() : {};
                for (const [k, v] of Object.entries(props)) o[k] = v;
                return o;
              };
              const baseVp = page.getViewport(makeWinObj({ scale: 1 }));
              const scale = Math.min(2.2, Math.max(1.2, (pRect.width * 2) / Math.max(Number(baseVp.width) || 600, 1)));
              const vp = page.getViewport(makeWinObj({ scale }));
              const tmpC = (rawDoc || pdfDocDom).createElement("canvas");
              tmpC.width = Math.max(1, Math.round(vp.width));
              tmpC.height = Math.max(1, Math.round(vp.height));
              const tCtx = tmpC.getContext("2d");
              if (tCtx) {
                tCtx.fillStyle = "#ffffff";
                tCtx.fillRect(0, 0, tmpC.width, tmpC.height);
                const task = page.render(makeWinObj({ canvasContext: tCtx, viewport: vp }));
                await (task && task.promise ? task.promise : task);
                srcCanvas = tmpC;
                canvasRect = pRect;
              }
            } catch (err) {
              log(`Region crop offscreen render fallback failed: ${err}`);
            }
          }
          if (!srcCanvas || !canvasRect) continue;

          const crop = copilotMod && typeof copilotMod.computeRegionCropRect === "function"
            ? copilotMod.computeRegionCropRect(
              selRect,
              { left: canvasRect.left, top: canvasRect.top, width: canvasRect.width, height: canvasRect.height },
              { width: Number(srcCanvas.width) || 0, height: Number(srcCanvas.height) || 0 },
              { maxEdge: 1560, minSize: 12 }
            )
            : null;
          if (!crop) continue;
          const area = crop.cssWidth * crop.cssHeight;
          if (area > maxArea) {
            maxArea = area;
            primaryPage = pNum;
          }
          pieces.push({ srcCanvas, crop, pNum });
        }

        if (!pieces.length) return null;
        const maxScale = pieces.reduce((acc, p) => Math.max(acc, p.crop.sw / Math.max(1, p.crop.cssWidth)), 1.5);
        const rawOutW = Math.max(1, Math.round(selRect.width * maxScale));
        const rawOutH = Math.max(1, Math.round(selRect.height * maxScale));
        const capRatio = Math.min(1, 1560 / Math.max(rawOutW, rawOutH));
        const outW = Math.max(1, Math.round(rawOutW * capRatio));
        const outH = Math.max(1, Math.round(rawOutH * capRatio));

        const outCanvas = (rawDoc || pdfDocDom).createElement("canvas");
        outCanvas.width = outW;
        outCanvas.height = outH;
        const ctx = outCanvas.getContext("2d");
        if (!ctx) return null;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, outW, outH);
        const cssToOutX = outW / Math.max(1, selRect.width);
        const cssToOutY = outH / Math.max(1, selRect.height);
        for (const p of pieces) {
          const dx = Math.round(p.crop.cssLeft * cssToOutX);
          const dy = Math.round(p.crop.cssTop * cssToOutY);
          const dw = Math.max(1, Math.round(p.crop.cssWidth * cssToOutX));
          const dh = Math.max(1, Math.round(p.crop.cssHeight * cssToOutY));
          const drawSrc = waiveXray(p.srcCanvas) || p.srcCanvas;
          ctx.drawImage(drawSrc, p.crop.sx, p.crop.sy, p.crop.sw, p.crop.sh, dx, dy, dw, dh);
        }

        let quality = 0.9;
        let dataUrl = outCanvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 1750000 && quality > 0.46) {
          quality -= 0.1;
          dataUrl = outCanvas.toDataURL("image/jpeg", quality);
        }
        if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
        const sizeKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        return {
          dataUrl,
          source: "region",
          pageNumber: primaryPage || 1,
          width: outW,
          height: outH,
          label: `第 ${primaryPage || 1} 页划框截图`,
          sizeKb,
        };
      };

      const dispatchCaptured = async ({ presetId = "", attachOnly = false } = {}) => {
        const imgAtt = capturedAttachment;
        cleanup();
        if (!imgAtt) return;
        let targetItem = canonicalItem;
        if (!targetItem && reader && reader.itemID && Zotero.Items) {
          const att = Zotero.Items.get(reader.itemID);
          const t = this._resolveCanonicalTarget(att);
          targetItem = (t && t.canonicalItem) || att;
        }
        const curState = this._multiPaperState;
        const keepView = hadFloatingVisible
          ? "float"
          : (curState && curState.visible && (curState.viewMode === "float" || curState.viewMode === "tab")
            ? curState.viewMode
            : "dock");
        await this.openMultiPaperStudioForItems(targetItem ? [targetItem] : [], win, {
          contextMode: "single",
          preferViewMode: keepView,
          preferContextPane: true,
        });
        const st = this._multiPaperState;
        if (!st) return;
        if (attachOnly) {
          if (typeof st.attachImageAndFocus === "function") {
            st.attachImageAndFocus(imgAtt);
          } else {
            st.attachedImage = imgAtt;
            if (typeof st.render === "function") st.render();
            if (typeof st.focusTextarea === "function") st.focusTextarea();
          }
          return;
        }
        const built = copilotMod && typeof copilotMod.buildRegionScreenshotPrompt === "function"
          ? copilotMod.buildRegionScreenshotPrompt(presetId, { pageNumber: imgAtt.pageNumber })
          : { label: "解读图表", displayQuestion: `【解读图表】第 ${imgAtt.pageNumber || 1} 页划框截图`, prompt: "请解读这张图表或公式。" };
        if (typeof st.askSingleQuestion === "function") {
          void Promise.resolve(st.askSingleQuestion(built.prompt, {
            overrideImage: imgAtt,
            overrideScopeMode: "page",
            displayQuestion: built.displayQuestion,
            skillLabel: built.label,
          })).catch((err) => {
            log(`dispatchCaptured askSingleQuestion failed: ${err}`);
          });
        }
      };

      const showActionBar = (selRect) => {
        while (barEl.firstChild) barEl.removeChild(barEl.firstChild);
        const presets = (copilotMod && Array.isArray(copilotMod.REGION_CROP_PRESETS))
          ? copilotMod.REGION_CROP_PRESETS
          : [
            { id: "explain_chart", label: "解读图表" },
            { id: "explain_formula", label: "拆解公式" },
            { id: "extract_table", label: "提取数据" },
          ];
        presets.forEach((p, idx) => {
          const btn = createHtmlEl(pdfDocDom, "button", idx === 0 ? "ms-crop-act is-primary" : "ms-crop-act", p.label);
          btn.type = "button";
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            void dispatchCaptured({ presetId: p.id });
          });
          barEl.appendChild(btn);
        });

        const attBtn = createHtmlEl(pdfDocDom, "button", "ms-crop-act", "附到对话");
        attBtn.type = "button";
        attBtn.title = "贴入输入框后自由输入问题";
        attBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          void dispatchCaptured({ attachOnly: true });
        });
        barEl.appendChild(attBtn);

        const retryBtn = createHtmlEl(pdfDocDom, "button", "ms-crop-act is-ghost", "重框");
        retryBtn.type = "button";
        retryBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          resetSelection();
        });
        barEl.appendChild(retryBtn);

        const cancelBtn = createHtmlEl(pdfDocDom, "button", "ms-crop-act is-ghost", "×");
        cancelBtn.type = "button";
        cancelBtn.title = "取消 (Esc)";
        cancelBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          cleanup();
        });
        barEl.appendChild(cancelBtn);

        barEl.style.display = "flex";
        const vw = Number(rawWin && rawWin.innerWidth) || (pdfDocDom.documentElement && pdfDocDom.documentElement.clientWidth) || 900;
        const vh = Number(rawWin && rawWin.innerHeight) || (pdfDocDom.documentElement && pdfDocDom.documentElement.clientHeight) || 700;
        const bw = barEl.offsetWidth || 350;
        const bh = barEl.offsetHeight || 40;
        let left = selRect.left;
        if (left + bw > vw - 12) left = Math.max(12, vw - bw - 12);
        let top = selRect.top + selRect.height + 10;
        if (top + bh > vh - 12) top = Math.max(12, selRect.top - bh - 10);
        barEl.style.left = `${Math.round(left)}px`;
        barEl.style.top = `${Math.round(top)}px`;
      };

      overlay.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        cleanup();
      });

      overlay.addEventListener("mousedown", (ev) => {
        if (ev.button !== 0) return;
        if (barEl.contains(ev.target)) return;
        ev.preventDefault();
        ev.stopPropagation();
        resetSelection();
        dragging = true;
        startX = ev.clientX;
        startY = ev.clientY;
        boxEl.style.left = `${startX}px`;
        boxEl.style.top = `${startY}px`;
        boxEl.style.width = "0px";
        boxEl.style.height = "0px";
        boxEl.style.display = "block";
        dimEl.textContent = "";
      });

      overlay.addEventListener("mousemove", (ev) => {
        if (!dragging) return;
        ev.preventDefault();
        const x = Math.min(startX, ev.clientX);
        const y = Math.min(startY, ev.clientY);
        const w = Math.abs(ev.clientX - startX);
        const h = Math.abs(ev.clientY - startY);
        boxEl.style.left = `${Math.round(x)}px`;
        boxEl.style.top = `${Math.round(y)}px`;
        boxEl.style.width = `${Math.round(w)}px`;
        boxEl.style.height = `${Math.round(h)}px`;
        dimEl.textContent = `${Math.round(w)} × ${Math.round(h)}`;
      });

      overlay.addEventListener("mouseup", async (ev) => {
        if (!dragging) return;
        dragging = false;
        ev.preventDefault();
        ev.stopPropagation();
        const selRect = {
          left: Math.min(startX, ev.clientX),
          top: Math.min(startY, ev.clientY),
          width: Math.abs(ev.clientX - startX),
          height: Math.abs(ev.clientY - startY),
        };
        if (selRect.width < 18 || selRect.height < 18) {
          boxEl.style.display = "none";
          tipEl.textContent = "选区太小，请拖大一点框选图表或公式 · Esc 取消";
          return;
        }
        tipEl.textContent = "正在截取高清区域…";
        try {
          capturedAttachment = await renderRegionFromDomRect(selRect);
        } catch (err) {
          log(`renderRegionFromDomRect error: ${err}`);
          capturedAttachment = null;
        }
        if (cleanedUp) return;
        if (!capturedAttachment) {
          boxEl.style.display = "none";
          tipEl.textContent = "未检测到 PDF 页面内容，请在页面区域内重新拖框 · Esc 取消";
          return;
        }
        overlay.classList.add("has-selection");
        tipEl.style.display = "none";
        dimEl.textContent = `P${capturedAttachment.pageNumber} · ${capturedAttachment.sizeKb}KB`;
        showActionBar(selRect);
      });

      pdfDocDom.body.appendChild(overlay);
      return true;
    }

    async _encodeImageBlobToAttachment(blob, { hostWin = null, source = "upload", label = "上传截图" } = {}) {
      if (!blob) {
        throw new Error("未检测到图片文件");
      }
      const mime = String(blob.type || "").toLowerCase();
      if (mime && !mime.startsWith("image/")) {
        throw new Error("仅支持 PNG / JPG / WebP 图片文件");
      }
      if (Number(blob.size) > 20 * 1024 * 1024) {
        throw new Error("图片文件过大（上限 20MB），请裁剪或压缩后重试");
      }

      const win = getHostWindow(hostWin);
      const doc = (win && win.document) || null;
      const FileReaderCtor = getWinGlobal("FileReader", win);
      if (!FileReaderCtor) {
        throw new Error("当前窗口不支持读取本地图片");
      }

      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReaderCtor();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("读取图片内容失败"));
        reader.readAsDataURL(blob);
      });
      if (!rawDataUrl || !rawDataUrl.startsWith("data:image/")) {
        throw new Error("无法解析该图片内容");
      }

      let finalDataUrl = "";
      if (doc) {
        try {
          const img = createHtmlEl(doc, "img");
          await new Promise((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("decode failed"));
            img.src = rawDataUrl;
          });
          const sw = Number(img.naturalWidth || img.width) || 0;
          const sh = Number(img.naturalHeight || img.height) || 0;
          if (sw > 10 && sh > 10) {
            const maxDim = 1560;
            const ratio = Math.min(1, maxDim / Math.max(sw, sh));
            const tw = Math.max(1, Math.round(sw * ratio));
            const th = Math.max(1, Math.round(sh * ratio));
            const canvas = createHtmlEl(doc, "canvas");
            canvas.width = tw;
            canvas.height = th;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(0, 0, tw, th);
              ctx.drawImage(img, 0, 0, sw, sh, 0, 0, tw, th);
              let quality = 0.86;
              let encoded = canvas.toDataURL("image/jpeg", quality);
              while (encoded.length > 1750000 && quality > 0.44) {
                quality -= 0.12;
                encoded = canvas.toDataURL("image/jpeg", quality);
              }
              finalDataUrl = encoded;
            }
          }
        } catch (err) {
          log(`Image canvas normalize fallback: ${err}`);
        }
      }

      if (!finalDataUrl) {
        if (/^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(rawDataUrl) && rawDataUrl.length <= 2600000) {
          finalDataUrl = rawDataUrl;
        } else {
          throw new Error("图片格式不支持或体积过大，请换用 PNG/JPG 截图重试");
        }
      }

      const cleanLabel = String(label || "").trim().slice(0, 28) || (source === "paste" ? "剪贴板截图" : "上传截图");
      const sizeKb = Math.max(1, Math.round((finalDataUrl.length * 3) / 4 / 1024));
      return {
        dataUrl: finalDataUrl,
        source,
        pageNumber: 0,
        label: cleanLabel,
        sizeKb,
      };
    }

    _clonePlainPdfPosition(position, fallbackPageIndex = 0) {
      if (!position || typeof position !== "object") return null;
      try {
        const rawPos = waiveXray(position);
        const posPageIdx = Number.isInteger(Number(rawPos.pageIndex))
          ? Math.max(0, Math.floor(Number(rawPos.pageIndex)))
          : Math.max(0, Math.floor(Number(fallbackPageIndex) || 0));
        const rects = Array.isArray(rawPos.rects)
          ? rawPos.rects
              .map((r) => (Array.isArray(r) && r.length >= 4 ? [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])] : null))
              .filter((r) => r && r.every((n) => Number.isFinite(n)))
          : [];
        return rects.length ? { pageIndex: posPageIdx, rects } : { pageIndex: posPageIdx };
      } catch {
        return null;
      }
    }

    async navigateToPaperPage(
      canonicalItem,
      pageNumber,
      hostWin = null,
      { annotationKey = null, position = null, attachmentID = null, preferredReader = null } = {}
    ) {
      const p = Math.max(1, Math.floor(Number(pageNumber) || 1));
      const targetWin = hostWin || getHostWindow();
      let plainPosition = this._clonePlainPdfPosition(position, p - 1);

      const buildLocation = (annId, posObj, pageIdx) => {
        const loc = { pageIndex: Math.max(0, Math.floor(Number(pageIdx) || 0)) };
        if (annId) loc.annotationID = String(annId);
        if (posObj && Array.isArray(posObj.rects) && posObj.rects.length) {
          loc.position = posObj;
          if (Number.isInteger(posObj.pageIndex)) loc.pageIndex = posObj.pageIndex;
        }
        return loc;
      };

      try {
        // 1. Prefer caller's active reader, then already open reader matching attachment or paper
        let reader = preferredReader || null;
        if (!reader && attachmentID && Zotero.Reader && Array.isArray(Zotero.Reader._readers)) {
          reader = Zotero.Reader._readers.find((r) => r && r.itemID === attachmentID) || null;
        }
        if (!reader) {
          reader = this._findReaderForCanonicalTarget(canonicalItem, targetWin);
        }
        if (reader) {
          if (reader.tabID && targetWin && targetWin.Zotero_Tabs && typeof targetWin.Zotero_Tabs.select === "function") {
            try { targetWin.Zotero_Tabs.select(reader.tabID); } catch {}
          }

          let effectiveAnnKey = annotationKey ? String(annotationKey) : "";
          let effectivePos = plainPosition;
          let effectivePageIdx = (effectivePos && Number.isInteger(effectivePos.pageIndex)) ? effectivePos.pageIndex : (p - 1);

          // Verify whether annotationKey actually belongs to THIS reader's PDF attachment;
          // if yes, recover its live position and sync it to reader._internalReader if not yet loaded!
          if (effectiveAnnKey && reader.itemID) {
            try {
              const rAtt = Zotero.Items.get(reader.itemID);
              let liveAnn = null;
              if (rAtt && rAtt.libraryID && typeof Zotero.Items.getByLibraryAndKey === "function") {
                const cand = Zotero.Items.getByLibraryAndKey(rAtt.libraryID, effectiveAnnKey);
                if (cand && cand.isAnnotation && cand.isAnnotation() && cand.parentID === rAtt.id && !cand.deleted) {
                  liveAnn = cand;
                }
              }
              if (liveAnn) {
                if (!effectivePos && liveAnn.annotationPosition) {
                  try {
                    const parsedPos = JSON.parse(liveAnn.annotationPosition);
                    const cloned = this._clonePlainPdfPosition(parsedPos, p - 1);
                    if (cloned) {
                      effectivePos = cloned;
                      effectivePageIdx = cloned.pageIndex;
                    }
                  } catch {}
                }
                try {
                  const ir = waiveXray(reader._internalReader);
                  const stateAnns = ir && ir._state && Array.isArray(ir._state.annotations) ? ir._state.annotations : null;
                  const alreadyInReader = Boolean(stateAnns && stateAnns.some((a) => a && a.id === effectiveAnnKey));
                  if (!alreadyInReader && typeof reader.setAnnotations === "function") {
                    await reader.setAnnotations([liveAnn]);
                  }
                } catch {}
              } else {
                // Annotation does not belong to this PDF attachment (or was deleted):
                // drop mismatched annotationID so Zotero falls straight through to position / pageIndex!
                effectiveAnnKey = "";
              }
            } catch {}
          }

          const location = buildLocation(effectiveAnnKey, effectivePos, effectivePageIdx);
          if (typeof reader.navigate === "function") {
            try {
              await reader.navigate(location);
            } catch {
              await reader.navigate({ pageIndex: effectivePageIdx });
            }
            return true;
          }
          const ir = waiveXray(reader._internalReader);
          if (ir && typeof ir.navigate === "function") {
            try {
              await ir.navigate(location);
            } catch {
              await ir.navigate({ pageIndex: effectivePageIdx });
            }
            return true;
          }
        }

        // 2. Otherwise open the PDF attachment directly at that page/location
        let att = attachmentID ? Zotero.Items.get(attachmentID) : null;
        if (!att && canonicalItem) {
          const resolved = await resolveSourcePdfForItem(canonicalItem);
          att = resolved ? resolved.attachment : null;
        }
        if (att && Zotero.Reader && typeof Zotero.Reader.open === "function") {
          const openLoc = buildLocation(annotationKey, plainPosition, p - 1);
          try {
            await Zotero.Reader.open(att.id, openLoc, { window: targetWin });
          } catch {
            await Zotero.Reader.open(att.id, { pageIndex: p - 1 }, { window: targetWin });
          }
          return true;
        }
      } catch (err) {
        log(`navigateToPaperPage(${p}) failed: ${err}`);
      }

      const toast = createProgressToast("明识 AI：无法跳转到原文页码", this.iconUrl);
      toast.addDescription(`未找到可打开的本地 PDF 附件（目标：第 ${p} 页）。`);
      toast.startCloseTimer(3200);
      return false;
    }

    async _jumpToAutoAnnotationInReader(reader, canonicalItem, h, hostWin = null) {
      if (!h) return false;
      const targetWin = hostWin || (reader && reader._window) || getHostWindow();
      const targetPage = Math.max(1, Math.floor(Number(h.page) || 1));
      const readerAtt = reader && reader.itemID ? Zotero.Items.get(reader.itemID) : null;
      const sameAtt = Boolean(readerAtt && h.attachmentID && readerAtt.id === h.attachmentID);

      let resolvedAnnKey = "";
      let resolvedPos = sameAtt ? this._clonePlainPdfPosition(h.position, targetPage - 1) : null;
      let resolvedPage = targetPage;

      // 1. Check live Zotero annotations on THIS open reader's attachment (exact key first, then quote/comment fuzzy match)
      if (readerAtt && typeof readerAtt.getAnnotations === "function") {
        try {
          const anns = [...readerAtt.getAnnotations()].filter((a) => a && a.isAnnotation && a.isAnnotation() && !a.deleted);
          let matchedAnn = null;
          if (h.annotationKey) {
            matchedAnn = anns.find((a) => a.key === h.annotationKey) || null;
          }
          if (!matchedAnn) {
            const qNorm = String(h.quote || "").replace(/\s+/g, "").toLowerCase().slice(0, 36);
            const cNorm = String(h.comment || "").replace(/\s+/g, "").toLowerCase().slice(0, 28);
            const pIdxTarget = targetPage - 1;
            matchedAnn = anns.find((a) => {
              let aPos = null;
              try { aPos = JSON.parse(a.annotationPosition || "null"); } catch {}
              const aPageIdx = aPos && Number.isInteger(aPos.pageIndex) ? aPos.pageIndex : -1;
              if (aPageIdx >= 0 && Math.abs(aPageIdx - pIdxTarget) > 1) return false;
              const aTxt = String(a.annotationText || "").replace(/\s+/g, "").toLowerCase();
              const aCmt = String(a.annotationComment || "").replace(/\s+/g, "").toLowerCase();
              if (qNorm && qNorm.length >= 10 && aTxt && (aTxt.includes(qNorm) || qNorm.includes(aTxt.slice(0, 24)))) {
                return true;
              }
              if (cNorm && cNorm.length >= 10 && aCmt && aCmt.includes(cNorm)) {
                return true;
              }
              return false;
            }) || null;
          }
          if (matchedAnn) {
            resolvedAnnKey = matchedAnn.key;
            try {
              const parsedPos = JSON.parse(matchedAnn.annotationPosition || "null");
              const cloned = this._clonePlainPdfPosition(parsedPos, targetPage - 1);
              if (cloned) {
                resolvedPos = cloned;
                resolvedPage = cloned.pageIndex + 1;
              }
            } catch {}
          }
        } catch {}
      }

      // 2. If no live annotation exists on this reader's PDF (e.g. bilingual vs original PDF or deleted highlight),
      //    try fast in-memory quote match on this reader's native page chars so Zotero scrolls straight to the sentence & flashes it!
      if (!resolvedAnnKey && !resolvedPos && reader && h.quote && this._copilotModule && typeof this._copilotModule.matchQuoteToZoteroChars === "function") {
        try {
          const ir = waiveXray(reader._internalReader);
          const pv = waiveXray(ir && ir._primaryView);
          const docData = waiveXray(pv && pv._documentData);
          if (docData && typeof docData.ensurePage === "function") {
            const pd = await docData.ensurePage(Math.max(0, targetPage - 1));
            const plainChars = clonePlainZoteroChars(pd && pd.chars);
            if (plainChars.length) {
              const m = this._copilotModule.matchQuoteToZoteroChars(h.quote, plainChars, { pageIndex: Math.max(0, targetPage - 1) });
              if (m && Array.isArray(m.rects) && m.rects.length) {
                resolvedPos = this._clonePlainPdfPosition({ pageIndex: Math.max(0, targetPage - 1), rects: m.rects }, targetPage - 1);
              }
            }
          }
        } catch {}
      }

      return this.navigateToPaperPage(canonicalItem, resolvedPage, targetWin, {
        annotationKey: resolvedAnnKey || null,
        position: resolvedPos,
        attachmentID: (reader && reader.itemID) || h.attachmentID || null,
        preferredReader: reader || null,
      });
    }

    async _jumpToCollectedSnippet(canonicalItem, session, snip, hostWin = null) {
      if (!canonicalItem || !snip) return false;
      const targetWin = hostWin || getHostWindow();
      const rawPos = snip.annotation && snip.annotation.position && typeof snip.annotation.position === "object"
        ? snip.annotation.position
        : null;
      let pageNum = 0;
      if (Number.isInteger(snip.pageIndex) && snip.pageIndex >= 0) {
        pageNum = snip.pageIndex + 1;
      } else if (rawPos && Number.isInteger(rawPos.pageIndex) && rawPos.pageIndex >= 0) {
        pageNum = rawPos.pageIndex + 1;
      } else {
        const parsedLbl = parseInt(String(snip.pageLabel || ""), 10);
        if (Number.isFinite(parsedLbl) && parsedLbl > 0) pageNum = parsedLbl;
      }
      if (pageNum <= 0 && !rawPos) return false;

      const ok = await this.navigateToPaperPage(canonicalItem, pageNum || 1, targetWin, {
        position: rawPos,
        attachmentID: snip.attachmentID || null,
      });
      if (!ok) return false;

      const focusAndCenter = () => {
        try {
          if (session) {
            this._syncQuoteHighlightsForSession(canonicalItem, session, { focusSnippetId: snip.id || null });
          }
          const readers = this._findAllReadersForCanonicalTarget(canonicalItem);
          for (const reader of readers) {
            if (snip.attachmentID && reader && reader.itemID && reader.itemID !== snip.attachmentID) continue;
            for (const pdfWin of this._getReaderPdfViewWindows(reader)) {
              const focusEl = pdfWin && pdfWin.document && pdfWin.document.querySelector(".ms-quote-hl-rect.is-focus");
              if (focusEl && typeof focusEl.scrollIntoView === "function") {
                focusEl.scrollIntoView({ behavior: "smooth", block: "center" });
                break;
              }
            }
          }
        } catch {}
      };

      focusAndCenter();
      try {
        const setTo = getWinGlobal("setTimeout", targetWin);
        if (setTo) {
          (targetWin ? setTo.bind(targetWin) : setTo)(focusAndCenter, 200);
        }
      } catch {}
      return true;
    }

    async saveReplyAsPdfAnnotation({ snippet, question = "", answerMarkdown = "", canonicalItem = null } = {}) {
      if (!snippet || !snippet.annotation || !snippet.annotation.position) {
        throw new Error("当前回答未绑定可定位的 PDF 划选位置");
      }
      const pos = snippet.annotation.position;
      if (!Array.isArray(pos.rects) || !pos.rects.length) {
        throw new Error("当前选区缺少 PDF 坐标，无法标回原文");
      }
      let attachment = snippet.attachmentID ? Zotero.Items.get(snippet.attachmentID) : null;
      if (!attachment && canonicalItem) {
        const reader = this._findReaderForCanonicalTarget(canonicalItem);
        if (reader && reader.itemID) attachment = Zotero.Items.get(reader.itemID);
        if (!attachment) {
          const resolved = await resolveSourcePdfForItem(canonicalItem);
          attachment = resolved ? resolved.attachment : null;
        }
      }
      if (!attachment || !attachment.isAttachment || !attachment.isAttachment()) {
        throw new Error("未找到对应的 PDF 附件");
      }
      if (typeof attachment.isEditable === "function" && !attachment.isEditable()) {
        throw new Error("当前文库或附件为只读，无法写入标注");
      }

      const comment = this._copilotModule
        ? this._copilotModule.buildAnnotationComment({ question, answerMarkdown })
        : `【明识 AI】\n${String(answerMarkdown || "").trim().slice(0, 1500)}`;
      if (!comment) {
        throw new Error("回答内容为空");
      }

      const pageIndex = Number.isInteger(pos.pageIndex) ? pos.pageIndex : Math.max(0, Number(snippet.pageIndex) || 0);
      const pageLabel = String(snippet.pageLabel || snippet.annotation.pageLabel || (pageIndex + 1));
      const firstRect = pos.rects[0];

      // Check for an existing highlight at the exact same location to avoid stacking duplicate highlights
      let existing = null;
      try {
        const anns = typeof attachment.getAnnotations === "function" ? attachment.getAnnotations() : [];
        for (const ann of anns) {
          if (!ann || !ann.isAnnotation || !ann.isAnnotation()) continue;
          if (ann.annotationIsExternal) continue;
          let annPos = null;
          try { annPos = JSON.parse(ann.annotationPosition || "null"); } catch {}
          if (!annPos || annPos.pageIndex !== pageIndex || !Array.isArray(annPos.rects) || !annPos.rects.length) continue;
          const r0 = annPos.rects[0];
          if (
            Array.isArray(r0) &&
            Array.isArray(firstRect) &&
            r0.length >= 4 &&
            firstRect.length >= 4 &&
            Math.abs(r0[0] - firstRect[0]) < 2 &&
            Math.abs(r0[1] - firstRect[1]) < 2 &&
            Math.abs(r0[2] - firstRect[2]) < 2 &&
            Math.abs(r0[3] - firstRect[3]) < 2
          ) {
            existing = ann;
            break;
          }
        }
      } catch {}

      if (existing) {
        const prev = String(existing.annotationComment || "").trim();
        existing.annotationComment = prev && !prev.startsWith("【明识 AI】") && !prev.includes(comment.slice(0, 40)) ? `${prev}\n\n${comment}` : comment;
        await existing.saveTx();
        return {
          item: existing,
          itemID: existing.id,
          libraryID: existing.libraryID,
          key: existing.key,
          pageNumber: pageIndex + 1,
          attachmentID: attachment.id,
          updated: true,
        };
      }

      const key =
        (Zotero.DataObjectUtilities && typeof Zotero.DataObjectUtilities.generateKey === "function"
          ? Zotero.DataObjectUtilities.generateKey()
          : (Zotero.Utilities && typeof Zotero.Utilities.randomString === "function"
              ? Zotero.Utilities.randomString(8, "23456789ABCDEFGHIJKLMNPQRSTUVWXZ")
              : `${Date.now().toString(36).toUpperCase().slice(-8)}`));

      const annJson = {
        key,
        type: "highlight",
        color: "#2ea8e5",
        text: String(snippet.text || snippet.annotation.text || ""),
        comment,
        pageLabel,
        sortIndex: String(snippet.annotation.sortIndex || ""),
        position: JSON.parse(JSON.stringify(pos)),
      };

      let saved = null;
      if (Zotero.Annotations && typeof Zotero.Annotations.saveFromJSON === "function") {
        saved = await Zotero.Annotations.saveFromJSON(attachment, annJson);
      } else {
        const item = new Zotero.Item("annotation");
        item.libraryID = attachment.libraryID;
        item.key = key;
        item.parentID = attachment.id;
        item.annotationType = "highlight";
        item.annotationText = annJson.text;
        item.annotationComment = annJson.comment;
        item.annotationColor = annJson.color;
        item.annotationPageLabel = annJson.pageLabel;
        item.annotationSortIndex = annJson.sortIndex;
        item.annotationPosition = JSON.stringify(annJson.position);
        await item.saveTx({ skipSelect: true });
        saved = item;
      }
      return {
        item: saved,
        itemID: (saved && saved.id) || null,
        libraryID: (saved && saved.libraryID) || attachment.libraryID,
        key: (saved && saved.key) || key,
        pageNumber: pageIndex + 1,
        attachmentID: attachment.id,
        updated: false,
      };
    }

    _isSavedAnnotationAlive(turn) {
      if (!turn || (!turn.savedAnnotationKey && !turn.savedAnnotationItemID)) return false;
      try {
        let item = null;
        if (turn.savedAnnotationItemID && Zotero.Items && typeof Zotero.Items.get === "function") {
          item = Zotero.Items.get(turn.savedAnnotationItemID);
        }
        if (!item && turn.savedAnnotationKey && Zotero.Items && typeof Zotero.Items.getByLibraryAndKey === "function") {
          const libID = turn.savedAnnotationLibraryID || (Zotero.Libraries && Zotero.Libraries.userLibraryID) || 1;
          item = Zotero.Items.getByLibraryAndKey(libID, turn.savedAnnotationKey);
        }
        if (!item || item.deleted) return false;
        if (typeof item.isAnnotation === "function" && !item.isAnnotation()) return false;
        return true;
      } catch {
        return false;
      }
    }

    _registerAnnotationDeletionObserver() {
      if (this._annotationNotifierID || !Zotero.Notifier || typeof Zotero.Notifier.registerObserver !== "function") {
        return;
      }
      const self = this;
      try {
        this._annotationNotifierID = Zotero.Notifier.registerObserver(
          {
            notify(event, type, ids) {
              if (type !== "item") return;
              if (event !== "delete" && event !== "trash") return;
              const idSet = new Set((ids || []).map((v) => Number(v)));
              for (const [canonicalKey, sess] of self._copilotSessions.entries()) {
                if (!sess || !Array.isArray(sess.turns)) continue;
                let changed = false;
                for (const t of sess.turns) {
                  if (!t || (!t.savedAnnotationKey && !t.savedAnnotationItemID)) continue;
                  if (
                    (t.savedAnnotationItemID && idSet.has(Number(t.savedAnnotationItemID))) ||
                    !self._isSavedAnnotationAlive(t)
                  ) {
                    t.savedAnnotationKey = "";
                    t.savedAnnotationItemID = null;
                    t.savedAnnotationPage = 0;
                    changed = true;
                  }
                }
                if (changed) {
                  self._notifyPanesForCanonicalKey(canonicalKey, { messagesOnly: true });
                }
              }
            },
          },
          ["item"],
          "mingseek-annotation-sync"
        );
      } catch (err) {
        log(`registerObserver(item) skipped: ${err}`);
      }
    }

    async _readAttachmentTextData(att, preferredReader = null) {
      if (!att || !att.id) return { fullText: "", pages: null, totalPages: 0 };
      const cached = this._fulltextCache.get(att.id);
      if (cached && typeof cached === "object" && cached.fullText) {
        return cached;
      }
      let text = "";
      let pages = null;
      let totalPages = 0;

      const win = getHostWindow();
      const setTo = getWinGlobal("setTimeout", win);
      const withTimeout = (promise, ms, fallbackVal = "") => {
        if (!setTo) return promise;
        return Promise.race([
          promise,
          new Promise((resolve) => (win ? setTo.bind(win) : setTo)(() => resolve(fallbackVal), ms)),
        ]);
      };

      // 0. If this PDF is already open in Reader and reasonably sized (<= 45 pages), extract clean page-numbered text via PDF.js
      if (preferredReader && preferredReader.itemID === att.id) {
        const pdfDoc = this._getReaderPdfDocument(preferredReader);
        const numPages = pdfDoc ? Number(pdfDoc.numPages || 0) : 0;
        if (numPages > 0) {
          totalPages = numPages;
          if (numPages <= 45) {
            try {
              const extracted = await withTimeout((async () => {
                const arr = [];
                for (let p = 1; p <= numPages; p += 1) {
                  arr.push(await this._extractSinglePageTextFromReader(preferredReader, p));
                }
                return arr;
              })(), 5000, null);
              if (Array.isArray(extracted) && extracted.some((s) => s.length > 0)) {
                pages = extracted;
                if (this._copilotModule && typeof this._copilotModule.slicePagesText === "function") {
                  text = this._copilotModule.slicePagesText(pages, { scopeMode: "full", maxChars: 120000 }).text;
                } else {
                  text = pages.map((p, i) => `--- [第 ${i + 1} 页] ---\n${p}`).join("\n\n");
                }
              }
            } catch (err) {
              log(`Reader per-page extraction fallback for ${att.id}: ${err}`);
            }
          }
        }
      }

      // 1. Official Zotero 7-11 async getter `att.attachmentText` (uses cache or PDFWorker on-demand)
      if (!text) {
        try {
          const raw = await withTimeout(Promise.resolve(att.attachmentText), 6000, "");
          text = String(raw || "").trim();
        } catch (err) {
          log(`att.attachmentText skipped for ${att.id}: ${err}`);
        }
      }

      // 2. Fallback: direct Zotero.PDFWorker.getFullText(att.id)
      if (!text && Zotero.PDFWorker && typeof Zotero.PDFWorker.getFullText === "function") {
        try {
          const res = await withTimeout(Promise.resolve(Zotero.PDFWorker.getFullText(att.id)), 6000, null);
          if (res) {
            text = String(res.text || res.content || "").trim();
            if (!totalPages && Number(res.totalPages)) totalPages = Number(res.totalPages);
          }
        } catch (err) {
          log(`PDFWorker.getFullText skipped for ${att.id}: ${err}`);
        }
      }

      // 3. Fallback: Zotero fulltext cache file if present
      if (!text && Zotero.Fulltext && typeof Zotero.Fulltext.getItemCacheFile === "function" && Zotero.File && typeof Zotero.File.getContentsAsync === "function") {
        try {
          const cacheFile = Zotero.Fulltext.getItemCacheFile(att);
          if (cacheFile && cacheFile.exists()) {
            const raw = await Zotero.File.getContentsAsync(cacheFile);
            text = String(raw || "").trim();
          }
        } catch (err) {
          log(`Fulltext cache file read skipped for ${att.id}: ${err}`);
        }
      }

      // Split form-feed page breaks if present in raw text
      if (!pages && text && text.includes("\f")) {
        const splitPages = text.split("\f").map((s) => s.trim());
        if (splitPages.length >= 2) {
          pages = splitPages;
          totalPages = Math.max(totalPages, splitPages.length);
          if (this._copilotModule && typeof this._copilotModule.slicePagesText === "function") {
            text = this._copilotModule.slicePagesText(pages, { scopeMode: "full", maxChars: 120000 }).text;
          }
        }
      }

      const data = { fullText: text, pages, totalPages };
      if (text) {
        if (this._fulltextCache.size >= FULLTEXT_CACHE_LIMIT) {
          const oldestKey = this._fulltextCache.keys().next().value;
          if (oldestKey !== undefined) this._fulltextCache.delete(oldestKey);
        }
        this._fulltextCache.set(att.id, data);
      }
      return data;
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
      let pages = null;
      let totalPages = 0;
      let sourceAttachment = null;
      const activeReader = this._findReaderForCanonicalTarget(canonicalItem);
      try {
        const candidates = [];
        if (activeReader && activeReader.itemID) {
          const rAtt = Zotero.Items.get(activeReader.itemID);
          if (rAtt && rAtt.attachmentContentType === "application/pdf") {
            candidates.push(rAtt);
          }
        }
        const resolvedPdf = await resolveSourcePdfForItem(canonicalItem);
        if (resolvedPdf && resolvedPdf.attachment && !candidates.some((c) => c.id === resolvedPdf.attachment.id)) {
          candidates.push(resolvedPdf.attachment);
        }
        if (item && item.isAttachment() && item.attachmentContentType === "application/pdf") {
          if (!candidates.some((c) => c.id === item.id)) {
            candidates.push(item);
          }
        }
        for (const candAtt of candidates) {
          if (!sourceAttachment) sourceAttachment = candAtt;
          const textData = await this._readAttachmentTextData(candAtt, activeReader);
          if (textData && textData.fullText) {
            sourceAttachment = candAtt;
            pages = textData.pages || null;
            totalPages = textData.totalPages || (pages ? pages.length : 0);
            contextText = copilotMod.trimContextText(textData.fullText, copilotMod.DEFAULT_CONTEXT_MAX_CHARS);
            break;
          }
        }
      } catch (err) {
        log(`Context PDF extraction skipped: ${err}`);
      }

      if (!totalPages && activeReader) {
        const pInfo = this._getReaderPageInfo(canonicalItem);
        if (pInfo && pInfo.pagesCount) totalPages = pInfo.pagesCount;
      }

      const mode = jobId ? "job" : (contextText ? "text" : "meta");
      const modeLabel = mode === "job" ? "双语精读" : (mode === "text" ? "本地全文" : "题录摘要");

      const shortPaperLabel = copilotMod && typeof copilotMod.buildShortPaperPill === "function"
        ? copilotMod.buildShortPaperPill({ title, authors, date: safeField(canonicalItem, "date") })
        : (title.length > 20 ? `${title.slice(0, 20)}…` : title);

      return {
        canonicalItem,
        canonicalKey,
        itemKeys,
        sourceAttachment,
        title,
        shortPaperLabel,
        metadata,
        contextText,
        pages,
        totalPages,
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
      const st = this._multiPaperState;
      if (st && st.singleCanonicalKey && st.singleItem) {
        const t = this._resolveCanonicalTarget(st.singleItem);
        const match = !keySet.size || (t && (t.itemKeys || []).some((k) => keySet.has(k)));
        if (match) {
          const sess = this._copilotSessions.get(st.singleCanonicalKey);
          if (sess) sess.contextInfo = null;
          if (typeof st.loadSinglePaper === "function") {
            void st.loadSinglePaper(st.singleItem);
          }
        }
      }
    }

    _notifyPanesForCanonicalKey(canonicalKey, { messagesOnly = false, reasoningOnly = false, bodyOnly = false, outlineReasoningOnly = false, birdseyeReasoningOnly = false } = {}) {
      if (!birdseyeReasoningOnly) {
        for (const binding of [...this._paneBindings]) {
          if (!binding || !binding.body || !binding.body.isConnected) {
            this._paneBindings.delete(binding);
            continue;
          }
          if (binding.canonicalKey !== canonicalKey) continue;
          if (reasoningOnly && typeof binding.patchLiveReasoning === "function" && binding.patchLiveReasoning()) {
            continue;
          }
          if (bodyOnly && typeof binding.patchLiveBody === "function" && binding.patchLiveBody()) {
            continue;
          }
          if (outlineReasoningOnly && typeof binding.patchLiveOutlineReasoning === "function" && binding.patchLiveOutlineReasoning()) {
            continue;
          }
          if ((messagesOnly || reasoningOnly || bodyOnly) && typeof binding.renderMessages === "function") {
            binding.renderMessages();
          } else if (typeof binding.syncUi === "function") {
            binding.syncUi();
          }
        }
      }
      if (!messagesOnly && !reasoningOnly && !bodyOnly && !outlineReasoningOnly && this._birdseyeBindings) {
        for (const be of [...this._birdseyeBindings]) {
          if (!be || !be.root || !be.root.isConnected) {
            this._birdseyeBindings.delete(be);
            continue;
          }
          if (be.canonicalKey !== canonicalKey) continue;
          if (birdseyeReasoningOnly && typeof be.patchLiveReasoning === "function" && be.patchLiveReasoning()) {
            continue;
          }
          if (typeof be.render === "function") {
            be.render();
          }
        }
      }
      if (!messagesOnly && !reasoningOnly && !bodyOnly && !birdseyeReasoningOnly && this._leftOutlineBindings) {
        for (const lo of [...this._leftOutlineBindings]) {
          if (!lo || !lo.pane || !lo.pane.isConnected) {
            this._leftOutlineBindings.delete(lo);
            continue;
          }
          if (lo.canonicalKey !== canonicalKey) continue;
          if (outlineReasoningOnly && typeof lo.patchLiveReasoning === "function" && lo.patchLiveReasoning()) {
            continue;
          }
          if (typeof lo.render === "function") {
            lo.render();
          }
        }
      }
      // Bird's-Eye & Left-Sidebar Outline/Annotate streaming ticks must NEVER re-render Unified Workspace (prevents floating popup flicker!)
      if (birdseyeReasoningOnly || outlineReasoningOnly) {
        return;
      }
      // Keep Unified Workspace synced when open in single-paper mode (or update running dot in background)
      const st = this._multiPaperState;
      if (st && st.visible) {
        if (st.contextMode === "single" && st.singleCanonicalKey === canonicalKey && !st.pickerOpen && !st.studioDrawer) {
          const sess = this._copilotSessions.get(canonicalKey);
          const lastTurn = sess && Array.isArray(sess.turns) ? sess.turns[sess.turns.length - 1] : null;
          if (reasoningOnly && lastTurn && typeof st.patchLiveMultiReasoning === "function" && st.patchLiveMultiReasoning(lastTurn)) {
            return;
          }
          if (bodyOnly && lastTurn && typeof st.patchLiveMultiBody === "function" && st.patchLiveMultiBody(lastTurn)) {
            return;
          }
          if (typeof st.render === "function") {
            st.render();
          }
        } else if (typeof st.syncModeRunningDots === "function") {
          st.syncModeRunningDots();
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
      await note.saveTx();
      const toast = createProgressToast("明识 AI：已保存为 Zotero 笔记", this.iconUrl);
      toast.addDescription(`已添加到「${String(title || "当前文献").slice(0, 26)}」下`);
      toast.startCloseTimer(3500);
      return note;
    }

    async saveTemplateMarkdownAsNote(canonicalItem, { title, templateName = "论文精读卡", modeLabel = "本地全文", markdown = "" }) {
      if (!canonicalItem || !this._copilotModule) {
        throw new Error("当前条目无法保存精读笔记");
      }
      const cleanMd = String(markdown || "").trim();
      if (!cleanMd) {
        throw new Error("生成内容为空，无法写入笔记");
      }
      const html = this._copilotModule.buildTemplateNoteHtml({
        title,
        templateName,
        modeLabel,
        markdown: cleanMd,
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
      await note.saveTx();
      const toast = createProgressToast(`明识 AI：已写入「${templateName}」笔记`, this.iconUrl);
      toast.addDescription(`已自动保存为「${String(title || "当前文献").slice(0, 24)}」的子笔记`);
      toast.startCloseTimer(4200);
      return note;
    }

    async saveOutlineAsNote(canonicalItem, { title, modeLabel = "本地全文", outline = null }) {
      if (!canonicalItem || !this._copilotModule) {
        throw new Error("当前条目无法保存大纲笔记");
      }
      const html = this._copilotModule.buildOutlineNoteHtml({
        title,
        modeLabel,
        outline,
        createdAt: Date.now(),
      });
      if (!html) {
        throw new Error("暂无可保存的 AI 大纲内容");
      }
      const note = new Zotero.Item("note");
      note.libraryID = canonicalItem.libraryID || Zotero.Libraries.userLibraryID;
      if (canonicalItem.isRegularItem()) {
        note.parentID = canonicalItem.id;
      } else if (canonicalItem.parentItemID) {
        note.parentID = canonicalItem.parentItemID;
      }
      note.setNote(html);
      await note.saveTx();
      const toast = createProgressToast("明识 AI：已保存大纲笔记", this.iconUrl);
      toast.addDescription(`已添加到「${String(title || "当前文献").slice(0, 24)}」下`);
      toast.startCloseTimer(3800);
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

    async _revealCopilotSectionInWindow(win, { preferContextPane = false } = {}) {
      const hostWin = getHostWindow(win);
      if (!hostWin || !hostWin.document || !this._registeredPaneID) return false;
      const doc = hostWin.document;
      const paneID = this._registeredPaneID;
      const setTo = getWinGlobal("setTimeout", hostWin);
      const waitMs = (ms) => setTo
        ? new Promise((r) => (hostWin ? setTo.bind(hostWin) : setTo)(r, ms))
        : Promise.resolve();

      let activeDetails = null;

      // 1. Reader context-pane path (PDF/EPUB tabs)
      if (preferContextPane) {
        try {
          if (hostWin.ZoteroContextPane && hostWin.ZoteroContextPane.collapsed && typeof hostWin.ZoteroContextPane.togglePane === "function") {
            hostWin.ZoteroContextPane.togglePane();
            await waitMs(80);
          }
        } catch (err) {
          log(`ZoteroContextPane.togglePane skipped: ${err}`);
        }
        const contextPane = doc.getElementById("zotero-context-pane") || doc.querySelector("context-pane");
        if (contextPane) {
          try {
            if (contextPane.collapsed) {
              contextPane.collapsed = false;
            }
            if (contextPane.mode && contextPane.mode !== "item") {
              contextPane.mode = "item";
              await waitMs(40);
            }
          } catch {}
          const itemDeck = doc.getElementById("zotero-context-pane-item-deck") || contextPane.querySelector("deck");
          const selectedPanel = itemDeck && itemDeck.selectedPanel ? itemDeck.selectedPanel : null;
          if (selectedPanel) {
            activeDetails = selectedPanel.tagName && selectedPanel.tagName.toLowerCase() === "item-details"
              ? selectedPanel
              : selectedPanel.querySelector("item-details");
          }
          if (!activeDetails) {
            activeDetails = contextPane.querySelector("item-details");
          }
        }
      }

      // 2. Main library item-pane path (Zotero 11 multi-library-tab aware!)
      if (!activeDetails) {
        const itemPane = this._getActiveItemPaneInWindow(hostWin);
        if (itemPane) {
          try {
            if (itemPane.collapsed) {
              if (hostWin.ZoteroPane && typeof hostWin.ZoteroPane.toggleItemPane === "function") {
                hostWin.ZoteroPane.toggleItemPane();
              } else {
                itemPane.collapsed = false;
              }
              await waitMs(80);
            }
          } catch {}
          activeDetails = itemPane.querySelector("item-details");
        }
      }

      if (!activeDetails) {
        activeDetails = doc.querySelector("item-details");
      }
      if (!activeDetails) return false;

      // 3. Ensure custom sections are mounted, expand our collapsible section, and smoothly scroll to it
      try {
        if (typeof activeDetails.renderCustomSections === "function") {
          activeDetails.renderCustomSections();
        }
        const sectionElem =
          (typeof activeDetails.getPane === "function" ? activeDetails.getPane(paneID) : null) ||
          activeDetails.querySelector(`item-pane-custom-section[data-pane="${CSS.escape(paneID)}"]`);
        if (!sectionElem) return false;

        sectionElem.hidden = false;
        sectionElem.open = true;
        const collapsible = sectionElem.querySelector("collapsible-section");
        if (collapsible) collapsible.open = true;

        if (typeof activeDetails.scrollToPane === "function") {
          await activeDetails.scrollToPane(paneID, "smooth");
        } else if (typeof sectionElem.scrollIntoView === "function") {
          sectionElem.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return true;
      } catch (err) {
        log(`_revealCopilotSectionInWindow skipped: ${err}`);
        return false;
      }
    }

    _pruneSidebarHosts() {
      if (!this._sidebarHosts) this._sidebarHosts = new Set();
      for (const h of [...this._sidebarHosts]) {
        if (!h || !h.body || !h.body.isConnected) {
          this._sidebarHosts.delete(h);
        }
      }
    }

    _getActiveItemPaneInWindow(hostWin) {
      const win = getHostWindow(hostWin);
      const doc = win && win.document;
      if (!doc) return null;
      // Zotero 11 multi-library-tab: prefer the currently active libraryView's own itemPane!
      try {
        const lvPane = win.ZoteroPane && win.ZoteroPane.libraryView && win.ZoteroPane.libraryView.itemPane;
        if (lvPane && lvPane.isConnected) return lvPane;
      } catch {}
      try {
        const zpPane = win.ZoteroPane && win.ZoteroPane.itemPane;
        if (zpPane && zpPane.isConnected) return zpPane;
      } catch {}
      return doc.getElementById("zotero-item-pane") || doc.querySelector("item-pane") || null;
    }

    _isReaderTabSelected(hostWin) {
      const win = getHostWindow(hostWin);
      const ZTabs = (win && win.Zotero_Tabs) || (typeof Zotero_Tabs !== "undefined" ? Zotero_Tabs : null);
      if (!ZTabs) return false;
      const sid = ZTabs.selectedID || "";
      if (!sid || sid === "zotero-pane" || sid === "mingseek-ai-workspace-tab") return false;
      // Zotero 11 official multi-library-tab check: never misclassify a 2nd library tab as a PDF reader tab!
      if (typeof ZTabs.isLibraryTab === "function") {
        try {
          if (ZTabs.isLibraryTab(sid)) return false;
        } catch {}
      }
      if (Zotero.Reader && typeof Zotero.Reader.getByTabID === "function") {
        try {
          if (Zotero.Reader.getByTabID(sid)) return true;
        } catch {}
      }
      if (typeof ZTabs._getTab === "function") {
        try {
          const info = ZTabs._getTab(sid);
          const tabType = info && info.tab && String(info.tab.type || "");
          if (tabType) {
            if (tabType.startsWith("library")) return false;
            if (tabType.startsWith("reader")) return true;
            return false;
          }
        } catch {}
      }
      return true;
    }

    _isNativeSidebarCollapsed(hostWin) {
      const win = getHostWindow(hostWin);
      const doc = win && win.document;
      if (!doc) return true;
      if (this._isReaderTabSelected(win)) {
        if (win.ZoteroContextPane && typeof win.ZoteroContextPane.collapsed === "boolean") {
          return win.ZoteroContextPane.collapsed;
        }
        const cp = doc.getElementById("zotero-context-pane") || doc.querySelector("context-pane");
        return cp ? Boolean(cp.collapsed) : true;
      }
      const ip = this._getActiveItemPaneInWindow(win);
      return ip ? Boolean(ip.collapsed) : true;
    }

    _collapseNativeSidebarInWindow(hostWin) {
      const win = getHostWindow(hostWin);
      const doc = win && win.document;
      if (!doc) return false;
      try {
        if (this._isReaderTabSelected(win)) {
          if (win.ZoteroContextPane && !win.ZoteroContextPane.collapsed && typeof win.ZoteroContextPane.togglePane === "function") {
            win.ZoteroContextPane.togglePane();
            return true;
          }
          const cp = doc.getElementById("zotero-context-pane") || doc.querySelector("context-pane");
          if (cp && !cp.collapsed) {
            cp.collapsed = true;
            return true;
          }
          return false;
        }
        const ip = this._getActiveItemPaneInWindow(win);
        if (ip && !ip.collapsed) {
          if (win.ZoteroPane && typeof win.ZoteroPane.toggleItemPane === "function") {
            win.ZoteroPane.toggleItemPane();
          } else {
            ip.collapsed = true;
          }
          return true;
        }
      } catch {}
      return false;
    }

    _findPreferredSidebarHost(hostWin, { preferContextPane = null } = {}) {
      this._pruneSidebarHosts();
      const win = getHostWindow(hostWin);
      const wantContext = preferContextPane !== null ? Boolean(preferContextPane) : this._isReaderTabSelected(win);
      const list = [...this._sidebarHosts].filter((h) => !win || !h.doc || h.doc === win.document);
      if (!list.length) return null;
      // Prefer host matching active tab context-pane vs active library-view item-pane (Zotero 11 multi-library-tab!)
      const matching = list.filter((h) => Boolean(h.inContextPane) === wantContext);
      if (matching.length) {
        if (!wantContext && win) {
          const activeIp = this._getActiveItemPaneInWindow(win);
          if (activeIp) {
            const insideActive = matching.filter((h) => h.body && activeIp.contains(h.body));
            if (insideActive.length) return insideActive[insideActive.length - 1];
          }
        }
        return matching[matching.length - 1];
      }
      return list[list.length - 1];
    }

    _renderSidebarPlaceholder(body, hostWin, reasonText = "") {
      if (!body || !body.isConnected) return;
      const doc = body.ownerDocument;
      const root = doc && doc.getElementById(MULTI_STUDIO_ROOT_ID);
      if (root && root.parentNode === body) return;
      while (body.firstChild) body.removeChild(body.firstChild);
      const box = createHtmlEl(doc, "div", "ms-sb-placeholder");
      box.appendChild(createMingSeekLogoSvg(doc, 30));
      const st = this._multiPaperState;
      const modeName = st && st.viewMode === "tab" ? "独立页签" : (st && st.viewMode === "float" ? "浮空窗口" : "其他标签页侧边栏");
      box.appendChild(createHtmlEl(doc, "strong", "", reasonText || `明识 AI 正在「${modeName}」中运行`));
      box.appendChild(createHtmlEl(doc, "span", "", "随时可一键停靠回此处侧边栏，不丢当前对话与后台生成。"));
      const acts = createHtmlEl(doc, "div", "ms-sb-ph-acts");
      const dockBtn = createHtmlEl(doc, "button", "ms-sb-ph-btn is-primary", "停靠回此处侧边栏");
      dockBtn.type = "button";
      dockBtn.dataset.msPhAct = "dock-here";
      dockBtn.addEventListener("click", () => {
        if (this._multiPaperState && typeof this._multiPaperState.dockIntoBody === "function") {
          void this._multiPaperState.dockIntoBody(body);
        }
      });
      acts.appendChild(dockBtn);
      if (st && (st.viewMode === "tab" || st.viewMode === "float")) {
        const goBtn = createHtmlEl(doc, "button", "ms-sb-ph-btn", st.viewMode === "tab" ? "前往页签" : "显示浮空窗");
        goBtn.type = "button";
        goBtn.addEventListener("click", () => {
          if (typeof st.showWorkspace === "function") st.showWorkspace();
        });
        acts.appendChild(goBtn);
      }
      box.appendChild(acts);
      body.appendChild(box);
    }

    _findIndependentSideDockParent(doc) {
      if (!doc) return null;
      // Primary: #tabs-deck parent <hbox> inside #zotero-pane-stack (sits right below tab bar, parallel to #tabs-deck and #zotero-context-pane!)
      const tabsDeck = doc.getElementById("tabs-deck");
      if (tabsDeck && tabsDeck.parentNode) {
        return { parent: tabsDeck.parentNode, tabsDeck };
      }
      // Fallback: top-level horizontal #browser <hbox> containing #appcontent
      const browserBox = doc.getElementById("browser");
      if (browserBox) {
        return { parent: browserBox, tabsDeck: doc.getElementById("appcontent") || null };
      }
      return null;
    }

    _notifyLayoutResizeForDock(hostWin) {
      const win = getHostWindow(hostWin);
      if (!win) return;
      const fire = () => {
        try {
          const EvCtor = getWinGlobal("Event", win);
          if (EvCtor) win.dispatchEvent(new EvCtor("resize"));
        } catch {}
        try {
          const ZTabs = win.Zotero_Tabs;
          const sid = ZTabs && ZTabs.selectedID;
          const reader = sid && Zotero.Reader && typeof Zotero.Reader.getByTabID === "function"
            ? Zotero.Reader.getByTabID(sid)
            : null;
          if (reader) {
            for (const pWin of this._getReaderPdfViewWindows(reader)) {
              try {
                const pEv = pWin && pWin.Event;
                if (pEv) pWin.dispatchEvent(new pEv("resize"));
              } catch {}
            }
          }
        } catch {}
      };
      const rAF = getWinGlobal("requestAnimationFrame", win);
      if (rAF) {
        try { rAF.call(win, fire); return; } catch {}
      }
      const setTo = getWinGlobal("setTimeout", win);
      if (setTo) {
        try { setTo.call(win, fire, 24); return; } catch {}
      }
      fire();
    }

    _ensureIndependentSideDock(hostWin, onWidthChange = null) {
      const win = getHostWindow(hostWin);
      const doc = win && win.document;
      if (!doc) return null;
      const found = this._findIndependentSideDockParent(doc);
      if (!found || !found.parent) return null;
      const { parent, tabsDeck } = found;

      let shell = doc.getElementById(SIDE_DOCK_SHELL_ID);
      if (!shell) {
        shell = createHtmlEl(doc, "div");
        shell.id = SIDE_DOCK_SHELL_ID;
        const resizer = createHtmlEl(doc, "div", "ms-side-dock-resizer");
        resizer.title = "左右拖动调整明识侧边栏宽度 · 双击恢复默认宽度";
        const host = createHtmlEl(doc, "div", "ms-side-dock-host");
        shell.appendChild(resizer);
        shell.appendChild(host);
        parent.appendChild(shell);

        const applyWidth = (nextW, persist = false) => {
          const curVw = Number(win.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 1280;
          const maxW = Math.max(400, Math.round(curVw * 0.72));
          const clamped = Math.max(340, Math.min(maxW, Math.round(Number(nextW) || 440)));
          shell.style.width = `${clamped}px`;
          if (this._multiPaperState) {
            this._multiPaperState.dockWidth = clamped;
          }
          const stRoot = doc.getElementById(MULTI_STUDIO_ROOT_ID);
          if (stRoot) stRoot.classList.toggle("is-narrow", clamped < 540);
          if (typeof onWidthChange === "function") onWidthChange(clamped);
          if (persist) {
            try { setPref("studioDockWidth", clamped); } catch {}
          }
          return clamped;
        };

        resizer.addEventListener("dblclick", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          applyWidth(440, true);
          this._notifyLayoutResizeForDock(win);
        });

        resizer.addEventListener("mousedown", (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          const startX = ev.clientX;
          const origW = Math.round(shell.getBoundingClientRect().width || Number(this._multiPaperState && this._multiPaperState.dockWidth) || 440);
          const ctxPane = doc.getElementById("zotero-context-pane");
          const prevDeckPe = tabsDeck ? tabsDeck.style.pointerEvents : "";
          const prevCtxPe = ctxPane ? ctxPane.style.pointerEvents : "";
          shell.classList.add("is-resizing");
          if (tabsDeck) tabsDeck.style.pointerEvents = "none";
          if (ctxPane) ctxPane.style.pointerEvents = "none";

          const onMove = (mv) => {
            applyWidth(origW - (mv.clientX - startX), false);
          };
          const onUp = () => {
            try {
              shell.classList.remove("is-resizing");
              if (tabsDeck) tabsDeck.style.pointerEvents = prevDeckPe;
              if (ctxPane) ctxPane.style.pointerEvents = prevCtxPe;
              win.removeEventListener("mousemove", onMove, true);
              win.removeEventListener("mouseup", onUp, true);
              const finalW = Math.round(shell.getBoundingClientRect().width || origW);
              applyWidth(finalW, true);
              this._notifyLayoutResizeForDock(win);
            } catch {}
          };
          win.addEventListener("mousemove", onMove, true);
          win.addEventListener("mouseup", onUp, true);
        });
      } else if (shell.parentNode !== parent) {
        parent.appendChild(shell);
      }

      const host = shell.querySelector(".ms-side-dock-host");
      if (!host) return null;
      return { shell, host, parent, tabsDeck };
    }

    _installSelectionFollowMonitor(win) {
      if (!win || !win.document) return;
      if (!this._selectionFollowCleanups) this._selectionFollowCleanups = new Map();
      if (this._selectionFollowCleanups.has(win)) return;
      const doc = win.document;
      const setTo = getWinGlobal("setTimeout", win);
      const clearTo = getWinGlobal("clearTimeout", win);
      let timerId = 0;

      const scheduleSync = () => {
        const st = this._multiPaperState;
        if (!st || !st.visible || st.hostWin !== win) return;
        if (st.contextMode !== "single" && st.contextMode !== "multi") return;
        if (this._isReaderTabSelected(win)) return;
        if (timerId && clearTo) {
          try { clearTo.call(win, timerId); } catch {}
          timerId = 0;
        }
        const run = () => {
          timerId = 0;
          const cur = this._multiPaperState;
          if (!cur || !cur.visible || cur.hostWin !== win) return;
          if (cur.contextMode === "multi") {
            if (this._isReaderTabSelected(win)) return;
            try {
              const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane();
              const sel = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
              const targets = [];
              const seen = new Set();
              for (const it of sel) {
                if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
                const t = this._resolveCanonicalTarget(it);
                if (!t || !t.canonicalItem || seen.has(t.canonicalKey)) continue;
                if (typeof t.canonicalItem.isNote === "function" && t.canonicalItem.isNote()) continue;
                if (typeof t.canonicalItem.isRegularItem === "function" && !t.canonicalItem.isRegularItem() && t.canonicalItem.attachmentContentType !== "application/pdf") continue;
                seen.add(t.canonicalKey);
                targets.push(t);
              }
              const selSig = targets.map((t) => t.canonicalKey).join("|");
              if (selSig === (cur.lastMultiSelSig || "")) return;
              cur.lastMultiSelSig = selSig;
              const isStreamingMulti = Boolean(cur.modeStreaming && cur.modeStreaming.multi);
              const hasTurns = Array.isArray(cur.turns) && cur.turns.length > 0;
              if (!hasTurns && !isStreamingMulti && !cur.pickerOpen && targets.length >= 1 && typeof cur.syncMultiPapersFromItems === "function") {
                void cur.syncMultiPapersFromItems(targets.map((t) => t.canonicalItem));
              } else if (typeof cur.render === "function") {
                cur.render();
              }
            } catch {}
            return;
          }
          if (cur.contextMode !== "single" || this._isReaderTabSelected(win)) return;
          try {
            const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane();
            const sel = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
            if (sel.length !== 1) return;
            const target = this._resolveCanonicalTarget(sel[0]);
            if (!target || !target.canonicalItem) return;
            if (typeof target.canonicalItem.isNote === "function" && target.canonicalItem.isNote()) return;
            if (target.canonicalKey && target.canonicalKey !== cur.singleCanonicalKey && typeof cur.loadSinglePaper === "function") {
              void cur.loadSinglePaper(target.canonicalItem);
            }
          } catch {}
        };
        if (setTo) {
          try { timerId = setTo.call(win, run, 110); } catch { run(); }
        } else {
          run();
        }
      };

      const isFromItemTree = (ev) => {
        const t = ev && ev.target;
        if (!t || typeof t.closest !== "function") return false;
        return Boolean(t.closest("#zotero-items-tree, .virtualized-table, item-tree"));
      };
      const onSelect = (ev) => {
        if (isFromItemTree(ev)) scheduleSync();
      };
      const onMouseUp = (ev) => {
        if (ev && ev.button === 0 && isFromItemTree(ev)) scheduleSync();
      };
      const onKeyUp = (ev) => {
        const k = ev && ev.key;
        const isSelectAll = (ev && (ev.ctrlKey || ev.metaKey) && (k === "a" || k === "A"));
        if ((isSelectAll || k === "ArrowUp" || k === "ArrowDown" || k === "Home" || k === "End" || k === "PageUp" || k === "PageDown" || k === "Shift") && isFromItemTree(ev)) {
          scheduleSync();
        }
      };

      doc.addEventListener("select", onSelect, true);
      doc.addEventListener("mouseup", onMouseUp, true);
      doc.addEventListener("keyup", onKeyUp, true);
      this._selectionFollowCleanups.set(win, () => {
        if (timerId && clearTo) {
          try { clearTo.call(win, timerId); } catch {}
        }
        try { doc.removeEventListener("select", onSelect, true); } catch {}
        try { doc.removeEventListener("mouseup", onMouseUp, true); } catch {}
        try { doc.removeEventListener("keyup", onKeyUp, true); } catch {}
      });
    }

    _uninstallSelectionFollowMonitor(win) {
      if (!this._selectionFollowCleanups || !win) return;
      const fn = this._selectionFollowCleanups.get(win);
      if (typeof fn === "function") {
        try { fn(); } catch {}
      }
      this._selectionFollowCleanups.delete(win);
    }

    _registerTabSwitchObserver() {
      if (this._tabNotifierID || !Zotero.Notifier || typeof Zotero.Notifier.registerObserver !== "function") return;
      try {
        const self = this;
        this._tabNotifierID = Zotero.Notifier.registerObserver(
          {
            notify(event, type) {
              if (type !== "tab" || (event !== "select" && event !== "add")) return;
              const win = getHostWindow();
              const setTo = getWinGlobal("setTimeout", win);
              const syncActiveWindowUi = () => {
                try {
                  if (win) {
                    self._mountMainToolbarLogoButton(win);
                    self._syncSidenavIconsInWindow(win);
                  }
                  const activeTabID = win && win.Zotero_Tabs && win.Zotero_Tabs.selectedID;
                  const reader = activeTabID && Zotero.Reader && typeof Zotero.Reader.getByTabID === "function"
                    ? Zotero.Reader.getByTabID(activeTabID)
                    : null;
                  const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
                  if (reader && rDoc) self._setupReaderLeftOutline(reader, rDoc);
                } catch {}
              };
              if (setTo) {
                try { setTo.call(win, syncActiveWindowUi, 90); } catch {}
              } else {
                syncActiveWindowUi();
              }
              if (event === "select") {
                const st = self._multiPaperState;
                if (st && st.visible && typeof st.syncSidebarHostForActiveTab === "function") {
                  if (setTo) {
                    try { setTo.call(win, () => void st.syncSidebarHostForActiveTab(), 60); } catch {}
                  } else {
                    void st.syncSidebarHostForActiveTab();
                  }
                }
              }
            },
          },
          ["tab"],
          "mingseek-tab-sync"
        );
      } catch (err) {
        log(`Tab switch observer skipped: ${err}`);
      }
    }

    async openCopilotForSelectedItem(win, { view = "chat", autoGenerateOutline = false } = {}) {
      const hostWin = getHostWindow(win);
      const zoteroPane = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
      const selected = zoteroPane ? zoteroPane.getSelectedItems() : [];
      if (!selected.length) return;
      const target = this._resolveCanonicalTarget(selected[0]);
      if (target && view === "outline") {
        const openedLeft = await this.openLeftOutlineForItem(selected[0], {
          hostWin,
          autoGenerate: autoGenerateOutline,
          openReaderIfClosed: true,
        });
        if (openedLeft) return;
      }
      if (!target) return;
      await this.openMultiPaperStudioForItems([target.canonicalItem], hostWin, {
        contextMode: "single",
        preferViewMode: (this._multiPaperState && this._multiPaperState.visible) ? this._multiPaperState.viewMode : "dock",
      });
    }

    async openCopilotFromReader(reader) {
      const hostWin = (reader && reader._window) || getHostWindow();
      const att = reader && reader.itemID ? Zotero.Items.get(reader.itemID) : null;
      const target = this._resolveCanonicalTarget(att);
      const curState = this._multiPaperState;
      const keepView = curState && curState.visible && (curState.viewMode === "float" || curState.viewMode === "tab")
        ? curState.viewMode
        : "dock";
      await this.openMultiPaperStudioForItems(target ? [target.canonicalItem] : [], hostWin, {
        contextMode: "single",
        preferViewMode: keepView,
        preferContextPane: true,
      });
    }

    _hideReaderAltCollector(rDoc) {
      try {
        const el = rDoc && rDoc.getElementById("mingseek-alt-collector");
        if (el && el.parentNode) el.parentNode.removeChild(el);
      } catch {}
    }

    _renderReaderAltCollector(reader, rDoc, canonicalItem, session) {
      if (!rDoc || !rDoc.body || !session) return;
      const list = Array.isArray(session.selectedSnippets) ? session.selectedSnippets : [];
      if (!list.length) {
        this._hideReaderAltCollector(rDoc);
        return;
      }
      this._ensureReaderPopupStyle(rDoc);
      let dock = rDoc.getElementById("mingseek-alt-collector");
      if (!dock) {
        dock = createHtmlEl(rDoc, "div");
        dock.id = "mingseek-alt-collector";
        rDoc.body.appendChild(dock);
      }
      while (dock.firstChild) dock.removeChild(dock.firstChild);
      dock.appendChild(createMingSeekLogoSvg(rDoc, 15));

      dock.appendChild(createHtmlEl(rDoc, "span", "ms-ac-txt", `已跨页收集 ${list.length} 段选区`));

      const pagesWrap = createHtmlEl(rDoc, "span", "ms-ac-pages");
      const maxJumpChips = 5;
      list.slice(0, maxJumpChips).forEach((sn, idx) => {
        const pTxt = sn && sn.pageIndex >= 0
          ? `P${sn.pageIndex + 1}`
          : (sn && sn.pageLabel ? `P${sn.pageLabel}` : `#${idx + 1}`);
        const pBtn = createHtmlEl(rDoc, "button", "ms-ac-page", pTxt);
        pBtn.type = "button";
        const prev = String((sn && sn.text) || "").replace(/\s+/g, " ").slice(0, 80);
        pBtn.title = `点击跳转到 ${pTxt}：${prev}`;
        pBtn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const hostWin = (reader && reader._window) || getHostWindow();
          void this._jumpToCollectedSnippet(canonicalItem, session, sn, hostWin);
        });
        pagesWrap.appendChild(pBtn);
      });
      if (list.length > maxJumpChips) {
        pagesWrap.appendChild(createHtmlEl(rDoc, "span", "ms-ac-txt", `+${list.length - maxJumpChips}`));
      }
      dock.appendChild(pagesWrap);

      const sendBtn = createHtmlEl(rDoc, "button", "ms-ac-btn is-primary", "发给 AI 提问");
      sendBtn.type = "button";
      sendBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._hideReaderAltCollector(rDoc);
        const hostWin = (reader && reader._window) || getHostWindow();
        const curState = this._multiPaperState;
        const keepView = curState && curState.visible && (curState.viewMode === "float" || curState.viewMode === "tab")
          ? curState.viewMode
          : "dock";
        void this.openMultiPaperStudioForItems([canonicalItem], hostWin, {
          contextMode: "single",
          preferViewMode: keepView,
          preferContextPane: true,
        }).then(() => {
          const st = this._multiPaperState;
          if (st && typeof st.focusTextarea === "function") st.focusTextarea();
        });
      });
      dock.appendChild(sendBtn);

      const clearBtn = createHtmlEl(rDoc, "button", "ms-ac-btn is-ghost", "清空");
      clearBtn.type = "button";
      clearBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        session.selectedSnippets = [];
        session.selectedText = "";
        this._syncQuoteHighlightsForSession(canonicalItem, session);
        this._hideReaderAltCollector(rDoc);
        if (this._multiPaperState && typeof this._multiPaperState.render === "function") {
          try { this._multiPaperState.render(); } catch {}
        }
      });
      dock.appendChild(clearBtn);

      const closeBtn = createHtmlEl(rDoc, "button", "ms-ac-btn is-ghost", "×");
      closeBtn.type = "button";
      closeBtn.title = "仅收起提示条（已收集选区仍保留在明识 AI 输入框）";
      closeBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this._hideReaderAltCollector(rDoc);
      });
      dock.appendChild(closeBtn);
    }

    async _collectCrossPageReaderSnippet(reader, rDoc, snippetObj) {
      const cleanSel = String((snippetObj && snippetObj.text) || "").trim().slice(0, 3500);
      if (!cleanSel) return;
      const att = reader && reader.itemID ? Zotero.Items.get(reader.itemID) : null;
      const target = this._resolveCanonicalTarget(att);
      if (!target) return;

      const session = this._getCopilotSession(target.canonicalKey);
      const normalizedSnippet = {
        ...snippetObj,
        text: cleanSel,
        attachmentID: (snippetObj && snippetObj.attachmentID) || (reader ? reader.itemID : null),
      };
      if (this._copilotModule && typeof this._copilotModule.mergeSelectionSnippet === "function") {
        session.selectedSnippets = this._copilotModule.mergeSelectionSnippet(session.selectedSnippets, normalizedSnippet, 8);
        session.selectedText = this._copilotModule.formatSelectedSnippetsForPrompt(session.selectedSnippets);
      } else {
        session.selectedSnippets = [...(session.selectedSnippets || []), normalizedSnippet].slice(-8);
        session.selectedText = session.selectedSnippets.map((s) => s.text).join("\n\n");
      }
      this._syncQuoteHighlightsForSession(target.canonicalItem, session);

      // Dismiss native PDF selection cleanly so user can immediately scroll to next page without clicking away
      const clearNativeSel = () => {
        for (const pdfWin of this._getReaderPdfViewWindows(reader)) {
          try { pdfWin.getSelection()?.removeAllRanges(); } catch {}
        }
        try {
          const ir = waiveXray(reader && reader._internalReader);
          const pv = waiveXray(ir && ir._primaryView);
          if (pv && typeof pv.clearSelection === "function") pv.clearSelection();
        } catch {}
      };
      clearNativeSel();
      try {
        const hostWin = (reader && reader._window) || getHostWindow();
        const setTo = getWinGlobal("setTimeout", hostWin);
        if (setTo) (hostWin ? setTo.bind(hostWin) : setTo)(clearNativeSel, 35);
      } catch {}

      this._renderReaderAltCollector(reader, rDoc, target.canonicalItem, session);

      // If AI workspace is already open on this paper, refresh chips live without stealing focus
      const st = this._multiPaperState;
      if (st && st.visible && st.singleCanonicalKey === target.canonicalKey && typeof st.render === "function") {
        try { st.render(); } catch {}
      }
    }

    async askAboutReaderSelection(reader, selectionPayload, { actionId = null, customPrompt = null } = {}) {
      const snippetObj =
        typeof selectionPayload === "string"
          ? { text: selectionPayload, pageIndex: -1, pageLabel: "", attachmentID: reader ? reader.itemID : null, annotation: null }
          : (selectionPayload || {});
      const cleanSel = String(snippetObj.text || "").trim().slice(0, 3500);
      if (!cleanSel) return;
      const att = reader && reader.itemID ? Zotero.Items.get(reader.itemID) : null;
      const target = this._resolveCanonicalTarget(att);
      if (!target) return;

      const session = this._getCopilotSession(target.canonicalKey);
      const normalizedSnippet = {
        ...snippetObj,
        text: cleanSel,
        attachmentID: snippetObj.attachmentID || (reader ? reader.itemID : null),
      };

      const hasImmediateAction = Boolean(actionId || customPrompt);
      if (!hasImmediateAction) {
        if (this._copilotModule && typeof this._copilotModule.mergeSelectionSnippet === "function") {
          session.selectedSnippets = this._copilotModule.mergeSelectionSnippet(session.selectedSnippets, normalizedSnippet, 8);
          session.selectedText = this._copilotModule.formatSelectedSnippetsForPrompt(session.selectedSnippets);
          this._syncQuoteHighlightsForSession(target.canonicalItem, session);
          for (const pdfWin of this._getReaderPdfViewWindows(reader)) {
            try { pdfWin.getSelection()?.removeAllRanges(); } catch {}
          }
        } else {
          session.selectedSnippets = [normalizedSnippet];
          session.selectedText = cleanSel;
        }
      }

      try {
        const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
        if (rDoc) this._hideReaderAltCollector(rDoc);
      } catch {}

      const hostWin = (reader && reader._window) || getHostWindow();
      const curState = this._multiPaperState;
      const keepView = curState && curState.visible && (curState.viewMode === "float" || curState.viewMode === "tab")
        ? curState.viewMode
        : "dock";
      await this.openMultiPaperStudioForItems([target.canonicalItem], hostWin, {
        contextMode: "single",
        preferViewMode: keepView,
        preferContextPane: true,
      });
      const st = this._multiPaperState;
      const actionArg = customPrompt || actionId;
      if (actionArg && st && typeof st.runSingleSelectionAction === "function") {
        void Promise.resolve(st.runSingleSelectionAction(actionArg, normalizedSnippet)).catch((err) => {
          log(`runSingleSelectionAction failed: ${err}`);
          if (st.modeErrors) st.modeErrors.single = (err && err.message) || String(err);
          st.singleErrorKey = target.canonicalKey;
          if (typeof st.render === "function") {
            try { st.render(); } catch {}
          }
        });
      } else if (st && typeof st.focusTextarea === "function") {
        st.focusTextarea();
      }
    }


    _isWrapperAlive(obj) {
      if (!obj) return false;
      try {
        if (typeof Components !== "undefined" && Components.utils && typeof Components.utils.isDeadWrapper === "function") {
          if (Components.utils.isDeadWrapper(obj)) return false;
        }
        return true;
      } catch {
        return false;
      }
    }

    _cleanupStaleNoteAiTriggers(preferredWin = null) {
      const stripFromDoc = (d) => {
        try {
          if (!d || !this._isWrapperAlive(d)) return;
          const btn = d.getElementById("mingseek-note-ai-trigger");
          if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
        } catch {}
      };
      try {
        const instances = (Zotero.Notes && Array.isArray(Zotero.Notes._editorInstances))
          ? Zotero.Notes._editorInstances
          : [];
        for (const inst of instances) {
          if (!inst || !this._isWrapperAlive(inst)) continue;
          const iw = inst._iframeWindow || inst.iframeWindow || (inst.contentWindow ? inst.contentWindow : null);
          if (iw && this._isWrapperAlive(iw)) stripFromDoc(iw.document);
          else if (inst.ownerDocument) stripFromDoc(inst.ownerDocument);
        }
      } catch {}
      try {
        const wins = [];
        const hw = getHostWindow(preferredWin);
        if (hw) wins.push(hw);
        if (Zotero.getMainWindows) {
          for (const w of Zotero.getMainWindows()) {
            if (w && !wins.includes(w)) wins.push(w);
          }
        }
        for (const w of wins) {
          const d = w && w.document;
          if (!d) continue;
          stripFromDoc(d);
          const iframes = d.querySelectorAll('iframe[src*="note-editor"], iframe.note-editor-iframe');
          for (const fr of iframes) {
            try {
              if (fr && fr.contentWindow && this._isWrapperAlive(fr.contentWindow)) {
                stripFromDoc(fr.contentWindow.document);
              }
            } catch {}
          }
        }
      } catch {}
    }

    _registerCopilotItemPane() {
      if (!Zotero.ItemPaneManager || typeof Zotero.ItemPaneManager.registerSection !== "function") {
        log("Zotero.ItemPaneManager.registerSection unavailable; skipping Copilot section");
        return;
      }
      if (this._registeredPaneID) return;
      try {
        const self = this;
        const paneID = Zotero.ItemPaneManager.registerSection({
          paneID: COPILOT_PANE_ID,
          pluginID: this.id,
          header: {
            l10nID: "mingseek-copilot-section-header",
            icon: this.iconUrl,
          },
          sidenav: {
            l10nID: "mingseek-copilot-section-sidenav",
            icon: this.icon20Url,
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
            // CRITICAL: Rescue unified workspace root BEFORE Zotero tears down a closing PDF tab's sidebar!
            try {
              const doc = body && body.ownerDocument;
              const root = doc && doc.getElementById(MULTI_STUDIO_ROOT_ID);
              if (root && body && body.contains(root)) {
                (doc.documentElement || doc.body).appendChild(root);
              }
            } catch {}
            if (self._sidebarHosts) {
              for (const h of [...self._sidebarHosts]) {
                if (h.body === body) self._sidebarHosts.delete(h);
              }
            }
            for (const binding of [...self._paneBindings]) {
              if (binding.body === body) {
                self._paneBindings.delete(binding);
              }
            }
            const st = self._multiPaperState;
            if (st && st.viewMode === "dock" && typeof st.syncSidebarHostForActiveTab === "function") {
              void st.syncSidebarHostForActiveTab();
            }
          },
        });
        if (paneID) {
          this._registeredPaneID = paneID;
          log(`Registered ItemPane section: ${paneID}`);
        } else {
          log("registerSection returned false (check FTL / options)");
        }
      } catch (err) {
        log(`registerSection failed: ${err}`);
      }
    }

    _ensureReaderPopupStyle(doc) {
      if (!doc || doc.getElementById("mingseek-reader-popup-style")) return;
      const style = createHtmlEl(doc, "style");
      style.id = "mingseek-reader-popup-style";
      style.textContent = `
        .ms-sel-bar {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 2px 3px;
          width: 100%;
          box-sizing: border-box;
        }
        .ms-sel-brand {
          display: inline-flex;
          align-items: center;
          padding: 0 3px 0 1px;
          flex: 0 0 auto;
        }
        button.ms-sel-btn {
          appearance: none;
          border: none;
          background: transparent;
          color: inherit;
          border-radius: 5px;
          padding: 3px 7px;
          font-size: 12px;
          font-weight: 500;
          line-height: 1.3;
          cursor: pointer;
          white-space: nowrap;
          transition: background 110ms ease, color 110ms ease;
        }
        button.ms-sel-btn:hover {
          background: rgba(37, 99, 235, 0.14);
          color: #1d4ed8;
        }
        .ms-sel-bar {
          flex-wrap: wrap;
          max-width: 440px;
        }
        button.ms-sel-btn-custom {
          background: rgba(37, 99, 235, 0.07);
          color: #1e40af;
        }
        button.ms-sel-btn-custom:hover {
          background: rgba(37, 99, 235, 0.16);
          color: #1d4ed8;
        }
        button.ms-sel-btn-collect {
          margin-left: auto;
          font-weight: 600;
          color: #2563eb;
        }
        #mingseek-alt-collector {
          position: fixed;
          left: 50%;
          bottom: 18px;
          transform: translateX(-50%);
          z-index: 2147483000;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 7px 12px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.92);
          color: #f8fafc;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.28);
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
          font-size: 12.5px;
          line-height: 1.3;
          max-width: calc(100vw - 32px);
          backdrop-filter: blur(8px);
        }
        #mingseek-alt-collector .ms-ac-txt {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 280px;
        }
        #mingseek-alt-collector button.ms-ac-btn {
          appearance: none;
          border: none;
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        #mingseek-alt-collector button.ms-ac-btn.is-primary {
          background: #3b82f6;
          color: #ffffff;
        }
        #mingseek-alt-collector button.ms-ac-btn.is-primary:hover {
          background: #2563eb;
        }
        #mingseek-alt-collector button.ms-ac-btn.is-ghost {
          background: rgba(255, 255, 255, 0.14);
          color: #e2e8f0;
        }
        #mingseek-alt-collector .ms-ac-pages {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          flex-wrap: nowrap;
        }
        #mingseek-alt-collector button.ms-ac-page {
          appearance: none;
          border: 1px solid rgba(147, 197, 253, 0.45);
          border-radius: 999px;
          padding: 2px 7px;
          font-size: 11.5px;
          font-weight: 600;
          background: rgba(59, 130, 246, 0.22);
          color: #dbeafe;
          cursor: pointer;
          white-space: nowrap;
        }
        #mingseek-alt-collector button.ms-ac-page:hover {
          background: rgba(59, 130, 246, 0.48);
          color: #ffffff;
        }
        #mingseek-alt-collector button.ms-ac-btn.is-ghost:hover {
          background: rgba(255, 255, 255, 0.24);
        }
      `;
      (doc.head || doc.documentElement).appendChild(style);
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
          const rawAnn = params && params.annotation ? params.annotation : null;
          const selectedText = String((rawAnn && rawAnn.text) || (params && params.text) || "").trim();
          if (!selectedText || !doc || typeof append !== "function") return;

          // Deep-clone annotation metadata out of the reader iframe compartment
          let clonedAnn = null;
          if (rawAnn) {
            try {
              clonedAnn = JSON.parse(JSON.stringify({
                type: rawAnn.type || "highlight",
                text: rawAnn.text || selectedText,
                pageLabel: rawAnn.pageLabel || "",
                sortIndex: rawAnn.sortIndex || "",
                position: rawAnn.position || null,
              }));
            } catch {
              clonedAnn = null;
            }
          }
          const pageIndex =
            clonedAnn && clonedAnn.position && typeof clonedAnn.position.pageIndex === "number"
              ? clonedAnn.position.pageIndex
              : -1;
          const snippet = {
            text: selectedText,
            pageIndex,
            pageLabel: (clonedAnn && clonedAnn.pageLabel) || (pageIndex >= 0 ? String(pageIndex + 1) : ""),
            attachmentID: reader ? reader.itemID : null,
            annotation: clonedAnn,
          };

          this._ensureReaderPopupStyle(doc);

          // v0.8.5 Alt / Option hold-to-collect cross-page selection mode!
          const cfgNow = this.getConfig();
          const isAltCollect = Boolean(
            cfgNow.altMultiSelect
            && (this._altHeldState.held || (Date.now() - (this._altHeldState.lastAltMouseUpAt || 0) < 850))
          );
          if (isAltCollect) {
            this._altHeldState.lastAltMouseUpAt = 0;
            void this._collectCrossPageReaderSnippet(reader, doc, snippet);
            return;
          }

          const bar = createHtmlEl(doc, "div", "ms-sel-bar");
          const brand = createHtmlEl(doc, "span", "ms-sel-brand");
          brand.title = "明识 AI 研读";
          brand.appendChild(createMingSeekLogoSvg(doc, 14));
          bar.appendChild(brand);

          const actions = (this._copilotModule && this._copilotModule.SELECTION_ACTIONS) || [
            { id: "explain", label: "解释", title: "解释这段内容" },
            { id: "translate", label: "翻译", title: "学术翻译这段内容" },
          ];
          for (const act of actions) {
            const b = createHtmlEl(doc, "button", "ms-sel-btn", act.label);
            b.type = "button";
            b.title = act.title || act.label;
            b.addEventListener("mousedown", (ev) => ev.stopPropagation());
            b.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              void this.askAboutReaderSelection(reader, snippet, { actionId: act.id });
            });
            bar.appendChild(b);
          }

          // v0.8.5 User-pinned custom prompts in PDF selection popup (up to 4)
          const popupCustomPrompts = (this._copilotModule && typeof this._copilotModule.getSelectionPopupCustomPrompts === "function")
            ? this._copilotModule.getSelectionPopupCustomPrompts(this.loadCustomPrompts())
            : [];
          for (const qp of popupCustomPrompts) {
            const cb = createHtmlEl(doc, "button", "ms-sel-btn ms-sel-btn-custom", qp.label);
            cb.type = "button";
            cb.title = `${qp.label}：${String(qp.prompt || "").slice(0, 90)}`;
            cb.addEventListener("mousedown", (ev) => ev.stopPropagation());
            cb.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              void this.askAboutReaderSelection(reader, snippet, { customPrompt: qp });
            });
            bar.appendChild(cb);
          }

          const collectBtn = createHtmlEl(doc, "button", "ms-sel-btn ms-sel-btn-collect", "+ 引用");
          collectBtn.type = "button";
          collectBtn.title = "加入右侧输入框引用列表（按住 Alt/Option 划词可跨页连续收集多段）";
          collectBtn.addEventListener("mousedown", (ev) => ev.stopPropagation());
          collectBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            void this.askAboutReaderSelection(reader, snippet, { actionId: null });
          });
          bar.appendChild(collectBtn);

          append(bar);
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

    _injectReaderToolbarButton(reader, doc, append = null, { forceReplace = false } = {}) {
      if (!doc) return;
      // v0.10.7: clean up any stale standalone crop toolbar button left by earlier versions
      const existingCrop = doc.getElementById("mingseek-reader-toolbar-crop-btn");
      if (existingCrop) {
        try { if (existingCrop.parentNode) existingCrop.parentNode.removeChild(existingCrop); } catch {}
      }
      const existing = doc.getElementById("mingseek-reader-toolbar-ai-btn");
      if (existing) {
        if (!forceReplace) return;
        try { if (existing.parentNode) existing.parentNode.removeChild(existing); } catch {}
      }

      const btn = createHtmlEl(doc, "button", "toolbar-button");
      btn.id = "mingseek-reader-toolbar-ai-btn";
      btn.type = "button";
      btn.title = `明识 AI 研读${this._getToggleShortcutTip()}（点击展开右侧对话）`;
      btn.setAttribute("aria-label", "明识 AI 研读");
      btn.style.cssText =
        "display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;" +
        "padding:0;margin:0 2px;border-radius:5px;cursor:pointer;flex:0 0 auto;";
      // Inline vector SVG works reliably inside sandboxed resource:// PDF reader iframes (chrome:// img is blocked!)
      btn.appendChild(createMingSeekLogoSvg(doc, 18));

      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        void this.openCopilotFromReader(reader);
      });

      this._readerToolbarButtons = this._readerToolbarButtons || new Set();
      // Place cleanly in top-left toolbar BEFORE #pageNumber so we sit right next to page arrows and never split pageNumber / numPages
      const startBar = doc.querySelector(".toolbar .start");
      if (startBar) {
        const pageInput = doc.getElementById("pageNumber");
        if (pageInput && pageInput.parentNode === startBar) {
          startBar.insertBefore(btn, pageInput);
        } else {
          startBar.appendChild(btn);
        }
        this._readerToolbarButtons.add(btn);
      } else if (typeof append === "function") {
        append(btn);
      }
    }

    _patchExistingReaders() {
      try {
        const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
        for (const reader of readers) {
          const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
          if (rDoc && rDoc.querySelector(".toolbar .start")) {
            this._injectReaderToolbarButton(reader, rDoc, null, { forceReplace: true });
          }
          if (rDoc) {
            this._setupReaderLeftOutline(reader, rDoc);
          }
        }
      } catch (err) {
        log(`_patchExistingReaders skipped: ${err}`);
      }
    }

    _registerReaderToolbarListener() {
      if (!Zotero.Reader || typeof Zotero.Reader.registerEventListener !== "function") {
        log("Zotero.Reader.registerEventListener unavailable; skipping Reader toolbar button");
        return;
      }
      if (this._readerToolbarHandler) return;
      this._readerToolbarButtons = this._readerToolbarButtons || new Set();
      const handler = (event) => {
        try {
          const { reader, doc, append } = event || {};
          this._injectReaderToolbarButton(reader, doc, append);
          this._setupReaderLeftOutline(reader, doc);
        } catch (err) {
          log(`renderToolbar handler error: ${err}`);
        }
      };
      try {
        Zotero.Reader.registerEventListener("renderToolbar", handler, this.id);
        this._readerToolbarHandler = handler;
      } catch (err) {
        log(`registerEventListener(renderToolbar) failed: ${err}`);
      }
    }

    loadOutlineSettings() {
      const copilotMod = this._copilotModule;
      const raw = getPref(PREF_OUTLINE_SETTINGS, "");
      if (copilotMod && typeof copilotMod.normalizeOutlineSettings === "function") {
        return copilotMod.normalizeOutlineSettings(raw);
      }
      return {
        activePresetId: "default",
        presets: [{ id: "default", name: "默认", prompt: "请按章节逐段总结核心内容，使用中文输出。" }],
        maxDepth: 0,
        translateTitles: true,
        autoSaveNote: false,
        fontSize: 13,
      };
    }

    saveOutlineSettings(next) {
      const copilotMod = this._copilotModule;
      const clean = copilotMod && typeof copilotMod.normalizeOutlineSettings === "function"
        ? copilotMod.normalizeOutlineSettings(next)
        : next;
      setPref(PREF_OUTLINE_SETTINGS, JSON.stringify(clean));
      if (this._leftOutlineBindings) {
        for (const lo of [...this._leftOutlineBindings]) {
          if (lo && lo.pane && lo.pane.isConnected && typeof lo.render === "function") {
            lo.render();
          }
        }
      }
      return clean;
    }

    async generateAiOutlineForPaper(item, { hostWin = null, reader = null, pageRange = null, settingsOverride = null, signal = null, saveNoteOverride = null } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return null;
      const { canonicalItem, canonicalKey } = target;
      const session = this._getCopilotSession(canonicalKey);
      const copilotMod = this._copilotModule;
      if (session.outlineStreaming) return session.outline || null;

      const cfg = this.getConfig();
      if (!cfg.apiToken) {
        this.openPreferences(hostWin || getHostWindow());
        return null;
      }

      const win = hostWin || (reader && reader._window) || getHostWindow();
      const ACCtor = getWinGlobal("AbortController", win);
      const abortController = ACCtor ? new ACCtor() : null;
      let onExtAbort = null;
      if (signal && abortController && typeof signal.addEventListener === "function") {
        if (signal.aborted) abortController.abort();
        else {
          onExtAbort = () => { try { abortController.abort(); } catch {} };
          signal.addEventListener("abort", onExtAbort, { once: true });
        }
      }
      session.outlineError = "";
      session.outlineStreaming = true;
      session.outlineReasoning = "";
      session.outlineReasoningStartedAt = 0;
      session.outlineReasoningDurationMs = 0;
      session.outlineReasoningOpen = true;
      session.outlineReasoningUserToggled = false;
      session.outlineAbortController = abortController;

      try {
        const settings = settingsOverride ? this.saveOutlineSettings(settingsOverride) : this.loadOutlineSettings();
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch (nErr) { log(`outline pre-notify failed: ${nErr}`); }
        if (!session.contextInfo) {
          session.contextInfo = await this._resolveCopilotContext(canonicalItem);
        }
        const ctxInfo = session.contextInfo;
        const activeReader = reader || this._findReaderForCanonicalTarget(canonicalItem, win);
        const pageInfo = activeReader ? this._getReaderPageInfo(canonicalItem, win) : null;
        const nativeOutline = activeReader
          ? await this._extractNativeOutlineFromReader(activeReader)
          : [];
        const totalPages = (pageInfo && pageInfo.pagesCount) || (ctxInfo && ctxInfo.totalPages) || 0;

        let effectiveContextText = (ctxInfo && ctxInfo.contextText) || "";
        let cleanRange = null;
        if (pageRange && Number(pageRange.start) > 0 && Number(pageRange.end) >= Number(pageRange.start)) {
          cleanRange = {
            start: Math.max(1, Math.floor(Number(pageRange.start))),
            end: Math.max(1, Math.floor(Number(pageRange.end))),
          };
          if (totalPages > 0) {
            cleanRange.start = Math.min(cleanRange.start, totalPages);
            cleanRange.end = Math.min(Math.max(cleanRange.start, cleanRange.end), totalPages);
          }
          if (!(ctxInfo && ctxInfo.jobId) && ctxInfo && Array.isArray(ctxInfo.pages) && ctxInfo.pages.length && copilotMod && typeof copilotMod.slicePagesText === "function") {
            const sliced = copilotMod.slicePagesText(ctxInfo.pages, {
              scopeMode: "range",
              rangeStart: cleanRange.start,
              rangeEnd: cleanRange.end,
            });
            if (sliced && sliced.text) effectiveContextText = sliced.text;
          }
        }

        const prompt = copilotMod.buildAiOutlinePrompt({
          title: (ctxInfo && ctxInfo.title) || "",
          nativeOutline,
          totalPages,
          settings,
          pageRange: cleanRange,
        });
        let effectiveMeta = (ctxInfo && ctxInfo.metadata) || "";
        if (!(ctxInfo && ctxInfo.jobId) && effectiveContextText && effectiveContextText.includes("--- [第 ")) {
          effectiveMeta = `${effectiveMeta ? `${effectiveMeta}\n` : ""}分页提示：下文已标有 [第N页] 页码标记，请准确填报每个章节与段落的 page 页码。`;
        }

        let lastRenderAt = 0;
        const client = this.createClient(cfg, win);
        const result = await client.streamDualChannelCopilotChat({
          jobId: (ctxInfo && ctxInfo.jobId) || "",
          question: prompt,
          title: (ctxInfo && ctxInfo.title) || "",
          metadata: effectiveMeta,
          contextText: effectiveContextText,
          history: [],
          signal: abortController ? abortController.signal : undefined,
          onFallbackToText: () => {
            if (ctxInfo && ctxInfo.jobId) {
              this.removeCompletedJobMapping(ctxInfo.jobId);
              ctxInfo.jobId = "";
              ctxInfo.mode = ctxInfo.hasFulltext ? "text" : "meta";
              ctxInfo.modeLabel = ctxInfo.hasFulltext ? "本地全文" : "题录摘要";
            }
          },
          onReasoning: (_piece, fullReasoning) => {
            const now = Date.now();
            if (!session.outlineReasoningStartedAt) session.outlineReasoningStartedAt = now;
            session.outlineReasoning = fullReasoning;
            session.outlineReasoningDurationMs = Math.max(100, now - session.outlineReasoningStartedAt);
            if (now - lastRenderAt >= 90) {
              lastRenderAt = now;
              this._notifyPanesForCanonicalKey(canonicalKey, { outlineReasoningOnly: true });
            }
          },
          onDelta: () => {
            const now = Date.now();
            if (session.outlineReasoningStartedAt && !session.outlineReasoningUserToggled && session.outlineReasoningOpen) {
              session.outlineReasoningDurationMs = Math.max(100, now - session.outlineReasoningStartedAt);
              session.outlineReasoningOpen = false;
              this._notifyPanesForCanonicalKey(canonicalKey);
            }
          },
        });

        const parsed = copilotMod.parseAiOutlineResponse(result.text || "");
        if (!parsed || !parsed.sections.length) {
          throw new Error("未能从模型输出中解析出有效章节大纲，请点右上角「✨」重试。");
        }
        if (settings.maxDepth > 0 && typeof copilotMod.filterOutlineSectionsByDepth === "function") {
          const filteredSecs = copilotMod.filterOutlineSectionsByDepth(parsed.sections, settings.maxDepth);
          if (filteredSecs.length) parsed.sections = filteredSecs;
        }
        const activePreset = settings.presets.find((p) => p.id === settings.activePresetId) || settings.presets[0];
        parsed.model = (result.doneEvent && result.doneEvent.model) || "deepseek-flash";
        parsed.modeLabel = (ctxInfo && ctxInfo.modeLabel) || "本地全文";
        parsed.presetName = activePreset ? activePreset.name : "默认";
        parsed.pageRangeLabel = cleanRange ? `P${cleanRange.start}-P${cleanRange.end}` : "全文";
        parsed.generatedAt = Date.now();
        session.outline = parsed;
        session.outlineCollapsedIds = new Set();
        this._persistPaperHistory(canonicalKey, session);

        const shouldSaveNote = typeof saveNoteOverride === "boolean" ? saveNoteOverride : Boolean(settings.autoSaveNote);
        if (shouldSaveNote) {
          try {
            await this.saveOutlineAsNote(canonicalItem, {
              title: (ctxInfo && ctxInfo.title) || "",
              modeLabel: parsed.modeLabel,
              outline: parsed,
            });
          } catch (noteErr) {
            log(`autoSaveNote after outline failed: ${noteErr}`);
          }
        }
        return parsed;
      } catch (err) {
        const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (abortController && abortController.signal.aborted)));
        if (!aborted) {
          session.outlineError = (err && err.message) || String(err);
          session.errorStatus = (err && typeof err.status === "number") ? err.status : 0;
        }
        return null;
      } finally {
        if (onExtAbort && signal && typeof signal.removeEventListener === "function") {
          try { signal.removeEventListener("abort", onExtAbort); } catch {}
        }
        session.outlineStreaming = false;
        if (session.outlineAbortController === abortController) session.outlineAbortController = null;
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch (nErr) { log(`outline finally notify failed: ${nErr}`); }
      }
    }

    async askSectionInRightCopilot(canonicalItem, section, hostWin = null, reader = null) {
      const target = this._resolveCanonicalTarget(canonicalItem);
      if (!target || !this._copilotModule) return;
      const win = hostWin || (reader && reader._window) || getHostWindow();
      const q = this._copilotModule.buildOutlineAskPrompt(section);
      const displayQuestion = `【深入本节】${section.title}${section.page > 0 ? `（第 ${section.page} 页）` : ""}`;
      const curState = this._multiPaperState;
      const keepView = curState && curState.visible && (curState.viewMode === "float" || curState.viewMode === "tab")
        ? curState.viewMode
        : "dock";
      await this.openMultiPaperStudioForItems([target.canonicalItem], win, {
        contextMode: "single",
        preferViewMode: keepView,
        preferContextPane: Boolean(reader),
      });
      const st = this._multiPaperState;
      if (st && typeof st.askSingleQuestion === "function") {
        void Promise.resolve(st.askSingleQuestion(q, { displayQuestion })).catch((err) => {
          log(`askSectionInRightCopilot failed: ${err}`);
          if (st.modeErrors) st.modeErrors.single = (err && err.message) || String(err);
          st.singleErrorKey = target.canonicalKey;
          if (typeof st.render === "function") {
            try { st.render(); } catch {}
          }
        });
      }
    }

    async _openReaderLeftSidebarPanel(reader, mode, { hostWin = null } = {}) {
      if (!reader) return null;
      const win = hostWin || (reader && reader._window) || getHostWindow();
      const setTo = getWinGlobal("setTimeout", win);
      const waitMs = (ms) => new Promise((r) => {
        if (setTo) (win ? setTo.bind(win) : setTo)(r, ms);
        else r();
      });

      try {
        const tabId = reader.tabID || reader._tabID;
        if (tabId && win && win.Zotero_Tabs && typeof win.Zotero_Tabs.select === "function") {
          win.Zotero_Tabs.select(tabId);
        }
      } catch {}

      const forceOpenOutlineSidebar = () => {
        try {
          if (typeof reader.toggleSidebar === "function") reader.toggleSidebar(true);
        } catch {}
        try {
          const ir = waiveXray(reader._internalReader) || reader._internalReader;
          if (ir) {
            if (typeof ir.toggleSidebar === "function") ir.toggleSidebar(true);
            if (typeof ir.setSidebarView === "function") ir.setSidebarView("outline");
          }
        } catch {}
        try {
          const rDocNow = reader._iframeWindow && reader._iframeWindow.document;
          if (!rDocNow) return;
          if (!rDocNow.getElementById("sidebarContainer")) {
            const sbToggle = rDocNow.querySelector("#sidebarToggle, button.toolbar-button.sidebar, .toolbar .start button[data-l10n-id*='sidebar']");
            if (sbToggle && typeof sbToggle.click === "function") sbToggle.click();
          }
          const outlineTabBtn = rDocNow.getElementById("viewOutline")
            || rDocNow.querySelector('button[aria-controls="outlineView"]');
          if (outlineTabBtn && outlineTabBtn.getAttribute("aria-selected") !== "true" && typeof outlineTabBtn.click === "function") {
            outlineTabBtn.click();
          }
        } catch {}
      };

      forceOpenOutlineSidebar();

      let rDoc = null;
      let mounted = false;
      for (let attempt = 0; attempt < 30; attempt += 1) {
        rDoc = reader._iframeWindow && reader._iframeWindow.document;
        if (rDoc) {
          const ov = rDoc.getElementById("outlineView");
          const wrapper = ov && ov.parentElement;
          const isHidden = Boolean(wrapper && wrapper.classList && wrapper.classList.contains("hidden"));
          if (ov && wrapper && !isHidden) {
            this._setupReaderLeftOutline(reader, rDoc);
            mounted = this._mountLeftOutlineInDoc(reader, rDoc);
            if (mounted) break;
          } else if (attempt === 2 || attempt === 6 || attempt === 12) {
            forceOpenOutlineSidebar();
          }
        }
        await waitMs(45);
      }

      if (rDoc && !mounted) {
        this._setupReaderLeftOutline(reader, rDoc);
        this._mountLeftOutlineInDoc(reader, rDoc);
      }

      for (const lo of [...this._leftOutlineBindings]) {
        if (lo && (lo.reader === reader || (rDoc && lo.rDoc === rDoc)) && lo.pane && lo.pane.isConnected) {
          lo.setMode(mode);
          return lo;
        }
      }
      return null;
    }

    async openLeftOutlineForItem(item, { hostWin = null, autoGenerate = false, openReaderIfClosed = true } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return false;
      const win = hostWin || getHostWindow();
      let reader = this._findReaderForCanonicalTarget(target.canonicalItem, win);
      if (!reader && openReaderIfClosed) {
        try {
          const resolved = await resolveSourcePdfForItem(target.canonicalItem);
          if (resolved && resolved.attachment && Zotero.Reader && typeof Zotero.Reader.open === "function") {
            await Zotero.Reader.open(resolved.attachment.id, {}, { window: win });
            const setTo = getWinGlobal("setTimeout", win);
            for (let i = 0; i < 16; i += 1) {
              reader = this._findReaderForCanonicalTarget(target.canonicalItem, win);
              const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
              if (reader && rDoc && rDoc.body) break;
              if (setTo) await new Promise((r) => (win ? setTo.bind(win) : setTo)(r, 150));
            }
          }
        } catch (err) {
          log(`openLeftOutlineForItem open PDF failed: ${err}`);
        }
      }
      if (!reader) {
        const toast = createProgressToast("明识 AI 大纲：请先关联 PDF 附件", this.iconUrl);
        toast.addDescription("当前文献没有可打开的 PDF 附件，无法在阅读器左侧显示大纲。");
        toast.startCloseTimer(3200);
        return false;
      }

      const lo = await this._openReaderLeftSidebarPanel(reader, "ai", { hostWin: win });
      if (lo) {
        if (autoGenerate) {
          const sess = this._getCopilotSession(target.canonicalKey);
          if (!sess.outline && !sess.outlineStreaming) {
            void this.generateAiOutlineForPaper(target.canonicalItem, { hostWin: win, reader });
          }
        }
        return true;
      }
      if (autoGenerate) {
        void this.generateAiOutlineForPaper(target.canonicalItem, { hostWin: win, reader });
      }
      return false;
    }


    async _loadPdfDocumentForAttachment(attachment, { reader = null, hostWin = null } = {}) {
      let readerCtx = null;
      if (reader) {
        const ctx = this._getReaderPdfContext(reader);
        if (ctx && (ctx.primaryView || (ctx.pdfDoc && typeof ctx.pdfDoc.getPage === "function"))) {
          readerCtx = ctx;
        }
      }
      if (!readerCtx) {
        try {
          const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
          for (const r of readers) {
            if (r && attachment && r.itemID === attachment.id) {
              const ctx = this._getReaderPdfContext(r);
              if (ctx && (ctx.primaryView || (ctx.pdfDoc && typeof ctx.pdfDoc.getPage === "function"))) {
                readerCtx = ctx;
                break;
              }
            }
          }
        } catch {}
      }

      let pdfDoc = (readerCtx && readerCtx.pdfDoc) || null;
      let cleanup = null;

      if (!readerCtx && !pdfDoc && attachment && typeof attachment.getFilePathAsync === "function") {
        const filePath = await attachment.getFilePathAsync();
        if (filePath) {
          let pdfjsLib = null;
          try {
            const win = hostWin || getHostWindow();
            const rawWin = waiveXray(win);
            if (rawWin && rawWin.pdfjsLib && typeof rawWin.pdfjsLib.getDocument === "function") {
              pdfjsLib = waiveXray(rawWin.pdfjsLib);
            }
          } catch {}
          if (!pdfjsLib) {
            try {
              const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
              for (const r of readers) {
                const pWins = this._getReaderPdfViewWindows(r);
                for (const pw of pWins) {
                  const rawPw = waiveXray(pw);
                  if (rawPw && rawPw.pdfjsLib && typeof rawPw.pdfjsLib.getDocument === "function") {
                    pdfjsLib = waiveXray(rawPw.pdfjsLib);
                    break;
                  }
                }
                if (pdfjsLib) break;
              }
            } catch {}
          }
          if (!pdfjsLib && typeof ChromeUtils !== "undefined" && typeof ChromeUtils.importESModule === "function") {
            for (const modUri of [
              "resource://zotero/reader/pdf/build/pdf.mjs",
              "resource://zotero/reader/pdf/pdf.mjs",
            ]) {
              try {
                const mod = waiveXray(ChromeUtils.importESModule(modUri));
                if (mod && typeof mod.getDocument === "function") {
                  pdfjsLib = mod;
                  break;
                }
              } catch {}
            }
          }

          if (pdfjsLib && typeof pdfjsLib.getDocument === "function") {
            try {
              const IOUtilsRef = getWinGlobal("IOUtils", hostWin);
              if (IOUtilsRef && typeof IOUtilsRef.read === "function") {
                const bytes = await IOUtilsRef.read(filePath);
                if (bytes && bytes.byteLength > 0) {
                  const loadingTask = waiveXray(pdfjsLib.getDocument({ data: bytes, disableWorker: true, isEvalSupported: false }));
                  pdfDoc = waiveXray(await loadingTask.promise);
                  cleanup = () => {
                    try { if (pdfDoc && typeof pdfDoc.destroy === "function") void pdfDoc.destroy(); } catch {}
                    try { if (loadingTask && typeof loadingTask.destroy === "function") void loadingTask.destroy(); } catch {}
                  };
                }
              }
            } catch (err) {
              log(`_loadPdfDocumentForAttachment pdfjsLib fallback skipped: ${err}`);
            }
          }
        }
      }

      const totalPages = Number((pdfDoc && pdfDoc.numPages) || 0)
        || Number((readerCtx && readerCtx.pdfViewer && readerCtx.pdfViewer.pagesCount) || 0)
        || 0;
      const pageDataCache = new Map();
      const pageItemsOnlyCache = new Map();
      const self = this;

      const getPageData = async (pNum) => {
        const p = Math.max(1, Math.floor(Number(pNum) || 1));
        if (totalPages > 0 && p > totalPages) return { chars: [], items: [], viewBox: null, source: "" };
        if (pageDataCache.has(p)) return pageDataCache.get(p);
        let pd = { chars: [], items: [], viewBox: null, source: "" };
        if (readerCtx) {
          pd = await self._extractPageDataFromReaderContext(readerCtx, p);
        } else if (pdfDoc && typeof pdfDoc.getPage === "function") {
          try {
            const rawPage = waiveXray(await pdfDoc.getPage(p));
            const viewBox = clonePlainRect4(rawPage && rawPage.view);
            if (rawPage && typeof rawPage.getTextContent === "function") {
              const rawTc = waiveXray(await rawPage.getTextContent());
              const items = clonePlainPdfTextItems(rawTc && rawTc.items);
              pd = { chars: [], items, viewBox, source: "pdfjs_standalone" };
            }
          } catch (err) {
            log(`Standalone PDF.js getPage(${p}) failed: ${err}`);
          }
        }
        pageDataCache.set(p, pd);
        return pd;
      };

      const getPageTextItems = async (pNum) => {
        const p = Math.max(1, Math.floor(Number(pNum) || 1));
        if (totalPages > 0 && p > totalPages) return { items: [], viewBox: null };
        if (pageItemsOnlyCache.has(p)) return pageItemsOnlyCache.get(p);
        const doc = waiveXray(pdfDoc);
        let res = { items: [], viewBox: null };
        if (doc && typeof doc.getPage === "function") {
          try {
            const rawPage = waiveXray(await doc.getPage(p));
            const viewBox = clonePlainRect4(rawPage && rawPage.view);
            if (rawPage && typeof rawPage.getTextContent === "function") {
              const rawTc = waiveXray(await rawPage.getTextContent());
              res = { items: clonePlainPdfTextItems(rawTc && rawTc.items), viewBox };
            }
          } catch (err) {
            log(`Backup getTextContent(${p}) skipped: ${err}`);
          }
        }
        pageItemsOnlyCache.set(p, res);
        return res;
      };

      return { pdfDoc, readerCtx, totalPages, getPageData, getPageTextItems, cleanup };
    }

    async _detectTargetPdfLanguage(attachment, loadedPdf = null) {
      // MingSeek-generated translated/comparison PDFs always contain the Chinese translation right half / body
      if (attachment && isGeneratedAttachment(attachment)) {
        try {
          const title = String(attachment.getField("title") || "");
          if (title.startsWith(COMPARISON_TITLE_PREFIX)) return "bilingual";
        } catch {}
        return "zh";
      }
      try {
        if (loadedPdf && typeof loadedPdf.getPageData === "function") {
          const sampleParts = [];
          const maxSamplePages = Math.min(2, Math.max(1, Number(loadedPdf.totalPages) || 1));
          for (let p = 1; p <= maxSamplePages; p += 1) {
            const pd = await loadedPdf.getPageData(p);
            const txt = (pd.chars && pd.chars.length)
              ? zoteroCharsToPlainText(pd.chars)
              : pdfTextItemsToPlainText(pd.items);
            if (txt) sampleParts.push(txt);
          }
          // Keep full page sample (up to 24k chars) so side-by-side bilingual PDFs never drop the right-hand Chinese text!
          const sample = sampleParts.join("\n").slice(0, 24000);
          const nonSpace = sample.replace(/\s+/g, "");
          if (nonSpace.length >= 40) {
            const cjk = (nonSpace.match(/[\u3400-\u9fff]/g) || []).length;
            const latin = (nonSpace.match(/[A-Za-z]/g) || []).length;
            if (cjk >= 40 && latin >= 140) return "bilingual";
            if ((cjk / nonSpace.length) >= 0.22) return "zh";
            if ((latin / nonSpace.length) >= 0.35) return "en";
          }
        }
      } catch (err) {
        log(`_detectTargetPdfLanguage fallback: ${err}`);
      }
      return "auto";
    }

    async _extractPaginatedTextForAutoAnnotate(loadedPdf, { targetPdfLang = "auto", maxPages = 45, maxChars = 28000 } = {}) {
      if (!loadedPdf || typeof loadedPdf.getPageData !== "function") return "";
      const total = Math.max(0, Number(loadedPdf.totalPages) || 0);
      if (!total) return "";
      const limit = Math.min(total, maxPages);
      const pages = [];
      for (let p = 1; p <= limit; p += 1) {
        try {
          const pd = await loadedPdf.getPageData(p);
          let txt = (pd.chars && pd.chars.length)
            ? zoteroCharsToPlainText(pd.chars)
            : pdfTextItemsToPlainText(pd.items);
          // For bilingual side-by-side PDFs, prefer the Chinese translation side so highlights land accurately on the right-hand Chinese column and budget covers all pages
          if (targetPdfLang === "bilingual" && txt.length > 800) {
            const zhLines = txt.split("\n").filter((ln) => /[\u3400-\u9fff]/.test(ln));
            const zhJoined = zhLines.join("\n").trim();
            if (zhJoined.length >= 120) {
              txt = zhJoined;
            }
          }
          pages.push(txt || "");
        } catch {
          pages.push("");
        }
      }
      if (!pages.some((s) => s.length > 0)) return "";
      const copilotMod = this._copilotModule;
      if (copilotMod && typeof copilotMod.slicePagesText === "function") {
        return copilotMod.slicePagesText(pages, { scopeMode: "full", maxChars }).text || "";
      }
      return pages.map((s, idx) => (s ? `--- [第 ${idx + 1} 页] ---\n${s}` : "")).filter(Boolean).join("\n\n").slice(0, maxChars);
    }

    async _writeSingleAutoAnnotationToPdf(attachment, highlight, { loadedPdf, pageSlotCounts, existingAnns = [] } = {}) {
      const copilotMod = this._copilotModule;
      if (!attachment || !highlight || !copilotMod) return { written: false, matchMode: "" };

      const totalPages = (loadedPdf && Number(loadedPdf.totalPages)) || 0;
      const targetPage = Math.max(1, Math.floor(Number(highlight.page) || 1));
      const candidatePages = [];
      for (const delta of [0, -1, 1, -2, 2]) {
        const p = targetPage + delta;
        if (p < 1) continue;
        if (totalPages > 0 && p > totalPages) continue;
        if (!candidatePages.includes(p)) candidatePages.push(p);
      }
      if (!candidatePages.length) candidatePages.push(targetPage);

      let matched = null;
      let matchedPage = targetPage;
      let targetViewBox = null;
      if (loadedPdf && typeof loadedPdf.getPageData === "function" && highlight.quote) {
        for (const pNum of candidatePages) {
          const pd = await loadedPdf.getPageData(pNum);
          if (pNum === targetPage && pd && pd.viewBox) targetViewBox = pd.viewBox;
          let m = null;
          if (pd && Array.isArray(pd.chars) && pd.chars.length && typeof copilotMod.matchQuoteToZoteroChars === "function") {
            m = copilotMod.matchQuoteToZoteroChars(highlight.quote, pd.chars, { pageIndex: pNum - 1 });
          }
          if ((!m || !m.rects || !m.rects.length) && pd && Array.isArray(pd.items) && pd.items.length) {
            m = copilotMod.matchQuoteToPdfTextItems(highlight.quote, pd.items, { pageIndex: pNum - 1, viewBox: pd.viewBox });
          }
          if ((!m || !m.rects || !m.rects.length) && (!pd || !pd.items || !pd.items.length) && typeof loadedPdf.getPageTextItems === "function") {
            const backup = await loadedPdf.getPageTextItems(pNum);
            if (backup && Array.isArray(backup.items) && backup.items.length) {
              m = copilotMod.matchQuoteToPdfTextItems(highlight.quote, backup.items, { pageIndex: pNum - 1, viewBox: backup.viewBox || (pd && pd.viewBox) });
            }
          }
          if (m && Array.isArray(m.rects) && m.rects.length) {
            matched = m;
            matchedPage = pNum;
            break;
          }
        }
        if (!matched) {
          log(`Auto-annotate quote unmatched on P${targetPage} (tried ${candidatePages.join(",")}): "${String(highlight.quote).slice(0, 60)}"`);
        }
      }

      const pageIndex = Math.max(0, matchedPage - 1);
      const comment = copilotMod.buildAutoAnnotateComment({
        categoryLabel: highlight.categoryLabel,
        comment: highlight.comment,
      });

      // Deduplicate against already existing AI annotations on the same page
      const firstRect = matched && matched.rects && matched.rects[0] ? matched.rects[0] : null;
      const normQuotePrefix = String(highlight.quote || "").replace(/\s+/g, "").toLowerCase().slice(0, 32);
      for (const ann of existingAnns) {
        if (!ann || !ann.isAnnotation || !ann.isAnnotation() || ann.annotationIsExternal) continue;
        const cmt = String(ann.annotationComment || "");
        if (!cmt.startsWith(copilotMod.AI_ANNOTATE_COMMENT_PREFIX)) continue;
        let annPos = null;
        try { annPos = JSON.parse(ann.annotationPosition || "null"); } catch {}
        if (!annPos || annPos.pageIndex !== pageIndex) continue;
        const annTxtNorm = String(ann.annotationText || "").replace(/\s+/g, "").toLowerCase().slice(0, 32);
        const sameText = normQuotePrefix && annTxtNorm && (annTxtNorm === normQuotePrefix || cmt.includes(String(highlight.comment || "").slice(0, 24)));
        const r0 = Array.isArray(annPos.rects) ? annPos.rects[0] : null;
        const sameRect = Boolean(
          firstRect && r0 && r0.length >= 4
          && Math.abs(r0[0] - firstRect[0]) < 4
          && Math.abs(r0[1] - firstRect[1]) < 4
        );
        if (sameText || sameRect) {
          return {
            written: true,
            reused: true,
            page: matchedPage,
            key: ann.key,
            itemID: ann.id,
            attachmentID: attachment.id,
            position: annPos || null,
            savedItem: ann,
            matchMode: matched ? matched.matchMode : "reused",
          };
        }
      }

      const key =
        (Zotero.DataObjectUtilities && typeof Zotero.DataObjectUtilities.generateKey === "function"
          ? Zotero.DataObjectUtilities.generateKey()
          : (Zotero.Utilities && typeof Zotero.Utilities.randomString === "function"
              ? Zotero.Utilities.randomString(8, "23456789ABCDEFGHIJKLMNPQRSTUVWXZ")
              : `${Date.now().toString(36).toUpperCase().slice(-8)}`));

      let annJson;
      let finalMatchMode;
      if (matched && matched.rects.length) {
        annJson = {
          key,
          type: "highlight",
          color: highlight.color || "#2ea8e5",
          text: highlight.quote || matched.matchedText || "",
          comment,
          pageLabel: String(matchedPage),
          sortIndex: matched.sortIndex || `${String(pageIndex).padStart(5, "0")}|000000|00000`,
          position: { pageIndex, rects: matched.rects },
        };
        finalMatchMode = matched.matchMode || "exact";
      } else {
        // Fallback: native Zotero page-margin colored note pin so zero insights are ever lost (e.g. pure scanned PDF)
        const slot = pageSlotCounts.get(pageIndex) || 0;
        pageSlotCounts.set(pageIndex, slot + 1);
        const vb = targetViewBox;
        const pageTop = vb ? Math.max(120, vb[3] - 48) : 740;
        const pageBottom = vb ? vb[1] + 60 : 80;
        const pinLeft = vb ? vb[0] + 36 : 42;
        const topY = Math.max(pageBottom, pageTop - slot * 28);
        annJson = {
          key,
          type: "note",
          color: highlight.color || "#2ea8e5",
          text: "",
          comment: highlight.quote ? `${comment}\n\n原文摘录：${highlight.quote}` : comment,
          pageLabel: String(matchedPage),
          sortIndex: `${String(pageIndex).padStart(5, "0")}|${String(999000 + slot).padStart(6, "0")}|00000`,
          position: { pageIndex, rects: [[pinLeft, topY - 20, pinLeft + 20, topY]] },
        };
        finalMatchMode = "page_pin";
      }

      let saved = null;
      if (Zotero.Annotations && typeof Zotero.Annotations.saveFromJSON === "function") {
        saved = await Zotero.Annotations.saveFromJSON(attachment, annJson);
      } else {
        const item = new Zotero.Item("annotation");
        item.libraryID = attachment.libraryID;
        item.key = key;
        item.parentID = attachment.id;
        item.annotationType = annJson.type;
        item.annotationText = annJson.text;
        item.annotationComment = annJson.comment;
        item.annotationColor = annJson.color;
        item.annotationPageLabel = annJson.pageLabel;
        item.annotationSortIndex = annJson.sortIndex;
        item.annotationPosition = JSON.stringify(annJson.position);
        await item.saveTx({ skipSelect: true });
        saved = item;
      }
      if (saved) existingAnns.push(saved);

      return {
        written: true,
        reused: false,
        page: matchedPage,
        key: (saved && saved.key) || key,
        itemID: (saved && saved.id) || null,
        attachmentID: attachment.id,
        position: annJson.position || null,
        savedItem: saved || null,
        matchMode: finalMatchMode,
      };
    }

    async generateAutoAnnotationsForPaper(
      item,
      {
        hostWin = null,
        reader = null,
        categories = null,
        maxHighlights = 8,
        saveSummaryNote = false,
        signal = null,
      } = {}
    ) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return null;
      const { canonicalItem, canonicalKey } = target;
      const session = this._getCopilotSession(canonicalKey);
      const copilotMod = this._copilotModule;
      if (!copilotMod) return null;
      if (session.autoAnnotateStreaming) return session.autoAnnotations || null;

      const cfg = this.getConfig();
      if (!cfg.apiToken) {
        this.openPreferences(hostWin || getHostWindow());
        return null;
      }

      const win = hostWin || (reader && reader._window) || getHostWindow();
      const ACCtor = getWinGlobal("AbortController", win);
      const abortController = ACCtor ? new ACCtor() : null;
      let onExtAbort = null;
      if (signal && abortController && typeof signal.addEventListener === "function") {
        if (signal.aborted) abortController.abort();
        else {
          onExtAbort = () => { try { abortController.abort(); } catch {} };
          signal.addEventListener("abort", onExtAbort, { once: true });
        }
      }

      session.autoAnnotateError = "";
      session.autoAnnotateStreaming = true;
      session.autoAnnotateReasoning = "";
      session.autoAnnotateReasoningStartedAt = 0;
      session.autoAnnotateReasoningDurationMs = 0;
      session.autoAnnotateReasoningOpen = true;
      session.autoAnnotateReasoningUserToggled = false;
      session.autoAnnotateProgress = "正在分析全文并筛选关键原句…";
      session.autoAnnotateAbortController = abortController;

      let pdfCleanup = null;
      try {
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch {}
        if (!session.contextInfo) {
          session.contextInfo = await this._resolveCopilotContext(canonicalItem);
        }
        const ctxInfo = session.contextInfo;

        const activeReader = reader || this._findReaderForCanonicalTarget(canonicalItem, win);
        let attachment = activeReader && activeReader.itemID ? Zotero.Items.get(activeReader.itemID) : null;
        if (!attachment || !attachment.isAttachment || !attachment.isAttachment()) {
          const resolvedPdf = await resolveSourcePdfForItem(canonicalItem);
          attachment = resolvedPdf ? resolvedPdf.attachment : null;
        }
        if (!attachment || attachment.attachmentContentType !== "application/pdf") {
          throw new Error("未找到可标注的 PDF 附件");
        }
        if (typeof attachment.isEditable === "function" && !attachment.isEditable()) {
          throw new Error("当前文库或 PDF 附件为只读，无法写入标注");
        }

        const loadedPdf = await this._loadPdfDocumentForAttachment(attachment, { reader: activeReader, hostWin: win });
        pdfCleanup = loadedPdf.cleanup;

        const targetPdfLang = await this._detectTargetPdfLanguage(attachment, loadedPdf);
        const totalPages = (loadedPdf && Number(loadedPdf.totalPages)) || (ctxInfo && ctxInfo.totalPages) || 0;

        // Align text sent to AI with the ACTUAL target PDF attachment so quotes match verbatim:
        // - For non-MingSeek attachments (original English PDF or external bilingual PDF), extract paginated text directly from this PDF when selectable text exists.
        // - For MingSeek-generated translated/comparison PDFs (or scanned PDFs without local text), keep jobId bilingual channel when available.
        let effectiveJobId = (ctxInfo && ctxInfo.jobId) || "";
        let effectiveContextText = (ctxInfo && ctxInfo.contextText) || "";
        let effectiveMeta = (ctxInfo && ctxInfo.metadata) || "";
        let usedOpenPdfText = false;
        const shouldPreferActualPdfText = !isGeneratedAttachment(attachment) || !effectiveJobId;
        if (shouldPreferActualPdfText && loadedPdf && loadedPdf.totalPages > 0) {
          const directPdfText = await this._extractPaginatedTextForAutoAnnotate(loadedPdf, {
            targetPdfLang,
            maxPages: 45,
            maxChars: copilotMod.DEFAULT_CONTEXT_MAX_CHARS || 28000,
          });
          if (directPdfText && directPdfText.length >= 300) {
            effectiveJobId = "";
            effectiveContextText = directPdfText;
            usedOpenPdfText = true;
          }
        }
        if (!effectiveJobId && effectiveContextText && effectiveContextText.includes("--- [第 ")) {
          effectiveMeta = `${effectiveMeta ? `${effectiveMeta}\n` : ""}分页提示：下文已按当前打开的 PDF 真实分页标注 [第N页]，请务必逐字照抄对应页中的自然语言原句作为 quote 并核准 page 页码。`;
        }

        // Invariant: never ask LLM to output English quotes when the context sent to LLM is Chinese (prevents back-translation synonym misses!)
        let promptTargetLang = effectiveJobId ? "zh" : targetPdfLang;
        if (!effectiveJobId && targetPdfLang === "bilingual" && effectiveContextText) {
          const zhCnt = (effectiveContextText.match(/[\u3400-\u9fff]/g) || []).length;
          if (zhCnt >= 80) promptTargetLang = "zh";
        }

        const prompt = copilotMod.buildAutoAnnotatePrompt({
          title: (ctxInfo && ctxInfo.title) || "",
          totalPages,
          categories,
          maxHighlights,
          targetPdfLang: promptTargetLang,
        });

        let lastRenderAt = 0;
        const client = this.createClient(cfg, win);
        const result = await client.streamDualChannelCopilotChat({
          jobId: effectiveJobId,
          question: prompt,
          title: (ctxInfo && ctxInfo.title) || "",
          metadata: effectiveMeta,
          contextText: effectiveContextText,
          history: [],
          signal: abortController ? abortController.signal : undefined,
          onFallbackToText: () => {
            if (ctxInfo && ctxInfo.jobId) {
              this.removeCompletedJobMapping(ctxInfo.jobId);
              ctxInfo.jobId = "";
              ctxInfo.mode = ctxInfo.hasFulltext ? "text" : "meta";
              ctxInfo.modeLabel = ctxInfo.hasFulltext ? "本地全文" : "题录摘要";
            }
          },
          onReasoning: (_piece, fullReasoning) => {
            const now = Date.now();
            if (!session.autoAnnotateReasoningStartedAt) session.autoAnnotateReasoningStartedAt = now;
            session.autoAnnotateReasoning = fullReasoning;
            session.autoAnnotateReasoningDurationMs = Math.max(100, now - session.autoAnnotateReasoningStartedAt);
            if (now - lastRenderAt >= 90) {
              lastRenderAt = now;
              try { this._notifyPanesForCanonicalKey(canonicalKey, { outlineReasoningOnly: true }); } catch {}
            }
          },
          onDelta: () => {
            const now = Date.now();
            if (session.autoAnnotateReasoningStartedAt && !session.autoAnnotateReasoningUserToggled && session.autoAnnotateReasoningOpen) {
              session.autoAnnotateReasoningDurationMs = Math.max(100, now - session.autoAnnotateReasoningStartedAt);
              session.autoAnnotateReasoningOpen = false;
              session.autoAnnotateProgress = "已生成标注清单，正在匹配 PDF 坐标…";
              try { this._notifyPanesForCanonicalKey(canonicalKey); } catch {}
            }
          },
        });

        const parsed = copilotMod.parseAutoAnnotateResponse(result.text || "", { totalPages });
        if (!parsed) {
          throw new Error("未能解析出有效的 AI 标注结果，请点重试。");
        }

        session.autoAnnotateProgress = `正在将 ${parsed.highlights.length} 条高亮与批注写入 PDF…`;
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch {}

        const pageSlotCounts = new Map();
        const existingAnns = typeof attachment.getAnnotations === "function" ? [...attachment.getAnnotations()] : [];
        let highlightHits = 0;
        let pinHits = 0;
        const writtenItemsForReader = [];

        for (let i = 0; i < parsed.highlights.length; i += 1) {
          if (abortController && abortController.signal.aborted) {
            const ae = new Error("Aborted");
            ae.name = "AbortError";
            throw ae;
          }
          const h = parsed.highlights[i];
          try {
            const wrote = await this._writeSingleAutoAnnotationToPdf(attachment, h, {
              loadedPdf,
              pageSlotCounts,
              existingAnns,
            });
            if (wrote && wrote.written) {
              h.page = wrote.page || h.page;
              h.annotationKey = wrote.key || "";
              h.annotationItemID = wrote.itemID || null;
              h.attachmentID = wrote.attachmentID || attachment.id;
              h.position = wrote.position || null;
              h.matched = wrote.matchMode !== "page_pin";
              h.matchMode = wrote.matchMode || "";
              if (wrote.savedItem) writtenItemsForReader.push(wrote.savedItem);
              if (h.matched) highlightHits += 1;
              else pinHits += 1;
            }
          } catch (wErr) {
            log(`Write single auto-annotation #${i + 1} skipped: ${wErr}`);
          }
        }

        // Immediately sync newly created annotations into any open reader showing this attachment
        if (writtenItemsForReader.length && Zotero.Reader && Array.isArray(Zotero.Reader._readers)) {
          for (const openR of Zotero.Reader._readers) {
            if (openR && openR.itemID === attachment.id && typeof openR.setAnnotations === "function") {
              try { await openR.setAnnotations(writtenItemsForReader); } catch {}
            }
          }
        }

        parsed.model = (result.doneEvent && result.doneEvent.model) || "deepseek-flash";
        parsed.modeLabel = usedOpenPdfText ? "当前 PDF 原文" : ((ctxInfo && ctxInfo.modeLabel) || "本地全文");
        parsed.highlightHits = highlightHits;
        parsed.pinHits = pinHits;
        parsed.attachmentID = attachment.id;
        parsed.generatedAt = Date.now();
        session.autoAnnotations = parsed;
        this._persistPaperHistory(canonicalKey, session);

        if (saveSummaryNote) {
          try {
            await this.saveAutoAnnotateSummaryAsNote(canonicalItem, {
              title: (ctxInfo && ctxInfo.title) || "",
              modeLabel: parsed.modeLabel,
              autoAnnotations: parsed,
            });
          } catch (noteErr) {
            log(`saveAutoAnnotateSummaryAsNote skipped: ${noteErr}`);
          }
        }
        return parsed;
      } catch (err) {
        const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (abortController && abortController.signal.aborted)));
        if (!aborted) {
          session.autoAnnotateError = (err && err.message) || String(err);
        }
        return null;
      } finally {
        if (onExtAbort && signal && typeof signal.removeEventListener === "function") {
          try { signal.removeEventListener("abort", onExtAbort); } catch {}
        }
        if (typeof pdfCleanup === "function") {
          try { pdfCleanup(); } catch {}
        }
        session.autoAnnotateStreaming = false;
        session.autoAnnotateProgress = "";
        if (session.autoAnnotateAbortController === abortController) session.autoAnnotateAbortController = null;
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch (nErr) { log(`autoAnnotate finally notify failed: ${nErr}`); }
      }
    }

    async clearAiAutoAnnotationsForPaper(item, { reader = null } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return 0;
      const { canonicalItem, canonicalKey } = target;
      const session = this._getCopilotSession(canonicalKey);
      const copilotMod = this._copilotModule;
      const prefix = (copilotMod && copilotMod.AI_ANNOTATE_COMMENT_PREFIX) || "【明识 AI ·";

      const candidateAtts = [];
      const seenIds = new Set();
      const pushAtt = (att) => {
        if (!att || !att.isAttachment || !att.isAttachment()) return;
        if (att.attachmentContentType !== "application/pdf") return;
        if (seenIds.has(att.id)) return;
        seenIds.add(att.id);
        candidateAtts.push(att);
      };
      if (reader && reader.itemID) pushAtt(Zotero.Items.get(reader.itemID));
      if (typeof canonicalItem.getAttachments === "function") {
        for (const aid of canonicalItem.getAttachments()) {
          pushAtt(Zotero.Items.get(aid));
        }
      } else {
        pushAtt(canonicalItem);
      }

      const toDeleteIds = [];
      for (const att of candidateAtts) {
        const anns = typeof att.getAnnotations === "function" ? att.getAnnotations() : [];
        for (const ann of anns) {
          if (!ann || !ann.isAnnotation || !ann.isAnnotation() || ann.annotationIsExternal) continue;
          const cmt = String(ann.annotationComment || "");
          if (cmt.startsWith(prefix)) {
            toDeleteIds.push(ann.id);
          }
        }
      }

      if (toDeleteIds.length) {
        if (Zotero.Items && typeof Zotero.Items.erase === "function") {
          await Zotero.Items.erase(toDeleteIds);
        } else {
          for (const id of toDeleteIds) {
            const it = Zotero.Items.get(id);
            if (it && typeof it.eraseTx === "function") await it.eraseTx();
          }
        }
      }
      session.autoAnnotations = null;
      session.autoAnnotateError = "";
      this._persistPaperHistory(canonicalKey, session);
      try { this._notifyPanesForCanonicalKey(canonicalKey); } catch {}
      return toDeleteIds.length;
    }

    async saveAutoAnnotateSummaryAsNote(canonicalItem, { title = "", modeLabel = "", autoAnnotations = null } = {}) {
      if (!canonicalItem || !autoAnnotations || !this._copilotModule) {
        throw new Error("暂无可保存的 AI 标注与评价结果");
      }
      const html = this._copilotModule.buildAutoAnnotateSummaryNoteHtml({
        title: title || (typeof canonicalItem.getField === "function" ? canonicalItem.getField("title") : "") || "",
        modeLabel,
        evaluation: autoAnnotations.evaluation || null,
        highlights: autoAnnotations.highlights || [],
      });
      const note = new Zotero.Item("note");
      note.libraryID = canonicalItem.libraryID;
      if (canonicalItem.isRegularItem && canonicalItem.isRegularItem()) {
        note.parentID = canonicalItem.id;
      } else if (canonicalItem.parentItemID) {
        note.parentID = canonicalItem.parentItemID;
      }
      note.setNote(html);
      await note.saveTx();
      return note;
    }

    async generateBirdseyeCanvasForPaper(item, { hostWin = null, reader = null, signal = null } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return null;
      const { canonicalItem, canonicalKey } = target;
      const copilotMod = this._copilotModule;
      const win = hostWin || (reader && reader._window) || getHostWindow();
      const cfg = this.getConfig();
      if (!cfg.apiToken) {
        this.openPreferences(win);
        return null;
      }

      const session = this._getCopilotSession(canonicalKey);
      if (session.birdseyeStreaming) return session.birdseye || null;

      session.birdseyeStreaming = true;
      session.birdseyeError = "";
      session.birdseyeReasoning = "";
      session.birdseyeReasoningStartedAt = 0;
      session.birdseyeReasoningDurationMs = 0;
      session.birdseyeReasoningOpen = true;
      session.birdseyeReasoningUserToggled = false;
      session.birdseyeProgress = "正在读取论文全文并构建文献鸟瞰知识结构…";

      const AbortCtor = getWinGlobal("AbortController", win) || (typeof AbortController !== "undefined" ? AbortController : null);
      const abortController = AbortCtor ? new AbortCtor() : null;
      const onExtAbort = () => {
        if (abortController) {
          try { abortController.abort(); } catch {}
        }
      };
      if (signal && typeof signal.addEventListener === "function") {
        if (signal.aborted) onExtAbort();
        else signal.addEventListener("abort", onExtAbort, { once: true });
      }
      session.birdseyeAbortController = abortController;

      try {
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch {}
        if (!session.contextInfo) {
          session.contextInfo = await this._resolveCopilotContext(canonicalItem);
        }
        const ctxInfo = session.contextInfo;

        // Resolve source PDF attachment so card jumps & Obsidian export have exact attachment key
        let att = null;
        if (reader && reader.itemID) {
          att = Zotero.Items.get(reader.itemID);
        }
        if (!att) {
          const resolvedPdf = await resolveSourcePdfForItem(canonicalItem);
          att = resolvedPdf ? resolvedPdf.attachment : null;
        }

        const itemTitle = (ctxInfo && ctxInfo.title) || (canonicalItem.getField ? String(canonicalItem.getField("title") || "") : "");
        const itemYear = canonicalItem.getField ? String(canonicalItem.getField("year") || canonicalItem.getField("date") || "").slice(0, 4) : "";
        const itemVenue = canonicalItem.getField ? String(canonicalItem.getField("publicationTitle") || canonicalItem.getField("proceedingsTitle") || "") : "";
        let itemAuthors = "";
        try {
          if (typeof canonicalItem.getCreators === "function") {
            itemAuthors = (canonicalItem.getCreators() || [])
              .slice(0, 6)
              .map((c) => [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.name || "")
              .filter(Boolean)
              .join(", ");
          }
        } catch {}

        const effectiveContextText = (ctxInfo && ctxInfo.contextText) || "";
        const prompt = copilotMod.buildBirdseyeCanvasPrompt({
          title: itemTitle,
          authors: itemAuthors,
          year: itemYear,
          venue: itemVenue,
          maxGroups: 6,
        });
        let effectiveMeta = (ctxInfo && ctxInfo.metadata) || "";
        if (!(ctxInfo && ctxInfo.jobId) && effectiveContextText && effectiveContextText.includes("--- [第 ")) {
          effectiveMeta = `${effectiveMeta ? `${effectiveMeta}\n` : ""}分页提示：正文已标有 [第N页] 页码标记，请为每张卡片准确填写对应的 page 页码和原文简短 quote。`;
        }

        let lastRenderAt = 0;
        const client = this.createClient(cfg, win);
        const result = await client.streamDualChannelCopilotChat({
          jobId: (ctxInfo && ctxInfo.jobId) || "",
          question: prompt,
          title: itemTitle,
          metadata: effectiveMeta,
          contextText: effectiveContextText,
          history: [],
          signal: abortController ? abortController.signal : undefined,
          onFallbackToText: () => {
            if (ctxInfo && ctxInfo.jobId) {
              this.removeCompletedJobMapping(ctxInfo.jobId);
              ctxInfo.jobId = "";
              ctxInfo.mode = ctxInfo.hasFulltext ? "text" : "meta";
              ctxInfo.modeLabel = ctxInfo.hasFulltext ? "本地全文" : "题录摘要";
            }
          },
          onReasoning: (_piece, fullReasoning) => {
            const now = Date.now();
            if (!session.birdseyeReasoningStartedAt) session.birdseyeReasoningStartedAt = now;
            session.birdseyeReasoning = fullReasoning;
            session.birdseyeReasoningDurationMs = Math.max(100, now - session.birdseyeReasoningStartedAt);
            session.birdseyeProgress = `深度思考与结构提炼中… ${(session.birdseyeReasoningDurationMs / 1000).toFixed(1)}s`;
            if (now - lastRenderAt >= 90) {
              lastRenderAt = now;
              this._notifyPanesForCanonicalKey(canonicalKey, { birdseyeReasoningOnly: true });
            }
          },
          onDelta: (_piece, fullText) => {
            const now = Date.now();
            if (session.birdseyeReasoningStartedAt && !session.birdseyeReasoningUserToggled && session.birdseyeReasoningOpen) {
              session.birdseyeReasoningDurationMs = Math.max(100, now - session.birdseyeReasoningStartedAt);
              session.birdseyeReasoningOpen = false;
            }
            session.birdseyeProgress = `正在绘制文献鸟瞰画布卡片…（已生成 ${String(fullText || "").length} 字）`;
            if (now - lastRenderAt >= 180) {
              lastRenderAt = now;
              this._notifyPanesForCanonicalKey(canonicalKey, { birdseyeReasoningOnly: true });
            }
          },
        });

        const parsed = copilotMod.parseBirdseyeCanvasResponse(result.text || "", {
          fallbackMeta: {
            title: itemTitle,
            authors: itemAuthors,
            year: itemYear,
            venue: itemVenue,
          },
        });
        if (!parsed || !parsed.groups || !parsed.groups.length) {
          throw new Error("未能从模型输出中解析出有效的文献鸟瞰卡片，请点「重新生成」重试。");
        }
        parsed.model = (result.doneEvent && result.doneEvent.model) || "deepseek-flash";
        parsed.modeLabel = (ctxInfo && ctxInfo.modeLabel) || "本地全文";
        parsed.attachmentID = (att && att.id) || null;
        parsed.attachmentKey = (att && att.key) || "";
        parsed.generatedAt = Date.now();

        session.birdseye = parsed;
        session.birdseyeProgress = "";
        if (cfg.birdseyeAttachCanvas) {
          try {
            const attSaved = await this._saveOrUpdateBirdseyeAttachment(canonicalItem, parsed);
            if (attSaved && attSaved.key) parsed.canvasAttachmentKey = attSaved.key;
          } catch (attErr) {
            log(`_saveOrUpdateBirdseyeAttachment skipped: ${attErr}`);
          }
        }
        this._persistPaperHistory(canonicalKey, session);
        return parsed;
      } catch (err) {
        const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (abortController && abortController.signal.aborted)));
        if (!aborted) {
          session.birdseyeError = (err && err.message) || String(err);
        }
        return null;
      } finally {
        if (onExtAbort && signal && typeof signal.removeEventListener === "function") {
          try { signal.removeEventListener("abort", onExtAbort); } catch {}
        }
        session.birdseyeStreaming = false;
        session.birdseyeProgress = "";
        if (session.birdseyeAbortController === abortController) session.birdseyeAbortController = null;
        try { this._notifyPanesForCanonicalKey(canonicalKey); } catch {}
      }
    }

    async _jumpToBirdseyeCardSource(canonicalItem, card, hostWin = null) {
      if (!canonicalItem || !card) return false;
      const win = hostWin || getHostWindow();
      const pageNum = Math.max(1, Math.floor(Number(card.page) || 1));
      const target = this._resolveCanonicalTarget(canonicalItem);
      const sess = target ? this._getCopilotSession(target.canonicalKey) : null;
      const preferredAttID = (sess && sess.birdseye && sess.birdseye.attachmentID) || null;

      // Ensure reader is open on that page first
      let reader = null;
      if (preferredAttID && Zotero.Reader && Array.isArray(Zotero.Reader._readers)) {
        reader = Zotero.Reader._readers.find((r) => r && r.itemID === preferredAttID) || null;
      }
      if (!reader) {
        reader = this._findReaderForCanonicalTarget(canonicalItem, win);
      }

      let matchedPos = null;
      if (reader && card.quote && this._copilotModule && typeof this._copilotModule.matchQuoteToZoteroChars === "function") {
        try {
          const ir = waiveXray(reader._internalReader);
          const pv = waiveXray(ir && ir._primaryView);
          const docData = waiveXray(pv && pv._documentData);
          if (docData && typeof docData.ensurePage === "function") {
            const pd = await docData.ensurePage(pageNum - 1);
            const plainChars = clonePlainZoteroChars(pd && pd.chars);
            if (plainChars.length) {
              const m = this._copilotModule.matchQuoteToZoteroChars(card.quote, plainChars, { pageIndex: pageNum - 1 });
              if (m && Array.isArray(m.rects) && m.rects.length) {
                matchedPos = this._clonePlainPdfPosition({ pageIndex: pageNum - 1, rects: m.rects }, pageNum - 1);
              }
            }
          }
        } catch {}
      }

      const ok = await this.navigateToPaperPage(canonicalItem, pageNum, win, {
        position: matchedPos,
        attachmentID: (reader && reader.itemID) || preferredAttID,
        preferredReader: reader || null,
      });

      // If PDF had just been opened freshly, retry quote pinpoint + flash after reader initializes
      if (ok && !matchedPos && card.quote && this._copilotModule && typeof this._copilotModule.matchQuoteToZoteroChars === "function") {
        const setTo = getWinGlobal("setTimeout", win);
        const tryFlashLater = async () => {
          try {
            const liveR = this._findReaderForCanonicalTarget(canonicalItem, win);
            if (!liveR) return;
            const ir = waiveXray(liveR._internalReader);
            const pv = waiveXray(ir && ir._primaryView);
            const docData = waiveXray(pv && pv._documentData);
            if (!docData || typeof docData.ensurePage !== "function") return;
            const pd = await docData.ensurePage(pageNum - 1);
            const plainChars = clonePlainZoteroChars(pd && pd.chars);
            if (!plainChars.length) return;
            const m = this._copilotModule.matchQuoteToZoteroChars(card.quote, plainChars, { pageIndex: pageNum - 1 });
            if (m && Array.isArray(m.rects) && m.rects.length) {
              const pos = this._clonePlainPdfPosition({ pageIndex: pageNum - 1, rects: m.rects }, pageNum - 1);
              if (pos && typeof liveR.navigate === "function") {
                await liveR.navigate({ pageIndex: pageNum - 1, position: pos });
              }
            }
          } catch {}
        };
        if (setTo) (win ? setTo.bind(win) : setTo)(() => { void tryFlashLater(); }, 550);
      }
      return ok;
    }

    async _askAiAboutBirdseyeCard(canonicalItem, card, groupTitle = "", hostWin = null) {
      const target = this._resolveCanonicalTarget(canonicalItem);
      if (!target || !this._copilotModule || !card) return;
      const win = hostWin || getHostWindow();
      const q = this._copilotModule.buildBirdseyeCardAskPrompt(card, groupTitle);
      const displayQuestion = `【追问鸟瞰要点】${card.title || "该要点"}${card.page > 0 ? `（第 ${card.page} 页）` : ""}`;
      await this.openMultiPaperStudioForItems([target.canonicalItem], win, {
        contextMode: "single",
        preferViewMode: "float",
        preferContextPane: false,
      });
      const st = this._multiPaperState;
      if (st && typeof st.askSingleQuestion === "function") {
        void Promise.resolve(st.askSingleQuestion(q, { displayQuestion })).catch((err) => {
          log(`_askAiAboutBirdseyeCard failed: ${err}`);
        });
      }
    }

    _isBirdseyeCanvasAttachment(item) {
      try {
        if (!item || typeof item.isAttachment !== "function" || !item.isAttachment() || item.deleted) return false;
        const title = String((typeof item.getField === "function" ? item.getField("title") : "") || "").trim();
        if (title.startsWith("[明识鸟瞰]")) return true;
        const path = String(item.attachmentPath || "");
        if (/\.canvas$/i.test(path)) {
          const tags = typeof item.getTags === "function" ? (item.getTags() || []) : [];
          if (tags.some((t) => t && (t.tag === "明识文献鸟瞰" || t.tag === "明识鸟瞰"))) return true;
        }
      } catch {}
      return false;
    }

    _findBirdseyeCanvasAttachment(canonicalItem) {
      if (!canonicalItem) return null;
      try {
        if (this._isBirdseyeCanvasAttachment(canonicalItem)) return canonicalItem;
        const attIDs = typeof canonicalItem.getAttachments === "function" ? (canonicalItem.getAttachments() || []) : [];
        for (const aid of attIDs) {
          const att = Zotero.Items && Zotero.Items.get(aid);
          if (this._isBirdseyeCanvasAttachment(att)) return att;
        }
      } catch {}
      return null;
    }

    async _saveOrUpdateBirdseyeAttachment(canonicalItem, birdseye) {
      if (!canonicalItem || !birdseye || !this._copilotModule) return null;
      const IOUtilsRef = getWinGlobal("IOUtils");
      const PathUtilsRef = getWinGlobal("PathUtils");
      if (!IOUtilsRef || !PathUtilsRef || typeof IOUtilsRef.writeUTF8 !== "function") return null;

      const { attachmentKey, librarySegment } = await this._resolvePdfAttachmentKeyAndLib(
        canonicalItem,
        birdseye.attachmentID
      );
      const canvasPayload = this._copilotModule.exportBirdseyeToObsidianCanvasJson(birdseye, {
        attachmentKey,
        librarySegment,
      });
      // Embed lossless snapshot under _mingseek so synced .canvas attachments restore full quotes & metadata on other devices
      canvasPayload._mingseek = {
        version: 1,
        birdseye: this._copilotModule.sanitizeBirdseyeForStorage(birdseye),
      };
      const jsonStr = JSON.stringify(canvasPayload, null, 2);

      const rawTitle = (birdseye.meta && birdseye.meta.title)
        || (canonicalItem.getField ? String(canonicalItem.getField("title") || "") : "")
        || "未命名文献";
      const displayTitle = `[明识鸟瞰] ${rawTitle.slice(0, 120)}`;

      // Update existing [明识鸟瞰] .canvas attachment in place (no duplicate clutter!)
      const existing = this._findBirdseyeCanvasAttachment(canonicalItem);
      if (existing) {
        try {
          const existingPath = typeof existing.getFilePathAsync === "function"
            ? await existing.getFilePathAsync()
            : null;
          if (existingPath) {
            await IOUtilsRef.writeUTF8(existingPath, jsonStr);
            if (typeof existing.setField === "function") existing.setField("title", displayTitle);
            await existing.saveTx({ skipSelect: true });
            return existing;
          }
        } catch (uErr) {
          log(`Update existing birdseye canvas attachment failed, recreating: ${uErr}`);
        }
      }

      // Import fresh stored .canvas child attachment under parent paper
      const parentItemID = canonicalItem.isRegularItem && canonicalItem.isRegularItem()
        ? canonicalItem.id
        : (canonicalItem.parentItemID || undefined);
      const safeBase = this._copilotModule.sanitizeSafeFilename(`明识鸟瞰_${rawTitle}`, "mingseek_birdseye");
      const tempDir = Zotero.getTempDirectory().path;
      const tempPath = PathUtilsRef.join(tempDir, `${Date.now()}-${safeBase}.canvas`);
      await IOUtilsRef.writeUTF8(tempPath, jsonStr);
      try {
        const imported = await Zotero.Attachments.importFromFile({
          libraryID: canonicalItem.libraryID || Zotero.Libraries.userLibraryID,
          parentItemID,
          file: tempPath,
          title: displayTitle,
        });
        return imported;
      } finally {
        try { await IOUtilsRef.remove(tempPath, { ignoreAbsent: true }); } catch {}
      }
    }

    async _loadBirdseyeFromCanvasAttachment(canonicalItem) {
      if (!canonicalItem || !this._copilotModule || typeof this._copilotModule.parseObsidianCanvasToBirdseye !== "function") {
        return null;
      }
      const att = this._findBirdseyeCanvasAttachment(canonicalItem);
      if (!att) return null;
      const IOUtilsRef = getWinGlobal("IOUtils");
      if (!IOUtilsRef || typeof IOUtilsRef.readUTF8 !== "function") return null;
      try {
        const filePath = typeof att.getFilePathAsync === "function" ? await att.getFilePathAsync() : null;
        if (!filePath) return null;
        const rawJson = await IOUtilsRef.readUTF8(filePath);
        const fallbackTitle = canonicalItem.getField ? String(canonicalItem.getField("title") || "") : "";
        const parsed = this._copilotModule.parseObsidianCanvasToBirdseye(rawJson, {
          fallbackMeta: { title: fallbackTitle },
        });
        if (parsed) {
          parsed.canvasAttachmentKey = att.key || "";
          return parsed;
        }
      } catch (err) {
        log(`_loadBirdseyeFromCanvasAttachment skipped: ${err}`);
      }
      return null;
    }

    _listAllBirdseyeRecords() {
      const byKey = new Map();
      const ingestSingle = (canonicalKey, rawBe, fallbackTitle = "", updatedAt = 0) => {
        if (!canonicalKey || !rawBe || !Array.isArray(rawBe.groups) || !rawBe.groups.length) return;
        const groupCount = rawBe.groups.length;
        const cardCount = rawBe.groups.reduce((s, g) => s + (Array.isArray(g.cards) ? g.cards.length : 0), 0)
          + (Array.isArray(rawBe.concepts) ? rawBe.concepts.length : 0);
        const ts = Number(rawBe.generatedAt || updatedAt || 0);
        const prev = byKey.get(canonicalKey);
        if (!prev || ts >= prev.generatedAt) {
          byKey.set(canonicalKey, {
            kind: "single",
            recordKey: canonicalKey,
            canonicalKey,
            multiKey: "",
            paperCount: 1,
            title: (rawBe.meta && rawBe.meta.title) || fallbackTitle || "未命名文献",
            groupCount,
            cardCount,
            model: rawBe.model || "",
            generatedAt: ts,
          });
        }
      };
      const ingestMulti = (multiKey, rawBe) => {
        if (!multiKey || !rawBe || !Array.isArray(rawBe.groups) || !rawBe.groups.length) return;
        const groupCount = rawBe.groups.length;
        const cardCount = rawBe.groups.reduce((s, g) => s + (Array.isArray(g.cards) ? g.cards.length : 0), 0)
          + (Array.isArray(rawBe.concepts) ? rawBe.concepts.length : 0);
        const ts = Number(rawBe.generatedAt || 0);
        const paperCount = Array.isArray(rawBe.sources) ? rawBe.sources.length : 2;
        const prev = byKey.get(multiKey);
        if (!prev || ts >= prev.generatedAt) {
          byKey.set(multiKey, {
            kind: "multi",
            recordKey: multiKey,
            canonicalKey: "",
            multiKey,
            paperCount,
            title: (rawBe.meta && rawBe.meta.title) || `多篇对比鸟瞰（${paperCount} 篇）`,
            groupCount,
            cardCount,
            model: rawBe.model || "",
            generatedAt: ts,
          });
        }
      };
      if (this._historyStore && this._historyStore.papers) {
        for (const [k, rec] of Object.entries(this._historyStore.papers)) {
          if (rec && rec.birdseye) ingestSingle(k, rec.birdseye, rec.title, rec.updatedAt);
        }
      }
      if (this._copilotSessions) {
        for (const [k, sess] of this._copilotSessions.entries()) {
          if (sess && sess.birdseye) {
            ingestSingle(k, sess.birdseye, (sess.contextInfo && sess.contextInfo.title) || "", sess.birdseye.generatedAt);
          }
        }
      }
      if (this._historyStore && this._historyStore.multiBirdseyes) {
        for (const [mk, mb] of Object.entries(this._historyStore.multiBirdseyes)) {
          if (mb) ingestMulti(mk, mb);
        }
      }
      if (this._multiBirdseyeSessions) {
        for (const [mk, msess] of this._multiBirdseyeSessions.entries()) {
          if (msess && msess.birdseye) ingestMulti(mk, msess.birdseye);
        }
      }
      return [...byKey.values()].sort((a, b) => (b.generatedAt || 0) - (a.generatedAt || 0));
    }

    async _resolveItemByCanonicalKey(canonicalKey) {
      if (!canonicalKey) return null;
      const parts = String(canonicalKey).split(":");
      const libID = parts.length >= 2 ? (parseInt(parts[0], 10) || Zotero.Libraries.userLibraryID) : Zotero.Libraries.userLibraryID;
      const itemKey = parts.length >= 2 ? parts[1] : parts[0];
      if (!itemKey) return null;
      try {
        if (Zotero.Items && typeof Zotero.Items.getByLibraryAndKeyAsync === "function") {
          return await Zotero.Items.getByLibraryAndKeyAsync(libID, itemKey);
        }
        if (Zotero.Items && typeof Zotero.Items.getByLibraryAndKey === "function") {
          return Zotero.Items.getByLibraryAndKey(libID, itemKey);
        }
      } catch {}
      return null;
    }

    async _openBirdseyeByCanonicalKey(canonicalKey, hostWin = null) {
      const item = await this._resolveItemByCanonicalKey(canonicalKey);
      if (!item) {
        const toast = createProgressToast("明识 AI：找不到原文献条目", this.iconUrl);
        toast.addDescription("该文献可能已被移除或位于其他未加载的群组库中。");
        toast.startCloseTimer(3200);
        return false;
      }
      return this.openBirdseyeCanvasForItem(item, { hostWin, autoGenerate: false });
    }

    async deleteBirdseyeRecord(canonicalKey) {
      if (!canonicalKey) return;
      const sess = this._copilotSessions.get(canonicalKey);
      if (sess) {
        sess.birdseye = null;
        sess.birdseyeError = "";
      }
      if (this._historyStore && this._historyStore.papers && this._historyStore.papers[canonicalKey]) {
        const cur = this._historyStore.papers[canonicalKey];
        this._historyStore = this._copilotModule.upsertPersistedPaperHistory(this._historyStore, canonicalKey, {
          title: cur.title || "",
          birdseye: null,
          now: Date.now(),
        });
        await this._schedulePersistHistoryWrite();
      }
      this._notifyPanesForCanonicalKey(canonicalKey);
    }

    async saveBirdseyeAsZoteroNote(canonicalItem, birdseye) {
      if (!canonicalItem || !birdseye || !this._copilotModule) {
        throw new Error("暂无可保存的文献鸟瞰数据");
      }
      const html = this._copilotModule.buildBirdseyeNoteHtml(birdseye);
      const note = new Zotero.Item("note");
      note.libraryID = canonicalItem.libraryID;
      if (canonicalItem.isRegularItem && canonicalItem.isRegularItem()) {
        note.parentID = canonicalItem.id;
      } else if (canonicalItem.parentItemID) {
        note.parentID = canonicalItem.parentItemID;
      }
      note.setNote(html);
      await note.saveTx();
      return note;
    }

    async _resolvePdfAttachmentKeyAndLib(canonicalItem, preferredAttID = null) {
      let att = preferredAttID ? Zotero.Items.get(preferredAttID) : null;
      if (!att && canonicalItem) {
        const resolved = await resolveSourcePdfForItem(canonicalItem);
        att = resolved ? resolved.attachment : null;
      }
      const attachmentKey = (att && att.key) || "";
      let librarySegment = "library";
      try {
        const libID = (att && att.libraryID) || (canonicalItem && canonicalItem.libraryID);
        if (libID && Zotero.Libraries && typeof Zotero.Libraries.get === "function") {
          const lib = Zotero.Libraries.get(libID);
          if (lib && lib.libraryType === "group" && lib.id) {
            librarySegment = `groups/${lib.id}`;
          }
        }
      } catch {}
      return { attachmentKey, librarySegment };
    }

    async exportBirdseyeToObsidian(canonicalItem, birdseye, { format = "canvas", hostWin = null } = {}) {
      const win = hostWin || getHostWindow();
      const copilotMod = this._copilotModule;
      const cfg = this.getConfig();
      if (!cfg.obsidianVaultPath) {
        const toast = createProgressToast("明识 AI：请先配置 Obsidian 仓库目录", this.iconUrl);
        toast.addDescription("已在设置页打开「文献鸟瞰与 Obsidian 导出」，选好 Vault 文件夹后即可一键导出。");
        toast.startCloseTimer(4500);
        this.openPreferences(win);
        return null;
      }
      const IOUtilsRef = getWinGlobal("IOUtils", win);
      const PathUtilsRef = getWinGlobal("PathUtils", win);
      if (!IOUtilsRef || !PathUtilsRef || typeof IOUtilsRef.writeUTF8 !== "function") {
        throw new Error("当前 Zotero 环境不支持本地文件写入（缺少 IOUtils）");
      }

      const isMulti = Boolean(birdseye && (birdseye.kind === "multi" || (Array.isArray(birdseye.sources) && birdseye.sources.length >= 2)));
      let attachmentKey = "";
      let librarySegment = "library";
      if (!isMulti) {
        const resolved = await this._resolvePdfAttachmentKeyAndLib(
          canonicalItem,
          birdseye && birdseye.attachmentID
        );
        attachmentKey = resolved.attachmentKey;
        librarySegment = resolved.librarySegment;
      } else if (Array.isArray(birdseye.sources)) {
        for (const src of birdseye.sources) {
          if (src && !src.attachmentKey && src.canonicalKey) {
            try {
              const itemObj = await this._resolveItemByCanonicalKey(src.canonicalKey);
              if (itemObj) {
                const resolved = await this._resolvePdfAttachmentKeyAndLib(itemObj, src.attachmentID);
                if (resolved.attachmentKey) src.attachmentKey = resolved.attachmentKey;
                if (resolved.librarySegment) src.librarySegment = resolved.librarySegment;
              }
            } catch {}
          }
        }
      }
      const subParts = String(cfg.obsidianSubdir || "MingSeek/文献鸟瞰")
        .split(/[\\/]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const dirPath = subParts.length ? PathUtilsRef.join(cfg.obsidianVaultPath, ...subParts) : cfg.obsidianVaultPath;
      if (typeof IOUtilsRef.makeDirectory === "function") {
        await IOUtilsRef.makeDirectory(dirPath, { createAncestors: true, ignoreExisting: true });
      }

      const yearPart = (!isMulti && birdseye && birdseye.meta && birdseye.meta.year) ? `${birdseye.meta.year}_` : "";
      const rawTitle = (birdseye && birdseye.meta && birdseye.meta.title) || (isMulti ? "多篇联合对比" : "文献鸟瞰");
      const suffix = isMulti ? "多篇对比鸟瞰" : "文献鸟瞰";
      const baseName = copilotMod.sanitizeSafeFilename(`${yearPart}${rawTitle}_${suffix}`, isMulti ? "mingseek_multi_birdseye" : "mingseek_birdseye");
      const ext = format === "md" ? "md" : "canvas";
      const fileName = `${baseName}.${ext}`;
      const fullPath = PathUtilsRef.join(dirPath, fileName);

      const content = format === "md"
        ? copilotMod.buildBirdseyeMarkdown(birdseye, { attachmentKey, librarySegment, includeYaml: true })
        : JSON.stringify(copilotMod.exportBirdseyeToObsidianCanvasJson(birdseye, { attachmentKey, librarySegment }), null, 2);

      await IOUtilsRef.writeUTF8(fullPath, content);

      const relPath = [...subParts, fileName].join("/");
      if (cfg.obsidianAutoOpen && typeof Zotero.launchURL === "function") {
        const uri = copilotMod.buildObsidianOpenUri({
          vaultPath: cfg.obsidianVaultPath,
          fileRelPath: relPath,
        });
        if (uri) {
          try { Zotero.launchURL(uri); } catch (uErr) { log(`launchURL obsidian failed: ${uErr}`); }
        }
      }

      const toast = createProgressToast(`已导出到 Obsidian（.${ext}）`, this.iconUrl);
      toast.addDescription(relPath);
      toast.startCloseTimer(3600);
      return { fullPath, relPath, format: ext };
    }

    _renderBirdseyeTitle(doc, rawTitle) {
      const el = createHtmlEl(doc, "div", "ms-be-card-title");
      const cleaned = String(rawTitle || "").replace(/\\_/g, "_");
      const copilotMod = this._copilotModule;
      if (copilotMod && typeof copilotMod.normalizeBareMathInText === "function" && (cleaned.includes("$") || cleaned.includes("\\"))) {
        appendInlineMarkdownNodes(doc, el, copilotMod.normalizeBareMathInText(cleaned), copilotMod, null);
      } else {
        el.textContent = cleaned;
      }
      return el;
    }

    _createBirdseyeEdgeLayer(doc, { worldEl, liveRectMap, getBirdseye, markerPrefix, getHoverOnly }) {
      const SVG_NS = "http://www.w3.org/2000/svg";
      const copilotMod = this._copilotModule;
      const svgBase = doc.createElementNS(SVG_NS, "svg");
      svgBase.setAttribute("class", getHoverOnly && getHoverOnly() ? "ms-be-edges is-hover-only" : "ms-be-edges");
      svgBase.setAttribute("width", "1");
      svgBase.setAttribute("height", "1");
      worldEl.appendChild(svgBase);

      const svgHl = doc.createElementNS(SVG_NS, "svg");
      svgHl.setAttribute("class", "ms-be-edges-hl");
      svgHl.setAttribute("width", "1");
      svgHl.setAttribute("height", "1");
      worldEl.appendChild(svgHl);

      const baseMarkerId = `${markerPrefix}-base`;
      const hlMarkerId = `${markerPrefix}-hl`;
      const edgeRefs = [];
      let hoveredNodeId = "";

      const buildDefs = (targetSvg, id, fillColor) => {
        const defs = doc.createElementNS(SVG_NS, "defs");
        const marker = doc.createElementNS(SVG_NS, "marker");
        marker.setAttribute("id", id);
        marker.setAttribute("viewBox", "0 0 10 10");
        marker.setAttribute("refX", "8.2");
        marker.setAttribute("refY", "5");
        marker.setAttribute("markerWidth", "6.5");
        marker.setAttribute("markerHeight", "6.5");
        marker.setAttribute("orient", "auto-start-reverse");
        const mPath = doc.createElementNS(SVG_NS, "path");
        mPath.setAttribute("d", "M 0 1.5 L 8.5 5 L 0 8.5 z");
        mPath.setAttribute("fill", fillColor);
        marker.appendChild(mPath);
        defs.appendChild(marker);
        targetSvg.appendChild(defs);
      };

      const estimatePillWidth = (txt) => {
        let units = 0;
        for (let i = 0; i < txt.length; i += 1) {
          units += txt.charCodeAt(i) > 127 ? 11.2 : 6.6;
        }
        return Math.max(36, Math.round(units + 16));
      };

      const collectCardObstacles = () => {
        const be = getBirdseye();
        const obs = [];
        if (!be) return obs;
        const pushIf = (id) => {
          const r = liveRectMap.get(id);
          if (r && r.width > 0 && r.height > 0) obs.push({ id, x: r.x, y: r.y, width: r.width, height: r.height });
        };
        pushIf("meta");
        for (const g of be.groups || []) {
          for (const c of g.cards || []) pushIf(c.id);
        }
        for (const k of be.concepts || []) pushIf(k.id);
        return obs;
      };

      const paintHighlight = () => {
        while (svgHl.firstChild) svgHl.removeChild(svgHl.firstChild);
        const hoverOnly = Boolean(getHoverOnly && getHoverOnly());
        svgBase.classList.toggle("is-hover-only", hoverOnly);
        svgBase.classList.toggle("has-focus", Boolean(hoveredNodeId) && !hoverOnly);
        if (!hoveredNodeId || !edgeRefs.length) return;
        const matched = edgeRefs.filter((r) => r.edge.from === hoveredNodeId || r.edge.to === hoveredNodeId);
        if (!matched.length) return;
        buildDefs(svgHl, hlMarkerId, "#4f46e5");
        for (const r of matched) {
          if (!r.lastRoute || !r.lastRoute.pathD) continue;
          const p = doc.createElementNS(SVG_NS, "path");
          p.setAttribute("fill", "none");
          p.setAttribute("stroke", "#4f46e5");
          p.setAttribute("stroke-opacity", "0.95");
          p.setAttribute("stroke-width", "2.4");
          p.setAttribute("stroke-linecap", "round");
          p.setAttribute("stroke-linejoin", "round");
          p.setAttribute("marker-end", `url(#${hlMarkerId})`);
          p.setAttribute("d", r.lastRoute.pathD);
          svgHl.appendChild(p);
          if (r.edge.label) {
            const pw = estimatePillWidth(r.edge.label);
            const ph = 20;
            const grp = doc.createElementNS(SVG_NS, "g");
            const bg = doc.createElementNS(SVG_NS, "rect");
            bg.setAttribute("class", "ms-be-edge-pill-bg");
            bg.setAttribute("rx", "10");
            bg.setAttribute("ry", "10");
            bg.setAttribute("width", String(pw));
            bg.setAttribute("height", String(ph));
            bg.setAttribute("x", String(Math.round(r.lastRoute.labelX - pw / 2)));
            bg.setAttribute("y", String(Math.round(r.lastRoute.labelY - ph / 2)));
            const tx = doc.createElementNS(SVG_NS, "text");
            tx.setAttribute("class", "ms-be-edge-pill-txt");
            tx.setAttribute("text-anchor", "middle");
            tx.setAttribute("dominant-baseline", "central");
            tx.setAttribute("x", String(Math.round(r.lastRoute.labelX)));
            tx.setAttribute("y", String(Math.round(r.lastRoute.labelY)));
            tx.textContent = r.edge.label;
            grp.appendChild(bg);
            grp.appendChild(tx);
            svgHl.appendChild(grp);
          }
        }
      };

      const updateEdgesInPlace = () => {
        if (!edgeRefs.length) return;
        const obstacles = collectCardObstacles();
        for (let idx = 0; idx < edgeRefs.length; idx += 1) {
          const ref = edgeRefs[idx];
          const fr = liveRectMap.get(ref.edge.from);
          const tr = liveRectMap.get(ref.edge.to);
          if (!fr || !tr) continue;
          let route = null;
          if (copilotMod && typeof copilotMod.computeBirdseyeEdgeRoute === "function") {
            route = copilotMod.computeBirdseyeEdgeRoute({
              fromId: ref.edge.from,
              toId: ref.edge.to,
              fromRect: fr,
              toRect: tr,
              obstacles,
              edgeIndex: idx,
            });
          } else {
            const mx = (fr.x + fr.width / 2 + tr.x + tr.width / 2) / 2;
            const my = (fr.y + fr.height / 2 + tr.y + tr.height / 2) / 2;
            route = { pathD: `M ${fr.x + fr.width} ${fr.y + fr.height / 2} L ${tr.x} ${tr.y + tr.height / 2}`, labelX: mx, labelY: my };
          }
          ref.lastRoute = route;
          ref.pathEl.setAttribute("d", route.pathD);
          if (ref.pillBg && ref.textEl) {
            const pw = ref.pillWidth;
            const ph = 19;
            ref.pillBg.setAttribute("x", String(Math.round(route.labelX - pw / 2)));
            ref.pillBg.setAttribute("y", String(Math.round(route.labelY - ph / 2)));
            ref.textEl.setAttribute("x", String(Math.round(route.labelX)));
            ref.textEl.setAttribute("y", String(Math.round(route.labelY)));
          }
        }
        if (hoveredNodeId) paintHighlight();
      };

      const initEdges = () => {
        edgeRefs.length = 0;
        const be = getBirdseye();
        while (svgBase.firstChild) svgBase.removeChild(svgBase.firstChild);
        while (svgHl.firstChild) svgHl.removeChild(svgHl.firstChild);
        if (!be) return;
        buildDefs(svgBase, baseMarkerId, "#818cf8");

        for (const e of be.edges || []) {
          if (!liveRectMap.has(e.from) || !liveRectMap.has(e.to)) continue;
          const pathEl = doc.createElementNS(SVG_NS, "path");
          pathEl.setAttribute("fill", "none");
          pathEl.setAttribute("stroke", "#818cf8");
          pathEl.setAttribute("stroke-opacity", "0.56");
          pathEl.setAttribute("stroke-width", "1.75");
          pathEl.setAttribute("stroke-linecap", "round");
          pathEl.setAttribute("stroke-linejoin", "round");
          pathEl.setAttribute("marker-end", `url(#${baseMarkerId})`);
          svgBase.appendChild(pathEl);

          let pillBg = null;
          let textEl = null;
          let pillWidth = 0;
          if (e.label) {
            pillWidth = estimatePillWidth(e.label);
            pillBg = doc.createElementNS(SVG_NS, "rect");
            pillBg.setAttribute("class", "ms-be-edge-pill-bg");
            pillBg.setAttribute("rx", "9.5");
            pillBg.setAttribute("ry", "9.5");
            pillBg.setAttribute("width", String(pillWidth));
            pillBg.setAttribute("height", "19");
            textEl = doc.createElementNS(SVG_NS, "text");
            textEl.setAttribute("class", "ms-be-edge-pill-txt");
            textEl.setAttribute("text-anchor", "middle");
            textEl.setAttribute("dominant-baseline", "central");
            textEl.textContent = e.label;
            svgBase.appendChild(pillBg);
            svgBase.appendChild(textEl);
          }
          edgeRefs.push({ edge: e, pathEl, pillBg, textEl, pillWidth, lastRoute: null });
        }
        updateEdgesInPlace();
        paintHighlight();
      };

      const setHoveredNode = (nodeId) => {
        const next = String(nodeId || "");
        if (next === hoveredNodeId) return;
        hoveredNodeId = next;
        paintHighlight();
      };

      const syncVisibility = () => {
        paintHighlight();
      };

      return { initEdges, updateEdgesInPlace, setHoveredNode, syncVisibility };
    }

    async openBirdseyeCanvasForItem(item, { hostWin = null, autoGenerate = false, reader = null } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return false;
      const { canonicalItem, canonicalKey } = target;
      const win = hostWin || (reader && reader._window) || getHostWindow();
      const doc = win && win.document;
      if (!doc) return false;
      const ZTabs = win && win.Zotero_Tabs;
      if (!ZTabs || typeof ZTabs.add !== "function") {
        const toast = createProgressToast("明识 AI：无法打开文献鸟瞰页签", this.iconUrl);
        toast.addDescription("当前窗口不支持 Zotero 页签接口。");
        toast.startCloseTimer(3200);
        return false;
      }

      await this._ensurePersistedHistoryLoaded();
      ensureBirdseyeCanvasStyles(doc);
      const session = this._getCopilotSession(canonicalKey);
      const copilotMod = this._copilotModule;

      // Recover Bird's-Eye canvas from synced [明识鸟瞰] .canvas attachment if local cache doesn't have it yet
      if (!session.birdseye && !session.birdseyeStreaming) {
        const recovered = await this._loadBirdseyeFromCanvasAttachment(canonicalItem);
        if (recovered) {
          session.birdseye = recovered;
          this._persistPaperHistory(canonicalKey, session);
        }
      }

      // Reuse already-open Bird's-Eye tab for this paper
      const existing = this._birdseyeTabs.get(canonicalKey);
      if (existing && existing.tabID && existing.root && existing.root.isConnected) {
        try {
          if (existing.win && existing.win.Zotero_Tabs && typeof existing.win.Zotero_Tabs.select === "function") {
            existing.win.Zotero_Tabs.select(existing.tabID);
          }
        } catch {}
        if (autoGenerate && !session.birdseye && !session.birdseyeStreaming) {
          void this.generateBirdseyeCanvasForPaper(canonicalItem, { hostWin: existing.win || win, reader });
        }
        return true;
      }

      const rawTitle = (canonicalItem.getField ? String(canonicalItem.getField("title") || "") : "") || "文献鸟瞰";
      const shortTabTitle = `鸟瞰 · ${rawTitle.length > 16 ? `${rawTitle.slice(0, 16)}…` : rawTitle}`;
      const tabId = `mingseek-birdseye-${canonicalKey}`;

      const root = createHtmlEl(doc, "div", "ms-be-root");
      const binding = {
        canonicalKey,
        tabID: tabId,
        win,
        root,
        panX: 40,
        panY: 30,
        zoom: 0.85,
        didAutoFit: false,
        exportMenuOpen: false,
        recordsMenuOpen: false,
        recordsQuery: "",
        saveFlash: "",
        copyFlash: "",
        render: null,
        patchLiveReasoning: null,
      };

      const added = ZTabs.add({
        id: tabId,
        type: "mingseek",
        title: shortTabTitle,
        data: { icon: "mingseek" },
        select: true,
        onClose: () => {
          this._birdseyeTabs.delete(canonicalKey);
          this._birdseyeBindings.delete(binding);
        },
      });
      if (!added || !added.container) return false;
      binding.tabID = added.id || tabId;
      added.container.classList.add("ms-zotero-tab-host");
      added.container.style.display = "flex";
      added.container.style.flexDirection = "column";
      added.container.style.flex = "1 1 0";
      added.container.style.width = "100%";
      added.container.style.height = "100%";
      added.container.style.minHeight = "0";
      added.container.style.overflow = "hidden";
      added.container.appendChild(root);

      this._birdseyeTabs.set(canonicalKey, binding);
      this._birdseyeBindings.add(binding);

      let worldEl = null;
      let stageEl = null;
      let edgeCtrl = null;
      let zoomValEl = null;
      let transformRafId = 0;
      const liveRectMap = new Map(); // Persistent live coordinates map for instant edge recompute

      const rAF = getWinGlobal("requestAnimationFrame", win)
        ? (cb) => getWinGlobal("requestAnimationFrame", win).call(win, cb)
        : (cb) => {
            const setTo = getWinGlobal("setTimeout", win);
            return setTo ? (win ? setTo.bind(win) : setTo)(cb, 16) : (cb(), 0);
          };

      const applyTransformNow = () => {
        transformRafId = 0;
        if (worldEl) {
          worldEl.style.transform = `translate3d(${binding.panX.toFixed(1)}px, ${binding.panY.toFixed(1)}px, 0) scale(${binding.zoom.toFixed(4)})`;
        }
        if (zoomValEl) {
          zoomValEl.textContent = `${Math.round(binding.zoom * 100)}%`;
        }
      };

      const scheduleTransform = () => {
        if (transformRafId) return;
        transformRafId = rAF(applyTransformNow);
      };

      const fitToView = () => {
        const be = session.birdseye;
        if (!be || !stageEl) return;
        const rect = stageEl.getBoundingClientRect();
        const sw = rect && rect.width > 80 ? rect.width : 1100;
        const sh = rect && rect.height > 80 ? rect.height : 680;
        const b = be.bounds || { minX: 0, minY: 0, width: 1200, height: 800 };
        const pad = 44;
        const scaleX = (sw - pad * 2) / Math.max(300, b.width);
        const scaleY = (sh - pad * 2) / Math.max(240, b.height);
        const nextZoom = Math.max(0.32, Math.min(1.05, Math.min(scaleX, scaleY)));
        binding.zoom = nextZoom;
        binding.panX = Math.round((sw - b.width * nextZoom) / 2 - b.minX * nextZoom);
        binding.panY = Math.round(Math.max(24, (sh - b.height * nextZoom) / 2) - b.minY * nextZoom);
        applyTransformNow();
      };

      const rebuildLiveRectMap = () => {
        liveRectMap.clear();
        const be = session.birdseye;
        if (!be) return;
        if (be.meta) liveRectMap.set("meta", { x: be.meta.x, y: be.meta.y, width: be.meta.width, height: be.meta.height });
        for (const g of be.groups || []) {
          liveRectMap.set(g.id, { x: g.x, y: g.y, width: g.width, height: g.height });
          for (const c of g.cards || []) {
            liveRectMap.set(c.id, { x: c.x, y: c.y, width: c.width, height: c.height });
          }
        }
        for (const k of be.concepts || []) {
          liveRectMap.set(k.id, { x: k.x, y: k.y, width: k.width, height: k.height });
        }
      };

      const updateEdgesInPlace = () => {
        if (edgeCtrl) edgeCtrl.updateEdgesInPlace();
      };

      const initEdges = () => {
        rebuildLiveRectMap();
        if (edgeCtrl) edgeCtrl.initEdges();
      };

      // GPU-accelerated 60fps drag: uses translate3d inside rAF during drag, commits left/top on mouseup!
      const bindGpuNodeDrag = (handleEl, targets) => {
        if (!handleEl || !Array.isArray(targets) || !targets.length) return;
        handleEl.addEventListener("mousedown", (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          const startClientX = ev.clientX;
          const startClientY = ev.clientY;
          const startCoords = targets.map((t) => ({
            id: t.id,
            model: t.model,
            el: t.el,
            x0: Number(t.model.x) || 0,
            y0: Number(t.model.y) || 0,
          }));
          let totalDx = 0;
          let totalDy = 0;
          let moved = false;
          let dragRaf = 0;

          if (stageEl) stageEl.classList.add("is-dragging");

          const paintDragFrame = () => {
            dragRaf = 0;
            const tx = `translate3d(${totalDx.toFixed(1)}px, ${totalDy.toFixed(1)}px, 0)`;
            for (const sc of startCoords) {
              sc.el.style.transform = tx;
              const lr = liveRectMap.get(sc.id);
              if (lr) {
                lr.x = sc.x0 + totalDx;
                lr.y = sc.y0 + totalDy;
              }
            }
            updateEdgesInPlace();
          };

          const onMove = (mv) => {
            const z = Math.max(0.2, binding.zoom);
            totalDx = (mv.clientX - startClientX) / z;
            totalDy = (mv.clientY - startClientY) / z;
            if (Math.abs(totalDx) < 0.5 && Math.abs(totalDy) < 0.5) return;
            moved = true;
            if (!dragRaf) dragRaf = rAF(paintDragFrame);
          };

          const onUp = () => {
            win.removeEventListener("mousemove", onMove, true);
            win.removeEventListener("mouseup", onUp, true);
            if (stageEl) stageEl.classList.remove("is-dragging");
            if (!moved) return;
            const rDx = Math.round(totalDx);
            const rDy = Math.round(totalDy);
            for (const sc of startCoords) {
              sc.model.x = sc.x0 + rDx;
              sc.model.y = sc.y0 + rDy;
              sc.el.style.transform = "";
              sc.el.style.left = `${sc.model.x}px`;
              sc.el.style.top = `${sc.model.y}px`;
              const lr = liveRectMap.get(sc.id);
              if (lr) {
                lr.x = sc.model.x;
                lr.y = sc.model.y;
              }
            }
            updateEdgesInPlace();
            if (session.birdseye) {
              session.birdseye = copilotMod.computeBirdseyeCanvasLayout(session.birdseye, { preserveCustomCoords: true });
              this._persistPaperHistory(canonicalKey, session);
              if (this.getConfig().birdseyeAttachCanvas) {
                void this._saveOrUpdateBirdseyeAttachment(canonicalItem, session.birdseye).catch(() => {});
              }
            }
          };

          win.addEventListener("mousemove", onMove, true);
          win.addEventListener("mouseup", onUp, true);
        });
      };

      binding.patchLiveReasoning = () => {
        if (!session.birdseyeStreaming) return false;
        const progEl = root.querySelector("[data-ms-be-prog]");
        if (progEl) progEl.textContent = session.birdseyeProgress || "正在生成文献鸟瞰画布…";
        const tBox = root.querySelector("[data-ms-be-think]");
        if (!tBox) {
          if (session.birdseyeReasoning) return false;
          return true;
        }
        const lbl = tBox.querySelector(".ms-be-think-lbl");
        const body = tBox.querySelector(".ms-be-think-body");
        if (lbl) {
          const secVal = session.birdseyeReasoningDurationMs > 0 ? (session.birdseyeReasoningDurationMs / 1000).toFixed(1) : "";
          lbl.textContent = secVal ? `深度思考中… ${secVal}s` : "深度思考中…";
        }
        if (body) {
          body.textContent = session.birdseyeReasoning || "";
          syncThinkBodyScroll(body, Boolean(session.birdseyeReasoningOpen));
        }
        tBox.className = session.birdseyeReasoningOpen ? "ms-be-think is-open" : "ms-be-think";
        return true;
      };

      const render = () => {
        if (!root || !root.isConnected) return;
        while (root.firstChild) root.removeChild(root.firstChild);

        const be = session.birdseye;
        const hasBe = Boolean(be && Array.isArray(be.groups) && be.groups.length);
        const totalCards = hasBe
          ? be.groups.reduce((acc, g) => acc + (Array.isArray(g.cards) ? g.cards.length : 0), 0) + (Array.isArray(be.concepts) ? be.concepts.length : 0)
          : 0;
        const allRecords = this._listAllBirdseyeRecords();

        // ---- Top Toolbar ----
        const topbar = createHtmlEl(doc, "div", "ms-be-topbar");
        const topL = createHtmlEl(doc, "div", "ms-be-top-l");
        topL.appendChild(createMingSeekLogoSvg(doc, 19));

        // Centralized Bird's-Eye Records Switcher Dropdown (view/search/open/delete ALL generated bird's-eye canvases!)
        const recWrap = createHtmlEl(doc, "div", "ms-be-menu-wrap");
        const recBtn = createHtmlEl(doc, "button", "ms-be-btn", `📚 记录 (${allRecords.length}) ▾`);
        recBtn.type = "button";
        recBtn.title = "查看全部已生成的文献鸟瞰记录，一键切换或删除";
        recBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          binding.exportMenuOpen = false;
          binding.recordsMenuOpen = !binding.recordsMenuOpen;
          render();
        });
        recWrap.appendChild(recBtn);

        if (binding.recordsMenuOpen) {
          const rMenu = createHtmlEl(doc, "div", "ms-be-hist-menu");
          rMenu.addEventListener("click", (ev) => ev.stopPropagation());
          const rSearch = createHtmlEl(doc, "input", "ms-be-hist-search");
          rSearch.type = "text";
          rSearch.placeholder = "搜索已生成的文献鸟瞰…";
          rSearch.value = binding.recordsQuery || "";
          const rList = createHtmlEl(doc, "div", "ms-be-hist-list");

          const fillRows = () => {
            while (rList.firstChild) rList.removeChild(rList.firstChild);
            const kw = String(binding.recordsQuery || "").trim().toLowerCase();
            const filtered = allRecords.filter((rec) => !kw || String(rec.title || "").toLowerCase().includes(kw));
            if (!filtered.length) {
              const em = createHtmlEl(doc, "div", "ms-be-hist-meta", allRecords.length ? "无匹配记录" : "还没有生成过文献鸟瞰");
              em.style.padding = "12px 8px";
              em.style.textAlign = "center";
              rList.appendChild(em);
              return;
            }
            for (const rec of filtered) {
              const isCur = rec.kind === "single" && rec.canonicalKey === canonicalKey;
              const row = createHtmlEl(doc, "div", isCur ? "ms-be-hist-row is-cur" : "ms-be-hist-row");
              const main = createHtmlEl(doc, "div", "ms-be-hist-main");
              const titleEl = createHtmlEl(doc, "div", "ms-be-hist-title");
              if (rec.kind === "multi") {
                titleEl.appendChild(createHtmlEl(doc, "span", "ms-be-hist-tag", `多篇·${rec.paperCount}`));
              }
              titleEl.appendChild(doc.createTextNode(rec.title));
              main.appendChild(titleEl);
              const dtStr = rec.generatedAt
                ? new Date(rec.generatedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
                : "";
              main.appendChild(createHtmlEl(doc, "div", "ms-be-hist-meta", `${rec.groupCount} 分组 · ${rec.cardCount} 卡片${dtStr ? ` · ${dtStr}` : ""}`));
              row.appendChild(main);

              const delB = createHtmlEl(doc, "button", "ms-be-hist-del", "×");
              delB.type = "button";
              delB.title = "删除该条本地鸟瞰记录";
              delB.addEventListener("click", (ev) => {
                ev.stopPropagation();
                const delPromise = rec.kind === "multi"
                  ? this.deleteMultiBirdseyeRecord(rec.multiKey)
                  : this.deleteBirdseyeRecord(rec.canonicalKey);
                void delPromise.then(() => render());
              });
              row.appendChild(delB);

              row.addEventListener("click", () => {
                binding.recordsMenuOpen = false;
                if (isCur) {
                  render();
                } else if (rec.kind === "multi") {
                  render();
                  void this._openMultiBirdseyeByKey(rec.multiKey, win);
                } else {
                  render();
                  void this._openBirdseyeByCanonicalKey(rec.canonicalKey, win);
                }
              });
              rList.appendChild(row);
            }
          };

          rSearch.addEventListener("input", () => {
            binding.recordsQuery = rSearch.value;
            fillRows();
          });
          rMenu.appendChild(rSearch);
          rMenu.appendChild(rList);
          fillRows();
          recWrap.appendChild(rMenu);
        }
        topL.appendChild(recWrap);

        const titleBtn = createHtmlEl(doc, "button", "ms-be-title-btn", (be && be.meta && be.meta.title) || rawTitle);
        titleBtn.type = "button";
        titleBtn.title = "点击跳转到该论文 PDF 原文";
        titleBtn.addEventListener("click", () => {
          void this.navigateToPaperPage(canonicalItem, 1, win, { attachmentID: (be && be.attachmentID) || null });
        });
        topL.appendChild(titleBtn);

        const statTxt = session.birdseyeStreaming
          ? "正在生成鸟瞰画布…"
          : (hasBe ? `${be.groups.length} 分组 · ${totalCards} 卡片${be.model ? ` · ${be.model}` : ""}` : "尚未生成");
        topL.appendChild(createHtmlEl(doc, "span", "ms-be-stat-pill", statTxt));
        topbar.appendChild(topL);

        const topR = createHtmlEl(doc, "div", "ms-be-top-r");

        if (session.birdseyeStreaming) {
          const stopBtn = createHtmlEl(doc, "button", "ms-be-btn is-danger", "停止生成");
          stopBtn.type = "button";
          stopBtn.addEventListener("click", () => {
            if (session.birdseyeAbortController) {
              try { session.birdseyeAbortController.abort(); } catch {}
            }
          });
          topR.appendChild(stopBtn);
        } else {
          const genBtn = createHtmlEl(doc, "button", hasBe ? "ms-be-btn" : "ms-be-btn is-primary", hasBe ? "✨ 重新生成" : "✨ 生成文献鸟瞰");
          genBtn.type = "button";
          genBtn.addEventListener("click", () => {
            binding.didAutoFit = false;
            void this.generateBirdseyeCanvasForPaper(canonicalItem, { hostWin: win, reader });
          });
          topR.appendChild(genBtn);
        }

        if (hasBe && !session.birdseyeStreaming) {
          const fitBtn = createHtmlEl(doc, "button", "ms-be-btn", "适应画布");
          fitBtn.type = "button";
          fitBtn.title = "将整张文献鸟瞰画布自动缩放居中";
          fitBtn.addEventListener("click", () => fitToView());
          topR.appendChild(fitBtn);

          const noteBtn = createHtmlEl(doc, "button", binding.saveFlash ? "ms-be-btn is-done" : "ms-be-btn", binding.saveFlash || "存为笔记");
          noteBtn.type = "button";
          noteBtn.title = "将文献鸟瞰保存为该论文的 Zotero 子笔记";
          noteBtn.addEventListener("click", async () => {
            noteBtn.disabled = true;
            try {
              await this.saveBirdseyeAsZoteroNote(canonicalItem, be);
              binding.saveFlash = "已存笔记 ✓";
              render();
              const setTo = getWinGlobal("setTimeout", win);
              if (setTo) (win ? setTo.bind(win) : setTo)(() => { binding.saveFlash = ""; render(); }, 2200);
            } catch (err) {
              session.birdseyeError = (err && err.message) || "保存笔记失败";
              render();
            } finally {
              noteBtn.disabled = false;
            }
          });
          topR.appendChild(noteBtn);

          const copyBtn = createHtmlEl(doc, "button", binding.copyFlash ? "ms-be-btn is-done" : "ms-be-btn", binding.copyFlash || "复制 MD");
          copyBtn.type = "button";
          copyBtn.title = "复制带 zotero://open-pdf 原文页码直跳链接的 Markdown";
          copyBtn.addEventListener("click", async () => {
            try {
              const { attachmentKey, librarySegment } = await this._resolvePdfAttachmentKeyAndLib(canonicalItem, be.attachmentID);
              const md = copilotMod.buildBirdseyeMarkdown(be, { attachmentKey, librarySegment, includeYaml: true });
              this._copyTextToClipboard(md, win);
              binding.copyFlash = "已复制 ✓";
              render();
              const setTo = getWinGlobal("setTimeout", win);
              if (setTo) (win ? setTo.bind(win) : setTo)(() => { binding.copyFlash = ""; render(); }, 2000);
            } catch {}
          });
          topR.appendChild(copyBtn);

          // Optional Obsidian Export dropdown menu
          const obWrap = createHtmlEl(doc, "div", "ms-be-menu-wrap");
          const obBtn = createHtmlEl(doc, "button", "ms-be-btn is-ob", "◆ 导出 Obsidian ▾");
          obBtn.type = "button";
          obBtn.title = "可选：一键导出为 Obsidian Canvas (.canvas) 或 Markdown (.md)";
          obBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            binding.recordsMenuOpen = false;
            binding.exportMenuOpen = !binding.exportMenuOpen;
            render();
          });
          obWrap.appendChild(obBtn);

          if (binding.exportMenuOpen) {
            const menu = createHtmlEl(doc, "div", "ms-be-menu");
            const itemCanvas = createHtmlEl(doc, "button", "ms-be-menu-item");
            itemCanvas.type = "button";
            itemCanvas.appendChild(createHtmlEl(doc, "span", "", "◆ 导出为 Obsidian Canvas (.canvas)"));
            itemCanvas.appendChild(createHtmlEl(doc, "small", "", "保留彩色分组、连线、卡片布局与原文直跳"));
            itemCanvas.addEventListener("click", () => {
              binding.exportMenuOpen = false;
              render();
              void this.exportBirdseyeToObsidian(canonicalItem, be, { format: "canvas", hostWin: win }).catch((e) => {
                session.birdseyeError = (e && e.message) || String(e);
                render();
              });
            });
            menu.appendChild(itemCanvas);

            const itemMd = createHtmlEl(doc, "button", "ms-be-menu-item");
            itemMd.type = "button";
            itemMd.appendChild(createHtmlEl(doc, "span", "", "📄 导出为 Obsidian Markdown (.md)"));
            itemMd.appendChild(createHtmlEl(doc, "small", "", "含 YAML 属性（兼容 Dataview）与原文页码直跳"));
            itemMd.addEventListener("click", () => {
              binding.exportMenuOpen = false;
              render();
              void this.exportBirdseyeToObsidian(canonicalItem, be, { format: "md", hostWin: win }).catch((e) => {
                session.birdseyeError = (e && e.message) || String(e);
                render();
              });
            });
            menu.appendChild(itemMd);

            const itemCfg = createHtmlEl(doc, "button", "ms-be-menu-item");
            itemCfg.type = "button";
            itemCfg.appendChild(createHtmlEl(doc, "span", "", "⚙ 配置 Obsidian 仓库目录…"));
            itemCfg.appendChild(createHtmlEl(doc, "small", "", this.getConfig().obsidianVaultPath || "尚未配置（可选）"));
            itemCfg.addEventListener("click", () => {
              binding.exportMenuOpen = false;
              render();
              this.openPreferences(win);
            });
            menu.appendChild(itemCfg);
            obWrap.appendChild(menu);
          }
          topR.appendChild(obWrap);
        }

        topbar.appendChild(topR);
        root.appendChild(topbar);

        // ---- Interactive Canvas Stage ----
        stageEl = createHtmlEl(doc, "div", "ms-be-stage");
        stageEl.addEventListener("click", () => {
          if (binding.exportMenuOpen || binding.recordsMenuOpen) {
            binding.exportMenuOpen = false;
            binding.recordsMenuOpen = false;
            render();
          }
        });

        if (session.birdseyeStreaming) {
          const card = createHtmlEl(doc, "div", "ms-be-center-card");
          card.appendChild(createMingSeekLogoSvg(doc, 38));
          card.appendChild(createHtmlEl(doc, "h3", "", "正在构建文献鸟瞰知识白板…"));
          const progP = createHtmlEl(doc, "p", "", session.birdseyeProgress || "AI 正在通读全文、拆分主题模块并提取原文定位锚点…");
          progP.dataset.msBeProg = "1";
          card.appendChild(progP);

          if (session.birdseyeReasoning) {
            const isOpen = Boolean(session.birdseyeReasoningOpen);
            const tBox = createHtmlEl(doc, "div", isOpen ? "ms-be-think is-open" : "ms-be-think");
            tBox.dataset.msBeThink = "1";
            const tHead = createHtmlEl(doc, "button", "ms-be-think-head");
            tHead.type = "button";
            const secVal = session.birdseyeReasoningDurationMs > 0 ? (session.birdseyeReasoningDurationMs / 1000).toFixed(1) : "";
            tHead.appendChild(createHtmlEl(doc, "span", "ms-be-think-lbl", secVal ? `深度思考中… ${secVal}s` : "深度思考中…"));
            const tBody = createHtmlEl(doc, "div", "ms-be-think-body", session.birdseyeReasoning);
            bindThinkBodySmartScroll(tBody);
            tHead.addEventListener("click", () => {
              session.birdseyeReasoningOpen = !session.birdseyeReasoningOpen;
              session.birdseyeReasoningUserToggled = true;
              tBox.className = session.birdseyeReasoningOpen ? "ms-be-think is-open" : "ms-be-think";
              syncThinkBodyScroll(tBody, session.birdseyeReasoningOpen);
            });
            tBox.appendChild(tHead);
            tBox.appendChild(tBody);
            card.appendChild(tBox);
            syncThinkBodyScroll(tBody, isOpen);
          }

          const sBtn = createHtmlEl(doc, "button", "ms-be-btn is-danger", "停止生成");
          sBtn.type = "button";
          sBtn.addEventListener("click", () => {
            if (session.birdseyeAbortController) {
              try { session.birdseyeAbortController.abort(); } catch {}
            }
          });
          card.appendChild(sBtn);
          stageEl.appendChild(card);
          root.appendChild(stageEl);
          return;
        }

        if (!hasBe) {
          const card = createHtmlEl(doc, "div", "ms-be-center-card");
          card.appendChild(createMingSeekLogoSvg(doc, 42));
          card.appendChild(createHtmlEl(doc, "h3", "", "明识 AI 文献鸟瞰画布"));
          card.appendChild(createHtmlEl(doc, "p", "", "无需安装 Obsidian，直接在 Zotero 页签内将论文拆解为彩色分组白板与概念连线，每条要点支持一键跳回 PDF 原文定位或追问 AI；也支持可选一键导出到 Obsidian（.canvas / .md）。"));
          if (session.birdseyeError) {
            card.appendChild(createHtmlEl(doc, "div", "ms-be-err", session.birdseyeError));
          }
          const gBtn = createHtmlEl(doc, "button", "ms-be-btn is-primary", "✨ 立即生成文献鸟瞰");
          gBtn.type = "button";
          gBtn.addEventListener("click", () => {
            binding.didAutoFit = false;
            void this.generateBirdseyeCanvasForPaper(canonicalItem, { hostWin: win, reader });
          });
          card.appendChild(gBtn);
          stageEl.appendChild(card);
          root.appendChild(stageEl);
          return;
        }

        if (session.birdseyeError) {
          const errTop = createHtmlEl(doc, "div", "ms-be-err");
          errTop.style.position = "absolute";
          errTop.style.left = "16px";
          errTop.style.top = "12px";
          errTop.style.right = "16px";
          errTop.style.width = "auto";
          errTop.style.zIndex = "30";
          errTop.textContent = session.birdseyeError;
          stageEl.appendChild(errTop);
        }

        // ---- World container (GPU translate3d + collision-aware bottom SVG + hover highlight SVG!) ----
        worldEl = createHtmlEl(doc, "div", "ms-be-world");
        edgeCtrl = this._createBirdseyeEdgeLayer(doc, {
          worldEl,
          liveRectMap,
          getBirdseye: () => session.birdseye,
          markerPrefix: `ms-be-arr-${canonicalKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
          getHoverOnly: () => Boolean(binding.edgesHoverOnly),
        });
        const bindEdgeHover = (el, nodeId) => {
          if (!el || !nodeId) return;
          el.addEventListener("mouseenter", () => { if (edgeCtrl) edgeCtrl.setHoveredNode(nodeId); });
          el.addEventListener("mouseleave", () => { if (edgeCtrl) edgeCtrl.setHoveredNode(""); });
        };

        // 1. Paper Meta Card
        const m = be.meta || {};
        const metaEl = createHtmlEl(doc, "div", "ms-be-meta");
        metaEl.style.left = `${m.x || 0}px`;
        metaEl.style.top = `${m.y || 0}px`;
        metaEl.style.width = `${m.width || 560}px`;
        metaEl.style.minHeight = `${m.height || 130}px`;
        const mHdr = createHtmlEl(doc, "div", "ms-be-card-hdr");
        mHdr.appendChild(this._renderBirdseyeTitle(doc, m.title || rawTitle));
        mHdr.appendChild(createHtmlEl(doc, "span", "ms-be-card-tag", "论文全景"));
        metaEl.appendChild(mHdr);
        bindEdgeHover(metaEl, "meta");
        const mBody = createHtmlEl(doc, "div", "ms-be-card-body");
        const kvParts = [];
        if (m.authors) kvParts.push(`作者：${m.authors}`);
        if (m.affiliation) kvParts.push(`机构：${m.affiliation}`);
        if (m.year || m.venue) kvParts.push(`来源：${[m.year, m.venue].filter(Boolean).join(" · ")}`);
        if (kvParts.length) {
          mBody.appendChild(createHtmlEl(doc, "div", "ms-be-meta-kv", kvParts.join("  |  ")));
        }
        if (m.tldr) {
          const tldrBox = createHtmlEl(doc, "div", "ms-be-meta-tldr");
          renderMarkdownToElement(doc, tldrBox, copilotMod.normalizeBareMathInText(m.tldr), copilotMod, {
            onCiteClick: (pNum) => { void this.navigateToPaperPage(canonicalItem, pNum, win); },
          });
          mBody.appendChild(tldrBox);
        }
        metaEl.appendChild(mBody);
        const mFoot = createHtmlEl(doc, "div", "ms-be-card-foot");
        const openPdfBtn = createHtmlEl(doc, "button", "ms-be-chip-btn", "↗ 打开 PDF 原文");
        openPdfBtn.type = "button";
        openPdfBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          void this.navigateToPaperPage(canonicalItem, 1, win, { attachmentID: be.attachmentID || null });
        });
        mFoot.appendChild(openPdfBtn);
        mFoot.appendChild(createHtmlEl(doc, "span", "", "拖动画布平移 · 滚轮缩放 · 拖动标题调整位置"));
        mFoot.lastChild.style.fontSize = "10.5px";
        mFoot.lastChild.style.color = "#64748b";
        metaEl.appendChild(mFoot);
        bindGpuNodeDrag(mHdr, [{ id: "meta", model: m, el: metaEl }]);
        worldEl.appendChild(metaEl);

        // 2. Colored Groups + Cards
        (be.groups || []).forEach((g, gIdx) => {
          const pal = copilotMod.getBirdseyePaletteByCode(g.color, gIdx);
          const gEl = createHtmlEl(doc, "div", "ms-be-group");
          gEl.style.left = `${g.x}px`;
          gEl.style.top = `${g.y}px`;
          gEl.style.width = `${g.width}px`;
          gEl.style.height = `${g.height}px`;
          gEl.style.borderColor = pal.border;
          gEl.style.background = pal.bg;
          const gHdr = createHtmlEl(doc, "div", "ms-be-group-hdr", g.title);
          gHdr.style.background = pal.accent;
          gHdr.style.color = pal.badgeText;
          gHdr.title = "拖动可整体移动该分组及内部卡片";
          gEl.appendChild(gHdr);
          worldEl.appendChild(gEl);

          const groupDragTargets = [{ id: g.id, model: g, el: gEl }];
          for (const c of g.cards || []) {
            const cEl = createHtmlEl(doc, "div", "ms-be-card");
            cEl.style.left = `${c.x}px`;
            cEl.style.top = `${c.y}px`;
            cEl.style.width = `${c.width}px`;
            cEl.style.height = `${c.height}px`;
            const cHdr = createHtmlEl(doc, "div", "ms-be-card-hdr");
            cHdr.appendChild(this._renderBirdseyeTitle(doc, c.title));
            cEl.appendChild(cHdr);
            bindEdgeHover(cEl, c.id);

            const cBody = createHtmlEl(doc, "div", "ms-be-card-body");
            renderMarkdownToElement(doc, cBody, copilotMod.normalizeBareMathInText(c.body || ""), copilotMod, {
              onCiteClick: (pNum) => { void this.navigateToPaperPage(canonicalItem, pNum, win); },
            });
            cEl.appendChild(cBody);

            const cFoot = createHtmlEl(doc, "div", "ms-be-card-foot");
            const jBtn = createHtmlEl(doc, "button", "ms-be-chip-btn", `↗ P${c.page || 1}`);
            jBtn.type = "button";
            jBtn.title = c.quote ? `点击跳到第 ${c.page || 1} 页并高亮定位：「${c.quote}」` : `点击跳到第 ${c.page || 1} 页`;
            jBtn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              void this._jumpToBirdseyeCardSource(canonicalItem, c, win);
            });
            cFoot.appendChild(jBtn);

            const askBtn = createHtmlEl(doc, "button", "ms-be-chip-btn is-ask", "💬 追问 AI");
            askBtn.type = "button";
            askBtn.title = "带本卡片要点在明识 AI 工作台深入追问";
            askBtn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              void this._askAiAboutBirdseyeCard(canonicalItem, c, g.title, win);
            });
            cFoot.appendChild(askBtn);
            cEl.appendChild(cFoot);

            bindGpuNodeDrag(cHdr, [{ id: c.id, model: c, el: cEl }]);
            groupDragTargets.push({ id: c.id, model: c, el: cEl });
            worldEl.appendChild(cEl);
          }

          bindGpuNodeDrag(gHdr, groupDragTargets);
        });

        // 3. Side Concept / Term Cards
        for (const k of be.concepts || []) {
          const kEl = createHtmlEl(doc, "div", "ms-be-concept");
          kEl.style.left = `${k.x}px`;
          kEl.style.top = `${k.y}px`;
          kEl.style.width = `${k.width}px`;
          kEl.style.height = `${k.height}px`;
          const kHdr = createHtmlEl(doc, "div", "ms-be-card-hdr");
          kHdr.appendChild(this._renderBirdseyeTitle(doc, k.title));
          kHdr.appendChild(createHtmlEl(doc, "span", "ms-be-card-tag", "关键术语"));
          kEl.appendChild(kHdr);
          bindEdgeHover(kEl, k.id);

          const kBody = createHtmlEl(doc, "div", "ms-be-card-body");
          renderMarkdownToElement(doc, kBody, copilotMod.normalizeBareMathInText(k.body || ""), copilotMod, {
            onCiteClick: (pNum) => { void this.navigateToPaperPage(canonicalItem, pNum, win); },
          });
          kEl.appendChild(kBody);

          const kFoot = createHtmlEl(doc, "div", "ms-be-card-foot");
          const kjBtn = createHtmlEl(doc, "button", "ms-be-chip-btn", `↗ P${k.page || 1}`);
          kjBtn.type = "button";
          kjBtn.title = k.quote ? `点击跳到第 ${k.page || 1} 页：「${k.quote}」` : `点击跳到第 ${k.page || 1} 页`;
          kjBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            void this._jumpToBirdseyeCardSource(canonicalItem, k, win);
          });
          kFoot.appendChild(kjBtn);

          const kaBtn = createHtmlEl(doc, "button", "ms-be-chip-btn is-ask", "💬 追问");
          kaBtn.type = "button";
          kaBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            void this._askAiAboutBirdseyeCard(canonicalItem, k, "关键术语", win);
          });
          kFoot.appendChild(kaBtn);
          kEl.appendChild(kFoot);

          bindGpuNodeDrag(kHdr, [{ id: k.id, model: k, el: kEl }]);
          worldEl.appendChild(kEl);
        }

        stageEl.appendChild(worldEl);

        // ---- 60fps rAF Pan & Normalized Wheel Zoom on Stage ----
        stageEl.addEventListener("mousedown", (ev) => {
          if (ev.button !== 0 && ev.button !== 1) return;
          if (ev.button === 0 && ev.target && typeof ev.target.closest === "function" && ev.target.closest(".ms-be-meta, .ms-be-card, .ms-be-concept, .ms-be-group-hdr, .ms-be-zoombar")) {
            return;
          }
          ev.preventDefault();
          stageEl.classList.add("is-panning");
          let lastX = ev.clientX;
          let lastY = ev.clientY;
          const onMove = (mv) => {
            binding.panX += mv.clientX - lastX;
            binding.panY += mv.clientY - lastY;
            lastX = mv.clientX;
            lastY = mv.clientY;
            scheduleTransform();
          };
          const onUp = () => {
            stageEl.classList.remove("is-panning");
            win.removeEventListener("mousemove", onMove, true);
            win.removeEventListener("mouseup", onUp, true);
          };
          win.addEventListener("mousemove", onMove, true);
          win.addEventListener("mouseup", onUp, true);
        });

        stageEl.addEventListener("wheel", (ev) => {
          const inBody = ev.target && typeof ev.target.closest === "function" ? ev.target.closest(".ms-be-card-body") : null;
          if (inBody && !ev.ctrlKey && !ev.metaKey && inBody.scrollHeight > inBody.clientHeight + 2) {
            return;
          }
          ev.preventDefault();
          const rect = stageEl.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          const oldZoom = binding.zoom;
          // Normalize line-based vs pixel-based wheel deltas for smooth trackpad & mouse zooming
          let dy = Number(ev.deltaY) || 0;
          if (ev.deltaMode === 1) dy *= 28;
          else if (ev.deltaMode === 2) dy *= 240;
          const clamped = Math.max(-160, Math.min(160, dy));
          const factor = Math.exp(-clamped * 0.0014);
          const nextZoom = Math.max(0.25, Math.min(2.0, oldZoom * factor));
          binding.panX = mx - ((mx - binding.panX) / oldZoom) * nextZoom;
          binding.panY = my - ((my - binding.panY) / oldZoom) * nextZoom;
          binding.zoom = nextZoom;
          scheduleTransform();
        }, { passive: false });

        // ---- Floating Zoom Controls ----
        const zbar = createHtmlEl(doc, "div", "ms-be-zoombar");
        const zOut = createHtmlEl(doc, "button", "ms-be-zbtn", "−");
        zOut.type = "button";
        zOut.title = "缩小";
        zOut.addEventListener("click", (ev) => {
          ev.stopPropagation();
          binding.zoom = Math.max(0.25, binding.zoom * 0.88);
          scheduleTransform();
        });
        zoomValEl = createHtmlEl(doc, "span", "ms-be-zval", `${Math.round(binding.zoom * 100)}%`);
        const zIn = createHtmlEl(doc, "button", "ms-be-zbtn", "+");
        zIn.type = "button";
        zIn.title = "放大";
        zIn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          binding.zoom = Math.min(2.0, binding.zoom * 1.14);
          scheduleTransform();
        });
        const zFit = createHtmlEl(doc, "button", "ms-be-zbtn", "适应");
        zFit.type = "button";
        zFit.title = "自动缩放居中整张画布";
        zFit.addEventListener("click", (ev) => { ev.stopPropagation(); fitToView(); });
        const zReset = createHtmlEl(doc, "button", "ms-be-zbtn", "重排");
        zReset.type = "button";
        zReset.title = "恢复默认整齐排布";
        zReset.addEventListener("click", (ev) => {
          ev.stopPropagation();
          session.birdseye = copilotMod.computeBirdseyeCanvasLayout(session.birdseye, { preserveCustomCoords: false });
          this._persistPaperHistory(canonicalKey, session);
          if (this.getConfig().birdseyeAttachCanvas) {
            void this._saveOrUpdateBirdseyeAttachment(canonicalItem, session.birdseye).catch(() => {});
          }
          binding.didAutoFit = false;
          render();
        });
        const zEdge = createHtmlEl(doc, "button", binding.edgesHoverOnly ? "ms-be-zbtn" : "ms-be-zbtn is-active", binding.edgesHoverOnly ? "连线:悬停" : "连线:常显");
        zEdge.type = "button";
        zEdge.title = "切换连线显示：常显（避障走底层）或仅悬停卡片时显示";
        zEdge.addEventListener("click", (ev) => {
          ev.stopPropagation();
          binding.edgesHoverOnly = !binding.edgesHoverOnly;
          zEdge.textContent = binding.edgesHoverOnly ? "连线:悬停" : "连线:常显";
          zEdge.className = binding.edgesHoverOnly ? "ms-be-zbtn" : "ms-be-zbtn is-active";
          if (edgeCtrl) edgeCtrl.syncVisibility();
        });
        zbar.appendChild(zOut);
        zbar.appendChild(zoomValEl);
        zbar.appendChild(zIn);
        zbar.appendChild(zFit);
        zbar.appendChild(zReset);
        zbar.appendChild(zEdge);
        stageEl.appendChild(zbar);

        root.appendChild(stageEl);
        initEdges();

        if (!binding.didAutoFit) {
          binding.didAutoFit = true;
          const setTo = getWinGlobal("setTimeout", win);
          if (setTo) (win ? setTo.bind(win) : setTo)(() => fitToView(), 30);
          else fitToView();
        } else {
          applyTransformNow();
        }
      };

      binding.render = render;
      render();

      if (autoGenerate && !session.birdseye && !session.birdseyeStreaming) {
        void this.generateBirdseyeCanvasForPaper(canonicalItem, { hostWin: win, reader });
      }
      return true;
    }

    async runBirdseyeForSelectedItems(win = null) {
      const hostWin = getHostWindow(win);
      const targets = this._collectSelectedRegularItems(hostWin);
      if (!targets.length) {
        const toast = createProgressToast("明识 AI 文献鸟瞰", this.iconUrl);
        toast.addDescription("请先在文献列表中选中至少一篇含 PDF 的论文。");
        toast.startCloseTimer(3500);
        return;
      }
      if (targets.length === 1) {
        await this.openBirdseyeCanvasForItem(targets[0].canonicalItem, {
          hostWin,
          autoGenerate: true,
        });
        return;
      }
      await this.openBatchTaskPanelForItems(targets.map((t) => t.canonicalItem), hostWin, {
        defaultTaskTypes: ["birdseye"],
      });
    }

    _getMultiBirdseyeSession(multiKey) {
      if (!this._multiBirdseyeSessions) this._multiBirdseyeSessions = new Map();
      if (!this._multiBirdseyeSessions.has(multiKey)) {
        const persisted = this._historyStore && this._historyStore.multiBirdseyes
          ? this._historyStore.multiBirdseyes[multiKey] || null
          : null;
        this._multiBirdseyeSessions.set(multiKey, {
          multiKey,
          birdseye: persisted,
          streaming: false,
          abortController: null,
          reasoning: "",
          reasoningStartedAt: 0,
          reasoningDurationMs: 0,
          reasoningOpen: true,
          reasoningUserToggled: false,
          error: "",
          progress: "",
          items: [],
        });
      }
      return this._multiBirdseyeSessions.get(multiKey);
    }

    _persistMultiBirdseye(multiKey, birdseye) {
      const copilotMod = this._copilotModule;
      if (!multiKey || !copilotMod || typeof copilotMod.upsertPersistedMultiBirdseye !== "function") return;
      this._historyStore = copilotMod.upsertPersistedMultiBirdseye(this._historyStore, multiKey, birdseye);
      void this._schedulePersistHistoryWrite();
    }

    async deleteMultiBirdseyeRecord(multiKey) {
      if (!multiKey) return;
      const msess = this._multiBirdseyeSessions && this._multiBirdseyeSessions.get(multiKey);
      if (msess) {
        msess.birdseye = null;
        msess.error = "";
      }
      if (this._copilotModule && typeof this._copilotModule.deletePersistedMultiBirdseye === "function") {
        this._historyStore = this._copilotModule.deletePersistedMultiBirdseye(this._historyStore, multiKey);
        await this._schedulePersistHistoryWrite();
      }
      this._notifyPanesForCanonicalKey(multiKey);
    }

    async _openMultiBirdseyeByKey(multiKey, hostWin = null) {
      await this._ensurePersistedHistoryLoaded();
      const msess = this._getMultiBirdseyeSession(multiKey);
      if (!msess || !msess.birdseye) {
        const toast = createProgressToast("明识 AI：找不到该多篇对比鸟瞰记录", this.iconUrl);
        toast.startCloseTimer(2800);
        return false;
      }
      const resolvedItems = [];
      for (const src of msess.birdseye.sources || []) {
        if (src && src.canonicalKey) {
          const it = await this._resolveItemByCanonicalKey(src.canonicalKey);
          if (it) resolvedItems.push(it);
        }
      }
      return this.openMultiBirdseyeCanvasForItems(resolvedItems, {
        hostWin,
        autoGenerate: false,
        multiKey,
      });
    }

    async saveMultiBirdseyeAsZoteroNote(birdseye, hostWin = null) {
      if (!birdseye || !this._copilotModule) throw new Error("暂无可保存的多篇对比鸟瞰数据");
      const html = this._copilotModule.buildBirdseyeNoteHtml(birdseye);
      const win = hostWin || getHostWindow();
      const zp = (win && win.ZoteroPane) || (Zotero && typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null);
      const col = zp && typeof zp.getSelectedCollection === "function" ? zp.getSelectedCollection() : null;
      const libID = (col && col.libraryID)
        || (birdseye.sources && birdseye.sources[0] && birdseye.sources[0].libraryID)
        || (Zotero.Libraries && Zotero.Libraries.userLibraryID)
        || 1;
      const note = new Zotero.Item("note");
      note.libraryID = libID;
      note.setNote(html);
      if (col && col.libraryID === libID && typeof note.addToCollection === "function") {
        try { note.addToCollection(col.id); } catch {}
      }
      await note.saveTx();
      return note;
    }

    async _jumpToMultiBirdseyeCardSource(birdseye, card, hostWin = null, explicitPaperIndex = 0) {
      if (!birdseye || !Array.isArray(birdseye.sources)) return false;
      const pIdx = Math.floor(Number(explicitPaperIndex || (card && card.paperIndex) || 0));
      const fallbackIdx = pIdx > 0 ? pIdx : (Array.isArray(card && card.paperIndices) && card.paperIndices.length ? card.paperIndices[0] : 0);
      const src = fallbackIdx >= 1 ? birdseye.sources[fallbackIdx - 1] : null;
      if (!src) return false;
      let itemObj = (src.itemID && Zotero.Items && Zotero.Items.get(src.itemID)) || null;
      if (!itemObj && src.canonicalKey) {
        itemObj = await this._resolveItemByCanonicalKey(src.canonicalKey);
      }
      if (!itemObj) {
        const toast = createProgressToast("明识 AI：找不到原文献条目", this.iconUrl);
        toast.addDescription(src.title || "该论文可能已被移除。");
        toast.startCloseTimer(3000);
        return false;
      }
      if (card && card.page) {
        return this._jumpToBirdseyeCardSource(itemObj, card, hostWin);
      }
      return this.navigateToPaperPage(itemObj, 1, hostWin, { attachmentID: src.attachmentID || null });
    }

    async _askAiAboutMultiBirdseyeCard(birdseye, card, groupTitle = "", hostWin = null) {
      if (!birdseye || !card || !this._copilotModule) return;
      const win = hostWin || getHostWindow();
      const sourceItems = [];
      for (const src of birdseye.sources || []) {
        let it = (src.itemID && Zotero.Items && Zotero.Items.get(src.itemID)) || null;
        if (!it && src.canonicalKey) it = await this._resolveItemByCanonicalKey(src.canonicalKey);
        if (it) sourceItems.push(it);
      }
      if (!sourceItems.length) return;
      const q = this._copilotModule.buildBirdseyeCardAskPrompt(card, groupTitle, { sources: birdseye.sources });
      const displayQuestion = `【追问对比要点】${card.title || "该对比卡片"}`;
      await this.openMultiPaperStudioForItems(sourceItems, win, {
        contextMode: "multi",
        preferViewMode: "float",
        preferContextPane: false,
      });
      const st = this._multiPaperState;
      if (st && typeof st.askMultiQuestion === "function") {
        void Promise.resolve(st.askMultiQuestion(q, { displayQuestion })).catch((err) => {
          log(`_askAiAboutMultiBirdseyeCard failed: ${err}`);
        });
      }
    }

    async generateMultiBirdseyeCanvas(multiKey, items, { hostWin = null, signal = null } = {}) {
      const copilotMod = this._copilotModule;
      const win = hostWin || getHostWindow();
      const cfg = this.getConfig();
      if (!cfg.apiToken) {
        this.openPreferences(win);
        return null;
      }
      const msess = this._getMultiBirdseyeSession(multiKey);
      if (msess.streaming) return msess.birdseye || null;

      let effectiveItems = Array.isArray(items) && items.length ? items : (Array.isArray(msess.items) ? msess.items : []);
      if (effectiveItems.length < 2 && msess.birdseye && Array.isArray(msess.birdseye.sources)) {
        const resolved = [];
        for (const src of msess.birdseye.sources) {
          if (src && src.canonicalKey) {
            const it = await this._resolveItemByCanonicalKey(src.canonicalKey);
            if (it) resolved.push(it);
          }
        }
        effectiveItems = resolved;
      }
      if (effectiveItems.length < 2) {
        msess.error = "至少需要 2 篇有效论文才能生成多篇联合对比鸟瞰画布。";
        this._notifyPanesForCanonicalKey(multiKey);
        return null;
      }
      const maxItems = (copilotMod && copilotMod.MULTI_BIRDSEYE_MAX_ITEMS) || 8;
      effectiveItems = effectiveItems.slice(0, maxItems);
      msess.items = effectiveItems;

      msess.streaming = true;
      msess.error = "";
      msess.reasoning = "";
      msess.reasoningStartedAt = 0;
      msess.reasoningDurationMs = 0;
      msess.reasoningOpen = true;
      msess.reasoningUserToggled = false;
      msess.progress = `正在提取 ${effectiveItems.length} 篇论文全文与大纲并构建横向对比结构…`;

      const AbortCtor = getWinGlobal("AbortController", win) || (typeof AbortController !== "undefined" ? AbortController : null);
      const abortController = AbortCtor ? new AbortCtor() : null;
      const onExtAbort = () => {
        if (abortController) {
          try { abortController.abort(); } catch {}
        }
      };
      if (signal && typeof signal.addEventListener === "function") {
        if (signal.aborted) onExtAbort();
        else signal.addEventListener("abort", onExtAbort, { once: true });
      }
      msess.abortController = abortController;

      try {
        try { this._notifyPanesForCanonicalKey(multiKey); } catch {}
        const entries = [];
        const sources = [];
        for (let i = 0; i < effectiveItems.length; i += 1) {
          if (abortController && abortController.signal && abortController.signal.aborted) {
            const ae = new Error("已停止生成");
            ae.name = "AbortError";
            throw ae;
          }
          msess.progress = `正在提取第 ${i + 1}/${effectiveItems.length} 篇论文上下文…`;
          this._notifyPanesForCanonicalKey(multiKey, { birdseyeReasoningOnly: true });
          const entry = await this._resolveMultiPaperEntry(effectiveItems[i]);
          if (!entry) continue;
          const pdfRef = await this._resolvePdfAttachmentKeyAndLib(entry.canonicalItem, null);
          const resolvedPdf = await resolveSourcePdfForItem(entry.canonicalItem).catch(() => null);
          entries.push(entry);
          sources.push({
            index: entries.length,
            canonicalKey: entry.canonicalKey,
            itemKey: entry.itemKey,
            libraryID: entry.libraryID,
            itemID: entry.itemID,
            attachmentID: (resolvedPdf && resolvedPdf.attachment && resolvedPdf.attachment.id) || null,
            attachmentKey: pdfRef.attachmentKey || "",
            librarySegment: pdfRef.librarySegment || "library",
            title: entry.title,
            shortLabel: entry.shortLabel,
            authors: entry.authors,
            year: entry.year,
            venue: entry.venue,
          });
        }
        if (entries.length < 2) {
          throw new Error("有效论文不足 2 篇，无法生成多篇对比鸟瞰。");
        }

        const packed = copilotMod.buildMultiPaperContext(entries);
        const prompt = copilotMod.buildMultiBirdseyeCanvasPrompt({ papers: sources, maxGroups: 6 });

        let lastRenderAt = 0;
        const client = this.createClient(cfg, win);
        const result = await client.streamTextCopilotChat({
          question: prompt,
          title: packed.title || `多篇联合鸟瞰对比（${entries.length} 篇）`,
          metadata: packed.metadata || "",
          contextText: packed.contextText || "",
          history: [],
          signal: abortController ? abortController.signal : undefined,
          onReasoning: (_piece, fullReasoning) => {
            const now = Date.now();
            if (!msess.reasoningStartedAt) msess.reasoningStartedAt = now;
            msess.reasoning = fullReasoning;
            msess.reasoningDurationMs = Math.max(100, now - msess.reasoningStartedAt);
            msess.progress = `深度对比与结构提炼中… ${(msess.reasoningDurationMs / 1000).toFixed(1)}s`;
            if (now - lastRenderAt >= 90) {
              lastRenderAt = now;
              this._notifyPanesForCanonicalKey(multiKey, { birdseyeReasoningOnly: true });
            }
          },
          onDelta: (_piece, fullText) => {
            const now = Date.now();
            if (msess.reasoningStartedAt && !msess.reasoningUserToggled && msess.reasoningOpen) {
              msess.reasoningDurationMs = Math.max(100, now - msess.reasoningStartedAt);
              msess.reasoningOpen = false;
            }
            msess.progress = `正在绘制 ${entries.length} 篇对比鸟瞰卡片…（已生成 ${String(fullText || "").length} 字）`;
            if (now - lastRenderAt >= 180) {
              lastRenderAt = now;
              this._notifyPanesForCanonicalKey(multiKey, { birdseyeReasoningOnly: true });
            }
          },
        });

        const parsed = copilotMod.parseMultiBirdseyeCanvasResponse(result.text || "", { papers: sources });
        if (!parsed || !parsed.groups || !parsed.groups.length) {
          throw new Error("未能从模型输出中解析出有效的多篇对比卡片，请点「重新生成」重试。");
        }
        parsed.multiKey = multiKey;
        parsed.model = (result.doneEvent && result.doneEvent.model) || "deepseek-flash";
        parsed.modeLabel = `${entries.length} 篇横向对比`;
        parsed.generatedAt = Date.now();

        msess.birdseye = parsed;
        msess.progress = "";
        this._persistMultiBirdseye(multiKey, parsed);
        return parsed;
      } catch (err) {
        const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (abortController && abortController.signal.aborted)));
        if (!aborted) {
          msess.error = (err && err.message) || String(err);
        }
        return null;
      } finally {
        if (onExtAbort && signal && typeof signal.removeEventListener === "function") {
          try { signal.removeEventListener("abort", onExtAbort); } catch {}
        }
        msess.streaming = false;
        msess.progress = "";
        if (msess.abortController === abortController) msess.abortController = null;
        try { this._notifyPanesForCanonicalKey(multiKey); } catch {}
      }
    }

    async openMultiBirdseyeCanvasForItems(items, { hostWin = null, autoGenerate = true, multiKey = "" } = {}) {
      const win = hostWin || getHostWindow();
      const doc = win && win.document;
      if (!doc) return false;
      const ZTabs = win && win.Zotero_Tabs;
      if (!ZTabs || typeof ZTabs.add !== "function") {
        const toast = createProgressToast("明识 AI：无法打开对比鸟瞰页签", this.iconUrl);
        toast.addDescription("当前窗口不支持 Zotero 页签接口。");
        toast.startCloseTimer(3200);
        return false;
      }

      await this._ensurePersistedHistoryLoaded();
      ensureBirdseyeCanvasStyles(doc);
      const copilotMod = this._copilotModule;
      const maxItems = (copilotMod && copilotMod.MULTI_BIRDSEYE_MAX_ITEMS) || 8;

      const dedup = [];
      const seenKeys = new Set();
      for (const rawItem of (Array.isArray(items) ? items : [])) {
        const t = this._resolveCanonicalTarget(rawItem);
        if (!t || seenKeys.has(t.canonicalKey)) continue;
        seenKeys.add(t.canonicalKey);
        dedup.push(t);
        if (dedup.length >= maxItems) break;
      }

      const resolvedKey = multiKey || (copilotMod && typeof copilotMod.buildMultiBirdseyeKey === "function"
        ? copilotMod.buildMultiBirdseyeKey(dedup.map((d) => d.canonicalKey))
        : `multi:${dedup.map((d) => d.canonicalKey).sort().join("|")}`);
      if (!resolvedKey || resolvedKey === "multi:") return false;

      const msess = this._getMultiBirdseyeSession(resolvedKey);
      if (dedup.length >= 2) {
        msess.items = dedup.map((d) => d.canonicalItem);
      }

      // Reuse already-open Multi-Bird's-Eye tab for this exact paper set
      const existing = this._birdseyeTabs.get(resolvedKey);
      if (existing && existing.tabID && existing.root && existing.root.isConnected) {
        try {
          if (existing.win && existing.win.Zotero_Tabs && typeof existing.win.Zotero_Tabs.select === "function") {
            existing.win.Zotero_Tabs.select(existing.tabID);
          }
        } catch {}
        if (autoGenerate && !msess.birdseye && !msess.streaming && msess.items.length >= 2) {
          void this.generateMultiBirdseyeCanvas(resolvedKey, msess.items, { hostWin: existing.win || win });
        }
        return true;
      }

      const paperCnt = (msess.birdseye && Array.isArray(msess.birdseye.sources) && msess.birdseye.sources.length)
        || msess.items.length
        || 2;
      const shortTabTitle = `对比鸟瞰 · ${paperCnt}篇`;
      const tabId = `mingseek-mbirdseye-${resolvedKey.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64)}`;

      const root = createHtmlEl(doc, "div", "ms-be-root");
      const binding = {
        canonicalKey: resolvedKey,
        tabID: tabId,
        win,
        root,
        panX: 40,
        panY: 30,
        zoom: 0.82,
        didAutoFit: false,
        exportMenuOpen: false,
        recordsMenuOpen: false,
        recordsQuery: "",
        saveFlash: "",
        copyFlash: "",
        render: null,
        patchLiveReasoning: null,
      };

      const added = ZTabs.add({
        id: tabId,
        type: "mingseek",
        title: shortTabTitle,
        data: { icon: "mingseek" },
        select: true,
        onClose: () => {
          this._birdseyeTabs.delete(resolvedKey);
          this._birdseyeBindings.delete(binding);
        },
      });
      if (!added || !added.container) return false;
      binding.tabID = added.id || tabId;
      added.container.classList.add("ms-zotero-tab-host");
      added.container.style.display = "flex";
      added.container.style.flexDirection = "column";
      added.container.style.flex = "1 1 0";
      added.container.style.width = "100%";
      added.container.style.height = "100%";
      added.container.style.minHeight = "0";
      added.container.style.overflow = "hidden";
      added.container.appendChild(root);

      this._birdseyeTabs.set(resolvedKey, binding);
      this._birdseyeBindings.add(binding);

      let worldEl = null;
      let stageEl = null;
      let edgeCtrl = null;
      let zoomValEl = null;
      let transformRafId = 0;
      const liveRectMap = new Map();
      const arrowMarkerId = `ms-mbe-arr-${tabId}`;

      const rAF = getWinGlobal("requestAnimationFrame", win)
        ? (cb) => getWinGlobal("requestAnimationFrame", win).call(win, cb)
        : (cb) => {
            const setTo = getWinGlobal("setTimeout", win);
            return setTo ? (win ? setTo.bind(win) : setTo)(cb, 16) : (cb(), 0);
          };

      const applyTransformNow = () => {
        transformRafId = 0;
        if (worldEl) {
          worldEl.style.transform = `translate3d(${binding.panX.toFixed(1)}px, ${binding.panY.toFixed(1)}px, 0) scale(${binding.zoom.toFixed(4)})`;
        }
        if (zoomValEl) zoomValEl.textContent = `${Math.round(binding.zoom * 100)}%`;
      };

      const scheduleTransform = () => {
        if (transformRafId) return;
        transformRafId = rAF(applyTransformNow);
      };

      const fitToView = () => {
        const be = msess.birdseye;
        if (!be || !stageEl) return;
        const rect = stageEl.getBoundingClientRect();
        const sw = rect && rect.width > 80 ? rect.width : 1100;
        const sh = rect && rect.height > 80 ? rect.height : 680;
        const b = be.bounds || { minX: 0, minY: 0, width: 1200, height: 800 };
        const pad = 44;
        const scaleX = (sw - pad * 2) / Math.max(300, b.width);
        const scaleY = (sh - pad * 2) / Math.max(240, b.height);
        const nextZoom = Math.max(0.32, Math.min(1.05, Math.min(scaleX, scaleY)));
        binding.zoom = nextZoom;
        binding.panX = Math.round((sw - b.width * nextZoom) / 2 - b.minX * nextZoom);
        binding.panY = Math.round(Math.max(24, (sh - b.height * nextZoom) / 2) - b.minY * nextZoom);
        applyTransformNow();
      };

      const rebuildLiveRectMap = () => {
        liveRectMap.clear();
        const be = msess.birdseye;
        if (!be) return;
        if (be.meta) liveRectMap.set("meta", { x: be.meta.x, y: be.meta.y, width: be.meta.width, height: be.meta.height });
        for (const g of be.groups || []) {
          liveRectMap.set(g.id, { x: g.x, y: g.y, width: g.width, height: g.height });
          for (const c of g.cards || []) {
            liveRectMap.set(c.id, { x: c.x, y: c.y, width: c.width, height: c.height });
          }
        }
        for (const k of be.concepts || []) {
          liveRectMap.set(k.id, { x: k.x, y: k.y, width: k.width, height: k.height });
        }
      };

      const updateEdgesInPlace = () => {
        if (edgeCtrl) edgeCtrl.updateEdgesInPlace();
      };

      const initEdges = () => {
        rebuildLiveRectMap();
        if (edgeCtrl) edgeCtrl.initEdges();
      };

      const bindGpuNodeDrag = (handleEl, targets) => {
        if (!handleEl || !Array.isArray(targets) || !targets.length) return;
        handleEl.addEventListener("mousedown", (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          const startClientX = ev.clientX;
          const startClientY = ev.clientY;
          const startCoords = targets.map((t) => ({
            id: t.id,
            model: t.model,
            el: t.el,
            x0: Number(t.model.x) || 0,
            y0: Number(t.model.y) || 0,
          }));
          let totalDx = 0;
          let totalDy = 0;
          let moved = false;
          let dragRaf = 0;

          if (stageEl) stageEl.classList.add("is-dragging");

          const paintDragFrame = () => {
            dragRaf = 0;
            const tx = `translate3d(${totalDx.toFixed(1)}px, ${totalDy.toFixed(1)}px, 0)`;
            for (const sc of startCoords) {
              sc.el.style.transform = tx;
              const lr = liveRectMap.get(sc.id);
              if (lr) {
                lr.x = sc.x0 + totalDx;
                lr.y = sc.y0 + totalDy;
              }
            }
            updateEdgesInPlace();
          };

          const onMove = (mv) => {
            const z = Math.max(0.2, binding.zoom);
            totalDx = (mv.clientX - startClientX) / z;
            totalDy = (mv.clientY - startClientY) / z;
            if (Math.abs(totalDx) < 0.5 && Math.abs(totalDy) < 0.5) return;
            moved = true;
            if (!dragRaf) dragRaf = rAF(paintDragFrame);
          };

          const onUp = () => {
            win.removeEventListener("mousemove", onMove, true);
            win.removeEventListener("mouseup", onUp, true);
            if (stageEl) stageEl.classList.remove("is-dragging");
            if (!moved) return;
            const rDx = Math.round(totalDx);
            const rDy = Math.round(totalDy);
            for (const sc of startCoords) {
              sc.model.x = sc.x0 + rDx;
              sc.model.y = sc.y0 + rDy;
              sc.el.style.transform = "";
              sc.el.style.left = `${sc.model.x}px`;
              sc.el.style.top = `${sc.model.y}px`;
              const lr = liveRectMap.get(sc.id);
              if (lr) {
                lr.x = sc.model.x;
                lr.y = sc.model.y;
              }
            }
            updateEdgesInPlace();
            if (msess.birdseye) {
              msess.birdseye = copilotMod.computeBirdseyeCanvasLayout(msess.birdseye, { preserveCustomCoords: true });
              this._persistMultiBirdseye(resolvedKey, msess.birdseye);
            }
          };

          win.addEventListener("mousemove", onMove, true);
          win.addEventListener("mouseup", onUp, true);
        });
      };

      const renderCardJumpChip = (be, card, footEl) => {
        const pIdx = Math.floor(Number(card && card.paperIndex) || 0);
        const sources = Array.isArray(be && be.sources) ? be.sources : [];
        if (pIdx >= 1 && sources[pIdx - 1]) {
          const src = sources[pIdx - 1];
          const badgeStyle = copilotMod.getBirdseyePaperBadgeStyle(pIdx);
          const circle = copilotMod.formatBirdseyePaperCircle(pIdx);
          const shortLbl = src.shortLabel && src.shortLabel.length > 14 ? `${src.shortLabel.slice(0, 14)}…` : (src.shortLabel || `文献${pIdx}`);
          const jBtn = createHtmlEl(doc, "button", "ms-be-chip-btn", `${circle} ${shortLbl} · P${card.page || 1}`);
          jBtn.type = "button";
          jBtn.style.background = badgeStyle.bg;
          jBtn.style.borderColor = badgeStyle.border;
          jBtn.style.color = badgeStyle.text;
          jBtn.title = `跳到 [文献${pIdx}]《${src.title}》第 ${card.page || 1} 页${card.quote ? `：「${card.quote}」` : ""}`;
          jBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            void this._jumpToMultiBirdseyeCardSource(be, card, win, pIdx);
          });
          footEl.appendChild(jBtn);
          return;
        }
        const indices = Array.isArray(card && card.paperIndices) && card.paperIndices.length ? card.paperIndices : [];
        const label = indices.length
          ? `跨篇 ${indices.map((i) => copilotMod.formatBirdseyePaperCircle(i)).join("")}`
          : "跨篇综合";
        const badgeStyle = copilotMod.getBirdseyePaperBadgeStyle(0);
        const synBtn = createHtmlEl(doc, "button", "ms-be-chip-btn", label);
        synBtn.type = "button";
        synBtn.style.background = badgeStyle.bg;
        synBtn.style.borderColor = badgeStyle.border;
        synBtn.style.color = badgeStyle.text;
        synBtn.title = indices.length ? `点击跳转到涉及的第 1 篇原文 [文献${indices[0]}]` : "跨篇综合要点";
        synBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (indices.length) void this._jumpToMultiBirdseyeCardSource(be, card, win, indices[0]);
        });
        footEl.appendChild(synBtn);
      };

      binding.patchLiveReasoning = () => {
        if (!msess.streaming) return false;
        const progEl = root.querySelector("[data-ms-be-prog]");
        if (progEl) progEl.textContent = msess.progress || "正在生成多篇对比鸟瞰画布…";
        const tBox = root.querySelector("[data-ms-be-think]");
        if (!tBox) return !msess.reasoning;
        const lbl = tBox.querySelector(".ms-be-think-lbl");
        const body = tBox.querySelector(".ms-be-think-body");
        if (lbl) {
          const secVal = msess.reasoningDurationMs > 0 ? (msess.reasoningDurationMs / 1000).toFixed(1) : "";
          lbl.textContent = secVal ? `深度思考中… ${secVal}s` : "深度思考中…";
        }
        if (body) {
          body.textContent = msess.reasoning || "";
          syncThinkBodyScroll(body, Boolean(msess.reasoningOpen));
        }
        tBox.className = msess.reasoningOpen ? "ms-be-think is-open" : "ms-be-think";
        return true;
      };

      const render = () => {
        if (!root || !root.isConnected) return;
        while (root.firstChild) root.removeChild(root.firstChild);

        const be = msess.birdseye;
        const hasBe = Boolean(be && Array.isArray(be.groups) && be.groups.length);
        const totalCards = hasBe
          ? be.groups.reduce((acc, g) => acc + (Array.isArray(g.cards) ? g.cards.length : 0), 0) + (Array.isArray(be.concepts) ? be.concepts.length : 0)
          : 0;
        const allRecords = this._listAllBirdseyeRecords();
        const curPaperCount = (be && Array.isArray(be.sources) && be.sources.length) || msess.items.length || 2;

        // ---- Top Toolbar ----
        const topbar = createHtmlEl(doc, "div", "ms-be-topbar");
        const topL = createHtmlEl(doc, "div", "ms-be-top-l");
        topL.appendChild(createMingSeekLogoSvg(doc, 19));

        const recWrap = createHtmlEl(doc, "div", "ms-be-menu-wrap");
        const recBtn = createHtmlEl(doc, "button", "ms-be-btn", `📚 记录 (${allRecords.length}) ▾`);
        recBtn.type = "button";
        recBtn.title = "查看全部单篇与多篇鸟瞰记录";
        recBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          binding.exportMenuOpen = false;
          binding.recordsMenuOpen = !binding.recordsMenuOpen;
          render();
        });
        recWrap.appendChild(recBtn);

        if (binding.recordsMenuOpen) {
          const rMenu = createHtmlEl(doc, "div", "ms-be-hist-menu");
          rMenu.addEventListener("click", (ev) => ev.stopPropagation());
          const rSearch = createHtmlEl(doc, "input", "ms-be-hist-search");
          rSearch.type = "text";
          rSearch.placeholder = "搜索鸟瞰记录…";
          rSearch.value = binding.recordsQuery || "";
          const rList = createHtmlEl(doc, "div", "ms-be-hist-list");

          const fillRows = () => {
            while (rList.firstChild) rList.removeChild(rList.firstChild);
            const kw = String(binding.recordsQuery || "").trim().toLowerCase();
            const filtered = allRecords.filter((rec) => !kw || String(rec.title || "").toLowerCase().includes(kw));
            if (!filtered.length) {
              const em = createHtmlEl(doc, "div", "ms-be-hist-meta", allRecords.length ? "无匹配记录" : "暂无记录");
              em.style.padding = "12px 8px";
              em.style.textAlign = "center";
              rList.appendChild(em);
              return;
            }
            for (const rec of filtered) {
              const isCur = rec.kind === "multi" && rec.multiKey === resolvedKey;
              const row = createHtmlEl(doc, "div", isCur ? "ms-be-hist-row is-cur" : "ms-be-hist-row");
              const main = createHtmlEl(doc, "div", "ms-be-hist-main");
              const titleEl = createHtmlEl(doc, "div", "ms-be-hist-title");
              if (rec.kind === "multi") {
                titleEl.appendChild(createHtmlEl(doc, "span", "ms-be-hist-tag", `多篇·${rec.paperCount}`));
              }
              titleEl.appendChild(doc.createTextNode(rec.title));
              main.appendChild(titleEl);
              const dtStr = rec.generatedAt
                ? new Date(rec.generatedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
                : "";
              main.appendChild(createHtmlEl(doc, "div", "ms-be-hist-meta", `${rec.groupCount} 分组 · ${rec.cardCount} 卡片${dtStr ? ` · ${dtStr}` : ""}`));
              row.appendChild(main);

              const delB = createHtmlEl(doc, "button", "ms-be-hist-del", "×");
              delB.type = "button";
              delB.title = "删除该记录";
              delB.addEventListener("click", (ev) => {
                ev.stopPropagation();
                const p = rec.kind === "multi"
                  ? this.deleteMultiBirdseyeRecord(rec.multiKey)
                  : this.deleteBirdseyeRecord(rec.canonicalKey);
                void p.then(() => render());
              });
              row.appendChild(delB);

              row.addEventListener("click", () => {
                binding.recordsMenuOpen = false;
                if (isCur) {
                  render();
                } else if (rec.kind === "multi") {
                  render();
                  void this._openMultiBirdseyeByKey(rec.multiKey, win);
                } else {
                  render();
                  void this._openBirdseyeByCanonicalKey(rec.canonicalKey, win);
                }
              });
              rList.appendChild(row);
            }
          };

          rSearch.addEventListener("input", () => {
            binding.recordsQuery = rSearch.value;
            fillRows();
          });
          rMenu.appendChild(rSearch);
          rMenu.appendChild(rList);
          fillRows();
          recWrap.appendChild(rMenu);
        }
        topL.appendChild(recWrap);

        const titleSpan = createHtmlEl(doc, "span", "ms-be-title-btn", (be && be.meta && be.meta.title) || `多篇联合对比鸟瞰（${curPaperCount} 篇）`);
        titleSpan.style.cursor = "default";
        topL.appendChild(titleSpan);

        const statTxt = msess.streaming
          ? "正在对比生成…"
          : (hasBe ? `${curPaperCount} 篇 · ${be.groups.length} 维度 · ${totalCards} 卡片` : `已选 ${curPaperCount} 篇`);
        topL.appendChild(createHtmlEl(doc, "span", "ms-be-stat-pill", statTxt));
        topbar.appendChild(topL);

        const topR = createHtmlEl(doc, "div", "ms-be-top-r");
        if (msess.streaming) {
          const stopBtn = createHtmlEl(doc, "button", "ms-be-btn is-danger", "停止生成");
          stopBtn.type = "button";
          stopBtn.addEventListener("click", () => {
            if (msess.abortController) {
              try { msess.abortController.abort(); } catch {}
            }
          });
          topR.appendChild(stopBtn);
        } else {
          const genBtn = createHtmlEl(doc, "button", hasBe ? "ms-be-btn" : "ms-be-btn is-primary", hasBe ? "✨ 重新生成" : "✨ 生成对比鸟瞰");
          genBtn.type = "button";
          genBtn.addEventListener("click", () => {
            binding.didAutoFit = false;
            void this.generateMultiBirdseyeCanvas(resolvedKey, msess.items, { hostWin: win });
          });
          topR.appendChild(genBtn);
        }

        if (hasBe && !msess.streaming) {
          const fitBtn = createHtmlEl(doc, "button", "ms-be-btn", "适应画布");
          fitBtn.type = "button";
          fitBtn.addEventListener("click", () => fitToView());
          topR.appendChild(fitBtn);

          const noteBtn = createHtmlEl(doc, "button", binding.saveFlash ? "ms-be-btn is-done" : "ms-be-btn", binding.saveFlash || "存为笔记");
          noteBtn.type = "button";
          noteBtn.title = "保存为独立 Zotero 综述笔记";
          noteBtn.addEventListener("click", async () => {
            noteBtn.disabled = true;
            try {
              await this.saveMultiBirdseyeAsZoteroNote(be, win);
              binding.saveFlash = "已存笔记 ✓";
              render();
              const setTo = getWinGlobal("setTimeout", win);
              if (setTo) (win ? setTo.bind(win) : setTo)(() => { binding.saveFlash = ""; render(); }, 2200);
            } catch (err) {
              msess.error = (err && err.message) || "保存笔记失败";
              render();
            } finally {
              noteBtn.disabled = false;
            }
          });
          topR.appendChild(noteBtn);

          const copyBtn = createHtmlEl(doc, "button", binding.copyFlash ? "ms-be-btn is-done" : "ms-be-btn", binding.copyFlash || "复制 MD");
          copyBtn.type = "button";
          copyBtn.addEventListener("click", () => {
            try {
              const md = copilotMod.buildBirdseyeMarkdown(be, { includeYaml: true });
              this._copyTextToClipboard(md, win);
              binding.copyFlash = "已复制 ✓";
              render();
              const setTo = getWinGlobal("setTimeout", win);
              if (setTo) (win ? setTo.bind(win) : setTo)(() => { binding.copyFlash = ""; render(); }, 2000);
            } catch {}
          });
          topR.appendChild(copyBtn);

          const obWrap = createHtmlEl(doc, "div", "ms-be-menu-wrap");
          const obBtn = createHtmlEl(doc, "button", "ms-be-btn is-ob", "◆ 导出 Obsidian ▾");
          obBtn.type = "button";
          obBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            binding.recordsMenuOpen = false;
            binding.exportMenuOpen = !binding.exportMenuOpen;
            render();
          });
          obWrap.appendChild(obBtn);

          if (binding.exportMenuOpen) {
            const menu = createHtmlEl(doc, "div", "ms-be-menu");
            const itemCanvas = createHtmlEl(doc, "button", "ms-be-menu-item");
            itemCanvas.type = "button";
            itemCanvas.appendChild(createHtmlEl(doc, "span", "", "◆ 导出为 Obsidian Canvas (.canvas)"));
            itemCanvas.appendChild(createHtmlEl(doc, "small", "", "保留彩色维度分组、对比连线与逐篇原文直跳"));
            itemCanvas.addEventListener("click", () => {
              binding.exportMenuOpen = false;
              render();
              void this.exportBirdseyeToObsidian(null, be, { format: "canvas", hostWin: win }).catch((e) => {
                msess.error = (e && e.message) || String(e);
                render();
              });
            });
            menu.appendChild(itemCanvas);

            const itemMd = createHtmlEl(doc, "button", "ms-be-menu-item");
            itemMd.type = "button";
            itemMd.appendChild(createHtmlEl(doc, "span", "", "📄 导出为 Obsidian Markdown (.md)"));
            itemMd.appendChild(createHtmlEl(doc, "small", "", "含文献清单、YAML 属性与逐篇页码直跳"));
            itemMd.addEventListener("click", () => {
              binding.exportMenuOpen = false;
              render();
              void this.exportBirdseyeToObsidian(null, be, { format: "md", hostWin: win }).catch((e) => {
                msess.error = (e && e.message) || String(e);
                render();
              });
            });
            menu.appendChild(itemMd);

            const itemCfg = createHtmlEl(doc, "button", "ms-be-menu-item");
            itemCfg.type = "button";
            itemCfg.appendChild(createHtmlEl(doc, "span", "", "⚙ 配置 Obsidian 仓库目录…"));
            itemCfg.appendChild(createHtmlEl(doc, "small", "", this.getConfig().obsidianVaultPath || "尚未配置（可选）"));
            itemCfg.addEventListener("click", () => {
              binding.exportMenuOpen = false;
              render();
              this.openPreferences(win);
            });
            menu.appendChild(itemCfg);
            obWrap.appendChild(menu);
          }
          topR.appendChild(obWrap);
        }

        topbar.appendChild(topR);
        root.appendChild(topbar);

        // ---- Interactive Canvas Stage ----
        stageEl = createHtmlEl(doc, "div", "ms-be-stage");
        stageEl.addEventListener("click", () => {
          if (binding.exportMenuOpen || binding.recordsMenuOpen) {
            binding.exportMenuOpen = false;
            binding.recordsMenuOpen = false;
            render();
          }
        });

        if (msess.streaming) {
          const card = createHtmlEl(doc, "div", "ms-be-center-card");
          card.appendChild(createMingSeekLogoSvg(doc, 38));
          card.appendChild(createHtmlEl(doc, "h3", "", `正在构建 ${curPaperCount} 篇联合对比鸟瞰画布…`));
          const progP = createHtmlEl(doc, "p", "", msess.progress || "AI 正在横向对比多篇论文的方法、实验指标与研究空白…");
          progP.dataset.msBeProg = "1";
          card.appendChild(progP);

          if (msess.reasoning) {
            const isOpen = Boolean(msess.reasoningOpen);
            const tBox = createHtmlEl(doc, "div", isOpen ? "ms-be-think is-open" : "ms-be-think");
            tBox.dataset.msBeThink = "1";
            const tHead = createHtmlEl(doc, "button", "ms-be-think-head");
            tHead.type = "button";
            const secVal = msess.reasoningDurationMs > 0 ? (msess.reasoningDurationMs / 1000).toFixed(1) : "";
            tHead.appendChild(createHtmlEl(doc, "span", "ms-be-think-lbl", secVal ? `深度思考中… ${secVal}s` : "深度思考中…"));
            const tBody = createHtmlEl(doc, "div", "ms-be-think-body", msess.reasoning);
            bindThinkBodySmartScroll(tBody);
            tHead.addEventListener("click", () => {
              msess.reasoningOpen = !msess.reasoningOpen;
              msess.reasoningUserToggled = true;
              tBox.className = msess.reasoningOpen ? "ms-be-think is-open" : "ms-be-think";
              syncThinkBodyScroll(tBody, msess.reasoningOpen);
            });
            tBox.appendChild(tHead);
            tBox.appendChild(tBody);
            card.appendChild(tBox);
            syncThinkBodyScroll(tBody, isOpen);
          }

          const sBtn = createHtmlEl(doc, "button", "ms-be-btn is-danger", "停止生成");
          sBtn.type = "button";
          sBtn.addEventListener("click", () => {
            if (msess.abortController) {
              try { msess.abortController.abort(); } catch {}
            }
          });
          card.appendChild(sBtn);
          stageEl.appendChild(card);
          root.appendChild(stageEl);
          return;
        }

        if (!hasBe) {
          const card = createHtmlEl(doc, "div", "ms-be-center-card");
          card.appendChild(createMingSeekLogoSvg(doc, 42));
          card.appendChild(createHtmlEl(doc, "h3", "", `多篇联合对比鸟瞰画布（${curPaperCount} 篇）`));
          card.appendChild(createHtmlEl(doc, "p", "", "将多篇论文的问题、方法、实验与空白并排铺在一张交互白板上，每张卡片支持一键直跳对应论文 PDF 原文或追问 AI，并支持导出 Obsidian。"));
          if (msess.error) {
            card.appendChild(createHtmlEl(doc, "div", "ms-be-err", msess.error));
          }
          const gBtn = createHtmlEl(doc, "button", "ms-be-btn is-primary", "✨ 立即生成对比鸟瞰");
          gBtn.type = "button";
          gBtn.addEventListener("click", () => {
            binding.didAutoFit = false;
            void this.generateMultiBirdseyeCanvas(resolvedKey, msess.items, { hostWin: win });
          });
          card.appendChild(gBtn);
          stageEl.appendChild(card);
          root.appendChild(stageEl);
          return;
        }

        if (msess.error) {
          const errTop = createHtmlEl(doc, "div", "ms-be-err");
          errTop.style.position = "absolute";
          errTop.style.left = "16px";
          errTop.style.top = "12px";
          errTop.style.right = "16px";
          errTop.style.width = "auto";
          errTop.style.zIndex = "30";
          errTop.textContent = msess.error;
          stageEl.appendChild(errTop);
        }

        worldEl = createHtmlEl(doc, "div", "ms-be-world");
        edgeCtrl = this._createBirdseyeEdgeLayer(doc, {
          worldEl,
          liveRectMap,
          getBirdseye: () => msess.birdseye,
          markerPrefix: arrowMarkerId,
          getHoverOnly: () => Boolean(binding.edgesHoverOnly),
        });
        const bindEdgeHover = (el, nodeId) => {
          if (!el || !nodeId) return;
          el.addEventListener("mouseenter", () => { if (edgeCtrl) edgeCtrl.setHoveredNode(nodeId); });
          el.addEventListener("mouseleave", () => { if (edgeCtrl) edgeCtrl.setHoveredNode(""); });
        };

        // 1. Multi-Paper Meta Card with clickable numbered source pills
        const m = be.meta || {};
        const metaEl = createHtmlEl(doc, "div", "ms-be-meta");
        metaEl.style.left = `${m.x || 0}px`;
        metaEl.style.top = `${m.y || 0}px`;
        metaEl.style.width = `${m.width || 660}px`;
        metaEl.style.minHeight = `${m.height || 160}px`;
        const mHdr = createHtmlEl(doc, "div", "ms-be-card-hdr");
        mHdr.appendChild(this._renderBirdseyeTitle(doc, m.title || `多篇联合对比（${curPaperCount} 篇）`));
        mHdr.appendChild(createHtmlEl(doc, "span", "ms-be-card-tag", `${curPaperCount} 篇联合对比`));
        metaEl.appendChild(mHdr);
        bindEdgeHover(metaEl, "meta");
        const mBody = createHtmlEl(doc, "div", "ms-be-card-body");

        if (Array.isArray(be.sources) && be.sources.length) {
          const srcBar = createHtmlEl(doc, "div", "ms-be-src-bar");
          for (const src of be.sources) {
            const bs = copilotMod.getBirdseyePaperBadgeStyle(src.index);
            const pill = createHtmlEl(doc, "button", "ms-be-src-pill", `${copilotMod.formatBirdseyePaperCircle(src.index)} ${src.shortLabel || src.title}`);
            pill.type = "button";
            pill.style.background = bs.bg;
            pill.style.borderColor = bs.border;
            pill.style.color = bs.text;
            pill.title = `${src.title}${src.year ? ` (${src.year})` : ""}（点击打开 PDF）`;
            pill.addEventListener("click", (ev) => {
              ev.stopPropagation();
              void this._jumpToMultiBirdseyeCardSource(be, { page: 1 }, win, src.index);
            });
            srcBar.appendChild(pill);
          }
          mBody.appendChild(srcBar);
        }

        if (m.tldr) {
          const tldrBox = createHtmlEl(doc, "div", "ms-be-meta-tldr");
          renderMarkdownToElement(doc, tldrBox, copilotMod.normalizeBareMathInText(m.tldr), copilotMod, {});
          mBody.appendChild(tldrBox);
        }
        metaEl.appendChild(mBody);
        const mFoot = createHtmlEl(doc, "div", "ms-be-card-foot");
        const chatBtn = createHtmlEl(doc, "button", "ms-be-chip-btn is-ask", "💬 进入多文献对话");
        chatBtn.type = "button";
        chatBtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const sourceItems = [];
          for (const src of be.sources || []) {
            let it = (src.itemID && Zotero.Items && Zotero.Items.get(src.itemID)) || null;
            if (!it && src.canonicalKey) it = await this._resolveItemByCanonicalKey(src.canonicalKey);
            if (it) sourceItems.push(it);
          }
          if (sourceItems.length) {
            await this.openMultiPaperStudioForItems(sourceItems, win, { contextMode: "multi", preferViewMode: "float" });
          }
        });
        mFoot.appendChild(chatBtn);
        const hintS = createHtmlEl(doc, "span", "", "拖动平移 · 滚轮缩放 · 点击文献胶囊直跳 PDF");
        hintS.style.fontSize = "10.5px";
        hintS.style.color = "#64748b";
        mFoot.appendChild(hintS);
        metaEl.appendChild(mFoot);
        bindGpuNodeDrag(mHdr, [{ id: "meta", model: m, el: metaEl }]);
        worldEl.appendChild(metaEl);

        // 2. Colored Comparative Groups + Cards
        (be.groups || []).forEach((g, gIdx) => {
          const pal = copilotMod.getBirdseyePaletteByCode(g.color, gIdx);
          const gEl = createHtmlEl(doc, "div", "ms-be-group");
          gEl.style.left = `${g.x}px`;
          gEl.style.top = `${g.y}px`;
          gEl.style.width = `${g.width}px`;
          gEl.style.height = `${g.height}px`;
          gEl.style.borderColor = pal.border;
          gEl.style.background = pal.bg;
          const gHdr = createHtmlEl(doc, "div", "ms-be-group-hdr", g.title);
          gHdr.style.background = pal.accent;
          gHdr.style.color = pal.badgeText;
          gEl.appendChild(gHdr);
          worldEl.appendChild(gEl);

          const groupDragTargets = [{ id: g.id, model: g, el: gEl }];
          for (const c of g.cards || []) {
            const cEl = createHtmlEl(doc, "div", "ms-be-card");
            cEl.style.left = `${c.x}px`;
            cEl.style.top = `${c.y}px`;
            cEl.style.width = `${c.width}px`;
            cEl.style.height = `${c.height}px`;
            const cHdr = createHtmlEl(doc, "div", "ms-be-card-hdr");
            cHdr.appendChild(this._renderBirdseyeTitle(doc, c.title));
            cEl.appendChild(cHdr);
            bindEdgeHover(cEl, c.id);

            const cBody = createHtmlEl(doc, "div", "ms-be-card-body");
            renderMarkdownToElement(doc, cBody, copilotMod.normalizeBareMathInText(c.body || ""), copilotMod, {});
            cEl.appendChild(cBody);

            const cFoot = createHtmlEl(doc, "div", "ms-be-card-foot");
            renderCardJumpChip(be, c, cFoot);

            const askBtn = createHtmlEl(doc, "button", "ms-be-chip-btn is-ask", "💬 追问");
            askBtn.type = "button";
            askBtn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              void this._askAiAboutMultiBirdseyeCard(be, c, g.title, win);
            });
            cFoot.appendChild(askBtn);
            cEl.appendChild(cFoot);

            bindGpuNodeDrag(cHdr, [{ id: c.id, model: c, el: cEl }]);
            groupDragTargets.push({ id: c.id, model: c, el: cEl });
            worldEl.appendChild(cEl);
          }
          bindGpuNodeDrag(gHdr, groupDragTargets);
        });

        // 3. Shared Concepts / Benchmarks
        for (const k of be.concepts || []) {
          const kEl = createHtmlEl(doc, "div", "ms-be-concept");
          kEl.style.left = `${k.x}px`;
          kEl.style.top = `${k.y}px`;
          kEl.style.width = `${k.width}px`;
          kEl.style.height = `${k.height}px`;
          const kHdr = createHtmlEl(doc, "div", "ms-be-card-hdr");
          kHdr.appendChild(this._renderBirdseyeTitle(doc, k.title));
          kHdr.appendChild(createHtmlEl(doc, "span", "ms-be-card-tag", "共用概念"));
          kEl.appendChild(kHdr);
          bindEdgeHover(kEl, k.id);

          const kBody = createHtmlEl(doc, "div", "ms-be-card-body");
          renderMarkdownToElement(doc, kBody, copilotMod.normalizeBareMathInText(k.body || ""), copilotMod, {});
          kEl.appendChild(kBody);

          const kFoot = createHtmlEl(doc, "div", "ms-be-card-foot");
          renderCardJumpChip(be, k, kFoot);
          const kaBtn = createHtmlEl(doc, "button", "ms-be-chip-btn is-ask", "💬 追问");
          kaBtn.type = "button";
          kaBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            void this._askAiAboutMultiBirdseyeCard(be, k, "共用概念与基准", win);
          });
          kFoot.appendChild(kaBtn);
          kEl.appendChild(kFoot);

          bindGpuNodeDrag(kHdr, [{ id: k.id, model: k, el: kEl }]);
          worldEl.appendChild(kEl);
        }

        stageEl.appendChild(worldEl);

        stageEl.addEventListener("mousedown", (ev) => {
          if (ev.button !== 0 && ev.button !== 1) return;
          if (ev.button === 0 && ev.target && typeof ev.target.closest === "function" && ev.target.closest(".ms-be-meta, .ms-be-card, .ms-be-concept, .ms-be-group-hdr, .ms-be-zoombar")) {
            return;
          }
          ev.preventDefault();
          stageEl.classList.add("is-panning");
          let lastX = ev.clientX;
          let lastY = ev.clientY;
          const onMove = (mv) => {
            binding.panX += mv.clientX - lastX;
            binding.panY += mv.clientY - lastY;
            lastX = mv.clientX;
            lastY = mv.clientY;
            scheduleTransform();
          };
          const onUp = () => {
            stageEl.classList.remove("is-panning");
            win.removeEventListener("mousemove", onMove, true);
            win.removeEventListener("mouseup", onUp, true);
          };
          win.addEventListener("mousemove", onMove, true);
          win.addEventListener("mouseup", onUp, true);
        });

        stageEl.addEventListener("wheel", (ev) => {
          const inBody = ev.target && typeof ev.target.closest === "function" ? ev.target.closest(".ms-be-card-body") : null;
          if (inBody && !ev.ctrlKey && !ev.metaKey && inBody.scrollHeight > inBody.clientHeight + 2) {
            return;
          }
          ev.preventDefault();
          const rect = stageEl.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          const oldZoom = binding.zoom;
          let dy = Number(ev.deltaY) || 0;
          if (ev.deltaMode === 1) dy *= 28;
          else if (ev.deltaMode === 2) dy *= 240;
          const clamped = Math.max(-160, Math.min(160, dy));
          const factor = Math.exp(-clamped * 0.0014);
          const nextZoom = Math.max(0.25, Math.min(2.0, oldZoom * factor));
          binding.panX = mx - ((mx - binding.panX) / oldZoom) * nextZoom;
          binding.panY = my - ((my - binding.panY) / oldZoom) * nextZoom;
          binding.zoom = nextZoom;
          scheduleTransform();
        }, { passive: false });

        const zbar = createHtmlEl(doc, "div", "ms-be-zoombar");
        const zOut = createHtmlEl(doc, "button", "ms-be-zbtn", "−");
        zOut.type = "button";
        zOut.addEventListener("click", (ev) => { ev.stopPropagation(); binding.zoom = Math.max(0.25, binding.zoom * 0.88); scheduleTransform(); });
        zoomValEl = createHtmlEl(doc, "span", "ms-be-zval", `${Math.round(binding.zoom * 100)}%`);
        const zIn = createHtmlEl(doc, "button", "ms-be-zbtn", "+");
        zIn.type = "button";
        zIn.addEventListener("click", (ev) => { ev.stopPropagation(); binding.zoom = Math.min(2.0, binding.zoom * 1.14); scheduleTransform(); });
        const zFit = createHtmlEl(doc, "button", "ms-be-zbtn", "适应");
        zFit.type = "button";
        zFit.addEventListener("click", (ev) => { ev.stopPropagation(); fitToView(); });
        const zReset = createHtmlEl(doc, "button", "ms-be-zbtn", "重排");
        zReset.type = "button";
        zReset.addEventListener("click", (ev) => {
          ev.stopPropagation();
          msess.birdseye = copilotMod.computeBirdseyeCanvasLayout(msess.birdseye, { preserveCustomCoords: false });
          this._persistMultiBirdseye(resolvedKey, msess.birdseye);
          binding.didAutoFit = false;
          render();
        });
        const zEdge = createHtmlEl(doc, "button", binding.edgesHoverOnly ? "ms-be-zbtn" : "ms-be-zbtn is-active", binding.edgesHoverOnly ? "连线:悬停" : "连线:常显");
        zEdge.type = "button";
        zEdge.title = "切换连线显示：常显（避障走底层）或仅悬停卡片时显示";
        zEdge.addEventListener("click", (ev) => {
          ev.stopPropagation();
          binding.edgesHoverOnly = !binding.edgesHoverOnly;
          zEdge.textContent = binding.edgesHoverOnly ? "连线:悬停" : "连线:常显";
          zEdge.className = binding.edgesHoverOnly ? "ms-be-zbtn" : "ms-be-zbtn is-active";
          if (edgeCtrl) edgeCtrl.syncVisibility();
        });
        zbar.appendChild(zOut);
        zbar.appendChild(zoomValEl);
        zbar.appendChild(zIn);
        zbar.appendChild(zFit);
        zbar.appendChild(zReset);
        zbar.appendChild(zEdge);
        stageEl.appendChild(zbar);

        root.appendChild(stageEl);
        initEdges();

        if (!binding.didAutoFit) {
          binding.didAutoFit = true;
          const setTo = getWinGlobal("setTimeout", win);
          if (setTo) (win ? setTo.bind(win) : setTo)(() => fitToView(), 30);
          else fitToView();
        } else {
          applyTransformNow();
        }
      };

      binding.render = render;
      render();

      if (autoGenerate && !msess.birdseye && !msess.streaming && msess.items.length >= 2) {
        void this.generateMultiBirdseyeCanvas(resolvedKey, msess.items, { hostWin: win });
      }
      return true;
    }

    async runMultiBirdseyeForSelectedItems(win = null) {
      const hostWin = getHostWindow(win);
      const targets = this._collectSelectedRegularItems(hostWin);
      if (targets.length < 2) {
        const toast = createProgressToast("明识 AI 多篇对比鸟瞰", this.iconUrl);
        toast.addDescription("请在文献列表中同时选中 2–8 篇论文后再启动横向对比鸟瞰。");
        toast.startCloseTimer(3500);
        return;
      }
      const maxItems = (this._copilotModule && this._copilotModule.MULTI_BIRDSEYE_MAX_ITEMS) || 8;
      if (targets.length > maxItems) {
        const toast = createProgressToast(`已自动选取前 ${maxItems} 篇生成对比鸟瞰`, this.iconUrl);
        toast.addDescription(`当前选中 ${targets.length} 篇，对比画布单次最多支持 ${maxItems} 篇以保证信息密度。`);
        toast.startCloseTimer(3200);
      }
      await this.openMultiBirdseyeCanvasForItems(
        targets.slice(0, maxItems).map((t) => t.canonicalItem),
        { hostWin, autoGenerate: true }
      );
    }

    async openLeftAutoAnnotateForItem(item, { hostWin = null, autoGenerate = false, openReaderIfClosed = true } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return false;
      const win = hostWin || getHostWindow();
      let reader = this._findReaderForCanonicalTarget(target.canonicalItem, win);
      if (!reader && openReaderIfClosed) {
        try {
          const resolved = await resolveSourcePdfForItem(target.canonicalItem);
          if (resolved && resolved.attachment && Zotero.Reader && typeof Zotero.Reader.open === "function") {
            await Zotero.Reader.open(resolved.attachment.id, {}, { window: win });
            const setTo = getWinGlobal("setTimeout", win);
            for (let i = 0; i < 16; i += 1) {
              reader = this._findReaderForCanonicalTarget(target.canonicalItem, win);
              const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
              if (reader && rDoc && rDoc.body) break;
              if (setTo) await new Promise((r) => (win ? setTo.bind(win) : setTo)(r, 150));
            }
          }
        } catch (err) {
          log(`openLeftAutoAnnotateForItem open PDF failed: ${err}`);
        }
      }
      if (!reader) {
        if (autoGenerate) {
          void this.generateAutoAnnotationsForPaper(target.canonicalItem, { hostWin: win, saveSummaryNote: false });
          return true;
        }
        const toast = createProgressToast("明识 AI 自动标注：请先关联 PDF 附件", this.iconUrl);
        toast.addDescription("当前文献没有可打开的 PDF 附件，无法执行 AI 自动标注。");
        toast.startCloseTimer(3200);
        return false;
      }

      const lo = await this._openReaderLeftSidebarPanel(reader, "annotate", { hostWin: win });
      if (lo) {
        if (autoGenerate) {
          const sess = this._getCopilotSession(target.canonicalKey);
          if (!sess.autoAnnotations && !sess.autoAnnotateStreaming) {
            void this.generateAutoAnnotationsForPaper(target.canonicalItem, { hostWin: win, reader });
          }
        }
        return true;
      }
      if (autoGenerate) {
        const sess = this._getCopilotSession(target.canonicalKey);
        if (!sess.autoAnnotations && !sess.autoAnnotateStreaming) {
          void this.generateAutoAnnotationsForPaper(target.canonicalItem, { hostWin: win, reader });
        }
      }
      return false;
    }

    _setupReaderLeftOutline(reader, rDoc) {
      if (!reader || !rDoc) return;
      try {
        this._installReaderKeyHooks(reader, rDoc);
        ensureLeftOutlineStyles(rDoc);
        this._mountLeftOutlineInDoc(reader, rDoc);

        const hostWin = (reader && reader._window) || getHostWindow();
        const setTo = getWinGlobal("setTimeout", hostWin);
        if (setTo) {
          // Delayed retries catch React async <Sidebar> hydration after renderToolbar or plugin hot-reload
          for (const delayMs of [180, 700]) {
            (hostWin ? setTo.bind(hostWin) : setTo)(() => {
              try {
                const ov = rDoc.getElementById("outlineView");
                const sw = rDoc.getElementById("mingseek-lo-switcher");
                if (ov && (!sw || !sw.isConnected || sw.parentElement !== ov.parentElement)) {
                  ensureLeftOutlineStyles(rDoc);
                  this._mountLeftOutlineInDoc(reader, rDoc);
                }
              } catch {}
            }, delayMs);
          }
        }

        if (!this._leftOutlineObservers.has(rDoc)) {
          // CRITICAL: Must prefer chrome-realm MutationObserver (getWinGlobal) over content-compartment rDoc.defaultView.MutationObserver!
          // In Firefox/Gecko XPConnect, content-compartment MutationObserver fails to invoke chrome callbacks.
          // Also NEVER disconnect after first mount: Zotero Reader's React unmounts & recreates <Sidebar> whenever sidebarOpen toggles!
          const MO = getWinGlobal("MutationObserver", hostWin) || (rDoc.defaultView && rDoc.defaultView.MutationObserver);
          const observeRoot = rDoc.body || rDoc.documentElement;
          if (MO && observeRoot) {
            let scheduled = false;
            const ensureMounted = () => {
              scheduled = false;
              try {
                const ov = rDoc.getElementById("outlineView");
                if (!ov || !ov.parentElement) return;
                const sw = rDoc.getElementById("mingseek-lo-switcher");
                const pn = rDoc.getElementById("mingseek-lo-pane");
                if (sw && pn && sw.isConnected && pn.isConnected && sw.parentElement === ov.parentElement && pn.parentElement === ov.parentElement) {
                  return;
                }
                ensureLeftOutlineStyles(rDoc);
                this._mountLeftOutlineInDoc(reader, rDoc);
              } catch (err) {
                log(`_setupReaderLeftOutline remount skipped: ${err}`);
              }
            };
            const obs = new MO(() => {
              const ov = rDoc.getElementById("outlineView");
              if (!ov || !ov.parentElement) return;
              const sw = rDoc.getElementById("mingseek-lo-switcher");
              if (sw && sw.isConnected && sw.parentElement === ov.parentElement) return;
              if (scheduled) return;
              scheduled = true;
              if (setTo) {
                (hostWin ? setTo.bind(hostWin) : setTo)(ensureMounted, 16);
              } else {
                ensureMounted();
              }
            });
            obs.observe(observeRoot, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
            this._leftOutlineObservers.set(rDoc, obs);
            try {
              if (rDoc.defaultView && typeof rDoc.defaultView.addEventListener === "function") {
                rDoc.defaultView.addEventListener("unload", () => {
                  try { obs.disconnect(); } catch {}
                  this._leftOutlineObservers.delete(rDoc);
                }, { once: true });
              }
            } catch {}
          }
        }

        // Belt-and-suspenders: cleanly tracked per-instance click listener (properly removed on plugin reload!)
        if (!this._leftOutlineClickCleanups) this._leftOutlineClickCleanups = new Map();
        if (!this._leftOutlineClickCleanups.has(rDoc)) {
          const onReaderClick = () => {
            const checkNow = () => {
              try {
                const ov = rDoc.getElementById("outlineView");
                const sw = rDoc.getElementById("mingseek-lo-switcher");
                if (ov && (!sw || !sw.isConnected || sw.parentElement !== ov.parentElement)) {
                  ensureLeftOutlineStyles(rDoc);
                  this._mountLeftOutlineInDoc(reader, rDoc);
                }
              } catch {}
            };
            if (!setTo) {
              checkNow();
              return;
            }
            (hostWin ? setTo.bind(hostWin) : setTo)(checkNow, 60);
            (hostWin ? setTo.bind(hostWin) : setTo)(checkNow, 220);
          };
          rDoc.addEventListener("click", onReaderClick, true);
          const cleanupClick = () => {
            try { rDoc.removeEventListener("click", onReaderClick, true); } catch {}
            try {
              if (rDoc.documentElement && rDoc.documentElement.dataset) {
                delete rDoc.documentElement.dataset.msLoClickBound;
              }
            } catch {}
          };
          this._leftOutlineClickCleanups.set(rDoc, cleanupClick);
          try {
            if (rDoc.defaultView && typeof rDoc.defaultView.addEventListener === "function") {
              rDoc.defaultView.addEventListener("unload", () => {
                cleanupClick();
                this._leftOutlineClickCleanups.delete(rDoc);
              }, { once: true });
            }
          } catch {}
        }
      } catch (err) {
        log(`_setupReaderLeftOutline skipped: ${err}`);
      }
    }

    _mountLeftOutlineInDoc(reader, rDoc) {
      if (!reader || !rDoc) return false;
      const outlineView = rDoc.getElementById("outlineView");
      const wrapper = outlineView && outlineView.parentElement;
      if (!outlineView || !wrapper) return false;

      // Resolve canonical paper for this reader
      const att = reader.itemID ? Zotero.Items.get(reader.itemID) : null;
      const target = this._resolveCanonicalTarget(att);
      if (!target) return false;
      const { canonicalItem, canonicalKey } = target;
      const hostWin = (reader && reader._window) || getHostWindow();

      // Already mounted cleanly inside this exact outlineView wrapper for this canonicalKey?
      const existingSwitcher = rDoc.getElementById("mingseek-lo-switcher");
      const existingPane = rDoc.getElementById("mingseek-lo-pane");
      if (
        existingSwitcher && existingPane
        && existingSwitcher.isConnected && existingPane.isConnected
        && existingSwitcher.parentElement === wrapper
        && existingPane.parentElement === wrapper
        && existingPane.dataset.canonicalKey === canonicalKey
      ) {
        return true;
      }
      if (existingSwitcher && existingSwitcher.parentNode) existingSwitcher.parentNode.removeChild(existingSwitcher);
      if (existingPane && existingPane.parentNode) existingPane.parentNode.removeChild(existingPane);

      for (const old of [...this._leftOutlineBindings]) {
        if (old.rDoc === rDoc || !old.pane || !old.pane.isConnected) {
          this._leftOutlineBindings.delete(old);
        }
      }

      const session = this._getCopilotSession(canonicalKey);
      const copilotMod = this._copilotModule;
      const rememberedMode = (rDoc.documentElement && rDoc.documentElement.dataset && rDoc.documentElement.dataset.msLoMode) || "native";
      const state = {
        mode: (rememberedMode === "ai" || rememberedMode === "annotate") ? rememberedMode : "native", // "native" | "ai" | "annotate"
        settingsOpen: false,
        filterQuery: "",
        activeSectionId: "",
        annotateCategoryFilter: "all",
        pageScope: "all", // "all" | "range"
        pageStart: "",
        pageEnd: "",
        draftSettings: null,
        copiedFlashTimer: null,
      };

      const switcher = createHtmlEl(rDoc, "div");
      switcher.id = "mingseek-lo-switcher";
      const seg = createHtmlEl(rDoc, "div", "ms-lo-seg");
      const nativeTab = createHtmlEl(rDoc, "button", "ms-lo-seg-btn is-active", "原始大纲");
      nativeTab.type = "button";
      const aiTab = createHtmlEl(rDoc, "button", "ms-lo-seg-btn", "AI 大纲");
      aiTab.type = "button";
      const annTab = createHtmlEl(rDoc, "button", "ms-lo-seg-btn", "AI 标注");
      annTab.type = "button";
      seg.appendChild(nativeTab);
      seg.appendChild(aiTab);
      seg.appendChild(annTab);
      switcher.appendChild(seg);

      const pane = createHtmlEl(rDoc, "div");
      pane.id = "mingseek-lo-pane";
      pane.dataset.canonicalKey = canonicalKey;

      wrapper.insertBefore(switcher, outlineView);
      wrapper.appendChild(pane);

      // Sync with Zotero's native left-sidebar outline search input if present
      const bindNativeSearchInput = () => {
        try {
          const sb = rDoc.getElementById("sidebarContainer");
          const inp = sb && sb.querySelector(".sidebar-toolbar .end input");
          if (inp && !inp.dataset.msLoBound) {
            inp.dataset.msLoBound = "1";
            inp.addEventListener("input", () => {
              state.filterQuery = String(inp.value || "");
              if (state.mode === "ai" || state.mode === "annotate") render();
            });
          }
        } catch {}
      };
      bindNativeSearchInput();

      const setMode = (nextMode) => {
        state.mode = (nextMode === "ai" || nextMode === "annotate") ? nextMode : "native";
        if (rDoc.documentElement && rDoc.documentElement.dataset) {
          rDoc.documentElement.dataset.msLoMode = state.mode;
        }
        wrapper.setAttribute("data-ms-outline-mode", state.mode);
        nativeTab.className = state.mode === "native" ? "ms-lo-seg-btn is-active" : "ms-lo-seg-btn";
        aiTab.className = state.mode === "ai" ? "ms-lo-seg-btn is-active" : "ms-lo-seg-btn";
        annTab.className = state.mode === "annotate" ? "ms-lo-seg-btn is-active" : "ms-lo-seg-btn";
        bindNativeSearchInput();
        if (state.mode === "ai" || state.mode === "annotate") render();
      };
      nativeTab.addEventListener("click", () => setMode("native"));
      aiTab.addEventListener("click", () => setMode("ai"));
      annTab.addEventListener("click", () => setMode("annotate"));
      wrapper.setAttribute("data-ms-outline-mode", state.mode);
      nativeTab.className = state.mode === "native" ? "ms-lo-seg-btn is-active" : "ms-lo-seg-btn";
      aiTab.className = state.mode === "ai" ? "ms-lo-seg-btn is-active" : "ms-lo-seg-btn";
      annTab.className = state.mode === "annotate" ? "ms-lo-seg-btn is-active" : "ms-lo-seg-btn";

      const jumpToPage = (pageNum, secId = "") => {
        if (secId) {
          state.activeSectionId = secId;
          render();
        }
        const p = Math.max(1, Math.floor(Number(pageNum) || 0));
        if (!p) return;
        try {
          if (typeof reader.navigate === "function") {
            void reader.navigate({ pageIndex: p - 1 });
            return;
          }
          if (reader._internalReader && typeof reader._internalReader.navigate === "function") {
            void reader._internalReader.navigate({ pageIndex: p - 1 });
            return;
          }
        } catch {}
        void this.navigateToPaperPage(canonicalItem, p, hostWin);
      };

      const renderSettingsBox = () => {
        const draft = state.draftSettings || JSON.parse(JSON.stringify(this.loadOutlineSettings()));
        state.draftSettings = draft;
        const box = createHtmlEl(rDoc, "div", "ms-lo-settings");

        const hdr = createHtmlEl(rDoc, "div", "ms-lo-set-hdr");
        hdr.appendChild(createHtmlEl(rDoc, "span", "", "AI 大纲设置"));
        const closeX = createHtmlEl(rDoc, "button", "ms-lo-mini", "✕");
        closeX.type = "button";
        closeX.addEventListener("click", () => {
          state.settingsOpen = false;
          state.draftSettings = null;
          render();
        });
        hdr.appendChild(closeX);
        box.appendChild(hdr);

        // 1. Prompt presets
        const pSec = createHtmlEl(rDoc, "div");
        pSec.appendChild(createHtmlEl(rDoc, "div", "ms-lo-set-lbl", "提示词"));
        pSec.appendChild(createHtmlEl(rDoc, "div", "ms-lo-set-sub", "定义章节总结的风格、长度与输出语言。"));
        const pRow = createHtmlEl(rDoc, "div", "ms-lo-preset-row");
        for (const pr of draft.presets) {
          const isAct = pr.id === draft.activePresetId;
          const chip = createHtmlEl(rDoc, "button", isAct ? "ms-lo-preset-chip is-active" : "ms-lo-preset-chip");
          chip.type = "button";
          chip.appendChild(createHtmlEl(rDoc, "span", "", isAct ? `✓ ${pr.name}` : pr.name));
          chip.addEventListener("click", () => {
            draft.activePresetId = pr.id;
            render();
          });
          pRow.appendChild(chip);
        }
        const addBtn = createHtmlEl(rDoc, "button", "ms-lo-preset-chip", "+");
        addBtn.type = "button";
        addBtn.title = "新增自定义提示词预设";
        addBtn.addEventListener("click", () => {
          const id = `custom-${Date.now().toString(36)}`;
          draft.presets.push({
            id,
            name: `自定义${draft.presets.length - 2 > 0 ? draft.presets.length - 2 : 1}`,
            prompt: "请按章节逐段提炼研究逻辑、核心公式与实验结论，每段不超过 70 字，使用中文输出。",
          });
          draft.activePresetId = id;
          render();
        });
        pRow.appendChild(addBtn);
        if (draft.presets.length > 1 && !["default", "deep", "brief"].includes(draft.activePresetId)) {
          const delBtn = createHtmlEl(rDoc, "button", "ms-lo-preset-chip", "删除");
          delBtn.type = "button";
          delBtn.addEventListener("click", () => {
            draft.presets = draft.presets.filter((x) => x.id !== draft.activePresetId);
            draft.activePresetId = draft.presets[0].id;
            render();
          });
          pRow.appendChild(delBtn);
        }
        pSec.appendChild(pRow);

        const activePreset = draft.presets.find((x) => x.id === draft.activePresetId) || draft.presets[0];
        const ta = createHtmlEl(rDoc, "textarea", "ms-lo-textarea");
        ta.value = activePreset.prompt;
        ta.addEventListener("input", () => {
          activePreset.prompt = ta.value;
        });
        pSec.appendChild(ta);
        box.appendChild(pSec);

        // 2. Depth selector
        const dRow = createHtmlEl(rDoc, "div", "ms-lo-row-inline");
        dRow.appendChild(createHtmlEl(rDoc, "span", "ms-lo-set-lbl", "大纲总结深度"));
        const dSel = createHtmlEl(rDoc, "select", "ms-lo-select");
        for (const [val, lbl] of [[0, "所有层级"], [1, "仅一级章节"], [2, "一至二级章节"]]) {
          const opt = createHtmlEl(rDoc, "option", "", lbl);
          opt.value = String(val);
          if (draft.maxDepth === val) opt.selected = true;
          dSel.appendChild(opt);
        }
        dSel.addEventListener("change", () => {
          draft.maxDepth = Number(dSel.value) || 0;
        });
        dRow.appendChild(dSel);
        box.appendChild(dRow);

        // 3. Translate titles toggle
        const trLbl = createHtmlEl(rDoc, "label", "ms-lo-chk");
        const trChk = createHtmlEl(rDoc, "input");
        trChk.type = "checkbox";
        trChk.checked = draft.translateTitles !== false;
        trChk.addEventListener("change", () => { draft.translateTitles = trChk.checked; });
        trLbl.appendChild(trChk);
        trLbl.appendChild(createHtmlEl(rDoc, "span", "", "翻译章节标题为中文"));
        box.appendChild(trLbl);

        // 4. Auto save note toggle
        const snLbl = createHtmlEl(rDoc, "label", "ms-lo-chk");
        const snChk = createHtmlEl(rDoc, "input");
        snChk.type = "checkbox";
        snChk.checked = Boolean(draft.autoSaveNote);
        snChk.addEventListener("change", () => { draft.autoSaveNote = snChk.checked; });
        snLbl.appendChild(snChk);
        snLbl.appendChild(createHtmlEl(rDoc, "span", "", "AI 大纲生成后自动保存为笔记"));
        box.appendChild(snLbl);

        // 5. Per-PDF page range
        const pgSec = createHtmlEl(rDoc, "div");
        const pgRow = createHtmlEl(rDoc, "div", "ms-lo-row-inline");
        pgRow.appendChild(createHtmlEl(rDoc, "span", "ms-lo-set-lbl", "本 PDF 生成页面"));
        const rSeg = createHtmlEl(rDoc, "div", "ms-lo-range-seg");
        const allBtn = createHtmlEl(rDoc, "button", state.pageScope === "all" ? "ms-lo-range-btn is-active" : "ms-lo-range-btn", "全文");
        allBtn.type = "button";
        const rngBtn = createHtmlEl(rDoc, "button", state.pageScope === "range" ? "ms-lo-range-btn is-active" : "ms-lo-range-btn", "指定范围");
        rngBtn.type = "button";
        allBtn.addEventListener("click", () => { state.pageScope = "all"; render(); });
        rngBtn.addEventListener("click", () => { state.pageScope = "range"; render(); });
        rSeg.appendChild(allBtn);
        rSeg.appendChild(rngBtn);
        pgRow.appendChild(rSeg);
        pgSec.appendChild(pgRow);

        if (state.pageScope === "range") {
          const inpRow = createHtmlEl(rDoc, "div", "ms-lo-row-inline");
          inpRow.style.marginTop = "6px";
          inpRow.appendChild(createHtmlEl(rDoc, "span", "ms-lo-set-sub", "页码范围："));
          const inputs = createHtmlEl(rDoc, "div", "ms-lo-row-inline");
          const sIn = createHtmlEl(rDoc, "input", "ms-lo-num");
          sIn.type = "number";
          sIn.min = "1";
          sIn.placeholder = "起始";
          sIn.value = state.pageStart || "1";
          sIn.addEventListener("input", () => { state.pageStart = sIn.value; });
          const eIn = createHtmlEl(rDoc, "input", "ms-lo-num");
          eIn.type = "number";
          eIn.min = "1";
          eIn.placeholder = "结束";
          eIn.value = state.pageEnd || "5";
          eIn.addEventListener("input", () => { state.pageEnd = eIn.value; });
          inputs.appendChild(sIn);
          inputs.appendChild(createHtmlEl(rDoc, "span", "ms-lo-set-sub", "-"));
          inputs.appendChild(eIn);
          inpRow.appendChild(inputs);
          pgSec.appendChild(inpRow);
        }
        box.appendChild(pgSec);

        // Footer buttons
        const foot = createHtmlEl(rDoc, "div", "ms-lo-set-foot");
        const cancelBtn = createHtmlEl(rDoc, "button", "ms-lo-btn", "取消");
        cancelBtn.type = "button";
        cancelBtn.addEventListener("click", () => {
          state.settingsOpen = false;
          state.draftSettings = null;
          render();
        });
        const saveBtn = createHtmlEl(rDoc, "button", "ms-lo-btn", "保存");
        saveBtn.type = "button";
        saveBtn.addEventListener("click", () => {
          this.saveOutlineSettings(draft);
          state.settingsOpen = false;
          state.draftSettings = null;
          render();
        });
        const genBtn = createHtmlEl(rDoc, "button", "ms-lo-btn ms-lo-btn-primary", "保存并生成");
        genBtn.type = "button";
        genBtn.addEventListener("click", () => {
          const saved = this.saveOutlineSettings(draft);
          state.settingsOpen = false;
          state.draftSettings = null;
          const pRange = state.pageScope === "range"
            ? { start: Number(state.pageStart) || 1, end: Number(state.pageEnd) || (Number(state.pageStart) || 1) }
            : null;
          render();
          void this.generateAiOutlineForPaper(canonicalItem, {
            hostWin,
            reader,
            pageRange: pRange,
            settingsOverride: saved,
          });
        });
        foot.appendChild(cancelBtn);
        foot.appendChild(saveBtn);
        foot.appendChild(genBtn);
        box.appendChild(foot);
        return box;
      };

      const renderAutoAnnotatePane = () => {
        const aa = session.autoAnnotations;
        const hasAa = Boolean(aa && ((Array.isArray(aa.highlights) && aa.highlights.length) || (aa.evaluation && aa.evaluation.oneLiner)));

        const barWrap = createHtmlEl(rDoc, "div", "ms-lo-toolbar-wrap");
        const bar = createHtmlEl(rDoc, "div", "ms-lo-toolbar");

        const runBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        runBtn.type = "button";
        runBtn.title = hasAa ? "重新生成 AI 自动标注与文献评价" : "一键 AI 自动标注 PDF 原文并生成评价";
        runBtn.disabled = Boolean(session.autoAnnotateStreaming);
        runBtn.appendChild(createSvgIcon(rDoc, [
          { d: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" },
        ], 14, { strokeWidth: 1.8 }));
        runBtn.addEventListener("click", () => {
          void this.generateAutoAnnotationsForPaper(canonicalItem, { hostWin, reader });
        });

        const noteBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        noteBtn.type = "button";
        noteBtn.title = "将文献评价与重点标注存为 Zotero 子笔记";
        noteBtn.disabled = !hasAa || Boolean(session.autoAnnotateStreaming);
        noteBtn.appendChild(createSvgIcon(rDoc, [
          { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" },
          { d: "M14 2v6h6M8 13h8M8 17h5" },
        ], 13));
        noteBtn.addEventListener("click", async () => {
          if (!hasAa) return;
          noteBtn.disabled = true;
          try {
            await this.saveAutoAnnotateSummaryAsNote(canonicalItem, {
              title: (session.contextInfo && session.contextInfo.title) || "",
              modeLabel: aa.modeLabel || "本地全文",
              autoAnnotations: aa,
            });
            noteBtn.title = "已保存为 Zotero 子笔记 ✓";
          } catch (err) {
            session.autoAnnotateError = (err && err.message) || "保存评价笔记失败";
            render();
          } finally {
            noteBtn.disabled = false;
          }
        });

        const clearBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        clearBtn.type = "button";
        clearBtn.title = "清空本篇 PDF 上所有明识 AI 自动生成的标注";
        clearBtn.disabled = Boolean(session.autoAnnotateStreaming);
        clearBtn.appendChild(createSvgIcon(rDoc, [
          { d: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" },
        ], 13));
        clearBtn.addEventListener("click", async () => {
          clearBtn.disabled = true;
          try {
            await this.clearAiAutoAnnotationsForPaper(canonicalItem, { reader });
          } catch (err) {
            session.autoAnnotateError = (err && err.message) || "清空 AI 标注失败";
            render();
          } finally {
            clearBtn.disabled = false;
          }
        });

        const beSideBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        beSideBtn.type = "button";
        beSideBtn.title = "在新页签中打开本文「文献鸟瞰」交互画布";
        beSideBtn.appendChild(createSvgIcon(rDoc, [
          { tag: "rect", x: 3, y: 3, width: 7, height: 7, rx: 1.5 },
          { tag: "rect", x: 14, y: 3, width: 7, height: 7, rx: 1.5 },
          { tag: "rect", x: 8.5, y: 14, width: 7, height: 7, rx: 1.5 },
          { d: "M10 6.5h4M12 10v4" },
        ], 13));
        beSideBtn.addEventListener("click", () => {
          void this.openBirdseyeCanvasForItem(canonicalItem, { hostWin, autoGenerate: true, reader });
        });

        bar.appendChild(runBtn);
        bar.appendChild(noteBtn);
        bar.appendChild(beSideBtn);
        bar.appendChild(clearBtn);
        barWrap.appendChild(bar);
        pane.appendChild(barWrap);

        if (session.autoAnnotateError) {
          const errBox = createHtmlEl(rDoc, "div", "ms-lo-err");
          errBox.appendChild(createHtmlEl(rDoc, "span", "ms-lo-err-text", session.autoAnnotateError));
          if (!session.autoAnnotateStreaming) {
            const retryBtn = createHtmlEl(rDoc, "button", "ms-lo-err-retry", "重试");
            retryBtn.type = "button";
            retryBtn.addEventListener("click", () => {
              void this.generateAutoAnnotationsForPaper(canonicalItem, { hostWin, reader });
            });
            errBox.appendChild(retryBtn);
          }
          pane.appendChild(errBox);
        }

        if (session.autoAnnotateStreaming) {
          if (session.autoAnnotateReasoning) {
            const isOpen = Boolean(session.autoAnnotateReasoningOpen);
            const tBox = createHtmlEl(rDoc, "div", isOpen ? "ms-lo-think is-open" : "ms-lo-think");
            tBox.dataset.msLiveLoThink = "1";
            const tHead = createHtmlEl(rDoc, "button", "ms-lo-think-head");
            tHead.type = "button";
            tHead.appendChild(createHtmlEl(rDoc, "span", "ms-lo-think-dot"));
            const secVal = session.autoAnnotateReasoningDurationMs > 0 ? (session.autoAnnotateReasoningDurationMs / 1000).toFixed(1) : "";
            tHead.appendChild(createHtmlEl(rDoc, "span", "ms-lo-think-lbl", secVal ? `深度思考中… ${secVal}s` : "深度思考中…"));
            const tBody = createHtmlEl(rDoc, "div", "ms-lo-think-body", session.autoAnnotateReasoning);
            bindThinkBodySmartScroll(tBody);
            tHead.addEventListener("click", () => {
              session.autoAnnotateReasoningOpen = !session.autoAnnotateReasoningOpen;
              session.autoAnnotateReasoningUserToggled = true;
              tBox.className = session.autoAnnotateReasoningOpen ? "ms-lo-think is-open" : "ms-lo-think";
              syncThinkBodyScroll(tBody, session.autoAnnotateReasoningOpen);
            });
            tBox.appendChild(tHead);
            tBox.appendChild(tBody);
            pane.appendChild(tBox);
            syncThinkBodyScroll(tBody, isOpen);
          }
          const ld = createHtmlEl(rDoc, "div", "ms-lo-empty");
          ld.appendChild(createMingSeekLogoSvg(rDoc, 30));
          ld.appendChild(createHtmlEl(rDoc, "p", "ms-lo-empty-sub", session.autoAnnotateProgress || "正在分析全文并写入 PDF 高亮标注…"));
          const stopBtn = createHtmlEl(rDoc, "button", "ms-lo-btn", "停止标注");
          stopBtn.type = "button";
          stopBtn.addEventListener("click", () => {
            if (session.autoAnnotateAbortController) {
              try { session.autoAnnotateAbortController.abort(); } catch {}
            }
          });
          ld.appendChild(stopBtn);
          pane.appendChild(ld);
          return;
        }

        if (!hasAa) {
          const empty = createHtmlEl(rDoc, "div", "ms-lo-empty");
          empty.appendChild(createMingSeekLogoSvg(rDoc, 32));
          empty.appendChild(createHtmlEl(rDoc, "h4", "ms-lo-empty-title", "AI 自动标注与评价"));
          empty.appendChild(createHtmlEl(rDoc, "p", "ms-lo-empty-sub", "AI 自动通读全文，按研究问题 / 核心方法 / 关键结论 / 局限反思 / 定义公式 5 色高亮原文并附中文解读与综合评价。"));
          const genBtn = createHtmlEl(rDoc, "button", "ms-lo-btn ms-lo-btn-primary", "一键 AI 自动标注");
          genBtn.type = "button";
          genBtn.dataset.msAct = "run-auto-annotate";
          genBtn.addEventListener("click", () => {
            void this.generateAutoAnnotationsForPaper(canonicalItem, { hostWin, reader });
          });
          empty.appendChild(genBtn);
          pane.appendChild(empty);
          return;
        }

        // Evaluation summary card
        const ev = aa.evaluation;
        if (ev && (ev.oneLiner || ev.score > 0 || (ev.strengths && ev.strengths.length))) {
          const card = createHtmlEl(rDoc, "div", "ms-aa-eval");
          const eh = createHtmlEl(rDoc, "div", "ms-aa-eval-hdr");
          eh.appendChild(createHtmlEl(rDoc, "span", "ms-aa-eval-title", "文献综合评价"));
          if (ev.score > 0) {
            eh.appendChild(createHtmlEl(rDoc, "span", "ms-aa-score", `${ev.score} / 10`));
          }
          card.appendChild(eh);
          if (ev.oneLiner) {
            card.appendChild(createHtmlEl(rDoc, "p", "ms-aa-oneliner", ev.oneLiner));
          }
          if (Array.isArray(ev.strengths) && ev.strengths.length) {
            card.appendChild(createHtmlEl(rDoc, "div", "ms-aa-eval-sub", "亮点"));
            const ul = createHtmlEl(rDoc, "ul", "ms-aa-eval-list");
            for (const s of ev.strengths) ul.appendChild(createHtmlEl(rDoc, "li", "", s));
            card.appendChild(ul);
          }
          if (Array.isArray(ev.weaknesses) && ev.weaknesses.length) {
            card.appendChild(createHtmlEl(rDoc, "div", "ms-aa-eval-sub", "局限"));
            const ul = createHtmlEl(rDoc, "ul", "ms-aa-eval-list");
            for (const w of ev.weaknesses) ul.appendChild(createHtmlEl(rDoc, "li", "", w));
            card.appendChild(ul);
          }
          if (ev.readingAdvice) {
            card.appendChild(createHtmlEl(rDoc, "div", "ms-aa-eval-sub", `精读建议：${ev.readingAdvice}`));
          }
          pane.appendChild(card);
        }

        // Category filter pills
        const allHighlights = Array.isArray(aa.highlights) ? aa.highlights : [];
        const cats = (copilotMod && copilotMod.AUTO_ANNOTATE_CATEGORIES) || [];
        const catRow = createHtmlEl(rDoc, "div", "ms-aa-cats");
        const allPill = createHtmlEl(rDoc, "button", state.annotateCategoryFilter === "all" ? "ms-aa-cat-pill is-active" : "ms-aa-cat-pill", `全部 (${allHighlights.length})`);
        allPill.type = "button";
        allPill.addEventListener("click", () => { state.annotateCategoryFilter = "all"; render(); });
        catRow.appendChild(allPill);
        for (const c of cats) {
          const cnt = allHighlights.filter((h) => h.category === c.id).length;
          if (!cnt) continue;
          const pill = createHtmlEl(rDoc, "button", state.annotateCategoryFilter === c.id ? "ms-aa-cat-pill is-active" : "ms-aa-cat-pill");
          pill.type = "button";
          const dot = createHtmlEl(rDoc, "span", "ms-aa-dot");
          dot.style.background = c.color;
          pill.appendChild(dot);
          pill.appendChild(rDoc.createTextNode(`${c.label} (${cnt})`));
          pill.addEventListener("click", () => { state.annotateCategoryFilter = c.id; render(); });
          catRow.appendChild(pill);
        }
        pane.appendChild(catRow);

        const kw = String(state.filterQuery || "").trim().toLowerCase();
        const filtered = allHighlights.filter((h) => {
          if (state.annotateCategoryFilter !== "all" && h.category !== state.annotateCategoryFilter) return false;
          if (!kw) return true;
          return String(h.quote || "").toLowerCase().includes(kw)
            || String(h.comment || "").toLowerCase().includes(kw)
            || String(h.categoryLabel || "").toLowerCase().includes(kw);
        });

        const listEl = createHtmlEl(rDoc, "div", "ms-aa-list");
        for (const h of filtered) {
          const cEl = createHtmlEl(rDoc, "div", "ms-aa-card");
          cEl.style.borderLeftColor = h.color || "#2ea8e5";
          cEl.title = `点击跳转到第 ${h.page} 页该条 PDF 标注`;
          const ch = createHtmlEl(rDoc, "div", "ms-aa-card-head");
          ch.appendChild(createHtmlEl(rDoc, "span", "ms-aa-card-cat", h.categoryLabel || "重点"));
          ch.appendChild(createHtmlEl(rDoc, "span", "ms-aa-card-pg", `P${h.page}${h.matched ? " · 高亮" : " · 批注"}`));
          cEl.appendChild(ch);
          if (h.quote) {
            const qP = createHtmlEl(rDoc, "p", "ms-aa-card-quote");
            const rawQ = `“${h.quote}”`;
            const normQ = copilotMod && typeof copilotMod.normalizeBareMathInText === "function" ? copilotMod.normalizeBareMathInText(rawQ) : rawQ;
            appendInlineMarkdownNodes(rDoc, qP, normQ, copilotMod, (pNum) => jumpToPage(pNum));
            cEl.appendChild(qP);
          }
          if (h.comment) {
            const cmtP = createHtmlEl(rDoc, "p", "ms-aa-card-cmt");
            const normCmt = copilotMod && typeof copilotMod.normalizeBareMathInText === "function" ? copilotMod.normalizeBareMathInText(h.comment) : h.comment;
            appendInlineMarkdownNodes(rDoc, cmtP, normCmt, copilotMod, (pNum) => jumpToPage(pNum));
            cEl.appendChild(cmtP);
          }
          cEl.addEventListener("click", (ev) => {
            // Avoid jumping if user just dragged to copy text inside the card or clicked an inline page citation
            if (ev && ev.target && typeof ev.target.closest === "function" && ev.target.closest(".ms-cite-pill, a, button")) {
              return;
            }
            try {
              const selTxt = rDoc.defaultView && rDoc.defaultView.getSelection ? String(rDoc.defaultView.getSelection().toString() || "").trim() : "";
              if (selTxt) return;
            } catch {}
            for (const sib of listEl.querySelectorAll(".ms-aa-card.is-active")) {
              sib.classList.remove("is-active");
            }
            cEl.classList.add("is-active");
            void this._jumpToAutoAnnotationInReader(reader, canonicalItem, h, hostWin);
          });
          listEl.appendChild(cEl);
        }
        pane.appendChild(listEl);

        const foot = createHtmlEl(rDoc, "div", "ms-lo-foot");
        foot.appendChild(createHtmlEl(rDoc, "span", "", `已标 ${allHighlights.length} 处（原文高亮 ${allHighlights.filter((x) => x.matched).length}）`));
        foot.appendChild(createHtmlEl(rDoc, "span", "", aa.model || "AI 标注"));
        pane.appendChild(foot);
      };

      const render = () => {
        if (!pane.isConnected) return;
        const settings = this.loadOutlineSettings();
        pane.style.setProperty("--ms-lo-fs", `${settings.fontSize || 13}px`);
        while (pane.firstChild) pane.removeChild(pane.firstChild);
        if (state.mode === "annotate") {
          renderAutoAnnotatePane();
          return;
        }

        const outline = session.outline;
        const hasOutline = Boolean(outline && Array.isArray(outline.sections) && outline.sections.length);

        // Compact GPT Pro action toolbar: A- | A+ | Collapse/Expand | Copy | Save Note | Settings/Generate
        const barWrap = createHtmlEl(rDoc, "div", "ms-lo-bar-wrap");
        const bar = createHtmlEl(rDoc, "div", "ms-lo-bar");

        const decBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn", "A-");
        decBtn.type = "button";
        decBtn.title = "缩小大纲字体";
        decBtn.disabled = (settings.fontSize || 13) <= 11;
        decBtn.addEventListener("click", () => {
          this.saveOutlineSettings({ ...settings, fontSize: Math.max(11, (settings.fontSize || 13) - 1) });
        });

        const incBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn", "A+");
        incBtn.type = "button";
        incBtn.title = "放大大纲字体";
        incBtn.disabled = (settings.fontSize || 13) >= 18;
        incBtn.addEventListener("click", () => {
          this.saveOutlineSettings({ ...settings, fontSize: Math.min(18, (settings.fontSize || 13) + 1) });
        });

        const allCollapsed = hasOutline && outline.sections.every((s) => session.outlineCollapsedIds && session.outlineCollapsedIds.has(s.id));
        const foldBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        foldBtn.type = "button";
        foldBtn.title = allCollapsed ? "展开全部章节" : "折叠全部章节";
        foldBtn.disabled = !hasOutline || session.outlineStreaming;
        foldBtn.appendChild(createSvgIcon(rDoc, allCollapsed
          ? [{ d: "M7 8l5 5 5-5" }, { d: "M7 14l5 5 5-5" }]
          : [{ d: "M7 15l5-5 5 5" }, { d: "M7 9l5-5 5 5" }], 14));
        foldBtn.addEventListener("click", () => {
          if (!hasOutline) return;
          if (!session.outlineCollapsedIds) session.outlineCollapsedIds = new Set();
          if (allCollapsed) {
            session.outlineCollapsedIds.clear();
          } else {
            for (const sec of outline.sections) session.outlineCollapsedIds.add(sec.id);
          }
          render();
        });

        const copyBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        copyBtn.type = "button";
        copyBtn.title = "复制 AI 大纲（Markdown）";
        copyBtn.disabled = !hasOutline || session.outlineStreaming;
        copyBtn.appendChild(createSvgIcon(rDoc, [
          { tag: "rect", x: 9, y: 9, width: 13, height: 13, rx: 2 },
          { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" },
        ], 13));
        copyBtn.addEventListener("click", () => {
          if (!hasOutline || !copilotMod) return;
          const md = copilotMod.buildOutlinePlainMarkdown({
            title: (session.contextInfo && session.contextInfo.title) || "",
            outline,
          });
          const ok = this._copyTextToClipboard(md, hostWin);
          copyBtn.textContent = ok ? "✓" : "!";
          const setTo = getWinGlobal("setTimeout", hostWin);
          if (setTo) {
            setTo.call(hostWin, () => render(), 1200);
          }
        });

        const noteBtn = createHtmlEl(rDoc, "button", "ms-lo-tool-btn");
        noteBtn.type = "button";
        noteBtn.title = "将 AI 大纲保存为 Zotero 子笔记";
        noteBtn.disabled = !hasOutline || session.outlineStreaming;
        noteBtn.appendChild(createSvgIcon(rDoc, [
          { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" },
          { d: "M14 2v6h6M8 13h8M8 17h5" },
        ], 13));
        noteBtn.addEventListener("click", async () => {
          if (!hasOutline) return;
          noteBtn.disabled = true;
          try {
            await this.saveOutlineAsNote(canonicalItem, {
              title: (session.contextInfo && session.contextInfo.title) || "",
              modeLabel: (session.contextInfo && session.contextInfo.modeLabel) || "本地全文",
              outline,
            });
          } catch (err) {
            session.outlineError = (err && err.message) || "保存大纲笔记失败";
            render();
          } finally {
            noteBtn.disabled = false;
          }
        });

        const sparkBtn = createHtmlEl(rDoc, "button", state.settingsOpen ? "ms-lo-tool-btn is-active" : "ms-lo-tool-btn");
        sparkBtn.type = "button";
        sparkBtn.title = "AI 大纲设置（提示词、层级深度、页码范围与重新生成）";
        sparkBtn.appendChild(createSvgIcon(rDoc, [
          { d: "M11 4l1.6 4.8L17.4 10.4l-4.8 1.6L11 16.8l-1.6-4.8L4.6 10.4l4.8-1.6z" },
          { d: "M19 3v4M17 5h4" },
        ], 15, { strokeWidth: 1.7 }));
        sparkBtn.addEventListener("click", () => {
          state.settingsOpen = !state.settingsOpen;
          if (!state.settingsOpen) state.draftSettings = null;
          render();
        });

        bar.appendChild(decBtn);
        bar.appendChild(incBtn);
        bar.appendChild(foldBtn);
        bar.appendChild(copyBtn);
        bar.appendChild(noteBtn);
        bar.appendChild(sparkBtn);
        barWrap.appendChild(bar);
        pane.appendChild(barWrap);

        if (state.settingsOpen) {
          pane.appendChild(renderSettingsBox());
        }

        if (session.outlineError) {
          const errBox = createHtmlEl(rDoc, "div", "ms-lo-err");
          errBox.appendChild(createHtmlEl(rDoc, "span", "ms-lo-err-text", session.outlineError));
          if (!session.outlineStreaming) {
            const retryBtn = createHtmlEl(rDoc, "button", "ms-lo-err-retry", "重试");
            retryBtn.type = "button";
            retryBtn.addEventListener("click", () => {
              void this.generateAiOutlineForPaper(canonicalItem, { hostWin, reader });
            });
            errBox.appendChild(retryBtn);
          }
          pane.appendChild(errBox);
        }

        if (session.outlineStreaming) {
          if (session.outlineReasoning) {
            const isOpen = Boolean(session.outlineReasoningOpen);
            const tBox = createHtmlEl(rDoc, "div", isOpen ? "ms-lo-think is-open" : "ms-lo-think");
            tBox.dataset.msLiveLoThink = "1";
            const tHead = createHtmlEl(rDoc, "button", "ms-lo-think-head");
            tHead.type = "button";
            tHead.appendChild(createHtmlEl(rDoc, "span", "ms-lo-think-dot"));
            const secVal = session.outlineReasoningDurationMs > 0 ? (session.outlineReasoningDurationMs / 1000).toFixed(1) : "";
            const lblSpan = createHtmlEl(rDoc, "span", "ms-lo-think-lbl", secVal ? `深度思考中… ${secVal}s` : "深度思考中…");
            tHead.appendChild(lblSpan);
            const tBody = createHtmlEl(rDoc, "div", "ms-lo-think-body", session.outlineReasoning);
            bindThinkBodySmartScroll(tBody);
            tHead.addEventListener("click", () => {
              session.outlineReasoningOpen = !session.outlineReasoningOpen;
              session.outlineReasoningUserToggled = true;
              tBox.className = session.outlineReasoningOpen ? "ms-lo-think is-open" : "ms-lo-think";
              syncThinkBodyScroll(tBody, session.outlineReasoningOpen);
            });
            tBox.appendChild(tHead);
            tBox.appendChild(tBody);
            pane.appendChild(tBox);
            syncThinkBodyScroll(tBody, isOpen);
          }
          const ld = createHtmlEl(rDoc, "div", "ms-lo-empty");
          ld.appendChild(createMingSeekLogoSvg(rDoc, 30));
          ld.appendChild(createHtmlEl(rDoc, "p", "ms-lo-empty-sub", "正在按章节提炼逐段摘要与页码…"));
          const stopBtn = createHtmlEl(rDoc, "button", "ms-lo-btn", "停止生成");
          stopBtn.type = "button";
          stopBtn.addEventListener("click", () => {
            if (session.outlineAbortController) {
              try { session.outlineAbortController.abort(); } catch {}
            }
          });
          ld.appendChild(stopBtn);
          pane.appendChild(ld);
          return;
        }

        if (!hasOutline) {
          const empty = createHtmlEl(rDoc, "div", "ms-lo-empty");
          empty.appendChild(createMingSeekLogoSvg(rDoc, 34));
          empty.appendChild(createHtmlEl(rDoc, "h4", "ms-lo-empty-title", "AI 章节逐段大纲"));
          empty.appendChild(createHtmlEl(rDoc, "p", "ms-lo-empty-sub", "左栏看大纲跳原文，右栏同步 AI 问答，点任一章节还可直接向右侧追问。"));
          const genBtn = createHtmlEl(rDoc, "button", "ms-lo-btn ms-lo-btn-primary", "一键生成 AI 大纲");
          genBtn.type = "button";
          genBtn.addEventListener("click", () => {
            void this.generateAiOutlineForPaper(canonicalItem, { hostWin, reader });
          });
          empty.appendChild(genBtn);
          pane.appendChild(empty);
          return;
        }

        const tree = createHtmlEl(rDoc, "div", "ms-lo-tree");
        const kw = String(state.filterQuery || "").trim().toLowerCase();

        // Optional clean collapsible top node for oneLiner (pure native tree harmony, zero heavy box)
        if (outline.oneLiner && (!kw || outline.oneLiner.toLowerCase().includes(kw))) {
          const oneId = "__one_liner__";
          const isCol = Boolean(session.outlineCollapsedIds && session.outlineCollapsedIds.has(oneId));
          const nEl = createHtmlEl(rDoc, "div", `ms-lo-node is-l1${isCol ? " is-collapsed" : ""}`);
          const hRow = createHtmlEl(rDoc, "div", "ms-lo-head");
          const chev = createHtmlEl(rDoc, "button", "ms-lo-chev");
          chev.type = "button";
          chev.appendChild(createSvgIcon(rDoc, [{ d: "M6 9l6 6 6-6" }], 12, { strokeWidth: 2 }));
          chev.addEventListener("click", () => {
            if (!session.outlineCollapsedIds) session.outlineCollapsedIds = new Set();
            if (session.outlineCollapsedIds.has(oneId)) session.outlineCollapsedIds.delete(oneId);
            else session.outlineCollapsedIds.add(oneId);
            render();
          });
          const tBtn = createHtmlEl(rDoc, "button", state.activeSectionId === oneId ? "ms-lo-title is-active" : "ms-lo-title", "核心速览");
          tBtn.type = "button";
          tBtn.addEventListener("click", () => chev.click());
          hRow.appendChild(chev);
          const oneWrap = createHtmlEl(rDoc, "div", "ms-lo-title-wrap");
          oneWrap.appendChild(tBtn);
          hRow.appendChild(oneWrap);
          nEl.appendChild(hRow);
          const pWrap = createHtmlEl(rDoc, "div", "ms-lo-paras");
          const pDiv = createHtmlEl(rDoc, "div", "ms-lo-para");
          const normOne = copilotMod && typeof copilotMod.normalizeBareMathInText === "function" ? copilotMod.normalizeBareMathInText(outline.oneLiner) : outline.oneLiner;
          appendInlineMarkdownNodes(rDoc, pDiv, normOne, copilotMod, (pNum) => jumpToPage(pNum, oneId));
          pWrap.appendChild(pDiv);
          nEl.appendChild(pWrap);
          tree.appendChild(nEl);
        }

        const sections = outline.sections.filter((sec) => {
          if (!kw) return true;
          if (String(sec.title || "").toLowerCase().includes(kw)) return true;
          const paras = Array.isArray(sec.paragraphs) && sec.paragraphs.length ? sec.paragraphs : [];
          if (paras.some((p) => String(p.text || "").toLowerCase().includes(kw))) return true;
          return String(sec.summary || "").toLowerCase().includes(kw);
        });

        if (!sections.length) {
          const nf = createHtmlEl(rDoc, "div", "ms-lo-empty");
          nf.appendChild(createHtmlEl(rDoc, "p", "ms-lo-empty-sub", `未找到包含「${state.filterQuery}」的大纲内容`));
          tree.appendChild(nf);
        }

        for (const sec of sections) {
          const paras = Array.isArray(sec.paragraphs) && sec.paragraphs.length
            ? sec.paragraphs
            : (sec.summary ? [{ text: sec.summary, page: sec.page }] : []);
          const isCol = Boolean(session.outlineCollapsedIds && session.outlineCollapsedIds.has(sec.id));
          const isAct = state.activeSectionId === sec.id;
          const lvlCls = sec.level === 1 ? "is-l1" : (sec.level === 2 ? "is-l2" : "is-l3");
          const nodeEl = createHtmlEl(rDoc, "div", `ms-lo-node ${lvlCls}${isCol ? " is-collapsed" : ""}`);

          const headEl = createHtmlEl(rDoc, "div", isAct ? "ms-lo-head is-active-row" : "ms-lo-head");
          const chevBtn = createHtmlEl(rDoc, "button", "ms-lo-chev");
          chevBtn.type = "button";
          if (paras.length) {
            chevBtn.appendChild(createSvgIcon(rDoc, [{ d: "M6 9l6 6 6-6" }], 12, { strokeWidth: 2 }));
            chevBtn.addEventListener("click", () => {
              if (!session.outlineCollapsedIds) session.outlineCollapsedIds = new Set();
              if (session.outlineCollapsedIds.has(sec.id)) session.outlineCollapsedIds.delete(sec.id);
              else session.outlineCollapsedIds.add(sec.id);
              render();
            });
          }
          headEl.appendChild(chevBtn);

          const titleBtn = createHtmlEl(rDoc, "button", isAct ? "ms-lo-title is-active" : "ms-lo-title");
          const normTitle = copilotMod && typeof copilotMod.normalizeBareMathInText === "function" ? copilotMod.normalizeBareMathInText(sec.title) : sec.title;
          appendInlineMarkdownNodes(rDoc, titleBtn, normTitle, copilotMod, null);
          titleBtn.type = "button";
          titleBtn.title = sec.page > 0 ? `点击跳转到第 ${sec.page} 页` : sec.title;
          titleBtn.addEventListener("click", () => {
            if (sec.page > 0) {
              jumpToPage(sec.page, sec.id);
            } else if (paras.length) {
              chevBtn.click();
            }
          });
          const titleWrap = createHtmlEl(rDoc, "div", "ms-lo-title-wrap");
          titleWrap.appendChild(titleBtn);
          headEl.appendChild(titleWrap);

          const acts = createHtmlEl(rDoc, "div", "ms-lo-row-acts");
          if (sec.page > 0) {
            const pBtn = createHtmlEl(rDoc, "button", "ms-lo-mini", `P${sec.page}`);
            pBtn.type = "button";
            pBtn.title = `跳至第 ${sec.page} 页`;
            pBtn.addEventListener("click", () => jumpToPage(sec.page, sec.id));
            acts.appendChild(pBtn);
          }
          const askBtn = createHtmlEl(rDoc, "button", "ms-lo-mini");
          askBtn.type = "button";
          askBtn.title = "在右侧「明识 AI 研读」深入追问本节";
          askBtn.appendChild(createSvgIcon(rDoc, [
            { d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" },
          ], 12));
          askBtn.addEventListener("click", () => {
            void this.askSectionInRightCopilot(canonicalItem, sec, hostWin, reader);
          });
          acts.appendChild(askBtn);
          headEl.appendChild(acts);
          nodeEl.appendChild(headEl);

          if (paras.length) {
            const pWrap = createHtmlEl(rDoc, "div", "ms-lo-paras");
            for (const para of paras) {
              const pDiv = createHtmlEl(rDoc, "div", "ms-lo-para");
              const targetPage = para.page > 0 ? para.page : sec.page;
              if (targetPage > 0) {
                pDiv.title = `点击跳至第 ${targetPage} 页`;
              }
              const normPara = copilotMod && typeof copilotMod.normalizeBareMathInText === "function" ? copilotMod.normalizeBareMathInText(para.text) : para.text;
              appendInlineMarkdownNodes(rDoc, pDiv, normPara, copilotMod, (pNum) => jumpToPage(pNum, sec.id));
              pDiv.addEventListener("click", (ev) => {
                if (ev.target && ev.target.closest && ev.target.closest("button")) return;
                if (targetPage > 0) jumpToPage(targetPage, sec.id);
              });
              pWrap.appendChild(pDiv);
            }
            nodeEl.appendChild(pWrap);
          }

          tree.appendChild(nodeEl);
        }

        pane.appendChild(tree);

        const foot = createHtmlEl(rDoc, "div", "ms-lo-foot");
        const rangeInfo = outline.pageRangeLabel && outline.pageRangeLabel !== "全文" ? ` · ${outline.pageRangeLabel}` : "";
        foot.appendChild(createHtmlEl(rDoc, "span", "", `共 ${outline.sections.length} 节${rangeInfo} · 已缓存`));
        foot.appendChild(createHtmlEl(rDoc, "span", "", outline.presetName || "默认"));
        pane.appendChild(foot);
      };

      const binding = {
        reader,
        rDoc,
        canonicalKey,
        wrapper,
        switcher,
        pane,
        setMode,
        render,
        patchLiveReasoning: () => {
          if (!pane.isConnected) return false;
          const isAa = state.mode === "annotate" && session.autoAnnotateStreaming && session.autoAnnotateReasoning;
          const isOl = state.mode === "ai" && session.outlineStreaming && session.outlineReasoning;
          if (!isAa && !isOl) return false;
          const tBox = pane.querySelector('[data-ms-live-lo-think="1"]');
          if (!tBox) return false;
          const lblSpan = tBox.querySelector(".ms-lo-think-lbl");
          const tBody = tBox.querySelector(".ms-lo-think-body");
          if (!lblSpan || !tBody) return false;
          const durMs = isAa ? session.autoAnnotateReasoningDurationMs : session.outlineReasoningDurationMs;
          const textVal = isAa ? session.autoAnnotateReasoning : session.outlineReasoning;
          const isOpen = Boolean(isAa ? session.autoAnnotateReasoningOpen : session.outlineReasoningOpen);
          const secVal = durMs > 0 ? (durMs / 1000).toFixed(1) : "";
          lblSpan.textContent = secVal ? `深度思考中… ${secVal}s` : "深度思考中…";
          updateLiveThinkText(tBody, textVal);
          syncThinkBodyScroll(tBody, isOpen);
          return true;
        },
      };
      this._leftOutlineBindings.add(binding);
      if (state.mode === "ai" || state.mode === "annotate") {
        try { render(); } catch {}
      }
      return true;
    }

    _mountMainToolbarLogoButton(win) {
      if (!win || !win.document) return;
      const doc = win.document;
      const toolbars = [];
      const seen = new Set();
      const pushTb = (el) => {
        if (el && el.isConnected && !seen.has(el)) {
          seen.add(el);
          toolbars.push(el);
        }
      };
      try {
        const list = doc.querySelectorAll("#zotero-items-toolbar, .zotero-items-toolbar");
        for (const el of list) pushTb(el);
      } catch {}
      try {
        const lvTb = win.ZoteroPane && win.ZoteroPane.libraryView && typeof win.ZoteroPane.libraryView.getElement === "function"
          ? win.ZoteroPane.libraryView.getElement("zotero-items-toolbar")
          : null;
        pushTb(lvTb);
      } catch {}
      if (!toolbars.length) return;

      const isXul = typeof doc.createXULElement === "function";
      const tip = `明识 AI 工作台${this._getToggleShortcutTip()}（点击呼出 / 隐藏 · 单篇 / 多文献 / 分类快筛 / 通用对话）`;
      const isActiveNow = Boolean(this._multiPaperState && this._multiPaperState.visible && (!this._multiPaperState.hostWin || this._multiPaperState.hostWin === win));
      for (const tb of toolbars) {
        if (tb.querySelector(".mingseek-toolbar-ai-btn, #mingseek-toolbar-ai-btn")) continue;
        const btn = isXul ? doc.createXULElement("toolbarbutton") : createHtmlEl(doc, "button");
        if (!doc.getElementById("mingseek-toolbar-ai-btn")) {
          btn.id = "mingseek-toolbar-ai-btn";
        }
        btn.setAttribute("class", isActiveNow ? "zotero-tb-button mingseek-toolbar-ai-btn is-active" : "zotero-tb-button mingseek-toolbar-ai-btn");
        btn.setAttribute("tooltiptext", tip);
        btn.setAttribute("title", tip);
        btn.setAttribute("aria-label", "明识 AI 工作台");
        if (!isXul) btn.type = "button";
        btn.appendChild(createMingSeekLogoSvg(doc, 18, "ms-tb-logo-svg"));
        const onTrigger = () => {
          void this.toggleUnifiedWorkspace(win);
        };
        btn.addEventListener(isXul ? "command" : "click", onTrigger);
        const anchor = tb.querySelector("#zotero-tb-attachment-add, .zotero-tb-attachment-add, #zotero-tb-note-add, .zotero-tb-note-add");
        if (anchor && anchor.parentNode === tb) {
          tb.insertBefore(btn, anchor.nextSibling);
        } else {
          tb.appendChild(btn);
        }
      }
    }

    _syncToolbarLogoState(hostWin, isActive) {
      const win = hostWin || getHostWindow();
      const doc = win && win.document;
      if (!doc) return;
      try {
        const btns = doc.querySelectorAll(".mingseek-toolbar-ai-btn, #mingseek-toolbar-ai-btn");
        for (const btn of btns) {
          if (isActive) btn.classList.add("is-active");
          else btn.classList.remove("is-active");
        }
      } catch {}
    }

    async _readClipboardText(hostWin = null) {
      const win = hostWin || getHostWindow();
      try {
        const CcRef = getWinGlobal("Cc", win) || (typeof Components !== "undefined" ? Components.classes : null);
        const CiRef = getWinGlobal("Ci", win) || (typeof Components !== "undefined" ? Components.interfaces : null);
        if (CcRef && CiRef && CcRef["@mozilla.org/widget/clipboard;1"] && CcRef["@mozilla.org/widget/transferable;1"]) {
          const clip = CcRef["@mozilla.org/widget/clipboard;1"].getService(CiRef.nsIClipboard);
          const trans = CcRef["@mozilla.org/widget/transferable;1"].createInstance(CiRef.nsITransferable);
          if (typeof trans.init === "function") trans.init(null);
          trans.addDataFlavor("text/unicode");
          clip.getData(trans, clip.kGlobalClipboard);
          const str = {};
          const strLen = {};
          trans.getTransferData("text/unicode", str, strLen);
          if (str && str.value) {
            const val = str.value.QueryInterface ? str.value.QueryInterface(CiRef.nsISupportsString).data : String(str.value);
            if (val && String(val).trim()) return String(val).trim();
          }
        }
      } catch (err) {
        log(`Mozilla clipboard read fallback: ${err}`);
      }
      try {
        const nav = (win && win.navigator) || (typeof navigator !== "undefined" ? navigator : null);
        if (nav && nav.clipboard && typeof nav.clipboard.readText === "function") {
          const txt = await nav.clipboard.readText();
          if (txt && String(txt).trim()) return String(txt).trim();
        }
      } catch (err) {
        log(`Navigator clipboard read skipped: ${err}`);
      }
      return "";
    }

    _collectAnnotationsForItems(items) {
      const out = [];
      for (const entry of Array.isArray(items) ? items : []) {
        const ci = entry && (entry.canonicalItem || entry);
        if (!ci || typeof ci.getAttachments !== "function") continue;
        const paperLabel = (entry && entry.shortLabel) || (typeof ci.getField === "function" ? String(ci.getField("title") || "").slice(0, 24) : "");
        let attIds = [];
        try { attIds = ci.getAttachments() || []; } catch {}
        for (const aid of attIds) {
          const att = Zotero.Items && typeof Zotero.Items.get === "function" ? Zotero.Items.get(aid) : null;
          if (!att || typeof att.getAnnotations !== "function") continue;
          let anns = [];
          try { anns = att.getAnnotations() || []; } catch {}
          for (const ann of anns) {
            if (!ann) continue;
            const txt = String(ann.annotationText || (typeof ann.getField === "function" ? ann.getField("annotationText") : "") || "").trim();
            const cmt = String(ann.annotationComment || (typeof ann.getField === "function" ? ann.getField("annotationComment") : "") || "").trim();
            if (!txt && !cmt) continue;
            let page = 0;
            try {
              const posRaw = ann.annotationPosition || (typeof ann.getField === "function" ? ann.getField("annotationPosition") : "");
              const pos = typeof posRaw === "string" ? JSON.parse(posRaw) : posRaw;
              if (pos && Number.isFinite(Number(pos.pageIndex))) page = Number(pos.pageIndex) + 1;
            } catch {}
            if (!page && ann.annotationPageLabel) {
              const pm = String(ann.annotationPageLabel).match(/\d+/);
              if (pm) page = parseInt(pm[0], 10) || 0;
            }
            out.push({ paperLabel, page, text: txt, comment: cmt });
            if (out.length >= 60) return out;
          }
        }
      }
      return out;
    }

    _collectChildNotesForItems(items) {
      const out = [];
      for (const entry of Array.isArray(items) ? items : []) {
        const ci = entry && (entry.canonicalItem || entry);
        if (!ci || typeof ci.getNotes !== "function") continue;
        const paperLabel = (entry && entry.shortLabel) || (typeof ci.getField === "function" ? String(ci.getField("title") || "").slice(0, 24) : "");
        let noteIds = [];
        try { noteIds = ci.getNotes() || []; } catch {}
        for (const nid of noteIds) {
          const nItem = Zotero.Items && typeof Zotero.Items.get === "function" ? Zotero.Items.get(nid) : null;
          if (!nItem || typeof nItem.getNote !== "function") continue;
          const html = String(nItem.getNote() || "").trim();
          if (!html) continue;
          out.push({ paperLabel, html });
          if (out.length >= 20) return out;
        }
      }
      return out;
    }

    _persistGeneralHistory(turns) {
      if (!this._copilotModule || typeof this._copilotModule.upsertPersistedGeneralHistory !== "function") return;
      const doneTurns = (Array.isArray(turns) ? turns : []).filter((t) => !t.pending && String(t.content || "").trim());
      this._historyStore = this._copilotModule.upsertPersistedGeneralHistory(this._historyStore, doneTurns, Date.now());
      void this._schedulePersistHistoryWrite();
    }

    _persistMultiSession(state) {
      if (!state || !this._copilotModule || typeof this._copilotModule.upsertPersistedMultiSession !== "function") return;
      const doneTurns = (state.turns || []).filter((t) => !t.pending && String(t.content || "").trim());
      if (!doneTurns.length || !state.papers.length) return;
      this._historyStore = this._copilotModule.upsertPersistedMultiSession(
        this._historyStore,
        state.sessionId,
        {
          title: state.title || `多文献综述（${state.papers.length} 篇）`,
          papers: state.papers,
          turns: doneTurns,
          now: Date.now(),
        }
      );
      void this._schedulePersistHistoryWrite();
    }

    async _resolveMultiPaperEntry(item) {
      const target = this._resolveCanonicalTarget(item);
      if (!target) return null;
      const { canonicalItem, canonicalKey } = target;
      const copilotMod = this._copilotModule;
      const title = (typeof canonicalItem.getField === "function" ? canonicalItem.getField("title") : "") || "未命名文献";
      const yearRaw = (typeof canonicalItem.getField === "function" ? canonicalItem.getField("date") : "") || "";
      const ym = String(yearRaw).match(/\b(19|20)\d{2}\b/);
      const year = ym ? ym[0] : String(yearRaw).slice(0, 10);
      const venue = (typeof canonicalItem.getField === "function"
        ? (canonicalItem.getField("publicationTitle") || canonicalItem.getField("proceedingsTitle") || canonicalItem.getField("conferenceName") || "")
        : "");
      const abstractText = (typeof canonicalItem.getField === "function" ? canonicalItem.getField("abstractNote") : "") || "";
      let authors = "";
      let authorList = [];
      let firstAuthor = "";
      try {
        const creators = typeof canonicalItem.getCreators === "function" ? canonicalItem.getCreators() : [];
        authorList = creators.map((c) => [c.firstName, c.lastName].filter(Boolean).join(" ") || c.name || "").filter(Boolean);
        authors = authorList.slice(0, 5).join(", ");
        firstAuthor = (creators[0] && (creators[0].lastName || creators[0].name)) || "";
      } catch {}

      const shortLabel = copilotMod && typeof copilotMod.buildShortPaperPill === "function"
        ? copilotMod.buildShortPaperPill({ title, authors: authorList, date: yearRaw })
        : (firstAuthor ? `${firstAuthor}${year ? `, ${year}` : ""}` : title.slice(0, 22));

      await this._ensurePersistedHistoryLoaded();
      const memSess = this._copilotSessions.get(canonicalKey);
      const storedRec = this._historyStore && this._historyStore.papers ? this._historyStore.papers[canonicalKey] : null;
      const outline = (memSess && memSess.outline) || (storedRec && storedRec.outline) || null;

      let fulltext = "";
      try {
        const ctx = await this._resolveCopilotContext(canonicalItem);
        if (ctx && ctx.hasFulltext && ctx.contextText) {
          fulltext = ctx.contextText;
        }
      } catch {}

      const modeLabel = outline ? "大纲+全文" : (fulltext ? "全文" : "题录");
      return {
        canonicalKey,
        canonicalItem,
        itemKey: canonicalItem.key || "",
        libraryID: canonicalItem.libraryID || 1,
        itemID: canonicalItem.id || 0,
        title,
        shortLabel,
        authors,
        year,
        venue,
        abstractText,
        outline,
        fulltext,
        modeLabel,
      };
    }

    async toggleUnifiedWorkspace(win = null, { fromShortcut = false } = {}) {
      const hostWin = getHostWindow(win);
      const st = this._multiPaperState;
      // Zotero 11 multi-window: if workspace lives in a different main window, migrate cleanly into the clicked window!
      if (st && st.hostWin && hostWin && st.hostWin !== hostWin) {
        await this.openMultiPaperStudioForItems([], hostWin, {
          contextMode: st.contextMode || "single",
          preferViewMode: st.viewMode || "dock",
          appendToExisting: true,
        });
        return;
      }
      const ZTabs = (hostWin && hostWin.Zotero_Tabs) || (typeof Zotero_Tabs !== "undefined" ? Zotero_Tabs : null);
      if (st && st.visible) {
        if (st.viewMode === "tab" && st.tabID && ZTabs) {
          if (ZTabs.selectedID === st.tabID) {
            if (typeof ZTabs.select === "function") {
              try { ZTabs.select(st.prevTabID || "zotero-pane"); } catch {}
            }
          } else if (typeof ZTabs.select === "function") {
            st.prevTabID = ZTabs.selectedID || "zotero-pane";
            try { ZTabs.select(st.tabID); } catch {}
          }
          return;
        }
        if (typeof st.hideWorkspace === "function") {
          st.hideWorkspace();
          return;
        }
      }
      // If an active conversation already exists, re-open seamlessly without losing context
      if (st && typeof st.showWorkspace === "function") {
        await st.showWorkspace();
        if (fromShortcut && typeof st.focusTextarea === "function") {
          try { st.focusTextarea(); } catch {}
        }
        return;
      }
      const zoteroPane = (hostWin && hostWin.ZoteroPane) || (Zotero && typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null);
      const selected = zoteroPane ? (zoteroPane.getSelectedItems() || []) : [];
      const regTargets = [];
      const seen = new Set();
      for (const it of selected) {
        if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
        const t = this._resolveCanonicalTarget(it);
        if (!t || !t.canonicalItem) continue;
        if (typeof t.canonicalItem.isNote === "function" && t.canonicalItem.isNote()) continue;
        if (typeof t.canonicalItem.isRegularItem === "function" && !t.canonicalItem.isRegularItem() && t.canonicalItem.attachmentContentType !== "application/pdf") continue;
        if (!seen.has(t.canonicalKey)) {
          seen.add(t.canonicalKey);
          regTargets.push(t.canonicalItem);
        }
      }
      if (regTargets.length >= 2) {
        await this.openMultiPaperStudioForItems(regTargets, hostWin, { contextMode: "multi" });
      } else if (regTargets.length === 1) {
        await this.openMultiPaperStudioForItems(regTargets, hostWin, { contextMode: "single" });
      } else {
        await this.openMultiPaperStudioForItems([], hostWin, { contextMode: "general" });
      }
    }

    async openMultiPaperStudioForSelectedItems(win) {
      const hostWin = getHostWindow(win);
      const zoteroPane = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
      const selected = zoteroPane ? zoteroPane.getSelectedItems() : [];
      await this.openMultiPaperStudioForItems(selected, hostWin, { contextMode: "multi" });
    }

    async openMultiPaperStudioForSelectedCollection(win) {
      const hostWin = getHostWindow(win);
      const zoteroPane = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
      const col = zoteroPane && typeof zoteroPane.getSelectedCollection === "function"
        ? zoteroPane.getSelectedCollection()
        : null;
      if (!col || typeof col.getChildItems !== "function") {
        const toast = createProgressToast("明识 AI 工作台", this.iconUrl);
        toast.addDescription("请先在左侧分类树选中一个包含文献的分类文件夹。");
        toast.startCloseTimer(3500);
        return;
      }
      const items = (col.getChildItems() || []).filter((it) => it && typeof it.isRegularItem === "function" && it.isRegularItem());
      if (!items.length) {
        const toast = createProgressToast("明识 AI 工作台", this.iconUrl);
        toast.addDescription(`分类「${col.name || "当前分类"}」下没有可分析的常规文献条目。`);
        toast.startCloseTimer(3500);
        return;
      }
      // For large collections (>15 papers), open directly in Library Radar mode so all papers up to 120 are covered!
      if (items.length > 15) {
        await this.openMultiPaperStudioForItems([], hostWin, {
          contextMode: "radar",
          radarScope: "collection",
          customTitle: `分类快筛：${col.name || "当前分类"}`,
        });
        return;
      }
      await this.openMultiPaperStudioForItems(items.slice(0, 15), hostWin, {
        contextMode: "multi",
        customTitle: `分类综述：${col.name || "当前分类"}`,
      });
    }

    async saveMultiPaperReviewAsNote(state, hostWin = null, { turnsOverride = null } = {}) {
      if (!state || !this._copilotModule) throw new Error("无法保存综述笔记");
      const activeMode = state.contextMode || "multi";
      const hasOverride = Array.isArray(turnsOverride) && turnsOverride.length > 0;
      if (activeMode === "single" && state.singleItem) {
        const sess = this._getCopilotSession(state.singleCanonicalKey);
        const rawSingle = hasOverride ? turnsOverride : (sess && sess.turns ? sess.turns : []);
        const doneTurns = rawSingle.filter((t) => !t.pending && String(t.content || "").trim());
        if (!doneTurns.length) throw new Error("暂无可保存的对话内容");
        return this.saveTurnsAsNote(state.singleItem, {
          title: (sess.contextInfo && sess.contextInfo.title) || "",
          modeLabel: (sess.contextInfo && sess.contextInfo.modeLabel) || "本地全文",
          turns: doneTurns,
        });
      }
      const srcTurns = hasOverride
        ? turnsOverride
        : (activeMode === "radar" ? state.radarTurns : (activeMode === "general" ? state.generalTurns : state.turns));
      const srcPapers = activeMode === "radar" ? state.radarPapers : (activeMode === "general" ? [] : state.papers);
      const doneTurns = (srcTurns || []).filter((t) => !t.pending && String(t.content || "").trim());
      if (!doneTurns.length) throw new Error("暂无可保存的内容");
      const noteTitle = activeMode === "radar"
        ? (state.radarPacked && state.radarPacked.title) || "分类快筛综述"
        : (activeMode === "general" ? "明识 AI 通用学术笔记" : (state.title || `多文献对比综述（${srcPapers.length} 篇）`));
      const html = this._copilotModule.buildMultiPaperReviewNoteHtml({
        title: noteTitle,
        papers: srcPapers,
        turns: doneTurns,
        createdAt: Date.now(),
      });
      const note = new Zotero.Item("note");
      note.libraryID = (srcPapers[0] && srcPapers[0].libraryID) || Zotero.Libraries.userLibraryID;
      note.setNote(html);
      try {
        const win = hostWin || getHostWindow();
        const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane();
        const col = zp && typeof zp.getSelectedCollection === "function" ? zp.getSelectedCollection() : null;
        if (col && col.libraryID === note.libraryID && typeof note.addToCollection === "function") {
          note.addToCollection(col.id);
        }
      } catch {}
      await note.saveTx();
      const toast = createProgressToast("已保存为 Zotero 笔记", this.iconUrl);
      toast.addDescription(srcPapers.length ? `已保存 ${srcPapers.length} 篇文献的综述笔记（含可点击文献链接）。` : "已保存为 Zotero 独立笔记。");
      toast.startCloseTimer(3800);
      return note;
    }

    async _jumpToMultiPaperCitation(state, paperIndex, pageNum, hostWin, paperListOverride = null) {
      const list = Array.isArray(paperListOverride) ? paperListOverride : (state && state.contextMode === "radar" ? state.radarPapers : (state && state.papers));
      const p = Array.isArray(list) ? list[paperIndex - 1] : null;
      if (!p) return;
      let itemObj = p.canonicalItem || (p.itemID && Zotero.Items ? Zotero.Items.get(p.itemID) : null);
      if (!itemObj && p.itemKey && Zotero.Items && typeof Zotero.Items.getByLibraryAndKeyAsync === "function") {
        try { itemObj = await Zotero.Items.getByLibraryAndKeyAsync(p.libraryID || 1, p.itemKey); } catch {}
      }
      if (!itemObj) return;
      if (pageNum > 0) {
        await this.navigateToPaperPage(itemObj, pageNum, hostWin);
      } else {
        const opened = await this.navigateToPaperPage(itemObj, 1, hostWin);
        if (!opened) {
          try {
            const zp = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
            if (zp && typeof zp.selectItem === "function") await zp.selectItem(itemObj.id);
          } catch {}
        }
      }
    }

    async _loadLibraryCandidatesForPicker({ hostWin = null, scope = "collection" } = {}) {
      const win = hostWin || getHostWindow();
      const zp = (win && win.ZoteroPane) || (Zotero && typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null);
      const col = zp && typeof zp.getSelectedCollection === "function" ? zp.getSelectedCollection() : null;
      const libID = (col && col.libraryID) || (zp && typeof zp.getSelectedLibraryID === "function" ? zp.getSelectedLibraryID() : null) || (Zotero.Libraries && Zotero.Libraries.userLibraryID) || 1;

      let rawItems = [];
      let activeScope = scope;
      if (scope === "collection" && col && typeof col.getChildItems === "function") {
        try {
          rawItems = col.getChildItems() || [];
        } catch {}
      } else {
        activeScope = scope === "selected" ? "selected" : "library";
        if (Zotero.Items && typeof Zotero.Items.getAll === "function") {
          try {
            const res = await Promise.resolve(Zotero.Items.getAll(libID, true, false));
            rawItems = Array.isArray(res) ? res : [];
          } catch {
            try {
              const res2 = await Promise.resolve(Zotero.Items.getAll(libID));
              rawItems = Array.isArray(res2) ? res2 : [];
            } catch {}
          }
        }
      }

      await this._ensurePersistedHistoryLoaded();
      const storedPapers = (this._historyStore && this._historyStore.papers) || {};
      const out = [];
      const seen = new Set();
      for (const it of rawItems) {
        if (!it || (typeof it.isRegularItem === "function" && !it.isRegularItem())) continue;
        const target = this._resolveCanonicalTarget(it);
        if (!target || seen.has(target.canonicalKey)) continue;
        seen.add(target.canonicalKey);
        const ci = target.canonicalItem;
        const title = (typeof ci.getField === "function" ? ci.getField("title") : "") || "未命名文献";
        const yearRaw = (typeof ci.getField === "function" ? ci.getField("date") : "") || "";
        const ym = String(yearRaw).match(/\b(19|20)\d{2}\b/);
        const year = ym ? ym[0] : "";
        const venue = typeof ci.getField === "function"
          ? (ci.getField("publicationTitle") || ci.getField("proceedingsTitle") || ci.getField("conferenceName") || "")
          : "";
        let authors = "";
        let shortLabel = title.slice(0, 22);
        try {
          const creators = typeof ci.getCreators === "function" ? ci.getCreators() : [];
          const names = creators.map((c) => [c.firstName, c.lastName].filter(Boolean).join(" ") || c.name || "").filter(Boolean);
          authors = names.slice(0, 4).join(", ");
          if (this._copilotModule && typeof this._copilotModule.buildShortPaperPill === "function") {
            shortLabel = this._copilotModule.buildShortPaperPill({ title, authors: names, date: yearRaw });
          }
        } catch {}
        let tags = [];
        try {
          const rawTags = typeof ci.getTags === "function" ? ci.getTags() : [];
          tags = rawTags.map((t) => (typeof t === "string" ? t : (t && t.tag) || "")).filter(Boolean);
        } catch {}
        let hasPdf = false;
        try {
          const attIds = typeof ci.getAttachments === "function" ? ci.getAttachments() : [];
          hasPdf = Array.isArray(attIds) && attIds.length > 0;
        } catch {}
        const memSess = this._copilotSessions.get(target.canonicalKey);
        const hasOutline = Boolean((memSess && memSess.outline) || (storedPapers[target.canonicalKey] && storedPapers[target.canonicalKey].outline));
        const abstractText = typeof ci.getField === "function" ? String(ci.getField("abstractNote") || "").trim() : "";

        out.push({
          canonicalKey: target.canonicalKey,
          canonicalItem: ci,
          itemID: ci.id || 0,
          itemKey: ci.key || "",
          libraryID: ci.libraryID || libID,
          title,
          shortLabel,
          authors,
          year,
          venue,
          tags,
          abstractText,
          hasPdf,
          hasOutline,
        });
      }
      return {
        items: out,
        hasCollection: Boolean(col && col.name),
        collectionName: (col && col.name) || "",
        activeScope,
      };
    }


    async generateTemplateNoteForPaper(item, { templateId = "", hostWin = null, signal = null } = {}) {
      const target = this._resolveCanonicalTarget(item);
      if (!target || !this._copilotModule) throw new Error("无效文献条目");
      const { canonicalItem, canonicalKey } = target;
      const copilotMod = this._copilotModule;
      const cfg = this.getConfig();
      if (!cfg.apiToken) {
        this.openPreferences(hostWin || getHostWindow());
        throw new Error("请先配置明识 API 密钥");
      }
      const templates = this.loadNoteTemplates();
      const tpl = templates.find((t) => t.id === templateId) || templates[0];
      if (!tpl) throw new Error("未找到可用的精读笔记模板");

      const sess = this._getCopilotSession(canonicalKey);
      if (!sess.contextInfo) {
        sess.contextInfo = await this._resolveCopilotContext(canonicalItem);
      }
      const ctxInfo = sess.contextInfo;
      const prompt = copilotMod.buildTemplateFillPrompt(tpl, {
        title: (ctxInfo && ctxInfo.title) || "",
      });
      const win = hostWin || getHostWindow();
      const client = this.createClient(cfg, win);
      const result = await client.streamDualChannelCopilotChat({
        jobId: (ctxInfo && ctxInfo.jobId) || "",
        question: prompt,
        title: (ctxInfo && ctxInfo.title) || "",
        metadata: (ctxInfo && ctxInfo.metadata) || "",
        contextText: (ctxInfo && ctxInfo.contextText) || "",
        history: [],
        signal: signal || undefined,
      });
      const md = String((result && result.text) || "").trim();
      if (!md) throw new Error("模型未返回精读笔记内容");
      await this.saveTemplateMarkdownAsNote(canonicalItem, {
        title: (ctxInfo && ctxInfo.title) || "",
        templateName: tpl.name,
        modeLabel: (ctxInfo && ctxInfo.modeLabel) || "本地全文",
        markdown: md,
      });
      return { templateName: tpl.name, chars: md.length };
    }

    _hasExistingPaperResult(canonicalItem, canonicalKey, taskType, { templateName = "" } = {}) {
      const sess = this._getCopilotSession(canonicalKey);
      if (taskType === "birdseye") {
        if (sess && sess.birdseye && Array.isArray(sess.birdseye.groups) && sess.birdseye.groups.length) return true;
        return Boolean(this._findBirdseyeCanvasAttachment(canonicalItem));
      }
      if (taskType === "outline") {
        return Boolean(sess && sess.outline && Array.isArray(sess.outline.sections) && sess.outline.sections.length);
      }
      if (taskType === "annotate") {
        if (sess && sess.autoAnnotations && Array.isArray(sess.autoAnnotations.highlights) && sess.autoAnnotations.highlights.length) {
          return true;
        }
        try {
          const prefix = (this._copilotModule && this._copilotModule.AI_ANNOTATE_COMMENT_PREFIX) || "【明识 AI ·";
          const attIDs = typeof canonicalItem.getAttachments === "function" ? canonicalItem.getAttachments() : [canonicalItem.id];
          for (const aid of attIDs || []) {
            const att = Zotero.Items && Zotero.Items.get(aid);
            if (!att || !att.isAttachment || !att.isAttachment() || att.attachmentContentType !== "application/pdf") continue;
            const anns = typeof att.getAnnotations === "function" ? att.getAnnotations() : [];
            if (anns.some((a) => a && String(a.annotationComment || "").startsWith(prefix))) return true;
          }
        } catch {}
        return false;
      }
      if (taskType === "template" && templateName) {
        try {
          const noteIDs = typeof canonicalItem.getNotes === "function" ? canonicalItem.getNotes() : [];
          for (const nid of noteIDs || []) {
            const note = Zotero.Items && Zotero.Items.get(nid);
            if (!note || note.deleted) continue;
            const title = typeof note.getNoteTitle === "function" ? String(note.getNoteTitle() || "") : "";
            if (title.includes(templateName)) return true;
          }
        } catch {}
      }
      return false;
    }

    _collectSelectedRegularItems(win) {
      const hostWin = getHostWindow(win);
      const zp = (hostWin && hostWin.ZoteroPane) || (Zotero.getActiveZoteroPane && Zotero.getActiveZoteroPane());
      const raw = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
      const out = [];
      const seen = new Set();
      for (const it of raw) {
        if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
        const t = this._resolveCanonicalTarget(it);
        if (!t || !t.canonicalItem) continue;
        if (typeof t.canonicalItem.isNote === "function" && t.canonicalItem.isNote()) continue;
        if (typeof t.canonicalItem.isRegularItem === "function" && !t.canonicalItem.isRegularItem() && t.canonicalItem.attachmentContentType !== "application/pdf") continue;
        if (!seen.has(t.canonicalKey)) {
          seen.add(t.canonicalKey);
          out.push(t);
        }
      }
      return out;
    }

    async runAutoAnnotateForSelectedItems(win = null) {
      const hostWin = getHostWindow(win);
      const targets = this._collectSelectedRegularItems(hostWin);
      if (!targets.length) {
        const toast = createProgressToast("明识 AI 自动标注", this.iconUrl);
        toast.addDescription("请先在文献列表中选中至少一篇含 PDF 的论文。");
        toast.startCloseTimer(3500);
        return;
      }
      if (targets.length === 1) {
        await this.openLeftAutoAnnotateForItem(targets[0].canonicalItem, {
          hostWin,
          autoGenerate: true,
          openReaderIfClosed: true,
        });
        return;
      }
      await this.openBatchTaskPanelForItems(targets.map((t) => t.canonicalItem), hostWin, {
        defaultTaskTypes: ["annotate"],
      });
    }

    async openBatchTaskPanelForSelectedItems(win = null) {
      const hostWin = getHostWindow(win);
      const targets = this._collectSelectedRegularItems(hostWin);
      if (!targets.length) {
        const toast = createProgressToast("明识 AI 批量任务", this.iconUrl);
        toast.addDescription("请先在主文献列表中选中 1 篇或多篇论文。");
        toast.startCloseTimer(3500);
        return;
      }
      await this.openBatchTaskPanelForItems(targets.map((t) => t.canonicalItem), hostWin);
    }

    async openBatchTaskPanelForSelectedCollection(win = null) {
      const hostWin = getHostWindow(win);
      const loaded = await this._loadLibraryCandidatesForPicker({ hostWin, scope: "collection" });
      const items = (loaded && Array.isArray(loaded.items) ? loaded.items : [])
        .map((r) => r.canonicalItem || (r.itemID && Zotero.Items ? Zotero.Items.get(r.itemID) : null))
        .filter(Boolean);
      if (!items.length) {
        const toast = createProgressToast("明识 AI 批量任务", this.iconUrl);
        toast.addDescription("当前分类下没有可处理的常规文献条目。");
        toast.startCloseTimer(3500);
        return;
      }
      await this.openBatchTaskPanelForItems(items, hostWin, {
        scopeLabel: loaded.collectionName ? `分类「${loaded.collectionName}」` : "当前分类",
      });
    }

    async openBatchTaskPanelForItems(items, win = null, { defaultTaskTypes = ["annotate"], scopeLabel = "" } = {}) {
      const hostWin = getHostWindow(win);
      const doc = hostWin && hostWin.document;
      const copilotMod = this._copilotModule;
      if (!doc || !copilotMod) return;
      ensureBatchPanelStyles(doc);
      await this._ensurePersistedHistoryLoaded();

      const targets = [];
      const seen = new Set();
      for (const it of Array.isArray(items) ? items : []) {
        if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
        const t = this._resolveCanonicalTarget(it);
        if (!t || !t.canonicalItem || seen.has(t.canonicalKey)) continue;
        seen.add(t.canonicalKey);
        const title = String((t.canonicalItem.getField && t.canonicalItem.getField("title")) || "未命名文献").trim();
        let shortLabel = title.slice(0, 32);
        try {
          const creators = typeof t.canonicalItem.getCreators === "function" ? t.canonicalItem.getCreators() : [];
          const authors = creators.map((c) => c.lastName || c.name || "").filter(Boolean);
          const date = (t.canonicalItem.getField && t.canonicalItem.getField("date")) || "";
          shortLabel = copilotMod.buildShortPaperPill({ title, authors, date });
        } catch {}
        targets.push({
          canonicalKey: t.canonicalKey,
          canonicalItem: t.canonicalItem,
          itemID: t.canonicalItem.id,
          title,
          shortLabel,
        });
        if (targets.length >= (copilotMod.BATCH_MAX_ITEMS || 30)) break;
      }
      if (!targets.length) return;

      const templates = this.loadNoteTemplates();
      const firstTpl = templates[0] || { id: "bmrc", name: "BMRC 论文精读卡" };

      if (!this._batchState || !this._batchState.running) {
        this._batchState = {
          phase: "config", // "config" | "running" | "done"
          minimized: false,
          scopeLabel: String(scopeLabel || ""),
          targets,
          selectedTasks: new Set(Array.isArray(defaultTaskTypes) && defaultTaskTypes.length ? defaultTaskTypes : ["annotate"]),
          templateId: firstTpl.id,
          skipExisting: true,
          saveNotes: true,
          queue: null,
          running: false,
          abortController: null,
        };
      } else {
        this._batchState.minimized = false;
      }

      const bState = this._batchState;
      let panel = doc.getElementById(BATCH_PANEL_ID);
      if (!panel) {
        panel = createHtmlEl(doc, "div");
        panel.id = BATCH_PANEL_ID;
        (doc.documentElement || doc.body).appendChild(panel);
      }

      const runSingleBatchEntry = async (entry, queue, signal) => {
        if (!entry || !entry.canonicalItem) {
          entry.status = "error";
          entry.error = "找不到文献条目";
          return;
        }
        entry.status = "running";
        entry.error = "";
        entry.startedAt = Date.now();
        const doneDetails = [];
        let executedAny = false;
        let skippedAll = true;
        const tplObj = this.loadNoteTemplates().find((t) => t.id === queue.templateId) || templates[0];
        const tplName = tplObj ? tplObj.name : "";

        try {
          for (const taskId of queue.taskTypes) {
            if (signal && signal.aborted) {
              entry.status = "cancelled";
              entry.detail = "已停止";
              return;
            }
            if (queue.skipExisting && this._hasExistingPaperResult(entry.canonicalItem, entry.canonicalKey, taskId, { templateName: tplName })) {
              doneDetails.push(taskId === "birdseye" ? "鸟瞰已跳过" : (taskId === "annotate" ? "标注已跳过" : (taskId === "outline" ? "大纲已跳过" : "笔记已跳过")));
              continue;
            }
            skippedAll = false;
            executedAny = true;

            if (taskId === "birdseye") {
              entry.stepLabel = "正在生成文献鸟瞰画布…";
              renderBatch();
              const res = await this.generateBirdseyeCanvasForPaper(entry.canonicalItem, {
                hostWin,
                signal,
              });
              if (signal && signal.aborted) {
                entry.status = "cancelled";
                entry.detail = "已停止";
                return;
              }
              if (!res) {
                const sess = this._getCopilotSession(entry.canonicalKey);
                throw new Error((sess && sess.birdseyeError) || "文献鸟瞰生成失败");
              }
              const gCnt = Array.isArray(res.groups) ? res.groups.length : 0;
              doneDetails.push(`鸟瞰 ${gCnt} 组`);
            } else if (taskId === "annotate") {
              entry.stepLabel = "正在 AI 自动标注…";
              renderBatch();
              const res = await this.generateAutoAnnotationsForPaper(entry.canonicalItem, {
                hostWin,
                saveSummaryNote: Boolean(queue.saveEvalNote),
                signal,
              });
              if (signal && signal.aborted) {
                entry.status = "cancelled";
                entry.detail = "已停止";
                return;
              }
              if (!res) {
                const sess = this._getCopilotSession(entry.canonicalKey);
                throw new Error((sess && sess.autoAnnotateError) || "AI 自动标注失败");
              }
              const cnt = Array.isArray(res.highlights) ? res.highlights.length : 0;
              doneDetails.push(`标注 ${cnt} 处`);
            } else if (taskId === "outline") {
              entry.stepLabel = "正在生成 AI 大纲…";
              renderBatch();
              const res = await this.generateAiOutlineForPaper(entry.canonicalItem, {
                hostWin,
                signal,
                saveNoteOverride: Boolean(queue.saveOutlineNote),
              });
              if (signal && signal.aborted) {
                entry.status = "cancelled";
                entry.detail = "已停止";
                return;
              }
              if (!res) {
                const sess = this._getCopilotSession(entry.canonicalKey);
                throw new Error((sess && sess.outlineError) || "AI 大纲生成失败");
              }
              doneDetails.push(`大纲 ${(res.sections && res.sections.length) || 0} 节`);
            } else if (taskId === "template") {
              entry.stepLabel = `正在生成「${tplName}」…`;
              renderBatch();
              const res = await this.generateTemplateNoteForPaper(entry.canonicalItem, {
                templateId: queue.templateId,
                hostWin,
                signal,
              });
              doneDetails.push(`已存「${res.templateName}」`);
            }
          }

          entry.status = (!executedAny && skippedAll) ? "skipped" : "done";
          entry.detail = doneDetails.join(" · ") || "已完成";
          entry.stepLabel = "";
        } catch (err) {
          const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (signal && signal.aborted)));
          if (aborted) {
            entry.status = "cancelled";
            entry.detail = "已停止";
          } else {
            entry.status = "error";
            entry.error = (err && err.message) || String(err);
            entry.detail = entry.error;
          }
          entry.stepLabel = "";
        } finally {
          entry.finishedAt = Date.now();
          renderBatch();
        }
      };

      const startBatchQueue = async ({ retryOnlyFailed = false } = {}) => {
        if (bState.running) return;
        const cfg = this.getConfig();
        if (!cfg.apiToken) {
          this.openPreferences(hostWin);
          return;
        }
        const taskList = [...bState.selectedTasks];
        if (!taskList.length) return;

        if (!retryOnlyFailed || !bState.queue) {
          const tplObj = this.loadNoteTemplates().find((t) => t.id === bState.templateId) || templates[0];
          bState.queue = copilotMod.createBatchJobQueue(bState.targets, {
            taskTypes: taskList,
            templateId: bState.templateId,
            templateName: tplObj ? tplObj.name : "",
            skipExisting: bState.skipExisting,
            saveOutlineNote: bState.saveNotes,
            saveEvalNote: bState.saveNotes,
          });
        } else {
          for (const it of bState.queue.items) {
            if (it.status === "error" || it.status === "cancelled") {
              it.status = "pending";
              it.error = "";
              it.detail = "";
              it.stepLabel = "";
            }
          }
          bState.queue.cancelled = false;
        }

        const queue = bState.queue;
        const ACCtor = getWinGlobal("AbortController", hostWin);
        const ac = ACCtor ? new ACCtor() : null;
        bState.abortController = ac;
        bState.running = true;
        bState.phase = "running";
        queue.running = true;
        queue.startedAt = Date.now();
        renderBatch();

        try {
          for (const entry of queue.items) {
            if (entry.status !== "pending") continue;
            if (queue.cancelled || (ac && ac.signal.aborted)) {
              entry.status = "cancelled";
              entry.detail = "已停止";
              continue;
            }
            await runSingleBatchEntry(entry, queue, ac ? ac.signal : null);
          }
        } finally {
          bState.running = false;
          queue.running = false;
          queue.finishedAt = Date.now();
          bState.phase = "done";
          if (bState.abortController === ac) bState.abortController = null;
          renderBatch();
        }
      };

      const renderBatch = () => {
        if (!panel || !panel.isConnected) return;
        while (panel.firstChild) panel.removeChild(panel.firstChild);
        panel.className = bState.minimized ? "is-minimized" : "";

        const prog = bState.queue ? copilotMod.summarizeBatchProgress(bState.queue) : null;
        const hdr = createHtmlEl(doc, "div", "ms-bp-hdr");
        const hdrL = createHtmlEl(doc, "div", "ms-bp-hdr-l");
        hdrL.appendChild(createMingSeekLogoSvg(doc, 17));
        if (bState.minimized) {
          const miniTxt = prog
            ? (bState.running ? `明识批量任务 · ${prog.completed}/${prog.total} 处理中…` : `明识批量任务 · 完成 ${prog.done}/${prog.total}`)
            : `明识批量任务（${bState.targets.length} 篇）`;
          hdrL.appendChild(createHtmlEl(doc, "span", "", miniTxt));
          hdr.addEventListener("click", () => { bState.minimized = false; renderBatch(); });
        } else {
          hdrL.appendChild(createHtmlEl(doc, "span", "", `明识 AI 批量任务${bState.scopeLabel ? ` · ${bState.scopeLabel}` : ""}`));
        }
        hdr.appendChild(hdrL);

        const hdrR = createHtmlEl(doc, "div", "ms-bp-hdr-r");
        const minBtn = createHtmlEl(doc, "button", "ms-bp-ico", bState.minimized ? "▢" : "—");
        minBtn.type = "button";
        minBtn.title = bState.minimized ? "展开批量面板" : "收起为悬浮胶囊";
        minBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          bState.minimized = !bState.minimized;
          renderBatch();
        });
        hdrR.appendChild(minBtn);

        if (!bState.minimized) {
          const closeBtn = createHtmlEl(doc, "button", "ms-bp-ico", "✕");
          closeBtn.type = "button";
          closeBtn.title = bState.running ? "收起面板（后台继续运行）" : "关闭面板";
          closeBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (bState.running) {
              bState.minimized = true;
              renderBatch();
            } else if (panel.parentNode) {
              panel.parentNode.removeChild(panel);
            }
          });
          hdrR.appendChild(closeBtn);
        }
        hdr.appendChild(hdrR);
        panel.appendChild(hdr);

        if (bState.minimized) return;

        const body = createHtmlEl(doc, "div", "ms-bp-body");
        if (bState.phase === "config") {
          body.appendChild(createHtmlEl(doc, "p", "ms-bp-sub", `已选 ${bState.targets.length} 篇文献（最多支持 ${copilotMod.BATCH_MAX_ITEMS || 30} 篇），可勾选一项或多项后台顺序执行：`));

          for (const taskDef of copilotMod.BATCH_TASK_TYPES || []) {
            const checked = bState.selectedTasks.has(taskDef.id);
            const card = createHtmlEl(doc, "div", checked ? "ms-bp-task-card is-checked" : "ms-bp-task-card");
            card.dataset.msBatchTask = taskDef.id;
            const cb = createHtmlEl(doc, "input");
            cb.type = "checkbox";
            cb.checked = checked;
            const copy = createHtmlEl(doc, "div", "ms-bp-task-copy");
            copy.appendChild(createHtmlEl(doc, "strong", "", taskDef.label));
            copy.appendChild(createHtmlEl(doc, "span", "", taskDef.desc));
            if (taskDef.id === "template") {
              const sel = createHtmlEl(doc, "select", "ms-bp-tpl-select");
              for (const t of this.loadNoteTemplates()) {
                const opt = createHtmlEl(doc, "option", "", t.name);
                opt.value = t.id;
                if (t.id === bState.templateId) opt.selected = true;
                sel.appendChild(opt);
              }
              sel.addEventListener("click", (ev) => ev.stopPropagation());
              sel.addEventListener("change", () => {
                bState.templateId = sel.value;
                bState.selectedTasks.add("template");
                renderBatch();
              });
              copy.appendChild(sel);
            }
            const toggleTask = () => {
              if (bState.selectedTasks.has(taskDef.id)) bState.selectedTasks.delete(taskDef.id);
              else bState.selectedTasks.add(taskDef.id);
              renderBatch();
            };
            cb.addEventListener("click", (ev) => { ev.stopPropagation(); toggleTask(); });
            card.addEventListener("click", toggleTask);
            card.appendChild(cb);
            card.appendChild(copy);
            body.appendChild(card);
          }

          const optsRow = createHtmlEl(doc, "div", "ms-bp-opts");
          const mkOpt = (labelTxt, val, onChange) => {
            const lbl = createHtmlEl(doc, "label");
            const c = createHtmlEl(doc, "input");
            c.type = "checkbox";
            c.checked = Boolean(val);
            c.addEventListener("change", () => onChange(c.checked));
            lbl.appendChild(c);
            lbl.appendChild(doc.createTextNode(labelTxt));
            return lbl;
          };
          optsRow.appendChild(mkOpt("跳过已有结果（省额度）", bState.skipExisting, (v) => { bState.skipExisting = v; }));
          optsRow.appendChild(mkOpt("同时保存评价/大纲子笔记", bState.saveNotes, (v) => { bState.saveNotes = v; }));
          body.appendChild(optsRow);
        } else if (bState.queue && prog) {
          const pWrap = createHtmlEl(doc, "div", "ms-bp-prog-wrap");
          const pBar = createHtmlEl(doc, "div", "ms-bp-prog-bar");
          const pFill = createHtmlEl(doc, "div", "ms-bp-prog-fill");
          pFill.style.width = `${prog.percent}%`;
          pBar.appendChild(pFill);
          pWrap.appendChild(pBar);
          const meta = createHtmlEl(doc, "div", "ms-bp-prog-meta");
          meta.appendChild(createHtmlEl(doc, "span", "", `进度 ${prog.completed} / ${prog.total}（成功 ${prog.done} · 跳过 ${prog.skipped} · 失败 ${prog.error}）`));
          meta.appendChild(createHtmlEl(doc, "span", "", `${prog.percent}%`));
          pWrap.appendChild(meta);
          body.appendChild(pWrap);

          const list = createHtmlEl(doc, "div", "ms-bp-list");
          const badgeLabels = {
            pending: "等待中",
            running: "处理中",
            done: "已完成 ✓",
            skipped: "已跳过",
            error: "失败",
            cancelled: "已停止",
          };
          for (const entry of bState.queue.items) {
            const row = createHtmlEl(doc, "div", "ms-bp-row");
            const main = createHtmlEl(doc, "div", "ms-bp-row-main");
            main.title = `${entry.title}（点击定位到该论文）`;
            main.appendChild(createHtmlEl(doc, "div", "ms-bp-row-title", entry.title));
            const detTxt = entry.stepLabel || entry.detail || entry.shortLabel;
            if (detTxt) {
              main.appendChild(createHtmlEl(doc, "div", entry.status === "error" ? "ms-bp-row-detail is-err" : "ms-bp-row-detail", detTxt));
            }
            main.addEventListener("click", () => {
              if (entry.canonicalItem) void this.navigateToPaperPage(entry.canonicalItem, 1, hostWin);
            });
            row.appendChild(main);

            if (entry.status === "error" && !bState.running) {
              const rBtn = createHtmlEl(doc, "button", "ms-bp-row-retry", "重试");
              rBtn.type = "button";
              rBtn.addEventListener("click", () => {
                void (async () => {
                  bState.running = true;
                  bState.phase = "running";
                  renderBatch();
                  try { await runSingleBatchEntry(entry, bState.queue, null); }
                  finally { bState.running = false; bState.phase = "done"; renderBatch(); }
                })();
              });
              row.appendChild(rBtn);
            } else {
              const hasBeReady = (entry.status === "done" || entry.status === "skipped")
                && bState.queue && Array.isArray(bState.queue.taskTypes) && bState.queue.taskTypes.includes("birdseye")
                && this._hasExistingPaperResult(entry.canonicalItem, entry.canonicalKey, "birdseye");
              if (hasBeReady) {
                const openBeBtn = createHtmlEl(doc, "button", "ms-bp-row-retry", "打开鸟瞰");
                openBeBtn.type = "button";
                openBeBtn.title = "在 Zotero 页签中打开该论文的文献鸟瞰画布";
                openBeBtn.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  void this.openBirdseyeCanvasForItem(entry.canonicalItem, { hostWin, autoGenerate: false });
                });
                row.appendChild(openBeBtn);
              }
              row.appendChild(createHtmlEl(doc, "span", `ms-bp-badge is-${entry.status}`, badgeLabels[entry.status] || entry.status));
            }
            list.appendChild(row);
          }
          body.appendChild(list);
        }
        panel.appendChild(body);

        const foot = createHtmlEl(doc, "div", "ms-bp-foot");
        if (bState.phase === "config") {
          const cancelBtn = createHtmlEl(doc, "button", "ms-bp-btn", "取消");
          cancelBtn.type = "button";
          cancelBtn.addEventListener("click", () => { if (panel.parentNode) panel.parentNode.removeChild(panel); });
          const startBtn = createHtmlEl(doc, "button", "ms-bp-btn ms-bp-btn-primary", `开始批量处理（${bState.targets.length} 篇）`);
          startBtn.type = "button";
          startBtn.dataset.msAct = "batch-start";
          startBtn.disabled = bState.selectedTasks.size === 0;
          startBtn.addEventListener("click", () => { void startBatchQueue({ retryOnlyFailed: false }); });
          foot.appendChild(cancelBtn);
          foot.appendChild(startBtn);
        } else if (bState.running) {
          const stopBtn = createHtmlEl(doc, "button", "ms-bp-btn ms-bp-btn-danger", "停止剩余任务");
          stopBtn.type = "button";
          stopBtn.dataset.msAct = "batch-stop";
          stopBtn.addEventListener("click", () => {
            if (bState.queue) bState.queue.cancelled = true;
            if (bState.abortController) { try { bState.abortController.abort(); } catch {} }
            renderBatch();
          });
          foot.appendChild(stopBtn);
        } else {
          if (prog && (prog.error > 0 || prog.cancelled > 0)) {
            const retryAll = createHtmlEl(doc, "button", "ms-bp-btn ms-bp-btn-primary", `重试未完成 (${prog.error + prog.cancelled})`);
            retryAll.type = "button";
            retryAll.dataset.msAct = "batch-retry-failed";
            retryAll.addEventListener("click", () => { void startBatchQueue({ retryOnlyFailed: true }); });
            foot.appendChild(retryAll);
          }
          const closeDone = createHtmlEl(doc, "button", "ms-bp-btn", "完成关闭");
          closeDone.type = "button";
          closeDone.addEventListener("click", () => { if (panel.parentNode) panel.parentNode.removeChild(panel); });
          foot.appendChild(closeDone);
        }
        panel.appendChild(foot);
      };

      renderBatch();
    }


    _collectLibraryCollectionsForOrganize(libraryID) {
      const copilotMod = this._copilotModule;
      const list = [];
      try {
        if (typeof Zotero !== "undefined" && Zotero.Collections && typeof Zotero.Collections.getByLibrary === "function") {
          const raw = Zotero.Collections.getByLibrary(libraryID, true) || [];
          for (const c of raw) {
            if (!c || !c.id) continue;
            list.push({
              id: c.id,
              key: c.key || "",
              name: String(c.name || "").trim(),
              parentID: c.parentID || null,
            });
          }
        }
      } catch (err) {
        log(`collectLibraryCollectionsForOrganize warning: ${err}`);
      }
      return copilotMod.buildCollectionPathIndex(list);
    }

    async _collectLibraryTopTagsForOrganize(libraryID, fallbackItems = []) {
      const copilotMod = this._copilotModule;
      const sampleItems = [];
      try {
        if (typeof Zotero !== "undefined" && Zotero.Items && typeof Zotero.Items.getAll === "function") {
          let all = [];
          try {
            all = await Promise.resolve(Zotero.Items.getAll(libraryID, true, false));
          } catch {
            all = await Promise.resolve(Zotero.Items.getAll(libraryID));
          }
          if (Array.isArray(all)) {
            for (const it of all) {
              if (!it || (typeof it.isRegularItem === "function" && !it.isRegularItem())) continue;
              let tags = [];
              try {
                tags = typeof it.getTags === "function" ? it.getTags() : [];
              } catch {}
              if (tags && tags.length) sampleItems.push({ tags });
              if (sampleItems.length >= 600) break;
            }
          }
        }
      } catch {}
      if (!sampleItems.length && Array.isArray(fallbackItems)) {
        for (const it of fallbackItems) {
          try {
            const tags = typeof it.getTags === "function" ? it.getTags() : [];
            if (tags && tags.length) sampleItems.push({ tags });
          } catch {}
        }
      }
      return copilotMod.collectTopExistingTags(sampleItems, 80);
    }

    async _readQuickPdfExcerptForOrganize(item) {
      try {
        if (!item || typeof item.getAttachments !== "function") return "";
        const attIds = item.getAttachments() || [];
        for (const attId of attIds) {
          const att = Zotero.Items && typeof Zotero.Items.get === "function" ? Zotero.Items.get(attId) : null;
          if (!att || att.attachmentContentType !== "application/pdf") continue;
          if (Zotero.Fulltext && typeof Zotero.Fulltext.getItemCacheFile === "function" && Zotero.File && typeof Zotero.File.getContentsAsync === "function") {
            try {
              const cacheFile = Zotero.Fulltext.getItemCacheFile(att);
              if (cacheFile && (typeof cacheFile.exists !== "function" || cacheFile.exists())) {
                const raw = await Zotero.File.getContentsAsync(cacheFile);
                const clean = String(raw || "").replace(/\s+/g, " ").trim();
                if (clean.length >= 60) return clean.slice(0, 700);
              }
            } catch {}
          }
        }
      } catch {}
      return "";
    }

    async _resolveOrCreateCollectionPath(libraryID, pathStr, collectionIndex, createdIDs) {
      const copilotMod = this._copilotModule;
      const segs = copilotMod.splitCollectionPathSegments(pathStr);
      if (!segs.length) return null;

      let parentID = null;
      let builtPath = "";
      for (const seg of segs) {
        builtPath = builtPath ? `${builtPath} / ${seg}` : seg;
        const pKey = builtPath.toLowerCase();
        if (collectionIndex && collectionIndex.byPathKey && collectionIndex.byPathKey.has(pKey)) {
          parentID = collectionIndex.byPathKey.get(pKey).id;
          continue;
        }
        // Double-check live Zotero library to avoid duplicate creation
        let existingHit = null;
        try {
          const liveCols = Zotero.Collections && typeof Zotero.Collections.getByLibrary === "function"
            ? (Zotero.Collections.getByLibrary(libraryID, true) || [])
            : [];
          existingHit = liveCols.find(
            (c) =>
              c &&
              String(c.name || "").trim().toLowerCase() === seg.toLowerCase() &&
              (c.parentID || null) === (parentID || null)
          ) || null;
        } catch {}

        if (existingHit) {
          parentID = existingHit.id;
        } else {
          const col = new Zotero.Collection();
          col.libraryID = libraryID;
          col.name = seg;
          if (parentID) col.parentID = parentID;
          await col.saveTx();
          parentID = col.id;
          createdIDs.push({ id: col.id, path: builtPath });
        }

        if (collectionIndex && collectionIndex.byPathKey) {
          const entry = {
            id: parentID,
            key: "",
            name: seg,
            parentID: null,
            path: builtPath,
            pathKey: pKey,
            depth: builtPath.split(" / ").length,
          };
          collectionIndex.byPathKey.set(pKey, entry);
          if (collectionIndex.byId) collectionIndex.byId.set(parentID, entry);
        }
      }
      return parentID;
    }

    async undoLastOrganize(win = null) {
      const rec = this._lastOrganizeUndo;
      if (!rec || rec.undone) {
        const toast = createProgressToast("明识 AI 自动整理", this.iconUrl);
        toast.addDescription("当前没有可撤销的整理记录。");
        toast.startCloseTimer(3000);
        return false;
      }
      let revertedItems = 0;
      let removedCollections = 0;
      let failed = 0;

      for (const ch of Array.isArray(rec.itemChanges) ? rec.itemChanges : []) {
        try {
          const item = Zotero.Items && typeof Zotero.Items.get === "function" ? Zotero.Items.get(ch.itemID) : null;
          if (!item) continue;
          let touched = false;
          for (const tag of Array.isArray(ch.addedTags) ? ch.addedTags : []) {
            if (typeof item.removeTag === "function") {
              item.removeTag(tag);
              touched = true;
            }
          }
          for (const colId of Array.isArray(ch.addedCollectionIds) ? ch.addedCollectionIds : []) {
            if (typeof item.removeFromCollection === "function") {
              item.removeFromCollection(colId);
              touched = true;
            }
          }
          for (const colId of Array.isArray(ch.removedCollectionIds) ? ch.removedCollectionIds : []) {
            if (typeof item.addToCollection === "function") {
              item.addToCollection(colId);
              touched = true;
            }
          }
          if (touched) {
            await item.saveTx();
            revertedItems += 1;
          }
        } catch (err) {
          failed += 1;
          log(`undoLastOrganize item ${ch.itemID} error: ${err}`);
        }
      }

      // Erase newly created folders in reverse order (children before parents) ONLY if empty
      const createdList = Array.isArray(rec.createdCollections) ? [...rec.createdCollections].reverse() : [];
      for (const cInfo of createdList) {
        try {
          const col = Zotero.Collections && typeof Zotero.Collections.get === "function" ? Zotero.Collections.get(cInfo.id) : null;
          if (!col) continue;
          const childItems = typeof col.getChildItems === "function" ? (col.getChildItems() || []) : [];
          const childCols = typeof col.getChildCollections === "function" ? (col.getChildCollections() || []) : [];
          if (childItems.length === 0 && childCols.length === 0 && typeof col.eraseTx === "function") {
            await col.eraseTx();
            removedCollections += 1;
          }
        } catch (err) {
          log(`undoLastOrganize collection ${cInfo.id} skip: ${err}`);
        }
      }

      rec.undone = true;
      const toast = createProgressToast("明识 AI 自动整理 · 已撤销", this.iconUrl);
      toast.addDescription(
        `已恢复 ${revertedItems} 篇文献` +
        (removedCollections > 0 ? `，删除 ${removedCollections} 个新建空文件夹` : "") +
        (failed > 0 ? `（${failed} 篇回滚异常）` : "。")
      );
      toast.startCloseTimer(4500);
      return true;
    }

    async openOrganizePanelForSelectedItems(win = null) {
      const hostWin = getHostWindow(win);
      const targets = this._collectSelectedRegularItems(hostWin);
      if (!targets.length) {
        const toast = createProgressToast("AI 自动整理", this.iconUrl);
        toast.addDescription("请先选中 1 篇或多篇论文。");
        toast.startCloseTimer(3000);
        return;
      }
      const zp = (hostWin && hostWin.ZoteroPane) || (Zotero && typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null);
      const selCol = zp && typeof zp.getSelectedCollection === "function" ? zp.getSelectedCollection() : null;
      await this.openOrganizePanelForItems(
        targets.map((t) => t.canonicalItem),
        hostWin,
        {
          scopeLabel: `${targets.length} 篇`,
          sourceCollectionId: selCol ? selCol.id : null,
          sourceCollectionName: selCol ? String(selCol.name || "") : "",
        }
      );
    }

    async openOrganizePanelForSelectedCollection(win = null) {
      const hostWin = getHostWindow(win);
      const zp = (hostWin && hostWin.ZoteroPane) || (Zotero && typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null);
      const col = zp && typeof zp.getSelectedCollection === "function" ? zp.getSelectedCollection() : null;
      if (!col || typeof col.getChildItems !== "function") {
        const loaded = await this._loadLibraryCandidatesForPicker({ hostWin, scope: "collection" });
        const fallbackItems = (loaded && Array.isArray(loaded.items) ? loaded.items : [])
          .map((r) => r.canonicalItem)
          .filter(Boolean);
        if (!fallbackItems.length) {
          const toast = createProgressToast("AI 自动整理", this.iconUrl);
          toast.addDescription("当前分类下没有可整理的文献。");
          toast.startCloseTimer(3000);
          return;
        }
        await this.openOrganizePanelForItems(fallbackItems, hostWin, { scopeLabel: `${fallbackItems.length} 篇` });
        return;
      }
      const items = (col.getChildItems() || []).filter((it) => it && typeof it.isRegularItem === "function" && it.isRegularItem());
      if (!items.length) {
        const toast = createProgressToast("AI 自动整理", this.iconUrl);
        toast.addDescription(`「${col.name || "当前分类"}」下没有可整理的文献。`);
        toast.startCloseTimer(3000);
        return;
      }
      await this.openOrganizePanelForItems(items, hostWin, {
        scopeLabel: `${col.name || "当前分类"} · ${items.length} 篇`,
        sourceCollectionId: col.id,
        sourceCollectionName: String(col.name || ""),
        libraryID: col.libraryID,
      });
    }

    async openOrganizePanelForItems(items, win = null, { scopeLabel = "", sourceCollectionId = null, sourceCollectionName = "", libraryID = null } = {}) {
      const hostWin = getHostWindow(win);
      const doc = hostWin && hostWin.document;
      const copilotMod = this._copilotModule;
      if (!doc || !copilotMod) return;
      ensureOrganizePanelStyles(doc);

      if (
        this._organizeState &&
        (this._organizeState.phase === "analyzing" ||
          this._organizeState.phase === "applying" ||
          (this._organizeState.phase === "preview" && this._organizeState.minimized))
      ) {
        const existingPanel = doc.getElementById(ORGANIZE_PANEL_ID);
        if (existingPanel && typeof this._organizeState._restore === "function") {
          this._organizeState._restore();
          return;
        }
      }

      const deduped = [];
      const seen = new Set();
      let resolvedLibID = libraryID || null;
      for (const it of Array.isArray(items) ? items : []) {
        const target = this._resolveCanonicalTarget(it);
        if (!target || seen.has(target.canonicalKey)) continue;
        seen.add(target.canonicalKey);
        if (!resolvedLibID && target.canonicalItem && target.canonicalItem.libraryID) {
          resolvedLibID = target.canonicalItem.libraryID;
        }
        deduped.push(target);
        if (deduped.length >= copilotMod.ORGANIZE_MAX_ITEMS) break;
      }
      if (!deduped.length) return;
      if (!resolvedLibID) {
        resolvedLibID = (Zotero.Libraries && Zotero.Libraries.userLibraryID) || 1;
      }

      const collectionIndex = this._collectLibraryCollectionsForOrganize(resolvedLibID);
      const sourceCollectionEntry = sourceCollectionId && collectionIndex.byId
        ? collectionIndex.byId.get(sourceCollectionId)
        : null;
      const sourceCollectionPath = (sourceCollectionEntry && sourceCollectionEntry.path) || sourceCollectionName || "";

      const paperInputs = deduped.map((t, idx) => {
        const ci = t.canonicalItem;
        const title = (typeof ci.getField === "function" ? ci.getField("title") : "") || "未命名文献";
        const dateRaw = (typeof ci.getField === "function" ? ci.getField("date") : "") || "";
        const ym = String(dateRaw).match(/\b(19|20)\d{2}\b/);
        const year = ym ? ym[0] : "";
        const venue = typeof ci.getField === "function"
          ? (ci.getField("publicationTitle") || ci.getField("proceedingsTitle") || ci.getField("conferenceName") || "")
          : "";
        let authors = "";
        try {
          const creators = typeof ci.getCreators === "function" ? ci.getCreators() : [];
          authors = creators.map((c) => [c.firstName, c.lastName].filter(Boolean).join(" ") || c.name || "").filter(Boolean).slice(0, 3).join(", ");
        } catch {}
        let existingTags = [];
        try {
          const rawTags = typeof ci.getTags === "function" ? ci.getTags() : [];
          existingTags = rawTags.map((tg) => (typeof tg === "string" ? tg : (tg && tg.tag) || "")).filter(Boolean);
        } catch {}
        let existingCollectionIds = [];
        try {
          existingCollectionIds = typeof ci.getCollections === "function" ? (ci.getCollections() || []) : [];
        } catch {}
        const existingCollectionPaths = existingCollectionIds
          .map((cid) => (collectionIndex.byId && collectionIndex.byId.get(cid) ? collectionIndex.byId.get(cid).path : ""))
          .filter(Boolean);
        const abstract = typeof ci.getField === "function" ? String(ci.getField("abstractNote") || "").trim() : "";

        return {
          globalIndex: idx + 1,
          canonicalKey: t.canonicalKey,
          canonicalItem: ci,
          itemID: ci.id || 0,
          title,
          year,
          authors,
          venue,
          abstract,
          pdfExcerpt: "",
          existingTags,
          existingCollectionIds,
          existingCollectionPaths,
        };
      });

      const oState = {
        phase: "config", // "config" | "analyzing" | "preview" | "applying" | "done"
        minimized: false,
        runId: 0,
        cancelled: false,
        libraryID: resolvedLibID,
        scopeLabel: scopeLabel || `${paperInputs.length} 篇`,
        sourceCollectionId,
        sourceCollectionPath,
        collectionIndex,
        existingTags: [],
        papers: paperInputs,
        showAdvanced: false,
        options: copilotMod.normalizeOrganizeOptions({
          ...copilotMod.ORGANIZE_DEFAULT_OPTIONS,
          removeFromSourceCollection: false,
        }),
        plan: null,
        progressText: "",
        progressPct: 0,
        error: "",
        abortController: null,
        applyResult: null,
      };
      this._organizeState = oState;

      let panel = doc.getElementById(ORGANIZE_PANEL_ID);
      if (!panel) {
        panel = createHtmlEl(doc, "div");
        panel.id = ORGANIZE_PANEL_ID;
        (doc.documentElement || doc.body).appendChild(panel);
      }

      const stopAnalyzeNow = () => {
        oState.cancelled = true;
        oState.runId += 1;
        const ctrl = oState.abortController;
        oState.abortController = null;
        if (ctrl) {
          try { ctrl.abort(); } catch {}
        }
        oState.phase = "config";
        oState.minimized = false;
        oState.error = "";
        render();
      };

      const closePanel = () => {
        oState.cancelled = true;
        oState.runId += 1;
        const ctrl = oState.abortController;
        oState.abortController = null;
        if (ctrl) {
          try { ctrl.abort(); } catch {}
        }
        if (this._organizeState === oState) this._organizeState = null;
        if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
      };

      const startAnalyze = async () => {
        const cfg = this.getConfig();
        if (!cfg.apiToken) {
          oState.error = "请先在「明识翻译设置」中配置 API Token。";
          render();
          return;
        }
        oState.options = copilotMod.normalizeOrganizeOptions(oState.options);
        oState.cancelled = false;
        oState.runId += 1;
        const myRunId = oState.runId;
        oState.phase = "analyzing";
        oState.error = "";
        oState.progressPct = 8;
        oState.progressText = "正在读取文献信息…";
        const ACCtor = getWinGlobal("AbortController", hostWin);
        oState.abortController = ACCtor ? new ACCtor() : null;
        const signal = oState.abortController ? oState.abortController.signal : undefined;
        const isStale = () => oState.cancelled || oState.runId !== myRunId || (signal && signal.aborted);
        render();

        try {
          if (oState.options.reuseExistingTags && !oState.existingTags.length) {
            oState.existingTags = await this._collectLibraryTopTagsForOrganize(
              oState.libraryID,
              oState.papers.map((p) => p.canonicalItem)
            );
          }

          let excerptFetched = 0;
          for (const p of oState.papers) {
            if (isStale()) return;
            if (!p.abstract && !p.pdfExcerpt && excerptFetched < 40) {
              p.pdfExcerpt = await this._readQuickPdfExcerptForOrganize(p.canonicalItem);
              excerptFetched += 1;
            }
          }

          const chunks = [];
          const chunkSize = copilotMod.ORGANIZE_CHUNK_SIZE;
          for (let i = 0; i < oState.papers.length; i += chunkSize) {
            chunks.push(oState.papers.slice(i, i + chunkSize));
          }

          const client = this.createClient(cfg, hostWin);
          const chunkPlans = [];
          for (let cIdx = 0; cIdx < chunks.length; cIdx += 1) {
            if (isStale()) return;
            const chunk = chunks[cIdx];
            const startNum = cIdx * chunkSize + 1;
            const endNum = Math.min(oState.papers.length, startNum + chunk.length - 1);
            oState.progressPct = Math.round(15 + (cIdx / chunks.length) * 75);
            oState.progressText = chunks.length > 1
              ? `正在分析第 ${startNum}–${endNum} / ${oState.papers.length} 篇…`
              : `AI 正在分析 ${oState.papers.length} 篇文献…`;
            render();

            const promptObj = copilotMod.buildOrganizePrompt({
              papers: chunk,
              collectionIndex: oState.collectionIndex,
              existingTags: oState.existingTags,
              options: oState.options,
              sourceCollectionPath: oState.sourceCollectionPath,
            });

            let lastUiTick = 0;
            let streamedText = "";
            const streamRes = await client.streamTextCopilotChat({
              question: promptObj.question,
              title: promptObj.title,
              contextText: promptObj.contextText,
              signal,
              onDelta: (_delta, full) => {
                if (isStale()) return;
                streamedText = String(full || "");
                const now = Date.now();
                if (now - lastUiTick > 450) {
                  lastUiTick = now;
                  oState.progressText = `正在生成整理方案（${streamedText.length} 字）…`;
                  const progEl = panel.querySelector(".ms-org-prog-status");
                  if (progEl) progEl.textContent = oState.progressText;
                  const miniEl = panel.querySelector(".ms-org-mini-text");
                  if (miniEl) miniEl.textContent = `AI 自动整理 · 已生成 ${streamedText.length} 字…`;
                }
              },
              onReasoning: () => {
                if (isStale()) return;
                const now = Date.now();
                if (now - lastUiTick > 600) {
                  lastUiTick = now;
                  oState.progressText = "AI 正在分析文献主题与分类…";
                  const progEl = panel.querySelector(".ms-org-prog-status");
                  if (progEl) progEl.textContent = oState.progressText;
                }
              },
            });

            if (isStale()) return;
            const rawAnswer = String((streamRes && (streamRes.text || streamRes.answer)) || streamedText || "").trim();
            const parsedChunk = copilotMod.parseOrganizeResponse(rawAnswer, {
              papers: chunk,
              collectionIndex: oState.collectionIndex,
              existingTags: oState.existingTags,
              options: oState.options,
            });
            if (!parsedChunk) {
              throw new Error("AI 返回格式解析失败，请重试。");
            }
            chunkPlans.push(parsedChunk);
          }

          if (isStale()) return;
          oState.plan = copilotMod.mergeOrganizeChunkPlans(chunkPlans);
          oState.progressPct = 100;
          oState.phase = "preview";
          oState.abortController = null;
          render();
          if (oState.minimized) {
            try {
              const toast = createProgressToast("AI 自动整理 · 分析完成", this.iconUrl);
              toast.addDescription(`${oState.papers.length} 篇整理方案已就绪，点击右下角胶囊预览确认。`);
              toast.startCloseTimer(4000);
            } catch {}
          }
        } catch (err) {
          if (isStale()) return;
          oState.abortController = null;
          const msg = String((err && err.message) || err || "分析失败");
          oState.phase = "config";
          oState.minimized = false;
          oState.error = err && err.name === "AbortError" ? "" : msg;
          render();
        }
      };

      const applyPlan = async () => {
        if (!oState.plan) return;
        const ops = copilotMod.buildOrganizeApplyOps(oState.plan, {
          sourceCollectionId: oState.sourceCollectionId,
          removeFromSourceCollection: oState.options.removeFromSourceCollection,
        });
        if (!ops.itemOps.length) {
          oState.error = "请至少勾选一项改动。";
          render();
          return;
        }
        oState.phase = "applying";
        oState.error = "";
        oState.progressPct = 10;
        oState.progressText = "正在写入 Zotero…";
        render();

        const createdCollections = [];
        const itemChanges = [];
        let updatedCount = 0;
        let tagsAddedCount = 0;
        let colsAssignedCount = 0;
        let colsRemovedCount = 0;
        let failedCount = 0;

        try {
          const liveIndex = this._collectLibraryCollectionsForOrganize(oState.libraryID);
          for (const newPath of ops.collectionsToCreate) {
            await this._resolveOrCreateCollectionPath(oState.libraryID, newPath, liveIndex, createdCollections);
          }

          for (let i = 0; i < ops.itemOps.length; i += 1) {
            const op = ops.itemOps[i];
            oState.progressPct = Math.round(15 + ((i + 1) / ops.itemOps.length) * 85);
            const progEl = panel.querySelector(".ms-org-prog-status");
            const fillEl = panel.querySelector(".ms-org-prog-fill");
            if (progEl) progEl.textContent = `正在写入 ${i + 1} / ${ops.itemOps.length}…`;
            if (fillEl) fillEl.style.width = `${oState.progressPct}%`;

            try {
              const item = Zotero.Items && typeof Zotero.Items.get === "function" ? Zotero.Items.get(op.itemID) : null;
              if (!item) {
                failedCount += 1;
                continue;
              }
              const beforeTags = new Set(
                (typeof item.getTags === "function" ? item.getTags() : [])
                  .map((t) => String(typeof t === "string" ? t : (t && t.tag) || "").trim().toLowerCase())
                  .filter(Boolean)
              );
              const beforeCols = new Set(
                (typeof item.getCollections === "function" ? item.getCollections() : []).map((id) => String(id))
              );

              const addedTags = [];
              for (const tag of op.addTags) {
                if (beforeTags.has(tag.toLowerCase())) continue;
                item.addTag(tag);
                beforeTags.add(tag.toLowerCase());
                addedTags.push(tag);
              }

              const addedCollectionIds = [];
              for (const colSpec of op.addCollections) {
                let colId = colSpec.collectionId;
                if (!colId) {
                  const key = copilotMod.normalizeCollectionPathKey(colSpec.path);
                  const hit = liveIndex.byPathKey.get(key);
                  colId = hit ? hit.id : null;
                }
                if (!colId || beforeCols.has(String(colId))) continue;
                item.addToCollection(colId);
                beforeCols.add(String(colId));
                addedCollectionIds.push(colId);
              }

              const removedCollectionIds = [];
              if (op.removeCollectionIds.length && addedCollectionIds.length > 0) {
                for (const rmId of op.removeCollectionIds) {
                  if (beforeCols.has(String(rmId)) && !addedCollectionIds.some((a) => String(a) === String(rmId))) {
                    item.removeFromCollection(rmId);
                    removedCollectionIds.push(rmId);
                  }
                }
              }

              if (addedTags.length || addedCollectionIds.length || removedCollectionIds.length) {
                await item.saveTx();
                updatedCount += 1;
                tagsAddedCount += addedTags.length;
                colsAssignedCount += addedCollectionIds.length;
                colsRemovedCount += removedCollectionIds.length;
                itemChanges.push({
                  itemID: op.itemID,
                  addedTags,
                  addedCollectionIds,
                  removedCollectionIds,
                });
              }
            } catch (itemErr) {
              failedCount += 1;
              log(`applyOrganize item ${op.itemID} error: ${itemErr}`);
            }
          }

          this._lastOrganizeUndo = {
            createdAt: Date.now(),
            scopeLabel: oState.scopeLabel,
            updatedCount,
            tagsAddedCount,
            colsAssignedCount,
            createdCollections,
            itemChanges,
            undone: false,
          };

          oState.applyResult = {
            updatedCount,
            tagsAddedCount,
            colsAssignedCount,
            colsRemovedCount,
            createdCollectionsCount: createdCollections.length,
            failedCount,
          };
          oState.phase = "done";
          render();
        } catch (err) {
          oState.phase = "preview";
          oState.error = `写入失败：${(err && err.message) || err}`;
          render();
        }
      };

      const render = () => {
        panel.classList.toggle("is-minimized", Boolean(oState.minimized));
        panel.classList.toggle("is-wide", !oState.minimized && oState.phase === "preview");
        panel.replaceChildren();

        if (oState.minimized) {
          const mini = createHtmlEl(doc, "div", "ms-org-mini-bar");
          const isReady = oState.phase === "preview" || oState.phase === "done";
          mini.appendChild(createHtmlEl(doc, "span", `ms-org-mini-dot${isReady ? " is-ready" : ""}`));
          const statusLabel = oState.phase === "analyzing"
            ? `AI 自动整理（${oState.papers.length} 篇）· 分析中…`
            : oState.phase === "applying"
              ? "AI 自动整理 · 写入中…"
              : oState.phase === "preview"
                ? `AI 自动整理（${oState.papers.length} 篇）· 待确认`
                : oState.phase === "done"
                  ? "AI 自动整理 · 已完成"
                  : `AI 自动整理（${oState.papers.length} 篇）`;
          mini.appendChild(createHtmlEl(doc, "span", "ms-org-mini-text", statusLabel));
          mini.appendChild(createHtmlEl(doc, "span", "ms-org-mini-hint", "展开"));
          mini.addEventListener("click", () => {
            oState.minimized = false;
            render();
          });
          panel.appendChild(mini);
          return;
        }

        // Header
        const head = createHtmlEl(doc, "div", "ms-org-head");
        const titleWrap = createHtmlEl(doc, "div", "ms-org-title-wrap");
        titleWrap.appendChild(createHtmlEl(doc, "span", "ms-org-title", "AI 自动整理"));
        titleWrap.appendChild(createHtmlEl(doc, "span", "ms-org-scope", oState.scopeLabel));
        head.appendChild(titleWrap);
        const minBtn = createHtmlEl(doc, "button", "ms-org-btn is-sm", "—");
        minBtn.type = "button";
        minBtn.title = "最小化到后台";
        minBtn.addEventListener("click", () => {
          oState.minimized = true;
          render();
        });
        head.appendChild(minBtn);
        panel.appendChild(head);

        // Body
        const body = createHtmlEl(doc, "div", "ms-org-body");

        if (oState.error) {
          body.appendChild(createHtmlEl(doc, "div", "ms-org-err", oState.error));
        }

        if (oState.phase === "config") {
          if (this._lastOrganizeUndo && !this._lastOrganizeUndo.undone) {
            const u = this._lastOrganizeUndo;
            const undoBar = createHtmlEl(doc, "div", "ms-org-undo-banner");
            undoBar.appendChild(createHtmlEl(doc, "span", "", `上次已整理 ${u.updatedCount} 篇`));
            const undoBtn = createHtmlEl(doc, "button", "ms-org-btn is-sm ms-org-btn-warn", "↩ 撤销上次");
            undoBtn.type = "button";
            undoBtn.addEventListener("click", async () => {
              undoBtn.disabled = true;
              await this.undoLastOrganize(hostWin);
              render();
            });
            undoBar.appendChild(undoBtn);
            body.appendChild(undoBar);
          }

          // Only 2 clean core toggles
          const modeRow = createHtmlEl(doc, "div", "ms-org-mode-row");
          const makeModePill = (checked, label, onChange) => {
            const pill = createHtmlEl(doc, "label", `ms-org-toggle-pill${checked ? " is-on" : ""}`);
            const cb = createHtmlEl(doc, "input");
            cb.type = "checkbox";
            cb.checked = checked;
            cb.addEventListener("change", () => {
              onChange(cb.checked);
              render();
            });
            pill.appendChild(cb);
            pill.appendChild(createHtmlEl(doc, "span", "", label));
            return pill;
          };
          modeRow.appendChild(makeModePill(oState.options.enableTags, "打标签", (v) => { oState.options.enableTags = v; }));
          modeRow.appendChild(makeModePill(oState.options.enableCollections, "智能归类", (v) => { oState.options.enableCollections = v; }));
          body.appendChild(modeRow);

          // Single clean optional preference input
          const customField = createHtmlEl(doc, "div", "ms-org-field");
          const customInput = createHtmlEl(doc, "input");
          customInput.type = "text";
          customInput.value = oState.options.customInstruction || "";
          customInput.placeholder = "整理偏好（可选，如：按研究方法分目录）";
          customInput.addEventListener("input", () => { oState.options.customInstruction = customInput.value; });
          customField.appendChild(customInput);
          body.appendChild(customField);

          // Collapsible advanced options (hidden by default)
          const advToggle = createHtmlEl(doc, "button", "ms-org-adv-toggle", oState.showAdvanced ? "高级选项 ▴" : "高级选项 ▾");
          advToggle.type = "button";
          advToggle.addEventListener("click", () => {
            oState.showAdvanced = !oState.showAdvanced;
            render();
          });
          body.appendChild(advToggle);

          if (oState.showAdvanced) {
            const advBox = createHtmlEl(doc, "div", "ms-org-adv-box");
            if (oState.options.enableTags) {
              const langField = createHtmlEl(doc, "div", "ms-org-field");
              langField.appendChild(createHtmlEl(doc, "span", "", "标签语言"));
              const langSel = createHtmlEl(doc, "select");
              for (const [val, lbl] of [["mixed", "中英混合（默认）"], ["zh", "纯中文"], ["en", "纯英文"]]) {
                const opt = createHtmlEl(doc, "option", "", lbl);
                opt.value = val;
                opt.selected = oState.options.tagLanguage === val;
                langSel.appendChild(opt);
              }
              langSel.addEventListener("change", () => { oState.options.tagLanguage = langSel.value; });
              langField.appendChild(langSel);
              advBox.appendChild(langField);
            }
            const checks = createHtmlEl(doc, "div", "ms-org-check-row");
            if (oState.options.enableCollections) {
              const lblNew = createHtmlEl(doc, "label");
              const cbNew = createHtmlEl(doc, "input");
              cbNew.type = "checkbox";
              cbNew.checked = oState.options.allowNewCollections;
              cbNew.addEventListener("change", () => { oState.options.allowNewCollections = cbNew.checked; });
              lblNew.appendChild(cbNew);
              lblNew.appendChild(createHtmlEl(doc, "span", "", "允许新建文件夹"));
              checks.appendChild(lblNew);

              if (oState.sourceCollectionId) {
                const lblRm = createHtmlEl(doc, "label");
                const cbRm = createHtmlEl(doc, "input");
                cbRm.type = "checkbox";
                cbRm.checked = oState.options.removeFromSourceCollection;
                cbRm.addEventListener("change", () => { oState.options.removeFromSourceCollection = cbRm.checked; });
                lblRm.appendChild(cbRm);
                lblRm.appendChild(createHtmlEl(doc, "span", "", `归类后移出「${oState.sourceCollectionPath || "原目录"}」`));
                checks.appendChild(lblRm);
              }
            }
            if (checks.childNodes.length) advBox.appendChild(checks);
            body.appendChild(advBox);
          }
        } else if (oState.phase === "analyzing" || oState.phase === "applying") {
          const progWrap = createHtmlEl(doc, "div", "ms-org-prog-wrap");
          progWrap.appendChild(createHtmlEl(doc, "div", "ms-org-prog-status", oState.progressText || "处理中…"));
          const bar = createHtmlEl(doc, "div", "ms-org-prog-bar");
          const fill = createHtmlEl(doc, "div", "ms-org-prog-fill");
          fill.style.width = `${Math.max(6, Math.min(100, oState.progressPct || 10))}%`;
          bar.appendChild(fill);
          progWrap.appendChild(bar);
          body.appendChild(progWrap);
        } else if (oState.phase === "preview" && oState.plan) {
          const summary = copilotMod.computeOrganizePlanSummary(oState.plan);

          // Single slim toolbar: stats + toggle all
          const toolbar = createHtmlEl(doc, "div", "ms-org-toolbar");
          const pills = createHtmlEl(doc, "div", "ms-org-summary-pills");
          pills.appendChild(createHtmlEl(doc, "span", "ms-org-pill accent", `${summary.itemsWithChanges}/${summary.totalItems} 篇`));
          if (oState.options.enableTags) pills.appendChild(createHtmlEl(doc, "span", "ms-org-pill", `+${summary.totalNewTags} 标签`));
          if (oState.options.enableCollections) pills.appendChild(createHtmlEl(doc, "span", "ms-org-pill", `${summary.totalAssignments} 归类`));
          if (summary.newCollectionCount > 0) pills.appendChild(createHtmlEl(doc, "span", "ms-org-pill new", `+${summary.newCollectionCount} 新目录`));
          toolbar.appendChild(pills);

          const allSelected = oState.plan.items.every((it) => it.selected);
          const toggleAllBtn = createHtmlEl(doc, "button", "ms-org-btn is-sm", allSelected ? "全不选" : "全选");
          toggleAllBtn.type = "button";
          toggleAllBtn.addEventListener("click", () => {
            const targetVal = !allSelected;
            for (const it of oState.plan.items) it.selected = targetVal;
            render();
          });
          toolbar.appendChild(toggleAllBtn);
          body.appendChild(toolbar);

          // Compact inline new folders strip
          if (oState.plan.newCollections && oState.plan.newCollections.length > 0) {
            const ncRow = createHtmlEl(doc, "div", "ms-org-newcols-row");
            ncRow.appendChild(createHtmlEl(doc, "span", "", "新建目录："));
            for (const nc of oState.plan.newCollections) {
              const chip = createHtmlEl(doc, "label", `ms-org-newcol-chip${nc.enabled === false ? " is-off" : ""}`);
              chip.title = nc.reason || nc.path;
              const cb = createHtmlEl(doc, "input");
              cb.type = "checkbox";
              cb.checked = nc.enabled !== false;
              cb.addEventListener("change", () => {
                nc.enabled = cb.checked;
                render();
              });
              chip.appendChild(cb);
              chip.appendChild(createHtmlEl(doc, "span", "", nc.path));
              ncRow.appendChild(chip);
            }
            body.appendChild(ncRow);
          }

          const enabledNewColSet = new Set(
            (oState.plan.newCollections || [])
              .filter((c) => c.enabled !== false)
              .map((c) => copilotMod.normalizeCollectionPathKey(c.path))
          );

          const itemsWrap = createHtmlEl(doc, "div", "ms-org-items");
          for (const item of oState.plan.items) {
            const card = createHtmlEl(doc, "div", `ms-org-item${item.selected ? "" : " is-unchecked"}`);
            const iHead = createHtmlEl(doc, "div", "ms-org-item-head");
            const cb = createHtmlEl(doc, "input");
            cb.type = "checkbox";
            cb.checked = Boolean(item.selected);
            cb.addEventListener("change", () => {
              item.selected = cb.checked;
              render();
            });
            const tEl = createHtmlEl(doc, "div", "ms-org-item-title", `${item.index}. ${item.title}`);
            if (item.year) tEl.appendChild(createHtmlEl(doc, "span", "ms-org-item-year", `(${item.year})`));
            if (item.reason) tEl.title = item.reason;
            iHead.appendChild(cb);
            iHead.appendChild(tEl);
            card.appendChild(iHead);

            if (oState.options.enableTags) {
              const tRow = createHtmlEl(doc, "div", "ms-org-row-line");
              for (const tObj of item.tags) {
                const chip = createHtmlEl(
                  doc,
                  "button",
                  `ms-org-tag-chip${tObj.isExisting ? " is-existing" : ""}${tObj.selected ? "" : " is-off"}`,
                  `# ${tObj.tag}`
                );
                chip.type = "button";
                chip.title = tObj.isExisting ? "复用已有标签（点击取消）" : "点击切换";
                chip.addEventListener("click", () => {
                  tObj.selected = !tObj.selected;
                  if (tObj.selected) item.selected = true;
                  render();
                });
                tRow.appendChild(chip);
              }
              const addTagBtn = createHtmlEl(doc, "button", "ms-org-mini-add", "+");
              addTagBtn.type = "button";
              addTagBtn.title = "手动添加标签";
              addTagBtn.addEventListener("click", () => {
                const entered = hostWin && typeof hostWin.prompt === "function" ? hostWin.prompt("添加标签：", "") : "";
                const clean = copilotMod.sanitizeOrganizeTag(entered);
                if (!clean) return;
                if (!item.tags.some((t) => t.tag.toLowerCase() === clean.toLowerCase())) {
                  item.tags.push({ tag: clean, selected: true, isExisting: false });
                  item.selected = true;
                  render();
                }
              });
              tRow.appendChild(addTagBtn);
              card.appendChild(tRow);
            }

            if (oState.options.enableCollections) {
              const cRow = createHtmlEl(doc, "div", "ms-org-row-line");
              for (const cObj of item.targetCollections) {
                const blockedByParent = cObj.isNew && !enabledNewColSet.has(copilotMod.normalizeCollectionPathKey(cObj.path));
                const effectiveOn = cObj.selected && !blockedByParent;
                const chip = createHtmlEl(
                  doc,
                  "button",
                  `ms-org-col-chip${cObj.isNew ? " is-new" : ""}${effectiveOn ? "" : " is-off"}`,
                  `${cObj.isNew ? "+ " : "📁 "}${cObj.path}`
                );
                chip.type = "button";
                chip.addEventListener("click", () => {
                  if (blockedByParent) return;
                  cObj.selected = !cObj.selected;
                  if (cObj.selected) item.selected = true;
                  render();
                });
                cRow.appendChild(chip);
              }
              if (oState.collectionIndex.entries.length > 0) {
                const sel = createHtmlEl(doc, "select", "ms-org-col-add");
                const ph = createHtmlEl(doc, "option", "", "+ 文件夹…");
                ph.value = "";
                sel.appendChild(ph);
                for (const ce of oState.collectionIndex.entries) {
                  const opt = createHtmlEl(doc, "option", "", ce.path);
                  opt.value = String(ce.id);
                  sel.appendChild(opt);
                }
                sel.addEventListener("change", () => {
                  const chosenId = sel.value;
                  if (!chosenId) return;
                  const entry = oState.collectionIndex.byId.get(Number(chosenId) || chosenId);
                  if (entry && !item.targetCollections.some((c) => copilotMod.normalizeCollectionPathKey(c.path) === entry.pathKey)) {
                    item.targetCollections.push({
                      path: entry.path,
                      pathKey: entry.pathKey,
                      collectionId: entry.id,
                      isNew: false,
                      selected: true,
                    });
                    item.selected = true;
                  }
                  render();
                });
                cRow.appendChild(sel);
              }
              card.appendChild(cRow);
            }

            itemsWrap.appendChild(card);
          }
          body.appendChild(itemsWrap);
        } else if (oState.phase === "done" && oState.applyResult) {
          const r = oState.applyResult;
          const summaryBits = [`更新 ${r.updatedCount} 篇`];
          if (r.tagsAddedCount) summaryBits.push(`+${r.tagsAddedCount} 标签`);
          if (r.colsAssignedCount) summaryBits.push(`${r.colsAssignedCount} 归类`);
          if (r.createdCollectionsCount) summaryBits.push(`+${r.createdCollectionsCount} 新目录`);
          if (r.colsRemovedCount) summaryBits.push(`移出 ${r.colsRemovedCount} 篇`);
          if (r.failedCount) summaryBits.push(`失败 ${r.failedCount} 篇`);
          body.appendChild(createHtmlEl(doc, "div", "ms-org-done-box", `✅ ${summaryBits.join(" · ")}`));
        }

        panel.appendChild(body);

        // Footer
        const foot = createHtmlEl(doc, "div", "ms-org-foot");
        const rightActs = createHtmlEl(doc, "div", "ms-org-foot-right");

        if (oState.phase === "config") {
          const cancelBtn = createHtmlEl(doc, "button", "ms-org-btn", "取消");
          cancelBtn.type = "button";
          cancelBtn.addEventListener("click", closePanel);
          const startBtn = createHtmlEl(doc, "button", "ms-org-btn ms-org-btn-primary", "开始整理");
          startBtn.type = "button";
          startBtn.disabled = !oState.options.enableTags && !oState.options.enableCollections;
          startBtn.addEventListener("click", () => { void startAnalyze(); });
          rightActs.appendChild(cancelBtn);
          rightActs.appendChild(startBtn);
        } else if (oState.phase === "analyzing") {
          const stopBtn = createHtmlEl(doc, "button", "ms-org-btn ms-org-btn-danger", "停止");
          stopBtn.type = "button";
          stopBtn.addEventListener("click", stopAnalyzeNow);
          rightActs.appendChild(stopBtn);
        } else if (oState.phase === "preview" && oState.plan) {
          const sum = copilotMod.computeOrganizePlanSummary(oState.plan);
          const backBtn = createHtmlEl(doc, "button", "ms-org-btn", "返回");
          backBtn.type = "button";
          backBtn.addEventListener("click", () => { oState.phase = "config"; render(); });
          foot.appendChild(backBtn);

          const applyBtn = createHtmlEl(doc, "button", "ms-org-btn ms-org-btn-primary", `确认写入 (${sum.itemsWithChanges})`);
          applyBtn.type = "button";
          applyBtn.disabled = sum.itemsWithChanges === 0;
          applyBtn.addEventListener("click", () => { void applyPlan(); });
          rightActs.appendChild(applyBtn);
        } else if (oState.phase === "done") {
          const canUndo = Boolean(this._lastOrganizeUndo && !this._lastOrganizeUndo.undone);
          if (canUndo) {
            const undoBtn = createHtmlEl(doc, "button", "ms-org-btn ms-org-btn-warn", "↩ 撤销");
            undoBtn.type = "button";
            undoBtn.addEventListener("click", async () => {
              undoBtn.disabled = true;
              await this.undoLastOrganize(hostWin);
              render();
            });
            foot.appendChild(undoBtn);
          }
          const doneBtn = createHtmlEl(doc, "button", "ms-org-btn ms-org-btn-primary", "完成");
          doneBtn.type = "button";
          doneBtn.addEventListener("click", closePanel);
          rightActs.appendChild(doneBtn);
        }

        foot.appendChild(rightActs);
        panel.appendChild(foot);
      };

      oState._restore = () => {
        oState.minimized = false;
        render();
      };
      render();
    }

    async openMultiPaperStudioForItems(items, win = null, { customTitle = "", appendToExisting = false, contextMode = "", radarScope = "collection", preferViewMode = "", preferContextPane = null, targetSidebarBody = null } = {}) {
      const hostWin = getHostWindow(win);
      const doc = hostWin && hostWin.document;
      if (!doc) return;
      ensureMultiPaperStyles(doc);
      ensureCopilotStyles(doc);
      await this._ensurePersistedHistoryLoaded();

      const copilotMod = this._copilotModule;
      const maxItems = (copilotMod && copilotMod.MULTI_PAPER_MAX_ITEMS) || 15;

      // Deduplicate raw input items by canonicalKey
      const rawTargets = [];
      const seen = new Set();
      for (const it of Array.isArray(items) ? items : []) {
        if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
        const t = this._resolveCanonicalTarget(it);
        if (!t || !t.canonicalItem) continue;
        if (typeof t.canonicalItem.isNote === "function" && t.canonicalItem.isNote()) continue;
        if (typeof t.canonicalItem.isRegularItem === "function" && !t.canonicalItem.isRegularItem() && t.canonicalItem.attachmentContentType !== "application/pdf") continue;
        if (!seen.has(t.canonicalKey)) {
          seen.add(t.canonicalKey);
          rawTargets.push(t);
          if (rawTargets.length >= maxItems) break;
        }
      }

      const desiredMode = ["single", "multi", "radar", "general"].includes(contextMode)
        ? contextMode
        : (rawTargets.length >= 2 ? "multi" : (rawTargets.length === 1 ? "single" : "multi"));

      const vw = Number(hostWin.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 1280;
      const vh = Number(hostWin.innerHeight) || (doc.documentElement && doc.documentElement.clientHeight) || 800;
      const savedRect = copilotMod && typeof copilotMod.parseStudioRect === "function"
        ? copilotMod.parseStudioRect(getPref("studioRectV2Json", ""), { viewportW: vw, viewportH: vh })
        : { left: 160, top: 56, width: 840, height: 620 };

      const savedPrefView = String(getPref("studioViewMode", "dock") || "dock");
      const fallbackView = ["dock", "float", "tab"].includes(savedPrefView) ? savedPrefView : "dock";
      const prevViewMode = ["dock", "float", "tab"].includes(preferViewMode)
        ? preferViewMode
        : ((this._multiPaperState && this._multiPaperState.viewMode) || fallbackView);
      const prevTabID = this._multiPaperState ? this._multiPaperState.tabID : null;
      const prevTabContainer = this._multiPaperState ? this._multiPaperState.tabContainer : null;
      const prevGeneralTurns = (this._multiPaperState && Array.isArray(this._multiPaperState.generalTurns))
        ? this._multiPaperState.generalTurns
        : ((this._historyStore && Array.isArray(this._historyStore.generalTurns))
          ? this._historyStore.generalTurns.map((t) => ({ ...t, pending: false, reasoningOpen: false }))
          : []);

      if (!this._multiPaperState) {
        this._multiPaperState = {
          hostWin,
          sessionId: `ms-${Date.now().toString(36)}`,
          title: customTitle || "",
          contextMode: desiredMode,
          viewMode: prevViewMode,
          visible: true,
          floatRect: savedRect,
          dockWidth: Math.max(340, Number(getPref("studioDockWidth", 440)) || 440),
          tabID: prevTabID,
          tabContainer: prevTabContainer,
          prevTabID: "zotero-pane",
          // Single-paper mode (shares live _getCopilotSession(singleCanonicalKey) across side-dock / float / tab!)
          singleCanonicalKey: "",
          singleItem: null,
          singleLoading: false,
          singleScopeMode: "full",
          singleRangeStart: 1,
          singleRangeEnd: 3,
          mountedInSideDock: false,
          mountedInSidebar: false,
          sidebarHostBody: null,
          studioDrawer: "",
          drawerPromptEdit: null,
          drawerTemplateEdit: null,
          drawerTemplateExtra: "",
          selectedTemplateId: "",
          loadSinglePaper: null,
          dockIntoBody: null,
          syncSidebarHostForActiveTab: null,
          runSingleSelectionAction: null,
          askSingleQuestion: null,
          focusTextarea: null,
          // Multi-paper mode
          papers: [],
          turns: [],
          packed: null,
          // Radar mode (up to 120 papers metadata + abstracts)
          radarScope: radarScope || "collection",
          radarCollectionName: "",
          radarHasCollection: false,
          radarPapers: [],
          radarPacked: null,
          radarTurns: [],
          radarLoading: false,
          // General mode
          generalTurns: prevGeneralTurns,
          // Context capsules (Step 2)
          includeAnnotations: false,
          includeNotes: false,
          clipboardText: "",
          attachedImage: null,
          // UI & per-mode concurrent streaming state (v0.6.6)
          loadingContext: false,
          streaming: false,
          abortController: null,
          modeStreaming: { multi: false, radar: false, general: false },
          modeAborts: { multi: null, radar: null, general: null },
          modeErrors: { single: "", multi: "", radar: "", general: "" },
          modeRetries: { single: null, multi: null, radar: null, general: null },
          singleErrorKey: "",
          modeDrafts: { single: "", multi: "", radar: "", general: "" },
          modeSkills: { single: null, multi: null, radar: null, general: null },
          errorMessage: "",
          historyOpen: false,
          openMenu: "",
          papersExpanded: null,
          pickerOpen: false,
          pickerScope: "collection",
          pickerQuery: "",
          pickerLoading: false,
          pickerCandidates: [],
          pickerHasCollection: false,
          pickerCollectionName: "",
          pickerDraftKeys: null,
          pickerDraftItemMap: new Map(),
          render: null,
          syncModeRunningDots: null,
          patchLiveMultiReasoning: null,
          patchLiveMultiBody: null,
          showWorkspace: null,
          hideWorkspace: null,
        };
      } else {
        const st = this._multiPaperState;
        if (st.hostWin && st.hostWin !== hostWin) {
          // Cleanly detach workspace DOM from previous Zotero main window before mounting in new window
          try {
            const oldWin = st.hostWin;
            const oldDoc = oldWin && oldWin.document;
            if (st.tabID && oldWin && oldWin.Zotero_Tabs && typeof oldWin.Zotero_Tabs.close === "function") {
              const oldTabId = st.tabID;
              st.tabID = null;
              st.tabContainer = null;
              try { oldWin.Zotero_Tabs.close(oldTabId, { skipHistory: true }); } catch {}
            }
            if (oldDoc) {
              const oldRoot = oldDoc.getElementById(MULTI_STUDIO_ROOT_ID);
              if (oldRoot && oldRoot.parentNode) oldRoot.parentNode.removeChild(oldRoot);
              const oldBd = oldDoc.getElementById(MULTI_STUDIO_BACKDROP_ID);
              if (oldBd && oldBd.parentNode) oldBd.parentNode.removeChild(oldBd);
              const oldShell = oldDoc.getElementById(SIDE_DOCK_SHELL_ID);
              if (oldShell) oldShell.classList.remove("is-open");
            }
            this._syncToolbarLogoState(oldWin, false);
            this._notifyLayoutResizeForDock(oldWin);
          } catch {}
          st.mountedInSideDock = false;
          st.mountedInSidebar = false;
          st.sidebarHostBody = null;
          st.tabID = null;
          st.tabContainer = null;
        }
        st.hostWin = hostWin;
        if (!st.modeStreaming) st.modeStreaming = { multi: false, radar: false, general: false };
        if (!st.modeAborts) st.modeAborts = { multi: null, radar: null, general: null };
        if (!st.modeErrors) st.modeErrors = { single: "", multi: "", radar: "", general: "" };
        if (!st.modeRetries) st.modeRetries = { single: null, multi: null, radar: null, general: null };
        if (typeof st.singleErrorKey !== "string") st.singleErrorKey = "";
        if (!st.modeDrafts) st.modeDrafts = { single: "", multi: "", radar: "", general: "" };
        if (!st.modeSkills) st.modeSkills = { single: null, multi: null, radar: null, general: null };
        st.visible = true;
        st.contextMode = desiredMode;
        if (["dock", "float", "tab"].includes(preferViewMode)) st.viewMode = preferViewMode;
        st.openMenu = "";
        st.studioDrawer = "";
        if (customTitle && desiredMode === "multi") st.title = customTitle;
        if (radarScope && desiredMode === "radar") st.radarScope = radarScope;
        if (!appendToExisting && desiredMode === "multi" && rawTargets.length > 0) {
          if (st.modeAborts.multi) { try { st.modeAborts.multi.abort(); } catch {} }
          st.sessionId = `ms-${Date.now().toString(36)}`;
          st.papers = [];
          st.turns = [];
          st.packed = null;
          st.modeStreaming.multi = false;
          st.modeAborts.multi = null;
          st.modeErrors.multi = "";
          st.streaming = Boolean(st.modeStreaming.multi || st.modeStreaming.radar || st.modeStreaming.general);
        }
      }
      const state = this._multiPaperState;

      // Mount workspace root in hostWin.document (non-modal!)
      let backdrop = doc.getElementById(MULTI_STUDIO_BACKDROP_ID);
      if (!backdrop) {
        backdrop = createHtmlEl(doc, "div");
        backdrop.id = MULTI_STUDIO_BACKDROP_ID;
        (doc.documentElement || doc.body).appendChild(backdrop);
      }
      backdrop.className = "";

      let root = doc.getElementById(MULTI_STUDIO_ROOT_ID);
      if (!root) {
        root = createHtmlEl(doc, "div");
        root.id = MULTI_STUDIO_ROOT_ID;
        (doc.documentElement || doc.body).appendChild(root);
      }

      const getZTabs = () => (hostWin && hostWin.Zotero_Tabs) || (typeof Zotero_Tabs !== "undefined" ? Zotero_Tabs : null);

      const refreshInactiveSidebarPlaceholders = () => {
        this._pruneSidebarHosts();
        for (const h of this._sidebarHosts) {
          if (!h || !h.body || !h.body.isConnected) continue;
          if (root.parentNode === h.body) continue;
          this._renderSidebarPlaceholder(h.body, hostWin);
        }
      };

      const detachFromSidebarToDoc = () => {
        const oldBody = state.sidebarHostBody;
        const wasSideDock = Boolean(state.mountedInSideDock);
        state.mountedInSideDock = false;
        state.mountedInSidebar = false;
        state.sidebarHostBody = null;
        const shell = doc.getElementById(SIDE_DOCK_SHELL_ID);
        if (shell) shell.classList.remove("is-open");
        if (root.parentNode !== (doc.documentElement || doc.body)) {
          (doc.documentElement || doc.body).appendChild(root);
        }
        if (oldBody && oldBody.isConnected) {
          this._renderSidebarPlaceholder(oldBody, hostWin);
        }
        if (wasSideDock) {
          this._notifyLayoutResizeForDock(hostWin);
        }
      };

      const applyFloatRect = () => {
        const curVw = Number(hostWin.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 1280;
        const curVh = Number(hostWin.innerHeight) || (doc.documentElement && doc.documentElement.clientHeight) || 800;
        if (state.viewMode === "dock") {
          if (state.mountedInSideDock) {
            const shell = doc.getElementById(SIDE_DOCK_SHELL_ID);
            const maxDock = Math.max(400, Math.round(curVw * 0.72));
            const dw = Math.max(340, Math.min(maxDock, Math.round(Number(state.dockWidth) || 440)));
            state.dockWidth = dw;
            if (shell) shell.style.width = `${dw}px`;
            root.style.left = "";
            root.style.top = "";
            root.style.height = "";
            root.style.width = "";
            root.classList.toggle("is-narrow", dw < 540);
            return;
          }
          if (state.mountedInSidebar) {
            root.style.left = "";
            root.style.top = "";
            root.style.height = "";
            root.style.width = "";
            const measuredW = Math.round(root.getBoundingClientRect().width || (root.parentElement && root.parentElement.clientWidth) || 0);
            root.classList.toggle("is-narrow", measuredW > 0 ? measuredW < 540 : true);
            return;
          }
          const maxDock = Math.max(360, curVw - 24);
          const dw = Math.max(360, Math.min(maxDock, Math.round(Number(state.dockWidth) || 440)));
          state.dockWidth = dw;
          root.style.left = "";
          root.style.top = "";
          root.style.height = "";
          root.style.width = `${dw}px`;
          root.classList.toggle("is-narrow", dw < 560);
          return;
        }
        if (state.viewMode !== "float") {
          root.style.left = "";
          root.style.top = "";
          root.style.width = "";
          root.style.height = "";
          root.classList.toggle("is-narrow", curVw < 560);
          return;
        }
        const r = copilotMod && typeof copilotMod.parseStudioRect === "function"
          ? copilotMod.parseStudioRect(state.floatRect, { viewportW: curVw, viewportH: curVh })
          : state.floatRect;
        state.floatRect = r;
        root.style.left = `${r.left}px`;
        root.style.top = `${r.top}px`;
        root.style.width = `${r.width}px`;
        root.style.height = `${r.height}px`;
        root.classList.toggle("is-narrow", r.width < 560);
      };

      const closeNativeTabKeepRoot = () => {
        const ZTabs = getZTabs();
        if (root.parentNode !== (doc.documentElement || doc.body)) {
          (doc.documentElement || doc.body).appendChild(root);
        }
        if (state.tabID) {
          const closingId = state.tabID;
          state.tabID = null;
          state.tabContainer = null;
          if (ZTabs && typeof ZTabs.close === "function") {
            try { ZTabs.close(closingId, { skipHistory: true }); } catch {}
          }
        }
      };

      const mountIntoSidebarBody = (body) => {
        if (!body || !body.isConnected) return false;
        if (state.tabID) closeNativeTabKeepRoot();
        while (body.firstChild && body.firstChild !== root) {
          body.removeChild(body.firstChild);
        }
        if (root.parentNode !== body) {
          body.appendChild(root);
        }
        state.viewMode = "dock";
        state.mountedInSidebar = true;
        state.sidebarHostBody = body;
        state.visible = true;
        try { setPref("studioViewMode", "dock"); } catch {}
        refreshInactiveSidebarPlaceholders();
        render();
        return true;
      };

      const dockIntoIndependentSideDock = async () => {
        if (state.tabID) closeNativeTabKeepRoot();
        const dockInfo = this._ensureIndependentSideDock(hostWin);
        if (dockInfo && dockInfo.shell && dockInfo.host) {
          const { shell, host } = dockInfo;
          while (host.firstChild && host.firstChild !== root) {
            host.removeChild(host.firstChild);
          }
          if (root.parentNode !== host) {
            host.appendChild(root);
          }
          const curVw = Number(hostWin.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 1280;
          const maxDock = Math.max(400, Math.round(curVw * 0.72));
          const dw = Math.max(340, Math.min(maxDock, Math.round(Number(state.dockWidth) || 440)));
          state.dockWidth = dw;
          shell.style.width = `${dw}px`;
          shell.classList.add("is-open");
          state.viewMode = "dock";
          state.mountedInSideDock = true;
          state.mountedInSidebar = false;
          state.sidebarHostBody = null;
          state.visible = true;
          try { setPref("studioViewMode", "dock"); } catch {}
          render();
          this._notifyLayoutResizeForDock(hostWin);
          return true;
        }
        // Fallback when #tabs-deck / #browser unavailable: fixed right dock
        detachFromSidebarToDoc();
        state.viewMode = "dock";
        state.visible = true;
        try { setPref("studioViewMode", "dock"); } catch {}
        render();
        return false;
      };

      const dockIntoNativeSidebar = async () => {
        return dockIntoIndependentSideDock();
      };

      const syncSidebarHostForActiveTab = async () => {
        if (!state.visible) return;
        if (state.contextMode === "multi") {
          if (!this._isReaderTabSelected(hostWin) && (!state.turns || !state.turns.length) && !(state.modeStreaming && state.modeStreaming.multi) && !state.pickerOpen) {
            try {
              const zp = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
              const sel = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
              if (sel.length >= 1 && (!state.papers || !state.papers.length) && typeof state.syncMultiPapersFromItems === "function") {
                await state.syncMultiPapersFromItems(sel);
              }
            } catch {}
          }
          return;
        }
        // Independent side dock stays smoothly pinned across ALL tabs — only auto-follow single-paper context!
        if (state.contextMode !== "single") return;
        try {
          if (this._isReaderTabSelected(hostWin)) {
            const ZTabs = getZTabs();
            const sid = ZTabs && ZTabs.selectedID;
            const reader = sid && Zotero.Reader && typeof Zotero.Reader.getByTabID === "function"
              ? Zotero.Reader.getByTabID(sid)
              : null;
            const att = reader && reader.itemID && Zotero.Items ? Zotero.Items.get(reader.itemID) : null;
            const target = this._resolveCanonicalTarget(att);
            if (target && target.canonicalItem && target.canonicalKey !== state.singleCanonicalKey) {
              await loadSinglePaper(target.canonicalItem);
            }
          } else {
            const zp = (hostWin && hostWin.ZoteroPane) || Zotero.getActiveZoteroPane();
            const sel = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
            if (sel.length === 1) {
              const target = this._resolveCanonicalTarget(sel[0]);
              if (target && target.canonicalItem && !(typeof target.canonicalItem.isNote === "function" && target.canonicalItem.isNote()) && target.canonicalKey !== state.singleCanonicalKey) {
                await loadSinglePaper(target.canonicalItem);
              }
            }
          }
        } catch {}
      };

      const setViewMode = async (nextMode) => {
        const target = ["float", "tab", "dock"].includes(nextMode) ? nextMode : "dock";
        const ZTabs = getZTabs();
        if (target === "dock") {
          await dockIntoIndependentSideDock();
          return;
        }
        if (state.mountedInSideDock || state.mountedInSidebar) {
          detachFromSidebarToDoc();
        }
        if (target === "tab") {
          if (ZTabs && typeof ZTabs.add === "function") {
            if (!state.tabID) {
              try {
                state.prevTabID = ZTabs.selectedID || "zotero-pane";
                const added = ZTabs.add({
                  id: "mingseek-ai-workspace-tab",
                  type: "mingseek",
                  title: "明识 AI 工作台",
                  data: { icon: "mingseek" },
                  select: true,
                  onClose: () => {
                    if (!state.tabID) return; // programmatic close when switching to float/dock
                    state.tabID = null;
                    state.tabContainer = null;
                    state.visible = false;
                    state.viewMode = "dock";
                    if (root && root.parentNode !== (doc.documentElement || doc.body)) {
                      (doc.documentElement || doc.body).appendChild(root);
                    }
                    root.className = "";
                    this._syncToolbarLogoState(hostWin, false);
                    refreshInactiveSidebarPlaceholders();
                  },
                });
                if (added && added.id && added.container) {
                  state.tabID = added.id;
                  state.tabContainer = added.container;
                  added.container.classList.add("ms-zotero-tab-host");
                  added.container.style.display = "flex";
                  added.container.style.flexDirection = "column";
                  added.container.style.flex = "1 1 0";
                  added.container.style.width = "100%";
                  added.container.style.height = "100%";
                  added.container.style.minHeight = "0";
                  added.container.style.overflow = "hidden";
                  added.container.appendChild(root);
                  state.viewMode = "tab";
                  state.visible = true;
                  try { setPref("studioViewMode", "tab"); } catch {}
                  refreshInactiveSidebarPlaceholders();
                  render();
                  return;
                }
              } catch (tabErr) {
                log(`Zotero_Tabs.add fallback to float: ${tabErr}`);
              }
            } else {
              state.viewMode = "tab";
              state.visible = true;
              if (state.tabContainer && root.parentNode !== state.tabContainer) {
                state.tabContainer.appendChild(root);
              }
              if (typeof ZTabs.select === "function") {
                try { ZTabs.select(state.tabID); } catch {}
              }
              try { setPref("studioViewMode", "tab"); } catch {}
              refreshInactiveSidebarPlaceholders();
              render();
              return;
            }
          }
          // Fallback if Zotero_Tabs unavailable
          state.viewMode = "float";
          const curVw = Number(hostWin.innerWidth) || 1280;
          const curVh = Number(hostWin.innerHeight) || 800;
          state.floatRect = { left: 24, top: 82, width: Math.max(640, curVw - 48), height: Math.max(440, curVh - 104) };
          state.visible = true;
          render();
          return;
        }

        // Switching to float -> detach from native tab if needed
        if (state.tabID) closeNativeTabKeepRoot();
        state.viewMode = "float";
        state.visible = true;
        try { setPref("studioViewMode", "float"); } catch {}
        refreshInactiveSidebarPlaceholders();
        render();
      };

      const hideWorkspace = () => {
        if (state.tabID) closeNativeTabKeepRoot();
        const shell = doc.getElementById(SIDE_DOCK_SHELL_ID);
        const wasSideDock = Boolean(shell && shell.classList.contains("is-open"));
        if (shell) shell.classList.remove("is-open");
        state.visible = false;
        root.className = "";
        this._syncToolbarLogoState(hostWin, false);
        if (wasSideDock) {
          this._notifyLayoutResizeForDock(hostWin);
        }
      };

      const showWorkspace = async () => {
        state.visible = true;
        if (state.viewMode === "tab") {
          await setViewMode("tab");
        } else if (state.viewMode === "dock") {
          await dockIntoIndependentSideDock();
        } else {
          render();
        }
      };

      state.hideWorkspace = hideWorkspace;
      state.showWorkspace = showWorkspace;
      state.dockIntoBody = (body) => setViewMode("dock", { forceBody: body });
      state.syncSidebarHostForActiveTab = syncSidebarHostForActiveTab;

      // Bind Esc, OS-titlebar drag shield & host window resize auto-reclamp once per root
      if (!root.dataset.msEscBound) {
        root.dataset.msEscBound = "1";
        const closeSelCtxMenu = () => {
          const stale = doc.getElementById("mingseek-sel-ctxmenu");
          if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
        };
        const getStudioSelectionText = () => {
          try {
            const sel = (hostWin && typeof hostWin.getSelection === "function" ? hostWin.getSelection() : null)
              || (doc && typeof doc.getSelection === "function" ? doc.getSelection() : null);
            if (!sel || sel.isCollapsed || !sel.rangeCount) return "";
            const anchorIn = sel.anchorNode && root.contains(sel.anchorNode);
            const focusIn = sel.focusNode && root.contains(sel.focusNode);
            if (!anchorIn && !focusIn) return "";
            return String(sel.toString() || "");
          } catch {
            return "";
          }
        };

        // Prevent floating/fixed-dock drags from bubbling to Zotero's frameless titlebar drag/unmaximize handler
        root.addEventListener("mousedown", (ev) => {
          closeSelCtxMenu();
          if (state.viewMode === "float" || (state.viewMode === "dock" && !state.mountedInSideDock && !state.mountedInSidebar)) {
            ev.stopPropagation();
          }
          if (state.openMenu && (!ev.target || !ev.target.closest || !ev.target.closest(".ms-mp-popover, .ms-mp-menu-trigger"))) {
            state.openMenu = "";
            if (typeof state.render === "function") state.render();
          }
        });
        doc.addEventListener("mousedown", (ev) => {
          if (!ev.target || !ev.target.closest || !ev.target.closest("#mingseek-sel-ctxmenu")) {
            closeSelCtxMenu();
          }
          if (state.visible && state.openMenu && (!ev.target || !ev.target.closest || !ev.target.closest(".ms-mp-popover, .ms-mp-menu-trigger"))) {
            state.openMenu = "";
            if (typeof state.render === "function") state.render();
          }
        });
        root.addEventListener("dblclick", (ev) => {
          if (state.viewMode === "float" || (state.viewMode === "dock" && !state.mountedInSideDock && !state.mountedInSidebar)) {
            ev.stopPropagation();
          }
        });

        // Right-click "复制" menu for selected text inside Zotero XUL chrome (where browser default menu doesn't appear)
        root.addEventListener("contextmenu", (ev) => {
          const targetTag = ev.target && ev.target.tagName ? String(ev.target.tagName).toUpperCase() : "";
          if (targetTag === "TEXTAREA" || targetTag === "INPUT") return;
          const aiBody = ev.target && ev.target.closest ? ev.target.closest(".ms-mp-ai-body, .ms-mp-user-msg, .ms-mp-think-body") : null;
          const selTxt = getStudioSelectionText();
          if (!selTxt && !aiBody) return;
          ev.preventDefault();
          ev.stopPropagation();
          closeSelCtxMenu();

          const menu = createHtmlEl(doc, "div");
          menu.id = "mingseek-sel-ctxmenu";
          if (selTxt) {
            const cpSel = createHtmlEl(doc, "button", "ms-ctx-btn");
            cpSel.type = "button";
            cpSel.dataset.msCtxAct = "copy-selection";
            cpSel.appendChild(createSvgIcon(doc, [
              { tag: "rect", x: 9, y: 9, width: 13, height: 13, rx: 2 },
              { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" },
            ], 13));
            cpSel.appendChild(createHtmlEl(doc, "span", "", "复制所选文本"));
            cpSel.addEventListener("mousedown", (me) => me.stopPropagation());
            cpSel.addEventListener("click", () => {
              this._copyTextToClipboard(selTxt, hostWin);
              closeSelCtxMenu();
            });
            menu.appendChild(cpSel);
          }
          if (aiBody) {
            const selAll = createHtmlEl(doc, "button", "ms-ctx-btn");
            selAll.type = "button";
            selAll.dataset.msCtxAct = "select-block";
            selAll.appendChild(createSvgIcon(doc, [
              { d: "M4 7V4h3M17 4h3v3M4 17v3h3M17 20h3v-3" },
            ], 13));
            selAll.appendChild(createHtmlEl(doc, "span", "", "全选本段内容"));
            selAll.addEventListener("mousedown", (me) => me.stopPropagation());
            selAll.addEventListener("click", () => {
              try {
                const range = doc.createRange();
                range.selectNodeContents(aiBody);
                const sel = (hostWin && hostWin.getSelection ? hostWin.getSelection() : doc.getSelection());
                if (sel) { sel.removeAllRanges(); sel.addRange(range); }
              } catch {}
              closeSelCtxMenu();
            });
            menu.appendChild(selAll);
          }
          (doc.documentElement || doc.body).appendChild(menu);
          const curVw = Number(hostWin.innerWidth) || 1280;
          const curVh = Number(hostWin.innerHeight) || 800;
          const mr = menu.getBoundingClientRect();
          const mx = Math.max(8, Math.min(curVw - (mr.width || 160) - 8, ev.clientX));
          const my = Math.max(8, Math.min(curVh - (mr.height || 72) - 8, ev.clientY));
          menu.style.left = `${Math.round(mx)}px`;
          menu.style.top = `${Math.round(my)}px`;
        });

        // Capture-phase Ctrl+C / Cmd+C so Zotero's window-level Quick Copy shortcut never hijacks AI text selection!
        doc.addEventListener("keydown", (ev) => {
          if (!state.visible) return;
          const isCopyKey = (ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === "c" || ev.key === "C");
          if (!isCopyKey) return;
          const ae = doc.activeElement;
          const aeTag = ae && ae.tagName ? String(ae.tagName).toUpperCase() : "";
          if (aeTag === "TEXTAREA" || aeTag === "INPUT" || (ae && ae.isContentEditable)) return;
          const selTxt = getStudioSelectionText();
          if (!selTxt) return;
          ev.preventDefault();
          ev.stopImmediatePropagation();
          this._copyTextToClipboard(selTxt, hostWin);
        }, true);

        hostWin.addEventListener("resize", () => {
          closeSelCtxMenu();
          if (state.visible) {
            applyFloatRect();
          }
        });
        doc.addEventListener("keydown", (ev) => {
          if (ev.key === "Escape") closeSelCtxMenu();
          if (ev.key === "Escape" && state.visible && root.classList.contains("is-open")) {
            if (state.openMenu) {
              state.openMenu = "";
              if (typeof state.render === "function") state.render();
            } else if (state.historyOpen) {
              state.historyOpen = false;
              if (typeof state.render === "function") state.render();
            } else if (state.studioDrawer) {
              state.studioDrawer = "";
              state.drawerPromptEdit = null;
              state.drawerTemplateEdit = null;
              if (typeof state.render === "function") state.render();
            } else if (state.pickerOpen) {
              state.pickerOpen = false;
              if (typeof state.render === "function") state.render();
            } else if (state.viewMode !== "tab" && !state.mountedInSideDock && !state.mountedInSidebar) {
              hideWorkspace();
            }
          }
        });
        const RO = getWinGlobal("ResizeObserver", hostWin);
        if (RO) {
          try {
            const ro = new RO((entries) => {
              if (!state.visible || (!state.mountedInSideDock && !state.mountedInSidebar)) return;
              const entry = entries && entries[0];
              const w = entry && entry.contentRect ? entry.contentRect.width : root.getBoundingClientRect().width;
              if (w > 0) root.classList.toggle("is-narrow", w < 540);
            });
            ro.observe(root);
          } catch {}
        }
      }

      const rebuildPackedContext = () => {
        if (!copilotMod || typeof copilotMod.buildMultiPaperContext !== "function") return;
        state.packed = copilotMod.buildMultiPaperContext(state.papers);
        if (!state.title && state.packed && state.packed.title) {
          state.title = state.packed.title;
        }
      };

      const syncMultiPapersFromItems = async (rawItems = []) => {
        if (state.modeStreaming && state.modeStreaming.multi) return;
        const targets = [];
        const seen = new Set();
        for (const it of (Array.isArray(rawItems) ? rawItems : [])) {
          if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
          const t = this._resolveCanonicalTarget(it);
          if (!t || !t.canonicalItem || seen.has(t.canonicalKey)) continue;
          if (typeof t.canonicalItem.isNote === "function" && t.canonicalItem.isNote()) continue;
          if (typeof t.canonicalItem.isRegularItem === "function" && !t.canonicalItem.isRegularItem() && t.canonicalItem.attachmentContentType !== "application/pdf") continue;
          seen.add(t.canonicalKey);
          targets.push(t);
          if (targets.length >= maxItems) break;
        }
        if (!targets.length) return;

        const nextKeys = targets.map((t) => t.canonicalKey);
        const curKeys = (state.papers || []).map((p) => p.canonicalKey);
        if (nextKeys.length === curKeys.length && nextKeys.every((k, i) => k === curKeys[i])) {
          return;
        }

        const seq = (Number(state.multiLoadSeq) || 0) + 1;
        state.multiLoadSeq = seq;
        state.loadingTargetCount = targets.length;
        state.loadingContext = true;
        if (state.contextMode === "multi") render();

        const cacheByKey = new Map();
        for (const p of (state.papers || [])) {
          if (p && p.canonicalKey) cacheByKey.set(p.canonicalKey, p);
        }

        const nextPapers = [];
        for (const t of targets) {
          if (state.multiLoadSeq !== seq) return;
          if (cacheByKey.has(t.canonicalKey)) {
            nextPapers.push(cacheByKey.get(t.canonicalKey));
          } else {
            const entry = await this._resolveMultiPaperEntry(t.canonicalItem);
            if (state.multiLoadSeq !== seq) return;
            if (entry) nextPapers.push(entry);
          }
        }
        if (state.multiLoadSeq !== seq) return;
        state.papers = nextPapers;
        state.lastMultiSelSig = nextPapers.map((p) => p.canonicalKey).join("|");
        rebuildPackedContext();
        state.loadingContext = false;
        state.loadingTargetCount = 0;
        if (state.contextMode === "multi") render();
      };
      state.syncMultiPapersFromItems = syncMultiPapersFromItems;

      const loadSinglePaper = async (itemObj) => {
        const target = this._resolveCanonicalTarget(itemObj);
        if (!target) return;
        const reqKey = target.canonicalKey;
        state.singleCanonicalKey = reqKey;
        state.singleItem = target.canonicalItem;
        const sess = this._getCopilotSession(reqKey);
        state.singleLoading = true;
        if (state.contextMode === "single") render();
        if (!sess.contextInfo) {
          try { sess.contextInfo = await this._resolveCopilotContext(target.canonicalItem); } catch {}
        }
        if (state.singleCanonicalKey === reqKey) {
          state.singleLoading = false;
          if (state.contextMode === "single") render();
        }
      };

      const loadRadarScope = async (scopeName = null) => {
        const reqScope = scopeName || state.radarScope || "collection";
        state.radarLoading = true;
        if (state.contextMode === "radar") render();
        let loaded = await this._loadLibraryCandidatesForPicker({ hostWin, scope: reqScope });
        if (reqScope === "collection" && !loaded.hasCollection) {
          loaded = await this._loadLibraryCandidatesForPicker({ hostWin, scope: "library" });
        }
        state.radarHasCollection = loaded.hasCollection;
        state.radarCollectionName = loaded.collectionName;
        state.radarScope = loaded.hasCollection && reqScope === "collection" ? "collection" : "library";
        state.radarPapers = loaded.items.slice(0, 120);
        if (copilotMod && typeof copilotMod.buildLibraryRadarContext === "function") {
          state.radarPacked = copilotMod.buildLibraryRadarContext(state.radarPapers, {
            collectionName: state.radarScope === "collection" ? (state.radarCollectionName || "当前分类") : "全部文库",
            maxItems: 120,
          });
        }
        state.radarLoading = false;
        if (state.contextMode === "radar") render();
      };

      const getActiveTurns = () => {
        if (state.contextMode === "single") {
          const sess = state.singleCanonicalKey ? this._getCopilotSession(state.singleCanonicalKey) : null;
          return (sess && Array.isArray(sess.turns)) ? sess.turns : [];
        }
        if (state.contextMode === "radar") return state.radarTurns;
        if (state.contextMode === "general") return state.generalTurns;
        return state.turns;
      };

      const isModeStreaming = (modeId) => {
        if (modeId === "single") {
          if (state.singleCanonicalKey) {
            const sess = this._copilotSessions.get(state.singleCanonicalKey);
            if (sess && sess.streaming) return true;
          }
          return false;
        }
        return Boolean(state.modeStreaming && state.modeStreaming[modeId]);
      };

      const isCurrentlyStreaming = () => isModeStreaming(state.contextMode || "multi");

      const getModeError = (modeId) => {
        if (modeId === "single" && state.singleErrorKey && state.singleCanonicalKey && state.singleErrorKey !== state.singleCanonicalKey) {
          return "";
        }
        return (state.modeErrors && state.modeErrors[modeId]) || "";
      };
      const getModeRetry = (modeId) => {
        const r = state.modeRetries && state.modeRetries[modeId];
        if (!r) return null;
        if (modeId === "single" && r.canonicalKey && state.singleCanonicalKey && r.canonicalKey !== state.singleCanonicalKey) {
          return null;
        }
        return r;
      };
      const setModeError = (modeId, msg, { retry = null, canonicalKey = "" } = {}) => {
        if (!state.modeErrors) state.modeErrors = { single: "", multi: "", radar: "", general: "" };
        if (!state.modeRetries) state.modeRetries = { single: null, multi: null, radar: null, general: null };
        const cleanMsg = String(msg || "");
        state.modeErrors[modeId] = cleanMsg;
        state.modeRetries[modeId] = cleanMsg ? (retry || null) : null;
        if (modeId === "single") {
          state.singleErrorKey = cleanMsg ? (canonicalKey || state.singleCanonicalKey || "") : "";
        }
        if ((state.contextMode || "multi") === modeId) state.errorMessage = cleanMsg;
      };
      const retryModeRequest = (modeId) => {
        const r = getModeRetry(modeId);
        if (!r || isModeStreaming(modeId)) return;
        let arr = null;
        if (modeId === "single") {
          const targetKey = r.canonicalKey || state.singleCanonicalKey;
          const sess = targetKey ? this._getCopilotSession(targetKey) : null;
          arr = sess && Array.isArray(sess.turns) ? sess.turns : null;
        } else if (modeId === "multi") {
          arr = state.turns;
        } else if (modeId === "radar") {
          arr = state.radarTurns;
        } else {
          arr = state.generalTurns;
        }
        if (arr && r.userTurn && arr[arr.length - 1] === r.userTurn) {
          arr.pop();
        }
        setModeError(modeId, "");
        void sendUnifiedQuestion(r.rawPrompt, r.opts);
      };

      let modeTipTimer = null;
      const hideModeTooltip = () => {
        const clearTo = getWinGlobal("clearTimeout", hostWin);
        if (modeTipTimer && clearTo) {
          try { (hostWin ? clearTo.bind(hostWin) : clearTo)(modeTipTimer); } catch {}
        }
        modeTipTimer = null;
        const stale = doc.getElementById("mingseek-mode-tip");
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      };
      const showModeTooltip = (anchorEl, { tipTitle, tipDesc, running = false }) => {
        hideModeTooltip();
        if (!anchorEl || !anchorEl.isConnected || state.openMenu) return;
        const mountTip = () => {
          modeTipTimer = null;
          if (!anchorEl.isConnected || !state.visible || state.openMenu) return;
          const stale = doc.getElementById("mingseek-mode-tip");
          if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
          const tip = createHtmlEl(doc, "div");
          tip.id = "mingseek-mode-tip";
          tip.setAttribute("role", "tooltip");
          tip.appendChild(createHtmlEl(doc, "div", "ms-mt-title", tipTitle));
          tip.appendChild(createHtmlEl(doc, "div", "ms-mt-desc", tipDesc));
          if (running) {
            const runLine = createHtmlEl(doc, "div", "ms-mt-run");
            runLine.appendChild(createHtmlEl(doc, "span", "ms-mp-run-dot"));
            runLine.appendChild(doc.createTextNode("正在后台生成回答，点击随时切回查看"));
            tip.appendChild(runLine);
          }
          (doc.documentElement || doc.body).appendChild(tip);
          const ar = anchorEl.getBoundingClientRect();
          const tr = tip.getBoundingClientRect();
          const curVw = Number(hostWin.innerWidth) || 1280;
          const curVh = Number(hostWin.innerHeight) || 800;
          const left = Math.max(8, Math.min(curVw - (tr.width || 250) - 8, ar.left));
          const top = Math.min(curVh - (tr.height || 70) - 8, ar.bottom + 8);
          tip.style.left = `${Math.round(left)}px`;
          tip.style.top = `${Math.round(Math.max(8, top))}px`;
        };
        const setTo = getWinGlobal("setTimeout", hostWin);
        if (setTo) {
          modeTipTimer = (hostWin ? setTo.bind(hostWin) : setTo)(mountTip, 150);
        } else {
          mountTip();
        }
      };

      const syncModeRunningDots = () => {
        if (!root || !root.isConnected || !state.visible) return;
        for (const modeId of ["single", "multi", "radar", "general"]) {
          const btn = root.querySelector(`button.ms-mp-mode-btn[data-ms-mode="${modeId}"]`);
          if (!btn) continue;
          const running = isModeStreaming(modeId);
          const existingDot = btn.querySelector(".ms-mp-run-dot");
          if (running && !existingDot) {
            btn.appendChild(createHtmlEl(doc, "span", "ms-mp-run-dot"));
          } else if (!running && existingDot) {
            existingDot.remove();
          }
        }
      };

      const getCurrentSelectedRegularTargets = () => {
        const zp = (hostWin && hostWin.ZoteroPane) || (Zotero && typeof Zotero.getActiveZoteroPane === "function" ? Zotero.getActiveZoteroPane() : null);
        const sel = zp && typeof zp.getSelectedItems === "function" ? (zp.getSelectedItems() || []) : [];
        const out = [];
        const seenKeys = new Set();
        for (const it of sel) {
          if (!it || (typeof it.isNote === "function" && it.isNote())) continue;
          const t = this._resolveCanonicalTarget(it);
          if (!t || !t.canonicalItem) continue;
          if (typeof t.canonicalItem.isNote === "function" && t.canonicalItem.isNote()) continue;
          if (typeof t.canonicalItem.isRegularItem === "function" && !t.canonicalItem.isRegularItem() && t.canonicalItem.attachmentContentType !== "application/pdf") continue;
          if (!seenKeys.has(t.canonicalKey)) {
            seenKeys.add(t.canonicalKey);
            out.push(t);
          }
        }
        return out;
      };

      const buildActiveExtras = () => {
        const mode = state.contextMode;
        const srcItems = mode === "single"
          ? (state.singleItem ? [{ canonicalItem: state.singleItem, shortLabel: "" }] : [])
          : (mode === "multi" ? state.papers : []);
        const annotations = (mode === "single" || mode === "multi") && state.includeAnnotations
          ? this._collectAnnotationsForItems(srcItems)
          : [];
        const notes = (mode === "single" || mode === "multi") && state.includeNotes
          ? this._collectChildNotesForItems(srcItems)
          : [];
        const clipboardText = String(state.clipboardText || "").trim();
        const extrasText = copilotMod && typeof copilotMod.formatAnnotationsAndNotesExtras === "function"
          ? copilotMod.formatAnnotationsAndNotesExtras({ annotations, notes, clipboardText, maxChars: 3900 })
          : clipboardText.slice(0, 3900);
        const badges = [];
        if (annotations.length) badges.push(`高亮批注 (${annotations.length})`);
        if (notes.length) badges.push(`子笔记 (${notes.length})`);
        if (clipboardText) badges.push(`剪贴板 (${clipboardText.length}字)`);
        return { extrasText, badges };
      };

      const sendUnifiedQuestion = async (
        rawPrompt,
        {
          displayQuestion = "",
          skillLabel = "",
          overrideSnippets = null,
          keepSessionSnippets = false,
          overrideScopeMode = null,
          overrideRange = null,
          overrideImage = null,
          templateMeta = null,
          forceMode = "",
        } = {}
      ) => {
        const question = String(rawPrompt || "").trim();
        const mode = forceMode || state.contextMode || "multi";
        if (!question || isModeStreaming(mode)) return;
        const cfg = this.getConfig();
        if (!cfg.apiToken) {
          this.openPreferences(hostWin);
          return;
        }
        if (mode === "single" && !state.singleItem) {
          setModeError("single", "当前未绑定论文，请先在文献列表点击一篇论文后点「切到选中」，或切换到「通用」模式直接对话。");
          render();
          return;
        }
        if (mode === "multi" && !state.papers.length) {
          setModeError("multi", "请先点「+ 添加」选择至少 1 篇文献，或切换到「单篇 / 分类快筛 / 通用」模式。");
          render();
          return;
        }
        const imgAtt = overrideImage || state.attachedImage;
        const baseRetryOpts = {
          displayQuestion,
          skillLabel,
          overrideSnippets,
          keepSessionSnippets,
          overrideScopeMode,
          overrideRange,
          overrideImage: imgAtt || null,
          templateMeta,
          forceMode: mode,
        };

        let extrasText = "";
        let badges = [];
        try {
          if (mode === "radar" && (!state.radarPacked || !state.radarPapers.length)) {
            await loadRadarScope();
            if (!state.radarPapers.length) {
              setModeError("radar", "当前范围内没有可筛查的常规文献条目。");
              render();
              return;
            }
          }
          const builtExtras = buildActiveExtras();
          extrasText = builtExtras.extrasText;
          badges = builtExtras.badges;
        } catch (prepErr) {
          setModeError(mode, (prepErr && prepErr.message) || String(prepErr), {
            retry: { rawPrompt, opts: baseRetryOpts, canonicalKey: mode === "single" ? state.singleCanonicalKey : "", userTurn: null },
            canonicalKey: mode === "single" ? state.singleCanonicalKey : "",
          });
          try { render(); } catch {}
          return;
        }

        const imageDataUrl = imgAtt && imgAtt.dataUrl ? imgAtt.dataUrl : "";
        const imagePage = imgAtt && imgAtt.pageNumber ? imgAtt.pageNumber : 0;
        const imageLabel = imgAtt ? (imgAtt.label || (imagePage > 0 ? `第 ${imagePage} 页截图` : "粘贴截图")) : "";
        const imageSizeKb = imgAtt ? (imgAtt.sizeKb || 0) : 0;

        setModeError(mode, "");
        if (state.modeDrafts) state.modeDrafts[mode] = "";
        state.openMenu = "";
        const ACCtor = getWinGlobal("AbortController", hostWin);
        const abortController = ACCtor ? new ACCtor() : null;

        const userTurn = {
          role: "user",
          content: displayQuestion || skillLabel || question,
          skillLabel: String(skillLabel || ""),
          extraBadges: badges,
          imagePage,
          imageDataUrl,
          imageLabel,
          imageSizeKb,
        };
        const assistantTurn = {
          role: "assistant",
          content: "",
          reasoning: "",
          reasoningStartedAt: 0,
          reasoningDurationMs: 0,
          reasoningOpen: true,
          reasoningUserToggled: false,
          pending: true,
          model: "",
          visionUsed: false,
          templateName: templateMeta && templateMeta.name ? templateMeta.name : "",
          savedTemplateNote: false,
        };

        // Consume one-shot image attachment cleanly (keep clipboard/annotations toggles controllable)
        if (!overrideImage && state.attachedImage) {
          state.attachedImage = null;
          const ov = ensureImageOverlayWidgets(doc, hostWin);
          if (ov) ov.hideHover();
        }

        if (mode === "single") {
          const cKey = state.singleCanonicalKey;
          const itemSnapshot = state.singleItem;
          const sess = this._getCopilotSession(cKey);
          let turnsPushed = false;
          sess.streaming = true;
          sess.abortController = abortController;

          try {
            if (!sess.contextInfo) {
              sess.contextInfo = await this._resolveCopilotContext(itemSnapshot);
            }
            const ctxInfo = sess.contextInfo;

            const scopeMode = overrideScopeMode || state.singleScopeMode || "full";
            let effectiveJobId = ctxInfo ? ctxInfo.jobId : "";
            let effectiveContextText = ctxInfo ? ctxInfo.contextText : "";
            let effectiveMetadata = ctxInfo ? ctxInfo.metadata : "";
            let apiQuestion = question;
            let scopeLabel = "";

            const pageInfo = this._getReaderPageInfo(itemSnapshot, hostWin);
            const activePageNum = pageInfo && pageInfo.pageNumber > 0 ? pageInfo.pageNumber : 0;
            const activePagesCount = (pageInfo && pageInfo.pagesCount) || (ctxInfo && ctxInfo.totalPages) || 0;

            if (scopeMode === "first_two_pages") {
              effectiveJobId = "";
              let firstTwo = "";
              if (pageInfo && pageInfo.reader) {
                const raw = await this._extractPagesFromReader(pageInfo.reader, [1, 2]);
                if (raw && copilotMod) firstTwo = copilotMod.trimContextText(raw, copilotMod.DEFAULT_CONTEXT_MAX_CHARS);
              }
              if (!firstTwo && ctxInfo && Array.isArray(ctxInfo.pages) && ctxInfo.pages.length && copilotMod && typeof copilotMod.slicePagesText === "function") {
                firstTwo = copilotMod.slicePagesText(ctxInfo.pages, { scopeMode: "range", rangeStart: 1, rangeEnd: 2 }).text;
              }
              if (!firstTwo && ctxInfo && ctxInfo.contextText) firstTwo = ctxInfo.contextText.slice(0, 14000);
              effectiveContextText = firstTwo;
              scopeLabel = "前两页";
            } else if (scopeMode === "page") {
              effectiveJobId = "";
              const targetPage = imagePage || activePageNum || 1;
              let pageText = "";
              if (pageInfo && pageInfo.reader) {
                const singleP = await this._extractSinglePageTextFromReader(pageInfo.reader, targetPage);
                if (singleP) pageText = `--- [第 ${targetPage} 页] ---\n${singleP}`;
              }
              if (!pageText && ctxInfo && Array.isArray(ctxInfo.pages) && ctxInfo.pages.length && copilotMod && typeof copilotMod.slicePagesText === "function") {
                pageText = copilotMod.slicePagesText(ctxInfo.pages, { scopeMode: "page", currentPage: targetPage }).text;
              }
              if (!pageText && !imageDataUrl) {
                setModeError("single", pageInfo ? `第 ${targetPage} 页未提取到可选文字（纯扫描页可在「+」点「拉框截图问图表 / 公式」直接识图）。` : "请先打开该论文的 PDF 阅读器，再使用「仅当前页」模式。", { canonicalKey: cKey });
                return;
              }
              effectiveContextText = pageText;
              scopeLabel = `第 ${targetPage} 页`;
            } else if (scopeMode === "range") {
              effectiveJobId = "";
              let sPage = Math.max(1, Number((overrideRange && overrideRange.start) || state.singleRangeStart) || 1);
              let ePage = Math.max(1, Number((overrideRange && overrideRange.end) || state.singleRangeEnd) || sPage);
              if (activePagesCount > 0) {
                sPage = Math.min(activePagesCount, sPage);
                ePage = Math.min(activePagesCount, ePage);
              }
              if (sPage > ePage) { const tmp = sPage; sPage = ePage; ePage = tmp; }
              if (ePage - sPage + 1 > 25) ePage = sPage + 24;
              state.singleRangeStart = sPage;
              state.singleRangeEnd = ePage;
              let rangeText = "";
              if (pageInfo && pageInfo.reader) {
                const pNums = [];
                for (let p = sPage; p <= ePage; p += 1) pNums.push(p);
                const raw = await this._extractPagesFromReader(pageInfo.reader, pNums);
                if (raw && copilotMod) rangeText = copilotMod.trimContextText(raw, copilotMod.DEFAULT_CONTEXT_MAX_CHARS);
              }
              if (!rangeText && ctxInfo && Array.isArray(ctxInfo.pages) && ctxInfo.pages.length && copilotMod && typeof copilotMod.slicePagesText === "function") {
                rangeText = copilotMod.slicePagesText(ctxInfo.pages, { scopeMode: "range", rangeStart: sPage, rangeEnd: ePage }).text;
              }
              if (!rangeText && !imageDataUrl) {
                setModeError("single", "未能提取指定页段文本，请先打开 PDF 阅读器，或切回「全文」模式。", { canonicalKey: cKey });
                return;
              }
              effectiveContextText = rangeText;
              scopeLabel = sPage === ePage ? `第 ${sPage} 页` : `第 ${sPage}-${ePage} 页`;
            } else {
              scopeLabel = effectiveJobId ? "双语精读" : "";
              if (activePageNum > 0) {
                if (effectiveJobId) {
                  if (copilotMod && typeof copilotMod.appendActivePageHintToQuestion === "function") {
                    apiQuestion = copilotMod.appendActivePageHintToQuestion(question, { pageNumber: activePageNum, pagesCount: activePagesCount });
                  }
                } else {
                  if (copilotMod && typeof copilotMod.buildActivePageHint === "function") {
                    const activeHint = copilotMod.buildActivePageHint({ pageNumber: activePageNum, pagesCount: activePagesCount });
                    if (activeHint) effectiveMetadata = `${effectiveMetadata ? `${effectiveMetadata}\n` : ""}${activeHint}`;
                  }
                  const marker = `--- [第 ${activePageNum} 页] ---`;
                  if (effectiveContextText && !effectiveContextText.includes(marker)) {
                    let curPageText = "";
                    if (pageInfo && pageInfo.reader) curPageText = await this._extractSinglePageTextFromReader(pageInfo.reader, activePageNum);
                    if (!curPageText && ctxInfo && Array.isArray(ctxInfo.pages) && ctxInfo.pages[activePageNum - 1]) {
                      curPageText = String(ctxInfo.pages[activePageNum - 1] || "").trim();
                    }
                    if (curPageText) {
                      effectiveContextText = `--- [当前停留页 · 第 ${activePageNum} 页] ---\n${curPageText.slice(0, 3500)}\n\n${effectiveContextText}`;
                      if (copilotMod && typeof copilotMod.trimContextText === "function") {
                        effectiveContextText = copilotMod.trimContextText(effectiveContextText, copilotMod.DEFAULT_CONTEXT_MAX_CHARS);
                      }
                    }
                  }
                }
              }
            }

            if (!effectiveJobId && effectiveContextText && effectiveContextText.includes("--- [第 ")) {
              effectiveMetadata = `${effectiveMetadata ? `${effectiveMetadata}\n` : ""}分页提示：下文已标有 [第N页] 页码标记，引用具体位置时请在句末用 [第N页] 格式注明页码。`;
            }
            if (imageDataUrl) {
              const imgHint = imagePage > 0
                ? `附图说明：用户附上了论文第 ${imagePage} 页的页面截图，请优先结合图片中的图表、数值、图例与公式作答。`
                : "附图说明：用户上传/粘贴了一张论文相关截图或图片，请重点结合图片中的图表、数值、图例、公式与论文上下文准确作答。";
              effectiveMetadata = `${effectiveMetadata ? `${effectiveMetadata}\n` : ""}${imgHint}`;
            }

            const activeSnippets = Array.isArray(overrideSnippets) && overrideSnippets.length
              ? overrideSnippets
              : (Array.isArray(sess.selectedSnippets) ? sess.selectedSnippets : []);
            const snippetText = activeSnippets.length && copilotMod && typeof copilotMod.formatSelectedSnippetsForPrompt === "function"
              ? copilotMod.formatSelectedSnippetsForPrompt(activeSnippets)
              : (sess.selectedText || "");
            const combinedSelected = [snippetText, extrasText].filter(Boolean).join("\n\n").slice(0, 3950);
            const anchorSnippet = activeSnippets.find(
              (s) => s && s.annotation && s.annotation.position && Array.isArray(s.annotation.position.rects) && s.annotation.position.rects.length
            ) || null;

            assistantTurn.selectedText = combinedSelected;
            assistantTurn.anchorSnippet = anchorSnippet;
            assistantTurn.scopeLabel = scopeLabel;
            assistantTurn.channel = effectiveJobId ? "job" : "text";

            const historyPayload = (sess.turns || [])
              .filter((t) => !t.pending && String(t.content || "").trim())
              .slice(-12)
              .map((t) => ({ role: t.role, content: String(t.content).slice(0, 4000) }));

            sess.turns.push(userTurn, assistantTurn);
            turnsPushed = true;
            try {
              this._notifyPanesForCanonicalKey(cKey);
              if (state.contextMode === "single" && state.singleCanonicalKey === cKey) render();
              else syncModeRunningDots();
            } catch (uiErr) {
              log(`Pre-stream single render warning: ${uiErr}`);
            }

            let lastRenderAt = 0;
            const client = this.createClient(cfg, hostWin);
            const result = await client.streamDualChannelCopilotChat({
              jobId: effectiveJobId,
              question: apiQuestion,
              title: ctxInfo ? ctxInfo.title : "",
              metadata: effectiveMetadata,
              contextText: effectiveContextText,
              selectedText: combinedSelected,
              imageDataUrl,
              history: historyPayload,
              signal: abortController ? abortController.signal : undefined,
              onFallbackToText: () => {
                if (ctxInfo && ctxInfo.jobId) {
                  this.removeCompletedJobMapping(ctxInfo.jobId);
                  ctxInfo.jobId = "";
                  ctxInfo.mode = ctxInfo.hasFulltext ? "text" : "meta";
                  ctxInfo.modeLabel = ctxInfo.hasFulltext ? "本地全文" : "题录摘要";
                  assistantTurn.channel = "text";
                  try { this._notifyPanesForCanonicalKey(cKey); } catch {}
                }
              },
              onReasoning: (_piece, fullReasoning) => {
                const now = Date.now();
                if (!assistantTurn.reasoningStartedAt) assistantTurn.reasoningStartedAt = now;
                assistantTurn.reasoning = fullReasoning;
                assistantTurn.reasoningDurationMs = Math.max(100, now - assistantTurn.reasoningStartedAt);
                if (now - lastRenderAt >= 85) {
                  lastRenderAt = now;
                  try { this._notifyPanesForCanonicalKey(cKey, { reasoningOnly: true }); } catch {}
                }
              },
              onDelta: (_piece, fullText) => {
                const now = Date.now();
                const firstChunk = !assistantTurn.content;
                assistantTurn.content = fullText;
                if (assistantTurn.reasoningStartedAt) {
                  assistantTurn.reasoningDurationMs = Math.max(100, now - assistantTurn.reasoningStartedAt);
                  if (!assistantTurn.reasoningUserToggled) assistantTurn.reasoningOpen = false;
                }
                if (firstChunk) {
                  lastRenderAt = now;
                  try { this._notifyPanesForCanonicalKey(cKey, { messagesOnly: true }); } catch {}
                } else if (now - lastRenderAt >= 70) {
                  lastRenderAt = now;
                  try { this._notifyPanesForCanonicalKey(cKey, { bodyOnly: true }); } catch {}
                }
              },
            });
            assistantTurn.content = result.text || assistantTurn.content || "（模型未返回内容）";
            if (result.reasoning && !assistantTurn.reasoning) assistantTurn.reasoning = result.reasoning;
            if (assistantTurn.reasoning && !assistantTurn.reasoningUserToggled) assistantTurn.reasoningOpen = false;
            assistantTurn.pending = false;
            assistantTurn.channel = result.channel || assistantTurn.channel;
            if (result.doneEvent) {
              assistantTurn.model = result.doneEvent.model || "deepseek-flash";
              assistantTurn.visionUsed = Boolean(result.doneEvent.vision_used);
              if (typeof result.doneEvent.daily_free_chats_remaining === "number") {
                const prevAvail = this._quotaCache.data ? this._quotaCache.data.available_credits : null;
                const nextAvail = typeof prevAvail === "number" && typeof result.doneEvent.credit_cost === "number"
                  ? Math.max(0, prevAvail - result.doneEvent.credit_cost) : prevAvail;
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
            } else {
              assistantTurn.model = "deepseek-flash";
            }

            if (templateMeta && templateMeta.autoSave && assistantTurn.content) {
              try {
                await this.saveTemplateMarkdownAsNote(itemSnapshot, {
                  title: (ctxInfo && ctxInfo.title) || "",
                  templateName: templateMeta.name,
                  modeLabel: (ctxInfo && ctxInfo.modeLabel) || "本地全文",
                  markdown: assistantTurn.content,
                });
                assistantTurn.savedTemplateNote = true;
              } catch (tplErr) {
                setModeError("single", (tplErr && tplErr.message) || "自动写入精读子笔记失败，可点击下方「存为精读笔记」重试。", { canonicalKey: cKey });
              }
            }

            if (this._getAutoAnnotatePref() && assistantTurn.anchorSnippet && assistantTurn.content) {
              try {
                const saved = await this.saveReplyAsPdfAnnotation({
                  snippet: assistantTurn.anchorSnippet,
                  question: userTurn.content,
                  answerMarkdown: assistantTurn.content,
                  canonicalItem: itemSnapshot,
                });
                assistantTurn.savedAnnotationKey = saved.key;
                assistantTurn.savedAnnotationItemID = saved.itemID;
                assistantTurn.savedAnnotationLibraryID = saved.libraryID;
                assistantTurn.savedAnnotationPage = saved.pageNumber;
                assistantTurn.savedAnnotationAttachmentID = saved.attachmentID;
              } catch (annErr) {
                log(`Auto-annotate skipped: ${annErr}`);
              }
            }

            if (!keepSessionSnippets && snippetText) {
              sess.selectedSnippets = [];
              sess.selectedText = "";
              this._syncQuoteHighlightsForSession(itemSnapshot, sess);
            }
            try { this._persistPaperHistory(cKey, sess); } catch (pErr) { log(`Persist single history failed: ${pErr}`); }
          } catch (err) {
            const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (abortController && abortController.signal.aborted)));
            assistantTurn.pending = false;
            if (turnsPushed && !assistantTurn.content && sess.turns[sess.turns.length - 1] === assistantTurn) {
              sess.turns.pop();
            }
            if (!aborted) {
              setModeError("single", (err && err.message) || String(err), {
                retry: { rawPrompt, opts: baseRetryOpts, canonicalKey: cKey, userTurn: turnsPushed ? userTurn : null },
                canonicalKey: cKey,
              });
            }
          } finally {
            assistantTurn.pending = false;
            sess.streaming = false;
            if (sess.abortController === abortController) sess.abortController = null;
            try { this._notifyPanesForCanonicalKey(cKey); } catch (nErr) { log(`Single finally notify failed: ${nErr}`); }
            try {
              if (state.contextMode === "single" && state.singleCanonicalKey === cKey) render();
              else syncModeRunningDots();
            } catch (rErr) {
              log(`Single finally render failed: ${rErr}`);
            }
          }
          return;
        }

        // Multi / Radar / General modes (fully independent concurrent streams!)
        let targetTurns = mode === "multi" ? state.turns : (mode === "radar" ? state.radarTurns : state.generalTurns);
        const runMultiSessionId = mode === "multi" ? state.sessionId : "";
        let turnsPushed = false;

        state.modeStreaming[mode] = true;
        state.modeAborts[mode] = abortController;
        state.streaming = Boolean(state.modeStreaming.multi || state.modeStreaming.radar || state.modeStreaming.general);

        try {
          let reqTitle = "明识 AI 通用学术助手";
          let reqMeta = "通用学术科研问答模式：请以清晰、严谨、直接的中文（或用户指定语言）作答，公式使用标准 LaTeX ($...$ / $$...$$)。";
          let reqContext = "";

          if (mode === "multi") {
            if (!state.packed) rebuildPackedContext();
            const packed = state.packed || { title: "多文献综述", metadata: "", contextText: "" };
            reqTitle = packed.title;
            reqMeta = packed.metadata;
            reqContext = packed.contextText;
            targetTurns = state.turns;
          } else if (mode === "radar") {
            const packed = state.radarPacked || { title: "文库快筛", metadata: "", contextText: "" };
            reqTitle = packed.title;
            reqMeta = packed.metadata;
            reqContext = packed.contextText;
            targetTurns = state.radarTurns;
          } else if (extrasText) {
            reqContext = extrasText;
          }

          const historyBefore = targetTurns
            .filter((t) => !t.pending && String(t.content || "").trim())
            .map((t) => ({ role: t.role, content: String(t.content).slice(0, 4000) }))
            .slice(-16);

          targetTurns.push(userTurn, assistantTurn);
          turnsPushed = true;
          try {
            if ((state.contextMode || "multi") === mode) render();
            else syncModeRunningDots();
          } catch (uiErr) {
            log(`Pre-stream ${mode} render warning: ${uiErr}`);
          }

          let lastRenderAt = 0;
          const client = this.createClient(cfg, hostWin);
          const result = await client.streamTextCopilotChat({
            question,
            title: reqTitle,
            metadata: reqMeta,
            contextText: reqContext,
            selectedText: extrasText,
            imageDataUrl,
            history: historyBefore,
            signal: abortController ? abortController.signal : undefined,
            onReasoning: (_piece, fullReasoning) => {
              const now = Date.now();
              if (!assistantTurn.reasoningStartedAt) assistantTurn.reasoningStartedAt = now;
              assistantTurn.reasoning = fullReasoning;
              assistantTurn.reasoningDurationMs = Math.max(100, now - assistantTurn.reasoningStartedAt);
              if ((state.contextMode || "multi") === mode && now - lastRenderAt >= 85) {
                lastRenderAt = now;
                try { if (!patchLiveMultiReasoning(assistantTurn)) render(); } catch {}
              }
            },
            onDelta: (_piece, fullText) => {
              const now = Date.now();
              const firstChunk = !assistantTurn.content;
              assistantTurn.content = fullText;
              if (assistantTurn.reasoningStartedAt) {
                assistantTurn.reasoningDurationMs = Math.max(100, now - assistantTurn.reasoningStartedAt);
                if (!assistantTurn.reasoningUserToggled) assistantTurn.reasoningOpen = false;
              }
              if ((state.contextMode || "multi") === mode) {
                if (firstChunk) {
                  lastRenderAt = now;
                  try { render(); } catch {}
                } else if (now - lastRenderAt >= 70) {
                  lastRenderAt = now;
                  try { if (!patchLiveMultiBody(assistantTurn)) render(); } catch {}
                }
              }
            },
          });
          assistantTurn.content = result.text || assistantTurn.content || "（模型未返回内容）";
          if (result.reasoning && !assistantTurn.reasoning) assistantTurn.reasoning = result.reasoning;
          if (assistantTurn.reasoning && !assistantTurn.reasoningUserToggled) assistantTurn.reasoningOpen = false;
          assistantTurn.pending = false;
          assistantTurn.model = (result.doneEvent && result.doneEvent.model) || "deepseek-flash";
          assistantTurn.visionUsed = Boolean(result.doneEvent && result.doneEvent.vision_used);
          try {
            if (mode === "multi" && state.sessionId === runMultiSessionId) this._persistMultiSession(state);
            else if (mode === "general") this._persistGeneralHistory(state.generalTurns);
          } catch (persistErr) {
            log(`Persist workspace history failed: ${persistErr}`);
          }
        } catch (err) {
          const aborted = Boolean(!(err && err.isTimeout) && ((err && err.name === "AbortError") || (abortController && abortController.signal.aborted)));
          assistantTurn.pending = false;
          if (turnsPushed && !assistantTurn.content && targetTurns[targetTurns.length - 1] === assistantTurn) {
            targetTurns.pop();
          }
          if (!aborted) {
            setModeError(mode, (err && err.message) || String(err), {
              retry: { rawPrompt, opts: baseRetryOpts, canonicalKey: "", userTurn: turnsPushed ? userTurn : null },
            });
          }
        } finally {
          assistantTurn.pending = false;
          state.modeStreaming[mode] = false;
          if (state.modeAborts[mode] === abortController) state.modeAborts[mode] = null;
          state.streaming = Boolean(state.modeStreaming.multi || state.modeStreaming.radar || state.modeStreaming.general);
          try {
            if ((state.contextMode || "multi") === mode) {
              render();
            } else {
              syncModeRunningDots();
            }
          } catch (rErr) {
            log(`Post-stream ${mode} render failed: ${rErr}`);
          }
        }
      };

      const patchLiveMultiReasoning = (turn) => {
        if (!turn || !root.isConnected || state.pickerOpen || !state.visible) return false;
        const tBox = root.querySelector('[data-ms-live-mp-think="1"]');
        if (!tBox) return false;
        const lblEl = tBox.querySelector(".ms-mp-think-lbl");
        const bodyEl = tBox.querySelector(".ms-mp-think-body");
        if (!lblEl || !bodyEl) return false;
        const isOpen = Boolean(turn.reasoningOpen);
        const secVal = turn.reasoningDurationMs > 0 ? Math.max(0.1, turn.reasoningDurationMs / 1000).toFixed(1) : "";
        const lbl = secVal ? `深度思考中… ${secVal}s` : "深度思考中…";
        lblEl.textContent = `${lbl} ${isOpen ? "▾" : "▸"}`;
        updateLiveThinkText(bodyEl, turn.reasoning || "");
        syncThinkBodyScroll(bodyEl, isOpen);
        return true;
      };

      const patchLiveMultiBody = (turn) => {
        if (!turn || !root.isConnected || state.pickerOpen || !state.visible) return false;
        const bodyEl = root.querySelector('[data-ms-live-mp-body="1"]');
        if (!bodyEl) return false;
        const msgEl = root.querySelector(".ms-mp-messages");
        const nearBottom = !msgEl || (msgEl.scrollHeight - msgEl.scrollTop - msgEl.clientHeight < 90);
        const rawText = turn.content || "正在思考与生成…";
        const normText = copilotMod && typeof copilotMod.normalizeBareMathInText === "function"
          ? copilotMod.normalizeBareMathInText(rawText)
          : rawText;
        renderMarkdownToElement(doc, bodyEl, normText, copilotMod, {
          onCiteClick: state.contextMode === "single" && state.singleItem
            ? (pNum) => { void this.navigateToPaperPage(state.singleItem, pNum, hostWin); }
            : null,
          onPaperCiteClick: (state.contextMode === "multi" || state.contextMode === "radar")
            ? (pIdx, pPage) => { void this._jumpToMultiPaperCitation(state, pIdx, pPage, hostWin); }
            : null,
        });
        if (msgEl && nearBottom) {
          try { msgEl.scrollTop = msgEl.scrollHeight; } catch {}
        }
        return true;
      };

      const render = () => {
        hideModeTooltip();
        if (!state.visible) {
          root.className = "";
          this._syncToolbarLogoState(hostWin, false);
          return;
        }
        backdrop.className = "";
        const vmCls = state.viewMode === "tab"
          ? "is-open is-tab"
          : (state.viewMode === "dock"
            ? (state.mountedInSideDock ? "is-open is-side-dock" : (state.mountedInSidebar ? "is-open is-sidebar" : "is-open is-docked"))
            : "is-open is-float");
        root.className = vmCls;
        applyFloatRect();
        this._syncToolbarLogoState(hostWin, true);

        const activeMode = state.contextMode || "multi";
        const prevInput = root.querySelector("textarea.ms-mp-textarea");
        const prevInputMode = (prevInput && prevInput.dataset && prevInput.dataset.msDraftMode) || activeMode;
        if (prevInput && state.modeDrafts) {
          state.modeDrafts[prevInputMode] = prevInput.value;
        }
        const draftVal = (state.modeDrafts && state.modeDrafts[activeMode]) || "";
        const prevMsgEl = root.querySelector(".ms-mp-messages");
        const wasNearBottom = !prevMsgEl || (prevMsgEl.scrollHeight - prevMsgEl.scrollTop - prevMsgEl.clientHeight < 90);
        const prevScrollTop = prevMsgEl ? prevMsgEl.scrollTop : 0;

        while (root.firstChild) root.removeChild(root.firstChild);

        const streamingNow = isCurrentlyStreaming();
        const activeTurns = getActiveTurns();
        const activeError = getModeError(activeMode);
        const activeRetry = getModeRetry(activeMode);

        // 1. Unified Minimalist Header Bar (v0.6.5 Plan A: 4 mode tabs + compact icon actions)
        const hdr = createHtmlEl(doc, "div", "ms-mp-header");
        const hdrL = createHtmlEl(doc, "div", "ms-mp-hdr-left");
        const logoEl = createMingSeekLogoSvg(doc, 20);
        hdrL.appendChild(logoEl);
        hdrL.appendChild(createHtmlEl(doc, "span", "ms-mp-title ms-mp-narrow-hide", "明识 AI"));

        // 4-Mode Context Switcher (Plan A: kept directly accessible on 1 line)
        const modeSeg = createHtmlEl(doc, "div", "ms-mp-mode-seg");
        const modeDefs = [
          {
            id: "single",
            label: "单篇",
            tipTitle: "单篇深度研读",
            tipDesc: "精读当前 1 篇论文全文，支持划词解析与标回原文、页码范围切换、截取本页图表和精读模板笔记。",
          },
          {
            id: "multi",
            label: "多文献",
            count: state.papers.length,
            tipTitle: "多文献横向对比与综述",
            tipDesc: "同时读最多 15 篇论文全文，一键生成对比表、撰写 Related Work，点 [文献# P页码] 直跳原文。",
          },
          {
            id: "radar",
            narrowPrefix: "分类",
            label: "快筛",
            tipTitle: "分类 / 文库题录快筛",
            tipDesc: "快速扫描当前分类或全库（最多 120 篇题录与摘要），聚类选题、筛出必读文献并一键拉入多文献深读。",
          },
          {
            id: "general",
            label: "通用",
            tipTitle: "通用学术 AI 助手",
            tipDesc: "不绑定论文，随时润色学术英文、中英专业互译、写审稿回复或拆解公式，支持 Ctrl+V 直接贴图。",
          },
        ];
        for (const md of modeDefs) {
          const isRunningBg = isModeStreaming(md.id);
          const mb = createHtmlEl(doc, "button", activeMode === md.id ? "ms-mp-mode-btn is-active" : "ms-mp-mode-btn");
          mb.type = "button";
          mb.dataset.msMode = md.id;
          mb.setAttribute("aria-label", `${md.tipTitle}：${md.tipDesc}`);
          if (md.narrowPrefix) {
            mb.appendChild(createHtmlEl(doc, "span", "ms-mp-narrow-hide", md.narrowPrefix));
          }
          mb.appendChild(doc.createTextNode(md.label));
          if (md.count) {
            mb.appendChild(createHtmlEl(doc, "span", "ms-mp-mode-cnt", `(${md.count})`));
          }
          if (isRunningBg) {
            mb.appendChild(createHtmlEl(doc, "span", "ms-mp-run-dot"));
          }
          mb.addEventListener("mouseenter", () => {
            showModeTooltip(mb, { tipTitle: md.tipTitle, tipDesc: md.tipDesc, running: isModeStreaming(md.id) });
          });
          mb.addEventListener("mouseleave", hideModeTooltip);
          mb.addEventListener("mousedown", hideModeTooltip);
          mb.addEventListener("click", async () => {
            hideModeTooltip();
            if (state.contextMode === md.id) return;
            const curTa = root.querySelector("textarea.ms-mp-textarea");
            if (curTa && state.modeDrafts) state.modeDrafts[activeMode] = curTa.value;
            state.pickerOpen = false;
            state.historyOpen = false;
            state.openMenu = "";
            state.contextMode = md.id;
            if (md.id === "single" && !state.singleItem) {
              const selT = getCurrentSelectedRegularTargets();
              if (selT.length) {
                await loadSinglePaper(selT[0].canonicalItem);
                return;
              } else if (state.papers.length && state.papers[0].canonicalItem) {
                await loadSinglePaper(state.papers[0].canonicalItem);
                return;
              }
            } else if (md.id === "multi" && !state.papers.length && !(state.modeStreaming && state.modeStreaming.multi)) {
              const selT = getCurrentSelectedRegularTargets();
              if (selT.length) {
                await syncMultiPapersFromItems(selT.map((x) => x.canonicalItem));
                return;
              }
            } else if (md.id === "radar" && !state.radarPapers.length) {
              await loadRadarScope();
              return;
            }
            render();
          });
          modeSeg.appendChild(mb);
        }
        hdrL.appendChild(modeSeg);
        hdr.appendChild(hdrL);

        const hdrR = createHtmlEl(doc, "div", "ms-mp-hdr-acts");
        const savedMap = (this._historyStore && this._historyStore.multiSessions) || {};
        const savedList = Object.values(savedMap).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

        if (activeMode === "multi") {
          const histBtn = createHtmlEl(doc, "button", state.historyOpen ? "ms-mp-icon-btn is-active" : "ms-mp-icon-btn");
          histBtn.type = "button";
          histBtn.dataset.msAct = "history";
          histBtn.title = savedList.length ? `多文献综述历史（${savedList.length} 条）` : "多文献综述历史";
          histBtn.appendChild(createSvgIcon(doc, [
            { tag: "circle", cx: 12, cy: 12, r: 9 },
            { d: "M12 7v5l3 2" },
          ], 15));
          if (savedList.length) {
            histBtn.appendChild(createHtmlEl(doc, "span", "ms-mp-icon-badge", savedList.length > 9 ? "9+" : String(savedList.length)));
          }
          histBtn.addEventListener("click", () => {
            state.openMenu = "";
            state.historyOpen = !state.historyOpen;
            render();
          });
          hdrR.appendChild(histBtn);
        }

        const newBtn = createHtmlEl(doc, "button", "ms-mp-icon-btn");
        newBtn.type = "button";
        newBtn.dataset.msAct = "new-chat";
        newBtn.title = "开始新对话";
        newBtn.disabled = streamingNow || !activeTurns.length;
        newBtn.appendChild(createSvgIcon(doc, [
          { d: "M12 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" },
          { d: "M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" },
        ], 15));
        newBtn.addEventListener("click", () => {
          setModeError(activeMode, "");
          if (state.modeSkills) state.modeSkills[activeMode] = null;
          state.openMenu = "";
          state.papersExpanded = null;
          if (activeMode === "single" && state.singleCanonicalKey) {
            const sess = this._getCopilotSession(state.singleCanonicalKey);
            sess.turns = [];
            this._persistPaperHistory(state.singleCanonicalKey, sess);
            this._notifyPanesForCanonicalKey(state.singleCanonicalKey);
          } else if (activeMode === "radar") {
            state.radarTurns = [];
          } else if (activeMode === "general") {
            state.generalTurns = [];
            this._persistGeneralHistory([]);
          } else {
            state.sessionId = `ms-${Date.now().toString(36)}`;
            state.turns = [];
          }
          render();
        });
        hdrR.appendChild(newBtn);

        // Single Window Shape + Preferences Menu (停靠原生侧边栏 / 浮空 / 页签 / 明识设置)
        const viewShapeDefs = [
          {
            id: "dock",
            label: "右侧停靠",
            desc: "嵌入 Zotero 原生侧边栏，不遮挡 PDF",
            paths: [
              { tag: "rect", x: 3, y: 4, width: 18, height: 16, rx: 2.5 },
              { d: "M14 4v16" },
            ],
          },
          {
            id: "float",
            label: "浮空窗口",
            desc: "可自由拖动与八向缩放",
            paths: [
              { tag: "rect", x: 3, y: 4, width: 18, height: 16, rx: 2.5 },
              { d: "M3 9h18" },
            ],
          },
          {
            id: "tab",
            label: "独立页签",
            desc: "全屏大视野看多文献对比表",
            paths: [
              { tag: "rect", x: 3, y: 5, width: 18, height: 15, rx: 2 },
              { d: "M3 9h18M9 5v4" },
            ],
          },
        ];
        const curShapeDef = viewShapeDefs.find((d) => d.id === state.viewMode) || viewShapeDefs[0];
        const shapeWrap = createHtmlEl(doc, "div", "ms-mp-menu-wrap");
        const shapeBtn = createHtmlEl(
          doc,
          "button",
          state.openMenu === "viewMode" ? "ms-mp-icon-btn ms-mp-menu-trigger is-active" : "ms-mp-icon-btn ms-mp-menu-trigger"
        );
        shapeBtn.type = "button";
        shapeBtn.dataset.msAct = "view-mode";
        shapeBtn.title = `窗口形态与设置（当前：${curShapeDef.label}）`;
        shapeBtn.appendChild(createSvgIcon(doc, curShapeDef.paths, 15));
        shapeBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          state.historyOpen = false;
          state.openMenu = state.openMenu === "viewMode" ? "" : "viewMode";
          render();
        });
        shapeWrap.appendChild(shapeBtn);

        if (state.openMenu === "viewMode") {
          const pop = createHtmlEl(doc, "div", "ms-mp-popover is-down");
          pop.dataset.msMenu = "viewMode";
          pop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-hdr", "窗口形态"));
          for (const wd of viewShapeDefs) {
            const isCur = state.viewMode === wd.id;
            const itemBtn = createHtmlEl(doc, "button", isCur ? "ms-mp-menu-item is-selected" : "ms-mp-menu-item");
            itemBtn.type = "button";
            itemBtn.dataset.msViewOption = wd.id;
            const ico = createHtmlEl(doc, "span", "ms-mp-menu-ico");
            ico.appendChild(createSvgIcon(doc, wd.paths, 15));
            const cp = createHtmlEl(doc, "div", "ms-mp-menu-copy");
            cp.appendChild(createHtmlEl(doc, "strong", "", wd.label));
            cp.appendChild(createHtmlEl(doc, "span", "", wd.desc));
            itemBtn.appendChild(ico);
            itemBtn.appendChild(cp);
            if (isCur) itemBtn.appendChild(createHtmlEl(doc, "span", "ms-mp-menu-tail", "✓"));
            itemBtn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              state.openMenu = "";
              void setViewMode(wd.id);
            });
            pop.appendChild(itemBtn);
          }
          pop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-sep"));
          const beRecsCnt = this._listAllBirdseyeRecords().length;
          const beHistItem = createHtmlEl(doc, "button", "ms-mp-menu-item");
          beHistItem.type = "button";
          beHistItem.dataset.msAct = "open-birdseye-history";
          const bhiIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
          bhiIco.appendChild(createSvgIcon(doc, [
            { tag: "rect", x: 3, y: 3, width: 7, height: 7, rx: 1.5 },
            { tag: "rect", x: 14, y: 3, width: 7, height: 7, rx: 1.5 },
            { tag: "rect", x: 8.5, y: 14, width: 7, height: 7, rx: 1.5 },
            { d: "M10 6.5h4M12 10v4" },
          ], 15));
          const bhiCopy = createHtmlEl(doc, "div", "ms-mp-menu-copy");
          bhiCopy.appendChild(createHtmlEl(doc, "strong", "", `文献鸟瞰记录 (${beRecsCnt})`));
          bhiCopy.appendChild(createHtmlEl(doc, "span", "", "集中查看、搜索并一键打开全部已生成的画布"));
          beHistItem.appendChild(bhiIco);
          beHistItem.appendChild(bhiCopy);
          beHistItem.addEventListener("click", (ev) => {
            ev.stopPropagation();
            state.openMenu = "";
            state.pickerOpen = false;
            state.studioDrawer = "birdseyeHistory";
            render();
          });
          pop.appendChild(beHistItem);

          const prefItem = createHtmlEl(doc, "button", "ms-mp-menu-item");
          prefItem.type = "button";
          prefItem.dataset.msAct = "open-prefs";
          const pIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
          pIco.appendChild(createSvgIcon(doc, [
            { d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" },
          ], 14));
          const pCp = createHtmlEl(doc, "div", "ms-mp-menu-copy");
          pCp.appendChild(createHtmlEl(doc, "strong", "", "明识设置"));
          pCp.appendChild(createHtmlEl(doc, "span", "", "查看积分余额、免费额度与模型"));
          prefItem.appendChild(pIco);
          prefItem.appendChild(pCp);
          prefItem.addEventListener("click", (ev) => {
            ev.stopPropagation();
            state.openMenu = "";
            render();
            this.openPreferences(hostWin);
          });
          pop.appendChild(prefItem);
          shapeWrap.appendChild(pop);
        }
        hdrR.appendChild(shapeWrap);

        if (state.viewMode !== "tab") {
          const closeBtn = createHtmlEl(doc, "button", "ms-mp-icon-btn is-close");
          closeBtn.type = "button";
          closeBtn.dataset.msAct = "close";
          closeBtn.title = "隐藏工作台（Esc 或再点顶部明识 Logo 即可恢复）";
          closeBtn.appendChild(createSvgIcon(doc, [{ d: "M18 6L6 18M6 6l12 12" }], 15));
          closeBtn.addEventListener("click", hideWorkspace);
          hdrR.appendChild(closeBtn);
        }
        hdr.appendChild(hdrR);

        // Shield double-click on floating header so it never triggers Zotero window unmaximize
        hdr.addEventListener("dblclick", (ev) => {
          if (state.viewMode === "float") {
            ev.preventDefault();
            ev.stopPropagation();
          }
        });
        // Bind drag-to-move on header in float mode (strictly clamped below Zotero OS titlebar!)
        hdr.addEventListener("mousedown", (ev) => {
          if (state.viewMode !== "float" || ev.button !== 0) return;
          if (ev.target && ev.target.closest && ev.target.closest("button, input, textarea, select, [role='button']")) return;
          ev.preventDefault();
          ev.stopPropagation();
          const startX = ev.clientX;
          const startY = ev.clientY;
          const origL = state.floatRect.left;
          const origT = state.floatRect.top;
          root.classList.add("is-dragging");
          const onMove = (mv) => {
            const curVw = Number(hostWin.innerWidth) || 1280;
            const curVh = Number(hostWin.innerHeight) || 800;
            const nl = Math.max(12, Math.min(Math.max(12, curVw - state.floatRect.width - 12), origL + (mv.clientX - startX)));
            const nt = Math.max(74, Math.min(Math.max(74, curVh - 80), origT + (mv.clientY - startY)));
            state.floatRect = { ...state.floatRect, left: Math.round(nl), top: Math.round(nt) };
            root.style.left = `${state.floatRect.left}px`;
            root.style.top = `${state.floatRect.top}px`;
          };
          const onUp = () => {
            root.classList.remove("is-dragging");
            doc.removeEventListener("mousemove", onMove, true);
            doc.removeEventListener("mouseup", onUp, true);
            try { setPref("studioRectV2Json", JSON.stringify(state.floatRect)); } catch {}
          };
          doc.addEventListener("mousemove", onMove, true);
          doc.addEventListener("mouseup", onUp, true);
        });
        root.appendChild(hdr);

        // 1b. Multi-paper History Dropdown
        if (activeMode === "multi" && state.historyOpen) {
          const hp = createHtmlEl(doc, "div", "ms-mp-hist-panel");
          if (!savedList.length) {
            hp.appendChild(createHtmlEl(doc, "div", "ms-mp-ctx-meta", "暂无已保存的多文献综述历史。"));
          } else {
            for (const rec of savedList) {
              const row = createHtmlEl(doc, "div", "ms-mp-hist-row");
              const loadBtn = createHtmlEl(doc, "button", "ms-mp-hist-load");
              loadBtn.type = "button";
              loadBtn.disabled = streamingNow;
              loadBtn.appendChild(createHtmlEl(doc, "span", "", `${rec.title}（${rec.papers.length} 篇 · ${Math.max(1, Math.floor(rec.turns.length / 2))} 轮）`));
              loadBtn.addEventListener("click", async () => {
                if (isModeStreaming("multi")) return;
                state.sessionId = rec.id;
                state.title = rec.title;
                state.turns = rec.turns.map((t) => ({ ...t, pending: false, reasoningOpen: false }));
                state.papers = rec.papers.map((p) => ({ ...p }));
                state.historyOpen = false;
                state.loadingContext = true;
                render();
                const hydrated = [];
                for (const p of rec.papers) {
                  let itObj = p.itemID && Zotero.Items ? Zotero.Items.get(p.itemID) : null;
                  if (!itObj && p.itemKey && Zotero.Items && typeof Zotero.Items.getByLibraryAndKeyAsync === "function") {
                    try { itObj = await Zotero.Items.getByLibraryAndKeyAsync(p.libraryID || 1, p.itemKey); } catch {}
                  }
                  if (itObj) {
                    const entry = await this._resolveMultiPaperEntry(itObj);
                    if (entry) { hydrated.push(entry); continue; }
                  }
                  hydrated.push(p);
                }
                state.papers = hydrated;
                rebuildPackedContext();
                state.loadingContext = false;
                render();
              });
              const delBtn = createHtmlEl(doc, "button", "ms-mp-chip-x", "×");
              delBtn.type = "button";
              delBtn.title = "删除该条历史综述";
              delBtn.addEventListener("click", () => {
                if (copilotMod && typeof copilotMod.deletePersistedMultiSession === "function") {
                  this._historyStore = copilotMod.deletePersistedMultiSession(this._historyStore, rec.id);
                  void this._schedulePersistHistoryWrite();
                  render();
                }
              });
              row.appendChild(loadBtn);
              row.appendChild(delBtn);
              hp.appendChild(row);
            }
          }
          root.appendChild(hp);
        }

        // Open built-in Library Picker helper (shared across Single & Multi modes!)
        const openPicker = async (scope = null) => {
          state.historyOpen = false;
          state.pickerOpen = true;
          state.pickerLoading = true;
          if (!state.pickerDraftKeys) {
            const initKeys = activeMode === "single"
              ? (state.singleCanonicalKey ? [state.singleCanonicalKey] : [])
              : state.papers.map((x) => x.canonicalKey);
            state.pickerDraftKeys = new Set(initKeys);
            state.pickerDraftItemMap = new Map();
            if (state.singleItem && state.singleCanonicalKey) state.pickerDraftItemMap.set(state.singleCanonicalKey, state.singleItem);
            for (const p of state.papers) {
              if (p.canonicalItem) state.pickerDraftItemMap.set(p.canonicalKey, p.canonicalItem);
            }
          }
          const reqScope = scope || state.pickerScope || "collection";
          render();
          let loaded = await this._loadLibraryCandidatesForPicker({ hostWin, scope: reqScope });
          if (reqScope === "collection" && !loaded.hasCollection) {
            loaded = await this._loadLibraryCandidatesForPicker({ hostWin, scope: "library" });
          }
          state.pickerHasCollection = loaded.hasCollection;
          state.pickerCollectionName = loaded.collectionName;
          state.pickerScope = loaded.hasCollection && reqScope === "collection" ? "collection" : (reqScope === "selected" ? "selected" : "library");
          state.pickerCandidates = loaded.items;
          for (const cand of loaded.items) {
            if (cand.canonicalItem) state.pickerDraftItemMap.set(cand.canonicalKey, cand.canonicalItem);
          }
          state.pickerLoading = false;
          render();
          try {
            const inp = root.querySelector("input.ms-mp-picker-input");
            if (inp) inp.focus();
          } catch {}
        };

        // 2. Collapsible 1-Line Context Summary Strip (v0.6.5 Plan A)
        const selTargets = getCurrentSelectedRegularTargets();

        const promptForPageRange = () => {
          const pInfo = state.singleItem ? this._getReaderPageInfo(state.singleItem, hostWin) : null;
          const sessCur = state.singleCanonicalKey ? this._getCopilotSession(state.singleCanonicalKey) : null;
          const maxP = (pInfo && pInfo.pagesCount) || (sessCur && sessCur.contextInfo && sessCur.contextInfo.totalPages) || 0;
          const curP = (pInfo && pInfo.pageNumber > 0) ? pInfo.pageNumber : (state.singleRangeStart || 1);
          const defEnd = maxP > 0 ? Math.min(maxP, curP + 2) : (curP + 2);
          const defaultVal = `${curP}-${defEnd}`;
          const hint = maxP > 0 ? `请输入起止页码（共 ${maxP} 页，例如 ${defaultVal}，最多 25 页）：` : `请输入起止页码（例如 ${defaultVal}，最多 25 页）：`;
          let rawRange = null;
          try {
            const Svc = getWinGlobal("Services", hostWin);
            if (Svc && Svc.prompt && typeof Svc.prompt.prompt === "function") {
              const valObj = { value: defaultVal };
              const ok = Svc.prompt.prompt(hostWin || null, "明识 AI · 指定页码范围", hint, valObj, null, {});
              rawRange = ok ? valObj.value : null;
            } else if (hostWin && typeof hostWin.prompt === "function") {
              rawRange = hostWin.prompt(hint, defaultVal);
            } else {
              rawRange = defaultVal;
            }
          } catch { rawRange = defaultVal; }
          if (rawRange === null) return null;
          const parsed = copilotMod && typeof copilotMod.parsePageRangeInput === "function"
            ? copilotMod.parsePageRangeInput(rawRange, { maxPage: maxP, maxSpan: 25 })
            : null;
          if (!parsed) {
            setModeError("single", "页码格式无效，请输入如 2-5 或单个页码。");
            render();
            return null;
          }
          state.singleRangeStart = parsed.start;
          state.singleRangeEnd = parsed.end;
          return parsed;
        };

        if (activeMode === "single") {
          const pBar = createHtmlEl(doc, "div", "ms-mp-papers-bar");
          const sumRow = createHtmlEl(doc, "div", "ms-mp-ctx-summary");
          const left = createHtmlEl(doc, "div", "ms-mp-ctx-left");
          left.appendChild(createSvgIcon(doc, [
            { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" },
            { d: "M14 2v6h6" },
          ], 14));
          const sess = state.singleCanonicalKey ? this._getCopilotSession(state.singleCanonicalKey) : null;
          const ctxInfo = sess && sess.contextInfo;
          if (state.singleLoading) {
            left.appendChild(createHtmlEl(doc, "span", "ms-mp-ctx-text", "正在读取本地全文…"));
          } else if (state.singleItem) {
            const pTitle = (ctxInfo && ctxInfo.shortPaperLabel) || (state.singleItem.getField && state.singleItem.getField("title")) || "当前文献";
            const linkBtn = createHtmlEl(doc, "button", "ms-mp-ctx-link", pTitle);
            linkBtn.type = "button";
            linkBtn.title = `${(state.singleItem.getField && state.singleItem.getField("title")) || pTitle}（点击打开 PDF）`;
            linkBtn.addEventListener("click", () => { void this.navigateToPaperPage(state.singleItem, 1, hostWin); });
            left.appendChild(linkBtn);

            // Clickable Page Scope Pill (全文 / 双语精读 / 仅当前页 / 前两页 / 指定页段)
            const scopeWrap = createHtmlEl(doc, "div", "ms-mp-menu-wrap");
            const curScope = state.singleScopeMode || "full";
            const baseModeLbl = (ctxInfo && ctxInfo.modeLabel) || "全文";
            const scopeBtnTxt = curScope === "page"
              ? "仅当前页 ▾"
              : (curScope === "first_two_pages"
                ? "前两页 ▾"
                : (curScope === "range" ? `P${state.singleRangeStart}-${state.singleRangeEnd} ▾` : `${baseModeLbl} ▾`));
            const scopeBtn = createHtmlEl(doc, "button", "ms-mp-scope-pill ms-mp-menu-trigger", scopeBtnTxt);
            scopeBtn.type = "button";
            scopeBtn.dataset.msAct = "page-scope";
            scopeBtn.title = "切换单篇阅读上下文范围（全文 / 仅当前页 / 指定页段）";
            scopeBtn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              state.openMenu = state.openMenu === "pageScope" ? "" : "pageScope";
              render();
            });
            scopeWrap.appendChild(scopeBtn);

            if (state.openMenu === "pageScope") {
              const spPop = createHtmlEl(doc, "div", "ms-mp-popover is-down-left");
              spPop.dataset.msMenu = "pageScope";
              spPop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-hdr", "阅读范围"));
              for (const sc of [
                { id: "full", label: baseModeLbl === "双语精读" ? "全文（双语精读）" : "全文模式", desc: "通读全文并自动感知当前页" },
                { id: "page", label: "仅当前阅读页", desc: "聚焦 PDF 阅读器当前所在页" },
                { id: "first_two_pages", label: "前两页", desc: "快速聚焦标题、摘要与引言" },
                { id: "range", label: curScope === "range" ? `指定页段（P${state.singleRangeStart}-${state.singleRangeEnd}）` : "指定页码范围…", desc: "自定义起止页（如 2-5）" },
              ]) {
                const isSel = curScope === sc.id;
                const sb = createHtmlEl(doc, "button", isSel ? "ms-mp-menu-item is-selected" : "ms-mp-menu-item");
                sb.type = "button";
                sb.dataset.msScopeOpt = sc.id;
                const cp = createHtmlEl(doc, "div", "ms-mp-menu-copy");
                cp.appendChild(createHtmlEl(doc, "strong", "", sc.label));
                cp.appendChild(createHtmlEl(doc, "span", "", sc.desc));
                sb.appendChild(cp);
                if (isSel) sb.appendChild(createHtmlEl(doc, "span", "ms-mp-menu-tail", "✓"));
                sb.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  state.openMenu = "";
                  if (sc.id === "range") {
                    const parsed = promptForPageRange();
                    if (parsed) state.singleScopeMode = "range";
                  } else {
                    state.singleScopeMode = sc.id;
                  }
                  render();
                });
                spPop.appendChild(sb);
              }
              scopeWrap.appendChild(spPop);
            }
            left.appendChild(scopeWrap);
          } else {
            left.appendChild(createHtmlEl(doc, "span", "ms-mp-ctx-sub", "未选择文献"));
          }

          const pickBtn = createHtmlEl(
            doc,
            "button",
            state.pickerOpen ? "ms-mp-mini-btn is-active" : "ms-mp-mini-btn",
            state.pickerOpen ? "返回" : (state.singleItem ? "切换" : "选文献")
          );
          pickBtn.type = "button";
          pickBtn.dataset.msAct = "switch-paper";
          pickBtn.title = "切换当前研读文献，或勾选多篇进入对比";
          pickBtn.addEventListener("click", () => {
            state.openMenu = "";
            state.studioDrawer = "";
            if (state.pickerOpen) { state.pickerOpen = false; state.pickerDraftKeys = null; render(); }
            else { state.pickerDraftKeys = null; void openPicker(); }
          });
          left.appendChild(pickBtn);

          const right = createHtmlEl(doc, "div", "ms-mp-ctx-right");
          if (state.singleItem) {
            const hasExistingOl = this._hasExistingPaperResult(state.singleItem, state.singleCanonicalKey, "outline");
            const olBtn = createHtmlEl(doc, "button", hasExistingOl ? "ms-mp-mini-btn is-active" : "ms-mp-mini-btn", hasExistingOl ? "大纲 ✓" : "大纲");
            olBtn.type = "button";
            olBtn.dataset.msAct = "open-outline";
            olBtn.title = hasExistingOl
              ? "已生成本文 AI 大纲（点击在 PDF 左侧栏秒开）"
              : "在 PDF 左侧栏打开并自动生成本文 AI 大纲";
            olBtn.addEventListener("click", () => {
              void this.openLeftOutlineForItem(state.singleItem, { hostWin, autoGenerate: true, openReaderIfClosed: true });
            });
            right.appendChild(olBtn);

            const hasExistingAa = this._hasExistingPaperResult(state.singleItem, state.singleCanonicalKey, "annotate");
            const aaBtn = createHtmlEl(doc, "button", hasExistingAa ? "ms-mp-mini-btn is-active" : "ms-mp-mini-btn", hasExistingAa ? "标注 ✓" : "标注");
            aaBtn.type = "button";
            aaBtn.dataset.msAct = "open-auto-annotate";
            aaBtn.title = hasExistingAa
              ? "已生成本文 AI 自动标注与评价（点击在 PDF 左侧栏秒开）"
              : "在 PDF 左侧栏一键触发 AI 自动标注重点与生成文献评价";
            aaBtn.addEventListener("click", () => {
              void this.openLeftAutoAnnotateForItem(state.singleItem, { hostWin, autoGenerate: true, openReaderIfClosed: true });
            });
            right.appendChild(aaBtn);

            const hasExistingBe = this._hasExistingPaperResult(state.singleItem, state.singleCanonicalKey, "birdseye");
            const beBtn = createHtmlEl(doc, "button", hasExistingBe ? "ms-mp-mini-btn is-active" : "ms-mp-mini-btn", hasExistingBe ? "鸟瞰 ✓" : "鸟瞰");
            beBtn.type = "button";
            beBtn.dataset.msAct = "open-birdseye";
            beBtn.title = hasExistingBe
              ? "已生成本文「文献鸟瞰」画布（点击秒开，不重复消耗额度）"
              : "在 Zotero 新页签中生成本文「文献鸟瞰」交互画布（无需 Obsidian）";
            beBtn.addEventListener("click", () => {
              void this.openBirdseyeCanvasForItem(state.singleItem, { hostWin, autoGenerate: true });
            });
            right.appendChild(beBtn);
          }
          if (selTargets.length === 1 && selTargets[0].canonicalKey !== state.singleCanonicalKey) {
            const syncBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn is-accent", "↻ 切到选中");
            syncBtn.type = "button";
            syncBtn.addEventListener("click", () => void loadSinglePaper(selTargets[0].canonicalItem));
            right.appendChild(syncBtn);
          } else if (selTargets.length >= 2) {
            const syncM = createHtmlEl(doc, "button", "ms-mp-mini-btn is-accent", `↻ 对比 ${selTargets.length} 篇`);
            syncM.type = "button";
            syncM.disabled = isModeStreaming("multi");
            syncM.addEventListener("click", () => void this.openMultiPaperStudioForItems(selTargets.map((x) => x.canonicalItem), hostWin, { contextMode: "multi" }));
            right.appendChild(syncM);
          }
          sumRow.appendChild(left);
          sumRow.appendChild(right);
          pBar.appendChild(sumRow);
          root.appendChild(pBar);
        } else if (activeMode === "multi") {
          const pBar = createHtmlEl(doc, "div", "ms-mp-papers-bar");
          const sumRow = createHtmlEl(doc, "div", "ms-mp-ctx-summary");
          const left = createHtmlEl(doc, "div", "ms-mp-ctx-left");
          left.appendChild(createSvgIcon(doc, [
            { d: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20" },
            { d: "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" },
          ], 14));

          const outlineCnt = state.papers.filter((p) => p.outline).length;
          const charsK = state.packed ? (state.packed.totalChars / 1000).toFixed(1) : "0";
          const sumLabel = state.loadingContext
            ? `正在提取 ${state.loadingTargetCount || state.papers.length || rawTargets.length || 1} 篇上下文…`
            : (state.papers.length
              ? `已选 ${state.papers.length} 篇文献 · ${charsK}k 字`
              : "尚未选择文献（在左侧选中即可自动同步）");
          const sumSpan = createHtmlEl(doc, "span", "ms-mp-ctx-text", sumLabel);
          sumSpan.title = outlineCnt
            ? `已复用 ${outlineCnt} 篇 AI 大纲 · 点击回答中 [文献# P页码] 直跳原文`
            : "点击回答中 [文献# P页码] 直跳原文";
          left.appendChild(sumSpan);

          const right = createHtmlEl(doc, "div", "ms-mp-ctx-right");
          if (state.papers.length >= 2) {
            const mBeBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn", "对比鸟瞰");
            mBeBtn.type = "button";
            mBeBtn.dataset.msAct = "open-multi-birdseye";
            mBeBtn.disabled = state.loadingContext;
            mBeBtn.title = "将当前多篇文献（最多 8 篇）生成横向对比鸟瞰交互画布";
            mBeBtn.addEventListener("click", () => {
              const itemsToCompare = state.papers.slice(0, 8).map((p) => p.canonicalItem).filter(Boolean);
              if (itemsToCompare.length >= 2) {
                void this.openMultiBirdseyeCanvasForItems(itemsToCompare, { hostWin, autoGenerate: true });
              }
            });
            right.appendChild(mBeBtn);
          }
          if (selTargets.length >= 1) {
            const curSet = new Set(state.papers.map((x) => x.canonicalKey));
            const selSet = new Set(selTargets.map((t) => t.canonicalKey));
            const differs = selTargets.length !== state.papers.length
              || selTargets.some((t) => !curSet.has(t.canonicalKey))
              || state.papers.some((p) => !selSet.has(p.canonicalKey));
            if (differs && (activeTurns.length > 0 || !state.papers.length)) {
              const syncBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn is-accent", `↻ 载入选定(${selTargets.length})`);
              syncBtn.type = "button";
              syncBtn.disabled = streamingNow || state.loadingContext;
              syncBtn.addEventListener("click", () => void this.openMultiPaperStudioForItems(selTargets.map((x) => x.canonicalItem), hostWin, { contextMode: "multi" }));
              right.appendChild(syncBtn);
            }
          }
          const addSelBtn = createHtmlEl(doc, "button", state.pickerOpen ? "ms-mp-mini-btn is-active" : "ms-mp-mini-btn is-accent", state.pickerOpen ? "返回综述" : "+ 添加");
          addSelBtn.type = "button";
          addSelBtn.dataset.msAct = "add-papers";
          addSelBtn.disabled = streamingNow;
          addSelBtn.title = "从文库新增或勾选对比文献（最多 15 篇）";
          addSelBtn.addEventListener("click", () => {
            state.openMenu = "";
            if (state.pickerOpen) { state.pickerOpen = false; state.pickerDraftKeys = null; render(); }
            else { state.pickerDraftKeys = null; void openPicker(); }
          });
          right.appendChild(addSelBtn);

          // Auto-collapse paper chips once conversation has started; user can toggle anytime!
          const isPapersExpanded = state.papersExpanded !== null
            ? Boolean(state.papersExpanded)
            : (!activeTurns.length && state.papers.length > 0);

          if (state.papers.length > 0 && !state.pickerOpen) {
            const expBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn", isPapersExpanded ? "收起 ▴" : "展开 ▾");
            expBtn.type = "button";
            expBtn.dataset.msAct = "toggle-papers";
            expBtn.title = isPapersExpanded ? "收起文献清单，腾出更多阅读空间" : "展开查看或移除已选文献";
            expBtn.addEventListener("click", () => {
              state.papersExpanded = !isPapersExpanded;
              render();
            });
            right.appendChild(expBtn);
          }

          sumRow.appendChild(left);
          sumRow.appendChild(right);
          pBar.appendChild(sumRow);

          if (isPapersExpanded && state.papers.length > 0 && !state.pickerOpen) {
            const chips = createHtmlEl(doc, "div", "ms-mp-chips");
            state.papers.forEach((p, idx) => {
              const chip = createHtmlEl(doc, "div", "ms-mp-chip");
              chip.appendChild(createHtmlEl(doc, "span", "ms-mp-idx", `文献${idx + 1}`));
              const lbl = createHtmlEl(doc, "button", "ms-mp-chip-lbl", p.shortLabel || p.title);
              lbl.type = "button";
              lbl.title = `${p.title}（点击定位原文）`;
              lbl.addEventListener("click", () => { void this._jumpToMultiPaperCitation(state, idx + 1, 0, hostWin); });
              chip.appendChild(lbl);
              if (p.modeLabel) chip.appendChild(createHtmlEl(doc, "span", "ms-mp-src-tag", p.modeLabel));
              const rm = createHtmlEl(doc, "button", "ms-mp-chip-x", "×");
              rm.type = "button";
              rm.title = "移除";
              rm.addEventListener("click", () => {
                if (streamingNow) return;
                state.papers = state.papers.filter((_, j) => j !== idx);
                rebuildPackedContext();
                render();
              });
              chip.appendChild(rm);
              chips.appendChild(chip);
            });
            pBar.appendChild(chips);
          }
          root.appendChild(pBar);
        } else if (activeMode === "radar") {
          const pBar = createHtmlEl(doc, "div", "ms-mp-papers-bar");
          const sumRow = createHtmlEl(doc, "div", "ms-mp-ctx-summary");
          const left = createHtmlEl(doc, "div", "ms-mp-ctx-left");
          const scopeSeg = createHtmlEl(doc, "div", "ms-mp-scope-seg");
          if (state.radarHasCollection) {
            const cBtn = createHtmlEl(doc, "button", state.radarScope === "collection" ? "ms-mp-scope-btn is-active" : "ms-mp-scope-btn", `${(state.radarCollectionName || "当前分类").slice(0, 12)}`);
            cBtn.type = "button";
            cBtn.disabled = streamingNow;
            cBtn.title = `扫描当前分类：${state.radarCollectionName || "当前分类"}`;
            cBtn.addEventListener("click", () => void loadRadarScope("collection"));
            scopeSeg.appendChild(cBtn);
          }
          const lBtn = createHtmlEl(doc, "button", state.radarScope === "library" ? "ms-mp-scope-btn is-active" : "ms-mp-scope-btn", "全部文库");
          lBtn.type = "button";
          lBtn.disabled = streamingNow;
          lBtn.addEventListener("click", () => void loadRadarScope("library"));
          scopeSeg.appendChild(lBtn);
          left.appendChild(scopeSeg);
          left.appendChild(createHtmlEl(doc, "span", "ms-mp-ctx-sub", state.radarLoading ? "扫描中…" : `${state.radarPapers.length} 篇`));

          const right = createHtmlEl(doc, "div", "ms-mp-ctx-right");
          const refBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn", "↻ 刷新");
          refBtn.type = "button";
          refBtn.disabled = streamingNow;
          refBtn.title = "重新扫描当前范围的文献题录与摘要";
          refBtn.addEventListener("click", () => void loadRadarScope(state.radarScope));
          right.appendChild(refBtn);
          sumRow.appendChild(left);
          sumRow.appendChild(right);
          pBar.appendChild(sumRow);
          root.appendChild(pBar);
        }

        // 2b. Built-in In-Modal Library Paper Picker view
        if (state.pickerOpen) {
          const draftKeys = state.pickerDraftKeys || new Set(state.papers.map((x) => x.canonicalKey));
          state.pickerDraftKeys = draftKeys;
          const pickerWrap = createHtmlEl(doc, "div", "ms-mp-picker");

          const pTop = createHtmlEl(doc, "div", "ms-mp-picker-bar");
          const sWrap = createHtmlEl(doc, "div", "ms-mp-picker-search-wrap");
          sWrap.appendChild(createSvgIcon(doc, [
            { tag: "circle", cx: 11, cy: 11, r: 7 },
            { d: "M21 21l-4.35-4.35" },
          ], 14));
          const sInp = createHtmlEl(doc, "input", "ms-mp-picker-input");
          sInp.type = "text";
          sInp.placeholder = "按标题、作者、年份或标签搜索我的 Zotero 文库…";
          sInp.value = state.pickerQuery || "";
          sWrap.appendChild(sInp);
          pTop.appendChild(sWrap);

          const scopeSeg = createHtmlEl(doc, "div", "ms-mp-scope-seg");
          if (state.pickerHasCollection) {
            const colBtn = createHtmlEl(
              doc,
              "button",
              state.pickerScope === "collection" ? "ms-mp-scope-btn is-active" : "ms-mp-scope-btn",
              state.pickerCollectionName ? `当前分类：${state.pickerCollectionName.slice(0, 10)}` : "当前分类"
            );
            colBtn.type = "button";
            colBtn.addEventListener("click", () => void openPicker("collection"));
            scopeSeg.appendChild(colBtn);
          }
          const libBtn = createHtmlEl(doc, "button", state.pickerScope === "library" ? "ms-mp-scope-btn is-active" : "ms-mp-scope-btn", "全部文库");
          libBtn.type = "button";
          libBtn.addEventListener("click", () => void openPicker("library"));
          scopeSeg.appendChild(libBtn);

          const selOnlyBtn = createHtmlEl(doc, "button", state.pickerScope === "selected" ? "ms-mp-scope-btn is-active" : "ms-mp-scope-btn", `已勾选 (${draftKeys.size})`);
          selOnlyBtn.type = "button";
          selOnlyBtn.addEventListener("click", () => { state.pickerScope = "selected"; render(); });
          scopeSeg.appendChild(selOnlyBtn);
          pTop.appendChild(scopeSeg);
          pickerWrap.appendChild(pTop);

          const listEl = createHtmlEl(doc, "div", "ms-mp-picker-list");
          const renderPickerRows = () => {
            while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
            if (state.pickerLoading) {
              listEl.appendChild(createHtmlEl(doc, "div", "ms-mp-ctx-meta", "正在读取 Zotero 文库条目…"));
              return;
            }
            const poolMap = new Map();
            for (const c of state.pickerCandidates) poolMap.set(c.canonicalKey, c);
            for (const p of state.papers) {
              if (!poolMap.has(p.canonicalKey)) {
                poolMap.set(p.canonicalKey, {
                  canonicalKey: p.canonicalKey,
                  canonicalItem: p.canonicalItem,
                  title: p.title,
                  shortLabel: p.shortLabel,
                  authors: p.authors,
                  year: p.year,
                  venue: p.venue,
                  tags: [],
                  hasPdf: p.modeLabel !== "题录",
                  hasOutline: Boolean(p.outline),
                });
              }
            }
            const pool = [...poolMap.values()];
            const filtered = copilotMod && typeof copilotMod.filterLibraryItemsForPicker === "function"
              ? copilotMod.filterLibraryItemsForPicker(pool, {
                  query: state.pickerQuery,
                  selectedKeys: draftKeys,
                  selectedOnly: state.pickerScope === "selected",
                  limit: 80,
                })
              : pool.slice(0, 80);

            if (!filtered.length) {
              listEl.appendChild(createHtmlEl(doc, "div", "ms-mp-ctx-meta", state.pickerQuery ? `未找到匹配「${state.pickerQuery}」的文献，可尝试切换到「全部文库」。` : "当前视图下暂无常规文献条目。"));
              return;
            }
            for (const cand of filtered) {
              const isSel = draftKeys.has(cand.canonicalKey);
              const row = createHtmlEl(doc, "div", isSel ? "ms-mp-picker-row is-selected" : "ms-mp-picker-row");
              row.setAttribute("role", "checkbox");
              row.setAttribute("aria-checked", isSel ? "true" : "false");
              row.tabIndex = 0;

              const chk = createHtmlEl(doc, "div", "ms-mp-chkbox", isSel ? "✓" : "");
              const info = createHtmlEl(doc, "div", "ms-mp-picker-info");
              info.appendChild(createHtmlEl(doc, "div", "ms-mp-picker-title", cand.title));
              const metaBits = [cand.authors || cand.shortLabel, cand.year, cand.venue].filter(Boolean);
              info.appendChild(createHtmlEl(doc, "div", "ms-mp-picker-meta", metaBits.join(" · ") || "常规文献"));

              const tagsEl = createHtmlEl(doc, "div", "ms-mp-picker-tags");
              if (cand.hasOutline) tagsEl.appendChild(createHtmlEl(doc, "span", "ms-mp-badge-ol", "已有大纲"));
              if (cand.hasPdf) tagsEl.appendChild(createHtmlEl(doc, "span", "ms-mp-badge-pdf", "PDF"));

              const toggleRow = () => {
                if (draftKeys.has(cand.canonicalKey)) {
                  draftKeys.delete(cand.canonicalKey);
                } else {
                  if (draftKeys.size >= maxItems) return;
                  draftKeys.add(cand.canonicalKey);
                  if (cand.canonicalItem) state.pickerDraftItemMap.set(cand.canonicalKey, cand.canonicalItem);
                }
                selOnlyBtn.textContent = `已勾选 (${draftKeys.size})`;
                footInfo.textContent = `已勾选 ${draftKeys.size} / ${maxItems} 篇（勾选 1 篇进单篇精读，勾选 2–15 篇进多文献综述）`;
                confirmBtn.textContent = `确认并载入 (${draftKeys.size})`;
                confirmBtn.disabled = draftKeys.size === 0;
                renderPickerRows();
              };
              row.addEventListener("click", toggleRow);
              row.addEventListener("keydown", (ev) => {
                if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggleRow(); }
              });

              row.appendChild(chk);
              row.appendChild(info);
              row.appendChild(tagsEl);
              listEl.appendChild(row);
            }
          };

          sInp.addEventListener("input", () => {
            state.pickerQuery = sInp.value;
            renderPickerRows();
          });

          pickerWrap.appendChild(listEl);

          const pFoot = createHtmlEl(doc, "div", "ms-mp-picker-foot");
          const footInfo = createHtmlEl(doc, "span", "ms-mp-ctx-meta", `已勾选 ${draftKeys.size} / ${maxItems} 篇（勾选 1 篇进单篇精读，勾选 2–15 篇进多文献综述）`);
          const footBtns = createHtmlEl(doc, "div", "ms-mp-hdr-acts");
          const cancelPick = createHtmlEl(doc, "button", "ms-mp-hbtn", "取消");
          cancelPick.type = "button";
          cancelPick.addEventListener("click", () => { state.pickerOpen = false; state.pickerDraftKeys = null; render(); });
          const confirmBtn = createHtmlEl(doc, "button", "ms-mp-hbtn is-primary", `确认并载入 (${draftKeys.size})`);
          confirmBtn.type = "button";
          confirmBtn.disabled = draftKeys.size === 0;
          confirmBtn.addEventListener("click", async () => {
            const chosenKeys = [...draftKeys].slice(0, maxItems);
            state.pickerOpen = false;
            if (chosenKeys.length === 1 && activeMode === "single") {
              const itObj = state.pickerDraftItemMap.get(chosenKeys[0]);
              state.pickerDraftKeys = null;
              if (itObj) await loadSinglePaper(itObj);
              return;
            }
            const existingMap = new Map(state.papers.map((p) => [p.canonicalKey, p]));
            state.contextMode = chosenKeys.length === 1 ? "single" : "multi";
            if (chosenKeys.length === 1) {
              const itObj = state.pickerDraftItemMap.get(chosenKeys[0]) || (existingMap.get(chosenKeys[0]) && existingMap.get(chosenKeys[0]).canonicalItem);
              state.pickerDraftKeys = null;
              if (itObj) await loadSinglePaper(itObj);
              return;
            }
            state.loadingContext = true;
            render();
            const nextPapers = [];
            for (const key of chosenKeys) {
              if (existingMap.has(key)) {
                nextPapers.push(existingMap.get(key));
              } else {
                const itObj = state.pickerDraftItemMap.get(key);
                if (itObj) {
                  const entry = await this._resolveMultiPaperEntry(itObj);
                  if (entry) nextPapers.push(entry);
                }
              }
            }
            state.papers = nextPapers;
            state.pickerDraftKeys = null;
            rebuildPackedContext();
            state.loadingContext = false;
            render();
          });
          footBtns.appendChild(cancelPick);
          footBtns.appendChild(confirmBtn);
          pFoot.appendChild(footInfo);
          pFoot.appendChild(footBtns);
          pickerWrap.appendChild(pFoot);

          root.appendChild(pickerWrap);
          renderPickerRows();
          return;
        }

        // 2c. Inline Custom Prompts Manager & AI Reading Note Templates Drawer (merged from image-2!)
        if (state.studioDrawer === "prompts" || state.studioDrawer === "templates" || state.studioDrawer === "birdseyeHistory") {
          const dWrap = createHtmlEl(doc, "div", "ms-mp-drawer-view");
          dWrap.dataset.msDrawer = state.studioDrawer;
          const ctxTypes = (copilotMod && copilotMod.PROMPT_CONTEXT_TYPES) || [];
          const ctxMap = new Map(ctxTypes.map((t) => [t.id, t.label]));

          const closeStudioDrawer = () => {
            state.studioDrawer = "";
            state.drawerPromptEdit = null;
            state.drawerTemplateEdit = null;
            render();
          };

          if (state.studioDrawer === "birdseyeHistory") {
            const dHead = createHtmlEl(doc, "div", "ms-mp-drawer-head");
            const beRecs = this._listAllBirdseyeRecords();
            dHead.appendChild(createHtmlEl(doc, "div", "ms-mp-drawer-title", `全部文献鸟瞰记录 (${beRecs.length})`));
            const backB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "返回对话");
            backB.type = "button";
            backB.addEventListener("click", closeStudioDrawer);
            dHead.appendChild(backB);
            dWrap.appendChild(dHead);

            const listEl = createHtmlEl(doc, "div", "ms-mp-drawer-list");
            if (!beRecs.length) {
              listEl.appendChild(createHtmlEl(doc, "div", "ms-mp-ctx-sub", "尚未生成过文献鸟瞰。右键任一论文点「明识 AI 文献鸟瞰」或点击单篇顶部「鸟瞰」即可生成。"));
            } else {
              for (const rec of beRecs) {
                const card = createHtmlEl(doc, "div", "ms-mp-drawer-card");
                const top = createHtmlEl(doc, "div", "ms-mp-drawer-card-top");
                top.appendChild(createHtmlEl(doc, "strong", "", rec.title));
                const tr = createHtmlEl(doc, "div", "ms-mp-ctx-right");
                const openB = createHtmlEl(doc, "button", "ms-mp-mini-btn is-accent", "打开画布");
                openB.type = "button";
                openB.addEventListener("click", () => {
                  void this._openBirdseyeByCanonicalKey(rec.canonicalKey, hostWin);
                });
                const delB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "删除");
                delB.type = "button";
                delB.addEventListener("click", () => {
                  void this.deleteBirdseyeRecord(rec.canonicalKey).then(() => render());
                });
                tr.appendChild(openB);
                tr.appendChild(delB);
                top.appendChild(tr);
                card.appendChild(top);
                const dtStr = rec.generatedAt
                  ? new Date(rec.generatedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
                  : "";
                card.appendChild(createHtmlEl(doc, "div", "ms-mp-drawer-card-sub", `${rec.groupCount} 分组 · ${rec.cardCount} 卡片${rec.model ? ` · ${rec.model}` : ""}${dtStr ? ` · ${dtStr}` : ""}`));
                listEl.appendChild(card);
              }
            }
            dWrap.appendChild(listEl);
          } else if (state.studioDrawer === "prompts") {
            const dHead = createHtmlEl(doc, "div", "ms-mp-drawer-head");
            dHead.appendChild(createHtmlEl(doc, "div", "ms-mp-drawer-title", "自定义快捷指令（单篇）"));
            const hr = createHtmlEl(doc, "div", "ms-mp-hdr-acts");
            const addB = createHtmlEl(doc, "button", "ms-mp-mini-btn is-accent", "+ 新建");
            addB.type = "button";
            addB.addEventListener("click", () => {
              state.drawerPromptEdit = { id: "", label: "", contextType: "full", prompt: "", builtin: false, showInSelectionPopup: false };
              render();
            });
            const backB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "返回对话");
            backB.type = "button";
            backB.addEventListener("click", closeStudioDrawer);
            hr.appendChild(addB);
            hr.appendChild(backB);
            dHead.appendChild(hr);
            dWrap.appendChild(dHead);

            const dBody = createHtmlEl(doc, "div", "ms-mp-drawer-body");
            if (state.drawerPromptEdit) {
              const ed = state.drawerPromptEdit;
              const fBox = createHtmlEl(doc, "div", "ms-mp-form-box");
              fBox.appendChild(createHtmlEl(doc, "div", "ms-mp-form-label", ed.id ? "编辑快捷指令" : "新建快捷指令"));
              const nIn = createHtmlEl(doc, "input", "ms-mp-field");
              nIn.type = "text";
              nIn.maxLength = 24;
              nIn.placeholder = "名称（如：提炼创新点、解读公式）";
              nIn.value = ed.label || "";
              fBox.appendChild(nIn);

              fBox.appendChild(createHtmlEl(doc, "div", "ms-mp-form-label", "发送上下文范围"));
              const cSel = createHtmlEl(doc, "select", "ms-mp-field");
              for (const ct of ctxTypes) {
                const o = createHtmlEl(doc, "option", "", ct.label);
                o.value = ct.id;
                cSel.appendChild(o);
              }
              cSel.value = ed.contextType || "full";
              fBox.appendChild(cSel);

              fBox.appendChild(createHtmlEl(doc, "div", "ms-mp-form-label", "提示词内容"));
              const pIn = createHtmlEl(doc, "textarea", "ms-mp-field");
              pIn.style.minHeight = "76px";
              pIn.placeholder = "输入发送给 AI 的指令内容…";
              pIn.value = ed.prompt || "";
              fBox.appendChild(pIn);

              const popLbl = createHtmlEl(doc, "label", "ms-mp-form-label");
              popLbl.style.display = "inline-flex";
              popLbl.style.alignItems = "center";
              popLbl.style.gap = "6px";
              popLbl.style.cursor = "pointer";
              const popCb = createHtmlEl(doc, "input");
              popCb.type = "checkbox";
              popCb.checked = Boolean(ed.showInSelectionPopup);
              popLbl.appendChild(popCb);
              popLbl.appendChild(createHtmlEl(doc, "span", "", "显示在 PDF 划词浮窗中（最多勾选 4 个）"));
              fBox.appendChild(popLbl);

              const fActs = createHtmlEl(doc, "div", "ms-mp-hdr-acts");
              const cBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn", "取消");
              cBtn.type = "button";
              cBtn.addEventListener("click", () => { state.drawerPromptEdit = null; render(); });
              const sBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn is-active", "保存指令");
              sBtn.type = "button";
              sBtn.addEventListener("click", () => {
                const lbl = nIn.value.trim();
                const prm = pIn.value.trim();
                if (!lbl || !prm) return;
                let wantPop = Boolean(popCb.checked);
                const curList = this.loadCustomPrompts();
                const maxCap = (copilotMod && copilotMod.MAX_POPUP_CUSTOM_PROMPTS) || 4;
                if (wantPop && !ed.showInSelectionPopup) {
                  const activeCnt = curList.filter((x) => x.showInSelectionPopup && x.id !== ed.id).length;
                  if (activeCnt >= maxCap) wantPop = false;
                }
                const next = copilotMod.upsertCustomPrompt(curList, {
                  id: ed.id,
                  label: lbl,
                  contextType: cSel.value,
                  prompt: prm,
                  builtin: ed.builtin,
                  showInSelectionPopup: wantPop,
                });
                this.saveCustomPrompts(next);
                state.drawerPromptEdit = null;
                render();
              });
              fActs.appendChild(cBtn);
              fActs.appendChild(sBtn);
              fBox.appendChild(fActs);
              dBody.appendChild(fBox);
            }

            const pList = this.loadCustomPrompts();
            pList.forEach((qp, idx) => {
              const card = createHtmlEl(doc, "div", "ms-mp-card-row");
              const top = createHtmlEl(doc, "div", "ms-mp-card-top");
              const tl = createHtmlEl(doc, "div", "ms-mp-ctx-left");
              tl.appendChild(createHtmlEl(doc, "strong", "", qp.label));
              tl.appendChild(createHtmlEl(doc, "span", "ms-mp-src-tag", ctxMap.get(qp.contextType) || "全文"));
              const tr = createHtmlEl(doc, "div", "ms-mp-ctx-right");
              const maxPopCap = (copilotMod && copilotMod.MAX_POPUP_CUSTOM_PROMPTS) || 4;
              const activePopCnt = pList.filter((x) => x.showInSelectionPopup).length;
              const popB = createHtmlEl(doc, "button", qp.showInSelectionPopup ? "ms-mp-mini-btn is-active" : "ms-mp-mini-btn", qp.showInSelectionPopup ? "浮窗 ✓" : "+ 浮窗");
              popB.type = "button";
              popB.title = qp.showInSelectionPopup
                ? "已挂载到 PDF 划词浮窗（点击取消）"
                : (activePopCnt >= maxPopCap ? `PDF 划词浮窗最多挂载 ${maxPopCap} 个自定义指令` : "挂载到 PDF 划词浮窗，划选文字一键调用");
              popB.disabled = !qp.showInSelectionPopup && activePopCnt >= maxPopCap;
              popB.addEventListener("click", () => {
                if (copilotMod && typeof copilotMod.toggleCustomPromptInPopup === "function") {
                  const res = copilotMod.toggleCustomPromptInPopup(this.loadCustomPrompts(), qp.id, !qp.showInSelectionPopup, maxPopCap);
                  this.saveCustomPrompts(res.list);
                  render();
                }
              });
              tr.appendChild(popB);
              const upB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "↑");
              upB.type = "button";
              upB.disabled = idx === 0;
              upB.addEventListener("click", () => { this.saveCustomPrompts(copilotMod.moveCustomPrompt(this.loadCustomPrompts(), qp.id, "up")); render(); });
              const dnB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "↓");
              dnB.type = "button";
              dnB.disabled = idx === pList.length - 1;
              dnB.addEventListener("click", () => { this.saveCustomPrompts(copilotMod.moveCustomPrompt(this.loadCustomPrompts(), qp.id, "down")); render(); });
              const edB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "编辑");
              edB.type = "button";
              edB.addEventListener("click", () => { state.drawerPromptEdit = { ...qp }; render(); });
              const dlB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "删");
              dlB.type = "button";
              dlB.disabled = pList.length <= 1;
              dlB.addEventListener("click", () => { this.saveCustomPrompts(copilotMod.deleteCustomPrompt(this.loadCustomPrompts(), qp.id)); render(); });
              tr.appendChild(upB); tr.appendChild(dnB); tr.appendChild(edB); tr.appendChild(dlB);
              top.appendChild(tl); top.appendChild(tr);
              card.appendChild(top);
              card.appendChild(createHtmlEl(doc, "div", "ms-mp-card-preview", qp.prompt));
              dBody.appendChild(card);
            });
            dWrap.appendChild(dBody);

            const dFoot = createHtmlEl(doc, "div", "ms-mp-drawer-foot");
            const rstB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "恢复默认");
            rstB.type = "button";
            rstB.addEventListener("click", () => { this.resetCustomPrompts(); state.drawerPromptEdit = null; render(); });
            const okB = createHtmlEl(doc, "button", "ms-mp-hbtn is-primary", "完成");
            okB.type = "button";
            okB.addEventListener("click", closeStudioDrawer);
            dFoot.appendChild(rstB);
            dFoot.appendChild(okB);
            dWrap.appendChild(dFoot);
          } else {
            // AI Reading Note Templates Drawer
            const templates = this.loadNoteTemplates();
            if (!templates.some((t) => t.id === state.selectedTemplateId) && templates.length) {
              state.selectedTemplateId = templates[0].id;
            }
            const dHead = createHtmlEl(doc, "div", "ms-mp-drawer-head");
            dHead.appendChild(createHtmlEl(doc, "div", "ms-mp-drawer-title", "AI 模板填充精读笔记"));
            const hr = createHtmlEl(doc, "div", "ms-mp-hdr-acts");
            const newTB = createHtmlEl(doc, "button", "ms-mp-mini-btn is-accent", "+ 新建模板");
            newTB.type = "button";
            newTB.addEventListener("click", () => {
              state.drawerTemplateEdit = {
                id: "",
                name: "",
                desc: "",
                template: "## 1. 核心问题\n- \n\n## 2. 核心方法与结论\n- \n\n## 3. 个人评价与启发\n- ",
                builtin: false,
              };
              render();
            });
            const backB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "返回对话");
            backB.type = "button";
            backB.addEventListener("click", closeStudioDrawer);
            hr.appendChild(newTB);
            hr.appendChild(backB);
            dHead.appendChild(hr);
            dWrap.appendChild(dHead);

            const dBody = createHtmlEl(doc, "div", "ms-mp-drawer-body");
            if (state.drawerTemplateEdit) {
              const te = state.drawerTemplateEdit;
              const fBox = createHtmlEl(doc, "div", "ms-mp-form-box");
              fBox.appendChild(createHtmlEl(doc, "div", "ms-mp-form-label", te.id ? "编辑笔记模板" : "新建笔记模板"));
              const nIn = createHtmlEl(doc, "input", "ms-mp-field");
              nIn.type = "text"; nIn.maxLength = 32;
              nIn.placeholder = "模板名称（如：组会汇报笔记）";
              nIn.value = te.name || "";
              fBox.appendChild(nIn);
              const dIn = createHtmlEl(doc, "input", "ms-mp-field");
              dIn.type = "text"; dIn.maxLength = 60;
              dIn.placeholder = "简短说明（选填）";
              dIn.value = te.desc || "";
              fBox.appendChild(dIn);
              const bIn = createHtmlEl(doc, "textarea", "ms-mp-field");
              bIn.style.minHeight = "105px";
              bIn.placeholder = "使用 ## 小节标题与 - 要点定义 AI 填充结构…";
              bIn.value = te.template || "";
              fBox.appendChild(bIn);
              const fActs = createHtmlEl(doc, "div", "ms-mp-hdr-acts");
              const cBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn", "取消");
              cBtn.type = "button";
              cBtn.addEventListener("click", () => { state.drawerTemplateEdit = null; render(); });
              const sBtn = createHtmlEl(doc, "button", "ms-mp-mini-btn is-active", "保存模板");
              sBtn.type = "button";
              sBtn.addEventListener("click", () => {
                const nm = nIn.value.trim();
                const bd = bIn.value.trim();
                if (!nm || !bd) return;
                const next = copilotMod.upsertNoteTemplate(this.loadNoteTemplates(), {
                  id: te.id, name: nm, desc: dIn.value.trim(), template: bd, builtin: te.builtin,
                });
                this.saveNoteTemplates(next);
                const savedItem = next.find((t) => t.name === nm);
                if (savedItem) state.selectedTemplateId = savedItem.id;
                state.drawerTemplateEdit = null;
                render();
              });
              fActs.appendChild(cBtn); fActs.appendChild(sBtn);
              fBox.appendChild(fActs);
              dBody.appendChild(fBox);
            }

            for (const tpl of templates) {
              const isSel = tpl.id === state.selectedTemplateId;
              const card = createHtmlEl(doc, "div", isSel ? "ms-mp-card-row is-clickable is-selected" : "ms-mp-card-row is-clickable");
              card.addEventListener("click", () => { state.selectedTemplateId = tpl.id; render(); });
              const top = createHtmlEl(doc, "div", "ms-mp-card-top");
              top.appendChild(createHtmlEl(doc, "strong", "", `${isSel ? "● " : "○ "}${tpl.name}`));
              const tr = createHtmlEl(doc, "div", "ms-mp-ctx-right");
              const edB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "编辑");
              edB.type = "button";
              edB.addEventListener("click", (ev) => { ev.stopPropagation(); state.drawerTemplateEdit = { ...tpl }; render(); });
              const dlB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "删");
              dlB.type = "button";
              dlB.disabled = templates.length <= 1;
              dlB.addEventListener("click", (ev) => { ev.stopPropagation(); this.saveNoteTemplates(copilotMod.deleteNoteTemplate(this.loadNoteTemplates(), tpl.id)); render(); });
              tr.appendChild(edB); tr.appendChild(dlB);
              top.appendChild(tr);
              card.appendChild(top);
              card.appendChild(createHtmlEl(doc, "div", "ms-mp-card-preview", tpl.desc || tpl.template.replace(/\n+/g, " · ")));
              dBody.appendChild(card);
            }

            const exIn = createHtmlEl(doc, "input", "ms-mp-field");
            exIn.type = "text"; exIn.maxLength = 200;
            exIn.placeholder = "额外关注点（可选，如：重点关注消融实验与数学证明）";
            exIn.value = state.drawerTemplateExtra || "";
            exIn.addEventListener("input", () => { state.drawerTemplateExtra = exIn.value; });
            dBody.appendChild(exIn);

            const autoRow = createHtmlEl(doc, "label", "ms-mp-check-row");
            const autoChk = createHtmlEl(doc, "input");
            autoChk.type = "checkbox";
            autoChk.checked = this._getAutoSaveTemplateNotePref();
            autoChk.addEventListener("change", () => { this._setAutoSaveTemplateNotePref(autoChk.checked); });
            autoRow.appendChild(autoChk);
            autoRow.appendChild(createHtmlEl(doc, "span", "", "生成完成后自动写入 Zotero 子笔记（支持原生公式）"));
            dBody.appendChild(autoRow);
            dWrap.appendChild(dBody);

            const dFoot = createHtmlEl(doc, "div", "ms-mp-drawer-foot");
            const rstB = createHtmlEl(doc, "button", "ms-mp-mini-btn", "恢复默认");
            rstB.type = "button";
            rstB.addEventListener("click", () => { this.resetNoteTemplates(); state.drawerTemplateEdit = null; render(); });
            const runB = createHtmlEl(doc, "button", "ms-mp-hbtn is-primary", "一键生成精读笔记");
            runB.type = "button";
            runB.dataset.msAct = "run-template-fill";
            runB.disabled = isModeStreaming("single") || !templates.length || !state.singleItem;
            runB.addEventListener("click", () => {
              const activeTpl = this.loadNoteTemplates().find((t) => t.id === state.selectedTemplateId) || templates[0];
              if (!activeTpl) return;
              const extra = (state.drawerTemplateExtra || "").trim();
              const autoSave = this._getAutoSaveTemplateNotePref();
              const prompt = copilotMod.buildTemplateFillPrompt(activeTpl, { extraInstruction: extra });
              const dispQ = `模板填充精读笔记：【${activeTpl.name}】${extra ? `（关注：${extra}）` : ""}`;
              state.drawerTemplateExtra = "";
              state.studioDrawer = "";
              state.drawerTemplateEdit = null;
              void sendUnifiedQuestion(prompt, {
                displayQuestion: dispQ,
                skillLabel: activeTpl.name,
                overrideScopeMode: "full",
                templateMeta: { name: activeTpl.name, autoSave },
                forceMode: "single",
              });
            });
            dFoot.appendChild(rstB);
            dFoot.appendChild(runB);
            dWrap.appendChild(dFoot);
          }

          root.appendChild(dWrap);
          return;
        }

        // 3. Messages canvas
        const msgWrap = createHtmlEl(doc, "div", "ms-mp-messages");
        const buildErrorBanner = () => {
          const errEl = createHtmlEl(doc, "div", "ms-mp-err");
          const mainEl = createHtmlEl(doc, "div", "ms-mp-err-main");
          const icoEl = createSvgIcon(doc, [
            { tag: "circle", cx: 12, cy: 12, r: 9.5 },
            { d: "M12 8v5M12 16h.01" },
          ], 15, { strokeWidth: 2 });
          icoEl.setAttribute("class", "ms-mp-err-ico");
          mainEl.appendChild(icoEl);
          mainEl.appendChild(createHtmlEl(doc, "span", "ms-mp-err-text", activeError));
          errEl.appendChild(mainEl);
          if (activeRetry) {
            const retryBtn = createHtmlEl(doc, "button", "ms-mp-err-retry");
            retryBtn.type = "button";
            retryBtn.dataset.msAct = "retry-error";
            retryBtn.disabled = streamingNow;
            retryBtn.title = "重新发送刚才的请求";
            retryBtn.appendChild(createSvgIcon(doc, [
              { d: "M21 12a9 9 0 1 1-2.64-6.36" },
              { d: "M21 3v6h-6" },
            ], 12, { strokeWidth: 2.1 }));
            retryBtn.appendChild(doc.createTextNode("重试"));
            retryBtn.addEventListener("click", () => {
              retryModeRequest(activeMode);
            });
            errEl.appendChild(retryBtn);
          }
          return errEl;
        };
        if (activeError && !activeTurns.length) {
          msgWrap.appendChild(buildErrorBanner());
        }

        const presetsByMode = () => {
          if (activeMode === "general") {
            return (copilotMod && copilotMod.GENERAL_CHAT_PRESETS) || [];
          }
          if (activeMode === "radar") return (copilotMod && copilotMod.RADAR_PRESETS) || [];
          if (activeMode === "single") {
            const custom = this.loadCustomPrompts();
            const ctxLbls = new Map(((copilotMod && copilotMod.PROMPT_CONTEXT_TYPES) || []).map((t) => [t.id, t.label]));
            return custom.map((qp) => ({
              id: qp.id,
              label: qp.label,
              desc: qp.desc || `${ctxLbls.get(qp.contextType) || "全文"} · ${String(qp.prompt || "").slice(0, 32)}`,
              prompt: qp.prompt,
              contextType: qp.contextType || "full",
              requiresSelection: Boolean(qp.requiresSelection || qp.contextType === "selection"),
            }));
          }
          return (copilotMod && copilotMod.MULTI_PAPER_PRESETS) || [];
        };
        const activePresets = presetsByMode();
        const presetVisuals = [
          { tone: "is-blue", paths: [{ tag: "rect", x: 3, y: 4, width: 18, height: 16, rx: 2 }, { d: "M3 10h18M9 4v16" }] },
          { tone: "is-indigo", paths: [{ d: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" }] },
          { tone: "is-teal", paths: [{ d: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" }] },
          { tone: "is-amber", paths: [{ d: "M13 2L3 14h9l-1 8 10-12h-9l1-8z" }] },
        ];
        const activeSkill = (state.modeSkills && state.modeSkills[activeMode]) || null;
        const focusStudioTextarea = () => {
          try {
            const curTa = root.querySelector("textarea.ms-mp-textarea");
            if (curTa && !curTa.disabled) {
              curTa.focus();
              const len = curTa.value.length;
              if (typeof curTa.setSelectionRange === "function") curTa.setSelectionRange(len, len);
            }
          } catch {}
        };
        const applySkillToComposer = async (pr, visual) => {
          if (!state.modeSkills) state.modeSkills = { single: null, multi: null, radar: null, general: null };
          const cur = state.modeSkills[activeMode];
          if (!pr || (cur && cur.id === pr.id && cur.label === pr.label)) {
            state.modeSkills[activeMode] = null;
            state.openMenu = "";
            render();
            focusStudioTextarea();
            return;
          }
          if (activeMode === "single" && pr.contextType === "page_image" && state.singleItem && !state.attachedImage) {
            state.openMenu = "";
            try {
              state.attachedImage = await this._captureCurrentReaderPageImage(state.singleItem, hostWin);
              setModeError("single", "");
            } catch (capErr) {
              setModeError("single", (capErr && capErr.message) || "截取当前 PDF 页失败，可先打开该论文 PDF 或用「+」上传图片。");
            }
          } else if (activeMode === "single" && pr.contextType === "range") {
            state.openMenu = "";
            const parsed = promptForPageRange();
            if (!parsed) return;
            state.singleScopeMode = "range";
          } else if (activeMode === "single" && (pr.contextType === "page" || pr.contextType === "first_two_pages")) {
            state.singleScopeMode = pr.contextType;
          }
          state.modeSkills[activeMode] = {
            id: pr.id || pr.label,
            label: pr.label,
            desc: pr.desc || "",
            prompt: pr.prompt,
            contextType: pr.contextType || "",
            autoEnableAnns: Boolean(pr.autoEnableAnns),
            tone: (visual && visual.tone) || "is-blue",
            paths: (visual && visual.paths) || [{ d: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" }],
          };
          if (pr.autoEnableAnns) {
            state.includeAnnotations = true;
            state.includeNotes = true;
          }
          state.openMenu = "";
          render();
          focusStudioTextarea();
        };

        if (!activeTurns.length) {
          const wel = createHtmlEl(doc, "div", "ms-mp-welcome");
          wel.appendChild(createMingSeekLogoSvg(doc, 38));
          const titleMap = {
            single: state.singleItem ? `单篇深度研读` : "选择一篇论文开始精读",
            multi: `跨文献深度对比与综述（${state.papers.length} 篇）`,
            radar: `文库 / 分类题录快筛雷达（${state.radarPapers.length} 篇）`,
            general: "明识 AI 通用学术助手",
          };
          const subMap = {
            single: "无需打开 PDF 即可直接通读全文，支持附带你的高亮批注、子笔记、剪贴板与截图，聊天历史与 PDF 右侧栏实时互通。",
            multi: "自动生成多列对比表、撰写 Related Work、拆解方法公式与找研究空白；每条结论附 [文献# P页码] 点击直跳对应论文。",
            radar: "秒读整个分类或全库多达 120 篇题录与摘要，快速聚类选题、挑选必读论文，并可一键把提及论文拉入多文献深读。",
            general: "不绑定任何论文，随时润色学术英文、中英专业互译、拆解公式代码，点击下方指令会挂载到输入框，填好内容后按 Enter 发送。",
          };
          wel.appendChild(createHtmlEl(doc, "h3", "", titleMap[activeMode] || titleMap.multi));
          wel.appendChild(createHtmlEl(doc, "p", "", subMap[activeMode] || subMap.multi));

          const grid = createHtmlEl(doc, "div", "ms-mp-preset-grid");
          const isDis = streamingNow || state.loadingContext || state.singleLoading || state.radarLoading
            || (activeMode === "multi" && !state.papers.length)
            || (activeMode === "single" && !state.singleItem);
          activePresets.slice(0, 4).forEach((pr, idx) => {
            const pv = presetVisuals[idx % presetVisuals.length];
            const isSelSkill = Boolean(activeSkill && activeSkill.id === (pr.id || pr.label));
            const cardCls = [
              "ms-mp-preset-card",
              isDis ? "is-disabled" : "",
              isSelSkill ? "is-selected" : "",
            ].filter(Boolean).join(" ");
            const card = createHtmlEl(doc, "div", cardCls);
            card.setAttribute("role", "button");
            card.tabIndex = isDis ? -1 : 0;
            const ico = createHtmlEl(doc, "div", `ms-mp-preset-ico ${pv.tone}`);
            ico.appendChild(createSvgIcon(doc, pv.paths, 17, { strokeWidth: 1.9 }));
            const copy = createHtmlEl(doc, "div", "ms-mp-preset-copy");
            copy.appendChild(createHtmlEl(doc, "strong", "", pr.label));
            copy.appendChild(createHtmlEl(doc, "span", "", pr.desc || pr.prompt.slice(0, 46)));
            card.appendChild(ico);
            card.appendChild(copy);
            const trigger = () => {
              if (isDis) return;
              applySkillToComposer(pr, pv);
            };
            card.addEventListener("click", trigger);
            card.addEventListener("keydown", (ev) => {
              if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); trigger(); }
            });
            grid.appendChild(card);
          });
          wel.appendChild(grid);
          msgWrap.appendChild(wel);
        } else {
          const doneAsstIndices = [];
          activeTurns.forEach((t, ti) => {
            if (t.role === "assistant" && !t.pending && t.content) doneAsstIndices.push(ti);
          });
          const lastDoneAsstIdx = doneAsstIndices.length ? doneAsstIndices[doneAsstIndices.length - 1] : -1;

          activeTurns.forEach((turn, turnIdx) => {
            if (turn.role === "user") {
              const uBox = createHtmlEl(doc, "div", "ms-mp-user-msg");
              const hasMeta = Boolean(turn.skillLabel || turn.imageDataUrl || (Array.isArray(turn.extraBadges) && turn.extraBadges.length));
              if (hasMeta) {
                const mRow = createHtmlEl(doc, "div", "ms-mp-user-meta");
                if (turn.skillLabel) {
                  const sb = createHtmlEl(doc, "span", "ms-mp-user-skill-badge");
                  sb.appendChild(createSvgIcon(doc, [{ d: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" }], 11, { strokeWidth: 2 }));
                  sb.appendChild(doc.createTextNode(turn.skillLabel));
                  mRow.appendChild(sb);
                }
                if (turn.imageDataUrl) {
                  const uImg = createHtmlEl(doc, "img", "ms-mp-img-thumb");
                  uImg.src = turn.imageDataUrl;
                  uImg.alt = turn.imageLabel || "附图";
                  bindInteractiveImageThumb(uImg, doc, hostWin, () => ({
                    dataUrl: turn.imageDataUrl,
                    label: turn.imageLabel || "附图预览",
                    sizeKb: turn.imageSizeKb || 0,
                  }));
                  mRow.appendChild(uImg);
                }
                for (const bTxt of turn.extraBadges || []) {
                  mRow.appendChild(createHtmlEl(doc, "span", "ms-mp-user-badge", `+ ${bTxt}`));
                }
                uBox.appendChild(mRow);
              }
              if (!turn.skillLabel || (turn.content && turn.content !== turn.skillLabel)) {
                uBox.appendChild(createHtmlEl(doc, "div", "", turn.content));
              }
              msgWrap.appendChild(uBox);
              return;
            }
            const aEl = createHtmlEl(doc, "div", "ms-mp-ai-msg");
            const aHead = createHtmlEl(doc, "div", "ms-mp-ai-head");
            aHead.appendChild(createMingSeekLogoSvg(doc, 16));
            const headNames = { single: "明识 AI 单篇研读", multi: "明识 AI 多文献综述", radar: "明识 AI 分类快筛", general: "明识 AI 通用助手" };
            aHead.appendChild(createHtmlEl(doc, "span", "", headNames[activeMode] || "明识 AI"));
            if (turn.templateName) aHead.appendChild(createHtmlEl(doc, "span", "ms-mp-ai-sub", `· 模板：${turn.templateName}`));
            if (turn.scopeLabel && activeMode === "single") aHead.appendChild(createHtmlEl(doc, "span", "ms-mp-ai-sub", `· ${turn.scopeLabel}`));
            if (turn.visionUsed) aHead.appendChild(createHtmlEl(doc, "span", "ms-mp-ai-sub", "· 视觉识图"));
            if (turn.model) aHead.appendChild(createHtmlEl(doc, "span", "ms-mp-ai-sub", `· ${turn.model}`));
            aEl.appendChild(aHead);

            if (turn.reasoning) {
              const isLive = Boolean(turn.pending && !turn.content);
              const isOpen = Boolean(turn.reasoningOpen);
              const tBox = createHtmlEl(doc, "div", isOpen ? "ms-mp-think is-open" : "ms-mp-think");
              if (isLive) tBox.dataset.msLiveMpThink = "1";
              const tHead = createHtmlEl(doc, "button", "ms-mp-think-head");
              tHead.type = "button";
              const secVal = turn.reasoningDurationMs > 0 ? Math.max(0.1, turn.reasoningDurationMs / 1000).toFixed(1) : "";
              const lbl = isLive ? (secVal ? `深度思考中… ${secVal}s` : "深度思考中…") : (secVal ? `已深度思考 ${secVal}s` : "已深度思考");
              const lblEl = createHtmlEl(doc, "span", "ms-mp-think-lbl", `${lbl} ${isOpen ? "▾" : "▸"}`);
              tHead.appendChild(lblEl);
              const tBody = createHtmlEl(doc, "div", "ms-mp-think-body", turn.reasoning);
              bindThinkBodySmartScroll(tBody);
              tHead.addEventListener("click", () => {
                turn.reasoningOpen = !turn.reasoningOpen;
                turn.reasoningUserToggled = true;
                tBox.className = turn.reasoningOpen ? "ms-mp-think is-open" : "ms-mp-think";
                const curSec = turn.reasoningDurationMs > 0 ? Math.max(0.1, turn.reasoningDurationMs / 1000).toFixed(1) : "";
                const curLive = Boolean(turn.pending && !turn.content);
                const curLbl = curLive ? (curSec ? `深度思考中… ${curSec}s` : "深度思考中…") : (curSec ? `已深度思考 ${curSec}s` : "已深度思考");
                lblEl.textContent = `${curLbl} ${turn.reasoningOpen ? "▾" : "▸"}`;
                if (curLive) syncThinkBodyScroll(tBody, turn.reasoningOpen);
              });
              tBox.appendChild(tHead);
              tBox.appendChild(tBody);
              aEl.appendChild(tBox);
            }

            if (turn.content || !turn.reasoning) {
              const bodyEl = createHtmlEl(doc, "div", "ms-mp-ai-body");
              if (turn.pending) bodyEl.dataset.msLiveMpBody = "1";
              const rawText = turn.content || (turn.pending ? "正在分析思考…" : "");
              const normText = copilotMod && typeof copilotMod.normalizeBareMathInText === "function"
                ? copilotMod.normalizeBareMathInText(rawText)
                : rawText;
              renderMarkdownToElement(doc, bodyEl, normText, copilotMod, {
                onCiteClick: activeMode === "single" && state.singleItem
                  ? (pNum) => { void this.navigateToPaperPage(state.singleItem, pNum, hostWin); }
                  : null,
                onPaperCiteClick: (activeMode === "multi" || activeMode === "radar")
                  ? (pIdx, pPage) => { void this._jumpToMultiPaperCitation(state, pIdx, pPage, hostWin); }
                  : null,
              });
              aEl.appendChild(bodyEl);
            }

            if (!turn.pending && turn.content) {
              const acts = createHtmlEl(doc, "div", "ms-mp-acts");

              const cpBtn = createHtmlEl(doc, "button", "ms-mp-msg-btn");
              cpBtn.type = "button";
              cpBtn.dataset.msAct = "copy-turn";
              cpBtn.title = "复制本条回答（Markdown）";
              cpBtn.appendChild(createSvgIcon(doc, [
                { tag: "rect", x: 9, y: 9, width: 13, height: 13, rx: 2 },
                { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" },
              ], 13));
              const cpLbl = createHtmlEl(doc, "span", "", "复制");
              cpBtn.appendChild(cpLbl);
              cpBtn.addEventListener("click", () => {
                const ok = this._copyTextToClipboard(copilotMod ? copilotMod.formatCitationsPlain(turn.content) : turn.content, hostWin);
                cpLbl.textContent = ok ? "已复制 ✓" : "失败";
                if (ok) cpBtn.classList.add("is-done");
              });
              acts.appendChild(cpBtn);

              const isTplSaved = Boolean(turn.savedTemplateNote);
              const saveBtn = createHtmlEl(doc, "button", isTplSaved ? "ms-mp-msg-btn is-done" : "ms-mp-msg-btn");
              saveBtn.type = "button";
              saveBtn.dataset.msAct = "save-turn";
              saveBtn.disabled = streamingNow;
              saveBtn.title = activeMode === "single" ? "将本条问答存为 Zotero 子笔记" : "将本条回答存为 Zotero 笔记（含文献直跳链接）";
              saveBtn.appendChild(createSvgIcon(doc, [
                { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" },
                { d: "M14 2v6h6M12 18v-6M9 15h6" },
              ], 13));
              const saveLbl = createHtmlEl(doc, "span", "", isTplSaved ? "已存精读笔记 ✓" : (turn.templateName ? "存为精读笔记" : "存笔记"));
              saveBtn.appendChild(saveLbl);
              saveBtn.addEventListener("click", async () => {
                saveBtn.disabled = true;
                try {
                  if (activeMode === "single" && turn.templateName && state.singleItem) {
                    const sessCur = this._getCopilotSession(state.singleCanonicalKey);
                    await this.saveTemplateMarkdownAsNote(state.singleItem, {
                      title: (sessCur && sessCur.contextInfo && sessCur.contextInfo.title) || "",
                      templateName: turn.templateName,
                      modeLabel: (sessCur && sessCur.contextInfo && sessCur.contextInfo.modeLabel) || "本地全文",
                      markdown: turn.content,
                    });
                    turn.savedTemplateNote = true;
                    this._persistPaperHistory(state.singleCanonicalKey, sessCur);
                    saveLbl.textContent = "已存精读笔记 ✓";
                    saveBtn.classList.add("is-done");
                  } else {
                    const pair = [];
                    if (turnIdx > 0 && activeTurns[turnIdx - 1] && activeTurns[turnIdx - 1].role === "user") {
                      pair.push(activeTurns[turnIdx - 1]);
                    }
                    pair.push(turn);
                    await this.saveMultiPaperReviewAsNote(state, hostWin, { turnsOverride: pair });
                    saveLbl.textContent = "已存 ✓";
                    saveBtn.classList.add("is-done");
                  }
                } catch (err) {
                  setModeError(activeMode, (err && err.message) || "保存笔记失败");
                  render();
                } finally {
                  saveBtn.disabled = false;
                }
              });
              acts.appendChild(saveBtn);

              // PDF write-back annotation button for selection-anchored answers in Single mode!
              if (
                activeMode === "single"
                && state.singleItem
                && turn.anchorSnippet
                && turn.anchorSnippet.annotation
                && turn.anchorSnippet.annotation.position
                && Array.isArray(turn.anchorSnippet.annotation.position.rects)
                && turn.anchorSnippet.annotation.position.rects.length
              ) {
                if (turn.savedAnnotationKey && !this._isSavedAnnotationAlive(turn)) {
                  turn.savedAnnotationKey = "";
                  turn.savedAnnotationItemID = null;
                  turn.savedAnnotationPage = 0;
                }
                const isAlive = Boolean(turn.savedAnnotationKey);
                const annPage = turn.savedAnnotationPage || (turn.anchorSnippet.pageIndex >= 0 ? turn.anchorSnippet.pageIndex + 1 : 0);
                const annBtn = createHtmlEl(doc, "button", isAlive ? "ms-mp-msg-btn is-done" : "ms-mp-msg-btn");
                annBtn.type = "button";
                annBtn.dataset.msAct = "write-back-ann";
                annBtn.title = isAlive ? "点击定位到 PDF 中该条高亮批注" : "将该条 AI 解析直接标回 PDF 原文高亮批注";
                annBtn.appendChild(createSvgIcon(doc, [
                  { d: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" },
                ], 13));
                const annLbl = createHtmlEl(doc, "span", "", isAlive ? `已标回${annPage ? ` P${annPage}` : ""} ✓` : "标回原文");
                annBtn.appendChild(annLbl);
                annBtn.addEventListener("click", async () => {
                  if (turn.savedAnnotationKey && this._isSavedAnnotationAlive(turn)) {
                    void this.navigateToPaperPage(state.singleItem, annPage || 1, hostWin, {
                      annotationKey: turn.savedAnnotationKey,
                      attachmentID: turn.savedAnnotationAttachmentID || turn.anchorSnippet.attachmentID,
                    });
                    return;
                  }
                  annBtn.disabled = true;
                  try {
                    const prevQ = (turnIdx > 0 && activeTurns[turnIdx - 1] && activeTurns[turnIdx - 1].role === "user")
                      ? activeTurns[turnIdx - 1].content : "";
                    const saved = await this.saveReplyAsPdfAnnotation({
                      snippet: turn.anchorSnippet,
                      question: prevQ,
                      answerMarkdown: turn.content,
                      canonicalItem: state.singleItem,
                    });
                    turn.savedAnnotationKey = saved.key;
                    turn.savedAnnotationItemID = saved.itemID;
                    turn.savedAnnotationLibraryID = saved.libraryID;
                    turn.savedAnnotationPage = saved.pageNumber;
                    turn.savedAnnotationAttachmentID = saved.attachmentID;
                    const sessCur = this._getCopilotSession(state.singleCanonicalKey);
                    this._persistPaperHistory(state.singleCanonicalKey, sessCur);
                    annBtn.classList.add("is-done");
                    annLbl.textContent = `已标回 P${saved.pageNumber} ✓`;
                  } catch (err) {
                    setModeError("single", (err && err.message) || "标回原文失败");
                    render();
                  } finally {
                    annBtn.disabled = false;
                  }
                });
                acts.appendChild(annBtn);
              }

              if (doneAsstIndices.length >= 2 && turnIdx === lastDoneAsstIdx) {
                const saveAllBtn = createHtmlEl(doc, "button", "ms-mp-msg-btn");
                saveAllBtn.type = "button";
                saveAllBtn.dataset.msAct = "save-all";
                saveAllBtn.disabled = streamingNow;
                saveAllBtn.title = "将本次全部多轮对话合并存为一条 Zotero 笔记";
                saveAllBtn.appendChild(createSvgIcon(doc, [
                  { d: "M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" },
                  { d: "M17 21v-8H7v8M7 3v5h8" },
                ], 13));
                const saLbl = createHtmlEl(doc, "span", "", "存全篇");
                saveAllBtn.appendChild(saLbl);
                saveAllBtn.addEventListener("click", async () => {
                  saveAllBtn.disabled = true;
                  try {
                    await this.saveMultiPaperReviewAsNote(state, hostWin);
                    saLbl.textContent = "已存全篇 ✓";
                    saveAllBtn.classList.add("is-done");
                  } catch (err) {
                    setModeError(activeMode, (err && err.message) || "保存笔记失败");
                    render();
                  } finally {
                    saveAllBtn.disabled = false;
                  }
                });
                acts.appendChild(saveAllBtn);
              }

              // Killer Radar workflow: one-click promote cited papers straight into deep Multi-Paper comparison!
              if (activeMode === "radar" && state.radarPapers.length && copilotMod && typeof copilotMod.extractCitedPaperIndices === "function") {
                const citedIdx = copilotMod.extractCitedPaperIndices(turn.content, state.radarPapers.length).slice(0, maxItems);
                if (citedIdx.length >= 1) {
                  const promoBtn = createHtmlEl(doc, "button", "ms-mp-promote-btn", `✨ 将提及的 ${citedIdx.length} 篇拉入多文献深读`);
                  promoBtn.type = "button";
                  promoBtn.addEventListener("click", async () => {
                    const chosenItems = citedIdx
                      .map((idx1) => state.radarPapers[idx1 - 1])
                      .filter(Boolean)
                      .map((r) => r.canonicalItem || (r.itemID && Zotero.Items ? Zotero.Items.get(r.itemID) : null))
                      .filter(Boolean);
                    if (!chosenItems.length) return;
                    await this.openMultiPaperStudioForItems(chosenItems, hostWin, { contextMode: "multi" });
                  });
                  acts.appendChild(promoBtn);
                }
              }
              aEl.appendChild(acts);
            }
            msgWrap.appendChild(aEl);
          });
          if (activeError) {
            msgWrap.appendChild(buildErrorBanner());
          }
        }
        root.appendChild(msgWrap);

        // 4. Bottom Dock: Active Attachments Only + Unified ChatGPT/Gemini Rounded Composer (v0.6.5)
        const dock = createHtmlEl(doc, "div", "ms-mp-dock");

        const hasPaperCaps = activeMode === "single" || activeMode === "multi";
        let annCnt = 0;
        let noteCnt = 0;
        if (hasPaperCaps) {
          const capItems = activeMode === "single"
            ? (state.singleItem ? [{ canonicalItem: state.singleItem }] : [])
            : state.papers;
          annCnt = capItems.length ? this._collectAnnotationsForItems(capItems).length : 0;
          noteCnt = capItems.length ? this._collectChildNotesForItems(capItems).length : 0;
        }

        // Hidden file input for image upload
        const fileIn = createHtmlEl(doc, "input");
        fileIn.type = "file";
        fileIn.accept = "image/png,image/jpeg,image/webp";
        fileIn.style.display = "none";
        fileIn.addEventListener("change", async () => {
          const f = fileIn.files && fileIn.files[0];
          fileIn.value = "";
          if (!f) return;
          try {
            state.attachedImage = await this._encodeImageBlobToAttachment(f, { hostWin, source: "upload", label: f.name || "上传截图" });
            setModeError(activeMode, "");
          } catch (err) {
            setModeError(activeMode, (err && err.message) || "读取图片失败");
          }
          render();
        });
        dock.appendChild(fileIn);

        const singleSessForSnip = (activeMode === "single" && state.singleCanonicalKey)
          ? this._getCopilotSession(state.singleCanonicalKey) : null;
        const singleSnippets = (singleSessForSnip && Array.isArray(singleSessForSnip.selectedSnippets))
          ? singleSessForSnip.selectedSnippets : [];

        // Render attached pills ONLY when user actually enabled/attached something!
        const hasAnyActiveCap = Boolean(
          singleSnippets.length > 0
          || (hasPaperCaps && (state.includeAnnotations || state.includeNotes))
          || state.clipboardText
          || (state.attachedImage && state.attachedImage.dataUrl)
        );
        if (hasAnyActiveCap) {
          const attRow = createHtmlEl(doc, "div", "ms-mp-attached-row");
          singleSnippets.forEach((snip, sIdx) => {
            const pNum = snip.pageIndex >= 0
              ? snip.pageIndex + 1
              : (snip.annotation && snip.annotation.position && Number.isInteger(snip.annotation.position.pageIndex)
                ? snip.annotation.position.pageIndex + 1
                : (parseInt(String(snip.pageLabel || ""), 10) || 0));
            const pLbl = pNum > 0 ? `P${pNum} ` : "";
            const preview = String(snip.text || "").replace(/\s+/g, " ").slice(0, 18);
            const canJump = Boolean(state.singleItem && (pNum > 0 || (snip.annotation && snip.annotation.position)));
            const sp = createHtmlEl(doc, "div", canJump ? "ms-mp-attached-pill is-jumpable" : "ms-mp-attached-pill");
            sp.title = canJump
              ? `点击跳转到第 ${pNum || 1} 页并高亮定位\n${snip.text || ""}`
              : (snip.text || "");
            sp.appendChild(createHtmlEl(doc, "span", "", `📌 ${pLbl}${preview}${String(snip.text || "").length > 18 ? "…" : ""}`));
            if (canJump) {
              sp.addEventListener("click", (ev) => {
                if (ev && ev.target && typeof ev.target.closest === "function" && ev.target.closest(".ms-mp-chip-x")) return;
                ev.preventDefault();
                ev.stopPropagation();
                void this._jumpToCollectedSnippet(state.singleItem, singleSessForSnip, snip, hostWin);
              });
            }
            const sx = createHtmlEl(doc, "button", "ms-mp-chip-x", "×");
            sx.type = "button";
            sx.title = "移除该条划选引用";
            sx.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              singleSessForSnip.selectedSnippets = singleSnippets.filter((_, j) => j !== sIdx);
              singleSessForSnip.selectedText = copilotMod && typeof copilotMod.formatSelectedSnippetsForPrompt === "function"
                ? copilotMod.formatSelectedSnippetsForPrompt(singleSessForSnip.selectedSnippets)
                : "";
              if (state.singleItem) this._syncQuoteHighlightsForSession(state.singleItem, singleSessForSnip);
              render();
            });
            sp.appendChild(sx);
            attRow.appendChild(sp);
          });
          if (hasPaperCaps && state.includeAnnotations) {
            const p = createHtmlEl(doc, "div", "ms-mp-attached-pill");
            p.appendChild(createHtmlEl(doc, "span", "", annCnt ? `高亮批注 (${annCnt})` : "高亮批注"));
            const x = createHtmlEl(doc, "button", "ms-mp-chip-x", "×");
            x.type = "button";
            x.title = "取消附带高亮批注";
            x.addEventListener("click", () => { state.includeAnnotations = false; render(); });
            p.appendChild(x);
            attRow.appendChild(p);
          }
          if (hasPaperCaps && state.includeNotes) {
            const p = createHtmlEl(doc, "div", "ms-mp-attached-pill");
            p.appendChild(createHtmlEl(doc, "span", "", noteCnt ? `子笔记 (${noteCnt})` : "子笔记"));
            const x = createHtmlEl(doc, "button", "ms-mp-chip-x", "×");
            x.type = "button";
            x.title = "取消附带子笔记";
            x.addEventListener("click", () => { state.includeNotes = false; render(); });
            p.appendChild(x);
            attRow.appendChild(p);
          }
          if (state.clipboardText) {
            const p = createHtmlEl(doc, "div", "ms-mp-attached-pill is-green");
            p.title = state.clipboardText.slice(0, 300);
            p.appendChild(createHtmlEl(doc, "span", "", `剪贴板 · ${state.clipboardText.length}字`));
            const x = createHtmlEl(doc, "button", "ms-mp-chip-x", "×");
            x.type = "button";
            x.title = "移除附带的剪贴板文本";
            x.addEventListener("click", () => { state.clipboardText = ""; render(); });
            p.appendChild(x);
            attRow.appendChild(p);
          }
          if (state.attachedImage && state.attachedImage.dataUrl) {
            const tile = createHtmlEl(doc, "div", "ms-mp-img-tile");
            const th = createHtmlEl(doc, "img", "ms-mp-img-thumb");
            th.src = state.attachedImage.dataUrl;
            th.alt = state.attachedImage.label || "附图";
            bindInteractiveImageThumb(th, doc, hostWin, () => state.attachedImage);
            const rmI = createHtmlEl(doc, "button", "ms-mp-img-rm", "×");
            rmI.type = "button";
            rmI.addEventListener("click", (ev) => {
              ev.stopPropagation();
              state.attachedImage = null;
              render();
            });
            tile.appendChild(th);
            tile.appendChild(rmI);
            attRow.appendChild(tile);
          }
          dock.appendChild(attRow);
        }

        const box = createHtmlEl(doc, "div", "ms-mp-input-box");

        // Active Skill Pill inside the composer (like Claude / Cursor / ChatGPT skill chips)
        if (activeSkill) {
          const sRow = createHtmlEl(doc, "div", "ms-mp-skill-row");
          const sPill = createHtmlEl(doc, "div", "ms-mp-skill-pill");
          sPill.dataset.msActiveSkill = activeSkill.id || activeSkill.label;
          sPill.title = activeSkill.desc || activeSkill.label;
          const sIco = createHtmlEl(doc, "span", "ms-mp-skill-ico");
          sIco.appendChild(createSvgIcon(doc, activeSkill.paths && activeSkill.paths.length
            ? activeSkill.paths
            : [{ d: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" }], 13, { strokeWidth: 2 }));
          sPill.appendChild(sIco);
          sPill.appendChild(createHtmlEl(doc, "span", "ms-mp-skill-name", activeSkill.label));
          const sRm = createHtmlEl(doc, "button", "ms-mp-skill-x", "×");
          sRm.type = "button";
          sRm.title = "移除当前快捷指令（输入框为空时按 Backspace 也可移除）";
          sRm.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (state.modeSkills) state.modeSkills[activeMode] = null;
            render();
            focusStudioTextarea();
          });
          sPill.appendChild(sRm);
          sRow.appendChild(sPill);
          sRow.appendChild(createHtmlEl(
            doc,
            "span",
            "ms-mp-skill-hint ms-mp-narrow-hide",
            activeMode === "general" ? "输入或粘贴文本后按 Enter 发送" : "可补充具体要求，或直接 Enter 执行"
          ));
          box.appendChild(sRow);
        }

        const ta = createHtmlEl(doc, "textarea", "ms-mp-textarea");
        const phMap = {
          single: "就这篇论文提问（无需打开 PDF），Enter 发送，Shift+Enter 换行…",
          multi: "向这批文献综合提问，Enter 发送，Shift+Enter 换行…",
          radar: "快速检索、聚类或挑选最相关论文，Enter 发送…",
          general: "输入问题、润色或互译文本，Ctrl+V 可直接粘贴截图…",
        };
        ta.placeholder = activeSkill
          ? (activeMode === "general"
            ? `已启用「${activeSkill.label}」，请在此输入或粘贴要处理的内容…（Enter 发送）`
            : `已启用「${activeSkill.label}」，可补充侧重点或要求，或直接按 Enter 执行…`)
          : (phMap[activeMode] || phMap.multi);
        ta.dataset.msDraftMode = activeMode;
        ta.value = draftVal;
        ta.disabled = streamingNow;

        const syncTextareaHeight = () => {
          if (!ta || !ta.isConnected) return;
          const hostH = Number(hostWin.innerHeight) || 800;
          const studioH = state.viewMode === "float" ? (state.floatRect.height || 580) : hostH;
          const maxH = Math.max(120, Math.min(240, Math.round(studioH * 0.34)));
          const minH = 52;
          ta.style.maxHeight = `${maxH}px`;
          ta.style.height = "auto";
          const needed = Math.max(minH, ta.scrollHeight || minH);
          const clamped = Math.min(maxH, needed);
          ta.style.height = `${clamped}px`;
          ta.style.overflowY = needed > maxH ? "auto" : "hidden";
        };

        // Ctrl+V screenshot paste + text paste auto-grow right inside workspace composer!
        ta.addEventListener("paste", async (ev) => {
          const cd = ev && ev.clipboardData;
          if (cd && cd.items) {
            for (const it of [...cd.items]) {
              if (it && it.kind === "file" && String(it.type || "").startsWith("image/")) {
                const blob = it.getAsFile();
                if (blob) {
                  ev.preventDefault();
                  try {
                    state.attachedImage = await this._encodeImageBlobToAttachment(blob, { hostWin, source: "paste", label: "剪贴板截图" });
                    setModeError(activeMode, "");
                  } catch (err) {
                    setModeError(activeMode, (err && err.message) || "粘贴图片失败");
                  }
                  render();
                  return;
                }
              }
            }
          }
          const stFn = getWinGlobal("setTimeout", hostWin);
          if (stFn) stFn(() => { syncTextareaHeight(); syncSend(); }, 0);
        });

        const cBar = createHtmlEl(doc, "div", "ms-mp-composer-bar");
        const cLeft = createHtmlEl(doc, "div", "ms-mp-composer-left");

        // '+' Context Attachment Popover Menu
        const attWrap = createHtmlEl(doc, "div", "ms-mp-menu-wrap");
        const attBtnCls = [
          "ms-mp-cbtn",
          "ms-mp-menu-trigger",
          state.openMenu === "attach" ? "is-open" : "",
          hasAnyActiveCap ? "has-active" : "",
        ].filter(Boolean).join(" ");
        const attBtn = createHtmlEl(doc, "button", attBtnCls);
        attBtn.type = "button";
        attBtn.dataset.msAct = "attach-menu";
        attBtn.disabled = streamingNow;
        attBtn.title = "附加上下文（高亮批注 / 子笔记 / 拉框截图 / 贴图）";
        attBtn.appendChild(createSvgIcon(doc, [{ d: "M12 5v14M5 12h14" }], 16, { strokeWidth: 2 }));
        if (hasAnyActiveCap) attBtn.appendChild(createHtmlEl(doc, "span", "ms-mp-cbtn-dot"));
        attBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          state.historyOpen = false;
          state.openMenu = state.openMenu === "attach" ? "" : "attach";
          render();
        });
        attWrap.appendChild(attBtn);

        if (state.openMenu === "attach") {
          const pop = createHtmlEl(doc, "div", "ms-mp-popover is-up");
          pop.dataset.msMenu = "attach";
          pop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-hdr", "附加上下文"));

          if (hasPaperCaps) {
            const annItem = createHtmlEl(doc, "button", state.includeAnnotations ? "ms-mp-menu-item is-selected" : "ms-mp-menu-item");
            annItem.type = "button";
            annItem.dataset.msAttachOpt = "annotations";
            const aIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
            aIco.appendChild(createSvgIcon(doc, [{ d: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" }], 14));
            const aCopy = createHtmlEl(doc, "div", "ms-mp-menu-copy");
            aCopy.appendChild(createHtmlEl(doc, "strong", "", annCnt ? `高亮批注 (${annCnt})` : "高亮批注"));
            aCopy.appendChild(createHtmlEl(doc, "span", "", "附带 PDF 高亮与批注评论"));
            annItem.appendChild(aIco);
            annItem.appendChild(aCopy);
            if (state.includeAnnotations) annItem.appendChild(createHtmlEl(doc, "span", "ms-mp-menu-tail", "✓"));
            annItem.addEventListener("click", (ev) => {
              ev.stopPropagation();
              state.includeAnnotations = !state.includeAnnotations;
              state.openMenu = "";
              render();
            });
            pop.appendChild(annItem);

            const noteItem = createHtmlEl(doc, "button", state.includeNotes ? "ms-mp-menu-item is-selected" : "ms-mp-menu-item");
            noteItem.type = "button";
            noteItem.dataset.msAttachOpt = "notes";
            const nIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
            nIco.appendChild(createSvgIcon(doc, [
              { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" },
              { d: "M14 2v6h6M8 13h8M8 17h5" },
            ], 14));
            const nCopy = createHtmlEl(doc, "div", "ms-mp-menu-copy");
            nCopy.appendChild(createHtmlEl(doc, "strong", "", noteCnt ? `子笔记 (${noteCnt})` : "子笔记"));
            nCopy.appendChild(createHtmlEl(doc, "span", "", "附带已撰写的 Zotero 笔记"));
            noteItem.appendChild(nIco);
            noteItem.appendChild(nCopy);
            if (state.includeNotes) noteItem.appendChild(createHtmlEl(doc, "span", "ms-mp-menu-tail", "✓"));
            noteItem.addEventListener("click", (ev) => {
              ev.stopPropagation();
              state.includeNotes = !state.includeNotes;
              state.openMenu = "";
              render();
            });
            pop.appendChild(noteItem);
            pop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-sep"));
          }

          if (activeMode === "single" && state.singleItem) {
            const cropRegionItem = createHtmlEl(doc, "button", "ms-mp-menu-item");
            cropRegionItem.type = "button";
            cropRegionItem.dataset.msAttachOpt = "capture-region";
            const crIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
            crIco.appendChild(createSvgIcon(doc, [
              { d: "M4 8V5a1 1 0 0 1 1-1h3" },
              { d: "M16 4h3a1 1 0 0 1 1 1v3" },
              { d: "M20 16v3a1 1 0 0 1-1 1h-3" },
              { d: "M8 20H5a1 1 0 0 1-1-1v-3" },
              { tag: "rect", x: 8, y: 8, width: 8, height: 8, rx: 1.5 },
            ], 14));
            const crCopy = createHtmlEl(doc, "div", "ms-mp-menu-copy");
            crCopy.appendChild(createHtmlEl(doc, "strong", "", "拉框截图问图表 / 公式"));
            crCopy.appendChild(createHtmlEl(doc, "span", "", "在 PDF 上框选任意区域直接识图解读"));
            cropRegionItem.appendChild(crIco);
            cropRegionItem.appendChild(crCopy);
            cropRegionItem.addEventListener("click", (ev) => {
              ev.stopPropagation();
              state.openMenu = "";
              render();
              void this.startPdfRegionScreenshotForItem(state.singleItem, hostWin);
            });
            pop.appendChild(cropRegionItem);
          }

          const imgItem = createHtmlEl(doc, "button", state.attachedImage ? "ms-mp-menu-item is-selected" : "ms-mp-menu-item");
          imgItem.type = "button";
          imgItem.dataset.msAttachOpt = "image";
          const iIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
          iIco.appendChild(createSvgIcon(doc, [
            { tag: "rect", x: 3, y: 3, width: 18, height: 18, rx: 2 },
            { tag: "circle", cx: 8.5, cy: 8.5, r: 1.5 },
            { d: "M21 15l-5-5L5 21" },
          ], 14));
          const iCopy = createHtmlEl(doc, "div", "ms-mp-menu-copy");
          iCopy.appendChild(createHtmlEl(doc, "strong", "", state.attachedImage ? "更换图片 / 截图" : "上传图片 / 截图"));
          iCopy.appendChild(createHtmlEl(doc, "span", "", "或在输入框直接按 Ctrl+V 粘贴"));
          imgItem.appendChild(iIco);
          imgItem.appendChild(iCopy);
          if (state.attachedImage) imgItem.appendChild(createHtmlEl(doc, "span", "ms-mp-menu-tail", "✓"));
          imgItem.addEventListener("click", (ev) => {
            ev.stopPropagation();
            state.openMenu = "";
            render();
            fileIn.click();
          });
          pop.appendChild(imgItem);
          attWrap.appendChild(pop);
        }
        cLeft.appendChild(attWrap);

        // '✨' Quick Presets Popover Menu -> attaches as Skill Pill into composer (never auto-sends!)
        if (activePresets.length > 0) {
          const prWrap = createHtmlEl(doc, "div", "ms-mp-menu-wrap");
          const prBtnCls = [
            "ms-mp-cbtn",
            "ms-mp-menu-trigger",
            state.openMenu === "presets" ? "is-open" : "",
            activeSkill ? "has-active" : "",
          ].filter(Boolean).join(" ");
          const prBtn = createHtmlEl(doc, "button", prBtnCls);
          prBtn.type = "button";
          prBtn.dataset.msAct = "preset-menu";
          const presetReady = !streamingNow && !state.loadingContext && !state.singleLoading && !state.radarLoading
            && !(activeMode === "multi" && !state.papers.length)
            && !(activeMode === "single" && !state.singleItem);
          prBtn.disabled = !presetReady;
          prBtn.title = activeSkill ? `快捷指令（已启用：${activeSkill.label}）` : "选择快捷指令（挂载到输入框后按需补充内容再发送）";
          prBtn.appendChild(createSvgIcon(doc, [
            { d: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" },
            { d: "M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" },
          ], 15));
          if (activeSkill) prBtn.appendChild(createHtmlEl(doc, "span", "ms-mp-cbtn-dot"));
          prBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            state.historyOpen = false;
            state.openMenu = state.openMenu === "presets" ? "" : "presets";
            render();
          });
          prWrap.appendChild(prBtn);

          if (state.openMenu === "presets") {
            const pop = createHtmlEl(doc, "div", "ms-mp-popover is-up");
            pop.dataset.msMenu = "presets";
            pop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-hdr", "快捷指令（点击加入输入框）"));
            activePresets.forEach((pr, idx) => {
              const pv = presetVisuals[idx % presetVisuals.length];
              const isSel = Boolean(activeSkill && activeSkill.id === (pr.id || pr.label));
              const pItem = createHtmlEl(doc, "button", isSel ? "ms-mp-menu-item is-selected" : "ms-mp-menu-item");
              pItem.type = "button";
              pItem.dataset.msPresetId = pr.id || String(idx);
              const ico = createHtmlEl(doc, "span", "ms-mp-menu-ico");
              ico.appendChild(createSvgIcon(doc, pv.paths, 14));
              const cp = createHtmlEl(doc, "div", "ms-mp-menu-copy");
              cp.appendChild(createHtmlEl(doc, "strong", "", pr.label));
              if (pr.desc) cp.appendChild(createHtmlEl(doc, "span", "", pr.desc));
              pItem.appendChild(ico);
              pItem.appendChild(cp);
              if (isSel) pItem.appendChild(createHtmlEl(doc, "span", "ms-mp-menu-tail", "✓"));
              pItem.addEventListener("click", (ev) => {
                ev.stopPropagation();
                void applySkillToComposer(pr, pv);
              });
              pop.appendChild(pItem);
            });
            if (activeMode === "single") {
              pop.appendChild(createHtmlEl(doc, "div", "ms-mp-menu-sep"));
              const tplItem = createHtmlEl(doc, "button", "ms-mp-menu-item");
              tplItem.type = "button";
              tplItem.dataset.msAct = "open-templates";
              const tIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
              tIco.appendChild(createSvgIcon(doc, [
                { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" },
                { d: "M14 2v6h6M8 13h8M8 17h5M8 9h2" },
              ], 14));
              const tCp = createHtmlEl(doc, "div", "ms-mp-menu-copy");
              tCp.appendChild(createHtmlEl(doc, "strong", "", "AI 模板填充精读笔记…"));
              tCp.appendChild(createHtmlEl(doc, "span", "", "BMRC / 公式拆解 / 审稿评价 / 自定义"));
              tplItem.appendChild(tIco);
              tplItem.appendChild(tCp);
              tplItem.addEventListener("click", (ev) => {
                ev.stopPropagation();
                state.openMenu = "";
                state.studioDrawer = "templates";
                render();
              });
              pop.appendChild(tplItem);

              const mgrItem = createHtmlEl(doc, "button", "ms-mp-menu-item");
              mgrItem.type = "button";
              mgrItem.dataset.msAct = "manage-prompts";
              const mIco = createHtmlEl(doc, "span", "ms-mp-menu-ico");
              mIco.appendChild(createSvgIcon(doc, [
                { tag: "circle", cx: 12, cy: 12, r: 3 },
                { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" },
              ], 14));
              const mCp = createHtmlEl(doc, "div", "ms-mp-menu-copy");
              mCp.appendChild(createHtmlEl(doc, "strong", "", "管理自定义快捷指令…"));
              mCp.appendChild(createHtmlEl(doc, "span", "", "新建、编辑、排序或删除指令"));
              mgrItem.appendChild(mIco);
              mgrItem.appendChild(mCp);
              mgrItem.addEventListener("click", (ev) => {
                ev.stopPropagation();
                state.openMenu = "";
                state.studioDrawer = "prompts";
                render();
              });
              pop.appendChild(mgrItem);
            }
            prWrap.appendChild(pop);
          }
          cLeft.appendChild(prWrap);
        }

        const sendBtn = createHtmlEl(doc, "button", streamingNow ? "ms-mp-send is-stop" : "ms-mp-send");
        sendBtn.type = "button";
        sendBtn.title = streamingNow ? "停止生成" : "发送（Enter）";
        sendBtn.appendChild(createSvgIcon(doc, streamingNow
          ? [{ tag: "rect", x: 7, y: 7, width: 10, height: 10, rx: 1.5, fill: "currentColor" }]
          : [{ d: "M12 19V5M5 12l7-7 7 7" }], 14, { strokeWidth: 2.2 }));

        const syncSend = () => {
          const hasUserPayload = Boolean(ta.value.trim() || state.attachedImage || state.clipboardText || singleSnippets.length > 0);
          const canRunSkillAlone = Boolean(activeSkill && activeMode !== "general");
          const canSendPayload = hasUserPayload || canRunSkillAlone;
          const ready = (activeMode === "general")
            || (activeMode === "single" && Boolean(state.singleItem) && !state.singleLoading)
            || (activeMode === "multi" && state.papers.length > 0 && !state.loadingContext)
            || (activeMode === "radar" && !state.radarLoading);
          sendBtn.disabled = !streamingNow && (!canSendPayload || !ready);
        };
        const fireSend = () => {
          if (streamingNow) {
            if (activeMode === "single") {
              if (state.singleCanonicalKey) {
                const sess = this._copilotSessions.get(state.singleCanonicalKey);
                if (sess && sess.abortController) { try { sess.abortController.abort(); } catch {} }
              }
            } else if (state.modeAborts && state.modeAborts[activeMode]) {
              try { state.modeAborts[activeMode].abort(); } catch {}
            }
            return;
          }
          const rawUserText = ta.value.trim();
          const skill = state.modeSkills ? state.modeSkills[activeMode] : null;
          let finalPrompt = "";
          let displayQ = rawUserText;
          let usedSkillLabel = "";
          let overrideScopeMode = null;

          if (skill) {
            if (activeMode === "general" && !rawUserText && !state.attachedImage && !state.clipboardText) {
              focusStudioTextarea();
              return;
            }
            if (activeMode === "single" && skill.contextType === "selection" && !singleSnippets.length && !rawUserText) {
              setModeError("single", "请先在 PDF 中划选文字点击「+ 引用」，或直接输入要解释的段落。");
              render();
              return;
            }
            if (activeMode === "single") {
              if (skill.contextType === "page_image") overrideScopeMode = "page";
              else if (["page", "first_two_pages", "range"].includes(skill.contextType)) overrideScopeMode = skill.contextType;
            }
            usedSkillLabel = skill.label;
            finalPrompt = rawUserText
              ? `${skill.prompt}\n\n---\n用户提供的内容 / 补充要求：\n${rawUserText}`
              : skill.prompt;
            state.modeSkills[activeMode] = null;
          } else {
            finalPrompt = rawUserText;
            if (!finalPrompt) {
              if (singleSnippets.length > 0) finalPrompt = "请结合论文上下文，深入解释并分析我划选引用的这些段落。";
              else if (state.attachedImage) finalPrompt = "请仔细查看我附上的这张图片/截图，解读其中的图表、数值或公式并提炼核心结论。";
              else if (state.clipboardText) finalPrompt = "请结合我附带的剪贴板文本进行分析、润色或总结要点。";
              else return;
            }
            displayQ = finalPrompt;
          }

          ta.value = "";
          if (state.modeDrafts) state.modeDrafts[activeMode] = "";
          syncTextareaHeight();
          void sendUnifiedQuestion(finalPrompt, { displayQuestion: displayQ, skillLabel: usedSkillLabel, overrideScopeMode });
        };
        ta.addEventListener("input", () => {
          syncTextareaHeight();
          syncSend();
        });
        ta.addEventListener("keydown", (ev) => {
          if (ev.key === "Backspace" && !ta.value && state.modeSkills && state.modeSkills[activeMode]) {
            ev.preventDefault();
            state.modeSkills[activeMode] = null;
            render();
            focusStudioTextarea();
            return;
          }
          if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
            ev.preventDefault();
            fireSend();
          }
        });
        sendBtn.addEventListener("click", fireSend);
        syncSend();
        cBar.appendChild(cLeft);
        cBar.appendChild(sendBtn);
        box.appendChild(ta);
        box.appendChild(cBar);
        dock.appendChild(box);
        root.appendChild(dock);
        syncTextareaHeight();

        // 5. Full 8-direction desktop window resize handles (all 4 edges + all 4 corners!)
        for (const dir of ["n", "s", "w", "e", "nw", "ne", "sw", "se"]) {
          const handle = createHtmlEl(doc, "div", `ms-mp-rsz ms-mp-rsz-${dir}`);
          handle.dataset.rszDir = dir;
          if (dir === "w") {
            handle.title = "向左或向右拖动调整宽度";
          } else if (dir === "se") {
            handle.title = "拖动任意边缘或四角调整浮空窗大小";
            handle.appendChild(createSvgIcon(doc, [
              { d: "M16 20L20 16M11 20L20 11M6 20L20 6" },
            ], 12, { strokeWidth: 2 }));
          }
          handle.addEventListener("mousedown", (ev) => {
            if (ev.button !== 0) return;
            if (state.viewMode === "dock" && dir === "w") {
              ev.preventDefault();
              ev.stopPropagation();
              const startX = ev.clientX;
              const origW = Math.round(Number(state.dockWidth) || root.getBoundingClientRect().width || 480);
              root.classList.add("is-resizing-dock");
              const onMove = (mv) => {
                const curVw = Number(hostWin.innerWidth) || 1280;
                const maxW = Math.max(360, curVw - 24);
                const nw = Math.max(360, Math.min(maxW, origW - (mv.clientX - startX)));
                state.dockWidth = Math.round(nw);
                root.style.width = `${state.dockWidth}px`;
                root.classList.toggle("is-narrow", state.dockWidth < 560);
              };
              const onUp = () => {
                root.classList.remove("is-resizing-dock");
                doc.removeEventListener("mousemove", onMove, true);
                doc.removeEventListener("mouseup", onUp, true);
                try { setPref("studioDockWidth", state.dockWidth); } catch {}
              };
              doc.addEventListener("mousemove", onMove, true);
              doc.addEventListener("mouseup", onUp, true);
              return;
            }
            if (state.viewMode !== "float") return;
            ev.preventDefault();
            ev.stopPropagation();
            const startX = ev.clientX;
            const startY = ev.clientY;
            const orig = { ...state.floatRect };
            const onMove = (mv) => {
              const curVw = Number(hostWin.innerWidth) || 1280;
              const curVh = Number(hostWin.innerHeight) || 800;
              const minW = 460;
              const minH = 360;
              const minTop = 74;
              const dx = mv.clientX - startX;
              const dy = mv.clientY - startY;
              let l = orig.left;
              let t = orig.top;
              let w = orig.width;
              let h = orig.height;
              if (dir.includes("e")) {
                w = Math.max(minW, Math.min(curVw - orig.left - 12, orig.width + dx));
              }
              if (dir.includes("s")) {
                h = Math.max(minH, Math.min(curVh - orig.top - 12, orig.height + dy));
              }
              if (dir.includes("w")) {
                const maxLeft = orig.left + orig.width - minW;
                l = Math.max(12, Math.min(maxLeft, orig.left + dx));
                w = orig.left + orig.width - l;
              }
              if (dir.includes("n")) {
                const maxTop = orig.top + orig.height - minH;
                t = Math.max(minTop, Math.min(maxTop, orig.top + dy));
                h = orig.top + orig.height - t;
              }
              state.floatRect = { left: Math.round(l), top: Math.round(t), width: Math.round(w), height: Math.round(h) };
              root.style.left = `${state.floatRect.left}px`;
              root.style.top = `${state.floatRect.top}px`;
              root.style.width = `${state.floatRect.width}px`;
              root.style.height = `${state.floatRect.height}px`;
              root.classList.toggle("is-narrow", state.floatRect.width < 560);
            };
            const onUp = () => {
              doc.removeEventListener("mousemove", onMove, true);
              doc.removeEventListener("mouseup", onUp, true);
              try { setPref("studioRectV2Json", JSON.stringify(state.floatRect)); } catch {}
            };
            doc.addEventListener("mousemove", onMove, true);
            doc.addEventListener("mouseup", onUp, true);
          });
          root.appendChild(handle);
        }

        if (wasNearBottom) {
          msgWrap.scrollTop = msgWrap.scrollHeight;
        } else {
          msgWrap.scrollTop = prevScrollTop;
        }
        const liveThinkBox = msgWrap.querySelector('[data-ms-live-mp-think="1"].is-open');
        if (liveThinkBox) {
          syncThinkBodyScroll(liveThinkBox.querySelector(".ms-mp-think-body"), true);
        }
      };

      state.render = render;
      state.syncModeRunningDots = syncModeRunningDots;
      state.patchLiveMultiReasoning = patchLiveMultiReasoning;
      state.patchLiveMultiBody = patchLiveMultiBody;
      state.loadSinglePaper = loadSinglePaper;
      state.focusTextarea = () => {
        try {
          const curTa = root.querySelector("textarea.ms-mp-textarea");
          if (curTa && !curTa.disabled) curTa.focus();
        } catch {}
      };
      state.askSingleQuestion = (promptText, opts = {}) => {
        return sendUnifiedQuestion(promptText, { ...opts, forceMode: "single" });
      };
      state.askMultiQuestion = (promptText, opts = {}) => {
        return sendUnifiedQuestion(promptText, { ...opts, forceMode: "multi" });
      };
      state.attachImageAndFocus = (imgObj) => {
        if (!imgObj) return;
        state.attachedImage = imgObj;
        setModeError("single", "");
        render();
        state.focusTextarea();
      };
      state.runSingleSelectionAction = async (actionIdOrCustom, snippet) => {
        if (!snippet) return;
        let act = null;
        let isCustom = false;
        if (actionIdOrCustom && typeof actionIdOrCustom === "object" && actionIdOrCustom.prompt) {
          act = {
            label: String(actionIdOrCustom.label || "自定义指令"),
            prompt: String(actionIdOrCustom.prompt || ""),
          };
          isCustom = true;
        } else {
          const actions = (copilotMod && copilotMod.SELECTION_ACTIONS) || [];
          act = actions.find((a) => a.id === actionIdOrCustom) || null;
        }
        if (!act || !act.prompt) return;

        // If user already collected cross-page passages via Alt/+引用, send all collected passages + this passage together!
        const sess = state.singleCanonicalKey ? this._getCopilotSession(state.singleCanonicalKey) : null;
        const existingCollected = sess && Array.isArray(sess.selectedSnippets) ? sess.selectedSnippets : [];
        let targetSnippets = [snippet];
        let keepSess = true;
        if (existingCollected.length > 0 && copilotMod && typeof copilotMod.mergeSelectionSnippet === "function") {
          targetSnippets = copilotMod.mergeSelectionSnippet(existingCollected, snippet, 8);
          keepSess = false;
        }

        const pTag = snippet.pageIndex >= 0 ? `（第 ${snippet.pageIndex + 1} 页）` : "";
        const shortPreview = snippet.text.length > 36 ? `${snippet.text.slice(0, 36)}…` : snippet.text;
        const labelPrefix = isCustom ? act.label : `${act.label}选区`;
        const displayQ = targetSnippets.length > 1
          ? `${labelPrefix}（共 ${targetSnippets.length} 段跨页选区）：「${shortPreview}」`
          : `${labelPrefix}${pTag}：「${shortPreview}」`;
        await sendUnifiedQuestion(act.prompt, {
          overrideSnippets: targetSnippets,
          displayQuestion: displayQ,
          skillLabel: labelPrefix,
          keepSessionSnippets: keepSess,
          forceMode: "single",
        });
      };

      // Mount into target viewMode (independent MingSeek Flex Side Dock when viewMode === "dock"!)
      if (state.viewMode === "dock") {
        await dockIntoIndependentSideDock();
      } else if (state.viewMode === "tab") {
        await setViewMode("tab");
      } else {
        if (state.mountedInSideDock || state.mountedInSidebar) detachFromSidebarToDoc();
      }

      // Hydrate initial context according to active mode
      if (state.contextMode === "single" && rawTargets.length) {
        await loadSinglePaper(rawTargets[0].canonicalItem);
      } else if (state.contextMode === "radar") {
        await loadRadarScope(state.radarScope);
      } else if (state.contextMode === "multi" && rawTargets.length) {
        state.loadingContext = true;
        render();
        const existKeys = new Set(state.papers.map((x) => x.canonicalKey));
        for (const t of rawTargets) {
          if (state.papers.length >= maxItems) break;
          if (existKeys.has(t.canonicalKey)) continue;
          const entry = await this._resolveMultiPaperEntry(t.canonicalItem);
          if (entry) {
            existKeys.add(entry.canonicalKey);
            state.papers.push(entry);
          }
        }
        rebuildPackedContext();
        state.loadingContext = false;
        render();
      } else {
        render();
      }
    }
    _renderCopilotSection(body, item) {
      if (!body || !item) return;
      const doc = body.ownerDocument;
      const hostWin = doc.defaultView || getHostWindow();
      ensureMultiPaperStyles(doc);
      ensureCopilotStyles(doc);
      this._syncSidenavIconsInWindow(hostWin);

      const target = this._resolveCanonicalTarget(item);
      if (!target) return;
      const inContextPane = Boolean(body.closest && body.closest("context-pane, #zotero-context-pane"));

      this._pruneSidebarHosts();
      for (const h of [...this._sidebarHosts]) {
        if (h.body === body) this._sidebarHosts.delete(h);
      }
      this._sidebarHosts.add({
        body,
        doc,
        item: target.canonicalItem,
        canonicalKey: target.canonicalKey,
        inContextPane,
      });

      void this._syncUnifiedWorkspaceIntoSidebarHost(body, target.canonicalItem, {
        canonicalKey: target.canonicalKey,
        inContextPane,
        hostWin,
      });
    }

    async _syncUnifiedWorkspaceIntoSidebarHost(body, canonicalItem, { canonicalKey = "", inContextPane = false, hostWin = null } = {}) {
      if (!body || !body.isConnected) return;
      const win = hostWin || (body.ownerDocument && body.ownerDocument.defaultView) || getHostWindow();
      const st = this._multiPaperState;

      // Brand-new session opened directly from Zotero's native right sidebar!
      if (!st) {
        await this.openMultiPaperStudioForItems(canonicalItem ? [canonicalItem] : [], win, {
          contextMode: "single",
          preferViewMode: "dock",
          targetSidebarBody: body,
        });
        return;
      }

      // If user explicitly opened workspace in Float or Tab, keep a calm 1-click re-dock card in native sidebar
      if (st.viewMode === "float" || st.viewMode === "tab") {
        this._renderSidebarPlaceholder(body, win);
        return;
      }

      // Dock mode: mount unified workspace into the sidebar matching the active Zotero tab!
      const wantCtx = this._isReaderTabSelected(win);
      const isMatchingTab = Boolean(inContextPane) === Boolean(wantCtx) || this._sidebarHosts.size <= 1;
      if (!isMatchingTab) {
        this._renderSidebarPlaceholder(body, win);
        return;
      }

      if (typeof st.dockIntoBody === "function") {
        await st.dockIntoBody(body);
      }
      // Auto-follow the selected/opened paper when in Single mode (never hijack Multi / Radar / General!)
      if (st.contextMode === "single" && canonicalItem && canonicalKey && canonicalKey !== st.singleCanonicalKey) {
        if (typeof st.loadSinglePaper === "function") {
          await st.loadSinglePaper(canonicalItem);
        }
      }
    }

    startup() {
      for (const win of Zotero.getMainWindows()) {
        this.attachToWindow(win);
      }
      // v0.10.1: Independent MingSeek Flex Side Dock replaces native Zotero right-sidebar section cleanly!
      this._registerReaderSelectionListener();
      this._registerReaderToolbarListener();
      this._registerAnnotationDeletionObserver();
      this._registerTabSwitchObserver();
      this._patchExistingReaders();
      this._registerOneClickLocalConfigureEndpoint();
      this._registerOneClickProtocolHandler();
      void this._ensurePersistedHistoryLoaded();
      this.ensurePollerRunning();
    }

    shutdown() {
      this.stopPoller();
      if (this._multiPaperState) {
        if (this._multiPaperState.abortController) {
          try { this._multiPaperState.abortController.abort(); } catch {}
        }
        if (this._multiPaperState.modeAborts) {
          for (const ac of Object.values(this._multiPaperState.modeAborts)) {
            if (ac) { try { ac.abort(); } catch {} }
          }
        }
        if (this._multiPaperState.tabID) {
          try {
            const win = getHostWindow();
            const ZTabs = (win && win.Zotero_Tabs) || (typeof Zotero_Tabs !== "undefined" ? Zotero_Tabs : null);
            const tid = this._multiPaperState.tabID;
            this._multiPaperState.tabID = null;
            if (ZTabs && typeof ZTabs.close === "function") ZTabs.close(tid);
          } catch {}
        }
      }
      this._multiPaperState = null;
      for (const session of this._copilotSessions.values()) {
        if (session && session.abortController) {
          try { session.abortController.abort(); } catch {}
        }
        if (session && session.outlineAbortController) {
          try { session.outlineAbortController.abort(); } catch {}
        }
      }
      if (this._localConfigureRegistered && Zotero.Server && Zotero.Server.Endpoints) {
        try { delete Zotero.Server.Endpoints["/mingseek/configure"]; } catch {}
        this._localConfigureRegistered = false;
      }
      if (this._protocolHandlerRegistered) {
        try {
          const Svc = getWinGlobal("Services");
          const rawHandler = Svc && Svc.io && Svc.io.getProtocolHandler("zotero");
          const handler = rawHandler && (rawHandler.wrappedJSObject || rawHandler);
          if (handler && handler._extensions) delete handler._extensions["zotero://mingseek"];
        } catch {}
        this._protocolHandlerRegistered = false;
      }
      this._prefRefreshers.clear();
      if (this._annotationNotifierID && Zotero.Notifier && typeof Zotero.Notifier.unregisterObserver === "function") {
        try { Zotero.Notifier.unregisterObserver(this._annotationNotifierID); } catch {}
        this._annotationNotifierID = null;
      }
      if (this._tabNotifierID && Zotero.Notifier && typeof Zotero.Notifier.unregisterObserver === "function") {
        try { Zotero.Notifier.unregisterObserver(this._tabNotifierID); } catch {}
        this._tabNotifierID = null;
      }
      if (this._sidebarHosts) this._sidebarHosts.clear();
      try {
        for (const w of Zotero.getMainWindows()) {
          const d = w && w.document;
          const mt = d && d.getElementById("mingseek-mode-tip");
          if (mt && mt.parentNode) mt.parentNode.removeChild(mt);
          const cm = d && d.getElementById("mingseek-sel-ctxmenu");
          if (cm && cm.parentNode) cm.parentNode.removeChild(cm);
        }
      } catch {}
      this._clearAllPdfQuoteHighlights();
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
      if (this._readerToolbarButtons) {
        for (const btn of [...this._readerToolbarButtons]) {
          try { if (btn && btn.parentNode) btn.parentNode.removeChild(btn); } catch {}
        }
        this._readerToolbarButtons.clear();
      }
      try {
        const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
        for (const reader of readers) {
          const rDoc = reader && reader._iframeWindow && reader._iframeWindow.document;
          const stale = rDoc && rDoc.getElementById("mingseek-reader-toolbar-ai-btn");
          if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
          const staleCrop = rDoc && rDoc.getElementById("mingseek-reader-toolbar-crop-btn");
          if (staleCrop && staleCrop.parentNode) staleCrop.parentNode.removeChild(staleCrop);
          const stalePopStyle = rDoc && rDoc.getElementById("mingseek-reader-popup-style");
          if (stalePopStyle && stalePopStyle.parentNode) stalePopStyle.parentNode.removeChild(stalePopStyle);
          const staleLoSw = rDoc && rDoc.getElementById("mingseek-lo-switcher");
          if (staleLoSw && staleLoSw.parentNode) {
            if (staleLoSw.parentElement) staleLoSw.parentElement.removeAttribute("data-ms-outline-mode");
            staleLoSw.parentNode.removeChild(staleLoSw);
          }
          const staleLoPane = rDoc && rDoc.getElementById("mingseek-lo-pane");
          if (staleLoPane && staleLoPane.parentNode) staleLoPane.parentNode.removeChild(staleLoPane);
          const staleLoStyle = rDoc && rDoc.getElementById(LEFT_OUTLINE_STYLE_ID);
          if (staleLoStyle && staleLoStyle.parentNode) staleLoStyle.parentNode.removeChild(staleLoStyle);
        }
      } catch {}
      if (this._leftOutlineObservers) {
        for (const obs of this._leftOutlineObservers.values()) {
          try { obs.disconnect(); } catch {}
        }
        this._leftOutlineObservers.clear();
      }
      if (this._leftOutlineClickCleanups) {
        for (const fn of this._leftOutlineClickCleanups.values()) {
          try { if (typeof fn === "function") fn(); } catch {}
        }
        this._leftOutlineClickCleanups.clear();
      }
      if (this._birdseyeTabs) {
        for (const rec of [...this._birdseyeTabs.values()]) {
          try {
            if (rec && rec.win && rec.win.Zotero_Tabs && typeof rec.win.Zotero_Tabs.close === "function" && rec.tabID) {
              rec.win.Zotero_Tabs.close(rec.tabID);
            }
          } catch {}
        }
        this._birdseyeTabs.clear();
      }
      if (this._birdseyeBindings) {
        this._birdseyeBindings.clear();
      }
      if (this._multiBirdseyeSessions) {
        for (const msess of this._multiBirdseyeSessions.values()) {
          if (msess && msess.abortController) {
            try { msess.abortController.abort(); } catch {}
          }
        }
        this._multiBirdseyeSessions.clear();
      }
      if (this._activeRegionCropCleanups) {
        for (const fn of [...this._activeRegionCropCleanups]) {
          try { if (typeof fn === "function") fn(); } catch {}
        }
        this._activeRegionCropCleanups.clear();
      }
      if (this._activeRegionCropByDoc) {
        this._activeRegionCropByDoc.clear();
      }
      if (this._leftOutlineBindings) {
        this._leftOutlineBindings.clear();
      }
      if (this._readerToolbarHandler && Zotero.Reader && typeof Zotero.Reader.unregisterEventListener === "function") {
        try { Zotero.Reader.unregisterEventListener("renderToolbar", this._readerToolbarHandler); } catch {}
        this._readerToolbarHandler = null;
      }
      if (this._registeredMenuIDs.length && Zotero.MenuManager && typeof Zotero.MenuManager.unregisterMenu === "function") {
        for (const regID of this._registeredMenuIDs) {
          try { Zotero.MenuManager.unregisterMenu(regID); } catch {}
        }
        this._registeredMenuIDs = [];
      }
      try {
        this._cleanupStaleNoteAiTriggers();
      } catch {}
      if (this._batchState && this._batchState.abortController) {
        try { this._batchState.abortController.abort(); } catch {}
      }
      if (this._shortcutCleanups) {
        for (const fn of this._shortcutCleanups.values()) {
          try { if (typeof fn === "function") fn(); } catch {}
        }
        this._shortcutCleanups.clear();
      }
      if (this._selectionFollowCleanups) {
        for (const fn of this._selectionFollowCleanups.values()) {
          try { if (typeof fn === "function") fn(); } catch {}
        }
        this._selectionFollowCleanups.clear();
      }
      if (this._readerKeyCleanups) {
        for (const fn of this._readerKeyCleanups.values()) {
          try { if (typeof fn === "function") fn(); } catch {}
        }
        this._readerKeyCleanups.clear();
      }
      try {
        const readers = (Zotero.Reader && Array.isArray(Zotero.Reader._readers)) ? Zotero.Reader._readers : [];
        for (const r of readers) {
          const rDoc = r && r._iframeWindow && r._iframeWindow.document;
          if (rDoc) this._hideReaderAltCollector(rDoc);
        }
      } catch {}
      for (const win of [...this._injectedWindows]) {
        this.detachFromWindow(win);
      }
      this._activeToasts.clear();
    }
  }

  globalScope.MingSeekPlugin = MingSeekPlugin;
})(typeof _globalThis !== "undefined" ? _globalThis : (typeof globalThis !== "undefined" ? globalThis : this));
