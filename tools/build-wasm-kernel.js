#!/usr/bin/env node
/**
 * ROOKAXIS v3.0 — Zero-Dependency WebAssembly Binary Compiler & C-Parity Verifier
 *
 * Compiles the ROOKAXIS 64-Square Tactical Bitboard, Static Exchange Evaluator (SEE),
 * Motif Bitmask Scanner & 32->32->16->6 ReLU+Softmax Neural MLP Kernel directly into
 * IEEE-754 / Wasm MVP bytecode: `engine/cm-core.wasm`.
 *
 * Memory Map (1 Page = 64 KB):
 *   0x0000 (0)    : int32 board[64]      (256 bytes)
 *   0x0100 (256)  : float features[32]   (128 bytes)
 *   0x0180 (384)  : float h1[32]         (128 bytes)
 *   0x0200 (512)  : float h2[16]         (64 bytes)
 *   0x0240 (576)  : float probs[6]       (24 bytes)
 *   0x0400 (1024) : float weights[1686]  (6744 bytes)
 *   0x2000 (8192) : int32 see_saved[64]  (256 bytes)
 *   0x2100 (8448) : int32 see_gain[32]   (128 bytes)
 *   0x2200 (8704) : int32 scan_saved[64] (256 bytes)
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

// ---------------- Wasm Binary Encoding Primitives ----------------
function uleb(val) {
  const out = [];
  let v = val >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
  } while (v !== 0);
  return out;
}

function sleb(val) {
  const out = [];
  let v = val | 0;
  let more = true;
  while (more) {
    let b = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) {
      more = false;
    } else {
      b |= 0x80;
    }
    out.push(b);
  }
  return out;
}

function f32Bytes(val) {
  const buf = Buffer.alloc(4);
  buf.writeFloatLE(val, 0);
  return [buf[0], buf[1], buf[2], buf[3]];
}

function strBytes(s) {
  const b = Buffer.from(s, "utf8");
  return [...uleb(b.length), ...b];
}

function section(id, body) {
  return [id, ...uleb(body.length), ...body];
}

function vec(items) {
  const flat = [];
  for (const it of items) flat.push(...it);
  return [...uleb(items.length), ...flat];
}

// Wasm Types & Opcodes
const I32 = 0x7f;
const F32 = 0x7d;
const VOID = 0x40;

const OP = {
  unreachable: 0x00,
  block: 0x02,
  loop: 0x03,
  if: 0x04,
  else: 0x05,
  end: 0x0b,
  br: 0x0c,
  br_if: 0x0d,
  return: 0x0f,
  call: 0x10,
  drop: 0x1a,
  select: 0x1b,
  local_get: 0x20,
  local_set: 0x21,
  local_tee: 0x22,
  i32_load: 0x28,
  f32_load: 0x2a,
  i32_store: 0x36,
  f32_store: 0x38,
  i32_const: 0x41,
  f32_const: 0x43,
  i32_eqz: 0x45,
  i32_eq: 0x46,
  i32_ne: 0x47,
  i32_lt_s: 0x48,
  i32_gt_s: 0x4a,
  i32_le_s: 0x4c,
  i32_ge_s: 0x4e,
  f32_lt: 0x5d,
  f32_gt: 0x5e,
  i32_add: 0x6a,
  i32_sub: 0x6b,
  i32_mul: 0x6c,
  i32_and: 0x71,
  i32_or: 0x72,
  i32_shl: 0x74,
  i32_shr_s: 0x75,
  f32_add: 0x92,
  f32_sub: 0x93,
  f32_mul: 0x94,
  f32_div: 0x95,
  f32_convert_i32_s: 0xb2
};

// Helpers for concise Wasm AST emission
const c32 = (n) => [OP.i32_const, ...sleb(n)];
const cf32 = (v) => [OP.f32_const, ...f32Bytes(v)];
const lget = (i) => [OP.local_get, ...uleb(i)];
const lset = (i) => [OP.local_set, ...uleb(i)];
const ltee = (i) => [OP.local_tee, ...uleb(i)];
const iload = (off = 0) => [OP.i32_load, 0x02, ...uleb(off)];
const istore = (off = 0) => [OP.i32_store, 0x02, ...uleb(off)];
const fload = (off = 0) => [OP.f32_load, 0x02, ...uleb(off)];
const fstore = (off = 0) => [OP.f32_store, 0x02, ...uleb(off)];
const call = (fnIdx) => [OP.call, ...uleb(fnIdx)];

// Read board[sq]: memory[0 + sq * 4]
const boardGet = (sqExpr) => [...sqExpr, ...c32(2), OP.i32_shl, ...iload(0)];
const boardSet = (sqExpr, valExpr) => [...sqExpr, ...c32(2), OP.i32_shl, ...valExpr, ...istore(0)];

function encodeFunc(localsList, bodyBytes) {
  // localsList: [[count, type], ...]
  const locVec = vec(localsList.map(([cnt, t]) => [...uleb(cnt), t]));
  const full = [...locVec, ...bodyBytes, OP.end];
  return [...uleb(full.length), ...full];
}

/*
 * Function Index Table:
 *   0: iabs32(x: i32) -> i32
 *   1: cm_piece_value(piece: i32) -> i32
 *   2: sq_on_board(f: i32, r: i32) -> i32
 *   3: cm_least_valuable_attacker(sq: i32, bySide: i32) -> i32
 *   4: cm_is_attacked(sq: i32, bySide: i32) -> i32
 *   5: cm_see(fromSq: i32, toSq: i32, side: i32) -> i32
 *   6: cm_scan_motifs(fromSq: i32, toSq: i32, side: i32) -> i32
 *   7: cm_fast_exp(x: f32) -> f32
 *   8: cm_mlp_forward(tempScaled100: i32) -> f32
 */

// Fn 0: iabs32(x) -> x < 0 ? -x : x
function buildFn0_iabs() {
  return encodeFunc([], [
    ...c32(0), ...lget(0), OP.i32_sub,
    ...lget(0),
    ...lget(0), ...c32(0), OP.i32_lt_s,
    OP.select
  ]);
}

// Fn 1: cm_piece_value(piece) -> i32
function buildFn1_pieceVal() {
  // local 1: t = iabs32(piece)
  const checks = [
    [1, 100],
    [2, 320],
    [3, 330],
    [4, 500],
    [5, 900],
    [6, 20000]
  ];
  const body = [...lget(0), ...call(0), ...lset(1)];
  for (const [t, val] of checks) {
    body.push(...lget(1), ...c32(t), OP.i32_eq, OP.if, VOID, ...c32(val), OP.return, OP.end);
  }
  body.push(...c32(0));
  return encodeFunc([[1, I32]], body);
}

// Fn 2: sq_on_board(f, r) -> (f >= 0 && f < 8 && r >= 0 && r < 8)
function buildFn2_onBoard() {
  return encodeFunc([], [
    ...lget(0), ...c32(0), OP.i32_ge_s,
    ...lget(0), ...c32(8), OP.i32_lt_s, OP.i32_and,
    ...lget(1), ...c32(0), OP.i32_ge_s, OP.i32_and,
    ...lget(1), ...c32(8), OP.i32_lt_s, OP.i32_and
  ]);
}

// Helper: emit ray scan for cm_least_valuable_attacker
function emitRayCheck(fLoc, rLoc, bySideLoc, cfLoc, crLoc, idxLoc, pLoc, bestValLoc, bestSqLoc, df, dr, pType1, pVal1, pType2, pVal2) {
  return [
    ...lget(fLoc), ...c32(df), OP.i32_add, ...lset(cfLoc),
    ...lget(rLoc), ...c32(dr), OP.i32_add, ...lset(crLoc),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(cfLoc), ...lget(crLoc), ...call(2), OP.i32_eqz, OP.br_if, 1,
        ...lget(crLoc), ...c32(3), OP.i32_shl, ...lget(cfLoc), OP.i32_or, ...ltee(idxLoc),
        ...c32(2), OP.i32_shl, ...iload(0), ...ltee(pLoc),
        ...c32(0), OP.i32_ne,
        OP.if, VOID,
          ...lget(pLoc), ...lget(bySideLoc), ...c32(pType1), OP.i32_mul, OP.i32_eq,
          ...c32(pVal1), ...lget(bestValLoc), OP.i32_lt_s, OP.i32_and,
          OP.if, VOID,
            ...c32(pVal1), ...lset(bestValLoc),
            ...lget(idxLoc), ...lset(bestSqLoc),
          OP.else,
            ...lget(pLoc), ...lget(bySideLoc), ...c32(pType2), OP.i32_mul, OP.i32_eq,
            ...c32(pVal2), ...lget(bestValLoc), OP.i32_lt_s, OP.i32_and,
            OP.if, VOID,
              ...c32(pVal2), ...lset(bestValLoc),
              ...lget(idxLoc), ...lset(bestSqLoc),
            OP.end,
          OP.end,
          OP.br, 2,
        OP.end,
        ...lget(cfLoc), ...c32(df), OP.i32_add, ...lset(cfLoc),
        ...lget(crLoc), ...c32(dr), OP.i32_add, ...lset(crLoc),
        OP.br, 0,
      OP.end,
    OP.end
  ];
}

// Fn 3: cm_least_valuable_attacker(sq: 0, bySide: 1) -> i32
function buildFn3_lva() {
  // locals: 2=f, 3=r, 4=bestSq, 5=bestVal, 6=cf, 7=cr, 8=idx, 9=p
  const f = 2, r = 3, bestSq = 4, bestVal = 5, cf = 6, cr = 7, idx = 8, p = 9;
  const body = [
    ...lget(0), ...c32(7), OP.i32_and, ...lset(f),
    ...lget(0), ...c32(3), OP.i32_shr_s, ...lset(r),
    ...c32(-1), ...lset(bestSq),
    ...c32(999999), ...lset(bestVal),

    // 1. Pawns (r - bySide, f - 1 / f + 1)
    ...lget(r), ...lget(1), OP.i32_sub, ...ltee(cr),
    ...c32(0), OP.i32_ge_s, ...lget(cr), ...c32(8), OP.i32_lt_s, OP.i32_and,
    OP.if, VOID,
      ...lget(f), ...c32(0), OP.i32_gt_s,
      OP.if, VOID,
        ...lget(cr), ...c32(3), OP.i32_shl, ...lget(f), ...c32(1), OP.i32_sub, OP.i32_or, ...ltee(idx),
        ...c32(2), OP.i32_shl, ...iload(0), ...lget(1), OP.i32_eq,
        OP.if, VOID, ...lget(idx), OP.return, OP.end,
      OP.end,
      ...lget(f), ...c32(7), OP.i32_lt_s,
      OP.if, VOID,
        ...lget(cr), ...c32(3), OP.i32_shl, ...lget(f), ...c32(1), OP.i32_add, OP.i32_or, ...ltee(idx),
        ...c32(2), OP.i32_shl, ...iload(0), ...lget(1), OP.i32_eq,
        OP.if, VOID, ...lget(idx), OP.return, OP.end,
      OP.end,
    OP.end
  ];

  // 2. Knights (8 jumps)
  const kJumps = [[-2, 1], [-1, 2], [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1]];
  for (const [df, dr] of kJumps) {
    body.push(
      ...lget(f), ...c32(df), OP.i32_add, ...lset(cf),
      ...lget(r), ...c32(dr), OP.i32_add, ...lset(cr),
      ...lget(cf), ...lget(cr), ...call(2),
      OP.if, VOID,
        ...lget(cr), ...c32(3), OP.i32_shl, ...lget(cf), OP.i32_or, ...ltee(idx),
        ...c32(2), OP.i32_shl, ...iload(0), ...lget(1), ...c32(2), OP.i32_mul, OP.i32_eq,
        OP.if, VOID, ...lget(idx), OP.return, OP.end,
      OP.end
    );
  }

  // 3. Diagonal rays (Bishop=3/330, Queen=5/900)
  for (const [df, dr] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    body.push(...emitRayCheck(f, r, 1, cf, cr, idx, p, bestVal, bestSq, df, dr, 3, 330, 5, 900));
  }
  body.push(...lget(bestVal), ...c32(330), OP.i32_eq, OP.if, VOID, ...lget(bestSq), OP.return, OP.end);

  // 4. Orthogonal rays (Rook=4/500, Queen=5/900)
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    body.push(...emitRayCheck(f, r, 1, cf, cr, idx, p, bestVal, bestSq, df, dr, 4, 500, 5, 900));
  }
  body.push(...lget(bestSq), ...c32(0), OP.i32_ge_s, OP.if, VOID, ...lget(bestSq), OP.return, OP.end);

  // 5. King steps (8 neighbors)
  for (let dr = -1; dr <= 1; dr++) {
    for (let df = -1; df <= 1; df++) {
      if (df === 0 && dr === 0) continue;
      body.push(
        ...lget(f), ...c32(df), OP.i32_add, ...lset(cf),
        ...lget(r), ...c32(dr), OP.i32_add, ...lset(cr),
        ...lget(cf), ...lget(cr), ...call(2),
        OP.if, VOID,
          ...lget(cr), ...c32(3), OP.i32_shl, ...lget(cf), OP.i32_or, ...ltee(idx),
          ...c32(2), OP.i32_shl, ...iload(0), ...lget(1), ...c32(6), OP.i32_mul, OP.i32_eq,
          OP.if, VOID, ...lget(idx), OP.return, OP.end,
        OP.end
      );
    }
  }

  body.push(...c32(-1));
  return encodeFunc([[8, I32]], body);
}

// Fn 4: cm_is_attacked(sq, bySide) -> (cm_least_valuable_attacker(sq, bySide) >= 0)
function buildFn4_isAttacked() {
  return encodeFunc([], [
    ...lget(0), ...lget(1), ...call(3), ...c32(0), OP.i32_ge_s
  ]);
}

// Fn 5: cm_see(fromSq: 0, toSq: 1, side: 2) -> i32
function buildFn5_see() {
  // locals: 3=mover, 4=i, 5=depth, 6=trophyVal, 7=stm, 8=attSq, 9=attPiece, 10=neg
  const mover = 3, i = 4, depth = 5, trophyVal = 6, stm = 7, attSq = 8, attPiece = 9, neg = 10;
  const SAVED_OFF = 8192; // 0x2000
  const GAIN_OFF = 8448;  // 0x2100

  const body = [
    ...boardGet(lget(0)), ...ltee(mover),
    OP.i32_eqz, OP.if, VOID, ...c32(0), OP.return, OP.end,

    // Save board[0..63] to SAVED_OFF
    ...c32(0), ...lset(i),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(i), ...c32(64), OP.i32_ge_s, OP.br_if, 1,
        ...lget(i), ...c32(2), OP.i32_shl,
        ...boardGet(lget(i)),
        ...istore(SAVED_OFF),
        ...lget(i), ...c32(1), OP.i32_add, ...lset(i),
        OP.br, 0,
      OP.end,
    OP.end,

    // gain[0] = cm_piece_value(board[toSq])
    ...c32(0),
    ...boardGet(lget(1)), ...call(1),
    ...istore(GAIN_OFF),

    ...c32(0), ...lset(depth),
    ...lget(mover), ...call(1), ...lset(trophyVal),
    ...boardSet(lget(1), lget(mover)),
    ...boardSet(lget(0), c32(0)),
    ...c32(0), ...lget(2), OP.i32_sub, ...lset(stm),

    // Exchange loop
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(depth), ...c32(30), OP.i32_ge_s, OP.br_if, 1,
        ...lget(1), ...lget(stm), ...call(3), ...ltee(attSq),
        ...c32(0), OP.i32_lt_s, OP.br_if, 1,

        ...lget(depth), ...c32(1), OP.i32_add, ...lset(depth),
        // gain[depth] = trophyVal - gain[depth - 1]
        ...lget(depth), ...c32(2), OP.i32_shl,
        ...lget(trophyVal),
        ...lget(depth), ...c32(1), OP.i32_sub, ...c32(2), OP.i32_shl, ...iload(GAIN_OFF),
        OP.i32_sub,
        ...istore(GAIN_OFF),

        ...boardGet(lget(attSq)), ...ltee(attPiece),
        ...call(1), ...lset(trophyVal),
        ...boardSet(lget(1), lget(attPiece)),
        ...boardSet(lget(attSq), c32(0)),
        ...c32(0), ...lget(stm), OP.i32_sub, ...lset(stm),

        // Illegal king capture rollback check
        ...lget(trophyVal), ...c32(20000), OP.i32_eq,
        OP.if, VOID,
          ...lget(1), ...lget(stm), ...call(3), ...c32(0), OP.i32_ge_s,
          OP.if, VOID,
            ...lget(depth), ...c32(1), OP.i32_sub, ...lset(depth),
          OP.end,
          OP.br, 2,
        OP.end,
        OP.br, 0,
      OP.end,
    OP.end,

    // Negamax back-prop: while (depth > 0)
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(depth), ...c32(0), OP.i32_le_s, OP.br_if, 1,
        ...c32(0),
        ...lget(depth), ...c32(2), OP.i32_shl, ...iload(GAIN_OFF),
        OP.i32_sub, ...ltee(neg),
        ...lget(depth), ...c32(1), OP.i32_sub, ...c32(2), OP.i32_shl, ...iload(GAIN_OFF),
        OP.i32_lt_s,
        OP.if, VOID,
          ...lget(depth), ...c32(1), OP.i32_sub, ...c32(2), OP.i32_shl,
          ...lget(neg),
          ...istore(GAIN_OFF),
        OP.end,
        ...lget(depth), ...c32(1), OP.i32_sub, ...lset(depth),
        OP.br, 0,
      OP.end,
    OP.end,

    // Restore board[0..63]
    ...c32(0), ...lset(i),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(i), ...c32(64), OP.i32_ge_s, OP.br_if, 1,
        ...boardSet(lget(i), [...lget(i), ...c32(2), OP.i32_shl, ...iload(SAVED_OFF)]),
        ...lget(i), ...c32(1), OP.i32_add, ...lset(i),
        OP.br, 0,
      OP.end,
    OP.end,

    // return gain[0]
    ...c32(0), ...iload(GAIN_OFF)
  ];

  return encodeFunc([[8, I32]], body);
}

// Fn 6: cm_scan_motifs(fromSq: 0, toSq: 1, side: 2) -> i32
function buildFn6_scanMotifs() {
  /*
   * Locals:
   *  3: mover, 4: mask, 5: enemyKingSq, 6: preAttackedKing, 7: savedFrom, 8: savedTo,
   *  9: sq, 10: fp / ep, 11: fVal / eVal, 12: capturedVal, 13: kf, 14: kr, 15: tf, 16: tr,
   *  17: moverType, 18: moverVal, 19: forkTargets, 20: ef, 21: er, 22: df, 23: dr,
   *  24: hits, 25: stepF, 26: stepR, 27: cf, 28: cr, 29: clear, 30: behindP, 31: oppSide
   */
  const mover = 3, mask = 4, enemyKingSq = 5, preAttackedKing = 6, savedFrom = 7, savedTo = 8;
  const sq = 9, ep = 10, eVal = 11, capturedVal = 12, kf = 13, kr = 14, tf = 15, tr = 16;
  const moverType = 17, moverVal = 18, forkTargets = 19, ef = 20, er = 21, df = 22, dr = 23;
  const hits = 24, stepF = 25, stepR = 26, cf = 27, cr = 28, clear = 29, behindP = 30, oppSide = 31;

  const body = [
    ...boardGet(lget(0)), ...ltee(mover),
    OP.i32_eqz, OP.if, VOID, ...c32(0), OP.return, OP.end,

    ...c32(0), ...lset(mask),
    ...c32(0), ...lget(2), OP.i32_sub, ...lset(oppSide),

    // SEE <= -95 -> MOTIF_SACRIFICE (1)
    ...lget(0), ...lget(1), ...lget(2), ...call(5),
    ...c32(-95), OP.i32_le_s,
    OP.if, VOID, ...c32(1), ...lset(mask), OP.end,

    // Find enemyKingSq
    ...c32(-1), ...lset(enemyKingSq),
    ...c32(0), ...lset(sq),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(sq), ...c32(64), OP.i32_ge_s, OP.br_if, 1,
        ...boardGet(lget(sq)), ...lget(oppSide), ...c32(6), OP.i32_mul, OP.i32_eq,
        OP.if, VOID, ...lget(sq), ...lset(enemyKingSq), OP.br, 2, OP.end,
        ...lget(sq), ...c32(1), OP.i32_add, ...lset(sq),
        OP.br, 0,
      OP.end,
    OP.end,

    // preAttackedKing
    ...c32(0), ...lset(preAttackedKing),
    ...lget(enemyKingSq), ...c32(0), OP.i32_ge_s,
    OP.if, VOID,
      ...lget(enemyKingSq), ...lget(2), ...call(4), ...lset(preAttackedKing),
    OP.end,

    // Make move temporarily
    ...boardGet(lget(0)), ...lset(savedFrom),
    ...boardGet(lget(1)), ...ltee(savedTo), ...call(1), ...lset(capturedVal),
    ...boardSet(lget(1), lget(mover)),
    ...boardSet(lget(0), c32(0)),

    // 1. Positional en-prise sacrifice check (another friendly piece >=320 left hanging)
    ...lget(mask), ...c32(1), OP.i32_and, OP.i32_eqz,
    OP.if, VOID,
      ...c32(0), ...lset(sq),
      OP.block, VOID,
        OP.loop, VOID,
          ...lget(sq), ...c32(64), OP.i32_ge_s, OP.br_if, 1,
          ...lget(sq), ...lget(1), OP.i32_ne,
          OP.if, VOID,
            ...boardGet(lget(sq)), ...ltee(ep), ...lget(2), OP.i32_mul, ...c32(0), OP.i32_gt_s,
            OP.if, VOID,
              ...lget(ep), ...call(1), ...ltee(eVal),
              ...c32(320), OP.i32_ge_s,
              ...lget(eVal), ...c32(20000), OP.i32_lt_s, OP.i32_and,
              ...lget(eVal), ...lget(capturedVal), OP.i32_sub, ...c32(180), OP.i32_ge_s, OP.i32_and,
              OP.if, VOID,
                ...lget(sq), ...lget(oppSide), ...call(4),
                ...lget(sq), ...lget(2), ...call(4), OP.i32_eqz, OP.i32_and,
                OP.if, VOID,
                  ...lget(mask), ...c32(1), OP.i32_or, ...lset(mask),
                  OP.br, 5,
                OP.end,
              OP.end,
            OP.end,
          OP.end,
          ...lget(sq), ...c32(1), OP.i32_add, ...lset(sq),
          OP.br, 0,
        OP.end,
      OP.end,
    OP.end,

    ...lget(1), ...c32(7), OP.i32_and, ...lset(tf),
    ...lget(1), ...c32(3), OP.i32_shr_s, ...lset(tr),

    // 2. King-Ring Strike (16) & Back-Rank Threat (32)
    ...lget(enemyKingSq), ...c32(0), OP.i32_ge_s,
    OP.if, VOID,
      ...lget(enemyKingSq), ...c32(7), OP.i32_and, ...lset(kf),
      ...lget(enemyKingSq), ...c32(3), OP.i32_shr_s, ...lset(kr),
      ...lget(kf), ...lget(tf), OP.i32_sub, ...call(0), ...c32(1), OP.i32_le_s,
      ...lget(kr), ...lget(tr), OP.i32_sub, ...call(0), ...c32(1), OP.i32_le_s, OP.i32_and,
      OP.if, VOID,
        ...lget(mask), ...c32(16), OP.i32_or, ...lset(mask),
      OP.end,

      // Back rank check (requires >= 2 friendly pawns blocking escape rank)
      ...lget(kr),
      ...c32(7), ...c32(0), ...lget(2), ...c32(1), OP.i32_eq, OP.select,
      OP.i32_eq,
      ...lget(enemyKingSq), ...lget(2), ...call(4), OP.i32_and,
      OP.if, VOID,
        ...c32(0), ...lset(clear), // reuse clear as blocked pawn counter
        ...c32(6), ...c32(1), ...lget(2), ...c32(1), OP.i32_eq, OP.select, ...lset(cr),
        ...c32(-1), ...lset(df),
        OP.block, VOID,
          OP.loop, VOID,
            ...lget(df), ...c32(1), OP.i32_gt_s, OP.br_if, 1,
            ...lget(kf), ...lget(df), OP.i32_add, ...ltee(cf),
            ...c32(0), OP.i32_ge_s, ...lget(cf), ...c32(8), OP.i32_lt_s, OP.i32_and,
            OP.if, VOID,
              ...lget(cr), ...c32(3), OP.i32_shl, ...lget(cf), OP.i32_or,
              ...c32(2), OP.i32_shl, ...iload(0),
              ...lget(oppSide), OP.i32_eq,
              OP.if, VOID, ...lget(clear), ...c32(1), OP.i32_add, ...lset(clear), OP.end,
            OP.end,
            ...lget(df), ...c32(1), OP.i32_add, ...lset(df),
            OP.br, 0,
          OP.end,
        OP.end,
        ...lget(clear), ...c32(2), OP.i32_ge_s,
        OP.if, VOID, ...lget(mask), ...c32(32), OP.i32_or, ...lset(mask), OP.end,
      OP.end,
    OP.end,

    // 3. Fork (2) & Pin/Skewer (4) Detector
    ...lget(mover), ...call(0), ...lset(moverType),
    ...lget(mover), ...call(1), ...lset(moverVal),
    ...c32(0), ...lset(forkTargets),
    ...c32(0), ...lset(sq),

    OP.block, VOID,
      OP.loop, VOID,
        ...lget(sq), ...c32(64), OP.i32_ge_s, OP.br_if, 1,
        ...boardGet(lget(sq)), ...ltee(ep), ...lget(oppSide), OP.i32_mul, ...c32(0), OP.i32_gt_s,
        OP.if, VOID,
          ...lget(ep), ...call(1), ...ltee(eVal), ...c32(320), OP.i32_ge_s,
          OP.if, VOID,
            ...lget(sq), ...c32(7), OP.i32_and, ...ltee(ef), ...lget(tf), OP.i32_sub, ...lset(df),
            ...lget(sq), ...c32(3), OP.i32_shr_s, ...ltee(er), ...lget(tr), OP.i32_sub, ...lset(dr),
            ...c32(0), ...lset(hits),

            // Pawn
            ...lget(moverType), ...c32(1), OP.i32_eq,
            OP.if, VOID,
              ...lget(dr), ...lget(2), OP.i32_eq,
              ...lget(df), ...call(0), ...c32(1), OP.i32_eq, OP.i32_and,
              OP.if, VOID, ...c32(1), ...lset(hits), OP.end,
            OP.else,
              // Knight
              ...lget(moverType), ...c32(2), OP.i32_eq,
              OP.if, VOID,
                ...lget(df), ...call(0), ...c32(1), OP.i32_eq, ...lget(dr), ...call(0), ...c32(2), OP.i32_eq, OP.i32_and,
                ...lget(df), ...call(0), ...c32(2), OP.i32_eq, ...lget(dr), ...call(0), ...c32(1), OP.i32_eq, OP.i32_and,
                OP.i32_or,
                OP.if, VOID, ...c32(1), ...lset(hits), OP.end,
              OP.else,
                // King
                ...lget(moverType), ...c32(6), OP.i32_eq,
                OP.if, VOID,
                  ...lget(df), ...call(0), ...c32(1), OP.i32_le_s,
                  ...lget(dr), ...call(0), ...c32(1), OP.i32_le_s, OP.i32_and,
                  OP.if, VOID, ...c32(1), ...lset(hits), OP.end,
                OP.else,
                  // Sliders (B=3, R=4, Q=5)
                  // ortho = (df==0 || dr==0), diag = (abs(df)==abs(dr))
                  ...lget(moverType), ...c32(4), OP.i32_eq, ...lget(moverType), ...c32(5), OP.i32_eq, OP.i32_or,
                  ...lget(df), OP.i32_eqz, ...lget(dr), OP.i32_eqz, OP.i32_or, OP.i32_and,

                  ...lget(moverType), ...c32(3), OP.i32_eq, ...lget(moverType), ...c32(5), OP.i32_eq, OP.i32_or,
                  ...lget(df), ...call(0), ...lget(dr), ...call(0), OP.i32_eq, OP.i32_and,
                  OP.i32_or,
                  OP.if, VOID,
                    ...c32(0),
                    ...c32(1), ...c32(-1), ...lget(df), ...c32(0), OP.i32_gt_s, OP.select,
                    ...lget(df), OP.i32_eqz, OP.select, ...lset(stepF),

                    ...c32(0),
                    ...c32(1), ...c32(-1), ...lget(dr), ...c32(0), OP.i32_gt_s, OP.select,
                    ...lget(dr), OP.i32_eqz, OP.select, ...lset(stepR),

                    ...lget(tf), ...lget(stepF), OP.i32_add, ...lset(cf),
                    ...lget(tr), ...lget(stepR), OP.i32_add, ...lset(cr),
                    ...c32(1), ...lset(clear),

                    OP.block, VOID,
                      OP.loop, VOID,
                        ...lget(cf), ...lget(ef), OP.i32_eq, ...lget(cr), ...lget(er), OP.i32_eq, OP.i32_and,
                        OP.br_if, 1,
                        ...lget(cr), ...c32(3), OP.i32_shl, ...lget(cf), OP.i32_or,
                        ...c32(2), OP.i32_shl, ...iload(0), ...c32(0), OP.i32_ne,
                        OP.if, VOID, ...c32(0), ...lset(clear), OP.br, 2, OP.end,
                        ...lget(cf), ...lget(stepF), OP.i32_add, ...lset(cf),
                        ...lget(cr), ...lget(stepR), OP.i32_add, ...lset(cr),
                        OP.br, 0,
                      OP.end,
                    OP.end,

                    ...lget(clear),
                    OP.if, VOID,
                      ...c32(1), ...lset(hits),
                      // Check behind target for Pin / Skewer (K/Q/R >= 500)
                      ...lget(ef), ...lget(stepF), OP.i32_add, ...lset(cf),
                      ...lget(er), ...lget(stepR), OP.i32_add, ...lset(cr),
                      OP.block, VOID,
                        OP.loop, VOID,
                          ...lget(cf), ...lget(cr), ...call(2), OP.i32_eqz, OP.br_if, 1,
                          ...lget(cr), ...c32(3), OP.i32_shl, ...lget(cf), OP.i32_or,
                          ...c32(2), OP.i32_shl, ...iload(0), ...ltee(behindP),
                          ...c32(0), OP.i32_ne,
                          OP.if, VOID,
                            ...lget(behindP), ...lget(oppSide), OP.i32_mul, ...c32(0), OP.i32_gt_s,
                            ...lget(behindP), ...call(1), ...c32(500), OP.i32_ge_s, OP.i32_and,
                            OP.if, VOID,
                              ...lget(mask), ...c32(4), OP.i32_or, ...lset(mask),
                            OP.end,
                            OP.br, 2,
                          OP.end,
                          ...lget(cf), ...lget(stepF), OP.i32_add, ...lset(cf),
                          ...lget(cr), ...lget(stepR), OP.i32_add, ...lset(cr),
                          OP.br, 0,
                        OP.end,
                      OP.end,
                    OP.end,
                  OP.end,
                OP.end,
              OP.end,
            OP.end,

            ...lget(hits),
            OP.if, VOID,
              ...lget(eVal), ...lget(moverVal), OP.i32_gt_s,
              ...lget(eVal), ...c32(20000), OP.i32_ge_s, OP.i32_or,
              ...lget(sq), ...lget(oppSide), ...call(4), OP.i32_eqz, OP.i32_or,
              OP.if, VOID,
                ...lget(forkTargets), ...c32(1), OP.i32_add, ...lset(forkTargets),
              OP.end,
            OP.end,
          OP.end,
        OP.end,
        ...lget(sq), ...c32(1), OP.i32_add, ...lset(sq),
        OP.br, 0,
      OP.end,
    OP.end,

    ...lget(forkTargets), ...c32(2), OP.i32_ge_s,
    OP.if, VOID, ...lget(mask), ...c32(2), OP.i32_or, ...lset(mask), OP.end,

    // 4. Discovered Check (8)
    ...lget(enemyKingSq), ...c32(0), OP.i32_ge_s,
    ...lget(preAttackedKing), OP.i32_eqz, OP.i32_and,
    OP.if, VOID,
      ...lget(enemyKingSq), ...lget(2), ...call(4),
      OP.if, VOID,
        ...boardSet(lget(1), c32(0)),
        ...lget(enemyKingSq), ...lget(2), ...call(4),
        OP.if, VOID, ...lget(mask), ...c32(8), OP.i32_or, ...lset(mask), OP.end,
        ...boardSet(lget(1), lget(mover)),
      OP.end,
    OP.end,

    // Restore board
    ...boardSet(lget(0), lget(savedFrom)),
    ...boardSet(lget(1), lget(savedTo)),
    ...lget(mask)
  ];

  return encodeFunc([[29, I32]], body);
}

// Fn 7: cm_fast_exp(x: f32) -> f32
function buildFn7_fastExp() {
  // locals: 1=u(f32), 2=y(f32), 3=i(i32)
  const u = 1, y = 2, i = 3;
  return encodeFunc([[2, F32], [1, I32]], [
    ...lget(0), ...cf32(-16.0), OP.f32_lt,
    OP.if, VOID, ...cf32(0.0), OP.return, OP.end,
    ...lget(0), ...cf32(16.0), OP.f32_gt,
    OP.if, VOID, ...cf32(16.0), ...lset(0), OP.end,

    ...lget(0), ...cf32(0.015625), OP.f32_mul, ...ltee(u),
    ...cf32(1.0), OP.f32_add,
    ...cf32(0.5), ...lget(u), OP.f32_mul, ...lget(u), OP.f32_mul, OP.f32_add,
    ...cf32(0.16666667), ...lget(u), OP.f32_mul, ...lget(u), OP.f32_mul, ...lget(u), OP.f32_mul, OP.f32_add,
    ...lset(y),

    ...c32(0), ...lset(i),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(i), ...c32(6), OP.i32_ge_s, OP.br_if, 1,
        ...lget(y), ...lget(y), OP.f32_mul, ...lset(y),
        ...lget(i), ...c32(1), OP.i32_add, ...lset(i),
        OP.br, 0,
      OP.end,
    OP.end,
    ...lget(y)
  ]);
}

// Fn 8: cm_mlp_forward(tempScaled100: i32) -> f32
function buildFn8_mlpForward() {
  /*
   * Memory Offsets:
   *   FEAT_OFF = 256  (32 floats)
   *   H1_OFF   = 384  (32 floats)
   *   H2_OFF   = 512  (16 floats)
   *   PROB_OFF = 576  (6 floats)
   *   W_OFF    = 1024 (1686 floats)
   * Locals:
   *   i32: 1=wOff, 2=o, 3=i
   *   f32: 4=temp, 5=sum, 6=v, 7=maxLogit, 8=expSum, 9=bestP, 10=inv
   */
  const wOff = 1, o = 2, i = 3;
  const temp = 4, sum = 5, v = 6, maxLogit = 7, expSum = 8, bestP = 9, inv = 10;
  const FEAT_OFF = 256, H1_OFF = 384, H2_OFF = 512, PROB_OFF = 576, W_OFF = 1024;

  const wNext = () => [
    ...lget(wOff), ...c32(2), OP.i32_shl, ...fload(W_OFF),
    ...lget(wOff), ...c32(1), OP.i32_add, ...lset(wOff)
  ];

  const emitDenseLayer = (inN, outN, inOff, outOff, relu) => [
    ...c32(0), ...lset(o),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(o), ...c32(outN), OP.i32_ge_s, OP.br_if, 1,
        ...cf32(0.0), ...lset(sum),
        ...c32(0), ...lset(i),
        OP.block, VOID,
          OP.loop, VOID,
            ...lget(i), ...c32(inN), OP.i32_ge_s, OP.br_if, 1,
            ...lget(sum),
            ...wNext(),
            ...lget(i), ...c32(2), OP.i32_shl, ...fload(inOff),
            OP.f32_mul, OP.f32_add, ...lset(sum),
            ...lget(i), ...c32(1), OP.i32_add, ...lset(i),
            OP.br, 0,
          OP.end,
        OP.end,
        ...lget(o), ...c32(2), OP.i32_shl, ...lget(sum), ...fstore(outOff),
        ...lget(o), ...c32(1), OP.i32_add, ...lset(o),
        OP.br, 0,
      OP.end,
    OP.end,

    // Add bias (+ optional ReLU)
    ...c32(0), ...lset(o),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(o), ...c32(outN), OP.i32_ge_s, OP.br_if, 1,
        ...lget(o), ...c32(2), OP.i32_shl, ...fload(outOff),
        ...wNext(),
        OP.f32_add, ...lset(v),
        ...(relu
          ? [
              ...lget(o), ...c32(2), OP.i32_shl,
              ...lget(v), ...cf32(0.0), ...lget(v), ...cf32(0.0), OP.f32_gt, OP.select,
              ...fstore(outOff)
            ]
          : [
              ...lget(v), ...lget(temp), OP.f32_div, ...lset(v),
              ...lget(o), ...c32(2), OP.i32_shl, ...lget(v), ...fstore(outOff),
              ...lget(v), ...lget(maxLogit), OP.f32_gt,
              OP.if, VOID, ...lget(v), ...lset(maxLogit), OP.end
            ]),
        ...lget(o), ...c32(1), OP.i32_add, ...lset(o),
        OP.br, 0,
      OP.end,
    OP.end
  ];

  const body = [
    ...lget(0), ...c32(10), OP.i32_gt_s,
    OP.if, F32,
      ...lget(0), OP.f32_convert_i32_s, ...cf32(100.0), OP.f32_div,
    OP.else,
      ...cf32(1.0),
    OP.end,
    ...lset(temp),

    ...c32(0), ...lset(wOff),
    ...cf32(-1e9), ...lset(maxLogit),

    ...emitDenseLayer(32, 32, FEAT_OFF, H1_OFF, true),
    ...emitDenseLayer(32, 16, H1_OFF, H2_OFF, true),
    ...emitDenseLayer(16, 6, H2_OFF, PROB_OFF, false),

    // Softmax exp & sum
    ...cf32(0.0), ...lset(expSum),
    ...c32(0), ...lset(o),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(o), ...c32(6), OP.i32_ge_s, OP.br_if, 1,
        ...lget(o), ...c32(2), OP.i32_shl, ...fload(PROB_OFF),
        ...lget(maxLogit), OP.f32_sub, ...call(7), ...lset(v),
        ...lget(o), ...c32(2), OP.i32_shl, ...lget(v), ...fstore(PROB_OFF),
        ...lget(expSum), ...lget(v), OP.f32_add, ...lset(expSum),
        ...lget(o), ...c32(1), OP.i32_add, ...lset(o),
        OP.br, 0,
      OP.end,
    OP.end,

    ...lget(expSum), ...cf32(1e-12), OP.f32_gt,
    OP.if, F32,
      ...cf32(1.0), ...lget(expSum), OP.f32_div,
    OP.else,
      ...cf32(1.0 / 6.0),
    OP.end,
    ...lset(inv),

    ...cf32(0.0), ...lset(bestP),
    ...c32(0), ...lset(o),
    OP.block, VOID,
      OP.loop, VOID,
        ...lget(o), ...c32(6), OP.i32_ge_s, OP.br_if, 1,
        ...lget(o), ...c32(2), OP.i32_shl, ...fload(PROB_OFF),
        ...lget(inv), OP.f32_mul, ...lset(v),
        ...lget(o), ...c32(2), OP.i32_shl, ...lget(v), ...fstore(PROB_OFF),
        ...lget(v), ...lget(bestP), OP.f32_gt,
        OP.if, VOID, ...lget(v), ...lset(bestP), OP.end,
        ...lget(o), ...c32(1), OP.i32_add, ...lset(o),
        OP.br, 0,
      OP.end,
    OP.end,

    ...lget(bestP)
  ];

  return encodeFunc([[3, I32], [7, F32]], body);
}

function buildWasmBinary() {
  // Type Section (Section 1)
  // 0: (i32) -> i32
  // 1: (i32, i32) -> i32
  // 2: (i32, i32, i32) -> i32
  // 3: (f32) -> f32
  // 4: (i32) -> f32
  const types = [
    [0x60, ...vec([[I32]]), ...vec([[I32]])],
    [0x60, ...vec([[I32], [I32]]), ...vec([[I32]])],
    [0x60, ...vec([[I32], [I32], [I32]]), ...vec([[I32]])],
    [0x60, ...vec([[F32]]), ...vec([[F32]])],
    [0x60, ...vec([[I32]]), ...vec([[F32]])]
  ];
  const typeSec = section(1, vec(types));

  // Function Section (Section 3): map fn 0..8 -> type index
  const funcTypes = [0, 0, 1, 1, 1, 2, 2, 3, 4];
  const funcSec = section(3, vec(funcTypes.map((t) => uleb(t))));

  // Memory Section (Section 5): 1 page min, 2 pages max
  const memSec = section(5, vec([[0x01, ...uleb(1), ...uleb(2)]]));

  // Export Section (Section 7)
  const exportsList = [
    [...strBytes("memory"), 0x02, ...uleb(0)],
    [...strBytes("cm_piece_value"), 0x00, ...uleb(1)],
    [...strBytes("cm_least_valuable_attacker"), 0x00, ...uleb(3)],
    [...strBytes("cm_is_attacked"), 0x00, ...uleb(4)],
    [...strBytes("cm_see"), 0x00, ...uleb(5)],
    [...strBytes("cm_scan_motifs"), 0x00, ...uleb(6)],
    [...strBytes("cm_mlp_forward"), 0x00, ...uleb(8)]
  ];
  const exportSec = section(7, vec(exportsList));

  // Code Section (Section 10)
  const bodies = [
    buildFn0_iabs(),
    buildFn1_pieceVal(),
    buildFn2_onBoard(),
    buildFn3_lva(),
    buildFn4_isAttacked(),
    buildFn5_see(),
    buildFn6_scanMotifs(),
    buildFn7_fastExp(),
    buildFn8_mlpForward()
  ];
  const codeSec = section(10, vec(bodies));

  const bytes = [
    0x00, 0x61, 0x73, 0x6d, // "\0asm"
    0x01, 0x00, 0x00, 0x00, // version 1
    ...typeSec,
    ...funcSec,
    ...memSec,
    ...exportSec,
    ...codeSec
  ];
  return Buffer.from(bytes);
}

async function main() {
  const root = path.resolve(__dirname, "..");
  const outPath = path.join(root, "engine", "cm-core.wasm");
  const wasmBuf = buildWasmBinary();

  assert(WebAssembly.validate(wasmBuf), "Generated Wasm binary failed WebAssembly.validate()!");
  fs.writeFileSync(outPath, wasmBuf);
  console.log("[BUILD] Wrote engine/cm-core.wasm (" + wasmBuf.length + " bytes)");

  if (process.argv.includes("--verify")) {
    const { instance } = await WebAssembly.instantiate(wasmBuf);
    const exp = instance.exports;
    const memBuf = exp.memory.buffer;
    const board = new Int32Array(memBuf, 0, 64);
    const features = new Float32Array(memBuf, 256, 32);
    const probs = new Float32Array(memBuf, 576, 6);
    const weights = new Float32Array(memBuf, 1024, 1686);

    // Test 1: Fried Liver Nxf7! (Ng5 -> f7 supported by Bc4, forking Qd8 & Rh8)
    board.fill(0);
    board[4] = 6;
    board[26] = 3;
    board[38] = 2;
    board[60] = -6;
    board[59] = -5;
    board[63] = -4;
    board[53] = -1;

    const t0 = performance.now();
    const seeFried = exp.cm_see(38, 53, 1);
    const motifsFried = exp.cm_scan_motifs(38, 53, 1);
    assert.strictEqual(seeFried, 100);
    assert((motifsFried & 2) !== 0, "Expected FORK motif on Nxf7");
    assert((motifsFried & 16) !== 0, "Expected KING_RING_HIT motif on Nxf7");

    // Test 2: Greek Gift Sacrifice Bxh7+! (Bd3 -> h7 defended by Kg8)
    board.fill(0);
    board[4] = 6;
    board[19] = 3;
    board[62] = -6;
    board[55] = -1;
    const seeGreek = exp.cm_see(19, 55, 1);
    const motifsGreek = exp.cm_scan_motifs(19, 55, 1);
    assert.strictEqual(seeGreek, -230);
    assert((motifsGreek & 1) !== 0, "Expected SACRIFICE motif on Bxh7+");
    assert((motifsGreek & 16) !== 0, "Expected KING_RING_HIT motif on Bxh7+");

    // Test 3: Cortex-MLP Forward Pass
    for (let i = 0; i < 32; i++) features[i] = 0.25;
    for (let i = 0; i < 1686; i++) weights[i] = ((i % 7) - 3) * 0.05;
    const topP = exp.cm_mlp_forward(100);
    const elapsedUs = (performance.now() - t0) * 1000;
    let sumP = 0;
    for (let i = 0; i < 6; i++) sumP += probs[i];

    assert(topP > 0.16 && topP <= 1.0);
    assert(Math.abs(sumP - 1.0) < 1e-4);
    console.log(
      "[WASM-PASS] cm-core.wasm verified in " +
        elapsedUs.toFixed(1) +
        " us: FriedLiver(SEE=" +
        seeFried +
        ", motifs=" +
        motifsFried +
        "), GreekGift(SEE=" +
        seeGreek +
        ", motifs=" +
        motifsGreek +
        "), MLP(top=" +
        topP.toFixed(4) +
        ", sum=" +
        sumP.toFixed(5) +
        ")"
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
