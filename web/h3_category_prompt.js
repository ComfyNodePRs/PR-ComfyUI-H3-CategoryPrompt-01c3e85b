import { app } from "../../scripts/app.js";

const NODE_NAME = "H3CategoryPrompt";
const STYLE_ID = "h3-category-prompt-style";

const CATEGORIES = [
  ["style", "Style", "live-action, cinematic, 2D, 3D CG…"],
  ["composition", "Composition", "shot size, framing, layout"],
  ["subjects", "Subjects", "appearance, clothing, pose, (S1)"],
  ["environment", "Environment", "space, lighting, props"],
  ["actions", "Actions", "playback order, reactions"],
  ["camera", "Camera", "push / pan / static + amplitude + speed"],
  ["shots", "Shots", "extra cuts; At 00:SS.mmm"],
  ["diegetic_sound", "Diegetic sound", "synced in-shot audio"],
  ["dialogue", "Dialogue", "speaker, delivery, verbatim lines"],
  ["on_screen_text", "On-screen text", 'signs in "quotes"'],
  ["references", "References", "<Picture N> / <Subject N>"],
  ["ending_state", "Ending state", "last visible arrangement"],
];

const NATIVE_WIDGETS = new Set(["mode", "duration_s", "font_size"]);
const PANEL_WIDGET = "h3_category_panel";
const TITLE_H = 30;
const NATIVE_ROW_H = 24;
const NATIVE_COUNT = 3;
const MIN_PANEL_H = 280;
const MIN_W = 480;
const DEFAULT_W = 640;
const DEFAULT_H = 680;

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = `
.h3-cat-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  overflow: hidden;
  padding: 6px 8px 8px;
  color: var(--fg-color, #ddd);
  background: color-mix(in srgb, var(--comfy-menu-bg, #2a2a2a) 88%, #000);
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  --h3-cat-font: 13px;
}
.h3-cat-header {
  flex: 0 0 auto;
  font: 600 11px/1.3 var(--font-family, system-ui, sans-serif);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.72;
  padding: 0 2px 6px;
}
.h3-cat-grid {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  align-content: start;
}
.h3-cat-row {
  display: flex;
  flex-direction: column;
  min-height: 72px;
  min-width: 0;
}
.h3-cat-label {
  flex: 0 0 auto;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 0 1px 3px;
  font: 600 11px/1.2 var(--font-family, system-ui, sans-serif);
}
.h3-cat-label span.hint {
  font-weight: 400;
  opacity: 0.55;
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.h3-cat-row textarea {
  flex: 1 1 auto;
  min-height: 52px;
  width: 100%;
  box-sizing: border-box;
  resize: none;
  border: 1px solid var(--border-color, #3d3d3d);
  border-radius: 4px;
  padding: 6px 8px;
  background: var(--comfy-input-bg, #1e1e1e);
  color: var(--input-text, var(--fg-color, #eee));
  font-family: var(--font-family, ui-sans-serif, system-ui, sans-serif);
  font-size: var(--h3-cat-font);
  line-height: 1.4;
  outline: none;
}
.h3-cat-row textarea:focus {
  border-color: var(--descrip-text, #6ea8fe);
}
`;
  document.head.appendChild(s);
}

function hideWidget(widget) {
  if (!widget) return;
  widget.hidden = true;
  widget.options = widget.options || {};
  widget.options.hidden = true;
  widget.computeSize = () => [0, -4];
  widget.computeLayoutSize = () => ({ minHeight: 0, maxHeight: 0, minWidth: 0 });
  // Do not swap type on DOM/multiline widgets — that leaves their elements unmanaged.
  if (widget.element) {
    widget.element.style.display = "none";
    widget.element.hidden = true;
  } else if (widget.inputEl) {
    widget.inputEl.style.display = "none";
  } else if (widget.type !== "hidden") {
    widget.origType = widget.type;
    widget.type = "converted-widget";
  }
}

function hideCategoryWidgets(node) {
  for (const w of node.widgets || []) {
    if (NATIVE_WIDGETS.has(w.name) || w.name === PANEL_WIDGET) continue;
    hideWidget(w);
  }
}

function nativeChromeHeight() {
  return TITLE_H + NATIVE_COUNT * NATIVE_ROW_H + 10;
}

function chain(obj, name, fn) {
  const orig = obj[name];
  obj[name] = function () {
    const r = orig?.apply(this, arguments);
    fn.apply(this, arguments);
    return r;
  };
}

function findWidget(node, name) {
  return (node.widgets || []).find((w) => w.name === name);
}

app.registerExtension({
  name: "h3.CategoryPrompt",
  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData?.name !== NODE_NAME) return;

    chain(nodeType.prototype, "onNodeCreated", function () {
      ensureStyles();
      this.resizable = true;
      this.setSize([DEFAULT_W, DEFAULT_H]);
      hideCategoryWidgets(this);
      // Multiline STRING widgets attach their textarea after first layout.
      requestAnimationFrame(() => hideCategoryWidgets(this));

      const panel = document.createElement("div");
      panel.className = "h3-cat-panel";

      const header = document.createElement("div");
      header.className = "h3-cat-header";
      header.textContent = "Category fields → Amp NInfer user prompt";
      panel.appendChild(header);

      const grid = document.createElement("div");
      grid.className = "h3-cat-grid";
      panel.appendChild(grid);

      const textareas = {};
      for (const [name, label, hint] of CATEGORIES) {
        const row = document.createElement("div");
        row.className = "h3-cat-row";
        const lab = document.createElement("div");
        lab.className = "h3-cat-label";
        const title = document.createElement("span");
        title.textContent = label;
        const hintEl = document.createElement("span");
        hintEl.className = "hint";
        hintEl.textContent = hint;
        lab.appendChild(title);
        lab.appendChild(hintEl);
        const ta = document.createElement("textarea");
        ta.spellcheck = false;
        ta.placeholder = hint;
        ta.addEventListener("input", () => {
          const w = findWidget(this, name);
          if (w) w.value = ta.value;
          this.graph?.setDirtyCanvas(true, true);
        });
        ta.addEventListener("wheel", (e) => e.stopPropagation());
        row.appendChild(lab);
        row.appendChild(ta);
        grid.appendChild(row);
        textareas[name] = ta;
      }
      grid.addEventListener("wheel", (e) => e.stopPropagation());

      const applyFont = () => {
        const w = findWidget(this, "font_size");
        const px = Number(w?.value) || 13;
        panel.style.setProperty("--h3-cat-font", `${px}px`);
      };

      const fontW = findWidget(this, "font_size");
      if (fontW) {
        const prev = fontW.callback;
        fontW.callback = (...args) => {
          prev?.apply(fontW, args);
          applyFont();
        };
      }
      applyFont();

      this._h3Cat = { panel, textareas, applyFont };

      panel.style.setProperty("--comfy-widget-min-height", `${MIN_PANEL_H}px`);
      const domWidget = this.addDOMWidget(PANEL_WIDGET, "H3CategoryPanel", panel, {
        serialize: false,
        hideOnZoom: false,
        getMinHeight: () => MIN_PANEL_H,
      });
      // Fixed floor only. Do not key height off node.size — that grows every frame.
      domWidget.computeLayoutSize = () => ({
        minHeight: MIN_PANEL_H,
        minWidth: MIN_W,
      });
      this.computeSize = function (out) {
        const minH = nativeChromeHeight() + MIN_PANEL_H;
        const w = Math.max(MIN_W, (out && out[0]) || this.size?.[0] || DEFAULT_W);
        const h = Math.max(minH, (out && out[1]) || this.size?.[1] || DEFAULT_H);
        const s = out || [];
        s[0] = w;
        s[1] = h;
        return s;
      };

      this._syncH3CatLayout = () => {
        applyFont();
      };
      this._syncH3CatLayout();
    });

    chain(nodeType.prototype, "onResize", function () {
      this._syncH3CatLayout?.();
    });

    chain(nodeType.prototype, "onConfigure", function () {
      hideCategoryWidgets(this);
      const ui = this._h3Cat;
      if (!ui) return;
      for (const [name] of CATEGORIES) {
        const w = findWidget(this, name);
        if (w && ui.textareas[name]) ui.textareas[name].value = w.value || "";
      }
      ui.applyFont();
      this._syncH3CatLayout?.();
    });
  },
});
