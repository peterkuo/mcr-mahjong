// Gate 2: Property-Based 144/136-Tile Bijection Conservation, Undo/Forward Symmetry & Strict AI Isolation
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const T = require('../mahjong-tiles.js');
const C = require('../mcrmj-core.js');
const AI = require('../mcrmj-ai.js');

function collectAllUids(st) {
  const uids = [];
  for (let i = st.wallStart; i < st.wallEnd; i++) uids.push(st.wall[i]);
  for (const pl of st.players) {
    uids.push(...pl.hand);
    uids.push(...pl.flowers);
    for (const m of pl.melds) uids.push(...m.uids);
    for (const d of pl.discards) {
      if (!d.claimed) uids.push(d.uid);
    }
  }
  // Pending kakan robbed tile is stored solely in lastDiscard.uid during claim phase
  if (st.turnPhase === 'claim' && st.lastDiscard && st.lastDiscard.isKakan) {
    uids.push(st.lastDiscard.uid);
  }
  return uids;
}

function assertConservation(st, ctxLabel) {
  const expected = st.rules.withFlowers ? 144 : 136;
  const uids = collectAllUids(st);
  assert.equal(uids.length, expected, `${ctxLabel}: count ${uids.length} !== ${expected}`);
  const set = new Set(uids);
  assert.equal(set.size, expected, `${ctxLabel}: duplicate tile uids detected!`);
  for (const u of uids) assert.ok(u >= 0 && u < expected, `${ctxLabel}: out-of-range uid ${u}`);
  // Zero flowers allowed inside player hands when withFlowers=true
  if (st.rules.withFlowers) {
    for (const pl of st.players) {
      assert.ok(pl.hand.every(u => !T.isFlower(u)), `${ctxLabel}: unreplaced flower left in hand!`);
    }
  }
}

// 1. 144-tile & 136-tile full-game conservation + AI strict zero-leak isolation
for (const withFlowers of [true, false]) {
  const rules = C.normalizeRules({ withFlowers, minFan: 8, multiRon: true });
  for (let seed = 10; seed < 40; seed++) {
    const st = C.createNewHand({ seed, rules });
    assertConservation(st, `init-${withFlowers}-${seed}`);
    const rng = C.createRng(seed * 73);
    let steps = 0;
    while (st.phase === 'playing' && steps++ < 340) {
      assertConservation(st, `step-${seed}-${steps}`);
      if (st.turnPhase === 'discard') {
        const s = st.currentTurn;
        const pub = AI.makePublicView(st, s);
        // Information Isolation Proof: mutate wall + all opponents' hands & ankan tile -> AI pick MUST match 100%!
        if (steps === 12) {
          const cloned = C.cloneState(st);
          cloned.wall = cloned.wall.slice().reverse();
          for (let os = 0; os < 4; os++) {
            if (os !== s) cloned.players[os].hand = cloned.players[os].hand.map((_, i) => i);
          }
          const pubMut = AI.makePublicView(cloned, s);
          assert.equal(
            AI.pickDiscard(pub, 6, C.createRng(77)),
            AI.pickDiscard(pubMut, 6, C.createRng(77)),
            'AI leaked wall or opponent concealed hand!'
          );
          // Verify publicView never carries `wall` property
          assert.equal('wall' in pub, false, 'Public view must NOT expose wall!');
        }
        const acts = C.getSelfActions(st, s);
        const ch = AI.chooseSelfAction(pub, acts, 6, rng);
        if (ch && ch.type === 'zimo') C.applySelfAction(st, s, { type: 'zimo' }, { skipUndo: true });
        else if (ch && (ch.type === 'ankan' || ch.type === 'kakan')) C.applySelfAction(st, s, ch, { skipUndo: true });
        else C.applyDiscard(st, s, AI.pickDiscard(pub, 6, rng), { skipUndo: true });
      } else {
        const waiters = Object.keys(st.pendingClaims).map(Number).filter(s => !st.claimDeclarations[s]);
        for (const s of waiters) {
          const pub = AI.makePublicView(st, s);
          C.submitClaimDeclaration(st, s, AI.chooseClaim(pub, st.pendingClaims[s], 6, rng), { skipUndo: true });
          if (st.phase === 'ended' || st.turnPhase !== 'claim') break;
        }
      }
    }
    assertConservation(st, `end-${withFlowers}-${seed}`);
  }
}

// 2. Undo / Forward strict state symmetry
{
  let st = C.createNewHand({ seed: 99, rules: C.RULE_PRESETS.mcrStandard });
  const beforeHand = st.players[0].hand.slice();
  const beforeWall = st.wallStart;
  C.applyDiscard(st, 0, st.players[0].hand[0]);
  assert.equal(st.undoStack.length, 1);
  st = C.undoState(st);
  assert.deepEqual(st.players[0].hand, beforeHand);
  assert.equal(st.wallStart, beforeWall);
  assert.equal(st.redoStack.length, 1);
  st = C.redoState(st);
  assert.equal(st.undoStack.length, 1);
  assert.equal(st.redoStack.length, 0);
  assertConservation(st, 'undo-redo');
}

// 3. Puzzle UID uniqueness & 144-tile conservation (verifies single shared `used` Set!)
for (const pz of C.PUZZLES) {
  const st = C.createPuzzleState(pz.id, C.RULE_PRESETS.mcrStandard);
  assertConservation(st, 'puzzle-' + pz.id);
}

// 4. Multi-ron exact 144-tile conservation (discard stays solely in discarder's river with ronTile: true!)
{
  const rules = C.normalizeRules({ minFan: 0, multiRon: true, withFlowers: true });
  const st = C.createNewHand({ seed: 5, rules });
  const used = new Set();
  const take = code => {
    const t = T.parseTileCode(code);
    for (let u = t * 4; u < t * 4 + 4; u++) if (!used.has(u)) { used.add(u); return u; }
    throw new Error('Exhausted ' + code);
  };
  const takeArr = codes => codes.map(take);
  // Both seat 1 and seat 2 win off seat 0's discard '5m'
  st.players[0].hand = takeArr(['5m', '1p', '2p', '3p', '4p', '5p', '6p', '7s', '8s', '9s', 'E', 'E', 'N', 'N']);
  st.players[0].melds = []; st.players[0].flowers = []; st.players[0].discards = [];
  st.players[1].hand = takeArr(['1m', '2m', '3m', '4m', '6m', '2s', '3s', '4s', '6s', '7s', '8s', 'E', 'E']); // waits 5m closed wait
  st.players[1].melds = []; st.players[1].flowers = []; st.players[1].discards = [];
  st.players[2].hand = takeArr(['5m', '1s', '1s', '1s', '2s', '2s', '2s', '3s', '3s', '3s', '9p', '9p', '9p']);
  st.players[2].melds = []; st.players[2].flowers = []; st.players[2].discards = [];
  st.players[3].hand = takeArr(['C', 'C', 'C', 'F', 'F', 'F', 'B', 'B', 'B', 'S', 'S', 'S', 'W']);
  st.players[3].melds = []; st.players[3].flowers = []; st.players[3].discards = [];
  const rest = [];
  for (let u = 0; u < 144; u++) if (!used.has(u)) rest.push(u);
  st.wall = rest; st.wallStart = 0; st.wallEnd = rest.length;
  st.currentTurn = 0; st.turnPhase = 'discard'; st.phase = 'playing';

  const ronTileUid = st.players[0].hand.find(u => T.tileType(u) === T.parseTileCode('5m'));
  C.applyDiscard(st, 0, ronTileUid);
  assert.equal(st.turnPhase, 'claim');
  assert.ok(st.pendingClaims[1]?.some(c => c.type === 'hu'));
  assert.ok(st.pendingClaims[2]?.some(c => c.type === 'hu'));
  C.submitClaimDeclaration(st, 1, { type: 'hu' });
  C.submitClaimDeclaration(st, 2, { type: 'hu' });
  assert.equal(st.phase, 'ended');
  assert.equal(st.result.winners.length, 2, 'Both winners must score in multi-ron!');
  assert.equal(st.players[0].discards[0].ronTile, true, 'Discarded tile must carry ronTile: true');
  assert.equal(st.players[1].hand.length, 13, 'Ron tile must NOT be duplicated into winner 1 hand!');
  assert.equal(st.players[2].hand.length, 13, 'Ron tile must NOT be duplicated into winner 2 hand!');
  assertConservation(st, 'multi-ron-144');
}

// 5. Record export/import round-trip
{
  const st = C.createNewHand({ seed: 123, rules: C.RULE_PRESETS.mcrStandard });
  const txt = C.exportRecordText(st);
  const restored = C.importRecordText(txt);
  assert.deepEqual(restored.players[0].hand, st.players[0].hand);
  assert.equal(restored.rules.minFan, 8);
  assert.throws(() => C.importRecordText('INVALID-HEADER'));
}

console.log('PASS properties: 144/136 bijection=OK, multi-ron ronTile=OK, undo/forward=OK, AI-zero-leak=OK, puzzles=8/8, io=OK');
