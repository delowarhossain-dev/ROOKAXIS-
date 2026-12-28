// ROOKAXIS — Live Docked Board Evaluation Bar
// Smoothly docks alongside Chess.com & Lichess boards with White/Black advantage fill and mate/cp labels.

globalThis.CM = globalThis.CM || {};

CM.evalbar = (function () {
  let root = null;
  let whiteFill = null;
  let labelTop = null;
  let labelBottom = null;
  let visible = false;
  let side = "left";
  let lastScore = null; // White-perspective { cp } or { mate }
  let lastFlipped = false;

  function ensureDom() {
    if (root && root.isConnected) return root;
    root = document.createElement("div");
    root.id = "cm-evalbar";
    root.className = "cm-evalbar cm-hidden";
    root.setAttribute("aria-label", "Position Evaluation Bar");
    root.innerHTML =
      '<div class="cm-evalbar-track">' +
      '<div class="cm-evalbar-white" id="cm-evalbar-white"></div>' +
      '<div class="cm-evalbar-midline"></div>' +
      "</div>" +
      '<span class="cm-evalbar-label cm-evalbar-top" id="cm-evalbar-top"></span>' +
      '<span class="cm-evalbar-label cm-evalbar-bot" id="cm-evalbar-bot">0.0</span>';
    document.body.appendChild(root);
    whiteFill = root.querySelector("#cm-evalbar-white");
    labelTop = root.querySelector("#cm-evalbar-top");
    labelBottom = root.querySelector("#cm-evalbar-bot");
    return root;
  }

  // Convert White-perspective score to White fill percentage [3..97]
  function scoreToWhitePct(score) {
    if (!score) return 50;
    if (typeof score.mate === "number") {
      if (score.mate === 0) return 50;
      return score.mate > 0 ? 97 : 3;
    }
    if (typeof score.cp === "number") {
      // Smooth sigmoid curve similar to Lichess / Chess.com analysis bar
      const clamped = Math.max(-1200, Math.min(1200, score.cp));
      const winChance = 1 / (1 + Math.exp(-0.00368208 * clamped));
      return Math.max(4, Math.min(96, Math.round(winChance * 1000) / 10));
    }
    return 50;
  }

  function formatBadge(score) {
    if (!score) return "0.0";
    if (typeof score.mate === "number") {
      return "M" + Math.abs(score.mate);
    }
    if (typeof score.cp === "number") {
      const val = Math.abs(score.cp) / 100;
      return val >= 10 ? val.toFixed(0) : val.toFixed(1);
    }
    return "0.0";
  }

  function reposition() {
    if (!root) return;
    if (!visible) {
      root.classList.add("cm-hidden");
      return;
    }
    const board = CM.arrows && CM.arrows.boardEl ? CM.arrows.boardEl() : null;
    if (!board) {
      root.classList.add("cm-hidden");
      return;
    }
    const rect = board.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 120) {
      root.classList.add("cm-hidden");
      return;
    }

    const barW = Math.max(18, Math.min(26, Math.round(rect.width * 0.036)));
    const gap = 8;
    let left = side === "right" ? rect.right + gap : rect.left - barW - gap;
    if (left < 4) left = rect.right + gap;
    if (left + barW > window.innerWidth - 4) left = Math.max(4, rect.left - barW - gap);

    root.style.width = barW + "px";
    root.style.height = Math.round(rect.height) + "px";
    root.style.left = Math.round(left) + "px";
    root.style.top = Math.round(rect.top) + "px";
    root.classList.remove("cm-hidden");
  }

  function renderScore() {
    ensureDom();
    const whitePct = scoreToWhitePct(lastScore);
    const whiteWinning =
      !lastScore ||
      (typeof lastScore.mate === "number" ? lastScore.mate >= 0 : (lastScore.cp || 0) >= 0);

    // If board is NOT flipped, White is at the bottom; if flipped, White is at the top.
    root.classList.toggle("cm-evalbar-flipped", !!lastFlipped);
    if (whiteFill) {
      whiteFill.style.height = whitePct + "%";
    }

    const txt = formatBadge(lastScore);
    const whiteAtBottom = !lastFlipped;
    const showAtBottom = (whiteWinning && whiteAtBottom) || (!whiteWinning && !whiteAtBottom);

    if (labelBottom && labelTop) {
      if (showAtBottom) {
        labelBottom.textContent = txt;
        labelTop.textContent = "";
        labelBottom.className =
          "cm-evalbar-label cm-evalbar-bot " + (whiteAtBottom ? "cm-on-white" : "cm-on-black");
      } else {
        labelTop.textContent = txt;
        labelBottom.textContent = "";
        labelTop.className =
          "cm-evalbar-label cm-evalbar-top " + (whiteAtBottom ? "cm-on-black" : "cm-on-white");
      }
    }
    reposition();
  }

  function update(whiteScore, flipped) {
    lastScore = whiteScore || null;
    lastFlipped = !!flipped;
    if (visible) renderScore();
  }

  function configure(settings) {
    if (!settings) return;
    ensureDom();
    visible = !!(settings.showEvalBar && !settings.hiddenStealth && settings.enabled !== false);
    side = settings.evalBarSide === "right" ? "right" : "left";
    if (!visible) {
      root.classList.add("cm-hidden");
    } else {
      renderScore();
    }
  }

  function hide() {
    if (root) root.classList.add("cm-hidden");
  }

  return {
    update,
    configure,
    reposition,
    hide
  };
})();
