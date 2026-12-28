// ROOKAXIS v4.0 — Chrome MV3 Extension Context Lifecycle Guard & Orphan Self-Cleaner
// Eliminates "Uncaught Error: Extension context invalidated" on extension reloads by:
//   1. Wrapping every chrome.runtime / chrome.storage call in synchronous + async context checks
//   2. Tracking all timers, MutationObservers, ResizeObservers, and DOM listeners
//   3. Automatically tearing down orphaned content-script instances & stale DOM overlays on reload

globalThis.CM = globalThis.CM || {};

CM.guard = (function () {
  // If a previous content-script instance in this isolated world registered a teardown, run it first
  if (typeof globalThis.__CM_TEARDOWN__ === "function") {
    try {
      globalThis.__CM_TEARDOWN__("reinjected");
    } catch (e) {}
  }

  // Also purge any leftover DOM elements from an invalidated extension reload
  function removeOverlayDom() {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    try {
      const stale = document.querySelectorAll("#cm-panel, #cm-evalbar, svg.cm-arrows");
      for (let i = 0; i < stale.length; i++) {
        if (stale[i] && stale[i].remove) stale[i].remove();
      }
    } catch (e) {}
  }

  removeOverlayDom();

  const instanceId = "cm4-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  if (typeof document !== "undefined" && document.documentElement && document.documentElement.dataset) {
    document.documentElement.dataset.cmInstanceId = instanceId;
  }

  let dead = false;
  const intervals = new Set();
  const timeouts = new Set();
  const observers = new Set();
  const listeners = [];
  const runtimeListeners = [];
  const storageListeners = [];
  const cleanupCallbacks = [];

  function isInvalidatedError(err) {
    if (!err) return false;
    const msg = String((err && err.message) || err || "");
    return /Extension context invalidated|context invalidated|Receiving end does not exist|message port closed/i.test(
      msg
    );
  }

  function isContextTrulyGone(err) {
    if (!err) return false;
    const msg = String((err && err.message) || err || "");
    return /Extension context invalidated|context invalidated/i.test(msg);
  }

  function isAlive() {
    if (dead) return false;
    // In Node.js test harnesses where `chrome` may be mocked or absent:
    if (typeof chrome === "undefined") {
      return typeof process !== "undefined" && !!(process.versions && process.versions.node);
    }
    try {
      const id = chrome && chrome.runtime && chrome.runtime.id;
      if (!id) {
        dead = true;
        return false;
      }
      // Check if a newer re-injected script superseded this instance
      if (
        typeof document !== "undefined" &&
        document.documentElement &&
        document.documentElement.dataset &&
        document.documentElement.dataset.cmInstanceId &&
        document.documentElement.dataset.cmInstanceId !== instanceId
      ) {
        dead = true;
        return false;
      }
      return true;
    } catch (e) {
      dead = true;
      return false;
    }
  }

  function teardown(reason) {
    if (dead && intervals.size === 0 && timeouts.size === 0 && listeners.length === 0) return;
    dead = true;

    for (const id of intervals) {
      try {
        globalThis.clearInterval(id);
      } catch (e) {}
    }
    intervals.clear();

    for (const id of timeouts) {
      try {
        globalThis.clearTimeout(id);
      } catch (e) {}
    }
    timeouts.clear();

    for (const obs of observers) {
      try {
        if (obs && typeof obs.disconnect === "function") obs.disconnect();
      } catch (e) {}
    }
    observers.clear();

    while (listeners.length > 0) {
      const item = listeners.pop();
      try {
        item.target.removeEventListener(item.type, item.fn, item.opts);
      } catch (e) {}
    }

    while (runtimeListeners.length > 0) {
      const fn = runtimeListeners.pop();
      try {
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
          chrome.runtime.onMessage.removeListener(fn);
        }
      } catch (e) {}
    }

    while (storageListeners.length > 0) {
      const fn = storageListeners.pop();
      try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
          chrome.storage.onChanged.removeListener(fn);
        }
      } catch (e) {}
    }

    while (cleanupCallbacks.length > 0) {
      const cb = cleanupCallbacks.pop();
      try {
        cb(reason || "teardown");
      } catch (e) {}
    }

    // Only remove DOM if we were NOT superseded by a newer live instance that already mounted its own DOM
    const currentDomId =
      typeof document !== "undefined" &&
      document.documentElement &&
      document.documentElement.dataset &&
      document.documentElement.dataset.cmInstanceId;
    if (!currentDomId || currentDomId === instanceId) {
      removeOverlayDom();
    }
  }

  function sendMessage(msg) {
    if (!isAlive()) {
      teardown("context-dead");
      return Promise.resolve(null);
    }
    if (typeof chrome === "undefined" || !chrome.runtime || typeof chrome.runtime.sendMessage !== "function") {
      return Promise.resolve(null);
    }
    try {
      const p = chrome.runtime.sendMessage(msg);
      if (p && typeof p.then === "function") {
        return p.catch((err) => {
          if (isContextTrulyGone(err) || !isAlive()) {
            teardown("async-send-invalidated");
          }
          return null;
        });
      }
      return Promise.resolve(p || null);
    } catch (err) {
      if (isContextTrulyGone(err) || !isAlive()) {
        teardown("sync-send-invalidated");
      }
      return Promise.resolve(null);
    }
  }

  function safeSetInterval(fn, ms) {
    const id = globalThis.setInterval(() => {
      if (!isAlive()) {
        teardown("interval-context-dead");
        return;
      }
      try {
        fn();
      } catch (err) {
        if (isContextTrulyGone(err) || !isAlive()) {
          teardown("interval-exception-invalidated");
        }
      }
    }, ms);
    intervals.add(id);
    return id;
  }

  function safeClearInterval(id) {
    if (id == null) return;
    intervals.delete(id);
    try {
      globalThis.clearInterval(id);
    } catch (e) {}
  }

  function safeSetTimeout(fn, ms) {
    const id = globalThis.setTimeout(() => {
      timeouts.delete(id);
      if (!isAlive()) {
        teardown("timeout-context-dead");
        return;
      }
      try {
        fn();
      } catch (err) {
        if (isContextTrulyGone(err) || !isAlive()) {
          teardown("timeout-exception-invalidated");
        }
      }
    }, ms);
    timeouts.add(id);
    return id;
  }

  function safeClearTimeout(id) {
    if (id == null) return;
    timeouts.delete(id);
    try {
      globalThis.clearTimeout(id);
    } catch (e) {}
  }

  function addListener(target, type, fn, opts) {
    if (!target || typeof target.addEventListener !== "function") return;
    const wrapped = function (ev) {
      if (!isAlive()) {
        teardown("event-context-dead");
        return;
      }
      try {
        fn(ev);
      } catch (err) {
        if (isContextTrulyGone(err) || !isAlive()) {
          teardown("event-exception-invalidated");
        }
      }
    };
    target.addEventListener(type, wrapped, opts);
    listeners.push({ target, type, fn: wrapped, opts });
    return wrapped;
  }

  function onRuntimeMessage(fn) {
    if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.onMessage) return;
    const wrapped = (msg, sender, sendResponse) => {
      if (!isAlive()) {
        teardown("onMessage-context-dead");
        return false;
      }
      try {
        return fn(msg, sender, sendResponse);
      } catch (err) {
        if (isContextTrulyGone(err) || !isAlive()) {
          teardown("onMessage-exception-invalidated");
        }
        return false;
      }
    };
    try {
      chrome.runtime.onMessage.addListener(wrapped);
      runtimeListeners.push(wrapped);
    } catch (e) {
      teardown("onMessage-register-failed");
    }
  }

  function onStorageChanged(fn) {
    if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.onChanged) return;
    const wrapped = (changes, area) => {
      if (!isAlive()) {
        teardown("onStorage-context-dead");
        return;
      }
      try {
        fn(changes, area);
      } catch (err) {
        if (isContextTrulyGone(err) || !isAlive()) {
          teardown("onStorage-exception-invalidated");
        }
      }
    };
    try {
      chrome.storage.onChanged.addListener(wrapped);
      storageListeners.push(wrapped);
    } catch (e) {
      teardown("onStorage-register-failed");
    }
  }

  function trackObserver(obs) {
    if (obs) observers.add(obs);
    return obs;
  }

  function onCleanup(fn) {
    if (typeof fn === "function") cleanupCallbacks.push(fn);
  }

  globalThis.__CM_TEARDOWN__ = teardown;

  return {
    instanceId,
    isAlive,
    isInvalidatedError,
    teardown,
    sendMessage,
    setInterval: safeSetInterval,
    clearInterval: safeClearInterval,
    setTimeout: safeSetTimeout,
    clearTimeout: safeClearTimeout,
    addListener,
    onRuntimeMessage,
    onStorageChanged,
    trackObserver,
    onCleanup
  };
})();
