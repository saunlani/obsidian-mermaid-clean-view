import {
  Plugin,
  PluginSettingTab,
  Setting,
  Modal,
  setIcon
} from "obsidian";

const DEFAULTS = {
  toolbar: "hover",
  hideDelay: 300,
  upscale: false,
  modifier: "primary"
};

class DiagramViewer {
  constructor(plugin, svg, host, fullscreen = false) {
    this.plugin = plugin;
    this.svg = svg;
    this.host = host;
    this.fullscreen = fullscreen;
    this.originalStyle = svg.getAttribute("style");
    this.originalTabIndex = svg.getAttribute("tabindex");
    this.originalViewBox = svg.getAttribute("viewBox");
    this.controller = new AbortController();
    this.zoom = 1;
    this.drag = null;

    const box = svg.viewBox.baseVal;

    if (!box.width || !box.height) {
      throw new Error("Missing SVG viewBox");
    }

    this.base = {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height
    };

    this.view = { ...this.base };
    this.mount();
  }

  listen(el, event, callback, options = {}) {
    el.addEventListener(event, callback, {
      ...options,
      signal: this.controller.signal
    });
  }

  mount() {
    this.host.classList.add("mcv-enhanced");

    this.toolbar = document.createElement("div");
    this.toolbar.className = "mcv-toolbar";
    this.toolbar.setAttribute("role", "toolbar");
    this.toolbar.setAttribute("aria-label", "Diagram controls");

    this.host.insertBefore(this.toolbar, this.svg);

    this.button("minus", "Zoom out", () => {
      this.zoomAt(1 / 1.2);
    });

    this.label = document.createElement("span");
    this.label.className = "mcv-zoom-label";
    this.label.textContent = "100%";
    this.toolbar.appendChild(this.label);

    this.button("plus", "Zoom in", () => {
      this.zoomAt(1.2);
    });

    this.button("rotate-ccw", "Reset zoom", () => {
      this.reset();
    });

    if (!this.fullscreen) {
      this.button("expand", "Expand diagram", () => {
        if (this.fullscreen) {
          for (const modal of this.plugin.modals) {
            if (modal.source === this.svg) modal.close();
          }
        } else {
          this.plugin.openDiagram(this.svg);
        }
      });
    }

    this.svg.classList.add("mcv-svg");

    for (const property of ["width", "height", "max-width"]) {
      this.svg.style.removeProperty(property);
    }
    this.svg.setAttribute("tabindex", "0");

    this.listen(this.svg, "wheel", event => {
      const modifier = this.plugin.settings.modifier;

      const allowed =
        modifier === "none" ||
        (modifier === "primary" &&
          (event.metaKey || event.ctrlKey)) ||
        (modifier === "alt" && event.altKey);

      if (!allowed) return;

      event.preventDefault();

      this.zoomAt(
        Math.exp(-event.deltaY * 0.003),
        event.clientX,
        event.clientY
      );
    }, { passive: false });

    this.listen(this.svg, "pointerdown", event => {
      if (event.button !== 0 || this.zoom <= 1) return;
      if (event.target.closest("a")) return;

      this.drag = {
        x: event.clientX,
        y: event.clientY,
        view: { ...this.view }
      };

      this.svg.setPointerCapture(event.pointerId);
      this.svg.classList.add("mcv-dragging");
      event.preventDefault();
    });

    this.listen(this.svg, "pointermove", event => {
      if (!this.drag) return;

      const rect = this.svg.getBoundingClientRect();

      const scale = Math.max(
        this.drag.view.width / rect.width,
        this.drag.view.height / rect.height
      );

      this.view.x =
        this.drag.view.x -
        (event.clientX - this.drag.x) * scale;

      this.view.y =
        this.drag.view.y -
        (event.clientY - this.drag.y) * scale;

      this.update();
    });

    const stopDrag = () => {
      this.drag = null;
      this.svg.classList.remove("mcv-dragging");
    };

    this.listen(this.svg, "pointerup", stopDrag);
    this.listen(this.svg, "pointercancel", stopDrag);
    this.listen(this.svg, "lostpointercapture", stopDrag);

    this.listen(this.svg, "dblclick", event => {
      if (event.target.closest("a")) return;
      event.preventDefault();
      this.reset();
    });

    this.listen(this.svg, "keydown", event => {
      if (event.key === "+" || event.key === "=") {
        this.zoomAt(1.2);
      } else if (event.key === "-") {
        this.zoomAt(1 / 1.2);
      } else if (event.key === "0") {
        this.reset();
      } else {
        return;
      }

      event.preventDefault();
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.fitSize();
    });

    this.resizeObserver.observe(this.host);

    this.applySettings();
    this.fitSize();
  }

  button(icon, title, action) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "clickable-icon";
    button.setAttribute("aria-label", title);
    button.setAttribute("title", title);

    setIcon(button, icon);

    this.listen(button, "click", event => {
      event.stopPropagation();
      action();
    });

    this.toolbar.appendChild(button);
  }

  applySettings() {
    this.host.classList.toggle(
      "mcv-always",
      this.fullscreen ||
        this.plugin.settings.toolbar === "always"
    );

    this.host.setCssProps({
      "--mcv-hide-delay": `${this.plugin.settings.hideDelay}ms`
    });

    this.fitSize();
  }

  fitSize() {
    const available = this.host.clientWidth;

    if (!available) return;

    let width = available;

    if (!this.plugin.settings.upscale && !this.fullscreen) {
      width = Math.min(width, this.base.width);
    }

    if (this.fullscreen) {
      const height = this.host.clientHeight -
        this.toolbar.offsetHeight - 16;

      if (height > 0) {
        width = Math.min(
          width,
          height * this.base.width / this.base.height
        );
      }
    }

    this.host.setCssProps({
      "--mcv-svg-width": `${width}px`,
      "--mcv-svg-height":
        `${width * this.base.height / this.base.width}px`
    });
  }

  zoomAt(factor, clientX, clientY) {
    const next = Math.max(
      1, Math.min(8, this.zoom * factor)
    );

    if (next === 1) {
      this.reset();
      return;
    }

    let x = this.view.x + this.view.width / 2;
    let y = this.view.y + this.view.height / 2;

    if (clientX !== undefined && clientY !== undefined) {
      const matrix = this.svg.getScreenCTM();

      if (matrix) {
        const point = new DOMPoint(clientX, clientY)
          .matrixTransform(matrix.inverse());

        x = point.x;
        y = point.y;
      }
    }

    const ratio = this.zoom / next;

    this.view = {
      x: x - (x - this.view.x) * ratio,
      y: y - (y - this.view.y) * ratio,
      width: this.base.width / next,
      height: this.base.height / next
    };

    this.zoom = next;
    this.update();
  }

  update() {
    const v = this.view;

    this.svg.setAttribute(
      "viewBox",
      `${v.x} ${v.y} ${v.width} ${v.height}`
    );

    this.label.textContent =
      `${Math.round(this.zoom * 100)}%`;

    this.svg.classList.toggle(
      "mcv-zoomed", this.zoom > 1
    );
  }

  reset() {
    this.zoom = 1;
    this.view = { ...this.base };
    this.update();
  }

  destroy() {
    this.controller.abort();
    this.resizeObserver?.disconnect();
    this.toolbar?.remove();

    this.host.classList.remove(
      "mcv-enhanced", "mcv-always"
    );

    for (const property of [
      "--mcv-hide-delay",
      "--mcv-svg-width",
      "--mcv-svg-height"
    ]) {
      this.host.style.removeProperty(property);
    }

    this.svg.classList.remove(
      "mcv-svg", "mcv-zoomed", "mcv-dragging"
    );

    if (this.originalViewBox === null) {
      this.svg.removeAttribute("viewBox");
    } else {
      this.svg.setAttribute(
        "viewBox", this.originalViewBox
      );
    }

    if (this.originalStyle === null) {
      this.svg.removeAttribute("style");
    } else {
      this.svg.setAttribute(
        "style", this.originalStyle
      );
    }

    if (this.originalTabIndex === null) {
      this.svg.removeAttribute("tabindex");
    } else {
      this.svg.setAttribute("tabindex", this.originalTabIndex);
    }
  }
}


class DiagramModal extends Modal {
  constructor(plugin, svg) {
    super(plugin.app);
    this.plugin = plugin;
    this.source = svg;
    this.viewer = plugin.viewers.get(svg);
  }

  onOpen() {
    this.modalEl.addClass("mcv-modal");
    this.contentEl.empty();

    if (!this.viewer) {
      this.close();
      return;
    }

    const viewer = this.viewer;

    this.host = viewer.host;
    this.originalParent = this.host.parentNode;
    this.originalNext = this.host.nextSibling;

    this.placeholder = document.createElement("div");
    this.placeholder.className = "mcv-placeholder";
    this.placeholder.setCssProps({
      "--mcv-placeholder-height":
        `${this.host.getBoundingClientRect().height}px`
    });

    this.originalParent.insertBefore(
      this.placeholder, this.host
    );

    const shell = this.contentEl.createDiv(
      "markdown-preview-view markdown-rendered mcv-modal-shell"
    );

    shell.appendChild(this.host);

    this.host.classList.add("mcv-fullscreen");

    const ratio = viewer.base.width / viewer.base.height;

    const width = Math.min(
      window.innerWidth * 0.90,
      Math.max(480, viewer.base.width + 64)
    );

    const height = Math.min(
      window.innerHeight * 0.85,
      Math.max(280, (width - 64) / ratio + 112)
    );

    this.modalEl.setCssProps({
      "--mcv-modal-width": `${width}px`,
      "--mcv-modal-height": `${height}px`
    });

    viewer.fullscreen = true;
    viewer.applySettings();

    this.frame = window.requestAnimationFrame(() => {
      viewer.fitSize();
    });
  }

  onClose() {
    if (this.frame != null) {
      window.cancelAnimationFrame(this.frame);
    }

    if (this.host && this.viewer) {
      this.host.classList.remove("mcv-fullscreen");

      if (this.placeholder?.parentNode) {
        this.placeholder.replaceWith(this.host);
      } else if (this.originalParent?.isConnected) {
        const next =
          this.originalNext?.parentNode === this.originalParent
            ? this.originalNext
            : null;

        this.originalParent.insertBefore(this.host, next);
      }

      this.viewer.fullscreen = false;
      this.viewer.applySettings();
      this.viewer.fitSize();
    }

    this.placeholder?.remove();
    this.contentEl.empty();
    this.plugin.modals.delete(this);
  }
}

class MermaidSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  async setControlValue(key, value) {
    this.plugin.settings[key] = value;

    await this.plugin.saveData(this.plugin.settings);

    for (const viewer of this.plugin.viewers.values()) {
      viewer.applySettings();
    }
  }

  getSettingDefinitions() {
    return [
      {
        name: "Toolbar visibility",
        desc: "Show controls on hover or keep them visible.",
        control: {
          type: "dropdown",
          key: "toolbar",
          options: {
            hover: "On hover",
            always: "Always"
          }
        }
      },
      {
        name: "Toolbar hide delay",
        desc: "Delay before controls fade out.",
        control: {
          type: "slider",
          key: "hideDelay",
          min: 0,
          max: 1000,
          step: 100
        }
      },
      {
        name: "Enlarge small diagrams",
        desc: "Allow diagrams to fill the entire note width.",
        control: {
          type: "toggle",
          key: "upscale"
        }
      },
      {
        name: "Scroll zoom modifier",
        desc: "Prevent accidental zooming while reading.",
        control: {
          type: "dropdown",
          key: "modifier",
          options: {
            primary: "Cmd / ctrl",
            alt: "Alt / option",
            none: "None"
          }
        }
      }
    ];
  }

  // Compatibility with Obsidian versions before 1.13.
  display() {
    const { containerEl } = this;
    containerEl.empty();

    for (const definition of this.getSettingDefinitions()) {
      const { name, desc, control } = definition;
      const row = new Setting(containerEl)
        .setName(name)
        .setDesc(desc);

      const value = this.plugin.settings[control.key];
      const save = next =>
        this.setControlValue(control.key, next);

      switch (control.type) {
        case "dropdown":
          row.addDropdown(dropdown => dropdown
            .addOptions(control.options)
            .setValue(value)
            .onChange(save));
          break;

        case "slider":
          row.addSlider(slider => slider
            .setLimits(control.min, control.max, control.step)
            .setValue(value)
            .setDynamicTooltip()
            .onChange(save));
          break;

        case "toggle":
          row.addToggle(toggle => toggle
            .setValue(value)
            .onChange(save));
          break;
      }
    }
  }
}

export default class MermaidCleanView extends Plugin {
  async onload() {
    this.settings = {
      ...DEFAULTS,
      ...(await this.loadData())
    };

    this.viewers = new Map();
    this.modals = new Set();
    this.frame = null;

    this.addSettingTab(
      new MermaidSettings(this.app, this)
    );

    const schedule = () => {
      if (this.frame !== null) return;

      this.frame = window.requestAnimationFrame(() => {
        this.frame = null;
        this.scan();
      });
    };

    this.observer = new MutationObserver(schedule);

    this.app.workspace.onLayoutReady(() => {
      this.observer.observe(
        this.app.workspace.containerEl,
        { childList: true, subtree: true }
      );

      schedule();
    });

    this.registerEvent(
      this.app.workspace.on("layout-change", schedule)
    );

    this.registerMarkdownPostProcessor(schedule);
  }

  scan() {
    for (const [svg, viewer] of this.viewers) {
      if (!svg.isConnected && !viewer.fullscreen) {
        viewer.destroy();
        this.viewers.delete(svg);
      }
    }

    const diagrams = this.app.workspace.containerEl
      .querySelectorAll(".mermaid > svg");

    for (const svg of diagrams) {
      if (this.viewers.has(svg)) continue;
      if (!svg.viewBox.baseVal.width) continue;

      try {
        const viewer = new DiagramViewer(
          this, svg, svg.parentElement
        );

        this.viewers.set(svg, viewer);
      } catch (error) {
        console.warn("Mermaid Clean View:", error);
      }
    }
  }

  openDiagram(svg) {
    const modal = new DiagramModal(this, svg);
    this.modals.add(modal);
    modal.open();
  }

  onunload() {
    this.observer?.disconnect();

    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
    }

    for (const modal of this.modals) {
      modal.close();
    }

    for (const viewer of this.viewers.values()) {
      viewer.destroy();
    }

    this.viewers.clear();
  }
};
