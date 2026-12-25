// Gate 4: Isolated Targeted Mutation Testing (12 P0/P1 Mutants -> Require 100% KILLED)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const T = require('../mahjong-tiles.js');
const tilesSrc = readFileSync('mahjong-tiles.js', 'utf8');
const coreSrc = readFileSync('mcrmj-core.js', 'utf8');
const aiSrc = readFileSync('mcrmj-ai.js', 'utf8');

function loadMutated(coreMut, aiMut) {
  const sandbox = { console, Math, Int8Array, Map, Set, Array, Object, Number, String, Boolean, Error, JSON, structuredClone };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(tilesSrc, sandbox);
  vm.runInNewContext(coreMut, sandbox);
  vm.runInNewContext(aiMut, sandbox);
  return { T: sandbox.MahjongTiles, C: sandbox.McrmjCore, AI: sandbox.McrmjAI };
}

const chi = code => ({ kind: 'chi', tile: T.parseTileCode(code), open: true });
const types = arr => arr.map(c => T.parseTileCode(c));

const MUTANTS = [
  {
    name: 'M01_flowers_count_toward_minFan',
    patchCore: s => s.replace('const meetsMin = fanNoFlower >= r.minFan;', 'const meetsMin = totalFan >= r.minFan;'),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '9p', '9p']),
        openMelds: [chi('6p')], winTile: T.parseTileCode('9p'), flowersCount: 6, rules: C.RULE_PRESETS.mcrStandard
      });
      assert.equal(sc.meetsMin, false);
    }
  },
  {
    name: 'M02_chicken_hand_broken',
    patchCore: s => s.replace("const chPts = FAN_PTS.chickenHand;", "const chPts = 1;"),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['5m', '5m', '5m', 'N', 'N']),
        openMelds: [chi('1m'), chi('3p'), chi('7s')], winTile: T.parseTileCode('5m'),
        roundWind: 0, seatWind: 1, flowersCount: 3, rules: C.RULE_PRESETS.mcrStandard
      });
      assert.equal(sc.fanNoFlower, 8);
    }
  },
  {
    name: 'M03_big_three_dragons_double_counts_dragonPung',
    patchCore: s => s
      .replace("['littleThreeDragons', 'twoDragonPungs', 'dragonPung']", "['littleThreeDragons']")
      .replace("    } else if (dragonPungs.length === 1) {", "    } if (dragonPungs.length >= 1) {"),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['C', 'C', 'C', 'F', 'F', 'F', 'B', 'B', 'B', '2m', '3m', '4m', '5p', '5p']),
        openMelds: [], winTile: T.parseTileCode('5p'), rules: C.RULE_PRESETS.mcrStandard
      });
      assert.ok(!sc.items.some(i => i.key === 'dragonPung' || i.key === 'twoDragonPungs'));
    }
  },
  {
    name: 'M04_big_four_winds_double_counts_prevalentWind',
    patchCore: s => s.replace("'prevalentWind', 'seatWind', ", ''),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['E', 'E', 'E', 'S', 'S', 'S', 'W', 'W', 'W', 'N', 'N', 'N', '2m', '2m']),
        openMelds: [], winTile: T.parseTileCode('2m'), roundWind: 0, seatWind: 0, rules: C.RULE_PRESETS.mcrStandard
      });
      assert.ok(!sc.items.some(i => i.key === 'prevalentWind' || i.key === 'seatWind'));
    }
  },
  {
    name: 'M05_multi_ron_disabled',
    patchCore: s => s.replace('return { type: \'hu\', winners: r.multiRon ? huClaims : [huClaims[0]] };', 'return { type: \'hu\', winners: [huClaims[0]] };'),
    check: ({ C }) => {
      const v = C.arbitrateClaims([{ seat: 1, action: { type: 'hu' } }, { seat: 2, action: { type: 'hu' } }], 0, { multiRon: true });
      assert.equal(v.winners.length, 2);
    }
  },
  {
    name: 'M06_chi_allowed_non_next_seat',
    patchCore: s => s.replace('seat === (discarderSeat + 1) % 4 && dt < 27', 'seat !== discarderSeat && dt < 27'),
    check: ({ C }) => {
      const st = C.createNewHand({ seed: 7 });
      st.players[2].hand = [4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52]; // holds 2m, 3m
      const cl = C.getLegalClaimsForSeat(st, 2, 0, 0, false); // across seat 2 trying to chi 1m from seat 0
      assert.ok(!cl.some(c => c.type === 'chi'));
    }
  },
  {
    name: 'M07_wrong_zimo_payment',
    patchCore: s => s.replace('loserPay: totalFan + base, otherPay: totalFan + base', 'loserPay: totalFan, otherPay: totalFan'),
    check: ({ C }) => {
      assert.equal(C.computePayments(10, true, C.DEFAULT_RULES).loserPay, 18);
    }
  },
  {
    name: 'M08_wrong_ron_other_payment',
    patchCore: s => s.replace('return { loserPay: totalFan + base, otherPay: base, winnerGain: totalFan + 3 * base };', 'return { loserPay: totalFan + base, otherPay: 0, winnerGain: totalFan + base };'),
    check: ({ C }) => {
      assert.equal(C.computePayments(10, false, C.DEFAULT_RULES).otherPay, 8);
    }
  },
  {
    name: 'M09_nine_gates_disabled',
    patchCore: s => s.replace('return extra === 1;', 'return extra === 9;'),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['1m', '1m', '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '9m', '9m', '5m']),
        openMelds: [], winTile: T.parseTileCode('5m'), rules: C.RULE_PRESETS.mcrStandard
      });
      assert.ok(sc.items.some(i => i.key === 'nineGates'));
    }
  },
  {
    name: 'M10_seven_shifted_pairs_disabled',
    patchCore: s => s.replace('if (counts34[base + start + k] !== 2) { ok = false; break; }', 'ok = false; break;'),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['2p', '2p', '3p', '3p', '4p', '4p', '5p', '5p', '6p', '6p', '7p', '7p', '8p', '8p']),
        openMelds: [], winTile: T.parseTileCode('8p'), rules: C.RULE_PRESETS.mcrStandard
      });
      assert.ok(sc.items.some(i => i.key === 'sevenShiftedPairs'));
    }
  },
  {
    name: 'M11_ai_leaks_wall',
    patchAi: s => s.replace('myMissedWin: p.missedWin,', 'myMissedWin: p.missedWin, wall: state.wall.slice(),'),
    check: ({ C, AI }) => {
      const st = C.createNewHand({ seed: 3 });
      assert.equal('wall' in AI.makePublicView(st, 0), false);
    }
  },
  {
    name: 'M12_knitted_honors_broken',
    patchCore: s => s.replace('if (ok && suitedCount + honorCount === 14)', 'if (false)'),
    check: ({ C }) => {
      const sc = C.scoreHand({
        handTypes: types(['1m', '4m', '7m', '2p', '5p', '3s', '6s', 'E', 'S', 'W', 'N', 'C', 'F', 'B']),
        openMelds: [], winTile: T.parseTileCode('B'), rules: C.RULE_PRESETS.mcrStandard
      });
      assert.ok(sc.items.some(i => i.key === 'greaterHonorsAndKnitted'));
    }
  }
];

let killed = 0;
for (const m of MUTANTS) {
  const cMut = m.patchCore ? m.patchCore(coreSrc) : coreSrc;
  const aMut = m.patchAi ? m.patchAi(aiSrc) : aiSrc;
  assert.ok(cMut !== coreSrc || aMut !== aiSrc, `Mutant ${m.name} patch did not apply!`);
  const mods = loadMutated(cMut, aMut);
  let survived = false;
  try {
    m.check(mods);
    survived = true;
  } catch {
    killed++;
  }
  assert.equal(survived, false, `SURVIVED mutant: ${m.name}`);
}

console.log(`PASS mutation: ${killed}/${MUTANTS.length} mutants KILLED (100%)`);
