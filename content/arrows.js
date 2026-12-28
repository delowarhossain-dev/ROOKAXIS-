// ROOKAXIS v3.0 — Customizable SVG Arrow, Brilliant (!!) Gold Emblem,
// Venomous Trap Pulse & Threat Radar Board Renderer.

globalThis.CM = globalThis.CM || {};

CM.arrows = (function () {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const BOARD_SELECTOR = "wc-chess-board, chess-board, cg-board";

  let svg = null;
  let items = [];
  let previewChain = [];
  let styleCfg = {
    arrowStyle: "curved",
    arrowOpacity: 0.88,
    arrowScale: 1.0,
    showSquareHighlights: true,
    showArrowLabels: true,
    colorPrimary: "#F5C518",
    colorSecondary: "#38BDF8",
    colorTertiary: "#A3E635",
    colorLc0: "#F97316",
    colorThreat: "#EF4444"
  };

  let listening = false;
  let resizeObs = null;
  let observedBoard = null;

  function onLayoutChange() {
    render();
    if (CM.evalbar && typeof CM.evalbar.reposition === "function") {
      CM.evalbar.reposition();
    }
  }

  function ensureSvg() {
    if (svg && svg.isConnected) return svg;
    svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "cm-arrows");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("aria-hidden", "true");
    (document.documentElement || document.body).appendChild(svg);
    return svg;
  }

  function boardEl() {
    const els = document.querySelectorAll(BOARD_SELECTOR);
    let best = null;
    let bestArea = 0;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 80) continue;
      const a = r.width * r.height;
      if (a > bestArea) {
        bestArea = a;
        best = el;
      }
    }
    if (best && best !== observedBoard && typeof ResizeObserver !== "undefined") {
      if (!resizeObs) {
        resizeObs = new ResizeObserver(() => onLayoutChange());
        if (globalThis.CM && CM.guard && typeof CM.guard.trackObserver === "function") {
          CM.guard.trackObserver(resizeObs);
        }
      }
      try {
        if (observedBoard) resizeObs.unobserve(observedBoard);
        resizeObs.observe(best);
        observedBoard = best;
      } catch (e) {}
    }
    return best;
  }

  function detectFlipped(el) {
    if (!el) return false;
    if (el.classList && el.classList.contains("flipped")) return true;
    try {
      const cgWrap = el.closest && el.closest(".cg-wrap");
      if (cgWrap) return cgWrap.classList.contains("orientation-black");
    } catch (e) {}
    try {
      const root = el.closest && (el.closest("wc-chess-board") || el.closest("chess-board"));
      const scope = root || el;
      const wk = scope.querySelector && scope.querySelector("piece.white.king");
      if (wk && wk.style && wk.style.top) {
        const top = parseFloat(wk.style.top);
        if (!isNaN(top)) return top < 40;
      }
    } catch (e) {}
    if (typeof CM !== "undefined" && CM.flippedHint != null) return !!CM.flippedHint;
    return false;
  }

  function squareBox(sq, flipped, rect) {
    if (!sq || sq.length < 2) return null;
    const file = sq.charCodeAt(0) - 97;
    const rank = parseInt(sq.charAt(1), 10) - 1;
    if (file < 0 || file > 7 || !(rank >= 0 && rank <= 7)) return null;
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank : 7 - rank;
    const cell = rect.width / 8;
    const left = rect.left + col * cell;
    const top = rect.top + row * cell;
    return {
      left,
      top,
      x: left + 0.5 * cell,
      y: top + 0.5 * cell,
      cell,
      file,
      rank
    };
  }

  function squareCenter(sq, flipped, rect) {
    const b = squareBox(sq, flipped, rect);
    return b ? { x: b.x, y: b.y, cell: b.cell } : null;
  }

  function setListening(on) {
    if (on === listening) return;
    listening = on;
    if (on) {
      window.addEventListener("scroll", onLayoutChange, { capture: true, passive: true });
      window.addEventListener("resize", onLayoutChange, { passive: true });
    } else {
      window.removeEventListener("scroll", onLayoutChange, { capture: true });
      window.removeEventListener("resize", onLayoutChange);
    }
  }

  function createEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        if (attrs[k] != null) node.setAttribute(k, String(attrs[k]));
      }
    }
    return node;
  }

  function buildDefs() {
    const defs = createEl("defs");
    const filter = createEl("filter", {
      id: "cm-arrow-glow",
      x: "-35%",
      y: "-35%",
      width: "170%",
      height: "170%"
    });
    filter.appendChild(
      createEl("feDropShadow", {
        dx: "0",
        dy: "2",
        stdDeviation: "3.2",
        "flood-color": "#000000",
        "flood-opacity": "0.55"
      })
    );
    defs.appendChild(filter);

    const neon = createEl("filter", {
      id: "cm-arrow-neon",
      x: "-50%",
      y: "-50%",
      width: "200%",
      height: "200%"
    });
    neon.appendChild(
      createEl("feGaussianBlur", {
        stdDeviation: "3.5",
        result: "blur"
      })
    );
    const merge = createEl("feMerge");
    merge.appendChild(createEl("feMergeNode", { in: "blur" }));
    merge.appendChild(createEl("feMergeNode", { in: "SourceGraphic" }));
    neon.appendChild(merge);
    defs.appendChild(neon);
    return defs;
  }

  function resolveColor(item, idx) {
    if (item.color) return item.color;
    if (item.isBrilliant) return "#22D3EE"; // Crisp Brilliant Cyan/Gold accent
    if (item.isVenomousTrap) return "#F97316"; // Trap Ember
    if (item.role === "threat") return styleCfg.colorThreat || "#EF4444";
    if (item.role === "lc0") return styleCfg.colorLc0 || "#F97316";
    if (item.role === "preview") return "#E4E4E7";
    const r = item.rank || idx + 1;
    if (r === 1) return styleCfg.colorPrimary || "#F5C518";
    if (r === 2) return styleCfg.colorSecondary || "#38BDF8";
    return styleCfg.colorTertiary || "#A3E635";
  }

  function isKnightJump(a, b) {
    const df = Math.abs(a.file - b.file);
    const dr = Math.abs(a.rank - b.rank);
    return (df === 1 && dr === 2) || (df === 2 && dr === 1);
  }

  function drawSquareHighlight(g, box, color, kind) {
    const pad = Math.max(1.5, box.cell * 0.04);
    const size = Math.max(4, box.cell - pad * 2);
    if (kind === "origin") {
      g.appendChild(
        createEl("rect", {
          x: box.left + pad,
          y: box.top + pad,
          width: size,
          height: size,
          rx: Math.max(3, box.cell * 0.1),
          fill: color,
          "fill-opacity": "0.14",
          stroke: color,
          "stroke-opacity": "0.45",
          "stroke-width": "1.6"
        })
      );
    } else if (kind === "target") {
      g.appendChild(
        createEl("rect", {
          x: box.left + pad,
          y: box.top + pad,
          width: size,
          height: size,
          rx: Math.max(3, box.cell * 0.1),
          fill: color,
          "fill-opacity": "0.22",
          stroke: color,
          "stroke-opacity": "0.82",
          "stroke-width": "2.4"
        })
      );
    } else if (kind === "threat") {
      g.appendChild(
        createEl("rect", {
          x: box.left + pad * 1.4,
          y: box.top + pad * 1.4,
          width: Math.max(4, box.cell - pad * 2.8),
          height: Math.max(4, box.cell - pad * 2.8),
          rx: Math.max(3, box.cell * 0.1),
          fill: "none",
          stroke: color,
          "stroke-opacity": "0.72",
          "stroke-width": "2",
          "stroke-dasharray": "5 4"
        })
      );
    }
  }

  // Corner Cornerstone Emblem for BRILLIANT (!!) or VENOMOUS TRAP (!?)
  function drawCornerBadge(g, box, badgeText, bgFill) {
    const r = Math.max(9, Math.min(15, box.cell * 0.21));
    const cx = box.left + box.cell - r * 0.72;
    const cy = box.top + r * 0.72;
    g.appendChild(
      createEl("circle", {
        cx,
        cy,
        r,
        fill: bgFill,
        stroke: "#0A0A0A",
        "stroke-width": "2",
        filter: "url(#cm-arrow-glow)"
      })
    );
    const t = createEl("text", {
      x: cx,
      y: cy + r * 0.36,
      "text-anchor": "middle",
      fill: "#0A0A0A",
      "font-size": Math.round(r * 1.05),
      "font-weight": "900",
      "font-family": '"Inter", -apple-system, sans-serif'
    });
    t.textContent = badgeText;
    g.appendChild(t);
  }

  function drawPillLabel(g, x, y, text, borderColor, cell) {
    if (!text) return;
    const fontSize = Math.max(9.5, Math.min(13, cell * 0.185));
    const padX = 6;
    const w = Math.max(24, text.length * (fontSize * 0.62) + padX * 2);
    const h = fontSize + 7;
    g.appendChild(
      createEl("rect", {
        x: x - w / 2,
        y: y - h / 2,
        width: w,
        height: h,
        rx: h / 2,
        fill: "#0A0A0A",
        "fill-opacity": "0.92",
        stroke: borderColor,
        "stroke-width": "1.4"
      })
    );
    const t = createEl("text", {
      x,
      y: y + fontSize * 0.35,
      "text-anchor": "middle",
      fill: "#FFFFFF",
      "font-size": fontSize,
      "font-weight": "700",
      "font-family": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    });
    t.textContent = text;
    g.appendChild(t);
  }

  function drawArrowItem(g, item, idx, flipped, rect) {
    const a = squareBox(item.from, flipped, rect);
    const b = squareBox(item.to, flipped, rect);
    if (!a || !b) return;

    const color = resolveColor(item, idx);
    const style = styleCfg.arrowStyle || "curved";
    const scale = Math.max(0.55, Math.min(1.5, Number(styleCfg.arrowScale) || 1.0));
    const baseOpacity = Math.max(0.2, Math.min(1, Number(styleCfg.arrowOpacity) || 0.88));
    const rankDecay = item.rank && item.rank > 1 ? Math.max(0.55, 1 - (item.rank - 1) * 0.13) : 1;
    const opacity = item.role === "threat" ? baseOpacity * 0.82 : baseOpacity * rankDecay;

    if (styleCfg.showSquareHighlights && item.rank === 1 && item.role !== "threat" && item.role !== "preview") {
      drawSquareHighlight(g, a, color, "origin");
      drawSquareHighlight(g, b, color, "target");
    } else if (styleCfg.showSquareHighlights && item.role === "threat") {
      drawSquareHighlight(g, b, color, "threat");
    }

    const group = createEl("g", {
      opacity: opacity.toFixed(2),
      filter: style === "neon" || item.isBrilliant ? "url(#cm-arrow-neon)" : "url(#cm-arrow-glow)"
    });

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const strokeFactor = style === "minimal" ? 0.085 : 0.145;
    const strokeW = Math.max(3, a.cell * strokeFactor * scale);
    const headLen = a.cell * (style === "minimal" ? 0.27 : 0.35) * scale;
    const headW = a.cell * (style === "minimal" ? 0.18 : 0.25) * scale;
    const dashed = item.dashed || item.role === "threat";

    let endUx = dx / dist;
    let endUy = dy / dist;
    let midX = (a.x + b.x) / 2;
    let midY = (a.y + b.y) / 2;

    if (style === "curved" && isKnightJump(a, b) && !dashed) {
      const elbowX = Math.abs(dx) > Math.abs(dy) ? b.x : a.x;
      const elbowY = Math.abs(dx) > Math.abs(dy) ? a.y : b.y;
      const ctrlX = (a.x + elbowX * 2 + b.x) / 4;
      const ctrlY = (a.y + elbowY * 2 + b.y) / 4;
      const tdX = b.x - ctrlX;
      const tdY = b.y - ctrlY;
      const tdLen = Math.hypot(tdX, tdY) || 1;
      endUx = tdX / tdLen;
      endUy = tdY / tdLen;

      const neckX = b.x - endUx * headLen;
      const neckY = b.y - endUy * headLen;
      const startX = a.x + ((ctrlX - a.x) / (Math.hypot(ctrlX - a.x, ctrlY - a.y) || 1)) * (a.cell * 0.12);
      const startY = a.y + ((ctrlY - a.y) / (Math.hypot(ctrlX - a.x, ctrlY - a.y) || 1)) * (a.cell * 0.12);

      const d = "M " + startX + " " + startY + " Q " + ctrlX + " " + ctrlY + " " + neckX + " " + neckY;
      group.appendChild(
        createEl("path", {
          d,
          fill: "none",
          stroke: color,
          "stroke-width": strokeW,
          "stroke-linecap": "round"
        })
      );
      midX = 0.25 * startX + 0.5 * ctrlX + 0.25 * neckX;
      midY = 0.25 * startY + 0.5 * ctrlY + 0.25 * neckY;
    } else {
      const startOffset = a.cell * 0.12;
      const sx = a.x + endUx * startOffset;
      const sy = a.y + endUy * startOffset;
      const neckX = b.x - endUx * headLen;
      const neckY = b.y - endUy * headLen;
      const lineAttrs = {
        x1: sx,
        y1: sy,
        x2: neckX,
        y2: neckY,
        stroke: color,
        "stroke-width": strokeW,
        "stroke-linecap": "round"
      };
      if (dashed) {
        lineAttrs["stroke-dasharray"] = Math.max(6, strokeW * 1.4) + " " + Math.max(5, strokeW * 1.1);
      }
      group.appendChild(createEl("line", lineAttrs));
      midX = (sx + neckX) / 2;
      midY = (sy + neckY) / 2;
    }

    const neckX = b.x - endUx * headLen;
    const neckY = b.y - endUy * headLen;
    const px = -endUy;
    const py = endUx;
    const p1 = b.x + "," + b.y;
    const p2 = neckX + px * headW + "," + (neckY + py * headW);
    const p3 = neckX - px * headW + "," + (neckY - py * headW);
    group.appendChild(
      createEl("polygon", {
        points: p1 + " " + p2 + " " + p3,
        fill: color
      })
    );

    group.appendChild(
      createEl("circle", {
        cx: a.x,
        cy: a.y,
        r: a.cell * (style === "minimal" ? 0.09 : 0.115) * scale,
        fill: style === "minimal" ? "#0A0A0A" : color,
        stroke: color,
        "stroke-width": style === "minimal" ? "2" : "0"
      })
    );

    g.appendChild(group);

    if (styleCfg.showArrowLabels && item.label) {
      drawPillLabel(g, midX, midY, item.label, color, a.cell);
    }

    if (item.rank === 1 && item.isBrilliant) {
      drawCornerBadge(g, b, "!!", "#22D3EE");
    } else if (item.rank === 1 && item.isVenomousTrap) {
      drawCornerBadge(g, b, "!?", "#F5C518");
    }
  }

  function render() {
    if (!svg) return;
    svg.textContent = "";
    const activeList = previewChain.length ? previewChain : items;
    if (!activeList.length) return;
    const el = boardEl();
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 80) return;

    svg.appendChild(buildDefs());
    const rootG = createEl("g");
    const flipped = detectFlipped(el);

    const ordered = activeList.slice().reverse();
    for (let i = 0; i < ordered.length; i++) {
      drawArrowItem(rootG, ordered[i], ordered.length - 1 - i, flipped, rect);
    }
    svg.appendChild(rootG);
  }

  function configure(settings) {
    if (!settings) return;
    styleCfg = Object.assign({}, styleCfg, {
      arrowStyle: settings.arrowStyle || "curved",
      arrowOpacity: settings.arrowOpacity != null ? Number(settings.arrowOpacity) : 0.88,
      arrowScale: settings.arrowScale != null ? Number(settings.arrowScale) : 1.0,
      showSquareHighlights: settings.showSquareHighlights !== false,
      showArrowLabels: settings.showArrowLabels !== false,
      colorPrimary: settings.colorPrimary || "#F5C518",
      colorSecondary: settings.colorSecondary || "#38BDF8",
      colorTertiary: settings.colorTertiary || "#A3E635",
      colorLc0: settings.colorLc0 || "#F97316",
      colorThreat: settings.colorThreat || "#EF4444"
    });
    render();
  }

  function show(list) {
    items = (list || []).filter((x) => x && x.from && x.to);
    ensureSvg();
    render();
    setListening(items.length > 0 || previewChain.length > 0);
  }

  function showPreview(chain) {
    previewChain = (chain || []).filter((x) => x && x.from && x.to);
    ensureSvg();
    render();
    setListening(items.length > 0 || previewChain.length > 0);
  }

  function clearPreview() {
    if (!previewChain.length) return;
    previewChain = [];
    render();
  }

  function clear() {
    items = [];
    previewChain = [];
    if (svg) svg.textContent = "";
    setListening(false);
  }

  return {
    show,
    showPreview,
    clearPreview,
    clear,
    configure,
    boardEl,
    detectFlipped,
    squareCenter
  };
})();
