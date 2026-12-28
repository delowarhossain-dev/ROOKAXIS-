(() => {
  const q = (id) => document.getElementById(id);

  function save(partial) {
    chrome.runtime.sendMessage({ type: "saveSettings", settings: partial }).catch(() => {});
  }

  async function boot() {
    const [res, rlRes, gamRes] = await Promise.all([
      chrome.runtime.sendMessage({ type: "getStatus" }).catch(() => null),
      chrome.runtime.sendMessage({ type: "getRlMemory" }).catch(() => null),
      chrome.runtime.sendMessage({ type: "getGamification" }).catch(() => null)
    ]);
    if (!res || !res.settings) return;
    const s = res.settings;

    if (res.offscreen && res.offscreen.webgpu && res.offscreen.webgpu.shortBadge) {
      q("pop-iso").textContent = res.offscreen.webgpu.shortBadge;
    } else if (res.offscreen && res.offscreen.cortexWasmReady) {
      q("pop-iso").textContent = "WASM SIMD";
    }

    if (gamRes && gamRes.gamification) {
      const g = gamRes.gamification;
      const booksCount = g.books ? Object.keys(g.books).filter((k) => g.books[k] && g.books[k].count > 0).length : 0;
      const awardsCount = g.awards ? Object.keys(g.awards).length : 0;
      let lv = 1;
      let rem = Math.max(0, Math.floor(g.xp || 0));
      let need = 100;
      while (rem >= need && lv < 50) {
        rem -= need;
        lv++;
        need = Math.round(100 + (lv - 1) * 45);
      }
      if (q("pop-pass")) {
        q("pop-pass").textContent = "Lv " + lv + " · " + booksCount + "B/" + awardsCount + "A";
      }
    }

    if (rlRes && rlRes.rlMemory && rlRes.rlMemory.episodes > 0) {
      const m = rlRes.rlMemory;
      const wr = Math.round(((m.wins + 0.5 * m.draws) / m.episodes) * 100);
      q("pop-rl").textContent = "RL " + m.episodes + "g · " + wr + "%";
    }

    if (res.offscreen && Array.isArray(res.offscreen.customNets)) {
      const sel = q("pop-net");
      for (const c of res.offscreen.customNets) {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = (c.label || c.id) + " (Custom)";
        sel.appendChild(opt);
      }
    }

    q("pop-uimode").value =
      s.uiMode === "studio" && s.studioTab === "passport" ? "passport" : s.uiMode || "simple";
    q("pop-hud").checked = !s.hiddenStealth;
    q("pop-dynelo").checked = !!s.dynamicElo;
    q("pop-reflex").checked = !!s.milliReflexMode;
    q("pop-automove").checked = !!s.autoMove;
    q("pop-preset").value = s.strategyPreset || "unbeatable-gm";
    if (!q("pop-preset").value) q("pop-preset").value = "custom";
    q("pop-engine").value = s.engineMode || "tri";
    q("pop-net").value = s.lc0Network || "maia-1900";
    q("pop-lang").value = s.explainLang || "bn";
    q("pop-theme").value = s.theme || "graphite";

    q("pop-uimode").addEventListener("change", (e) => {
      if (e.target.value === "passport") {
        save({ uiMode: "studio", studioTab: "passport", hiddenStealth: false, collapsed: false });
      } else {
        save({ uiMode: e.target.value });
      }
    });

    q("pop-preset").addEventListener("change", async (e) => {
      const val = e.target.value;
      if (val === "custom") return;
      const out = await chrome.runtime
        .sendMessage({ type: "applyStrategyPreset", presetId: val })
        .catch(() => null);
      if (out && out.settings) {
        q("pop-engine").value = out.settings.engineMode;
        q("pop-net").value = out.settings.lc0Network;
        q("pop-dynelo").checked = !!out.settings.dynamicElo;
        q("pop-reflex").checked = !!out.settings.milliReflexMode;
      }
    });

    q("pop-hud").addEventListener("change", (e) => save({ hiddenStealth: !e.target.checked }));
    q("pop-dynelo").addEventListener("change", (e) => save({ dynamicElo: e.target.checked }));
    q("pop-reflex").addEventListener("change", (e) => save({ milliReflexMode: e.target.checked }));
    q("pop-automove").addEventListener("change", (e) => save({ autoMove: e.target.checked }));
    q("pop-engine").addEventListener("change", (e) => save({ engineMode: e.target.value }));
    q("pop-net").addEventListener("change", (e) => save({ lc0Network: e.target.value }));
    q("pop-lang").addEventListener("change", (e) => save({ explainLang: e.target.value }));
    q("pop-theme").addEventListener("change", (e) => save({ theme: e.target.value }));

    q("pop-reset-pos").addEventListener("click", () => {
      q("pop-hud").checked = true;
      save({ hiddenStealth: false, collapsed: false, hudPos: null });
    });
  }

  boot();
})();
