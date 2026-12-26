// Headless 1,000-Game Stability Stress Test (mcr-mahjong)
// Uses shared invariants from ../../webapp-kit/tools/shared-invariants.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Invariants, runStressTest } from '../../webapp-kit/tools/shared-invariants.mjs';

const require = createRequire(import.meta.url);
const T = require('../mahjong-tiles.js');
const C = require('../mcrmj-core.js');
const AI = require('../mcrmj-ai.js');

function collectAllUids(state) {
  const uids = [];
  for (let i = state.wallStart; i < state.wallEnd; i++) uids.push(state.wall[i]);
  for (const pl of state.players) {
    uids.push(...pl.hand);
    uids.push(...pl.flowers);
    for (const m of pl.melds) uids.push(...m.uids);
    for (const d of pl.discards) {
      if (!d.claimed) uids.push(d.uid);
    }
  }
  if (state.turnPhase === 'claim' && state.lastDiscard && state.lastDiscard.isKakan) {
    uids.push(state.lastDiscard.uid);
  }
  return uids;
}

let gamesCompleted = 0;

const adapter = {
  createGame(seed) {
    const withFlowers = seed % 3 !== 0; // Mix 144-tile (with flowers) & 136-tile (no flowers)
    const minFan = [8, 8, 4, 0][seed % 4];
    const multiRon = seed % 2 === 0;
    const rules = C.normalizeRules({
      withFlowers,
      minFan,
      multiRon,
      basePts: 8,
      winds: 4
    });
    return C.createNewHand({
      seed,
      rules,
      dealerSeat: seed % 4,
      roundWind: Math.floor(seed / 4) % 4,
      handNumber: (seed % 16) + 1
    });
  },

  getTotalResources(state) {
    return state.scores.reduce((sum, v) => sum + v, 0);
  },

  isGameOver(state) {
    return state.phase === 'ended';
  },

  getCurrentActor(state) {
    if (state.turnPhase === 'discard') return state.currentTurn;
    const waiting = Object.keys(state.pendingClaims).map(Number).sort((a, b) => a - b);
    const next = waiting.find(s => !state.claimDeclarations[s]);
    return next !== undefined ? next : state.currentTurn;
  },

  generateRandomAction(state, actorId, stepSeed) {
    const rng = C.createRng(stepSeed * 2654435761);
    if (state.turnPhase === 'claim') {
      const legal = state.pendingClaims[actorId] || [];
      const hu = legal.find(c => c.type === 'hu');
      if (hu && rng() < 0.85) return { kind: 'claim', seat: actorId, action: hu };
      if (rng() < 0.45 && legal.length > 0) {
        return { kind: 'claim', seat: actorId, action: legal[Math.floor(rng() * legal.length)] };
      }
      return { kind: 'claim', seat: actorId, action: { type: 'pass' } };
    }

    const selfActs = C.getSelfActions(state, actorId);
    const zimo = selfActs.find(a => a.type === 'zimo');
    if (zimo && rng() < 0.9) return { kind: 'self', seat: actorId, action: { type: 'zimo' } };
    const kong = selfActs.find(a => a.type === 'ankan' || a.type === 'kakan');
    if (kong && rng() < 0.5) return { kind: 'self', seat: actorId, action: kong };

    const hand = state.players[actorId].hand;
    if (rng() < 0.6) {
      const pub = AI.makePublicView(state, actorId);
      const uid = AI.pickDiscard(pub, (stepSeed % 6) + 1, rng);
      return { kind: 'discard', seat: actorId, uid };
    }
    const uid = hand[Math.floor(rng() * hand.length)];
    return { kind: 'discard', seat: actorId, uid };
  },

  applyAction(state, action) {
    const opts = { skipUndo: true, reqId: action.reqId, seq: action.seq };
    if (action.kind === 'discard') {
      return C.applyDiscard(state, action.seat, action.uid, opts);
    }
    if (action.kind === 'self') {
      return C.applySelfAction(state, action.seat, action.action, opts);
    }
    if (action.kind === 'claim') {
      return C.submitClaimDeclaration(state, action.seat, action.action, opts);
    }
    throw new Error('Unknown stress action kind: ' + action.kind);
  },

  simulateReconnectTakeover(state) {
    state.controllerEpoch = (state.controllerEpoch || 0) + 1;
    return state;
  },

  sanitizeStateForPlayer(state, actorId) {
    const sanitized = C.sanitizeStateForPlayer(state, actorId);
    if (state.phase === 'ended') {
      // Mahjong showdown intentionally reveals all 4 hands for #showdownHands at round end,
      // while still stripping wall, seed, undo/redo, and processedReqIds.
      assert.equal(sanitized.wall.length, 0);
      assert.equal(sanitized.seed, 0);
      assert.equal(sanitized.undoStack.length, 0);
      assert.equal(sanitized.redoStack.length, 0);
      assert.equal(sanitized.processedReqIds.length, 0);
      return {
        ...sanitized,
        players: sanitized.players.map(p => ({ ...p, hand: p.hand.map(() => -1) }))
      };
    }
    if (sanitized.currentTurn !== actorId) {
      assert.equal(sanitized.lastDrawnUid, null, 'lastDrawnUid leaked to non-turn player');
    }
    return sanitized;
  },

  deriveUIState(state, actorId) {
    const pub = AI.makePublicView(state, actorId);
    const selfActs = C.getSelfActions(state, actorId);
    const visCount = C.countVisibleTile(state, 0);
    if (state.phase === 'playing' && state.turnPhase === 'discard' && state.currentTurn === actorId) {
      const ev = AI.evaluateHand(pub, 3);
      return { pub, selfActs, visCount, shanten: ev.shanten };
    }
    return { pub, selfActs, visCount };
  },

  checkCustomInvariants(state) {
    const expected = state.rules.withFlowers ? 144 : 136;
    assert.ok(state.wallEnd >= state.wallStart, 'wallEnd < wallStart');
    assert.ok(Number.isInteger(state.seq) && state.seq >= 0, 'invalid seq');
    assert.ok(Number.isInteger(state.controllerEpoch) && state.controllerEpoch >= 0, 'invalid controllerEpoch');
    assert.equal(state.handDeltas.reduce((a, b) => a + b, 0), 0, 'handDeltas not zero-sum');
    assert.ok(state.scores.every(Number.isInteger), 'non-integer score detected');

    const uids = collectAllUids(state);
    assert.equal(uids.length, expected, `tile count ${uids.length} !== ${expected}`);
    assert.equal(new Set(uids).size, expected, 'duplicate tile uid detected');
    for (const u of uids) {
      assert.ok(Number.isInteger(u) && u >= 0 && u < expected, `invalid uid ${u}`);
    }

    if (state.rules.withFlowers) {
      for (const pl of state.players) {
        assert.ok(pl.hand.every(u => !T.isFlower(u)), 'unreplaced flower left in hand');
      }
    }

    if (state.phase === 'playing') {
      assert.ok(state.turnPhase === 'discard' || state.turnPhase === 'claim', `bad turnPhase: ${state.turnPhase}`);
      for (let s = 0; s < 4; s++) {
        const pl = state.players[s];
        const expectedSize = (state.turnPhase === 'discard' && state.currentTurn === s) ? 14 : 13;
        assert.equal(
          pl.hand.length + pl.melds.length * 3,
          expectedSize,
          `seat ${s} hand size mismatch (${pl.hand.length} + 3*${pl.melds.length} !== ${expectedSize})`
        );
      }
    } else {
      assert.equal(state.turnPhase, 'ended', 'ended state must have turnPhase=ended');
      assert.equal(state.lastDrawnUid, null, 'ended state must clear lastDrawnUid');
      assert.equal(state.lastDiscard, null, 'ended state must clear lastDiscard');
      assert.equal(Object.keys(state.pendingClaims).length, 0, 'ended state must clear pendingClaims');
      assert.equal(Object.keys(state.claimDeclarations).length, 0, 'ended state must clear claimDeclarations');
      assert.ok(state.result, 'ended state must include result');
    }
  },

  serialize(state) {
    return JSON.stringify(state);
  },

  deserialize(raw) {
    return JSON.parse(raw);
  },

  cleanup() {
    gamesCompleted++;
    if (gamesCompleted % 100 === 0 && typeof global.gc === 'function') global.gc();
  }
};

// Targeted Edge Checks (last-wall flower, sanitized snapshot immutability, ankan/log isolation, undo monotonic seq)
{
  // 1. Last wall tile is a flower -> must immediately end as exhaustive draw with 144-tile conservation
  const edge = C.createNewHand({ seed: 1, rules: C.normalizeRules({ withFlowers: true, minFan: 8 }) });
  const flIdx = edge.wall.findIndex((u, i) => i >= edge.wallStart && i < edge.wallEnd && T.isFlower(u));
  if (flIdx >= 0) {
    const chosenFlower = edge.wall[flIdx];
    for (let i = edge.wallStart; i < edge.wallEnd; i++) {
      if (i !== flIdx) edge.players[3].discards.push({ uid: edge.wall[i], claimed: false });
    }
    edge.wall = [chosenFlower];
    edge.wallStart = 0;
    edge.wallEnd = 1;
    C.applyDiscard(edge, edge.currentTurn, edge.players[edge.currentTurn].hand[0], { skipUndo: true });
    while (edge.phase === 'playing' && edge.turnPhase === 'claim') {
      const next = Object.keys(edge.pendingClaims).map(Number).find(s => !edge.claimDeclarations[s]);
      C.submitClaimDeclaration(edge, next, { type: 'pass' }, { skipUndo: true });
    }
    assert.equal(edge.phase, 'ended', 'Unreplaceable flower on empty wall must end as draw!');
    assert.equal(edge.result.type, 'draw');
    adapter.checkCustomInvariants(edge);
    assert.ok(edge.players[0].hand.length >= 13 && edge.players[1].hand.length >= 13);
  }

  // 2. Sanitized state privacy & empty-wall write protection
  const priv = C.createNewHand({ seed: 19, rules: C.RULE_PRESETS.mcrStandard });
  const ankanTile = 0;
  const ankanUids = [0, 1, 2, 3];
  priv.players[0].melds.push({ kind: 'ankan', tile: ankanTile, uids: ankanUids, fromSeat: 0 });
  priv.log.push({ type: 'ankan', seat: 0, tileType: ankanTile });
  priv.log.push({ type: 'draw', seat: 0, uid: 40 });
  const sanGuest = C.sanitizeStateForPlayer(priv, 1);
  assert.equal(sanGuest.seed, 0);
  assert.equal(sanGuest.wall.length, 0);
  assert.equal(sanGuest.lastDrawnUid, null);
  assert.equal(sanGuest.players[0].melds[0].tile, -1);
  assert.deepEqual(sanGuest.players[0].melds[0].uids, []);
  assert.equal(sanGuest.log.find(e => e.type === 'ankan').tileType, -1);
  assert.equal(sanGuest.log.find(e => e.type === 'draw' && e.seat === 0).uid, undefined);
  assert.equal(sanGuest.processedReqIds.length, 0);
  Invariants.checkInfoIsolation(sanGuest, 1);

  // Guest empty-wall snapshot guard: attempting to draw throws instead of corrupting with undefined
  assert.throws(() => {
    const snap = C.sanitizeStateForPlayer(priv, 0);
    // Discard until a draw occurs (pass any pending claims)
    C.applyDiscard(snap, 0, snap.players[0].hand[0], { skipUndo: true });
    while (snap.phase === 'playing' && snap.turnPhase === 'claim') {
      const next = Object.keys(snap.pendingClaims).map(Number).find(s => !snap.claimDeclarations[s]);
      C.submitClaimDeclaration(snap, next, { type: 'pass' }, { skipUndo: true });
    }
  }, /sanitized\/empty wall/i);

  // 3. Undo/Redo keeps monotonic seq & preserves controllerEpoch
  let undoSt = C.createNewHand({ seed: 55, rules: C.RULE_PRESETS.mcrStandard });
  undoSt.controllerEpoch = 3;
  C.applyDiscard(undoSt, undoSt.currentTurn, undoSt.players[undoSt.currentTurn].hand[0], { reqId: 'u1' });
  const seqAfterPlay = undoSt.seq;
  undoSt = C.undoState(undoSt);
  assert.ok(undoSt.seq > seqAfterPlay, 'Undo must keep seq monotonically increasing');
  assert.equal(undoSt.controllerEpoch, 3, 'Undo must preserve controllerEpoch');
  const seqAfterUndo = undoSt.seq;
  undoSt = C.redoState(undoSt);
  assert.ok(undoSt.seq > seqAfterUndo, 'Redo must keep seq monotonically increasing');
}

runStressTest(adapter, {
  games: 1000,
  maxActionsPerGame: 400,
  baseSeed: 42,
  allowedStates: ['playing', 'ended'],
  allowNegativeChips: true,
  maxHeapGrowthMB: 120,
  label: 'mcr-mahjong'
});
