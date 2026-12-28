// ROOKAXIS v3.0 — Offscreen Multi-Engine, Cortex-WASM, Brilliance (!!),
// 2-Ply Venomous Trap Scanner & Sub-Millisecond Ponder-Tree Compute Host.

(() => {
  const BUNDLED_LC0_NETS = {
    "maia-1900": {
      id: "maia-1900",
      label: "Maia 1900 (Fast Master Human Net · 1.3 MB)",
      url: chrome.runtime.getURL("engine/lc0/weights/maia-1900.pb.gz")
    },
    "maia-1500": {
      id: "maia-1500",
      label: "Maia 1500 (Fast Club Human Net · 1.3 MB)",
      url: chrome.runtime.getURL("engine/lc0/weights/maia-1500.pb.gz")
    },
    "maia-1100": {
      id: "maia-1100",
      label: "Maia 1100 (Casual Human Net · 1.3 MB)",
      url: chrome.runtime.getURL("engine/lc0/weights/maia-1100.pb.gz")
    },
    embedded: {
      id: "embedded",
      label: "Lc0 T1-256x10 Transformer (GM Embedded · 37 MB)",
      url: null
    }
  };

  // Warm lightweight 4.6 KB cm-core.wasm tactical & MLP co-processor (do NOT auto-probe WebGPU in headless offscreen!)
  if (globalThis.CM && CM.cortex && CM.cortex.ensureWasm) {
    CM.cortex.ensureWasm().catch(() => {});
  }

  // ---------------- IndexedDB Custom Lc0 Weights Store ----------------
  const DB_NAME = "rookaxis_lc0_weights";
  const STORE_NAME = "networks";

  function openWeightsDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb-open-failed"));
    });
  }

  async function saveCustomNetwork(id, label, buffer) {
    const db = await openWeightsDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({
        id,
        label: label || id,
        bytes: buffer.byteLength,
        savedAt: Date.now(),
        buffer
      });
      tx.oncomplete = () => resolve({ id, label: label || id, bytes: buffer.byteLength });
      tx.onerror = () => reject(tx.error || new Error("idb-write-failed"));
    });
  }

  async function getCustomNetwork(id) {
    const db = await openWeightsDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("idb-read-failed"));
    });
  }

  async function listCustomNetworks() {
    const db = await openWeightsDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []).map((r) => ({
          id: r.id,
          label: r.label,
          bytes: r.bytes,
          savedAt: r.savedAt
        }));
        resolve(rows);
      };
      req.onerror = () => reject(req.error || new Error("idb-list-failed"));
    });
  }

  async function deleteCustomNetwork(id) {
    const db = await openWeightsDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error("idb-delete-failed"));
    });
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }

  function emitToTab(tabId, event, payload) {
    if (tabId == null) return;
    chrome.runtime
      .sendMessage({
        target: "bg-relay",
        tabId,
        event,
        payload
      })
      .catch(() => {});
  }

  // ---------------- Speculative Sub-Millisecond Ponder Cache ----------------
  const ponderCache = new Map();

  function normalizeFenKey(fen) {
    if (!fen) return "";
    return String(fen).trim().split(/\s+/).slice(0, 4).join(" ");
  }

  function ponderGet(fen, mode) {
    const key = normalizeFenKey(fen) + "|" + mode;
    const hit = ponderCache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.at > 180000) {
      ponderCache.delete(key);
      return null;
    }
    return hit.result;
  }

  function ponderSet(fen, mode, result) {
    if (!fen || !result || !result.best) return;
    if (ponderCache.size > 64) {
      const oldest = ponderCache.keys().next().value;
      ponderCache.delete(oldest);
    }
    ponderCache.set(normalizeFenKey(fen) + "|" + mode, {
      at: Date.now(),
      result
    });
  }

  function applyUciMoveToFen(fen, uci) {
    if (typeof Chess === "undefined" || !fen || !uci || uci.length < 4) return null;
    try {
      const g = new Chess(fen);
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length >= 5 ? uci.charAt(4) : undefined;
      let mv = null;
      try {
        mv = g.move(promotion ? { from, to, promotion } : { from, to });
      } catch (e) {}
      if (!mv && !promotion) {
        try {
          mv = g.move({ from, to, promotion: "q" });
        } catch (e) {}
      }
      return mv ? { fen: g.fen(), san: mv.san, captured: mv.captured || null, to } : null;
    } catch (e) {
      return null;
    }
  }

  function isLegalUciOnFen(fen, uci) {
    return !!applyUciMoveToFen(fen, uci);
  }

  function firstLegalFallbackUci(fen) {
    if (typeof Chess === "undefined" || !fen) return null;
    try {
      const g = new Chess(fen);
      const legals = g.moves({ verbose: true });
      if (!legals.length) return null;
      const m = legals[0];
      return m.from + m.to + (m.promotion || "");
    } catch (e) {
      return null;
    }
  }
  // ---------------- Generic UCI Parser ----------------
  function parseUciInfo(line, bucket, engineTag, policyPriorRef) {
    const pvM = line.match(/\bpv (.+)$/);
    if (!pvM) return false;
    const depthM = line.match(/\bdepth (\d+)/);
    const seldepthM = line.match(/\bseldepth (\d+)/);
    const multipvM = line.match(/\bmultipv (\d+)/);
    const cpM = line.match(/\bscore cp (-?\d+)/);
    const mateM = line.match(/\bscore mate (-?\d+)/);
    const nodesM = line.match(/\bnodes (\d+)/);
    const npsM = line.match(/\bnps (\d+)/);
    const timeM = line.match(/\btime (\d+)/);
    const wdlM = line.match(/\bwdl (\d+) (\d+) (\d+)/);
    const mlhM = line.match(/\bmovesleft (\d+)/);

    const isBound = /\b(?:upperbound|lowerbound)\b/.test(line);
    const multipv = multipvM ? Number(multipvM[1]) : 1;
    const prev = bucket[multipv];
    // Never overwrite a completed exact PV line with an incomplete aspiration-window fail bound!
    if (isBound && prev && !prev.isBound) {
      return false;
    }

    const pv = pvM[1].trim().split(/\s+/);
    const entry = {
      engine: engineTag,
      depth: depthM ? Number(depthM[1]) : 0,
      seldepth: seldepthM ? Number(seldepthM[1]) : 0,
      multipv,
      isBound,
      score: mateM
        ? { mate: Number(mateM[1]) }
        : cpM
        ? { cp: Number(cpM[1]) }
        : null,
      wdl: wdlM
        ? { w: Number(wdlM[1]), d: Number(wdlM[2]), l: Number(wdlM[3]) }
        : null,
      movesLeft: mlhM ? Number(mlhM[1]) : null,
      nodes: nodesM ? Number(nodesM[1]) : 0,
      nps: npsM ? Number(npsM[1]) : 0,
      timeMs: timeM ? Number(timeM[1]) : 0,
      pv
    };

    if (policyPriorRef && engineTag === "lc0" && pv[0] && !policyPriorRef[multipv] && entry.depth <= 2) {
      policyPriorRef[multipv] = {
        uci: pv[0],
        rank: multipv,
        score: entry.score,
        wdl: entry.wdl
      };
    }

    if (!prev || prev.isBound || entry.nodes >= prev.nodes || entry.depth >= prev.depth) {
      bucket[multipv] = entry;
      return true;
    }
    return false;
  }

  // ---------------- Base UCI Runner Factory (v4.1 Zero-Desync, Zero-OOM State Machine) ----------------
  function createUciRunner(tag, spawnFn) {
    let transport = null;
    let ready = false;
    let starting = null;
    let searching = false;
    let pendingReq = null;
    let activeReq = null;
    let infoLines = {};
    let policyPriors = {};
    let waiters = [];
    let lastProgressSent = 0;
    let appliedOpts = {};
    let stopTimer = null;
    let searchGuardTimer = null;
    let staleBestmoveIgnoreCount = 0;

    function clearRunnerTimers() {
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      if (searchGuardTimer) {
        clearTimeout(searchGuardTimer);
        searchGuardTimer = null;
      }
    }

    function failWaiters(err) {
      const ws = waiters;
      waiters = [];
      for (const w of ws) {
        clearTimeout(w.timer);
        w.reject(err);
      }
    }

    function waitLine(test, timeoutMs) {
      const match = typeof test === "string" ? (l) => l.indexOf(test) === 0 : test;
      return new Promise((resolve, reject) => {
        const entry = {
          match,
          resolve: (l) => {
            clearTimeout(entry.timer);
            resolve(l);
          },
          reject,
          timer: setTimeout(() => {
            const idx = waiters.indexOf(entry);
            if (idx >= 0) waiters.splice(idx, 1);
            reject(new Error(tag + "-timeout"));
          }, timeoutMs)
        };
        waiters.push(entry);
      });
    }

    function sendRaw(cmd) {
      if (transport && transport.send) {
        try {
          transport.send(cmd);
        } catch (e) {}
      }
    }

    function emitProgressSnapshot(force) {
      if (!activeReq || staleBestmoveIgnoreCount > 0) return;
      const now = Date.now();
      if (!force && now - lastProgressSent < 110) return;
      lastProgressSent = now;
      const pv1 = infoLines[1];
      const best = pv1 && pv1.pv && pv1.pv[0] ? pv1.pv[0] : null;
      if (!best) return;
      if (activeReq.onProgress) {
        activeReq.onProgress({
          engine: tag,
          best,
          ponder: pv1.pv[1] || null,
          lines: Object.assign({}, infoLines),
          policyPriors: Object.assign({}, policyPriors),
          partial: true
        });
      }
    }

    function finishOrAdvance(snapshot) {
      clearRunnerTimers();
      searching = false;
      infoLines = {};
      policyPriors = {};
      const finishedReq = activeReq;
      activeReq = null;

      if (pendingReq) {
        const next = pendingReq;
        pendingReq = null;
        beginSearch(next).catch((err) => {
          if (next.onError) next.onError(String((err && err.message) || err));
        });
        return;
      }

      if (finishedReq && finishedReq.onDone) {
        finishedReq.onDone(snapshot);
      }
    }

    function onBestmove(line) {
      // CRITICAL UCI SYNC FIX: If a previous search timed out on `stop` and we already moved on,
      // swallow its delayed `bestmove` so it NEVER pollutes or prematurely ends the current search!
      if (staleBestmoveIgnoreCount > 0) {
        staleBestmoveIgnoreCount--;
        infoLines = {};
        policyPriors = {};
        return;
      }
      const m = line.match(/^bestmove (\S+)(?:\s+ponder\s+(\S+))?/);
      let best = m ? m[1] : null;
      if (best === "(none)") best = null;
      const ponder = m && m[2] && m[2] !== "(none)" ? m[2] : null;
      const snapshot = {
        engine: tag,
        best: best || (infoLines[1] && infoLines[1].pv && infoLines[1].pv[0]) || null,
        ponder: ponder || (infoLines[1] && infoLines[1].pv && infoLines[1].pv[1]) || null,
        lines: Object.assign({}, infoLines),
        policyPriors: Object.assign({}, policyPriors),
        partial: false
      };
      finishOrAdvance(snapshot);
    }

    function armStopWatchdog() {
      if (stopTimer) return; // already armed for the current stop
      const patienceMs = tag === "lc0" ? 950 : 330;
      stopTimer = setTimeout(() => {
        stopTimer = null;
        if (!searching) return;
        // Mark 1 expected delayed `bestmove` to be swallowed when the worker eventually finishes stopping
        staleBestmoveIgnoreCount++;
        const partialBest = infoLines[1] && infoLines[1].pv ? infoLines[1].pv[0] : null;
        const fallbackSnap = {
          engine: tag,
          best: partialBest,
          ponder: (infoLines[1] && infoLines[1].pv && infoLines[1].pv[1]) || null,
          lines: Object.assign({}, infoLines),
          policyPriors: Object.assign({}, policyPriors),
          partial: false,
          forcedStop: true
        };
        // Only recycle a worker if 5+ consecutive searches completely wedged (prevents 400MB Lc0 respawn OOM!)
        if (staleBestmoveIgnoreCount >= 5 && ready && transport) {
          const queued = pendingReq;
          cleanup();
          if (queued) {
            ensure(queued.initConfig || {})
              .then(() => beginSearch(queued))
              .catch((err) => {
                if (queued.onError) queued.onError(String((err && err.message) || err));
              });
          }
          return;
        }
        finishOrAdvance(fallbackSnap);
      }, patienceMs);
    }

    function handleLine(line) {
      if (typeof line !== "string" || !line) return;
      const trimmed = line.trim();
      if (!trimmed) return;
      if (trimmed.indexOf("info ") === 0) {
        if (staleBestmoveIgnoreCount === 0 && parseUciInfo(trimmed, infoLines, tag, policyPriors)) {
          emitProgressSnapshot(false);
        }
      } else if (trimmed.indexOf("bestmove ") === 0) {
        onBestmove(trimmed);
      }
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].match(trimmed)) {
          const w = waiters.splice(i, 1)[0];
          clearTimeout(w.timer);
          w.resolve(trimmed);
        }
      }
    }

    function cleanup() {
      clearRunnerTimers();
      if (transport && transport.close) {
        try {
          transport.close();
        } catch (e) {}
      }
      transport = null;
      ready = false;
      searching = false;
      pendingReq = null;
      activeReq = null;
      staleBestmoveIgnoreCount = 0;
      infoLines = {};
      policyPriors = {};
      appliedOpts = {};
      failWaiters(new Error(tag + "-reset"));
    }

    async function ensure(initConfig) {
      if (ready && transport) {
        if (transport.reconfigure) {
          await transport.reconfigure(initConfig || {}, { waitLine, sendRaw, appliedOpts });
        }
        return;
      }
      if (starting) return starting;
      starting = (async () => {
        cleanup();
        transport = await spawnFn({
          initConfig: initConfig || {},
          handleLine,
          waitLine,
          onFatal: (errMsg) => {
            const active = activeReq;
            cleanup();
            if (active && active.onError) active.onError(errMsg || tag + "-crashed");
          }
        });
        ready = true;
        searching = false;
        staleBestmoveIgnoreCount = 0;
        infoLines = {};
        policyPriors = {};
        if (transport.reconfigure) {
          await transport.reconfigure(initConfig || {}, { waitLine, sendRaw, appliedOpts });
        }
      })().finally(() => {
        starting = null;
      });
      return starting;
    }

    function setOptIfChanged(name, val) {
      const sVal = String(val);
      if (appliedOpts[name] === sVal) return;
      appliedOpts[name] = sVal;
      sendRaw("setoption name " + name + " value " + sVal);
    }

    async function beginSearch(req) {
      if (!ready || !transport) return;
      clearRunnerTimers();
      infoLines = {};
      policyPriors = {};
      activeReq = req;
      lastProgressSent = 0;

      if (transport.beforeSearch) {
        try {
          await transport.beforeSearch(req, { setOptIfChanged, waitLine, sendRaw, appliedOpts });
        } catch (err) {
          activeReq = null;
          if (req.onError) req.onError(String((err && err.message) || err));
          return;
        }
      }

      if (pendingReq) {
        const next = pendingReq;
        pendingReq = null;
        activeReq = null;
        return beginSearch(next);
      }

      const multipv = Math.max(1, Math.min(5, Number(req.multipv) || 1));
      setOptIfChanged("MultiPV", multipv);
      sendRaw("position fen " + req.fen);
      sendRaw(req.goCmd);
      searching = true;

      const maxSearchMs = Math.max(600, Math.min(8000, Number(req.maxSearchMs) || 3500));
      searchGuardTimer = setTimeout(() => {
        searchGuardTimer = null;
        if (searching && activeReq === req) {
          sendRaw("stop");
          armStopWatchdog();
        }
      }, maxSearchMs);
    }

    async function search(req) {
      await ensure(req.initConfig || {});
      if (searching) {
        pendingReq = req;
        activeReq = null;
        sendRaw("stop");
        armStopWatchdog();
        return;
      }
      await beginSearch(req);
    }

    function stop() {
      pendingReq = null;
      activeReq = null;
      if (searching && transport) {
        sendRaw("stop");
        armStopWatchdog();
      }
    }

    return {
      tag,
      ensure,
      search,
      stop,
      shutdown: cleanup,
      isReady: () => ready && !!transport,
      isSearching: () => searching
    };
  }

  function spawnStockfishWorker(tag, hashMb) {
    return createUciRunner(tag, async ({ handleLine, waitLine, onFatal }) => {
      const jsUrl = chrome.runtime.getURL("engine/stockfish-19-lite-single.js");
      const wasmUrl = chrome.runtime.getURL("engine/stockfish-19-lite-single.wasm");
      const w = new Worker(jsUrl + "#" + encodeURIComponent(wasmUrl));
      w.onmessage = (ev) => {
        if (typeof ev.data === "string") handleLine(ev.data);
      };
      w.onerror = (e) => onFatal("Stockfish worker error: " + ((e && e.message) || "unknown"));

      const uciP = waitLine("uciok", 25000);
      w.postMessage("uci");
      await uciP;
      w.postMessage("setoption name UCI_ShowWDL value true");
      w.postMessage("setoption name Hash value " + (hashMb || 64));
      const rdyP = waitLine("readyok", 15000);
      w.postMessage("isready");
      await rdyP;

      return {
        send: (cmd) => w.postMessage(cmd),
        close: () => w.terminate(),
        beforeSearch: async (req, { setOptIfChanged }) => {
          const cfg = req.options || {};
          setOptIfChanged("UCI_ShowWDL", "true");
          if (tag === "sf19") {
            setOptIfChanged("Hash", Math.max(16, Math.min(256, Number(cfg.sfHash) || 64)));
          }
          if (tag === "sf19" && cfg.sfLimitStrength) {
            setOptIfChanged("UCI_LimitStrength", "true");
            setOptIfChanged("UCI_Elo", Math.max(1320, Math.min(3190, Number(cfg.sfElo) || 2400)));
          } else {
            setOptIfChanged("UCI_LimitStrength", "false");
            setOptIfChanged("Skill Level", tag === "sf19" ? Math.max(0, Math.min(20, Number(cfg.sfSkill ?? 20))) : 20);
          }
        }
      };
    });
  }

  // Primary Stockfish 19 NNUE Runner (64 MB Transposition Hash) + Auxiliary Co-Processor!
  const sfRunner = spawnStockfishWorker("sf19", 64);
  const sfAuxRunner = spawnStockfishWorker("sfAux", 16);

  // ---------------- 2. Leela Chess Zero v0.34 WASM Runner (Lazy On-Demand, 1 Thread Low-CPU) ----------------
  const lc0Runner = createUciRunner("lc0", async ({ initConfig, handleLine, waitLine, onFatal }) => {
    if (!self.crossOriginIsolated || typeof SharedArrayBuffer === "undefined") {
      throw new Error("Cross-origin isolation unavailable for Lc0 WASM threads");
    }
    const threads = Math.max(1, Math.min(2, Number(initConfig.lc0Threads) || 1));
    const workerUrl = chrome.runtime.getURL("engine/lc0/lc0-worker.js") + "?threads=" + threads;
    const w = new Worker(workerUrl, { type: "module" });

    let loadedNetId = "embedded";
    let weightWaiter = null;

    w.onmessage = (ev) => {
      const d = ev.data;
      if (typeof d === "string") {
        handleLine(d);
        return;
      }
      if (d && typeof d === "object") {
        if (d.type === "weightsLoaded") {
          loadedNetId = d.networkId;
          if (weightWaiter) {
            const resolve = weightWaiter.resolve;
            clearTimeout(weightWaiter.timer);
            weightWaiter = null;
            resolve(d.networkId);
          }
        } else if (d.type === "error") {
          if (weightWaiter) {
            const reject = weightWaiter.reject;
            clearTimeout(weightWaiter.timer);
            weightWaiter = null;
            reject(new Error(d.message || "lc0-weights-error"));
          } else if (d.fatal) {
            onFatal(d.message || "Lc0 fatal error");
          }
        }
      }
    };
    w.onerror = (e) => onFatal("Lc0 worker error: " + ((e && e.message) || "unknown"));

    const uciP = waitLine("uciok", 45000);
    w.postMessage("uci");
    await uciP;

    w.postMessage("setoption name UCI_ShowWDL value true");
    w.postMessage("setoption name UCI_ShowMovesLeft value true");
    w.postMessage("setoption name ScoreType value centipawn");

    const rdyP = waitLine("readyok", 25000);
    w.postMessage("isready");
    await rdyP;

    async function ensureNetworkLoaded(netId) {
      const want = netId || "maia-1900";
      if (loadedNetId === want) return;

      const p = new Promise((resolve, reject) => {
        weightWaiter = {
          resolve,
          reject,
          timer: setTimeout(() => {
            weightWaiter = null;
            reject(new Error("Lc0 weights load timed out"));
          }, 40000)
        };
      });

      if (want === "embedded") {
        w.postMessage({ type: "loadWeights", networkId: "embedded" });
      } else if (BUNDLED_LC0_NETS[want] && BUNDLED_LC0_NETS[want].url) {
        w.postMessage({
          type: "loadWeights",
          networkId: want,
          url: BUNDLED_LC0_NETS[want].url
        });
      } else {
        const custom = await getCustomNetwork(want);
        if (!custom || !custom.buffer) {
          if (weightWaiter) {
            clearTimeout(weightWaiter.timer);
            weightWaiter = null;
          }
          return ensureNetworkLoaded("maia-1900");
        }
        const copy = custom.buffer.slice(0);
        w.postMessage({ type: "loadWeights", networkId: want, buffer: copy });
      }
      await p;
      const readyAfter = waitLine("readyok", 25000);
      w.postMessage("isready");
      await readyAfter;
    }

    await ensureNetworkLoaded(initConfig.lc0Network || "maia-1900");

    return {
      send: (cmd) => w.postMessage(cmd),
      close: () => w.terminate(),
      reconfigure: async (cfg) => {
        if (cfg && cfg.lc0Network) {
          await ensureNetworkLoaded(cfg.lc0Network);
        }
      },
      beforeSearch: async (req, { setOptIfChanged }) => {
        const cfg = req.options || {};
        await ensureNetworkLoaded(cfg.lc0Network || "maia-1900");
        setOptIfChanged("UCI_ShowWDL", "true");
        setOptIfChanged("UCI_ShowMovesLeft", "true");
        setOptIfChanged("ScoreType", cfg.lc0ScoreType || "centipawn");
        if (cfg.lc0Cpuct != null) setOptIfChanged("CPuct", Number(cfg.lc0Cpuct).toFixed(3));
        if (cfg.lc0PolicyTemp != null) {
          setOptIfChanged("PolicyTemperature", Number(cfg.lc0PolicyTemp).toFixed(3));
        }
        if (cfg.lc0Temp != null) {
          setOptIfChanged("Temperature", Number(cfg.lc0Temp).toFixed(3));
        }

        let effectiveContempt = Number(cfg.lc0Contempt) || 0;
        if (cfg.autoContempt) {
          const hintCp = Number(cfg.lastEvalHintCp) || 0;
          const oppLowClock = !!(cfg.oppClockMs && cfg.myClockMs && cfg.oppClockMs < 20000 && cfg.myClockMs > 35000);
          if (hintCp >= -45 && hintCp <= 95) {
            effectiveContempt = Math.max(effectiveContempt, oppLowClock ? 90 : 58);
          } else if (hintCp < -95) {
            effectiveContempt = 0;
          }
        }

        const cMode = cfg.lc0ContemptMode || "play";
        setOptIfChanged("ContemptMode", cMode);
        if (cMode !== "disable") {
          setOptIfChanged("Contempt", String(Math.round(effectiveContempt)));
        }
      }
    };
  });

  // ---------------- 3. Local Native GPU WebSocket Bridge Runner ----------------
  let currentBridgeUrl = "ws://127.0.0.1:8765";
  const bridgeRunner = createUciRunner("bridge", async ({ initConfig, handleLine, waitLine, onFatal }) => {
    const wsUrl = (initConfig && initConfig.bridgeUrl) || currentBridgeUrl || "ws://127.0.0.1:8765";
    currentBridgeUrl = wsUrl;
    const ws = await new Promise((resolve, reject) => {
      let settled = false;
      let sock;
      try {
        sock = new WebSocket(wsUrl);
      } catch (err) {
        reject(new Error("Invalid bridge WebSocket URL"));
        return;
      }
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            sock.close();
          } catch (e) {}
          reject(new Error("Local UCI bridge unreachable at " + wsUrl));
        }
      }, 4500);
      sock.onopen = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(sock);
        }
      };
      sock.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error("Local UCI bridge offline (" + wsUrl + "). Run: node tools/local-uci-bridge.js"));
        }
      };
    });

    ws.onmessage = (ev) => {
      if (typeof ev.data === "string") {
        const lines = ev.data.split(/\r?\n/);
        for (const l of lines) handleLine(l);
      }
    };
    ws.onclose = () => onFatal("Local UCI bridge disconnected");
    ws.onerror = () => onFatal("Local UCI bridge connection error");

    const uciP = waitLine("uciok", 10000);
    ws.send("uci");
    await uciP;
    ws.send("setoption name UCI_ShowWDL value true");
    const rdyP = waitLine("readyok", 10000);
    ws.send("isready");
    await rdyP;

    return {
      send: (cmd) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(cmd);
      },
      close: () => {
        try {
          ws.close();
        } catch (e) {}
      }
    };
  });

  // ---------------- 2-Ply Venomous Trap Cliff Probe (via Auxiliary Stockfish Worker) ----------------
  function probeAuxPosition(fen, depth, multipv, timeoutMs) {
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          sfAuxRunner.stop();
          resolve(null);
        }
      }, timeoutMs || 280);

      sfAuxRunner
        .search({
          fen,
          multipv: multipv || 3,
          goCmd: "go depth " + (depth || 6),
          options: {},
          initConfig: {},
          onDone: (snap) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(snap);
            }
          },
          onError: () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(null);
            }
          }
        })
        .catch(() => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(null);
          }
        });
    });
  }

  function scoreToNumericCp(score) {
    if (!score) return 0;
    if (typeof score.mate === "number") {
      if (score.mate === 0) return 0;
      return score.mate > 0 ? 3000 - Math.abs(score.mate) * 10 : -3000 + Math.abs(score.mate) * 10;
    }
    return Number(score.cp) || 0;
  }

  function estimateWdlFromCp(cp) {
    const win = 1 / (1 + Math.exp(-0.00368208 * cp));
    const loss = 1 / (1 + Math.exp(0.00368208 * cp));
    const draw = Math.max(0.04, 0.36 * Math.exp(-Math.pow(cp / 260, 2)));
    const sum = win + draw + loss;
    return {
      w: Math.round((win / sum) * 1000),
      d: Math.round((draw / sum) * 1000),
      l: Math.round((loss / sum) * 1000)
    };
  }

  // Scan top candidate moves for 2-Ply Refutation Cliffs ("Venomous Human Traps")
  async function scanCandidateTraps(fen, sfSnap, lcSnap, options, activeReqCheck) {
    const trapMap = {};
    if (!options || options.trapHunter === false || !sfSnap || !sfSnap.lines) return trapMap;
    if (options.myClockMs && options.myClockMs < 15000) return trapMap; // Skip trap probe in <15s time scramble

    const sfLines = sfSnap.lines || {};
    const top1 = sfLines[1];
    if (!top1) return trapMap;
    const sfTopCp = scoreToNumericCp(top1.score);
    // Don't gamble traps if already crushing (+450cp) or desperate (-320cp)
    if (sfTopCp > 450 || sfTopCp < -300) return trapMap;

    const maxTrapRisk = Math.max(15, Math.min(170, Number(options.maxTrapRiskCp ?? 95)));
    const oppSuscept = Math.max(0.2, Math.min(0.96, (Number(options.oppTrapSusceptibility) || 55) / 100));

    // Gather up to 3 intriguing moves to probe (SF #1..#4 + Lc0/Maia #1)
    const toProbe = [];
    const seen = new Set();
    const pushProbe = (uci, sfCp) => {
      if (!uci || seen.has(uci) || toProbe.length >= 3) return;
      if (sfCp != null && sfTopCp - sfCp > maxTrapRisk) return;
      seen.add(uci);
      toProbe.push({ uci, sfCp });
    };

    for (let k = 1; k <= 4; k++) {
      const ln = sfLines[k];
      if (ln && ln.pv && ln.pv[0]) pushProbe(ln.pv[0], scoreToNumericCp(ln.score));
    }
    if (lcSnap && lcSnap.best) pushProbe(lcSnap.best, null);

    const trapStartedAt = performance.now();
    for (const item of toProbe) {
      if (activeReqCheck && !activeReqCheck()) break;
      if (performance.now() - trapStartedAt > 185) break; // Hard 185ms cap on trap probes so games never lag
      const applied = applyUciMoveToFen(fen, item.uci);
      if (!applied) continue;

      const replySnap = await probeAuxPosition(applied.fen, 5, 3, 95);
      if (!replySnap || !replySnap.lines || !replySnap.lines[1] || !replySnap.lines[2]) continue;

      const r1 = replySnap.lines[1];
      const r2 = replySnap.lines[2];
      const oppBestCp = scoreToNumericCp(r1.score);
      const oppSecondCp = scoreToNumericCp(r2.score);

      // Cliff = how much worse opponent gets if they miss their SOLE best move `r1`!
      const cliffCp = oppBestCp - oppSecondCp;
      if (cliffCp < 155) continue;

      // Worst-case safety check: even if opponent finds `r1`, our position (-oppBestCp) must not be ruined!
      const ourWorstCp = -oppBestCp;
      if (ourWorstCp < sfTopCp - maxTrapRisk - 35 || ourWorstCp < -210) continue;

      const r1Uci = r1.pv && r1.pv[0] ? r1.pv[0] : "";
      const r2Uci = r2.pv && r2.pv[0] ? r2.pv[0] : "";

      // Check if capturing our moved piece on `applied.to` is NOT `r1` ("Poisoned Sacrifice Bait"!)
      const r1CapturesMoved = r1Uci.slice(2, 4) === applied.to;
      const r2CapturesMoved = r2Uci.slice(2, 4) === applied.to;
      const poisonedBait = !r1CapturesMoved && (r2CapturesMoved || (CM.cortex && CM.cortex.analyzeMoveTactics(fen, item.uci).isSacrifice));

      const cliffSigmoid = 1 / (1 + Math.exp(-(cliffCp - 155) / 55));
      let trapProb = cliffSigmoid * (0.62 + oppSuscept * 0.34) + (poisonedBait ? 0.16 : 0);
      trapProb = Math.max(0.15, Math.min(0.96, trapProb));

      trapMap[item.uci] = {
        refutationCliffCp: Math.round(cliffCp),
        trapProbPct: Math.round(trapProb * 100),
        onlyDefenseUci: r1Uci,
        baitMoveUci: r2Uci,
        ourGainOnBaitCp: Math.round(-oppSecondCp),
        ourWorstCp: Math.round(ourWorstCp),
        poisonedBait
      };
    }

    return trapMap;
  }

  // ---------------- Cortex-MLP + Brilliance (!!) + Trap v3.0 Arbiter ----------------
  function arbiterSynthesizeV3(fen, sfSnap, lcSnap, trapMap, options, partial) {
    const sfLines = (sfSnap && sfSnap.lines) || {};
    const lcLines = (lcSnap && lcSnap.lines) || {};
    const priors = (lcSnap && lcSnap.policyPriors) || {};
    const sfBest = sfSnap && sfSnap.best ? sfSnap.best : null;
    const lcBest = lcSnap && lcSnap.best ? lcSnap.best : null;
    const maiaInstinct = (priors[1] && priors[1].uci) || lcBest || null;

    if (!sfSnap && !lcSnap) return null;
    if (!sfSnap) {
      const tac = globalThis.CM && CM.cortex ? CM.cortex.analyzeMoveTactics(fen, lcBest) : { motifs: [], seeCp: 0 };
      return {
        ...lcSnap,
        engine: "tri",
        partial,
        consensus: false,
        sfBest: null,
        lcBest,
        maiaBest: maiaInstinct,
        arbiterReason: "Lc0 Neural Lead",
        moveBadge: tac.isSacrifice ? "BRILLIANT !!" : "NEURAL",
        tactics: tac,
        humanFitPct: 95,
        candidateProbs: lcBest ? [{ uci: lcBest, probPct: 100, badge: "LC0" }] : []
      };
    }

    const sfTopLine = sfLines[1];
    const sfTopCp = sfTopLine ? scoreToNumericCp(sfTopLine.score) : 0;
    const sfSecondCp = sfLines[2] ? scoreToNumericCp(sfLines[2].score) : sfTopCp - 80;
    const topCpCliff = Math.max(0, sfTopCp - sfSecondCp);
    const hasForcedMate = !!(
      sfTopLine &&
      sfTopLine.score &&
      typeof sfTopLine.score.mate === "number" &&
      sfTopLine.score.mate > 0
    );

    const rlAdj = (options && options.rlAdjustments) || {};
    const strictUnbeatable = !!(
      options &&
      !options.dynamicElo &&
      (options.strictUnbeatable ||
        options.strategyPreset === "unbeatable-gm" ||
        Number(options.blunderShieldCp) === 0)
    );
    const shieldToleranceCp = strictUnbeatable
      ? 0
      : Math.max(
          0,
          Math.min(180, Number(options.blunderShieldCp ?? 24) + Number(rlAdj.shieldDeltaCp || 0))
        );
    const maxTrapRiskCp = Math.max(15, Math.min(180, Number(options.maxTrapRiskCp ?? 95)));
    const maiaWeight = Math.max(0, Math.min(1, Number(options.maiaHumanWeight ?? 0.50)));
    const winMaximizer = Math.max(
      0,
      Math.min(0.45, Number(options.winMaximizer ?? 0.20) + Number(rlAdj.winMaxDelta || 0))
    );
    const brillianceBoost = Math.max(
      0,
      Math.min(1, Number(options.brillianceBoost ?? 0.65) + Number(rlAdj.brillianceDelta || 0))
    );
    const crazyMode = !!(options.trapHunter !== false && brillianceBoost >= 0.45);

    // Collect candidates
    const candidates = new Map();
    for (const k of Object.keys(sfLines)) {
      const ln = sfLines[k];
      const uci = ln && ln.pv && ln.pv[0];
      if (!uci) continue;
      candidates.set(uci, {
        uci,
        sfRank: Number(k),
        sfLine: ln,
        sfCp: scoreToNumericCp(ln.score),
        lcRank: null,
        lcLine: null,
        priorRank: null
      });
    }
    for (const k of Object.keys(lcLines)) {
      const ln = lcLines[k];
      const uci = ln && ln.pv && ln.pv[0];
      if (!uci) continue;
      const existing = candidates.get(uci) || {
        uci,
        sfRank: null,
        sfLine: null,
        sfCp: null,
        lcRank: null,
        lcLine: null,
        priorRank: null
      };
      existing.lcRank = Number(k);
      existing.lcLine = ln;
      candidates.set(uci, existing);
    }
    for (const k of Object.keys(priors)) {
      const pr = priors[k];
      if (pr && pr.uci && candidates.has(pr.uci)) {
        candidates.get(pr.uci).priorRank = Number(k);
      }
    }

    // Forced Checkmate Immediate Lock
    if (hasForcedMate && sfBest) {
      const mateTac = globalThis.CM && CM.cortex ? CM.cortex.analyzeMoveTactics(fen, sfBest) : { motifs: [], seeCp: 0 };
      const mateBadge = mateTac.isSacrifice ? "BRILLIANT !!" : "FORCED MATE";
      return {
        engine: "tri",
        best: sfBest,
        ponder: sfSnap.ponder,
        lines: sfLines,
        partial,
        consensus: sfBest === lcBest,
        sfBest,
        lcBest,
        maiaBest: maiaInstinct,
        sfSnapshot: sfSnap,
        lc0Snapshot: lcSnap,
        arbiterReason: mateTac.isSacrifice ? "Brilliant Mate Sacrifice !!" : "Forced Mate Lock",
        moveBadge: mateBadge,
        isBrilliant: !!mateTac.isSacrifice,
        tactics: mateTac,
        humanFitPct: sfBest === maiaInstinct ? 98 : 86,
        cpLossVsSf: 0,
        candidateProbs: [{ uci: sfBest, probPct: 100, badge: mateBadge, seeCp: mateTac.seeCp, motifs: mateTac.motifs }]
      };
    }

    // Unbeatable Grandmaster Zero-CPL Strict Lock (~3400+ Elo: zero gambles, zero heuristic overrides, zero blunders!)
    if (strictUnbeatable && sfBest) {
      const gmTac =
        globalThis.CM && CM.cortex
          ? CM.cortex.analyzeMoveTactics(fen, sfBest)
          : { motifs: [], seeCp: 0, isSacrifice: false, motifMask: 0 };
      const topDepth = (sfTopLine && Number(sfTopLine.depth)) || 0;
      const isSoundGmSac = !!(
        gmTac.isSacrifice &&
        gmTac.seeCp <= -85 &&
        sfTopCp >= -15 &&
        topDepth >= 12
      );
      const gmBadge = isSoundGmSac ? "BRILLIANT !!" : gmTac.motifMask > 0 ? "TACTICAL !" : "GM LOCK";
      const gmPonder =
        (sfTopLine && sfTopLine.pv && sfTopLine.pv[1]) || sfSnap.ponder || (lcSnap && lcSnap.ponder) || null;
      return {
        engine: "tri",
        best: sfBest,
        ponder: gmPonder,
        lines: sfLines,
        partial,
        consensus: !!(lcBest ? sfBest === lcBest : true),
        sfBest,
        lcBest,
        maiaBest: maiaInstinct,
        sfSnapshot: sfSnap,
        lc0Snapshot: lcSnap,
        arbiterReason: isSoundGmSac ? "GM Sound Sacrifice !! (0 CPL)" : "Unbeatable SF19 GM Lock (0 CPL)",
        moveBadge: gmBadge,
        isBrilliant: isSoundGmSac,
        isVenomousTrap: false,
        tactics: gmTac,
        trapInfo: null,
        cortexIntent: null,
        humanFitPct: sfBest === maiaInstinct ? 98 : 92,
        cpLossVsSf: 0,
        selectionProbPct: 100,
        candidateProbs: [
          {
            uci: sfBest,
            probPct: 100,
            badge: gmBadge,
            cp: Math.round(sfTopCp),
            cpDrop: 0,
            seeCp: gmTac.seeCp,
            motifs: gmTac.motifs || [],
            isBrilliant: isSoundGmSac,
            isVenomousTrap: false,
            trapInfo: null
          }
        ]
      };
    }

    const scored = [];
    for (const cand of candidates.values()) {
      const effectiveCp =
        cand.sfCp != null
          ? cand.sfCp
          : cand.lcLine && cand.lcLine.score
          ? scoreToNumericCp(cand.lcLine.score) - 18
          : sfTopCp - 999;
      const cpDrop = Math.max(0, sfTopCp - effectiveCp);

      const tactics =
        globalThis.CM && CM.cortex
          ? CM.cortex.analyzeMoveTactics(fen, cand.uci)
          : { seeCp: 0, motifs: [], isSacrifice: false };
      const trapInfo = (trapMap && trapMap[cand.uci]) || null;

      // Classify True Brilliant (!!) Sacrifice — strictly verified by deep Stockfish Multi-PV (Depth >= 12)
      // and genuine move SEE sacrifice (blocks false-positive unrelated en-prise piece blunders!)
      const sfCandDepth = (cand.sfLine && Number(cand.sfLine.depth)) || 0;
      const isDirectMoveSac =
        tactics.seeCp <= -85 ||
        (tactics.isSacrifice &&
          cpDrop <= 8 &&
          (tactics.hasKingRing || tactics.hasBackRank || tactics.hasDiscovered));
      const maxBrillDrop = brillianceBoost >= 0.85 ? 18 : 10;
      const isBrilliant = !!(
        tactics.isSacrifice &&
        isDirectMoveSac &&
        cand.sfCp != null &&
        sfCandDepth >= 12 &&
        cpDrop <= maxBrillDrop &&
        effectiveCp >= -20 &&
        sfTopCp < 680
      );

      // Classify Venomous Human Trap (?! -> +Win)
      const isVenomousTrap = !!(
        trapInfo &&
        trapInfo.trapProbPct >= 66 &&
        trapInfo.refutationCliffCp >= 180 &&
        cpDrop <= maxTrapRiskCp
      );

      // Blunder-Shield Check: allow up to `shieldToleranceCp` normally, OR up to `maxTrapRiskCp` ONLY for verified Venomous Traps in Crazy/Trap mode!
      const allowedDrop =
        isVenomousTrap && crazyMode
          ? maxTrapRiskCp
          : isBrilliant
          ? Math.max(maxBrillDrop, shieldToleranceCp)
          : shieldToleranceCp;
      if (cand.sfRank !== 1 && cpDrop > allowedDrop) {
        continue;
      }

      const wdl =
        (cand.lcLine && cand.lcLine.wdl) ||
        (cand.sfLine && cand.sfLine.wdl) ||
        estimateWdlFromCp(effectiveCp);
      const totalWdl = Math.max(1, wdl.w + wdl.d + wdl.l);
      const pWin = wdl.w / totalWdl;
      const pDraw = wdl.d / totalWdl;
      const pLoss = wdl.l / totalWdl;
      const wdlEntropy = -(
        (pWin > 0 ? pWin * Math.log(pWin) : 0) +
        (pDraw > 0 ? pDraw * Math.log(pDraw) : 0) +
        (pLoss > 0 ? pLoss * Math.log(pLoss) : 0)
      ) / 1.0986;

      // Build 32-dim Cortex-MLP feature vector
      const vec32 = new Float32Array(32);
      vec32[0] = Math.max(-1, Math.min(1, effectiveCp / 600));
      vec32[1] = pWin;
      vec32[2] = pDraw;
      vec32[3] = pLoss;
      vec32[4] = Math.max(0, Math.min(1, wdlEntropy));
      vec32[5] = cand.lcLine && cand.lcLine.movesLeft ? Math.min(1, cand.lcLine.movesLeft / 60) : 0.5;
      vec32[6] = Math.min(1, topCpCliff / 250);
      vec32[7] = cand.uci === maiaInstinct ? 1 : 0;
      vec32[8] = tactics.isSacrifice ? 1 : 0;
      vec32[9] = tactics.seeCp < 0 ? Math.min(1, -tactics.seeCp / 500) : 0;
      vec32[10] = tactics.hasFork ? 1 : 0;
      vec32[11] = tactics.hasPinSkewer ? 1 : 0;
      vec32[12] = tactics.hasDiscovered ? 1 : 0;
      vec32[13] = tactics.hasKingRing ? 1 : 0;
      vec32[14] = tactics.hasBackRank ? 1 : 0;
      vec32[15] = Math.max(0, 1 - cpDrop / 120);
      vec32[16] = trapInfo ? trapInfo.trapProbPct / 100 : 0;
      vec32[17] = trapInfo ? Math.min(1, trapInfo.refutationCliffCp / 400) : 0;
      vec32[18] = Math.min(1, (Number(options.oppTrapSusceptibility) || 50) / 100);
      vec32[19] = 1 - vec32[18];
      vec32[20] = options.myClockMs && options.myClockMs < 25000 ? 1 : 0;
      vec32[21] = options.oppClockMs && options.oppClockMs < 25000 ? 1 : 0;
      vec32[22] =
        options.myClockMs && options.oppClockMs
          ? Math.max(-1, Math.min(1, Math.log((options.myClockMs + 1000) / (options.oppClockMs + 1000))))
          : 0;
      vec32[23] = topCpCliff >= 220 ? 1 : 0;
      vec32[24] = options.fromPonderCache ? 1 : 0;
      vec32[25] = (options.plies || 0) <= 12 ? 1 : 0;
      vec32[26] = (options.plies || 0) > 12 && (options.plies || 0) < 50 ? 1 : 0;
      vec32[27] = (options.plies || 0) >= 50 ? 1 : 0;
      vec32[28] = sfTopCp >= 165 ? 1 : 0;
      vec32[29] = Math.abs(sfTopCp) <= 85 ? 1 : 0;
      vec32[30] = brillianceBoost;
      vec32[31] = options.milliReflexMode ? 1 : 0;

      const intent =
        globalThis.CM && CM.cortex
          ? CM.cortex.inferStrategicIntent(vec32, 0.85)
          : { dominant: "POSITIONAL_SQUEEZE", confidence: 65, distribution: {} };

      // Base Tournament Point Score
      let pointScore;
      if (sfTopCp >= 165 && !isBrilliant) {
        const mlhBonus =
          cand.lcLine && cand.lcLine.movesLeft
            ? Math.max(0, (60 - Math.min(60, cand.lcLine.movesLeft)) * 0.0012)
            : 0;
        pointScore = pWin + 0.45 * pDraw - 0.55 * pLoss + mlhBonus;
      } else {
        pointScore = pWin + (0.5 - winMaximizer) * pDraw - 0.25 * pLoss;
      }

      // Practical Trap Expected-Value Boost!
      let trapBonus = 0;
      if (isVenomousTrap && trapInfo) {
        const pTrap = trapInfo.trapProbPct / 100;
        const baitWdl = estimateWdlFromCp(trapInfo.ourGainOnBaitCp);
        const baitWinP = baitWdl.w / 1000;
        const practicalEv = pTrap * baitWinP + (1 - pTrap) * pWin;
        trapBonus = Math.max(0, practicalEv - pWin) * (0.65 + brillianceBoost * 0.75);
      }

      // Brilliant (!!) Sound Sacrifice & Tactical Motif Bonus!
      let brillBonus = 0;
      if (isBrilliant) {
        brillBonus += 0.14 + brillianceBoost * 0.22;
      }
      if (tactics.motifMask > 0 && cpDrop <= 18) {
        const motifCount = tactics.motifs.length;
        brillBonus += Math.min(0.09, motifCount * 0.03) * (0.5 + brillianceBoost);
      }

      // Maia Human Instinct Bonus
      let humanScore = 0.45;
      if (cand.uci === maiaInstinct) humanScore = 1.0;
      else if (cand.priorRank === 2 || cand.uci === lcBest) humanScore = 0.84;
      else if (cand.priorRank === 3 || cand.lcRank === 2) humanScore = 0.68;
      else if (cand.sfRank === 1) humanScore = 0.60;

      const cpPenalty = (cpDrop / Math.max(15, allowedDrop)) * (isVenomousTrap ? 0.025 : 0.048);
      const utility =
        pointScore * 0.70 +
        humanScore * (0.24 * maiaWeight * 1.4) +
        brillBonus +
        trapBonus -
        cpPenalty;

      let badge = "BEST";
      if (isBrilliant) badge = "BRILLIANT !!";
      else if (isVenomousTrap) badge = "TRAP " + trapInfo.trapProbPct + "%";
      else if (tactics.motifMask > 0 && cpDrop <= 12) badge = "TACTICAL !";
      else if (cand.uci === maiaInstinct) badge = "HUMAN GM";

      scored.push({
        cand,
        utility,
        effectiveCp: Math.round(effectiveCp),
        cpDrop: Math.round(cpDrop),
        isBrilliant,
        isVenomousTrap,
        badge,
        tactics,
        trapInfo,
        intent,
        wdl,
        humanFitPct: Math.min(99, Math.round(humanScore * 96 + (cand.sfRank === 1 ? 3 : 0)))
      });
    }

    scored.sort((a, b) => b.utility - a.utility);

    // Compute calibrated Softmax probabilities across scored candidates (summing to 100%)
    const tau = Math.max(0.045, Math.min(0.32, Number(options.dynamicTemperature) || 0.075));
    const maxU = scored.length ? scored[0].utility : 0;
    let expSum = 0;
    for (const s of scored) {
      s.expW = Math.exp(Math.max(-14, (s.utility - maxU) / tau));
      expSum += s.expW;
    }
    const candidateProbs = [];
    let accPct = 0;
    for (let i = 0; i < scored.length; i++) {
      const s = scored[i];
      const pct =
        i === scored.length - 1
          ? Math.max(1, 100 - accPct)
          : Math.max(1, Math.round((s.expW / (expSum || 1)) * 100));
      accPct += pct;
      s.probPct = pct;
      candidateProbs.push({
        uci: s.cand.uci,
        probPct: pct,
        badge: s.badge,
        cp: s.effectiveCp,
        cpDrop: s.cpDrop,
        seeCp: s.tactics.seeCp,
        motifs: s.tactics.motifs,
        isBrilliant: s.isBrilliant,
        isVenomousTrap: s.isVenomousTrap,
        trapInfo: s.trapInfo
      });
    }

    // Dynamic Elo Humanized Sampling: when Dynamic Elo requests human temperature > 0.12 and >=2 safe moves exist,
    // sample proportionally to calibrated Softmax weights while strictly respecting Blunder-Shield!
    let winner = scored[0] || null;
    if (options.dynamicHumanSample && scored.length > 1 && !winner.isBrilliant && sfTopCp < 550) {
      let r = Math.random() * 100;
      for (const s of scored) {
        r -= s.probPct;
        if (r <= 0) {
          winner = s;
          break;
        }
      }
    }
    const chosenUci = (winner && winner.cand.uci) || sfBest || lcBest;
    const chosenLine =
      (winner && (winner.cand.sfLine || winner.cand.lcLine)) || sfTopLine || lcLines[1] || null;
    const ponder =
      (chosenLine && chosenLine.pv && chosenLine.pv[1]) || sfSnap.ponder || (lcSnap && lcSnap.ponder) || null;

    const mergedLines = Object.assign({}, sfLines);
    if (winner && winner.cand.sfRank && winner.cand.sfRank !== 1 && sfLines[1]) {
      mergedLines[1] = Object.assign({}, winner.cand.sfLine, { multipv: 1 });
      mergedLines[winner.cand.sfRank] = Object.assign({}, sfLines[1], { multipv: winner.cand.sfRank });
    }

    let reason = "Tri-Engine Lock";
    if (winner && winner.isBrilliant) {
      reason = "BRILLIANT Sacrifice !! (SEE " + winner.tactics.seeCp + ")";
    } else if (winner && winner.isVenomousTrap && winner.trapInfo) {
      reason =
        "Venomous Trap " +
        winner.trapInfo.trapProbPct +
        "% (+" +
        (winner.trapInfo.ourGainOnBaitCp / 100).toFixed(1) +
        " Cliff)";
    } else if (chosenUci === sfBest && chosenUci === lcBest) {
      reason = "3-Way GM Consensus";
    } else if (chosenUci === maiaInstinct && chosenUci !== sfBest) {
      reason = "Maia Human + Shield Safe (-" + (winner ? winner.cpDrop : 0) + "cp)";
    } else if (chosenUci === lcBest && chosenUci !== sfBest) {
      reason = "Lc0 WDL Point-Max (-" + (winner ? winner.cpDrop : 0) + "cp)";
    } else if (lcBest && lcBest !== sfBest) {
      reason = "Blunder-Shield Protected";
    }

    return {
      engine: "tri",
      best: chosenUci,
      ponder,
      lines: mergedLines,
      partial,
      consensus: !!(sfBest && lcBest && sfBest === lcBest),
      sfBest,
      lcBest,
      maiaBest: maiaInstinct,
      sfSnapshot: sfSnap,
      lc0Snapshot: lcSnap,
      arbiterReason: reason,
      moveBadge: winner ? winner.badge : "BEST",
      isBrilliant: !!(winner && winner.isBrilliant),
      isVenomousTrap: !!(winner && winner.isVenomousTrap),
      tactics: winner ? winner.tactics : null,
      trapInfo: winner ? winner.trapInfo : null,
      cortexIntent: winner ? winner.intent : null,
      humanFitPct: winner ? winner.humanFitPct : 88,
      cpLossVsSf: winner ? winner.cpDrop : 0,
      selectionProbPct: winner ? winner.probPct : 100,
      candidateProbs
    };
  }

  // ---------------- Speculative Ponder-Tree (Zero-CPU PV Ponder Cache & Search Result Store) ----------------
  let ponderJobToken = 0;
  const recentResultsByReqId = new Map();

  function rememberFinishedResult(reqId, payload) {
    if (!reqId || !payload) return;
    if (recentResultsByReqId.size >= 16) {
      const firstKey = recentResultsByReqId.keys().next().value;
      recentResultsByReqId.delete(firstKey);
    }
    recentResultsByReqId.set(reqId, { at: Date.now(), payload });
  }

  function ensureLegalResult(fen, res, fallbackSnap) {
    if (!res) return null;
    if (res.best && isLegalUciOnFen(fen, res.best)) return res;
    // Recover seamlessly if a stale worker ever suggested a non-legal move
    const candidates = [
      fallbackSnap && fallbackSnap.best,
      res.sfBest,
      res.lcBest,
      res.lines && res.lines[1] && res.lines[1].pv && res.lines[1].pv[0]
    ];
    for (const c of candidates) {
      if (c && isLegalUciOnFen(fen, c)) {
        res.best = c;
        return res;
      }
    }
    const anyLegal = firstLegalFallbackUci(fen);
    if (anyLegal) {
      res.best = anyLegal;
      return res;
    }
    return null;
  }

  // Zero-CPU Ponder Extractor: populates `<1ms` Ponder Cache directly from SF19's existing PV line
  // (`pv[0] -> opp pv[1] -> our reply pv[2]`) without spawning background CPU-burning worker loops!
  function populateZeroCpuPvPonder(baseFen, finalResult, mode) {
    if (!baseFen || !finalResult || !finalResult.lines) return;
    const lines = finalResult.lines;
    for (let k = 1; k <= 2; k++) {
      const ln = lines[k];
      if (!ln || !Array.isArray(ln.pv) || ln.pv.length < 3) continue;
      const ourMove = ln.pv[0];
      const oppReply = ln.pv[1];
      const ourPrecomputed = ln.pv[2];
      const ourPonderNext = ln.pv[3] || null;
      if (k === 1 && ourMove !== finalResult.best) continue;
      const afterOurs = applyUciMoveToFen(baseFen, ourMove);
      if (!afterOurs) continue;
      const afterOpp = applyUciMoveToFen(afterOurs.fen, oppReply);
      if (!afterOpp || !isLegalUciOnFen(afterOpp.fen, ourPrecomputed)) continue;
      if (ponderGet(afterOpp.fen, mode)) continue;

      const tac =
        globalThis.CM && CM.cortex ? CM.cortex.analyzeMoveTactics(afterOpp.fen, ourPrecomputed) : null;
      ponderSet(afterOpp.fen, mode, {
        engine: mode,
        best: ourPrecomputed,
        ponder: ourPonderNext,
        lines: {
          1: {
            engine: "sf19",
            depth: Math.max(6, (ln.depth || 12) - 2),
            multipv: 1,
            score: ln.score,
            wdl: ln.wdl,
            nodes: ln.nodes || 0,
            nps: ln.nps || 0,
            pv: ln.pv.slice(2)
          }
        },
        partial: false,
        isPvProjection: true,
        consensus: true,
        arbiterReason: "Instant PV Ponder Lock",
        moveBadge: tac && tac.isSacrifice ? "BRILLIANT !!" : "PONDER LOCK",
        isBrilliant: !!(tac && tac.isSacrifice),
        tactics: tac,
        humanFitPct: 92,
        candidateProbs: [{ uci: ourPrecomputed, probPct: 100, badge: "PONDER" }]
      });
    }
  }

  // ---------------- Search Orchestrator ----------------
  let currentReqId = 0;

  function isStrictUnbeatableOpts(opts) {
    return !!(
      opts &&
      !opts.dynamicElo &&
      (opts.strictUnbeatable ||
        opts.strategyPreset === "unbeatable-gm" ||
        Number(opts.blunderShieldCp) === 0)
    );
  }

  function buildSfGoCmd(opts) {
    const maxMoveMs = Math.max(
      75,
      Math.min(4000, Number(opts.scaledSfMoveTime || opts.sfMoveTime) || 850)
    );
    if (opts.sfSearchMode === "movetime") {
      return "go movetime " + maxMoveMs;
    }
    const targetDepth = Math.max(
      6,
      Math.min(22, Number(opts.scaledDepth || opts.depth) || (isStrictUnbeatableOpts(opts) ? 18 : 15))
    );
    return "go depth " + targetDepth + " movetime " + maxMoveMs;
  }

  function buildLc0GoCmd(opts) {
    const net = opts.lc0Network || "maia-1900";
    if (opts.lc0SearchMode === "movetime") {
      return "go movetime " + Math.max(100, Math.min(2500, Number(opts.scaledLc0MoveTime || opts.lc0MoveTime) || 550));
    }
    let nodes = Number(opts.scaledLc0Nodes != null ? opts.scaledLc0Nodes : opts.lc0Nodes);
    if (!nodes || nodes < 1) nodes = net === "embedded" ? 2 : 8;
    if (!opts.lc0AllowHeavyEmbedded) {
      nodes = net === "embedded" ? Math.min(nodes, 4) : Math.min(nodes, 12);
    }
    return "go nodes " + Math.max(1, Math.min(25000, nodes));
  }

  function computeHardWatchdogMs(opts) {
    if (opts.milliReflexMode || (opts.myClockMs != null && opts.myClockMs <= 8000)) {
      return 210;
    }
    const targetMoveMs = Math.max(
      90,
      Math.min(4000, Number(opts.scaledSfMoveTime || opts.sfMoveTime) || 850)
    );
    if (opts.myClockMs != null && opts.myClockMs <= 22000) {
      return Math.max(380, targetMoveMs + 220);
    }
    if (opts.myClockMs != null && opts.myClockMs <= 65000) {
      return Math.max(650, targetMoveMs + 340);
    }
    return Math.max(targetMoveMs + 750, Math.min(4500, Number(opts.watchdogMs) || 1850));
  }

  function stopAllEngines() {
    ponderJobToken++;
    sfRunner.stop();
    sfAuxRunner.stop();
    if (lc0Runner.isReady()) lc0Runner.stop();
    if (bridgeRunner.isReady()) bridgeRunner.stop();
  }

  function emitFinishedBestmove(tabId, reqId, fen, mode, result) {
    const payload = { reqId, fen, mode, result };
    rememberFinishedResult(reqId, payload);
    emitToTab(tabId, "engineBestmove", payload);
  }

  async function runSingleEngine(runner, goCmd, msg, startedAt, wave1Snap) {
    const { tabId, reqId, fen, multipv, options } = msg;
    const watchdogMs =
      runner.tag === "lc0" ? Math.max(950, computeHardWatchdogMs(options) * 1.5) : computeHardWatchdogMs(options) + 450;
    let settled = false;

    const dog = setTimeout(() => {
      if (settled || reqId !== currentReqId) return;
      settled = true;
      runner.stop();
      const fb = ensureLegalResult(
        fen,
        wave1Snap
          ? Object.assign({}, wave1Snap, {
              partial: false,
              watchdogFallback: true,
              decisionLatencyMs: Math.round((performance.now() - startedAt) * 10) / 10
            })
          : null,
        wave1Snap
      );
      if (fb) emitFinishedBestmove(tabId, reqId, fen, runner.tag, fb);
    }, watchdogMs);

    await runner.search({
      fen,
      multipv: runner.tag === "lc0" || isStrictUnbeatableOpts(options) ? 1 : multipv,
      goCmd,
      maxSearchMs: watchdogMs + 250,
      options,
      initConfig: options,
      onProgress: (snap) => {
        if (settled || reqId !== currentReqId) return;
        const out = wave1Snap && wave1Snap.mctsTree ? Object.assign({}, snap, { mctsTree: wave1Snap.mctsTree }) : snap;
        emitToTab(tabId, "engineProgress", { reqId, fen, mode: runner.tag, result: out });
      },
      onDone: (snap) => {
        if (settled || reqId !== currentReqId) return;
        settled = true;
        clearTimeout(dog);
        let bestMove = snap && snap.best && isLegalUciOnFen(fen, snap.best) ? snap.best : null;
        if (!bestMove && wave1Snap && wave1Snap.best && isLegalUciOnFen(fen, wave1Snap.best)) {
          bestMove = wave1Snap.best;
        }
        if (!bestMove) bestMove = firstLegalFallbackUci(fen);
        if (!bestMove) {
          emitToTab(tabId, "engineError", { reqId, fen, mode: runner.tag, error: "no-legal-move" });
          return;
        }
        const tac = globalThis.CM && CM.cortex ? CM.cortex.analyzeMoveTactics(fen, bestMove) : null;
        const enriched = Object.assign({}, snap, {
          best: bestMove,
          lines:
            snap && snap.lines && Object.keys(snap.lines).length
              ? snap.lines
              : (wave1Snap && wave1Snap.lines) || {},
          mctsTree: (wave1Snap && wave1Snap.mctsTree) || null,
          gpuLabel: (wave1Snap && wave1Snap.gpuLabel) || "WASM SIMD",
          tactics: tac,
          isBrilliant: !!(tac && tac.isSacrifice),
          moveBadge: tac && tac.isSacrifice ? "BRILLIANT !!" : runner.tag.toUpperCase(),
          decisionLatencyMs: Math.round((performance.now() - startedAt) * 10) / 10,
          cacheHit: false
        });
        ponderSet(fen, runner.tag, enriched);
        populateZeroCpuPvPonder(fen, enriched, runner.tag);
        emitFinishedBestmove(tabId, reqId, fen, runner.tag, enriched);
      },
      onError: (errMsg) => {
        if (settled || reqId !== currentReqId) return;
        settled = true;
        clearTimeout(dog);
        if (wave1Snap && wave1Snap.best) {
          const fb = Object.assign({}, wave1Snap, {
            partial: false,
            watchdogFallback: true,
            decisionLatencyMs: Math.round((performance.now() - startedAt) * 10) / 10
          });
          emitFinishedBestmove(tabId, reqId, fen, runner.tag, fb);
          return;
        }
        emitToTab(tabId, "engineError", { reqId, fen, mode: runner.tag, error: errMsg });
      }
    });
  }

  // Featherweight Unbeatable Ensemble:
  //   - In `tri` mode (default): runs Stockfish 19 NNUE (~3150 Elo Multi-PV) + Cortex C/WASM + Fast PUCT MCTS
  //     Maia-calibrated Policy Priors in ~50-150 ms using ONLY ~36 MB RAM (no 400 MB Lc0 WASM spawn unless opted in!).
  //   - In `fusion` mode (or if `useFullLc0Wasm` is explicitly enabled): runs SF19 + Lc0 WASM in parallel.
  async function runParallelEnsemble(msg, modeTag, startedAt, wave1Snap) {
    const { tabId, reqId, fen, multipv, options } = msg;
    const strictUnb = isStrictUnbeatableOpts(options);
    const lowClock = !!(options.milliReflexMode || (options.myClockMs != null && options.myClockMs <= 45000));
    // Eliminate Multi-PV alpha-beta tax in Unbeatable GM & low-clock scrambles -> +4 to +6 extra plies (~3400+ Elo)!
    const effMultipv =
      strictUnb || lowClock
        ? 1
        : modeTag === "tri"
        ? Math.max(2, Math.min(4, Number(multipv) || 3))
        : Math.max(1, Math.min(4, Number(multipv) || 2));
    const watchdogMs = computeHardWatchdogMs(options);
    const runHeavyLc0 =
      !strictUnb && !options.milliReflexMode && (modeTag === "fusion" || !!options.useFullLc0Wasm);

    const state = {
      mcts: wave1Snap || null,
      sf19: null,
      // CRITICAL STRENGTH FIX: NEVER seed 1-ply `wave1Snap` into `state.lc0` so a 1-ply heuristic can NEVER outvote 18-ply Stockfish 19 NNUE!
      lc0: null,
      sfDone: false,
      lc0Done: !runHeavyLc0,
      watchdogFired: false,
      finalized: false
    };

    let watchdogTimer = null;

    function attachHardwareTelemetry(res) {
      if (!res) return null;
      if (state.mcts) {
        res.mctsTree = state.mcts.mctsTree || null;
        res.mctsPlayouts = state.mcts.playouts || 0;
        res.mctsElapsedMs = state.mcts.elapsedMs || 0;
        res.gpuLabel = state.mcts.gpuLabel || "WASM SIMD";
        res.computeBackend = state.mcts.backend || "wasm-simd";
      }
      return res;
    }

    function combineSnapshot(partial, trapMap) {
      const sfSource = state.sf19 || (partial ? null : state.mcts);
      if (modeTag === "tri") {
        const out = arbiterSynthesizeV3(fen, sfSource, state.lc0, trapMap || {}, options, partial);
        if (out) return attachHardwareTelemetry(out);
        if (!partial && state.mcts) {
          return attachHardwareTelemetry(Object.assign({}, state.mcts, { partial: false }));
        }
        return null;
      }
      const sf = sfSource;
      const lc = state.lc0;
      const sfBest = sf && sf.best ? sf.best : null;
      const lcBest = lc && lc.best ? lc.best : null;
      const consensus = !!(sfBest && lcBest && sfBest === lcBest);
      const primary = options.fusionPrimary === "lc0" ? lc || sf : sf || lc;
      const bestUci = (primary && primary.best) || sfBest || lcBest || (state.mcts && state.mcts.best);
      if (!bestUci) return null;
      const tac = globalThis.CM && CM.cortex ? CM.cortex.analyzeMoveTactics(fen, bestUci) : null;
      return attachHardwareTelemetry({
        engine: "fusion",
        best: bestUci,
        ponder: primary ? primary.ponder : null,
        lines: (primary && primary.lines) || (state.mcts && state.mcts.lines) || {},
        partial,
        consensus,
        sfBest,
        lcBest,
        maiaBest: (lc && lc.policyPriors && lc.policyPriors[1] && lc.policyPriors[1].uci) || lcBest,
        sfSnapshot: sf,
        lc0Snapshot: lc,
        tactics: tac,
        isBrilliant: !!(tac && tac.isSacrifice)
      });
    }

    async function finalizeEnsemble(fromWatchdog) {
      if (reqId !== currentReqId || state.finalized) return;
      state.finalized = true;
      if (watchdogTimer) {
        clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }

      if (runHeavyLc0 && !state.lc0Done && lc0Runner.isReady()) lc0Runner.stop();
      if (!state.sfDone) sfRunner.stop();

      // Only run 2-ply auxiliary trap probe in explicit Crazy Tal high-brilliance mode with plenty of clock!
      let trapMap = {};
      const elapsedSoFar = performance.now() - startedAt;
      const wantDeepTrapProbe =
        !fromWatchdog &&
        modeTag === "tri" &&
        options.trapHunter !== false &&
        Number(options.brillianceBoost || 0) >= 0.85 &&
        !options.milliReflexMode &&
        (!options.myClockMs || options.myClockMs > 45000) &&
        state.sf19 &&
        elapsedSoFar < Math.min(260, watchdogMs - 160);

      if (wantDeepTrapProbe) {
        trapMap = await scanCandidateTraps(
          fen,
          state.sf19,
          state.lc0,
          options,
          () => reqId === currentReqId
        );
      }

      if (reqId !== currentReqId) return;
      const finalResult = ensureLegalResult(fen, combineSnapshot(false, trapMap), state.mcts);
      if (!finalResult || !finalResult.best) {
        emitToTab(tabId, "engineError", { reqId, fen, mode: modeTag, error: "ensemble-no-move" });
        return;
      }
      if (fromWatchdog && !state.lc0Done) {
        finalResult.watchdogCapped = true;
      }
      finalResult.decisionLatencyMs = Math.round((performance.now() - startedAt) * 10) / 10;
      finalResult.cacheHit = false;
      ponderSet(fen, modeTag, finalResult);
      populateZeroCpuPvPonder(fen, finalResult, modeTag);
      emitFinishedBestmove(tabId, reqId, fen, modeTag, finalResult);
    }

    function maybeFinish() {
      if (reqId !== currentReqId || state.finalized) return;
      if (
        (state.sfDone && state.lc0Done) ||
        (options.milliReflexMode && state.sfDone && state.sf19) ||
        (state.watchdogFired && (state.sf19 || state.lc0 || state.mcts))
      ) {
        finalizeEnsemble(state.watchdogFired);
        return;
      }
      const partialResult = combineSnapshot(true, {});
      if (partialResult) {
        emitToTab(tabId, "engineProgress", {
          reqId,
          fen,
          mode: modeTag,
          result: partialResult
        });
      }
    }

    watchdogTimer = setTimeout(() => {
      watchdogTimer = null;
      if (reqId !== currentReqId || state.finalized) return;
      state.watchdogFired = true;
      finalizeEnsemble(true);
    }, watchdogMs);

    const pSf = sfRunner
      .search({
        fen,
        multipv: effMultipv,
        goCmd: buildSfGoCmd(options),
        maxSearchMs: watchdogMs + 220,
        options,
        initConfig: options,
        onProgress: (snap) => {
          if (reqId !== currentReqId || state.finalized) return;
          state.sf19 = snap;
          const combined = combineSnapshot(true, {});
          if (combined) emitToTab(tabId, "engineProgress", { reqId, fen, mode: modeTag, result: combined });
        },
        onDone: (snap) => {
          if (snap && snap.best && isLegalUciOnFen(fen, snap.best)) state.sf19 = snap;
          state.sfDone = true;
          maybeFinish();
        },
        onError: () => {
          state.sfDone = true;
          maybeFinish();
        }
      })
      .catch(() => {
        state.sfDone = true;
        maybeFinish();
      });

    const pLc = !runHeavyLc0
      ? Promise.resolve()
      : lc0Runner
          .search({
            fen,
            multipv: 1,
            goCmd: buildLc0GoCmd(options),
            maxSearchMs: watchdogMs + 200,
            options,
            initConfig: options,
            onProgress: (snap) => {
              if (reqId !== currentReqId || state.finalized) return;
              state.lc0 = snap;
            },
            onDone: (snap) => {
              if (snap && snap.best && isLegalUciOnFen(fen, snap.best)) state.lc0 = snap;
              state.lc0Done = true;
              maybeFinish();
            },
            onError: () => {
              state.lc0Done = true;
              maybeFinish();
            }
          })
          .catch(() => {
            state.lc0Done = true;
            maybeFinish();
          });

    await Promise.all([pSf, pLc]);
  }

  // ---------------- Message Handler ----------------
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.target !== "offscreen") return false;

    (async () => {
      try {
        switch (msg.type) {
          case "ping": {
            if (globalThis.CM && CM.cortex && CM.cortex.ensureWasm) {
              await CM.cortex.ensureWasm().catch(() => {});
            }
            const customNets = await listCustomNetworks().catch(() => []);
            const webgpu = globalThis.CM && CM.mcts ? CM.mcts.getHardwareInfo() : null;
            sendResponse({
              ok: true,
              crossOriginIsolated: !!self.crossOriginIsolated,
              sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined",
              cortexWasmReady: !!(globalThis.CM && CM.cortex && CM.cortex.isWasmReady()),
              webgpu,
              ponderCacheSize: ponderCache.size,
              sfReady: sfRunner.isReady(),
              lc0Ready: lc0Runner.isReady(),
              bridgeReady: bridgeRunner.isReady(),
              bundledNets: Object.values(BUNDLED_LC0_NETS).map((n) => ({
                id: n.id,
                label: n.label
              })),
              customNets
            });
            break;
          }

          case "warmEngine": {
            if (globalThis.CM && CM.cortex && CM.cortex.ensureWasm) {
              await CM.cortex.ensureWasm().catch(() => {});
            }
            const mode = msg.engineMode || "tri";
            const opts = msg.options || {};
            // CRITICAL MEMORY/SPEED FIX: only warm the lightweight 32MB Stockfish 19 NNUE worker by default!
            // Lazy-load 400MB Lc0 WASM ONLY when user explicitly selects `lc0` or `fusion` mode.
            if (mode === "lc0") {
              await lc0Runner.ensure(opts);
            } else if (mode === "fusion") {
              await sfRunner.ensure(opts);
              lc0Runner.ensure(opts).catch(() => {});
            } else if (mode === "bridge") {
              await bridgeRunner.ensure(opts);
            } else {
              await sfRunner.ensure(opts);
            }
            sendResponse({
              ok: true,
              mode,
              webgpu: globalThis.CM && CM.mcts ? CM.mcts.getHardwareInfo() : null
            });
            break;
          }

          case "getSearchResult": {
            const hit = recentResultsByReqId.get(msg.reqId);
            sendResponse({ ok: true, found: !!hit, payload: hit ? hit.payload : null });
            break;
          }

          case "engineSearch": {
            const startedAt = performance.now();
            const reqId = msg.reqId || Date.now();
            currentReqId = reqId;
            ponderJobToken++;
            if (sfAuxRunner.isSearching()) sfAuxRunner.stop();

            const mode = msg.engineMode || "tri";
            const opts = msg.options || {};

            // 1. Wave-0 Sub-Millisecond Speculative Ponder-Cache Check (< 1 ms Instant Decision!)
            //    Shallow `pv[2]` projections ONLY short-circuit in 1ms Hyper-Reflex or <14s time scrambles;
            //    in Unbeatable GM & normal games, always run full-depth Stockfish 19 NNUE with warm 64 MB Hash!
            const cached = ponderGet(msg.fen, mode);
            const allowPvProjectionHit = !!(
              opts.milliReflexMode ||
              (opts.myClockMs != null && opts.myClockMs <= 14000)
            );
            const cachedDepth =
              (cached && cached.lines && cached.lines[1] && Number(cached.lines[1].depth)) || 0;
            const reqDepth = Number(opts.scaledDepth || opts.depth) || 16;
            const canUseCached =
              cached &&
              cached.best &&
              !opts.bypassPonderCache &&
              (cached.isPvProjection ? allowPvProjectionHit : cachedDepth >= Math.min(15, reqDepth)) &&
              isLegalUciOnFen(msg.fen, cached.best);
            if (canUseCached) {
              const hitLatencyMs = Math.max(0.1, Math.round((performance.now() - startedAt) * 100) / 100);
              const instantSnap = Object.assign({}, cached, {
                cacheHit: true,
                decisionLatencyMs: hitLatencyMs,
                gpuLabel:
                  cached.gpuLabel ||
                  (globalThis.CM && CM.mcts ? CM.mcts.getHardwareInfo().shortBadge : "WASM SIMD")
              });
              sendResponse({ ok: true, reqId, cacheHit: true, latencyMs: hitLatencyMs });
              emitFinishedBestmove(msg.tabId, reqId, msg.fen, mode, instantSnap);
              break;
            }

            sendResponse({ ok: true, reqId, cacheHit: false });

            // 2. Wave-1 (< 8 ms): Off-Main-Thread Fast PUCT MCTS 1st-Think Model!
            (async () => {
              let wave1Snap = null;
              if (globalThis.CM && CM.mcts && typeof CM.mcts.runFastMcts === "function") {
                try {
                  wave1Snap = await CM.mcts.runFastMcts(msg.fen, opts);
                } catch (e) {
                  wave1Snap = null;
                }
              }
              if (reqId !== currentReqId) return;

              if (wave1Snap && wave1Snap.best) {
                emitToTab(msg.tabId, "engineProgress", {
                  reqId,
                  fen: msg.fen,
                  mode,
                  result: wave1Snap
                });
              }

              // 3. Wave-2/3: Stockfish 19 NNUE (~3150 Elo) + Optional Lc0/Bridge
              if (mode === "sf19") {
                if (lc0Runner.isReady()) lc0Runner.stop();
                if (bridgeRunner.isReady()) bridgeRunner.stop();
                await runSingleEngine(sfRunner, buildSfGoCmd(opts), { ...msg, reqId }, startedAt, wave1Snap);
              } else if (mode === "lc0") {
                sfRunner.stop();
                if (bridgeRunner.isReady()) bridgeRunner.stop();
                await runSingleEngine(lc0Runner, buildLc0GoCmd(opts), { ...msg, reqId }, startedAt, wave1Snap);
              } else if (mode === "fusion" || mode === "tri") {
                if (bridgeRunner.isReady()) bridgeRunner.stop();
                if (mode === "tri" && !opts.useFullLc0Wasm && lc0Runner.isReady()) lc0Runner.stop();
                await runParallelEnsemble({ ...msg, reqId }, mode, startedAt, wave1Snap);
              } else if (mode === "bridge") {
                sfRunner.stop();
                if (lc0Runner.isReady()) lc0Runner.stop();
                const goCmd =
                  opts.bridgeSearchMode === "nodes"
                    ? "go nodes " + Math.max(1, Number(opts.lc0Nodes) || 1000)
                    : opts.bridgeSearchMode === "movetime"
                    ? "go movetime " + Math.max(150, Number(opts.sfMoveTime) || 600)
                    : buildSfGoCmd(opts);
                await runSingleEngine(bridgeRunner, goCmd, { ...msg, reqId }, startedAt, wave1Snap);
              }
            })().catch((err) => {
              if (reqId === currentReqId) {
                emitToTab(msg.tabId, "engineError", {
                  reqId,
                  fen: msg.fen,
                  mode,
                  error: String((err && err.message) || err)
                });
              }
            });
            break;
          }

          case "opponentPonder": {
            // Featherweight idle-only ponder: no multi-search CPU loops; PV ponder cache handles 90% at 0% CPU!
            sendResponse({ ok: true });
            break;
          }

          case "engineStop": {
            currentReqId++;
            stopAllEngines();
            sendResponse({ ok: true });
            break;
          }

          case "uploadLc0Weights": {
            const buf = b64ToBuf(msg.b64);
            const saved = await saveCustomNetwork(msg.id, msg.label, buf);
            const customNets = await listCustomNetworks();
            sendResponse({ ok: true, saved, customNets });
            break;
          }

          case "downloadLc0Weights": {
            const res = await fetch(msg.url, { credentials: "omit" });
            if (!res.ok) throw new Error("HTTP " + res.status + " downloading network");
            const buf = await res.arrayBuffer();
            if (buf.byteLength < 10000) throw new Error("Downloaded file is too small to be valid Lc0 weights");
            const saved = await saveCustomNetwork(msg.id, msg.label, buf);
            const customNets = await listCustomNetworks();
            sendResponse({ ok: true, saved, customNets });
            break;
          }

          case "deleteLc0Weights": {
            await deleteCustomNetwork(msg.id);
            const customNets = await listCustomNetworks();
            sendResponse({ ok: true, customNets });
            break;
          }

          case "listLc0Weights": {
            const customNets = await listCustomNetworks();
            sendResponse({
              ok: true,
              bundledNets: Object.values(BUNDLED_LC0_NETS).map((n) => ({
                id: n.id,
                label: n.label
              })),
              customNets
            });
            break;
          }

          default:
            sendResponse({ error: "unknown-offscreen-cmd" });
        }
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();

    return true;
  });
})();
