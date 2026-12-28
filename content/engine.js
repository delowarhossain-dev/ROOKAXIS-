// ROOKAXIS v4.1 — Zero-UI-Blocking Multi-Engine Client Adapter
// Includes active `getSearchResult` poll recovery at 420 ms so dropped MV3 service-worker tab relays
// NEVER leave the HUD spinner rotating!

globalThis.CM = globalThis.CM || {};

CM.engine = (function () {
  let reqSeq = 1;
  let activeSearch = null;
  let ready = false;
  let starting = false;
  let lastMode = "tri";
  let pollTimer = null;
  let clientWatchdog = null;
  const listeners = { status: [] };

  function guardSend(msg) {
    if (CM.guard && typeof CM.guard.sendMessage === "function") {
      return CM.guard.sendMessage(msg);
    }
    if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
      try {
        return chrome.runtime.sendMessage(msg).catch(() => null);
      } catch (e) {
        return Promise.resolve(null);
      }
    }
    return Promise.resolve(null);
  }

  function clearSearchTimers() {
    if (pollTimer) {
      if (CM.guard) CM.guard.clearTimeout(pollTimer);
      else clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (clientWatchdog) {
      if (CM.guard) CM.guard.clearTimeout(clientWatchdog);
      else clearTimeout(clientWatchdog);
      clientWatchdog = null;
    }
  }

  function emit(kind, payload) {
    const fns = listeners[kind] || [];
    for (const fn of fns) {
      try {
        fn(payload);
      } catch (e) {}
    }
  }

  function on(kind, fn) {
    if (!listeners[kind]) listeners[kind] = [];
    listeners[kind].push(fn);
  }

  function deliverBestmove(reqId, result) {
    if (!activeSearch || activeSearch.reqId !== reqId) return;
    clearSearchTimers();
    ready = true;
    const doneCb = activeSearch.onDone;
    activeSearch = null;
    if (doneCb && result) {
      try {
        doneCb(result);
      } catch (e) {}
    }
  }

  function handleBgMessage(msg) {
    if (!msg || msg.source !== "rookaxis-bg") return;
    const p = msg.payload || {};
    if (!activeSearch || p.reqId !== activeSearch.reqId) return;

    if (msg.event === "engineProgress") {
      ready = true;
      if (p.result && p.result.best) {
        activeSearch.latestPartial = p.result;
      }
      if (activeSearch.onProgress && p.result) {
        try {
          activeSearch.onProgress(p.result);
        } catch (e) {}
      }
    } else if (msg.event === "engineBestmove") {
      deliverBestmove(p.reqId, p.result);
    } else if (msg.event === "engineError") {
      clearSearchTimers();
      const errCb = activeSearch.onError;
      activeSearch = null;
      emit("status", { state: "error", message: p.error || "Engine error" });
      if (errCb) {
        try {
          errCb(new Error(p.error || "engine-error"));
        } catch (e) {}
      }
    }
  }

  if (CM.guard && typeof CM.guard.onRuntimeMessage === "function") {
    CM.guard.onRuntimeMessage(handleBgMessage);
  } else if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(handleBgMessage);
  }

  async function ensure(settings) {
    const mode = (settings && settings.engineMode) || lastMode || "tri";
    lastMode = mode;
    if (starting) return;
    starting = true;
    emit("status", { state: "warming", mode });
    try {
      const res = await guardSend({
        type: "warmEngine",
        engineMode: mode,
        options: settings || {}
      });
      if (!res) throw new Error("context-unavailable");
      if (res.error) throw new Error(res.error);
      if (res.ok === false) throw new Error(res.error || "warm-failed");
      ready = true;
      emit("status", { state: "ready", mode, webgpu: res.webgpu || null });
    } catch (err) {
      ready = false;
      emit("status", { state: "error", message: String((err && err.message) || err) });
      throw err;
    } finally {
      starting = false;
    }
  }

  function armResultPoll(reqId, delayMs) {
    const setTimer = CM.guard ? CM.guard.setTimeout : setTimeout;
    pollTimer = setTimer(async () => {
      pollTimer = null;
      if (!activeSearch || activeSearch.reqId !== reqId) return;
      const res = await guardSend({ type: "getSearchResult", reqId });
      if (!activeSearch || activeSearch.reqId !== reqId) return;
      if (res && res.found && res.payload && res.payload.result) {
        deliverBestmove(reqId, res.payload.result);
        return;
      }
      // Schedule one follow-up poll if still waiting
      armResultPoll(reqId, 380);
    }, delayMs);
  }

  function analyze(req) {
    clearSearchTimers();
    const reqId = ++reqSeq;
    const settings = req.settings || {};
    const mode = req.engineMode || settings.engineMode || "tri";
    lastMode = mode;

    activeSearch = {
      reqId,
      fen: req.fen,
      mode,
      latestPartial: null,
      onProgress: req.onProgress || null,
      onDone: req.cb || req.onDone || null,
      onError: req.onError || null
    };

    // Poll offscreen result store at 420 ms in case MV3 tab relay delayed `engineBestmove`
    armResultPoll(reqId, 420);

    // Hard client deadline: finalize from Wave-1 partial or 1-pass ultra-light fallback (<0.5 ms on tab!)
    const hardClientDeadline = Math.max(950, (Number(settings.watchdogMs) || 750) + 550);
    const setTimer = CM.guard ? CM.guard.setTimeout : setTimeout;
    clientWatchdog = setTimer(async () => {
      clientWatchdog = null;
      if (!activeSearch || activeSearch.reqId !== reqId) return;
      // Check offscreen store one final time
      const polled = await guardSend({ type: "getSearchResult", reqId });
      if (!activeSearch || activeSearch.reqId !== reqId) return;
      if (polled && polled.found && polled.payload && polled.payload.result) {
        deliverBestmove(reqId, polled.payload.result);
        return;
      }
      let fallback = activeSearch.latestPartial;
      if (!fallback && CM.mcts && typeof CM.mcts.runFastMcts === "function") {
        // Ultra-light 1-pass root evaluation (<0.5 ms, zero tree expansion on tab UI thread!)
        fallback = await CM.mcts.runFastMcts(activeSearch.fen, { mctsPlayouts: 1, mctsBudgetMs: 1 });
      }
      if (fallback && fallback.best) {
        deliverBestmove(reqId, Object.assign({}, fallback, { partial: false, clientWatchdogRecovered: true }));
      } else {
        const errCb = activeSearch.onError;
        clearSearchTimers();
        activeSearch = null;
        if (errCb) errCb(new Error("search-watchdog-timeout"));
      }
    }, hardClientDeadline);

    guardSend({
      type: "engineSearch",
      reqId,
      engineMode: mode,
      fen: req.fen,
      multipv: Math.max(1, Math.min(5, Number(req.multipv) || 3)),
      options: settings
    }).then((res) => {
      if (res && res.ok === false && activeSearch && activeSearch.reqId === reqId) {
        clearSearchTimers();
        const errCb = activeSearch.onError;
        activeSearch = null;
        if (errCb) errCb(new Error(res.error || "search-dispatch-failed"));
      }
    });

    return true;
  }

  function ponderOpponent(fen, settings) {
    if (!fen || (settings && settings.speculativePonder === false)) return;
    const mode = (settings && settings.engineMode) || lastMode || "tri";
    guardSend({
      type: "opponentPonder",
      fen,
      engineMode: mode,
      options: settings || {}
    });
  }

  function stop() {
    clearSearchTimers();
    activeSearch = null;
    guardSend({ type: "engineStop" });
  }

  function shutdown() {
    stop();
    ready = false;
  }

  if (CM.guard && typeof CM.guard.onCleanup === "function") {
    CM.guard.onCleanup(() => {
      clearSearchTimers();
      activeSearch = null;
      ready = false;
    });
  }

  return {
    ensure,
    analyze,
    ponderOpponent,
    stop,
    on,
    shutdown,
    isReady: () => ready,
    isStarting: () => starting,
    isSearching: () => !!activeSearch
  };
})();
