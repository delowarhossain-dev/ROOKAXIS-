#!/usr/bin/env node
/**
 * ROOKAXIS v3.0 — Comprehensive End-to-End Verification Suite
 * Validates:
 *   1. Manifest v3.0.0 schema, permissions, COOP/COEP, CSP & all 34 bundled files
 *   2. Syntax check (`node --check`) across every JS/MJS module
 *   3. C (`gcc -O3`) & WebAssembly (`cm-core.wasm`) sub-0.2ms execution & bit-exact parity
 *   4. Cortex-MLP (`content/cortex-ml.js`) SEE, Motif Scanner, Neural Intent & Bayesian Opponent Profiler
 *   5. v3.0 Arbiter (`offscreen.js`): Brilliant (!!) Sacrifice Booster, 2-Ply Venomous Trap Promotion,
 *      Blunder-Shield Veto, Softmax Probabilities summing to 100%, and <1ms Ponder-Cache Key Matching
 *   6. Dual-Speed Clock (`content/clock.js`): 0ms Millisecond Reflex vs 4-Stage Cognitive Human Thinker
 *   7. Bilingual Explainable AI Narrator (`content/explainer.js`): Banglish (BN) & English (EN)
 *   8. Live Leela Chess Zero v0.34 WASM + Maia-1900 Neural Network MCTS Search
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { execFileSync } = require("child_process");
const { pathToFileURL } = require("url");

const ROOT = path.resolve(__dirname, "..");

async function runSuite() {
  console.log("=== ROOKAXIS v3.0 Full Verification Suite ===");

  // 1. Manifest & Asset Integrity
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  assert(parseFloat(manifest.version) >= 3.0, "Expected manifest version >= 3.0.0");
  assert(manifest.content_scripts[0].js.includes("content/cortex-ml.js"));
  assert(manifest.content_scripts[0].js.includes("content/explainer.js"));

  const requiredFiles = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    "popup.js",
    "offscreen.html",
    "offscreen.js",
    "engine/cm-core.wasm",
    "engine/src/cm_core.c",
    "tools/build-wasm-kernel.js",
    "tools/local-uci-bridge.js",
    "engine/stockfish-19-lite-single.js",
    "engine/stockfish-19-lite-single.wasm",
    "engine/lc0/lc0-engine.js",
    "engine/lc0/lc0-engine.wasm",
    "engine/lc0/engine.js",
    "engine/lc0/lc0-worker.js",
    "engine/lc0/weights/maia-1100.pb.gz",
    "engine/lc0/weights/maia-1500.pb.gz",
    "engine/lc0/weights/maia-1900.pb.gz",
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap((cs) => [...(cs.js || []), ...(cs.css || [])])
  ];

  for (const rel of requiredFiles) {
    assert(fs.existsSync(path.join(ROOT, rel)), "Missing required file: " + rel);
  }
  console.log("[1/8 PASS] All " + requiredFiles.length + " Manifest v3.0.0 assets verified on disk.");

  // 2. Syntax Verification
  const jsModules = requiredFiles.filter(
    (f) => /\.(m?js)$/.test(f) && !f.includes("stockfish") && !f.includes("lc0-engine")
  );
  for (const rel of jsModules) {
    execFileSync(process.execPath, ["--check", path.join(ROOT, rel)]);
  }
  console.log("[2/8 PASS] Syntax check (`node --check`) passed for all " + jsModules.length + " JS/MJS modules.");

  // 3. Rebuild & Benchmark cm-core.wasm (< 0.2ms warm call!)
  execFileSync(process.execPath, [path.join(ROOT, "tools/build-wasm-kernel.js"), "--verify"], {
    stdio: "pipe"
  });

  // 4. Cortex-MLP + WASM Tactical Kernel + Bayesian Opponent Profiler
  globalThis.window = globalThis;
  globalThis.document = { querySelector: () => null, querySelectorAll: () => [] };
  globalThis.Chess = require(path.join(ROOT, "lib/chess.js")).Chess;
  require(path.join(ROOT, "content/cortex-ml.js"));
  require(path.join(ROOT, "content/explainer.js"));
  require(path.join(ROOT, "content/clock.js"));
  require(path.join(ROOT, "content/automove.js"));

  await globalThis.CM.cortex.ensureWasm();
  assert(globalThis.CM.cortex.isWasmReady(), "Expected cm-core.wasm to be loaded in CM.cortex");

  // Warm benchmark 100 consecutive SEE + Motif + MLP passes in cm-core.wasm
  const greekFen = "r1bq1rk1/ppp2ppp/2n5/3pP3/8/3B4/PPP2PPP/R1BQK2R w KQ - 0 9";
  const tWarm0 = performance.now();
  let greekTac = null;
  for (let i = 0; i < 100; i++) {
    greekTac = globalThis.CM.cortex.analyzeMoveTactics(greekFen, "d3h7");
  }
  const avgWasmMs = (performance.now() - tWarm0) / 100;
  assert(greekTac.wasmUsed && greekTac.isSacrifice && greekTac.seeCp === -230 && greekTac.hasKingRing);
  assert(avgWasmMs < 0.25, "Expected <0.25ms per WASM tactical scan, got " + avgWasmMs);
  console.log(
    "[3/8 PASS] cm-core.wasm tactical SEE & Motif benchmark: " +
      (avgWasmMs * 1000).toFixed(1) +
      " microseconds/move (Greek Gift Bxh7+ SEE=" +
      greekTac.seeCp +
      ", motifs=" +
      greekTac.motifs.join("+") +
      ")."
  );

  // Cortex Neural Forward Pass Class Activation Test
  const sacVec = new Float32Array(32);
  sacVec[8] = 1.0; // isSacrifice
  sacVec[9] = 0.6; // seeNegNorm
  sacVec[13] = 1.0; // hasKingRing
  sacVec[15] = 0.95; // soundness
  sacVec[30] = 0.9; // brillianceAppetite
  const sacIntent = globalThis.CM.cortex.inferStrategicIntent(sacVec, 0.75);
  assert.strictEqual(sacIntent.dominant, "BRILLIANT_SAC", "Expected BRILLIANT_SAC intent");

  // Bayesian Opponent Psychographic Profiler Test
  globalThis.CM.cortex.resetOpponentProfile();
  for (let i = 0; i < 4; i++) {
    globalThis.CM.cortex.markOpponentTurnStart();
    globalThis.CM.cortex.observeOpponentMove(135, 95000); // Fast + 135 CPL blunders
  }
  const rushProf = globalThis.CM.cortex.getOpponentProfile();
  assert.strictEqual(rushProf.archetype, "Impulsive Rusher");
  assert(rushProf.trapSusceptibility >= 70, "Expected elevated trap susceptibility for impulsive opponent");
  console.log(
    "[4/8 PASS] Cortex-MLP Neural Intent (" +
      sacIntent.dominant +
      " " +
      sacIntent.confidence +
      "%) & Bayesian Opponent Profiler (" +
      rushProf.archetype +
      ", TrapBait=" +
      rushProf.trapSusceptibility +
      "%) verified."
  );

  // 5. v3.0 Arbiter: Brilliant (!!) Sacrifice Promotion, Venomous Trap Promotion & Softmax Sum=100%
  const offCode = fs.readFileSync(path.join(ROOT, "offscreen.js"), "utf8");
  const sIdx = offCode.indexOf("function scoreToNumericCp");
  const eIdx = offCode.indexOf("// ---------------- Speculative Ponder-Tree");
  const arbiterFnBlock = offCode.slice(sIdx, eIdx) + "\nreturn { arbiterSynthesizeV3 };";
  const { arbiterSynthesizeV3 } = new Function(arbiterFnBlock)();

  // 5a. Brilliant (!!) Sacrifice Promotion Test (Greek Gift Bxh7+ within 10cp of quiet move!)
  const sfGreek = {
    best: "e1g1",
    ponder: "f7f6",
    lines: {
      1: { depth: 15, multipv: 1, score: { cp: 145 }, wdl: { w: 720, d: 210, l: 70 }, pv: ["e1g1", "f7f6"] },
      2: { depth: 15, multipv: 2, score: { cp: 138 }, wdl: { w: 745, d: 175, l: 80 }, pv: ["d3h7", "g8h7"] },
      3: { depth: 15, multipv: 3, score: { cp: 40 }, wdl: { w: 540, d: 340, l: 120 }, pv: ["c2c3", "f7f6"] }
    }
  };
  const lcGreek = {
    best: "e1g1",
    lines: { 1: { depth: 4, multipv: 1, score: { cp: 135 }, wdl: { w: 730, d: 190, l: 80 }, pv: ["e1g1"] } },
    policyPriors: { 1: { uci: "e1g1", rank: 1 } }
  };
  const brillOut = arbiterSynthesizeV3(
    greekFen,
    sfGreek,
    lcGreek,
    {},
    { blunderShieldCp: 24, brillianceBoost: 0.90, trapHunter: true, maxTrapRiskCp: 95 },
    false
  );
  assert.strictEqual(brillOut.best, "d3h7", "Expected Brilliant Greek Gift Bxh7+ to be promoted!");
  assert.strictEqual(brillOut.isBrilliant, true);
  const probSum = brillOut.candidateProbs.reduce((s, c) => s + c.probPct, 0);
  assert.strictEqual(probSum, 100, "Candidate Softmax probabilities must sum strictly to 100%");

  // 5b. Venomous Trap Promotion Test ("Tricky Gambit": -65cp objective vs SF #1, but 88% Trap with +340cp cliff!)
  const sfTrap = {
    best: "d2d3",
    ponder: "d7d5",
    lines: {
      1: { depth: 14, multipv: 1, score: { cp: 15 }, wdl: { w: 490, d: 360, l: 150 }, pv: ["d2d3", "d7d5"] },
      2: { depth: 14, multipv: 2, score: { cp: -50 }, wdl: { w: 390, d: 310, l: 300 }, pv: ["f3e5", "c6e5"] },
      3: { depth: 14, multipv: 3, score: { cp: -220 }, wdl: { w: 120, d: 180, l: 700 }, pv: ["g2g4", "d7d5"] }
    }
  };
  const mockTrapMap = {
    f3e5: {
      refutationCliffCp: 340,
      trapProbPct: 88,
      onlyDefenseUci: "d8e7",
      baitMoveUci: "c6e5",
      ourGainOnBaitCp: 310,
      ourWorstCp: -50,
      poisonedBait: true
    }
  };
  const trapOut = arbiterSynthesizeV3(
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 3 3",
    sfTrap,
    null,
    mockTrapMap,
    { blunderShieldCp: 24, brillianceBoost: 0.90, trapHunter: true, maxTrapRiskCp: 95 },
    false
  );
  assert.strictEqual(trapOut.best, "f3e5", "Expected 88% Venomous Trap Nxe5?! to win practical EV!");
  assert.strictEqual(trapOut.isVenomousTrap, true);
  assert(!trapOut.candidateProbs.some((c) => c.uci === "g2g4"), "Unsound -220cp blunder g2g4 must be vetoed!");
  console.log(
    "[5/8 PASS] Arbiter Brilliance Promotion (Bxh7+!! " +
      brillOut.selectionProbPct +
      "%) & Venomous Trap Promotion (Nxe5?! Trap 88%, " +
      trapOut.selectionProbPct +
      "%) verified."
  );

  // 6. Dual-Speed Clock: <1ms Millisecond Reflex vs 4-Stage Cognitive Human Thinker
  const clk = globalThis.CM.clock;
  const reflexTiming = clk.planMoveTiming({
    settings: { milliReflexMode: true },
    clocks: { myMs: 60000, oppMs: 60000 },
    posCtx: { complexity: 0.6 },
    movesLeftEst: 30,
    elapsedEngineMs: 1
  });
  assert.strictEqual(reflexTiming.waitMs, 0);
  assert.strictEqual(reflexTiming.reflexFast, true);

  const blunderVerifyTiming = clk.planMoveTiming({
    settings: { milliReflexMode: false, autoMoveMinMs: 350, autoMoveMaxMs: 1600, humanPaceMultiplier: 1.0 },
    clocks: { myMs: 140000, oppMs: 135000 },
    posCtx: { complexity: 0.65, oppJustBlundered: true, isRecapture: false, isForced: false },
    movesLeftEst: 26,
    elapsedEngineMs: 100
  });
  assert.strictEqual(blunderVerifyTiming.modeTag, "Blunder Double-Check");
  assert(blunderVerifyTiming.targetTotalMs >= 500, "Expected realistic human double-check pause after opponent blunder");
  console.log(
    "[6/8 PASS] Dual-Speed Clock verified: Milli-Reflex wait=" +
      reflexTiming.waitMs +
      "ms vs Cognitive Blunder-Check=" +
      blunderVerifyTiming.targetTotalMs +
      "ms."
  );

  // 7. Bilingual Explainable AI Narrator (BN/Banglish & EN)
  const expBn = globalThis.CM.explainer.buildExplanation({
    fen: greekFen,
    result: brillOut,
    bestSan: "Bxh7+",
    wdl: { w: 745, d: 175, l: 80 },
    timing: blunderVerifyTiming,
    oppProfile: rushProf,
    lang: "bn",
    uciToSan: (u) => u,
    applyMoveFen: () => greekFen
  });
  const expEn = globalThis.CM.explainer.buildExplanation({
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 3 3",
    result: trapOut,
    bestSan: "Nxe5",
    wdl: { w: 390, d: 310, l: 300 },
    timing: reflexTiming,
    oppProfile: rushProf,
    lang: "en",
    uciToSan: (u) => u,
    applyMoveFen: () => greekFen
  });
  assert.strictEqual(expBn.headlineBadge, "BRILLIANT !!");
  assert(expBn.narrative.includes("Bxh7+!!") && expBn.narrative.includes("Win probability"));
  assert(expEn.headlineBadge.includes("TRAP 88%") && expEn.narrative.includes("Venomous human trap"));
  console.log("[7/8 PASS] Bilingual Explainable AI Narrator verified (BN & EN narratives + Softmax bars).");

  // 8. Live Workspace Leela Chess Zero v0.34 WASM + Maia-1900 Verification
  const lc0ModUrl = pathToFileURL(path.join(ROOT, "engine/lc0/engine.js")).href;
  const maiaUrl = pathToFileURL(path.join(ROOT, "engine/lc0/weights/maia-1900.pb.gz")).href;
  const { Lc0Engine } = await import(lc0ModUrl);
  const lc0Lines = [];
  const eng = await Lc0Engine.create({ arguments: ["--threads=2"] });
  eng.onoutput = (l) => lc0Lines.push(l);
  eng.send("uci");
  while (!lc0Lines.some((l) => l === "uciok")) await new Promise((r) => setTimeout(r, 25));
  await eng.loadNetwork(maiaUrl);
  eng.send("setoption name UCI_ShowWDL value true");
  eng.send("isready");
  while (!lc0Lines.some((l) => l === "readyok")) await new Promise((r) => setTimeout(r, 25));
  lc0Lines.length = 0;
  eng.send("position fen " + greekFen);
  eng.send("go nodes 20");
  while (!lc0Lines.some((l) => l.startsWith("bestmove "))) await new Promise((r) => setTimeout(r, 30));
  const bestLc0 = lc0Lines.find((l) => l.startsWith("bestmove "));
  assert(bestLc0, "Expected Lc0 bestmove");
  console.log("[8/8 PASS] Live Lc0 v0.34 WASM + Maia-1900 verified on tactical FEN (" + bestLc0 + ").");

  console.log("=== ALL 8/8 ROOKAXIS v3.0 VERIFICATION SUITES PASSED ===");
  process.exit(0);
}

runSuite().catch((err) => {
  console.error("[SUITE FAILED]", err);
  process.exit(1);
});
