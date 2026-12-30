/*
 * Complete Guobiao / MCR (Mahjong Competition Rules, 國標麻將 81番競技標準) Core Engine.
 * 144 tiles with flowers (uid 0..143):
 *   0..35   : 萬 Characters 1..9 (tileType 0..8)
 *   36..71  : 筒 Dots 1..9       (tileType 9..17)
 *   72..107 : 條 Bamboos 1..9    (tileType 18..26)
 *   108..135: 風三元 E S W N C F B (tileType 27..33)
 *   136..143: 花 春夏秋冬梅蘭竹菊   (tileType 34..41) — auto-replaced from dead wall, +1 pt each,
 *             NOT counted toward the 8-point minimum win threshold!
 *
 * Full rules:
 *   - 4 winds (16 hands) / 2 winds (8 hands) / 1 wind (4 hands) round-robin
 *   - 13-tile hand (14 on win): standard (4 melds + 1 pair), 七對, 連七對, 十三么, 全不靠, 七星不靠, 組合龍
 *   - Chi (left/next only) / Pong / Mingkong / Ankan / Kakan (搶槓和), dead-wall tail draw
 *   - All 81 official MCR fan patterns with all 5 principles:
 *     不重複原則, 不拆移原則, 不得相同原則, 就高不就低原則, 套算一次原則
 *   - Standard MCR payment (virtual points, zero gambling):
 *       Self-draw: each of 3 opponents pays (fan + flower + base)
 *       Ron:       discarder pays (fan + flower + base), other 2 opponents pay base (8)
 *   - Multi-ron keeps discard tile in discarder's river with ronTile: true (144-tile conservation!)
 *   - Variants: minFan (8 / 4 / 0), winds (4 / 2 / 1), multiRon vs head-bump, basePts (8 default)
 *   - Undo/Forward snapshots, #ioDialog export/paste restore, URL rule sync, 8 curated MCR puzzles.
 * Pure JS, zero external dependencies. MIT License (c) 2026 TaiOne.
 */
(function (root) {
  'use strict';

  const T = (typeof module !== 'undefined' && module.exports && typeof require === 'function')
    ? require('./mahjong-tiles.js')
    : root.MahjongTiles;

  // Complete official 81-Fan MCR Table (id, pts, cn)
  const FAN_TABLE = [
    // 88 (7)
    { id: 'bigFourWinds', pts: 88, cn: '大四喜' },
    { id: 'bigThreeDragons', pts: 88, cn: '大三元' },
    { id: 'allGreen', pts: 88, cn: '綠一色' },
    { id: 'nineGates', pts: 88, cn: '九蓮寶燈' },
    { id: 'fourKongs', pts: 88, cn: '四槓' },
    { id: 'sevenShiftedPairs', pts: 88, cn: '連七對' },
    { id: 'thirteenOrphans', pts: 88, cn: '十三么' },
    // 64 (6)
    { id: 'allTerminals', pts: 64, cn: '清么九' },
    { id: 'littleFourWinds', pts: 64, cn: '小四喜' },
    { id: 'littleThreeDragons', pts: 64, cn: '小三元' },
    { id: 'allHonors', pts: 64, cn: '字一色' },
    { id: 'fourConcealedPungs', pts: 64, cn: '四暗刻' },
    { id: 'pureTerminalChows', pts: 64, cn: '一色雙龍會' },
    // 48 (2)
    { id: 'quadrupleChow', pts: 48, cn: '一色四同順' },
    { id: 'fourPureShiftedPungs', pts: 48, cn: '一色四節高' },
    // 32 (3)
    { id: 'fourPureShiftedChows', pts: 32, cn: '一色四步高' },
    { id: 'threeKongs', pts: 32, cn: '三槓' },
    { id: 'allTerminalsAndHonors', pts: 32, cn: '混么九' },
    // 24 (9)
    { id: 'sevenPairs', pts: 24, cn: '七對' },
    { id: 'greaterHonorsAndKnitted', pts: 24, cn: '七星不靠' },
    { id: 'allEvenPungs', pts: 24, cn: '全雙刻' },
    { id: 'fullFlush', pts: 24, cn: '清一色' },
    { id: 'pureTripleChow', pts: 24, cn: '一色三同順' },
    { id: 'pureShiftedPungs', pts: 24, cn: '一色三節高' },
    { id: 'upperTiles', pts: 24, cn: '全大' },
    { id: 'middleTiles', pts: 24, cn: '全中' },
    { id: 'lowerTiles', pts: 24, cn: '全小' },
    // 16 (6)
    { id: 'pureStraight', pts: 16, cn: '清龍' },
    { id: 'threeSuitedTerminalChows', pts: 16, cn: '三色雙龍會' },
    { id: 'pureShiftedChows', pts: 16, cn: '一色三步高' },
    { id: 'allFives', pts: 16, cn: '全帶五' },
    { id: 'triplePung', pts: 16, cn: '三同刻' },
    { id: 'threeConcealedPungs', pts: 16, cn: '三暗刻' },
    // 12 (5)
    { id: 'knittedStraightHonors', pts: 12, cn: '全不靠' },
    { id: 'knittedStraight', pts: 12, cn: '組合龍' },
    { id: 'upperFour', pts: 12, cn: '大於五' },
    { id: 'lowerFour', pts: 12, cn: '小於五' },
    { id: 'bigThreeWinds', pts: 12, cn: '三風刻' },
    // 8 (9)
    { id: 'mixedStraight', pts: 8, cn: '花龍' },
    { id: 'reversibleTiles', pts: 8, cn: '推不倒' },
    { id: 'mixedTripleChow', pts: 8, cn: '三色三同順' },
    { id: 'mixedShiftedPungs', pts: 8, cn: '三色三節高' },
    { id: 'chickenHand', pts: 8, cn: '無番和' },
    { id: 'lastTileDraw', pts: 8, cn: '妙手回春' },
    { id: 'lastTileClaim', pts: 8, cn: '海底撈月' },
    { id: 'outWithReplacement', pts: 8, cn: '槓上開花' },
    { id: 'robbingTheKong', pts: 8, cn: '搶槓和' },
    // 6 (7)
    { id: 'allPungs', pts: 6, cn: '碰碰和' },
    { id: 'halfFlush', pts: 6, cn: '混一色' },
    { id: 'mixedShiftedChows', pts: 6, cn: '三色三步高' },
    { id: 'allTypes', pts: 6, cn: '五門齊' },
    { id: 'meldedHand', pts: 6, cn: '全求人' },
    { id: 'twoConcealedKongs', pts: 6, cn: '雙暗槓' },
    { id: 'twoDragonPungs', pts: 6, cn: '雙箭刻' },
    // 4 (4)
    { id: 'outsideHand', pts: 4, cn: '全帶么' },
    { id: 'fullyConcealedHand', pts: 4, cn: '不求人' },
    { id: 'twoMeldedKongs', pts: 4, cn: '雙明槓' },
    { id: 'lastTile', pts: 4, cn: '和絕張' },
    // 2 (10)
    { id: 'dragonPung', pts: 2, cn: '箭刻' },
    { id: 'prevalentWind', pts: 2, cn: '圈風刻' },
    { id: 'seatWind', pts: 2, cn: '門風刻' },
    { id: 'concealedHand', pts: 2, cn: '門前清' },
    { id: 'allChows', pts: 2, cn: '平和' },
    { id: 'tileHog', pts: 2, cn: '四歸一' },
    { id: 'doublePung', pts: 2, cn: '雙同刻' },
    { id: 'twoConcealedPungs', pts: 2, cn: '雙暗刻' },
    { id: 'concealedKong', pts: 2, cn: '暗槓' },
    { id: 'allSimples', pts: 2, cn: '斷么' },
    // 1 (13)
    { id: 'pureDoubleChow', pts: 1, cn: '一般高' },
    { id: 'mixedDoubleChow', pts: 1, cn: '喜相逢' },
    { id: 'shortStraight', pts: 1, cn: '連六' },
    { id: 'twoTerminalChows', pts: 1, cn: '老少副' },
    { id: 'pungOfTerminalsOrHonors', pts: 1, cn: '么九刻' },
    { id: 'meldedKong', pts: 1, cn: '明槓' },
    { id: 'oneVoidedSuit', pts: 1, cn: '缺一門' },
    { id: 'noHonors', pts: 1, cn: '無字' },
    { id: 'edgeWait', pts: 1, cn: '邊張' },
    { id: 'closedWait', pts: 1, cn: '嵌張' },
    { id: 'singleWait', pts: 1, cn: '單釣將' },
    { id: 'selfDrawn', pts: 1, cn: '自摸' },
    { id: 'flowerTiles', pts: 1, cn: '花牌' }
  ];

  const FAN_PTS = Object.fromEntries(FAN_TABLE.map(f => [f.id, f.pts]));

  const DEFAULT_RULES = {
    minFan: 8,         // 8 (標準競技) | 4 (新手友善) | 0 (練習)
    winds: 4,          // 4 (四圈16盤) | 2 (兩圈8盤) | 1 (單圈4盤)
    multiRon: false,   // false (截胡) | true (一炮多響)
    basePts: 8,        // 標準國標底分為 8
    withFlowers: true  // 144 tiles standard MCR
  };

  const RULE_PRESETS = {
    mcrStandard: Object.assign({}, DEFAULT_RULES),
    mcrOneWind: Object.assign({}, DEFAULT_RULES, { winds: 1 }),
    mcrBeginner4: Object.assign({}, DEFAULT_RULES, { minFan: 4, winds: 1 }),
    mcrPractice0: Object.assign({}, DEFAULT_RULES, { minFan: 0, winds: 1, multiRon: true })
  };

  function validTablePoint(key, value) {
    if (!Number.isSafeInteger(value)) return false;
    if (key === 'basePts') return value >= 1 && value <= 99999;
    return false;
  }

  function normalizeRules(r) {
    const o = Object.assign({}, DEFAULT_RULES, r || {});
    o.minFan = [0, 4, 8].includes(Number(o.minFan)) ? Number(o.minFan) : 8;
    o.winds = [1, 2, 4].includes(Number(o.winds)) ? Number(o.winds) : 4;
    o.multiRon = Boolean(o.multiRon);
    if (typeof o.basePts === 'string' && /^[0-9]+$/.test(o.basePts)) o.basePts = Number(o.basePts);
    o.basePts = validTablePoint('basePts', o.basePts) ? o.basePts : DEFAULT_RULES.basePts;
    o.withFlowers = o.withFlowers !== undefined ? Boolean(o.withFlowers) : true;
    return o;
  }

  function detectPreset(rules) {
    const r = normalizeRules(rules);
    for (const [k, p] of Object.entries(RULE_PRESETS)) {
      if (Object.keys(DEFAULT_RULES).every(key => r[key] === p[key])) return k;
    }
    return 'custom';
  }

  function encodeRules(rules) {
    const r = normalizeRules(rules);
    return [r.minFan, r.winds, r.multiRon ? 1 : 0, r.basePts, r.withFlowers ? 1 : 0].join('.');
  }

  function decodeRules(str) {
    if (!str || typeof str !== 'string') return normalizeRules();
    const p = str.split('.');
    if (p.length < 4) return normalizeRules();
    return normalizeRules({
      minFan: Number(p[0]),
      winds: Number(p[1]),
      multiRon: p[2] === '1',
      basePts: Number(p[3]),
      withFlowers: p[4] !== undefined ? p[4] === '1' : true
    });
  }

  function createRng(seed) {
    let s = (Number(seed) || 1) >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleArray(arr, rng) {
    const out = arr.slice();
    const r = rng || Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function cloneState(st) {
    if (typeof structuredClone === 'function') return structuredClone(st);
    try { return JSON.parse(JSON.stringify(st)); } catch { return Object.assign({}, st); }
  }

  function countsFromUids(uids) {
    const c = new Int8Array(34);
    for (let i = 0; i < uids.length; i++) {
      const t = T.tileType(uids[i]);
      if (t >= 0 && t < 34) c[t]++;
    }
    return c;
  }

  function countsFromTypes(types) {
    const c = new Int8Array(34);
    for (let i = 0; i < types.length; i++) {
      const t = types[i];
      if (t >= 0 && t < 34) c[t]++;
    }
    return c;
  }

  const ORPHAN_TYPES = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const GREEN_SET = new Set([19, 20, 21, 23, 25, 32]); // 2s,3s,4s,6s,8s,F
  const REVERSIBLE_SET = new Set([9, 10, 11, 12, 13, 16, 17, 19, 21, 22, 23, 25, 26, 33]); // 1234589p, 245689s, B
  const SUIT_PERMS = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]
  ];
  const KNITTED_CLASSES = [[0, 3, 6], [1, 4, 7], [2, 5, 8]]; // 1-4-7, 2-5-8, 3-6-9 (0-based)

  function isTerminalOrHonor(t) {
    if (t >= 27) return true;
    const r = t % 9;
    return r === 0 || r === 8;
  }

  function isTerminalSuited(t) {
    if (t >= 27) return false;
    const r = t % 9;
    return r === 0 || r === 8;
  }

  // ---- Winning Hand Decomposition (Standard + Special MCR Shapes) ----
  function decomposeMeldsRecursive(counts, needMelds, acc, results, limit) {
    if (results.length >= limit) return;
    if (needMelds === 0) {
      results.push(acc.slice());
      return;
    }
    let idx = -1;
    for (let i = 0; i < 34; i++) {
      if (counts[i] > 0) { idx = i; break; }
    }
    if (idx < 0) return;
    if (counts[idx] >= 3) {
      counts[idx] -= 3;
      acc.push({ kind: 'triplet', tile: idx, open: false });
      decomposeMeldsRecursive(counts, needMelds - 1, acc, results, limit);
      acc.pop();
      counts[idx] += 3;
    }
    if (idx < 27 && (idx % 9) <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
      counts[idx]--; counts[idx + 1]--; counts[idx + 2]--;
      acc.push({ kind: 'seq', tile: idx, open: false });
      decomposeMeldsRecursive(counts, needMelds - 1, acc, results, limit);
      acc.pop();
      counts[idx]++; counts[idx + 1]++; counts[idx + 2]++;
    }
  }

  function findStandardDecompositions(counts34, neededMelds, limit) {
    const maxRes = limit || 32;
    const results = [];
    const c = Int8Array.from(counts34);
    for (let p = 0; p < 34; p++) {
      if (c[p] < 2) continue;
      c[p] -= 2;
      const ms = [];
      decomposeMeldsRecursive(c, neededMelds, [], ms, maxRes);
      for (const m of ms) {
        results.push({ type: 'standard', pair: p, melds: m });
        if (results.length >= maxRes) { c[p] += 2; return results; }
      }
      c[p] += 2;
    }
    return results;
  }

  function checkThirteenOrphans(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return false;
    let total = 0, pairFound = false;
    for (let i = 0; i < 34; i++) total += counts34[i];
    if (total !== 14) return false;
    for (const ot of ORPHAN_TYPES) {
      if (counts34[ot] < 1) return false;
      if (counts34[ot] === 2) pairFound = true;
    }
    return pairFound;
  }

  function checkSevenPairs(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return null;
    let total = 0, pairs = 0, quads = 0;
    for (let i = 0; i < 34; i++) {
      if (counts34[i] % 2 !== 0) return null;
      total += counts34[i];
      pairs += counts34[i] / 2;
      if (counts34[i] === 4) quads++;
    }
    if (total !== 14 || pairs !== 7) return null;
    // Check 連七對 (7 consecutive pairs in single suited suit)
    let shifted = false;
    for (let s = 0; s < 3; s++) {
      const base = s * 9;
      for (let start = 0; start <= 2; start++) {
        let ok = true;
        for (let k = 0; k < 7; k++) {
          if (counts34[base + start + k] !== 2) { ok = false; break; }
        }
        if (ok) { shifted = true; break; }
      }
      if (shifted) break;
    }
    return { shifted, quads };
  }

  function checkHonorsAndKnitted(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return null;
    let total = 0, honorCount = 0;
    for (let i = 0; i < 34; i++) {
      if (counts34[i] > 1) return null; // strictly distinct tiles!
      total += counts34[i];
      if (i >= 27 && counts34[i] === 1) honorCount++;
    }
    if (total !== 14) return null;
    for (const perm of SUIT_PERMS) {
      let ok = true;
      let suitedCount = 0;
      for (let su = 0; su < 3; su++) {
        const cls = KNITTED_CLASSES[perm[su]];
        const base = su * 9;
        for (let r = 0; r < 9; r++) {
          if (counts34[base + r] === 1) {
            if (!cls.includes(r)) { ok = false; break; }
            suitedCount++;
          }
        }
        if (!ok) break;
      }
      if (ok && suitedCount + honorCount === 14) {
        return {
          greater: honorCount === 7,
          hasKnittedStraight: suitedCount === 9
        };
      }
    }
    return null;
  }

  function findKnittedStraightDecompositions(counts34, openMeldsCount) {
    if (openMeldsCount > 1) return [];
    const results = [];
    const c = Int8Array.from(counts34);
    for (const perm of SUIT_PERMS) {
      const kTiles = [];
      let ok = true;
      for (let su = 0; su < 3; su++) {
        const cls = KNITTED_CLASSES[perm[su]];
        const base = su * 9;
        for (const r of cls) {
          const t = base + r;
          if (c[t] < 1) { ok = false; break; }
          kTiles.push(t);
        }
        if (!ok) break;
      }
      if (!ok) continue;
      for (const t of kTiles) c[t]--;
      const needMelds = 1 - openMeldsCount;
      for (let p = 0; p < 34; p++) {
        if (c[p] < 2) continue;
        c[p] -= 2;
        if (needMelds === 0) {
          results.push({ type: 'knittedStandard', pair: p, melds: [], knittedTiles: kTiles });
        } else {
          const ms = [];
          decomposeMeldsRecursive(c, needMelds, [], ms, 4);
          for (const m of ms) {
            results.push({ type: 'knittedStandard', pair: p, melds: m, knittedTiles: kTiles });
          }
        }
        c[p] += 2;
      }
      for (const t of kTiles) c[t]++;
    }
    return results;
  }

  function isNineGates(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return false;
    let suit = -1;
    for (let i = 0; i < 34; i++) {
      if (counts34[i] > 0) {
        if (i >= 27) return false;
        const s = Math.floor(i / 9);
        if (suit === -1) suit = s;
        else if (suit !== s) return false;
      }
    }
    if (suit < 0) return false;
    const base = suit * 9;
    const req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    let extra = 0;
    for (let r = 0; r < 9; r++) {
      if (counts34[base + r] < req[r]) return false;
      extra += counts34[base + r] - req[r];
    }
    return extra === 1;
  }

  function canWinShapeCounts(counts34, openMeldsCount) {
    const neededMelds = 4 - openMeldsCount;
    if (neededMelds < 0) return false;
    let total = 0;
    for (let i = 0; i < 34; i++) {
      if (counts34[i] < 0 || counts34[i] > 4) return false;
      total += counts34[i];
    }
    if (total !== neededMelds * 3 + 2) return false;
    if (findStandardDecompositions(counts34, neededMelds, 1).length > 0) return true;
    if (checkSevenPairs(counts34, openMeldsCount)) return true;
    if (checkThirteenOrphans(counts34, openMeldsCount)) return true;
    if (checkHonorsAndKnitted(counts34, openMeldsCount)) return true;
    if (findKnittedStraightDecompositions(counts34, openMeldsCount).length > 0) return true;
    return false;
  }

  function getShapeWaitsForCounts(counts34, openMeldsCount) {
    const c = Int8Array.from(counts34);
    const waits = [];
    for (let t = 0; t < 34; t++) {
      if (c[t] >= 4) continue;
      c[t]++;
      if (canWinShapeCounts(c, openMeldsCount)) waits.push(t);
      c[t]--;
    }
    return waits;
  }

  // ---- Exact MCR Chow-Relation Solver (套算一次 & 不得相同) ----
  function classifyChowPair(a, b) {
    const sa = Math.floor(a.tile / 9), sb = Math.floor(b.tile / 9);
    const ra = a.tile % 9, rb = b.tile % 9;
    if (sa === sb) {
      if (ra === rb) return 'pureDoubleChow';
      if (Math.abs(ra - rb) === 3) return 'shortStraight';
      if ((ra === 0 && rb === 6) || (ra === 6 && rb === 0)) return 'twoTerminalChows';
      return null;
    }
    if (ra === rb) return 'mixedDoubleChow';
    return null;
  }

  // Union-Find for acyclic forest constraint in 套算一次
  function isForestSubset(chowsLen, edges) {
    const parent = Array.from({ length: chowsLen }, (_, i) => i);
    const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    for (const e of edges) {
      const ra = find(e.i), rb = find(e.j);
      if (ra === rb) return false;
      parent[ra] = rb;
    }
    return true;
  }

  function solveBestChowPairs(chows, lockedTriples, excludedTypes) {
    // chows: [{tile}] length <= 4
    // lockedTriples: array of 3-index Sets that are already combined in a 3-chow higher fan
    const n = chows.length;
    if (n < 2) return [];
    const candidateEdges = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        // Skip pairs entirely inside a locked triple
        if (lockedTriples.some(lt => lt.has(i) && lt.has(j))) continue;
        const type = classifyChowPair(chows[i], chows[j]);
        if (!type || excludedTypes.has(type)) continue;
        candidateEdges.push({ i, j, type });
      }
    }
    if (!candidateEdges.length) return [];

    // Exhaustive search over 2^m subsets (m <= 6, max 64 iterations -> ultra fast!)
    let best = [];
    const m = candidateEdges.length;
    const totalMasks = 1 << m;
    for (let mask = 1; mask < totalMasks; mask++) {
      const chosen = [];
      let valid = true;
      const typeDeg = {}; // `${v}:${type}` -> count
      const lockEdgeCnt = new Int8Array(lockedTriples.length);

      for (let b = 0; b < m; b++) {
        if (!(mask & (1 << b))) continue;
        const e = candidateEdges[b];
        const k1 = e.i + ':' + e.type;
        const k2 = e.j + ':' + e.type;
        // 不得相同: a chow cannot form two identical pair-types
        if (typeDeg[k1] || typeDeg[k2]) { valid = false; break; }
        typeDeg[k1] = 1;
        typeDeg[k2] = 1;
        // 套算一次: a 4th chow can connect to at most 1 chow inside a locked 3-chow fan
        for (let li = 0; li < lockedTriples.length; li++) {
          const lt = lockedTriples[li];
          const inI = lt.has(e.i), inJ = lt.has(e.j);
          if (inI !== inJ) {
            lockEdgeCnt[li]++;
            if (lockEdgeCnt[li] > 1) { valid = false; break; }
          }
        }
        if (!valid) break;
        chosen.push(e);
      }
      if (!valid) continue;
      if (!isForestSubset(n, chosen)) continue;
      if (chosen.length > best.length) best = chosen;
    }
    return best;
  }

  // ---- Higher Chow-Pattern Detector (4-chow & 3-chow combinations) ----
  function evaluateChowPatterns(chows, add, excludeSet) {
    // Returns { lockedTriples, excludedPairTypes }
    const n = chows.length;
    const lockedTriples = [];
    const excludedPairTypes = new Set();
    if (n < 2) return { lockedTriples, excludedPairTypes };

    const sorted = chows.map((c, idx) => ({ idx, suit: Math.floor(c.tile / 9), rank: c.tile % 9, tile: c.tile }))
      .sort((a, b) => a.tile - b.tile);

    // 4-chow patterns (mutually exclusive among themselves)
    if (n === 4) {
      // 一色四同順 (48)
      if (sorted.every(c => c.tile === sorted[0].tile)) {
        add('quadrupleChow', 48);
        excludeSet.add('tileHog');
        excludedPairTypes.add('pureDoubleChow');
        return { lockedTriples: [new Set([0, 1, 2, 3])], excludedPairTypes };
      }
      // 一色四節高 / 一色四步高 (32)
      const sameSuit = sorted.every(c => c.suit === sorted[0].suit);
      if (sameSuit) {
        const d1 = sorted[1].rank - sorted[0].rank;
        const d2 = sorted[2].rank - sorted[1].rank;
        const d3 = sorted[3].rank - sorted[2].rank;
        if ((d1 === 1 && d2 === 1 && d3 === 1) || (d1 === 2 && d2 === 2 && d3 === 2)) {
          add('fourPureShiftedChows', 32);
          excludedPairTypes.add('shortStraight');
          excludedPairTypes.add('twoTerminalChows');
          return { lockedTriples: [new Set([0, 1, 2, 3])], excludedPairTypes };
        }
      }
    }

    // Check 3-chow patterns (pick highest scoring triple if multiple exist)
    const tripleCandidates = [];
    if (n >= 3) {
      const subsets = n === 3
        ? [[0, 1, 2]]
        : [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]];

      for (const idxs of subsets) {
        const tri = idxs.map(i => sorted[i]);
        const s0 = tri[0].suit, s1 = tri[1].suit, s2 = tri[2].suit;
        const r0 = tri[0].rank, r1 = tri[1].rank, r2 = tri[2].rank;
        const idxSet = new Set(idxs);
        const sameSuit = (s0 === s1 && s1 === s2);
        const allDiffSuits = (s0 !== s1 && s1 !== s2 && s0 !== s2);

        if (sameSuit && r0 === r1 && r1 === r2) {
          tripleCandidates.push({ id: 'pureTripleChow', pts: 24, set: idxSet, exPair: ['pureDoubleChow'] });
        } else if (sameSuit && r0 === 0 && r1 === 3 && r2 === 6) {
          tripleCandidates.push({ id: 'pureStraight', pts: 16, set: idxSet, exPair: ['shortStraight', 'twoTerminalChows'] });
        } else if (sameSuit && ((r1 - r0 === 1 && r2 - r1 === 1) || (r1 - r0 === 2 && r2 - r1 === 2))) {
          tripleCandidates.push({ id: 'pureShiftedChows', pts: 16, set: idxSet, exPair: [] });
        } else if (allDiffSuits) {
          if (r0 === r1 && r1 === r2) {
            tripleCandidates.push({ id: 'mixedTripleChow', pts: 8, set: idxSet, exPair: ['mixedDoubleChow'] });
          } else {
            const ranks = [r0, r1, r2].sort((a, b) => a - b);
            const byRank = tri.slice().sort((a, b) => a.rank - b.rank);
            if (ranks[0] === 0 && ranks[1] === 3 && ranks[2] === 6 &&
                byRank[0].suit !== byRank[1].suit && byRank[1].suit !== byRank[2].suit && byRank[0].suit !== byRank[2].suit) {
              tripleCandidates.push({ id: 'mixedStraight', pts: 8, set: idxSet, exPair: [] });
            } else if (ranks[1] - ranks[0] === 1 && ranks[2] - ranks[1] === 1) {
              tripleCandidates.push({ id: 'mixedShiftedChows', pts: 6, set: idxSet, exPair: [] });
            }
          }
        }
      }
    }

    if (tripleCandidates.length > 0) {
      // Just test each highest-value triple + best remaining 1-pt pair count (就高不就低)
      tripleCandidates.sort((a, b) => b.pts - a.pts);
      let bestPick = null;
      let bestTotal = -1;
      for (const tc of tripleCandidates) {
        const ex = new Set(tc.exPair);
        const remEdges = solveBestChowPairs(sorted, [tc.set], ex);
        const tot = tc.pts + remEdges.length;
        if (tot > bestTotal) {
          bestTotal = tot;
          bestPick = { tc, remEdges };
        }
      }
      if (bestPick) {
        add(bestPick.tc.id, bestPick.tc.pts);
        for (const e of bestPick.remEdges) add(e.type, 1);
        return { lockedTriples: [bestPick.tc.set], excludedPairTypes };
      }
    }

    // No 3-chow or 4-chow higher fan -> solve optimal 1-pt forest directly
    const edges = solveBestChowPairs(sorted, [], excludedPairTypes);
    for (const e of edges) add(e.type, 1);
    return { lockedTriples, excludedPairTypes };
  }

  // ---- Main Single-Decomposition MCR 81-Fan Scorer ----
  function scoreOneDecomp(decomp, ctx, countsAll34, openMelds) {
    const isZimo = Boolean(ctx.isZimo);
    const winTile = ctx.winTile; // tileType 0..33
    const roundWind = ctx.roundWind != null ? (ctx.roundWind % 4) : 0; // 0=E..3=N
    const seatWind = ctx.seatWind != null ? (ctx.seatWind % 4) : 0;
    const flowersCount = ctx.flowersCount || 0;
    const isAllOpen = openMelds.length === 4 && openMelds.every(m => m.kind !== 'ankan');
    const isMenqing = openMelds.every(m => m.kind === 'ankan');
    const kongs = openMelds.filter(m => m.kind === 'kong' || m.kind === 'ankan' || m.kind === 'mingkong' || m.kind === 'kakan');
    const ankanCount = openMelds.filter(m => m.kind === 'ankan').length;
    const mingkongCount = kongs.length - ankanCount;

    const items = [];
    const excluded = new Set();
    const add = (id, countOrNull) => {
      if (excluded.has(id)) return;
      const pts = FAN_PTS[id];
      if (!pts) return;
      const n = countOrNull != null ? countOrNull : 1;
      for (let i = 0; i < n; i++) items.push({ key: id, fan: pts });
    };

    const addSingle = (id, ptsOverride) => {
      if (excluded.has(id)) return;
      const pts = ptsOverride != null ? ptsOverride : FAN_PTS[id];
      if (pts) items.push({ key: id, fan: pts });
    };

    // Situational checks shared across all winning types
    const addSituational = () => {
      if (ctx.isHaidi && isZimo) {
        addSingle('lastTileDraw');
        excluded.add('selfDrawn');
      }
      if (ctx.isHaidi && !isZimo && !ctx.isQiangGang) addSingle('lastTileClaim');
      if (ctx.isGangShang && isZimo) {
        addSingle('outWithReplacement');
        excluded.add('selfDrawn');
      }
      if (ctx.isQiangGang && !isZimo) {
        addSingle('robbingTheKong');
        excluded.add('lastTile');
      }
      if (ctx.isLastTile && !excluded.has('lastTile')) addSingle('lastTile');
      if (isZimo && !excluded.has('selfDrawn')) addSingle('selfDrawn');
    };

    // Check global tile properties across ALL 14+ tiles (hand + open melds)
    const suits = new Set();
    let hasHonor = false, hasWind = false, hasDragon = false, hasTerminal = false;
    let allGreen = true, allReversible = true;
    let allUpper = true, allMiddle = true, allLower = true;
    let allUpper4 = true, allLower4 = true, allEven = true;
    let allTerminalsOnly = true, allHonorsOnly = true, allTerminalsOrHonors = true;

    for (let t = 0; t < 34; t++) {
      if (countsAll34[t] <= 0) continue;
      if (!GREEN_SET.has(t)) allGreen = false;
      if (!REVERSIBLE_SET.has(t)) allReversible = false;
      if (t >= 27) {
        hasHonor = true;
        if (t <= 30) hasWind = true; else hasDragon = true;
        allUpper = allMiddle = allLower = allUpper4 = allLower4 = allEven = false;
        allTerminalsOnly = false;
      } else {
        allHonorsOnly = false;
        const s = Math.floor(t / 9);
        const r = (t % 9) + 1;
        suits.add(s);
        if (r === 1 || r === 9) hasTerminal = true;
        else { allTerminalsOnly = false; allTerminalsOrHonors = false; }
        if (r < 7) allUpper = false;
        if (r < 4 || r > 6) allMiddle = false;
        if (r > 3) allLower = false;
        if (r < 6) allUpper4 = false;
        if (r > 4) allLower4 = false;
        if (r % 2 !== 0) allEven = false;
      }
    }
    const isFullFlush = suits.size === 1 && !hasHonor;
    const isHalfFlush = suits.size === 1 && hasHonor;
    const isOneVoidedSuit = suits.size === 2;
    const isAllTypes = suits.size === 3 && hasWind && hasDragon;
    const isAllSimples = !hasHonor && !hasTerminal;

    // 1. Special Shapes
    if (decomp.type === 'thirteenOrphans') {
      addSingle('thirteenOrphans');
      ['allTypes', 'fullyConcealedHand', 'concealedHand', 'singleWait', 'allTerminalsAndHonors'].forEach(k => excluded.add(k));
      addSituational();
      return finalizeScore(items, flowersCount, ctx.rules);
    }

    if (decomp.type === 'greaterHonorsAndKnitted') {
      addSingle('greaterHonorsAndKnitted');
      ['knittedStraightHonors', 'allTypes', 'fullyConcealedHand', 'concealedHand', 'singleWait'].forEach(k => excluded.add(k));
      if (decomp.hasKnittedStraight) addSingle('knittedStraight');
      addSituational();
      return finalizeScore(items, flowersCount, ctx.rules);
    }

    if (decomp.type === 'knittedStraightHonors') {
      addSingle('knittedStraightHonors');
      ['allTypes', 'fullyConcealedHand', 'concealedHand', 'singleWait'].forEach(k => excluded.add(k));
      if (decomp.hasKnittedStraight) addSingle('knittedStraight');
      addSituational();
      return finalizeScore(items, flowersCount, ctx.rules);
    }

    if (decomp.type === 'sevenPairs') {
      if (decomp.shifted) {
        addSingle('sevenShiftedPairs');
        ['sevenPairs', 'fullFlush', 'fullyConcealedHand', 'concealedHand', 'singleWait', 'noHonors', 'oneVoidedSuit', 'allChows', 'pureDoubleChow', 'shortStraight'].forEach(k => excluded.add(k));
      } else {
        addSingle('sevenPairs');
        ['fullyConcealedHand', 'concealedHand', 'singleWait'].forEach(k => excluded.add(k));
      }
      // Note: 4-of-a-kind inside Seven Pairs counts as 四歸一 (+2) each!
      if (decomp.quads > 0 && !excluded.has('tileHog')) {
        for (let q = 0; q < decomp.quads; q++) addSingle('tileHog');
      }
      // Compatible high fans with Seven Pairs (清一色, 綠一色, 字一色, 清么九, 混么九, 混一色, 全帶么, 全大/中/小, 大於五/小於五, 推不倒, 斷么, 五門齊, 缺一門, 無字)
      applySuitRankPropertyFans({
        allGreen, allTerminalsOnly, allHonorsOnly, allTerminalsOrHonors,
        allReversible, isFullFlush, isHalfFlush, isAllTypes, isOneVoidedSuit,
        allUpper, allMiddle, allLower, allUpper4, allLower4, allEven: false, isAllSimples, hasHonor,
        isAllPungs: false,
        addSingle, excluded
      });
      addSituational();
      return finalizeScore(items, flowersCount, ctx.rules);
    }

    // 2. Standard (4 melds + 1 pair) OR Knitted Straight Standard (3 virtual knitted + 1 meld + 1 pair)
    const allMelds = [
      ...openMelds.map(m => ({ kind: m.kind === 'chi' ? 'seq' : 'triplet', tile: m.tile, open: m.kind !== 'ankan', isKong: m.kind === 'kong' || m.kind === 'ankan' || m.kind === 'mingkong' || m.kind === 'kakan', isAnkan: m.kind === 'ankan' })),
      ...decomp.melds.map(m => ({ kind: m.kind, tile: m.tile, open: false, isKong: false, isAnkan: false }))
    ];
    const pungs = allMelds.filter(m => m.kind === 'triplet');
    const chows = allMelds.filter(m => m.kind === 'seq');
    const pairTile = decomp.pair;
    const isKnittedStd = decomp.type === 'knittedStandard';
    const isAllPungs = !isKnittedStd && pungs.length === 4;

    if (isKnittedStd) {
      addSingle('knittedStraight');
      // Notice: knittedStraight satisfies missing suits check? It contains all 3 suits!
    }

    // Check 九蓮寶燈 (concealed 1112345678999+X)
    const concealedCounts = ctx.handCounts;
    const nineGates = concealedCounts && openMelds.length === 0 && isNineGates(concealedCounts, 0);
    if (nineGates) {
      addSingle('nineGates');
      ['fullFlush', 'concealedHand', 'fullyConcealedHand', 'noHonors', 'pungOfTerminalsOrHonors'].forEach(k => excluded.add(k));
    }

    // Check 一色雙龍會 (64) & 三色雙龍會 (16)
    let isPureTermChows = false;
    let isThreeSuitTermChows = false;
    if (!isKnittedStd && chows.length === 4 && pairTile < 27 && (pairTile % 9) === 4) {
      const pairSuit = Math.floor(pairTile / 9);
      const low = [0, 0, 0], high = [0, 0, 0];
      let validTermChows = true;
      for (const ch of chows) {
        const s = Math.floor(ch.tile / 9), r = ch.tile % 9;
        if (r === 0) low[s]++;
        else if (r === 6) high[s]++;
        else { validTermChows = false; break; }
      }
      if (validTermChows) {
        if (low[pairSuit] === 2 && high[pairSuit] === 2) {
          isPureTermChows = true;
          addSingle('pureTerminalChows');
          ['sevenPairs', 'fullFlush', 'allChows', 'pureDoubleChow', 'twoTerminalChows', 'noHonors'].forEach(k => excluded.add(k));
        } else {
          const otherSuits = [0, 1, 2].filter(s => s !== pairSuit);
          if (low[otherSuits[0]] === 1 && high[otherSuits[0]] === 1 &&
              low[otherSuits[1]] === 1 && high[otherSuits[1]] === 1) {
            isThreeSuitTermChows = true;
            addSingle('threeSuitedTerminalChows');
            ['mixedDoubleChow', 'twoTerminalChows', 'noHonors', 'allChows'].forEach(k => excluded.add(k));
          }
        }
      }
    }

    // Wind & Dragon Pungs (大四喜, 小四喜, 三風刻, 大三元, 小三元, 雙箭刻, 箭刻, 圈風刻, 門風刻)
    const windPungs = pungs.filter(m => m.tile >= 27 && m.tile <= 30);
    const dragonPungs = pungs.filter(m => m.tile >= 31 && m.tile <= 33);
    const isWindPair = pairTile >= 27 && pairTile <= 30;
    const isDragonPair = pairTile >= 31 && pairTile <= 33;
    const scoredYaojiuHandled = new Set();

    if (windPungs.length === 4) {
      addSingle('bigFourWinds');
      ['littleFourWinds', 'bigThreeWinds', 'allPungs', 'prevalentWind', 'seatWind', 'pungOfTerminalsOrHonors'].forEach(k => excluded.add(k));
      windPungs.forEach(m => scoredYaojiuHandled.add(m.tile));
    } else if (windPungs.length === 3 && isWindPair) {
      addSingle('littleFourWinds');
      ['bigThreeWinds'].forEach(k => excluded.add(k));
      windPungs.forEach(m => scoredYaojiuHandled.add(m.tile));
    } else if (windPungs.length === 3) {
      addSingle('bigThreeWinds');
      windPungs.forEach(m => scoredYaojiuHandled.add(m.tile));
    }

    if (dragonPungs.length === 3) {
      addSingle('bigThreeDragons');
      ['littleThreeDragons', 'twoDragonPungs', 'dragonPung'].forEach(k => excluded.add(k));
      dragonPungs.forEach(m => scoredYaojiuHandled.add(m.tile));
    } else if (dragonPungs.length === 2 && isDragonPair) {
      addSingle('littleThreeDragons');
      ['twoDragonPungs', 'dragonPung'].forEach(k => excluded.add(k));
      dragonPungs.forEach(m => scoredYaojiuHandled.add(m.tile));
    } else if (dragonPungs.length === 2) {
      addSingle('twoDragonPungs');
      excluded.add('dragonPung');
      dragonPungs.forEach(m => scoredYaojiuHandled.add(m.tile));
    } else if (dragonPungs.length === 1) {
      addSingle('dragonPung');
      scoredYaojiuHandled.add(dragonPungs[0].tile);
    }

    // Kongs (四槓, 三槓, 雙暗槓, 雙明槓, 暗槓, 明槓)
    if (kongs.length === 4) {
      addSingle('fourKongs');
      ['threeKongs', 'twoConcealedKongs', 'twoMeldedKongs', 'concealedKong', 'meldedKong', 'allPungs', 'singleWait'].forEach(k => excluded.add(k));
    } else if (kongs.length === 3) {
      addSingle('threeKongs');
      ['twoConcealedKongs', 'twoMeldedKongs', 'concealedKong', 'meldedKong'].forEach(k => excluded.add(k));
    } else if (kongs.length === 2) {
      if (ankanCount === 2) {
        addSingle('twoConcealedKongs');
        ['concealedKong', 'twoConcealedPungs'].forEach(k => excluded.add(k));
      } else if (mingkongCount === 2) {
        addSingle('twoMeldedKongs');
        excluded.add('meldedKong');
      } else {
        addSingle('concealedKong');
        addSingle('meldedKong');
      }
    } else if (kongs.length === 1) {
      if (ankanCount === 1) addSingle('concealedKong');
      else addSingle('meldedKong');
    }

    // Concealed Pungs (四暗刻, 三暗刻, 雙暗刻)
    // Note: if winning by Ron on a concealed triplet (ctx.winSlot === 'meld:' + idx), that triplet is OPEN!
    let concealedPungsCount = 0;
    for (let i = 0; i < pungs.length; i++) {
      const m = pungs[i];
      if (!m.open) {
        const completedByRon = !isZimo && ctx.winMeldTile === m.tile && ctx.winIn === 'triplet';
        if (completedByRon) {
          // Only subtract 1 if this is the exact winning triplet (hand may have only 1 triplet of this tile anyway)
          continue;
        }
        concealedPungsCount++;
      }
    }
    if (concealedPungsCount === 4) {
      addSingle('fourConcealedPungs');
      ['threeConcealedPungs', 'twoConcealedPungs', 'allPungs', 'concealedHand', 'fullyConcealedHand'].forEach(k => excluded.add(k));
    } else if (concealedPungsCount === 3) {
      addSingle('threeConcealedPungs');
      excluded.add('twoConcealedPungs');
    } else if (concealedPungsCount === 2 && !excluded.has('twoConcealedPungs')) {
      addSingle('twoConcealedPungs');
    }

    // Pung Pattern Combinations (一色四節高 48, 一色三節高 24, 三同刻 16, 三色三節高 8, 雙同刻 2)
    evaluatePungPatterns(pungs, addSingle, excluded);

    // Chow Pattern Combinations (only when not 一色雙龍會 / 三色雙龍會 / 組合龍)
    if (!isPureTermChows && !isThreeSuitTermChows && !isKnittedStd) {
      evaluateChowPatterns(chows, (id, pts) => {
        if (!excluded.has(id)) items.push({ key: id, fan: pts });
      }, excluded);
    }

    // Suit & Rank Property Fans
    applySuitRankPropertyFans({
      allGreen, allTerminalsOnly, allHonorsOnly, allTerminalsOrHonors,
      allReversible, isFullFlush, isHalfFlush, isAllTypes, isOneVoidedSuit,
      allUpper, allMiddle, allLower, allUpper4, allLower4, allEven, isAllSimples, hasHonor,
      isAllPungs,
      addSingle, excluded
    });

    // 全帶五 (16) & 全帶么 (4) (only meaningful when not 組合龍)
    if (!isKnittedStd) {
      const pairRank = pairTile < 27 ? (pairTile % 9) + 1 : 0;
      const allHave5 = !hasHonor && pairRank === 5 && allMelds.every(m => {
        if (m.kind === 'seq') { const r = (m.tile % 9) + 1; return r >= 3 && r <= 5; }
        return ((m.tile % 9) + 1) === 5;
      });
      if (allHave5) {
        addSingle('allFives');
        ['allSimples', 'noHonors'].forEach(k => excluded.add(k));
        // Remove already-added allSimples/noHonors if any
      }
      const allHave19OrHonor = isTerminalOrHonor(pairTile) && allMelds.every(m => {
        if (m.kind === 'seq') { const r = (m.tile % 9) + 1; return r === 1 || r === 7; }
        return isTerminalOrHonor(m.tile);
      });
      if (allHave19OrHonor && !excluded.has('outsideHand')) addSingle('outsideHand');
    }

    // 平和 (2): 4 chows + suited pair (excludes 無字)
    if (!isKnittedStd && chows.length === 4 && pairTile < 27 && !excluded.has('allChows')) {
      addSingle('allChows');
      excluded.add('noHonors');
    }

    // 圈風刻 / 門風刻 / 么九刻
    for (const m of pungs) {
      const isRoundW = m.tile === 27 + roundWind;
      const isSeatW = m.tile === 27 + seatWind;
      if (isRoundW && !excluded.has('prevalentWind')) {
        addSingle('prevalentWind');
        scoredYaojiuHandled.add(m.tile);
      }
      if (isSeatW && !excluded.has('seatWind')) {
        addSingle('seatWind');
        scoredYaojiuHandled.add(m.tile);
      }
      if (!scoredYaojiuHandled.has(m.tile) && (isTerminalSuited(m.tile) || (m.tile >= 27 && m.tile <= 30))) {
        if (!excluded.has('pungOfTerminalsOrHonors')) addSingle('pungOfTerminalsOrHonors');
      }
    }

    // 全求人 / 不求人 / 門前清
    if (isAllOpen && !isZimo) {
      addSingle('meldedHand');
      excluded.add('singleWait');
    } else if (isMenqing && isZimo) {
      if (!excluded.has('fullyConcealedHand')) {
        addSingle('fullyConcealedHand');
        excluded.add('concealedHand');
        excluded.add('selfDrawn');
      }
    } else if (isMenqing && !isZimo) {
      addSingle('concealedHand');
    }

    // 四歸一 (2): 4 copies of a tileType NOT in a kong
    if (!excluded.has('tileHog')) {
      const kongTiles = new Set(kongs.map(m => m.tile));
      for (let t = 0; t < 34; t++) {
        if (countsAll34[t] === 4 && !kongTiles.has(t)) addSingle('tileHog');
      }
    }

    // 邊張 / 嵌張 / 單釣將 (wait-type bonuses: only if uniquely waiting on winTile!)
    if (ctx.uniqueWaitType && winTile >= 0) {
      if (ctx.winIn === 'pair' && ctx.uniqueWaitType === 'single') addSingle('singleWait');
      else if (ctx.winIn === 'seq' && ctx.uniqueWaitType === 'edge') addSingle('edgeWait');
      else if (ctx.winIn === 'seq' && ctx.uniqueWaitType === 'closed') addSingle('closedWait');
    }

    // Strip any item whose id ended up excluded after later high-fan additions (e.g. allFives/allChows excluding noHonors)
    const filtered = items.filter(it => !excluded.has(it.key));
    const itemsFinal = filtered;
    const savedEx = excluded;
    // Re-add situational using filtered array
    const addSit = (id) => {
      if (savedEx.has(id)) return;
      const pts = FAN_PTS[id];
      if (pts) itemsFinal.push({ key: id, fan: pts });
    };
    if (ctx.isHaidi && isZimo) { addSit('lastTileDraw'); savedEx.add('selfDrawn'); }
    if (ctx.isHaidi && !isZimo && !ctx.isQiangGang) addSit('lastTileClaim');
    if (ctx.isGangShang && isZimo) { addSit('outWithReplacement'); savedEx.add('selfDrawn'); }
    if (ctx.isQiangGang && !isZimo) { addSit('robbingTheKong'); savedEx.add('lastTile'); }
    if (ctx.isLastTile && !savedEx.has('lastTile')) addSit('lastTile');
    if (isZimo && !savedEx.has('selfDrawn')) addSit('selfDrawn');

    return finalizeScore(itemsFinal, flowersCount, ctx.rules);
  }

  function applySuitRankPropertyFans(p) {
    const {
      allGreen, allTerminalsOnly, allHonorsOnly, allTerminalsOrHonors,
      allReversible, isFullFlush, isHalfFlush, isAllTypes, isOneVoidedSuit,
      allUpper, allMiddle, allLower, allUpper4, allLower4, allEven, isAllSimples, hasHonor,
      isAllPungs, addSingle, excluded
    } = p;

    if (allGreen) {
      addSingle('allGreen');
      if (hasHonor) excluded.add('halfFlush');
    }
    if (allTerminalsOnly) {
      addSingle('allTerminals');
      ['allTerminalsAndHonors', 'allPungs', 'outsideHand', 'pungOfTerminalsOrHonors', 'noHonors'].forEach(k => excluded.add(k));
    } else if (allHonorsOnly) {
      addSingle('allHonors');
      ['allTerminalsAndHonors', 'allPungs', 'outsideHand', 'pungOfTerminalsOrHonors'].forEach(k => excluded.add(k));
    } else if (allTerminalsOrHonors && isAllPungs) {
      addSingle('allTerminalsAndHonors');
      ['allPungs', 'outsideHand', 'pungOfTerminalsOrHonors'].forEach(k => excluded.add(k));
    }

    if (isAllPungs && allEven) {
      addSingle('allEvenPungs');
      ['allPungs', 'allSimples', 'noHonors'].forEach(k => excluded.add(k));
    } else if (isAllPungs) {
      addSingle('allPungs');
    }

    if (allReversible) {
      addSingle('reversibleTiles');
      excluded.add('oneVoidedSuit');
    }

    if (isFullFlush) {
      addSingle('fullFlush');
      ['noHonors', 'oneVoidedSuit'].forEach(k => excluded.add(k));
    } else if (isHalfFlush) {
      addSingle('halfFlush');
      excluded.add('oneVoidedSuit');
    }

    if (isAllTypes) addSingle('allTypes');

    if (allUpper) { addSingle('upperTiles'); ['upperFour', 'noHonors'].forEach(k => excluded.add(k)); }
    else if (allMiddle) { addSingle('middleTiles'); ['allSimples', 'noHonors'].forEach(k => excluded.add(k)); }
    else if (allLower) { addSingle('lowerTiles'); ['lowerFour', 'noHonors'].forEach(k => excluded.add(k)); }
    else {
      if (allUpper4) { addSingle('upperFour'); excluded.add('noHonors'); }
      if (allLower4) { addSingle('lowerFour'); excluded.add('noHonors'); }
    }

    if (isAllSimples) { addSingle('allSimples'); excluded.add('noHonors'); }
    if (isOneVoidedSuit) addSingle('oneVoidedSuit');
    if (!hasHonor) addSingle('noHonors');
  }

  function evaluatePungPatterns(pungs, addSingle, excluded) {
    const suitedPungs = pungs.filter(m => m.tile < 27).sort((a, b) => a.tile - b.tile);
    if (suitedPungs.length < 2) return;

    // 一色四節高 (48)
    if (suitedPungs.length === 4) {
      const s0 = Math.floor(suitedPungs[0].tile / 9);
      if (suitedPungs.every(m => Math.floor(m.tile / 9) === s0) &&
          suitedPungs[1].tile - suitedPungs[0].tile === 1 &&
          suitedPungs[2].tile - suitedPungs[1].tile === 1 &&
          suitedPungs[3].tile - suitedPungs[2].tile === 1) {
        addSingle('fourPureShiftedPungs');
        ['pureShiftedPungs', 'pureTripleChow', 'allPungs'].forEach(k => excluded.add(k));
        return;
      }
    }

    // Check 3-pung combinations (一色三節高 24, 三同刻 16, 三色三節高 8)
    let matchedTriple = false;
    if (suitedPungs.length >= 3) {
      const subs = suitedPungs.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]];
      let bestT = null;
      for (const idxs of subs) {
        const tri = idxs.map(i => suitedPungs[i]);
        const s = tri.map(m => Math.floor(m.tile / 9));
        const r = tri.map(m => m.tile % 9);
        const sameSuit = s[0] === s[1] && s[1] === s[2];
        const diffSuit = s[0] !== s[1] && s[1] !== s[2] && s[0] !== s[2];
        if (sameSuit && r[1] - r[0] === 1 && r[2] - r[1] === 1) {
          if (!bestT || 24 > bestT.pts) bestT = { id: 'pureShiftedPungs', pts: 24, used: new Set(idxs) };
        } else if (diffSuit && r[0] === r[1] && r[1] === r[2]) {
          if (!bestT || 16 > bestT.pts) bestT = { id: 'triplePung', pts: 16, used: new Set(idxs) };
        } else if (diffSuit) {
          const sr = r.slice().sort((a, b) => a - b);
          if (sr[1] - sr[0] === 1 && sr[2] - sr[1] === 1) {
            if (!bestT || 8 > bestT.pts) bestT = { id: 'mixedShiftedPungs', pts: 8, used: new Set(idxs) };
          }
        }
      }
      if (bestT) {
        matchedTriple = true;
        addSingle(bestT.id);
        if (bestT.id === 'triplePung') excluded.add('doublePung');
        // Check if 4th pung forms 雙同刻 with one member of the triple (套算一次)
        if (suitedPungs.length === 4 && bestT.id !== 'triplePung') {
          const freeIdx = [0, 1, 2, 3].find(i => !bestT.used.has(i));
          const free = suitedPungs[freeIdx];
          if (suitedPungs.some((m, i) => i !== freeIdx && (m.tile % 9) === (free.tile % 9) && Math.floor(m.tile / 9) !== Math.floor(free.tile / 9))) {
            addSingle('doublePung');
          }
        }
      }
    }

    // No 3-pung combo -> count 雙同刻 (non-repeating pairs)
    if (!matchedTriple) {
      const byRank = {};
      for (const m of suitedPungs) {
        const r = m.tile % 9;
        if (!byRank[r]) byRank[r] = [];
        byRank[r].push(m);
      }
      for (const list of Object.values(byRank)) {
        if (list.length >= 2) {
          const pairs = Math.floor(list.length / 2);
          for (let i = 0; i < pairs; i++) addSingle('doublePung');
        }
      }
    }
  }

  function finalizeScore(rawItems, flowersCount, rules) {
    const r = normalizeRules(rules);
    const items = rawItems.slice();
    let fanNoFlower = items.reduce((sum, it) => sum + it.fan, 0);

    // 無番和 (8 pts): standard/valid winning hand with 0 fan EXCLUDING flowers!
    if (fanNoFlower === 0) {
      const chPts = FAN_PTS.chickenHand;
      items.push({ key: 'chickenHand', fan: chPts });
      fanNoFlower = chPts;
    }

    if (flowersCount > 0) {
      items.push({ key: 'flowerTiles', fan: flowersCount, n: flowersCount });
    }
    const totalFan = fanNoFlower + flowersCount;
    const meetsMin = fanNoFlower >= r.minFan;
    return {
      items,
      fanNoFlower,
      flowers: flowersCount,
      totalFan,
      meetsMin
    };
  }

  // ---- Determine unique wait type (edge / closed / single) ----
  function detectWaitType(decomp, winTile) {
    if (winTile < 0 || decomp.type === 'knittedStraightHonors' || decomp.type === 'greaterHonorsAndKnitted' || decomp.type === 'thirteenOrphans') {
      return [{ winIn: null, uniqueWaitType: null }];
    }
    const slots = [];
    if (decomp.pair === winTile) slots.push({ winIn: 'pair', uniqueWaitType: 'single' });
    if (decomp.melds) {
      for (const m of decomp.melds) {
        if (m.kind === 'triplet' && m.tile === winTile) {
          slots.push({ winIn: 'triplet', winMeldTile: m.tile, uniqueWaitType: null });
        } else if (m.kind === 'seq' && winTile >= m.tile && winTile <= m.tile + 2) {
          const rStart = m.tile % 9;
          let wt = null;
          if ((rStart === 0 && winTile === m.tile + 2) || (rStart === 6 && winTile === m.tile)) wt = 'edge';
          else if (winTile === m.tile + 1) wt = 'closed';
          slots.push({ winIn: 'seq', winMeldTile: m.tile, uniqueWaitType: wt });
        }
      }
    }
    return slots.length ? slots : [{ winIn: null, uniqueWaitType: null }];
  }

  // ---- Public Scoring API: evaluates ALL valid decompositions & wait assignments (就高不就低) ----
  function scoreHand(ctx) {
    const rules = normalizeRules(ctx.rules);
    const openMelds = ctx.openMelds || [];
    const countsHand = ctx.handCounts ? Int8Array.from(ctx.handCounts) : countsFromTypes(ctx.handTypes || []);
    const countsAll = Int8Array.from(countsHand);
    for (const m of openMelds) {
      if (m.kind === 'chi') { countsAll[m.tile]++; countsAll[m.tile + 1]++; countsAll[m.tile + 2]++; }
      else if (m.kind === 'pong') countsAll[m.tile] += 3;
      else countsAll[m.tile] += 4;
    }

    const neededMelds = 4 - openMelds.length;
    const decomps = [];
    const std = findStandardDecompositions(countsHand, neededMelds, 32);
    decomps.push(...std);
    const sp = checkSevenPairs(countsHand, openMelds.length);
    if (sp) decomps.push({ type: 'sevenPairs', shifted: sp.shifted, quads: sp.quads, pair: -1, melds: [] });
    if (checkThirteenOrphans(countsHand, openMelds.length)) {
      decomps.push({ type: 'thirteenOrphans', pair: -1, melds: [] });
    }
    const hk = checkHonorsAndKnitted(countsHand, openMelds.length);
    if (hk) {
      decomps.push({
        type: hk.greater ? 'greaterHonorsAndKnitted' : 'knittedStraightHonors',
        hasKnittedStraight: hk.hasKnittedStraight,
        pair: -1,
        melds: []
      });
    }
    const kStd = findKnittedStraightDecompositions(countsHand, openMelds.length);
    decomps.push(...kStd);

    if (decomps.length === 0) {
      return { valid: false, meetsMin: false, fanNoFlower: 0, flowers: ctx.flowersCount || 0, totalFan: 0, items: [] };
    }

    // Check whether the hand before winning had strictly 1 wait (for edge/closed/single wait bonus)
    let isUniqueWait = false;
    if (ctx.winTile != null && ctx.winTile >= 0 && countsHand[ctx.winTile] > 0) {
      const before = Int8Array.from(countsHand);
      before[ctx.winTile]--;
      const waits = getShapeWaitsForCounts(before, openMelds.length);
      isUniqueWait = waits.length === 1 && waits[0] === ctx.winTile;
    }

    let best = null;
    for (const d of decomps) {
      const slots = (ctx.winTile != null && ctx.winTile >= 0) ? detectWaitType(d, ctx.winTile) : [{ winIn: null, uniqueWaitType: null }];
      for (const slot of slots) {
        const sc = scoreOneDecomp(d, Object.assign({}, ctx, {
          rules,
          handCounts: countsHand,
          winIn: slot.winIn,
          winMeldTile: slot.winMeldTile,
          uniqueWaitType: isUniqueWait ? slot.uniqueWaitType : null
        }), countsAll, openMelds);
        if (!best || sc.fanNoFlower > best.fanNoFlower ||
            (sc.fanNoFlower === best.fanNoFlower && sc.totalFan > best.totalFan)) {
          best = Object.assign({ valid: true, decomp: d }, sc);
        }
      }
    }
    return best;
  }

  function computePayments(totalFan, isZimo, rules) {
    const r = normalizeRules(rules);
    const base = r.basePts;
    if (isZimo) {
      return { loserPay: totalFan + base, otherPay: totalFan + base, winnerGain: 3 * (totalFan + base) };
    }
    return { loserPay: totalFan + base, otherPay: base, winnerGain: totalFan + 3 * base };
  }

  function getWaitsForCounts(counts34, openMeldsCount) {
    return getShapeWaitsForCounts(counts34, openMeldsCount);
  }

  function countVisibleTile(state, tileType) {
    let vis = 0;
    for (const pl of state.players) {
      for (const d of pl.discards) {
        if (!d.claimed && T.tileType(d.uid) === tileType) vis++;
      }
      for (const m of pl.melds) {
        if (m.kind === 'ankan') continue; // hidden!
        if (m.kind === 'chi') {
          if (m.tile === tileType || m.tile + 1 === tileType || m.tile + 2 === tileType) vis++;
        } else if (m.kind === 'pong' && m.tile === tileType) vis += 3;
        else if ((m.kind === 'kong' || m.kind === 'mingkong' || m.kind === 'kakan') && m.tile === tileType) vis += 4;
      }
    }
    return vis;
  }

  // ---- Legal Claims & Arbitration (Hu > Pong/Kong > Chi; head-bump vs multi-ron) ----
  function getLegalClaimsForSeat(state, seat, discardUid, discarderSeat, isKakan) {
    const p = state.players[seat];
    const claims = [];
    if (seat === discarderSeat) return claims;
    const dt = T.tileType(discardUid);
    const remainingWall = Math.max(0, state.wallEnd - state.wallStart);
    const roundWind = state.roundWind % 4;
    const seatWind = (seat - state.dealerSeat + 4) % 4;

    // 1. Ron (胡) — must pass minFan threshold (flowers excluded!)
    const c = countsFromUids(p.hand);
    c[dt]++;
    if (canWinShapeCounts(c, p.melds.length)) {
      const visCount = countVisibleTile(state, dt) - (isKakan ? 0 : 1); // discard itself is already in river
      const sc = scoreHand({
        handCounts: c,
        openMelds: p.melds,
        winTile: dt,
        isZimo: false,
        isHaidi: remainingWall === 0 && !isKakan,
        isQiangGang: Boolean(isKakan),
        isLastTile: visCount >= 3 && !isKakan,
        roundWind,
        seatWind,
        flowersCount: p.flowers.length,
        rules: state.rules
      });
      if (sc.valid && sc.meetsMin && !p.missedWin) {
        claims.push({ type: 'hu', tileType: dt, priority: 3, fanNoFlower: sc.fanNoFlower, totalFan: sc.totalFan });
      }
    }

    if (isKakan) return claims; // Robbing the kong allows hu only

    const matching = p.hand.filter(u => T.tileType(u) === dt);
    if (matching.length >= 3 && remainingWall > 0) {
      claims.push({ type: 'kong', tileType: dt, useUids: matching.slice(0, 3), priority: 2 });
    }
    if (matching.length >= 2) {
      claims.push({ type: 'pong', tileType: dt, useUids: matching.slice(0, 2), priority: 2 });
    }

    // Chi only allowed for next player (seat === (discarderSeat + 1) % 4) and suited tiles
    if (seat === (discarderSeat + 1) % 4 && dt < 27) {
      const suit = Math.floor(dt / 9);
      const r = dt % 9;
      const combos = [];
      const findUid = t => p.hand.find(u => T.tileType(u) === t);
      if (r >= 2 && findUid(dt - 2) !== undefined && findUid(dt - 1) !== undefined) combos.push([dt - 2, dt - 1, dt]);
      if (r >= 1 && r <= 7 && findUid(dt - 1) !== undefined && findUid(dt + 1) !== undefined) combos.push([dt - 1, dt, dt + 1]);
      if (r <= 6 && findUid(dt + 1) !== undefined && findUid(dt + 2) !== undefined) combos.push([dt, dt + 1, dt + 2]);
      for (const combo of combos) {
        const useUids = combo.filter(t => t !== dt).map(findUid);
        claims.push({ type: 'chi', tileType: dt, combo, useUids, priority: 1 });
      }
    }
    return claims;
  }

  function arbitrateClaims(declarations, discarderSeat, rules) {
    const r = rules || DEFAULT_RULES;
    const active = declarations.filter(d => d && d.action && d.action.type !== 'pass');
    if (active.length === 0) return { type: 'pass', winners: [] };

    const huClaims = active.filter(d => d.action.type === 'hu');
    if (huClaims.length > 0) {
      huClaims.sort((a, b) => ((a.seat - discarderSeat + 4) % 4) - ((b.seat - discarderSeat + 4) % 4));
      return { type: 'hu', winners: r.multiRon ? huClaims : [huClaims[0]] };
    }
    const kongPong = active.filter(d => d.action.type === 'kong' || d.action.type === 'pong');
    if (kongPong.length > 0) {
      return { type: kongPong[0].action.type, winners: [kongPong[0]] };
    }
    const chis = active.filter(d => d.action.type === 'chi');
    if (chis.length > 0) return { type: 'chi', winners: [chis[0]] };
    return { type: 'pass', winners: [] };
  }

  function getSelfActions(state, seat) {
    const p = state.players[seat];
    const actions = [];
    if (state.phase !== 'playing' || state.turnPhase !== 'discard' || state.currentTurn !== seat) return actions;
    const remainingWall = Math.max(0, state.wallEnd - state.wallStart);
    const c = countsFromUids(p.hand);
    if (canWinShapeCounts(c, p.melds.length)) {
      const winTile = state.lastDrawnUid != null && p.hand.includes(state.lastDrawnUid)
        ? T.tileType(state.lastDrawnUid)
        : T.tileType(p.hand[p.hand.length - 1]);
      const sc = scoreHand({
        handCounts: c,
        openMelds: p.melds,
        winTile,
        isZimo: true,
        isHaidi: remainingWall === 0 && !state.justDrewFromKong,
        isGangShang: Boolean(state.justDrewFromKong),
        isLastTile: countVisibleTile(state, winTile) >= 3 && !state.justDrewFromKong,
        roundWind: state.roundWind % 4,
        seatWind: (seat - state.dealerSeat + 4) % 4,
        flowersCount: p.flowers.length,
        rules: state.rules
      });
      if (sc.valid && sc.meetsMin) actions.push({ type: 'zimo', fanNoFlower: sc.fanNoFlower, totalFan: sc.totalFan });
    }
    if (remainingWall > 0) {
      const byType = new Map();
      for (const u of p.hand) {
        const t = T.tileType(u);
        if (!byType.has(t)) byType.set(t, []);
        byType.get(t).push(u);
      }
      for (const [t, uids] of byType) {
        if (uids.length === 4) actions.push({ type: 'ankan', tileType: t, useUids: uids.slice(0, 4) });
      }
      for (const m of p.melds) {
        if (m.kind === 'pong') {
          const extra = p.hand.find(u => T.tileType(u) === m.tile);
          if (extra !== undefined) actions.push({ type: 'kakan', tileType: m.tile, useUid: extra });
        }
      }
    }
    return actions;
  }

  // ---- State Creation & Automatic Flower Replacement ----
  function makeInitialPlayer(seat) {
    return {
      seat,
      hand: [],
      melds: [],
      flowers: [],
      discards: [], // { uid, claimed, ronTile? }
      missedWin: false,
      winResult: null
    };
  }

  function replaceAllFlowersForSeat(state, seat, logEvents) {
    const p = state.players[seat];
    let safety = 0;
    while (safety++ < 16) {
      const fIdx = p.hand.findIndex(u => T.isFlower(u));
      if (fIdx < 0) break;
      const fUid = p.hand.splice(fIdx, 1)[0];
      p.flowers.push(fUid);
      if (logEvents) state.log.push({ type: 'flower', seat, uid: fUid });
      if (state.wallEnd <= state.wallStart) {
        p.hand = T.sortTiles(p.hand);
        return false;
      }
      const rep = state.wall[--state.wallEnd];
      p.hand.push(rep);
      if (seat === state.currentTurn) state.lastDrawnUid = rep;
    }
    p.hand = T.sortTiles(p.hand);
    return true;
  }

  function shouldIgnoreAction(state, opts) {
    if (!opts || typeof opts !== 'object') return false;
    if (opts.reqId && Array.isArray(state.processedReqIds) && state.processedReqIds.includes(opts.reqId)) {
      return true;
    }
    if (typeof opts.seq === 'number' && typeof state.seq === 'number' && opts.seq < state.seq) {
      return true;
    }
    return false;
  }

  function markActionProcessed(state, opts) {
    state.seq = (typeof state.seq === 'number' ? state.seq : 0) + 1;
    if (opts && opts.reqId) {
      if (!Array.isArray(state.processedReqIds)) state.processedReqIds = [];
      state.processedReqIds.push(opts.reqId);
      if (state.processedReqIds.length > 200) {
        state.processedReqIds.splice(0, state.processedReqIds.length - 200);
      }
    }
  }

  // Relative to East, seat order is counter-clockwise. The wall runs clockwise.
  function wallOpening(dice, size, dealerSeat) {
    if (!Array.isArray(dice) || dice.length !== 4 ||
        !dice.every(n => Number.isInteger(n) && n >= 1 && n <= 6)) throw new RangeError('Invalid dice');
    const total = dice.reduce((a, b) => a + b, 0);
    const side = (dice[0] + dice[1] - 1) % 4;
    const skip = total;
    const stacks = size === 108 ? [14, 13, 14, 13] : Array(4).fill(size / 8);
    let offset = 0;
    for (let w = 0; w !== side; w = (w + 3) % 4) offset += stacks[w];
    let first = side;
    let index = skip;
    while (index >= stacks[first]) {
      index -= stacks[first];
      first = (first + 3) % 4;
    }
    return {
      dice: dice.slice(), side: (dealerSeat + side) % 4, skip,
      firstSeat: (dealerSeat + first) % 4, firstStack: index + 1,
      offset: ((offset + skip) * 2) % size
    };
  }

  function cutWall(wall, opening) {
    if (!opening) return wall;
    return wall.slice(opening.offset).concat(wall.slice(0, opening.offset));
  }



  function createNewHand(opts) {
    const o = opts || {};
    const rules = normalizeRules(o.rules);
    const dealerSeat = o.dealerSeat != null ? o.dealerSeat : 0;
    const roundWind = o.roundWind != null ? o.roundWind : 0;
    const handNumber = o.handNumber || 1;
    const seed = o.seed != null ? o.seed : Math.floor(Math.random() * 0xffffffff);
    const rng = createRng(seed);
    const uncut = o.wall ? o.wall.slice() : shuffleArray(T.buildDeckUids(rules.withFlowers), rng);
    const opening = o.dice ? wallOpening(o.dice, uncut.length, dealerSeat) : null;
    const wall = cutWall(uncut, opening);
    const players = [0, 1, 2, 3].map(makeInitialPlayer);

    const state = {
      rules,
      seed,
      opening,
      initialDealerSeat: o.initialDealerSeat ?? 0,
      roundWind,
      dealerSeat,
      handNumber,
      scores: o.scores ? o.scores.slice() : [0, 0, 0, 0],
      handDeltas: [0, 0, 0, 0],
      wall,
      wallStart: 0,
      wallEnd: wall.length,
      players,
      phase: 'playing',
      currentTurn: dealerSeat,
      turnPhase: 'discard',
      lastDrawnUid: null,
      lastDiscard: null,
      pendingClaims: {},
      claimDeclarations: {},
      justDrewFromKong: false,
      turnCount: 0,
      log: [],
      result: null,
      cryptoProof: o.cryptoProof || null,
      puzzleId: null,
      seq: 0,
      controllerEpoch: 0,
      processedReqIds: [],
      undoStack: [],
      redoStack: []
    };

    // Wait for the actual throw before exposing or dealing any tiles.
    if (o.deferDeal) {
      state.phase = state.turnPhase = 'opening';
      state.throwId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      return state;
    }

    // Older fixtures use the original one-at-a-time order. Live tables take two stacks at a time.
    for (let taken = 0; taken < 13;) {
      const packet = opening ? Math.min(4, 13 - taken) : 1;
      for (let off = 0; off < 4; off++) {
        const seat = (dealerSeat + off) % 4;
        for (let j = 0; j < packet; j++) players[seat].hand.push(state.wall[state.wallStart++]);
      }
      taken += packet;
    }
    const extra = state.wall[state.wallStart++];
    players[dealerSeat].hand.push(extra);
    state.lastDrawnUid = extra;
    state.log.push({ type: 'deal', roundWind, dealerSeat, handNumber });

    if (rules.withFlowers) {
      for (let off = 0; off < 4; off++) replaceAllFlowersForSeat(state, (dealerSeat + off) % 4, true);
    } else {
      for (let s = 0; s < 4; s++) players[s].hand = T.sortTiles(players[s].hand);
    }
    return state;
  }

  function snapshotForUndo(state) {
    const copy = cloneState(state);
    copy.undoStack = [];
    copy.redoStack = [];
    return copy;
  }
  function pushUndo(state) {
    state.undoStack.push(snapshotForUndo(state));
    if (state.undoStack.length > 250) state.undoStack.shift();
    state.redoStack = [];
  }
  function restoreSnapshot(state, snap) {
    const u = state.undoStack, r = state.redoStack;
    const kept = cloneState(snap);
    kept.undoStack = u;
    kept.redoStack = r;
    return kept;
  }
  function undoState(state) {
    if (!state.undoStack || !state.undoStack.length) return null;
    const curr = snapshotForUndo(state);
    const prev = state.undoStack.pop();
    state.redoStack.push(curr);
    const kept = restoreSnapshot(state, prev);
    kept.seq = Math.max(curr.seq || 0, prev.seq || 0) + 1;
    kept.controllerEpoch = curr.controllerEpoch || 0;
    kept.processedReqIds = Array.isArray(curr.processedReqIds) ? curr.processedReqIds.slice() : [];
    return kept;
  }
  function redoState(state) {
    if (!state.redoStack || !state.redoStack.length) return null;
    const curr = snapshotForUndo(state);
    const next = state.redoStack.pop();
    state.undoStack.push(curr);
    const kept = restoreSnapshot(state, next);
    kept.seq = Math.max(curr.seq || 0, next.seq || 0) + 1;
    kept.controllerEpoch = curr.controllerEpoch || 0;
    kept.processedReqIds = Array.isArray(curr.processedReqIds) ? curr.processedReqIds.slice() : [];
    return kept;
  }

  function finishDraw(state) {
    state.phase = 'ended';
    state.turnPhase = 'ended';
    state.lastDrawnUid = null;
    state.lastDiscard = null;
    state.pendingClaims = {};
    state.claimDeclarations = {};
    state.justDrewFromKong = false;
    const nextDealer = (state.dealerSeat + 1) % 4;
    const nextRoundWind = nextDealer === (state.initialDealerSeat ?? 0) ? (state.roundWind + 1) % 4 : state.roundWind;
    const totalHands = (state.rules.winds || 4) * 4;
    const matchComplete = state.handNumber >= totalHands;
    state.log.push({ type: 'draw_game' });
    state.result = {
      type: 'draw',
      winners: [],
      discarderSeat: null,
      deltas: [0, 0, 0, 0],
      nextDealerSeat: nextDealer,
      nextRoundWind,
      nextHandNumber: state.handNumber + 1,
      matchComplete,
      totalHands
    };
    return state;
  }

  function drawNextTileForSeat(state, seat) {
    if (state.wallEnd <= state.wallStart) return finishDraw(state);
    if (state.wall.length === 0) throw new Error('Cannot draw from sanitized/empty wall');
    const p = state.players[seat];
    p.missedWin = false;
    state.currentTurn = seat;
    state.turnPhase = 'discard';
    state.justDrewFromKong = false;
    state.lastDiscard = null;
    state.pendingClaims = {};
    state.claimDeclarations = {};

    const drawn = state.wall[state.wallStart++];
    p.hand.push(drawn);
    state.lastDrawnUid = drawn;
    state.log.push({ type: 'draw', seat, uid: drawn });
    if (state.rules.withFlowers && T.isFlower(drawn)) {
      if (replaceAllFlowersForSeat(state, seat, true) === false) return finishDraw(state);
    } else {
      p.hand = T.sortTiles(p.hand);
    }
    return state;
  }

  function drawKongReplacement(state, seat) {
    if (state.wallEnd <= state.wallStart) return finishDraw(state);
    if (state.wall.length === 0) throw new Error('Cannot draw from sanitized/empty wall');
    const p = state.players[seat];
    const rep = state.wall[--state.wallEnd];
    p.hand.push(rep);
    state.lastDrawnUid = rep;
    state.justDrewFromKong = true;
    state.currentTurn = seat;
    state.turnPhase = 'discard';
    state.lastDiscard = null;
    state.pendingClaims = {};
    state.claimDeclarations = {};
    if (state.rules.withFlowers && T.isFlower(rep)) {
      if (replaceAllFlowersForSeat(state, seat, true) === false) return finishDraw(state);
    } else {
      p.hand = T.sortTiles(p.hand);
    }
    return state;
  }

  function settleWins(state, winEntries, discarderSeat, isZimo) {
    const remWall = Math.max(0, state.wallEnd - state.wallStart);
    const winners = [];
    const totalDeltas = [0, 0, 0, 0];

    for (const we of winEntries) {
      const p = state.players[we.seat];
      const c = countsFromUids(p.hand);
      const winTile = T.tileType(we.winUid);
      if (!isZimo) c[winTile]++;
      const visCount = isZimo ? countVisibleTile(state, winTile) : (countVisibleTile(state, winTile) - (we.isQiangGang ? 0 : 1));
      const sc = scoreHand({
        handCounts: c,
        openMelds: p.melds,
        winTile,
        isZimo,
        isHaidi: remWall === 0 && !we.isQiangGang && !(isZimo && state.justDrewFromKong),
        isGangShang: isZimo && Boolean(state.justDrewFromKong),
        isQiangGang: Boolean(we.isQiangGang),
        isLastTile: visCount >= 3 && !we.isQiangGang,
        roundWind: state.roundWind % 4,
        seatWind: (we.seat - state.dealerSeat + 4) % 4,
        flowersCount: p.flowers.length,
        rules: state.rules
      });
      if (!sc.valid || !sc.meetsMin) throw new Error('Illegal win below minFan by seat ' + we.seat);

      const pay = computePayments(sc.totalFan, isZimo, state.rules);
      for (let s = 0; s < 4; s++) {
        if (s === we.seat) continue;
        const amt = isZimo ? pay.loserPay : (s === discarderSeat ? pay.loserPay : pay.otherPay);
        totalDeltas[s] -= amt;
        totalDeltas[we.seat] += amt;
      }

      p.hand = T.sortTiles(p.hand);
      p.winResult = {
        type: isZimo ? 'zimo' : 'ron',
        fromSeat: isZimo ? null : discarderSeat,
        winUid: we.winUid,
        fanNoFlower: sc.fanNoFlower,
        flowers: sc.flowers,
        totalFan: sc.totalFan,
        items: sc.items
      };
      winners.push({
        seat: we.seat,
        winUid: we.winUid,
        fanNoFlower: sc.fanNoFlower,
        flowers: sc.flowers,
        totalFan: sc.totalFan,
        items: sc.items
      });
      state.log.push({
        type: isZimo ? 'zimo' : 'ron',
        seat: we.seat,
        from: discarderSeat,
        uid: we.winUid,
        fan: sc.totalFan,
        fanNoFlower: sc.fanNoFlower
      });
    }

    for (let s = 0; s < 4; s++) {
      state.scores[s] += totalDeltas[s];
      state.handDeltas[s] += totalDeltas[s];
    }

    // Standard MCR rotates dealer every hand (East->South->West->North across 4 winds)
    const nextDealer = (state.dealerSeat + 1) % 4;
    const nextRoundWind = nextDealer === (state.initialDealerSeat ?? 0) ? (state.roundWind + 1) % 4 : state.roundWind;
    const totalHands = (state.rules.winds || 4) * 4;
    const matchComplete = state.handNumber >= totalHands;
    state.phase = 'ended';
    state.turnPhase = 'ended';
    state.lastDrawnUid = null;
    state.lastDiscard = null;
    state.pendingClaims = {};
    state.claimDeclarations = {};
    state.justDrewFromKong = false;
    state.result = {
      type: isZimo ? 'zimo' : 'ron',
      winners,
      discarderSeat: isZimo ? null : discarderSeat,
      deltas: totalDeltas,
      nextDealerSeat: nextDealer,
      nextRoundWind,
      nextHandNumber: state.handNumber + 1,
      matchComplete,
      totalHands
    };
    return state;
  }

  function applyDiscard(state, seat, uid, opts) {
    const o = opts || {};
    if (shouldIgnoreAction(state, o)) return state;
    if (state.phase !== 'playing' || state.turnPhase !== 'discard' || state.currentTurn !== seat) {
      throw new Error('Not seat ' + seat + ' discard turn');
    }
    const p = state.players[seat];
    const idx = p.hand.indexOf(uid);
    if (idx < 0) throw new Error('Tile not in hand');
    if (!o.skipUndo) pushUndo(state);

    p.hand.splice(idx, 1);
    p.hand = T.sortTiles(p.hand);
    p.missedWin = false;
    state.justDrewFromKong = false;
    state.lastDrawnUid = null;
    p.discards.push({ uid, claimed: false });
    state.turnCount++;
    state.lastDiscard = { seat, uid, isKakan: false };
    state.log.push({ type: 'discard', seat, uid });

    const pending = {};
    for (let off = 1; off < 4; off++) {
      const s = (seat + off) % 4;
      const cl = getLegalClaimsForSeat(state, s, uid, seat, false);
      if (cl.length > 0) pending[s] = cl;
    }
    if (Object.keys(pending).length > 0) {
      state.turnPhase = 'claim';
      state.pendingClaims = pending;
      state.claimDeclarations = {};
    } else {
      drawNextTileForSeat(state, (seat + 1) % 4);
    }
    markActionProcessed(state, o);
    return state;
  }

  function applySelfAction(state, seat, action, opts) {
    const o = opts || {};
    if (shouldIgnoreAction(state, o)) return state;
    if (state.phase !== 'playing' || state.turnPhase !== 'discard' || state.currentTurn !== seat) {
      throw new Error('Invalid self action timing');
    }
    const p = state.players[seat];
    if (action.type === 'zimo') {
      const c = countsFromUids(p.hand);
      if (!canWinShapeCounts(c, p.melds.length)) throw new Error('Illegal zimo');
      if (!o.skipUndo) pushUndo(state);
      const winUid = state.lastDrawnUid != null && p.hand.includes(state.lastDrawnUid)
        ? state.lastDrawnUid
        : p.hand[p.hand.length - 1];
      settleWins(state, [{ seat, winUid }], null, true);
      markActionProcessed(state, o);
      return state;
    }
    if (action.type === 'ankan') {
      const uids = p.hand.filter(u => T.tileType(u) === action.tileType);
      if (uids.length !== 4 || state.wallEnd <= state.wallStart) throw new Error('Illegal ankan');
      if (!o.skipUndo) pushUndo(state);
      p.hand = p.hand.filter(u => T.tileType(u) !== action.tileType);
      p.melds.push({ kind: 'ankan', tile: action.tileType, uids: uids.slice(0, 4), fromSeat: seat });
      state.log.push({ type: 'ankan', seat, tileType: action.tileType });
      drawKongReplacement(state, seat);
      markActionProcessed(state, o);
      return state;
    }
    if (action.type === 'kakan') {
      const meld = p.melds.find(m => m.kind === 'pong' && m.tile === action.tileType);
      const extraUid = p.hand.find(u => T.tileType(u) === action.tileType);
      if (!meld || extraUid === undefined || state.wallEnd <= state.wallStart) throw new Error('Illegal kakan');
      if (!o.skipUndo) pushUndo(state);
      p.hand = p.hand.filter(u => u !== extraUid);
      state.log.push({ type: 'kakan_try', seat, tileType: action.tileType, uid: extraUid });

      const pending = {};
      for (let off = 1; off < 4; off++) {
        const s = (seat + off) % 4;
        const cl = getLegalClaimsForSeat(state, s, extraUid, seat, true);
        if (cl.length > 0) pending[s] = cl;
      }
      if (Object.keys(pending).length > 0) {
        state.turnPhase = 'claim';
        state.lastDiscard = { seat, uid: extraUid, isKakan: true };
        state.pendingClaims = pending;
        state.claimDeclarations = {};
        markActionProcessed(state, o);
        return state;
      }
      meld.kind = 'kong';
      meld.uids.push(extraUid);
      meld.addedUid = extraUid;
      state.log.push({ type: 'kakan', seat, tileType: action.tileType });
      drawKongReplacement(state, seat);
      markActionProcessed(state, o);
      return state;
    }
    throw new Error('Unknown self action: ' + action.type);
  }

  function submitClaimDeclaration(state, seat, action, opts) {
    const o = opts || {};
    if (shouldIgnoreAction(state, o)) return state;
    if (state.phase !== 'playing' || state.turnPhase !== 'claim') throw new Error('Not in claim phase');
    if (!state.pendingClaims[seat]) throw new Error('Seat ' + seat + ' has no pending claim');
    if (!o.skipUndo && Object.keys(state.claimDeclarations).length === 0) pushUndo(state);

    const huOpt = state.pendingClaims[seat].find(c => c.type === 'hu');
    const act = action || { type: 'pass' };
    state.claimDeclarations[seat] = act;
    if (huOpt && act.type !== 'hu') state.players[seat].missedWin = true;

    const waitingSeats = Object.keys(state.pendingClaims).map(Number);
    if (!waitingSeats.every(s => Boolean(state.claimDeclarations[s]))) {
      markActionProcessed(state, o);
      return state;
    }

    const decls = waitingSeats.map(s => ({ seat: s, action: state.claimDeclarations[s] }));
    const { seat: discarderSeat, uid: discardUid, isKakan } = state.lastDiscard;
    const verdict = arbitrateClaims(decls, discarderSeat, state.rules);

    if (verdict.type === 'hu') {
      const dList = state.players[discarderSeat].discards;
      if (!isKakan) {
        if (dList.length) dList[dList.length - 1].ronTile = true;
      } else {
        dList.push({ uid: discardUid, claimed: false, ronTile: true });
      }
      settleWins(
        state,
        verdict.winners.map(w => ({ seat: w.seat, winUid: discardUid, isQiangGang: isKakan })),
        discarderSeat,
        false
      );
      markActionProcessed(state, o);
      return state;
    }

    if (isKakan) {
      const p = state.players[discarderSeat];
      const meld = p.melds.find(m => m.kind === 'pong' && m.tile === T.tileType(discardUid));
      if (meld) {
        meld.kind = 'kong';
        meld.uids.push(discardUid);
        meld.addedUid = discardUid;
      }
      state.log.push({ type: 'kakan', seat: discarderSeat, tileType: T.tileType(discardUid) });
      drawKongReplacement(state, discarderSeat);
      markActionProcessed(state, o);
      return state;
    }

    if (verdict.type === 'pass') {
      drawNextTileForSeat(state, (discarderSeat + 1) % 4);
      markActionProcessed(state, o);
      return state;
    }

    const winner = verdict.winners[0];
    const wp = state.players[winner.seat];
    const wAct = winner.action;
    const dList = state.players[discarderSeat].discards;
    if (dList.length) dList[dList.length - 1].claimed = true;
    wp.missedWin = false;

    if (wAct.type === 'kong') {
      const used = wp.hand.filter(u => T.tileType(u) === T.tileType(discardUid)).slice(0, 3);
      wp.hand = wp.hand.filter(u => !used.includes(u));
      wp.melds.push({ kind: 'kong', tile: T.tileType(discardUid), uids: [...used, discardUid], fromSeat: discarderSeat, calledUid: discardUid });
      state.log.push({ type: 'kong', seat: winner.seat, from: discarderSeat, tileType: T.tileType(discardUid) });
      drawKongReplacement(state, winner.seat);
      markActionProcessed(state, o);
      return state;
    }
    if (wAct.type === 'pong') {
      const used = wp.hand.filter(u => T.tileType(u) === T.tileType(discardUid)).slice(0, 2);
      wp.hand = wp.hand.filter(u => !used.includes(u));
      wp.melds.push({ kind: 'pong', tile: T.tileType(discardUid), uids: [...used, discardUid], fromSeat: discarderSeat, calledUid: discardUid });
      state.log.push({ type: 'pong', seat: winner.seat, from: discarderSeat, tileType: T.tileType(discardUid) });
    } else if (wAct.type === 'chi') {
      const useUids = wAct.useUids.slice(0, 2);
      wp.hand = wp.hand.filter(u => !useUids.includes(u));
      const allUids = T.sortTiles([...useUids, discardUid]);
      wp.melds.push({ kind: 'chi', tile: Math.min(...wAct.combo), combo: wAct.combo.slice(), uids: allUids, fromSeat: discarderSeat, calledUid: discardUid });
      state.log.push({ type: 'chi', seat: winner.seat, from: discarderSeat, tileType: T.tileType(discardUid) });
    }

    state.currentTurn = winner.seat;
    state.turnPhase = 'discard';
    state.lastDiscard = null;
    state.lastDrawnUid = null;
    state.pendingClaims = {};
    state.claimDeclarations = {};
    state.justDrewFromKong = false;
    markActionProcessed(state, o);
    return state;
  }

  // ---- Per-seat Information Isolation Filter (shared single source of truth) ----
  function sanitizeStateForPlayer(state, targetSeat) {
    const copy = cloneState(state);
    copy.wall = [];
    copy.undoStack = [];
    copy.redoStack = [];
    copy.processedReqIds = [];
    copy.seed = 0;
    if (copy.phase !== 'ended') {
      if (copy.currentTurn !== targetSeat) copy.lastDrawnUid = null;
      copy.players.forEach((p, idx) => {
        if (idx !== targetSeat) {
          p.hand = p.hand.map(() => -1);
          p.lastDrawnUid = null;
          p.melds = p.melds.map(m => (m.kind === 'ankan'
            ? Object.assign({}, m, { tile: -1, uids: [] })
            : m));
        }
      });
      copy.pendingClaims = (targetSeat >= 0 && copy.pendingClaims && copy.pendingClaims[targetSeat])
        ? { [targetSeat]: copy.pendingClaims[targetSeat] }
        : {};
      copy.claimDeclarations = (targetSeat >= 0 && copy.claimDeclarations && copy.claimDeclarations[targetSeat])
        ? { [targetSeat]: copy.claimDeclarations[targetSeat] }
        : {};
      if (Array.isArray(copy.log)) {
        copy.log = copy.log.map(ev => {
          if (ev.type === 'draw' && ev.seat !== targetSeat) return { type: 'draw', seat: ev.seat };
          if (ev.type === 'ankan' && ev.seat !== targetSeat) return { type: 'ankan', seat: ev.seat, tileType: -1 };
          return ev;
        });
      }
    }
    return copy;
  }

  // ---- Plaintext Record Serialization / Restore (#ioDialog) ----
  function exportRecordText(state) {
    const payload = {
      rules: state.rules,
      seed: state.seed,
      opening: state.opening || null,
      initialDealerSeat: state.initialDealerSeat ?? 0,
      roundWind: state.roundWind,
      dealerSeat: state.dealerSeat,
      handNumber: state.handNumber,
      scores: state.scores,
      handDeltas: state.handDeltas,
      wall: state.wall,
      wallStart: state.wallStart,
      wallEnd: state.wallEnd,
      players: state.players,
      phase: state.phase,
      currentTurn: state.currentTurn,
      turnPhase: state.turnPhase,
      lastDrawnUid: state.lastDrawnUid,
      lastDiscard: state.lastDiscard,
      pendingClaims: state.pendingClaims,
      claimDeclarations: state.claimDeclarations,
      justDrewFromKong: state.justDrewFromKong,
      turnCount: state.turnCount,
      seq: state.seq || 0,
      controllerEpoch: state.controllerEpoch || 0,
      log: state.log,
      result: state.result
    };
    return [
      'MCR-MAHJONG-RECORD v1',
      `# Hand ${state.handNumber} | MinFan ${state.rules.minFan} | Winds ${state.rules.winds} | Base ${state.rules.basePts}`,
      `# Events: ${state.log.length} | Phase: ${state.phase}`,
      JSON.stringify(payload)
    ].join('\n');
  }

  function importRecordText(text) {
    const lines = String(text || '').trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length || !lines[0].startsWith('MCR-MAHJONG-RECORD v1')) {
      throw new Error('Invalid record header (expected MCR-MAHJONG-RECORD v1)');
    }
    const jsonLine = lines.find(l => l.startsWith('{'));
    if (!jsonLine) throw new Error('Missing record payload');
    let data;
    try { data = JSON.parse(jsonLine); } catch { throw new Error('Malformed record JSON'); }
    if (!Array.isArray(data.players) || data.players.length !== 4 || !Array.isArray(data.wall)) {
      throw new Error('Corrupted record structure');
    }
    data.rules = normalizeRules(data.rules);
    data.seq = Number(data.seq) || 0;
    data.controllerEpoch = Number(data.controllerEpoch) || 0;
    data.processedReqIds = [];
    data.undoStack = [];
    data.redoStack = [];
    data.cryptoProof = null;
    data.puzzleId = null;
    return data;
  }

  // ---- 8 Curated MCR 8-Fan / Pattern-Building Puzzles (single shared `used` Set!) ----
  function pickUidsFromCodes(codes, used) {
    const out = [];
    for (const code of codes) {
      const t = T.parseTileCode(code);
      if (t < 0 || t >= 42) throw new Error('Bad MCR puzzle tile code: ' + code);
      if (t >= 34) {
        const u = 136 + (t - 34);
        if (used.has(u)) throw new Error('Duplicate flower in puzzle: ' + code);
        used.add(u);
        out.push(u);
        continue;
      }
      const start = t * 4;
      let picked = -1;
      for (let u = start; u < start + 4; u++) {
        if (!used.has(u)) { picked = u; break; }
      }
      if (picked < 0) throw new Error('Puzzle tile exhausted: ' + code);
      used.add(picked);
      out.push(picked);
    }
    return out;
  }

  const PUZZLES = [
    {
      id: 'mcr1-pure-straight',
      titleKey: 'pz1Title',
      descKey: 'pz1Desc',
      hand: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '2p', '3p', '6s', '6s', 'E'],
      bestDiscards: ['E'],
      discardsBySeat: { 1: ['1s'], 2: ['9s'], 3: ['N'] }
    },
    {
      id: 'mcr2-mixed-straight',
      titleKey: 'pz2Title',
      descKey: 'pz2Desc',
      hand: ['1m', '2m', '3m', '4p', '5p', '6p', '7s', '8s', '9s', '2m', '3m', '5p', '5p', 'W'],
      bestDiscards: ['W'],
      discardsBySeat: { 1: ['N'], 2: ['1s'], 3: ['9p'] }
    },
    {
      id: 'mcr3-mixed-triple-chow',
      titleKey: 'pz3Title',
      descKey: 'pz3Desc',
      hand: ['2m', '3m', '4m', '2p', '3p', '4p', '2s', '3s', '4s', '7m', '8m', '6p', '6p', 'S'],
      bestDiscards: ['S'],
      discardsBySeat: { 1: ['1m'], 2: ['9s'], 3: ['B'] }
    },
    {
      id: 'mcr4-all-types',
      titleKey: 'pz4Title',
      descKey: 'pz4Desc',
      hand: ['2m', '3m', '4m', '5p', '6p', '7p', '3s', '4s', 'E', 'E', 'E', 'C', 'C', '9m'],
      bestDiscards: ['9m'],
      discardsBySeat: { 1: ['1s'], 2: ['8p'], 3: ['7m'] }
    },
    {
      id: 'mcr5-outside-hand',
      titleKey: 'pz5Title',
      descKey: 'pz5Desc',
      hand: ['1m', '2m', '3m', '7p', '8p', '9p', '1s', '2s', '3s', '9s', '9s', 'F', 'F', '5p'],
      bestDiscards: ['5p'],
      discardsBySeat: { 1: ['4m'], 2: ['6p'], 3: ['5s'] }
    },
    {
      id: 'mcr6-half-flush',
      titleKey: 'pz6Title',
      descKey: 'pz6Desc',
      hand: ['1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p', 'C', 'C', 'C', 'E', '4s'],
      bestDiscards: ['4s'],
      discardsBySeat: { 1: ['2m'], 2: ['8m'], 3: ['9s'] }
    },
    {
      id: 'mcr7-seven-pairs',
      titleKey: 'pz7Title',
      descKey: 'pz7Desc',
      hand: ['1m', '1m', '4m', '4m', '7p', '7p', '2s', '2s', '8s', '8s', 'E', 'E', 'B', '6p'],
      bestDiscards: ['6p'],
      discardsBySeat: { 1: ['9m'], 2: ['3p'], 3: ['5s'] }
    },
    {
      id: 'mcr8-all-pungs',
      titleKey: 'pz8Title',
      descKey: 'pz8Desc',
      hand: ['2m', '2m', '2m', '5p', '5p', '5p', '8s', '8s', '8s', '3m', '3m', '7p', '7p', '4s'],
      bestDiscards: ['4s'],
      discardsBySeat: { 1: ['1m'], 2: ['9p'], 3: ['N'] }
    }
  ];

  function createPuzzleState(puzzleId, baseRules) {
    const pz = PUZZLES.find(p => p.id === puzzleId);
    if (!pz) throw new Error('Unknown puzzle: ' + puzzleId);
    const rules = normalizeRules(baseRules);
    const deckSize = rules.withFlowers ? 144 : 136;
    const used = new Set(); // SINGLE shared used Set prevents any duplicate UID!
    const players = [0, 1, 2, 3].map(makeInitialPlayer);
    players[0].hand = T.sortTiles(pickUidsFromCodes(pz.hand, used));
    if (pz.discardsBySeat) {
      for (const [seatStr, codes] of Object.entries(pz.discardsBySeat)) {
        const s = Number(seatStr);
        const uids = pickUidsFromCodes(codes, used);
        players[s].discards = uids.map(u => ({ uid: u, claimed: false }));
      }
    }
    const remaining = [];
    for (let u = 0; u < deckSize; u++) if (!used.has(u)) remaining.push(u);
    const shuffled = shuffleArray(remaining, createRng(pz.id.length * 733 + 29));
    let ptr = 0;
    for (let s = 1; s < 4; s++) {
      while (players[s].hand.length < 13 && ptr < shuffled.length) {
        const u = shuffled[ptr++];
        if (T.isFlower(u)) players[s].flowers.push(u);
        else players[s].hand.push(u);
      }
      players[s].hand = T.sortTiles(players[s].hand);
    }
    const wall = shuffled.slice(ptr);
    return {
      rules,
      seed: 29,
      roundWind: 0,
      dealerSeat: 0,
      handNumber: 1,
      scores: [0, 0, 0, 0],
      handDeltas: [0, 0, 0, 0],
      wall,
      wallStart: 0,
      wallEnd: wall.length,
      players,
      phase: 'playing',
      currentTurn: 0,
      turnPhase: 'discard',
      lastDrawnUid: players[0].hand[players[0].hand.length - 1],
      lastDiscard: null,
      pendingClaims: {},
      claimDeclarations: {},
      justDrewFromKong: false,
      turnCount: 3,
      log: [{ type: 'puzzle', id: pz.id }],
      result: null,
      cryptoProof: null,
      puzzleId: pz.id,
      seq: 0,
      controllerEpoch: 0,
      processedReqIds: [],
      undoStack: [],
      redoStack: []
    };
  }

  const api = {
    FAN_TABLE,
    FAN_PTS,
    DEFAULT_RULES,
    RULE_PRESETS,
    PUZZLES,
    wallOpening,
    validTablePoint,
    normalizeRules,
    detectPreset,
    encodeRules,
    decodeRules,
    createRng,
    shuffleArray,
    cloneState,
    countsFromUids,
    countsFromTypes,
    findStandardDecompositions,
    checkSevenPairs,
    checkThirteenOrphans,
    checkHonorsAndKnitted,
    findKnittedStraightDecompositions,
    isNineGates,
    canWinShapeCounts,
    getWaitsForCounts,
    scoreHand,
    computePayments,
    countVisibleTile,
    getLegalClaimsForSeat,
    arbitrateClaims,
    getSelfActions,
    createNewHand,
    createPuzzleState,
    undoState,
    redoState,
    applyDiscard,
    applySelfAction,
    submitClaimDeclaration,
    sanitizeStateForPlayer,
    exportRecordText,
    importRecordText
  };

  root.McrmjCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
