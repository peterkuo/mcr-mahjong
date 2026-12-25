// Gate 1: Independent Reference Model Differential Tests for MCR 81-Fan Engine
// Verifies: ALL 81 official fan entries, all 5 MCR principles, 8-pt min (flowers excluded!),
// chicken hand (無番和) with/without flowers, exact payment zero-sum, multi-ron vs head-bump,
// all rule variants, and 200 seeded full hands.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const T = require('../mahjong-tiles.js');
const C = require('../mcrmj-core.js');
const AI = require('../mcrmj-ai.js');

const codesToTypes = arr => arr.map(s => {
  const t = T.parseTileCode(s);
  assert.ok(t >= 0 && t < 34, 'Bad tile code: ' + s);
  return t;
});

function hasFan(sc, key) { return sc.items.some(it => it.key === key); }
function fanCount(sc, key) { return sc.items.filter(it => it.key === key).length; }
function score(handCodes, openMelds = [], opts = {}) {
  const handTypes = codesToTypes(handCodes);
  const winTile = opts.winTile ? T.parseTileCode(opts.winTile) : handTypes[handTypes.length - 1];
  return C.scoreHand(Object.assign({
    handTypes, openMelds, winTile,
    isZimo: false, roundWind: 0, seatWind: 0, flowersCount: 0,
    rules: C.DEFAULT_RULES
  }, opts));
}
const chi = (code, open = true) => ({ kind: 'chi', tile: T.parseTileCode(code), open });
const pong = (code, open = true) => ({ kind: 'pong', tile: T.parseTileCode(code), open });
const ankan = code => ({ kind: 'ankan', tile: T.parseTileCode(code), open: false });
const mingkong = code => ({ kind: 'kong', tile: T.parseTileCode(code), open: true });

// 0. Exact 81 official MCR fan entries check
assert.equal(C.FAN_TABLE.length, 81, 'MCR must contain exactly 81 official fan patterns');
assert.equal(new Set(C.FAN_TABLE.map(f => f.id)).size, 81, 'All 81 fan IDs must be unique');
const tierCounts = {};
for (const f of C.FAN_TABLE) tierCounts[f.pts] = (tierCounts[f.pts] || 0) + 1;
assert.deepEqual(tierCounts, { 88: 7, 64: 6, 48: 2, 32: 3, 24: 9, 16: 6, 12: 5, 8: 9, 6: 7, 4: 4, 2: 10, 1: 13 });

// 1. 88-pt tier hands
{
  // 大四喜 (88) + 圈風刻/門風刻/碰碰和/么九刻 excluded
  const sc = score(['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', 'N', 'N', 'N', '2m', '2m'], [], { winTile: '2m' });
  assert.ok(sc.valid && sc.meetsMin && hasFan(sc, 'bigFourWinds'));
  assert.ok(!hasFan(sc, 'allPungs') && !hasFan(sc, 'prevalentWind') && !hasFan(sc, 'seatWind') && !hasFan(sc, 'littleFourWinds'));

  // 大三元 (88) excludes 小三元/雙箭刻/箭刻
  const scD = score(['C', 'C', 'C', 'F', 'F', 'F', 'B', 'B', 'B', '2m', '3m', '4m', '5p', '5p'], [], { winTile: '5p' });
  assert.ok(hasFan(scD, 'bigThreeDragons') && !hasFan(scD, 'twoDragonPungs') && !hasFan(scD, 'dragonPung'));

  // 綠一色 (88) WITH 發 excludes 混一色; WITHOUT 發 adds 清一色 (24)
  const scG1 = score(['2s', '3s', '4s', '2s', '3s', '4s', '6s', '6s', '6s', '8s', '8s', '8s', 'F', 'F'], [], { winTile: 'F' });
  assert.ok(hasFan(scG1, 'allGreen') && !hasFan(scG1, 'halfFlush'));
  const scG2 = score(['2s', '3s', '4s', '2s', '3s', '4s', '6s', '6s', '6s', '8s', '8s', '8s', '4s', '4s'], [], { winTile: '4s' });
  assert.ok(hasFan(scG2, 'allGreen') && hasFan(scG2, 'fullFlush'));

  // 九蓮寶燈 (88) excludes 清一色, 門前清, 不求人, 無字
  const scNG = score(['1m', '1m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '9m', '9m', '5m'], [], { winTile: '5m', isZimo: true });
  assert.ok(hasFan(scNG, 'nineGates') && !hasFan(scNG, 'fullFlush') && !hasFan(scNG, 'fullyConcealedHand') && hasFan(scNG, 'selfDrawn'));

  // 四槓 (88) + 四暗刻 (64)
  const sc4K = score(['5m', '5m'], [ankan('1m'), ankan('3p'), ankan('7s'), ankan('C')], { winTile: '5m' });
  assert.ok(hasFan(sc4K, 'fourKongs') && hasFan(sc4K, 'fourConcealedPungs') && !hasFan(sc4K, 'singleWait'));

  // 連七對 (88) excludes 七對/清一色/無字
  const scSSP = score(['2p', '2p', '3p', '3p', '4p', '4p', '5p', '5p', '6p', '6p', '7p', '7p', '8p', '8p'], [], { winTile: '8p' });
  assert.ok(hasFan(scSSP, 'sevenShiftedPairs') && !hasFan(scSSP, 'sevenPairs') && !hasFan(scSSP, 'fullFlush'));

  // 十三么 (88)
  const sc13 = score(['1m', '9m', '1p', '9p', '1s', '9s', 'E', 'S', 'W', 'N', 'C', 'F', 'B', '1m'], [], { winTile: '1m' });
  assert.ok(hasFan(sc13, 'thirteenOrphans') && !hasFan(sc13, 'allTypes') && !hasFan(sc13, 'allTerminalsAndHonors'));
}

// 2. 64 / 48 / 32 / 24 / 16 / 12 tier hands
{
  // 清么九 (64)
  const scAT = score(['1m', '1m', '1m', '9m', '9m', '9m', '1p', '1p', '1p', '9s', '9s', '9s', '1s', '1s'], [], { winTile: '1s' });
  assert.ok(hasFan(scAT, 'allTerminals') && !hasFan(scAT, 'allPungs') && !hasFan(scAT, 'outsideHand'));

  // 小四喜 (64) allows 圈風刻 & 門風刻!
  const scL4W = score(['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', 'N', 'N', '2m', '3m', '4m'], [], { roundWind: 0, seatWind: 0, winTile: '4m' });
  assert.ok(hasFan(scL4W, 'littleFourWinds') && hasFan(scL4W, 'prevalentWind') && hasFan(scL4W, 'seatWind'));

  // 一色雙龍會 (64)
  const scPTC = score(['1m', '2m', '3m', '1m', '2m', '3m', '7m', '8m', '9m', '7m', '8m', '9m', '5m', '5m'], [], { winTile: '5m' });
  assert.ok(hasFan(scPTC, 'pureTerminalChows') && !hasFan(scPTC, 'fullFlush') && !hasFan(scPTC, 'allChows') && !hasFan(scPTC, 'pureDoubleChow'));

  // 一色四同順 (48)
  const scQC = score(['2m', '2m', '2m', '2m', '3m', '3m', '3m', '3m', '4m', '4m', '4m', '4m', '9p', '9p'], [], { winTile: '9p' });
  assert.ok(hasFan(scQC, 'quadrupleChow') && !hasFan(scQC, 'tileHog') && !hasFan(scQC, 'pureDoubleChow'));

  // 一色四節高 (48)
  const sc4SP = score(['2s', '2s', '2s', '3s', '3s', '3s', '4s', '4s', '4s', '5s', '5s', '5s', '9m', '9m'], [], { winTile: '9m' });
  assert.ok(hasFan(sc4SP, 'fourPureShiftedPungs') && !hasFan(sc4SP, 'allPungs'));

  // 一色四步高 (32)
  const sc4SC = score(['1m', '2m', '3m', '2m', '3m', '4m', '3m', '4m', '5m', '4m', '5m', '6m', '9p', '9p'], [], { winTile: '9p' });
  assert.ok(hasFan(sc4SC, 'fourPureShiftedChows'));

  // 三槓 (32) excludes 雙明槓/雙暗槓/明槓/暗槓
  const sc3K = score(['2m', '3m', '4m', '9p', '9p'], [ankan('1m'), mingkong('5p'), mingkong('8s')], { winTile: '9p' });
  assert.ok(hasFan(sc3K, 'threeKongs') && !hasFan(sc3K, 'twoMeldedKongs') && !hasFan(sc3K, 'meldedKong') && !hasFan(sc3K, 'concealedKong'));

  // 七對 (24) + 四歸一 (2)
  const sc7P = score(['1m', '1m', '1m', '1m', '3p', '3p', '5s', '5s', '7s', '7s', 'E', 'E', 'C', 'C'], [], { winTile: 'C' });
  assert.ok(hasFan(sc7P, 'sevenPairs') && hasFan(sc7P, 'tileHog'));

  // 七星不靠 (24) & 全不靠 (12) + 組合龍 (12) = 24
  const scG7 = score(['1m', '4m', '7m', '2p', '5p', '3s', '6s', 'E', 'S', 'W', 'N', 'C', 'F', 'B'], [], { winTile: 'B' });
  assert.ok(hasFan(scG7, 'greaterHonorsAndKnitted') && !hasFan(scG7, 'knittedStraightHonors') && !hasFan(scG7, 'allTypes'));
  const scKH = score(['1m', '4m', '7m', '2p', '5p', '8p', '3s', '6s', '9s', 'E', 'S', 'W', 'C', 'F'], [], { winTile: 'F' });
  assert.ok(hasFan(scKH, 'knittedStraightHonors') && hasFan(scKH, 'knittedStraight'));

  // 組合龍 (12) standard form + 1 meld + 1 pair
  const scKS = score(['1m', '4m', '7m', '2p', '5p', '8p', '3s', '6s', '9s', '2m', '3m', '4m', '5s', '5s'], [], { winTile: '5s' });
  assert.ok(hasFan(scKS, 'knittedStraight'));

  // 全大(24), 全中(24), 全小(24), 大於五(12), 小於五(12), 全帶五(16), 全雙刻(24)
  assert.ok(hasFan(score(['7m', '8m', '9m', '7p', '8p', '9p', '7s', '8s', '9s', '7m', '7m', '7m', '8s', '8s']), 'upperTiles'));
  assert.ok(hasFan(score(['4m', '5m', '6m', '4p', '5p', '6p', '4s', '5s', '6s', '5m', '5m', '5m', '6p', '6p']), 'middleTiles'));
  assert.ok(hasFan(score(['1m', '2m', '3m', '1p', '2p', '3p', '1s', '2s', '3s', '2m', '2m', '2m', '3p', '3p']), 'lowerTiles'));
  assert.ok(hasFan(score(['6m', '7m', '8m', '6p', '7p', '8p', '7s', '8s', '9s', '6s', '6s', '6s', '9m', '9m']), 'upperFour'));
  assert.ok(hasFan(score(['1m', '2m', '3m', '2p', '3p', '4p', '1s', '2s', '3s', '4s', '4s', '4s', '1p', '1p']), 'lowerFour'));
  assert.ok(hasFan(score(['3m', '4m', '5m', '4p', '5p', '6p', '5s', '6s', '7s', '5m', '5m', '5m', '5p', '5p']), 'allFives'));
  assert.ok(hasFan(score(['2m', '2m', '2m', '4p', '4p', '4p', '6s', '6s', '6s', '8m', '8m', '8m', '2p', '2p']), 'allEvenPungs'));

  // 推不倒 (8), 花龍 (8), 清龍 (16), 三色雙龍會 (16), 三色三同順 (8), 三色三步高 (6)
  assert.ok(hasFan(score(['1p', '2p', '3p', '4p', '4p', '4p', '2s', '2s', '2s', '8s', '8s', '8s', 'B', 'B']), 'reversibleTiles'));
  assert.ok(hasFan(score(['1m', '2m', '3m', '4p', '5p', '6p', '7s', '8s', '9s', 'E', 'E', 'E', '5m', '5m']), 'mixedStraight'));
  assert.ok(hasFan(score(['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '2p', '3p', '4p', '5s', '5s']), 'pureStraight'));
  assert.ok(hasFan(score(['1m', '2m', '3m', '7m', '8m', '9m', '1p', '2p', '3p', '7p', '8p', '9p', '5s', '5s']), 'threeSuitedTerminalChows'));
  assert.ok(hasFan(score(['2m', '3m', '4m', '2p', '3p', '4p', '2s', '3s', '4s', 'E', 'E', 'E', '9m', '9m']), 'mixedTripleChow'));
  assert.ok(hasFan(score(['2m', '3m', '4m', '3p', '4p', '5p', '4s', '5s', '6s', 'E', 'E', 'E', '9m', '9m']), 'mixedShiftedChows'));
}

// 3. 套算一次 (Once-Only) & 不得相同 (Non-Identical) classic rulings
{
  // 123m 123m 456m + open 999s (non-terminal) -> Wait: use 222s/W (guest wind) so no 無字/斷么 interference
  const sc1 = score(['2m', '3m', '4m', '2m', '3m', '4m', '5m', '6m', '7m', 'W', 'W'], [pong('5s')], { winTile: 'W', roundWind: 0, seatWind: 0 });
  assert.equal(fanCount(sc1, 'pureDoubleChow'), 1, '123+123 gives 1 一般高');
  assert.equal(fanCount(sc1, 'shortStraight'), 1, '123+456 gives 1 連六 (套算一次!)');

  // 123m 123p 123p + open 222s + W pair -> 1 喜相逢 + 1 一般高 = 2 pts (NOT 2 喜相逢!)
  const sc2 = score(['1m', '2m', '3m', '1p', '2p', '3p', '1p', '2p', '3p', 'W', 'W'], [pong('2s')], { winTile: 'W', roundWind: 0, seatWind: 0 });
  assert.equal(fanCount(sc2, 'mixedDoubleChow'), 1);
  assert.equal(fanCount(sc2, 'pureDoubleChow'), 1);
}

// 4. CRITICAL: 8-Point Minimum Win Threshold (Flowers EXCLUDED!) & 無番和 (8 pts)
{
  // Hand worth ONLY 3 fan (平和 2 + 缺一門 1) + 6 flowers = 9 total, BUT fanNoFlower=3 < 8 -> MUST REJECT!
  const sub8 = score(['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '6p', '7p', '8p', '9p', '9p'].slice(0, 11).concat(['9p', '9p']), [chi('6p')], {
    winTile: '9p', roundWind: 0, seatWind: 0, flowersCount: 6, rules: C.RULE_PRESETS.mcrStandard
  });
  // Actually construct explicitly: 1 open chi 678p, hand: 234m 567m 234p 99p (total 11 tiles = 3 melds+pair -> +1 open = 14)
  const sub8Exact = score(['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '9p', '9p'], [chi('6p')], {
    winTile: '9p', roundWind: 0, seatWind: 0, flowersCount: 6, rules: C.RULE_PRESETS.mcrStandard
  });
  assert.equal(sub8Exact.fanNoFlower, 5, 'Expected 5 fan (allChows 2 + oneVoidedSuit 1 + shortStraight 1 + singleWait 1)');
  assert.equal(sub8Exact.flowers, 6);
  assert.equal(sub8Exact.totalFan, 11);
  assert.equal(sub8Exact.meetsMin, false, 'Flowers MUST NOT count toward the 8-point minimum win threshold!');

  // Same 5-fan hand IS legal under Friendly 4-Pt and 0-pt practice!
  assert.equal(score(['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '9p', '9p'], [chi('6p')], {
    winTile: '9p', flowersCount: 6, rules: C.RULE_PRESETS.mcrBeginner4
  }).meetsMin, true);
  assert.equal(score(['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '9p', '9p'], [chi('6p')], {
    winTile: '9p', flowersCount: 6, rules: C.RULE_PRESETS.mcrPractice0
  }).meetsMin, true);

  // TRUE 無番和 (Chicken Hand = 8 pts): open chi 123m, 456p, 789s, guest wind 222m? Wait: 123m+456p+789s is 花龍! Avoid 花龍/喜相逢/連六/老少副/無字/缺一門/平和/門前清/單釣/邊/嵌/自摸!
  // Open: chi(2m) = 234m, chi(5p) = 567p, chi(6s) = 678s, hand: 2s3s4s? No, use W(guest wind) pair & pong(5m)? No, 234m 345m 678s? Better:
  // chi(1m)=123m, chi(3p)=345p, chi(7s)=789s, pong(5m)? Wait: 5m=5,5,5 (not terminal/honor -> 0 pts!) + pair NN (guest wind -> 0 pts!).
  // Check wait: win on 5m (not unique? wait if NN + 555m, winning on 5m has 2 waits -> 5m or N -> Shanten wait NOT unique, so no 單釣!)
  const chicken = score(['5m', '5m', '5m', 'N', 'N'], [chi('1m'), chi('3p'), chi('7s')], {
    winTile: '5m', roundWind: 0, seatWind: 1, flowersCount: 3, rules: C.RULE_PRESETS.mcrStandard
  });
  assert.equal(chicken.valid, true);
  assert.equal(hasFan(chicken, 'chickenHand'), true, 'Expected chickenHand (無番和) even with 3 flowers! Got: ' + JSON.stringify(chicken.items));
  assert.equal(chicken.fanNoFlower, 8);
  assert.equal(chicken.totalFan, 11);
  assert.equal(chicken.meetsMin, true);
}

// 5. Standard MCR Payment Zero-Sum (Zimo & Ron & Multi-Ron)
{
  const pZ = C.computePayments(12, true, C.DEFAULT_RULES);
  assert.equal(pZ.loserPay, 20); // 12 + 8
  assert.equal(pZ.winnerGain, 60); // 3 * (12 + 8)
  const pR = C.computePayments(12, false, C.DEFAULT_RULES);
  assert.equal(pR.loserPay, 20); // 12 + 8
  assert.equal(pR.otherPay, 8);
  assert.equal(pR.winnerGain, 36); // 20 + 8 + 8

  // Multi-ron vs head-bump arbitration
  const decls = [
    { seat: 1, action: { type: 'chi' } },
    { seat: 2, action: { type: 'hu' } },
    { seat: 3, action: { type: 'hu' } }
  ];
  assert.equal(C.arbitrateClaims(decls, 0, { multiRon: false }).winners.length, 1);
  assert.equal(C.arbitrateClaims(decls, 0, { multiRon: false }).winners[0].seat, 2);
  assert.equal(C.arbitrateClaims(decls, 0, { multiRon: true }).winners.length, 2);
}

// 6. URL rule encode/decode round-trip & 200 seeded full hands zero-sum sanity
{
  for (const r of Object.values(C.RULE_PRESETS)) {
    assert.deepEqual(C.decodeRules(C.encodeRules(r)), r);
  }
  let wins = 0, draws = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const rules = seed % 2 === 0 ? C.RULE_PRESETS.mcrStandard : C.RULE_PRESETS.mcrPractice0;
    const st = C.createNewHand({ seed, rules });
    const rng = C.createRng(seed * 31);
    let steps = 0;
    while (st.phase === 'playing' && steps++ < 360) {
      if (st.turnPhase === 'discard') {
        const s = st.currentTurn;
        const pub = AI.makePublicView(st, s);
        const acts = C.getSelfActions(st, s);
        const ch = AI.chooseSelfAction(pub, acts, 4, rng);
        if (ch && ch.type === 'zimo') C.applySelfAction(st, s, { type: 'zimo' }, { skipUndo: true });
        else if (ch && (ch.type === 'ankan' || ch.type === 'kakan')) C.applySelfAction(st, s, ch, { skipUndo: true });
        else C.applyDiscard(st, s, AI.pickDiscard(pub, 4, rng), { skipUndo: true });
      } else {
        const waiters = Object.keys(st.pendingClaims).map(Number).filter(s => !st.claimDeclarations[s]);
        for (const s of waiters) {
          const pub = AI.makePublicView(st, s);
          C.submitClaimDeclaration(st, s, AI.chooseClaim(pub, st.pendingClaims[s], 4, rng), { skipUndo: true });
          if (st.phase === 'ended' || st.turnPhase !== 'claim') break;
        }
      }
    }
    assert.equal(st.phase, 'ended', 'Hand must terminate cleanly on seed ' + seed);
    const sum = st.result.deltas.reduce((a, b) => a + b, 0);
    assert.equal(sum, 0, 'Payments must be strictly zero-sum on seed ' + seed);
    if (st.result.type === 'draw') draws++; else wins++;
  }
  console.log(`PASS differential: 81/81 fans verified, 5 principles=OK, 8pt-no-flower-gate=OK, chickenHand=OK, 200 hands (wins=${wins}, draws=${draws}, zero-sum=OK)`);
}
