/*
 * Guobiao / MCR (81-Fan) Mahjong AI, Exact 13-Tile Shanten (Standard + 7P + 13O + Knitted + Knitted Straight),
 * Ukeire, 8-Point Fan-Potential Guidance, Defense Risk & "◎ Eval" Engine.
 * Strict information isolation: AI ONLY sees makePublicView(state, seat).
 * Zero peeking at wall order or opponents' concealed hands!
 * Pure JS, zero external dependencies. MIT License (c) 2026 TaiOne.
 */
(function (root) {
  'use strict';

  const T = (typeof module !== 'undefined' && module.exports && typeof require === 'function')
    ? require('./mahjong-tiles.js')
    : root.MahjongTiles;
  const C = (typeof module !== 'undefined' && module.exports && typeof require === 'function')
    ? require('./mcrmj-core.js')
    : root.McrmjCore;

  const ORPHAN_TYPES = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const SUIT_PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const KNITTED_CLASSES = [[0, 3, 6], [1, 4, 7], [2, 5, 8]];

  // Strict Information Isolation Filter: NEVER exposes wall order or opponents' concealed hands!
  function makePublicView(state, seat) {
    const p = state.players[seat];
    return {
      seat,
      rules: Object.assign({}, state.rules),
      roundWind: state.roundWind,
      dealerSeat: state.dealerSeat,
      handNumber: state.handNumber,
      wallRemaining: Math.max(0, state.wallEnd - state.wallStart),
      turnCount: state.turnCount,
      turnPhase: state.turnPhase,
      currentTurn: state.currentTurn,
      lastDrawnUid: state.currentTurn === seat ? state.lastDrawnUid : null,
      lastDiscard: state.lastDiscard ? Object.assign({}, state.lastDiscard) : null,
      justDrewFromKong: state.currentTurn === seat ? state.justDrewFromKong : false,
      myHand: p.hand.slice(),
      myFlowers: p.flowers.slice(),
      myMissedWin: p.missedWin,
      players: state.players.map((pl, idx) => ({
        seat: idx,
        handCount: pl.hand.length,
        melds: pl.melds.map(m => ({
          kind: m.kind,
          tile: m.kind === 'ankan' && idx !== seat && state.phase !== 'ended' ? -1 : m.tile,
          uids: m.kind === 'ankan' ? [] : m.uids.slice(),
          fromSeat: m.fromSeat
        })),
        flowers: pl.flowers.slice(),
        discards: pl.discards.map(d => ({ uid: d.uid, claimed: d.claimed, ronTile: d.ronTile }))
      }))
    };
  }

  function getVisibleCounts(pubView) {
    const vis = new Int8Array(34);
    for (const u of pubView.myHand) {
      const t = T.tileType(u);
      if (t >= 0 && t < 34) vis[t]++;
    }
    for (const pl of pubView.players) {
      for (const d of pl.discards) {
        const t = T.tileType(d.uid);
        if (t >= 0 && t < 34) vis[t]++;
      }
      for (const m of pl.melds) {
        if (m.kind === 'ankan') {
          if (m.tile >= 0) vis[m.tile] += 4;
        } else {
          for (const u of m.uids) {
            const t = T.tileType(u);
            if (t >= 0 && t < 34) vis[t]++;
          }
        }
      }
    }
    return vis;
  }

  // ---- Fast Exact 13-Tile Pareto (melds, taatsu) Shanten Engine ----
  const suitCache = new Map();
  function suitKey(arr) {
    let k = 0;
    for (let i = 0; i < 9; i++) k = k * 5 + arr[i];
    return k;
  }

  function solveSuitRaw(arr, idx, melds, taatsu, best) {
    while (idx < 9 && arr[idx] === 0) idx++;
    if (idx >= 9) {
      const prev = best[melds];
      if (prev === undefined || taatsu > prev) best[melds] = taatsu;
      return;
    }
    const c = arr[idx];
    if (c < 3) {
      const saved = arr[idx];
      arr[idx] = 0;
      solveSuitRaw(arr, idx + 1, melds, taatsu, best);
      arr[idx] = saved;
    }
    if (c >= 3) {
      arr[idx] -= 3;
      solveSuitRaw(arr, idx, melds + 1, taatsu, best);
      arr[idx] += 3;
    }
    if (idx <= 6 && arr[idx] >= 1 && arr[idx + 1] >= 1 && arr[idx + 2] >= 1) {
      arr[idx]--; arr[idx + 1]--; arr[idx + 2]--;
      solveSuitRaw(arr, idx, melds + 1, taatsu, best);
      arr[idx]++; arr[idx + 1]++; arr[idx + 2]++;
    }
    if (c >= 2) {
      arr[idx] -= 2;
      solveSuitRaw(arr, idx, melds, taatsu + 1, best);
      arr[idx] += 2;
    }
    if (idx <= 7 && arr[idx] >= 1 && arr[idx + 1] >= 1) {
      arr[idx]--; arr[idx + 1]--;
      solveSuitRaw(arr, idx, melds, taatsu + 1, best);
      arr[idx]++; arr[idx + 1]++;
    }
    if (idx <= 6 && arr[idx] >= 1 && arr[idx + 2] >= 1) {
      arr[idx]--; arr[idx + 2]--;
      solveSuitRaw(arr, idx, melds, taatsu + 1, best);
      arr[idx]++; arr[idx + 2]++;
    }
  }

  function getSuitFrontiers(arr) {
    const k = suitKey(arr);
    const cached = suitCache.get(k);
    if (cached) return cached;
    const best = {};
    solveSuitRaw(arr.slice(), 0, 0, 0, best);
    const pairs = Object.keys(best).map(m => [Number(m), best[m]]);
    if (suitCache.size < 25000) suitCache.set(k, pairs);
    return pairs;
  }

  function computeStandardShantenNoPair(counts34, targetMelds) {
    const s0 = getSuitFrontiers([counts34[0], counts34[1], counts34[2], counts34[3], counts34[4], counts34[5], counts34[6], counts34[7], counts34[8]]);
    const s1 = getSuitFrontiers([counts34[9], counts34[10], counts34[11], counts34[12], counts34[13], counts34[14], counts34[15], counts34[16], counts34[17]]);
    const s2 = getSuitFrontiers([counts34[18], counts34[19], counts34[20], counts34[21], counts34[22], counts34[23], counts34[24], counts34[25], counts34[26]]);
    let hM = 0, hT = 0;
    for (let i = 27; i < 34; i++) {
      if (counts34[i] >= 3) hM++;
      else if (counts34[i] === 2) hT++;
    }
    let bestSh = 2 * targetMelds;
    for (let i = 0; i < s0.length; i++) {
      const m0 = s0[i][0], t0 = s0[i][1];
      for (let j = 0; j < s1.length; j++) {
        const m1 = s1[j][0], t1 = s1[j][1];
        for (let k = 0; k < s2.length; k++) {
          const m = m0 + m1 + s2[k][0] + hM;
          const t = Math.min(targetMelds - m, t0 + t1 + s2[k][1] + hT);
          const sh = 2 * (targetMelds - m) - t;
          if (sh < bestSh) bestSh = sh;
        }
      }
    }
    return bestSh;
  }

  function calculateStandardShanten(counts34, openMeldsCount) {
    const targetMelds = 4 - openMeldsCount;
    if (targetMelds < 0) return 10;
    const c = Int8Array.from(counts34);
    let minSh = computeStandardShantenNoPair(c, targetMelds);
    for (let i = 0; i < 34; i++) {
      if (c[i] >= 2) {
        c[i] -= 2;
        const sh = computeStandardShantenNoPair(c, targetMelds) - 1;
        c[i] += 2;
        if (sh < minSh) minSh = sh;
      }
    }
    return minSh;
  }

  // MCR Seven Pairs (4-of-a-kind counts as 2 pairs!)
  function calculateSevenPairsShanten(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return 99;
    let pairs = 0;
    for (let i = 0; i < 34; i++) pairs += Math.floor(counts34[i] / 2);
    return 6 - pairs;
  }

  // Thirteen Orphans (十三么)
  function calculateThirteenOrphansShanten(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return 99;
    let uniq = 0, hasPair = 0;
    for (const ot of ORPHAN_TYPES) {
      if (counts34[ot] >= 1) uniq++;
      if (counts34[ot] >= 2) hasPair = 1;
    }
    return 13 - uniq - hasPair;
  }

  // Lesser/Greater Honors & Knitted Tiles (全不靠 / 七星不靠)
  function calculateKnittedHonorsShanten(counts34, openMeldsCount) {
    if (openMeldsCount !== 0) return 99;
    let honors = 0;
    for (let i = 27; i < 34; i++) if (counts34[i] >= 1) honors++;
    let best = 13;
    for (const perm of SUIT_PERMS) {
      let suited = 0;
      for (let su = 0; su < 3; su++) {
        const base = su * 9;
        for (const r of KNITTED_CLASSES[perm[su]]) {
          if (counts34[base + r] >= 1) suited++;
        }
      }
      const sh = 13 - (honors + suited);
      if (sh < best) best = sh;
    }
    return best;
  }

  // Knitted Straight (組合龍 + 1 meld + 1 pair, or with 1 open meld + 1 pair)
  function calculateKnittedStraightShanten(counts34, openMeldsCount) {
    if (openMeldsCount > 1) return 99;
    const c = Int8Array.from(counts34);
    let best = 13;
    const needMelds = 1 - openMeldsCount;
    for (const perm of SUIT_PERMS) {
      let missing = 0;
      const removed = [];
      for (let su = 0; su < 3; su++) {
        const base = su * 9;
        for (const r of KNITTED_CLASSES[perm[su]]) {
          const t = base + r;
          if (c[t] >= 1) { c[t]--; removed.push(t); }
          else missing++;
        }
      }
      // Compute shanten of remaining tiles toward needMelds + 1 pair
      let remSh = computeStandardShantenNoPair(c, needMelds);
      for (let p = 0; p < 34; p++) {
        if (c[p] >= 2) {
          c[p] -= 2;
          const sh = computeStandardShantenNoPair(c, needMelds) - 1;
          c[p] += 2;
          if (sh < remSh) remSh = sh;
        }
      }
      const tot = missing + remSh;
      if (tot < best) best = tot;
      for (const t of removed) c[t]++;
    }
    return best;
  }

  function calculateShanten(counts34, openMeldsCount) {
    const std = calculateStandardShanten(counts34, openMeldsCount);
    if (openMeldsCount > 1) return std;
    const ks = calculateKnittedStraightShanten(counts34, openMeldsCount);
    if (openMeldsCount > 0) return Math.min(std, ks);
    return Math.min(
      std,
      calculateSevenPairsShanten(counts34, 0),
      calculateThirteenOrphansShanten(counts34, 0),
      calculateKnittedHonorsShanten(counts34, 0),
      ks
    );
  }

  function calculateUkeire(counts34, openMeldsCount, visibleCounts) {
    const curSh = calculateShanten(counts34, openMeldsCount);
    if (curSh <= -1) return { shanten: -1, kinds: [], count: 0 };
    const kinds = [];
    let count = 0;
    const c = Int8Array.from(counts34);
    for (let t = 0; t < 34; t++) {
      const rem = Math.max(0, 4 - visibleCounts[t]);
      if (rem <= 0 || c[t] >= 4) continue;
      c[t]++;
      const nextSh = calculateShanten(c, openMeldsCount);
      c[t]--;
      if (nextSh < curSh) {
        kinds.push({ tileType: t, remaining: rem });
        count += rem;
      }
    }
    return { shanten: curSh, kinds, count };
  }

  // ---- MCR 8-Point Pattern-Building Potential Heuristic ----
  // Actively rewards hands converging toward 清龍, 花龍, 三色三同順, 三色三步高, 混一色, 清一色,
  // 碰碰和, 五門齊, 全帶么, 斷么, 箭刻/風刻, 七對, 全不靠, 組合龍!
  function estimateMcrFanPotential(counts34, pubView) {
    const me = pubView.players[pubView.seat];
    const openMelds = me.melds;
    const isMenqing = openMelds.every(m => m.kind === 'ankan');
    const roundWindT = 27 + (pubView.roundWind % 4);
    const seatWindT = 27 + ((pubView.seat - pubView.dealerSeat + 4) % 4);

    // Combine concealed + open tile counts for global pattern detection
    const all = Int8Array.from(counts34);
    for (const m of openMelds) {
      if (m.kind === 'chi') { all[m.tile]++; all[m.tile + 1]++; all[m.tile + 2]++; }
      else if (m.kind === 'pong') all[m.tile] += 3;
      else all[m.tile] += 4;
    }

    let score = isMenqing ? 1.8 : 0;
    const hints = [];

    // 1. Suit concentration (混一色 6 / 清一色 24 / 缺一門 1)
    const sc = [0, 0, 0, 0];
    let hasWind = false, hasDragon = false;
    for (let t = 0; t < 34; t++) {
      if (all[t] <= 0) continue;
      sc[T.suitOfType(t)] += all[t];
      if (t >= 27 && t <= 30) hasWind = true;
      if (t >= 31) hasDragon = true;
    }
    const maxS = Math.max(sc[0], sc[1], sc[2]);
    if (maxS >= 10 && sc[3] === 0) { score += 4.2; hints.push('fullFlush'); }
    else if (maxS + sc[3] >= 11 && maxS >= 7) { score += 2.6; hints.push('halfFlush'); }
    else if (sc[0] > 0 && sc[1] > 0 && sc[2] > 0 && hasWind && hasDragon) { score += 1.8; hints.push('allTypes'); }

    // 2. Value Honors (箭刻 2 / 圈風 2 / 門風 2)
    for (let t = 27; t < 34; t++) {
      const val = (t >= 31 ? 2 : 0) + (t === roundWindT ? 2 : 0) + (t === seatWindT ? 2 : 0);
      if (val > 0) {
        if (all[t] >= 3) score += val * 1.1;
        else if (all[t] === 2) score += val * 0.48;
      }
    }

    // 3. Pure Straight (清龍 16) coverage per suit
    for (let s = 0; s < 3; s++) {
      let present = 0;
      const base = s * 9;
      for (let r = 0; r < 9; r++) if (all[base + r] > 0) present++;
      if (present >= 7) { score += (present - 5) * 1.4; if (present >= 8) hints.push('pureStraight'); }
    }

    // 4. Mixed Straight (花龍 8): best assignment of 123 / 456 / 789 across 3 suits
    let bestMixedStr = 0;
    for (const perm of SUIT_PERMS) {
      let cov = 0;
      for (let blk = 0; blk < 3; blk++) {
        const base = perm[blk] * 9 + blk * 3;
        for (let k = 0; k < 3; k++) if (all[base + k] > 0) cov++;
      }
      if (cov > bestMixedStr) bestMixedStr = cov;
    }
    if (bestMixedStr >= 7) { score += (bestMixedStr - 5) * 0.9; if (bestMixedStr >= 8) hints.push('mixedStraight'); }

    // 5. Mixed Triple Chow (三色三同順 8)
    let bestMixTri = 0;
    for (let r = 0; r <= 6; r++) {
      let cov = 0;
      for (let s = 0; s < 3; s++) {
        for (let k = 0; k < 3; k++) if (all[s * 9 + r + k] > 0) cov++;
      }
      if (cov > bestMixTri) bestMixTri = cov;
    }
    if (bestMixTri >= 7) { score += (bestMixTri - 5) * 0.95; if (bestMixTri >= 8) hints.push('mixedTripleChow'); }

    // 6. All Pungs (碰碰和 6) / Triplets
    let pungs = openMelds.filter(m => m.kind !== 'chi').length;
    let pairs = 0;
    for (let t = 0; t < 34; t++) {
      if (counts34[t] >= 3) pungs++;
      else if (counts34[t] === 2) pairs++;
    }
    if (pungs >= 3) { score += 2.6; hints.push('allPungs'); }
    else if (pungs + pairs >= 5) score += 1.0;

    // 7. Seven Pairs (七對 24)
    if (isMenqing && pairs >= 4) { score += 3.2 + (pairs - 4) * 1.1; hints.push('sevenPairs'); }

    // 8. All Simples (斷么 2)
    let termHon = 0;
    for (let t = 0; t < 34; t++) {
      if (all[t] > 0 && (t >= 27 || t % 9 === 0 || t % 9 === 8)) termHon += all[t];
    }
    if (termHon === 0) score += 1.4;

    // 9. Shape connectivity gentle tie-break (keep middle connectors early)
    let shape = 0;
    for (let t = 0; t < 27; t++) {
      if (counts34[t] <= 0) continue;
      const r = t % 9;
      shape += counts34[t] * ((r >= 2 && r <= 6) ? 0.05 : (r === 1 || r === 7) ? 0.025 : 0);
    }

    return { score: Number((score + shape).toFixed(2)), hints: hints.slice(0, 3) };
  }

  // ---- Project Actual Tenpai Fan & 8-Point Threshold Check ----
  function inspectTenpaiWaits(counts13, openMelds, vis, pubView) {
    const waits = C.getWaitsForCounts(counts13, openMelds.length);
    if (!waits.length) return null;
    const myFlowers = pubView.myFlowers ? pubView.myFlowers.length : 0;
    const roundWind = pubView.roundWind % 4;
    const seatWind = (pubView.seat - pubView.dealerSeat + 4) % 4;
    const minReq = pubView.rules.minFan;
    let legalWaits = 0, legalCopies = 0;
    let minFan = Infinity, maxFan = 0;
    const detail = [];
    const c = Int8Array.from(counts13);

    for (const wt of waits) {
      const rem = Math.max(0, 4 - vis[wt]);
      c[wt]++;
      // Check both Ron (conservative) and Zimo
      const scRon = C.scoreHand({
        handCounts: c,
        openMelds,
        winTile: wt,
        isZimo: false,
        isLastTile: vis[wt] >= 3,
        roundWind,
        seatWind,
        flowersCount: myFlowers,
        rules: pubView.rules
      });
      c[wt]--;
      const fanNoFl = scRon.valid ? scRon.fanNoFlower : 0;
      const meets = fanNoFl >= minReq;
      if (meets) { legalWaits++; legalCopies += rem; }
      if (fanNoFl < minFan) minFan = fanNoFl;
      if (fanNoFl > maxFan) maxFan = fanNoFl;
      detail.push({ tileType: wt, remaining: rem, fanNoFlower: fanNoFl, meetsMin: meets });
    }
    return {
      totalWaits: waits.length,
      legalWaits,
      legalCopies,
      minFan: minFan === Infinity ? 0 : minFan,
      maxFan,
      meetsMin: legalWaits > 0,
      detail
    };
  }

  // ---- Defense Risk Estimator (Genbutsu / Suji / Kabe / Dead Honors) ----
  function estimateDanger(tileType, pubView) {
    const vis = getVisibleCounts(pubView);
    const visCount = vis[tileType];
    const seat = pubView.seat;
    const tags = [];
    let maxOppDanger = 0;

    for (const pl of pubView.players) {
      if (pl.seat === seat) continue;
      const riverTypes = pl.discards.map(d => T.tileType(d.uid));
      const isGenbutsu = riverTypes.includes(tileType);
      const melds = pl.melds.length;
      const riverLen = pl.discards.length;

      let threat = 0.08;
      if (melds >= 3) threat = 0.72;
      else if (melds === 2) threat = 0.42;
      else if (riverLen >= 13) threat = 0.65;
      else if (riverLen >= 9) threat = 0.40;
      else if (riverLen >= 5) threat = 0.20;

      if (isGenbutsu) {
        if (!tags.includes('genbutsu')) tags.push('genbutsu');
        continue;
      }

      let base = 42;
      if (tileType >= 27) {
        if (visCount >= 4) { base = 1; if (!tags.includes('deadHonor')) tags.push('deadHonor'); }
        else if (visCount === 3) { base = 6; if (!tags.includes('deadHonor')) tags.push('deadHonor'); }
        else if (visCount === 2) base = 18;
        else if (visCount === 1) base = 36;
        else base = 52;
      } else {
        const r = tileType % 9;
        const bs = tileType - r;
        if (r === 0 || r === 8) base = 24;
        else if (r === 1 || r === 7) base = 34;
        else if (r === 2 || r === 6) base = 44;
        else base = 50;

        const sujiL = r >= 3 && riverTypes.includes(bs + r - 3);
        const sujiR = r <= 5 && riverTypes.includes(bs + r + 3);
        if ((r <= 2 && sujiR) || (r >= 6 && sujiL) || (sujiL && sujiR)) {
          base *= 0.42;
          if (!tags.includes('suji')) tags.push('suji');
        } else if (sujiL || sujiR) {
          base *= 0.72;
          if (!tags.includes('suji')) tags.push('suji');
        }

        let kabe = 0;
        if (r >= 1 && vis[bs + r - 1] >= 4) kabe++;
        if (r <= 7 && vis[bs + r + 1] >= 4) kabe++;
        if (kabe >= 2) { base *= 0.25; if (!tags.includes('kabe')) tags.push('kabe'); }
        else if (kabe === 1) { base *= 0.65; if (!tags.includes('kabe')) tags.push('kabe'); }
      }

      const d = Math.round(Math.min(100, base * (0.45 + threat * 1.15)));
      if (d > maxOppDanger) maxOppDanger = d;
    }

    const riskLevel = maxOppDanger <= 5 ? 'safe'
      : maxOppDanger <= 24 ? 'low'
      : maxOppDanger <= 50 ? 'mid' : 'high';
    return { score: maxOppDanger, level: riskLevel, tags };
  }

  // ---- Evaluate All Discard Candidates ("◎ 評估" + AI core) ----
  function evaluateHand(pubView, level) {
    const lv = Math.max(1, Math.min(6, Number(level) || 6));
    const me = pubView.players[pubView.seat];
    const vis = getVisibleCounts(pubView);
    const counts = C.countsFromUids(pubView.myHand || []);
    const openMelds = me.melds.length;
    const myShBefore = calculateShanten(counts, openMelds);

    let maxThreat = 0;
    for (const pl of pubView.players) {
      if (pl.seat === pubView.seat) continue;
      if (pl.melds.length >= 3) maxThreat = Math.max(maxThreat, 0.72);
      else if (pl.melds.length === 2) maxThreat = Math.max(maxThreat, 0.42);
      else if (pl.discards.length >= 13) maxThreat = Math.max(maxThreat, 0.65);
    }

    const candidates = [];
    const seen = new Set();
    const myHand = pubView.myHand;

    for (const uid of myHand) {
      const t = T.tileType(uid);
      if (seen.has(t)) continue;
      seen.add(t);
      const sampleUid = (pubView.lastDrawnUid != null && T.tileType(pubView.lastDrawnUid) === t && myHand.includes(pubView.lastDrawnUid))
        ? pubView.lastDrawnUid : uid;

      counts[t]--;
      const uk = calculateUkeire(counts, openMelds, vis);
      const fanPot = estimateMcrFanPotential(counts, pubView);
      const danger = estimateDanger(t, pubView);
      const tenpaiInfo = uk.shanten === 0 ? inspectTenpaiWaits(counts, me.melds, vis, pubView) : null;
      counts[t]++;

      // Speed-first MCR core + gentle fan guidance + exact tenpai 8-pt gate + MCR-calibrated defense
      const shPenalty = uk.shanten * 1000;
      const ukeireGain = uk.count * (lv >= 3 ? 18 : 8);
      const fanGain = lv >= 6 ? fanPot.score * 4.2 : (lv >= 4 ? fanPot.score * 2.8 : 0);

      // Exact 8-point tenpai gate bonus (MCR superpower L3 lacks!)
      let minFanBonus = 0;
      if (tenpaiInfo && pubView.rules.minFan > 0 && lv >= 4) {
        if (tenpaiInfo.meetsMin) {
          minFanBonus = (lv >= 6 ? 420 : 180) + tenpaiInfo.legalCopies * 20 + Math.min(24, tenpaiInfo.maxFan) * 4;
        } else {
          minFanBonus = lv >= 6 ? -180 : -60;
        }
      }

      // 1-step follow-up for L6 (prefers shapes leading to rich multi-sided waits)
      let nextQual = 0;
      if (lv >= 6 && uk.shanten === 1 && uk.count > 0) {
        for (const w of uk.kinds) {
          const wt = w.tileType;
          if (wt < 27) {
            const wr = wt % 9;
            nextQual += (wr >= 2 && wr <= 6 ? 1.5 : 0.7) * w.remaining;
          } else {
            nextQual += 0.45 * w.remaining;
          }
        }
      }

      // In MCR, innocent bystanders still pay base 8 on Ron, so only penalize high danger proportionally
      const activeThreat = Math.max(0, maxThreat - 0.36);
      const dangerWeight = lv >= 6
        ? (uk.shanten === 0 ? 0.12 : uk.shanten === 1 ? 0.45 : 1.15) * (activeThreat * 1.4)
        : lv >= 5
          ? (uk.shanten === 0 ? 0.1 : uk.shanten === 1 ? 0.35 : 0.9) * (activeThreat * 1.1)
          : 0;
      const dangerPenalty = danger.score * dangerWeight;

      const isValHonor = t >= 31 || t === 27 + (pubView.roundWind % 4) || t === 27 + ((pubView.seat - pubView.dealerSeat + 4) % 4);
      const flexBonus = (lv >= 6)
        ? (t >= 27 ? (isValHonor ? 0.3 : 3.6) : (t % 9 === 0 || t % 9 === 8 ? 1.8 : (t % 9 === 1 || t % 9 === 7 ? 0.5 : 0)))
        : (lv >= 5 && t >= 27 && !isValHonor ? 1.5 : 0);

      let ev = -shPenalty + ukeireGain + fanGain + minFanBonus + flexBonus + nextQual * 0.65 - dangerPenalty;
      let advice = 'balance';
      if (maxThreat >= 0.72 && uk.shanten >= 3 && danger.level === 'safe') {
        advice = 'fold';
        if (lv >= 5) ev += 220;
      } else if (uk.shanten === 0 && tenpaiInfo && tenpaiInfo.meetsMin) {
        advice = 'push';
      } else if (maxThreat >= 0.72 && uk.shanten >= 2 && danger.level === 'high') {
        advice = 'fold';
      } else if (uk.shanten <= 1 && danger.level !== 'high') {
        advice = 'push';
      }

      candidates.push({
        tileType: t,
        sampleUid,
        legal: true,
        shanten: uk.shanten,
        ukeireKinds: uk.kinds.length,
        ukeireCount: uk.count,
        waits: uk.kinds,
        fanPotential: fanPot.score,
        fanHints: fanPot.hints,
        projectedMinFan: tenpaiInfo ? tenpaiInfo.minFan : null,
        projectedMaxFan: tenpaiInfo ? tenpaiInfo.maxFan : null,
        meetsMinFan: tenpaiInfo ? tenpaiInfo.meetsMin : null,
        riskScore: danger.score,
        riskLevel: danger.level,
        riskTags: danger.tags,
        advice,
        ev: Number(ev.toFixed(1))
      });
    }

    candidates.sort((a, b) => b.ev - a.ev);
    return {
      shanten: myShBefore,
      maxThreat: Number(maxThreat.toFixed(2)),
      posture: (maxThreat >= 0.72 && myShBefore >= 2) ? 'fold' : (myShBefore <= 0 ? 'push' : 'balance'),
      candidates
    };
  }

  function pickDiscard(pubView, level, rng) {
    const lv = Math.max(1, Math.min(6, Number(level) || 3));
    const r = rng || Math.random;
    const ev = evaluateHand(pubView, lv);
    const legal = ev.candidates;
    if (!legal.length) return pubView.myHand[0];
    if (lv === 1) {
      if (r() < 0.55) return legal[Math.floor(r() * legal.length)].sampleUid;
      const top = legal.slice(0, Math.min(4, legal.length));
      return top[Math.floor(r() * top.length)].sampleUid;
    }
    if (lv === 2) {
      if (r() < 0.25) {
        const top = legal.slice(0, Math.min(3, legal.length));
        return top[Math.floor(r() * top.length)].sampleUid;
      }
      return legal[0].sampleUid;
    }
    if (lv === 3) {
      const pure = legal.slice().sort((a, b) => (a.shanten - b.shanten) || (b.ukeireCount - a.ukeireCount));
      return pure[0].sampleUid;
    }
    return legal[0].sampleUid;
  }

  function chooseSelfAction(pubView, selfActions, level, rng) {
    const lv = Math.max(1, Math.min(6, Number(level) || 3));
    const r = rng || Math.random;
    const zimo = selfActions.find(a => a.type === 'zimo');
    if (zimo) return zimo;

    const kongAct = selfActions.find(a => a.type === 'ankan' || a.type === 'kakan');
    if (kongAct) {
      const counts = C.countsFromUids(pubView.myHand);
      const mySh = calculateShanten(counts, pubView.players[pubView.seat].melds.length);
      if (lv <= 2) {
        if (r() < 0.65) return kongAct;
      } else if (lv >= 4) {
        const oppThreat = pubView.players.some(pl => pl.seat !== pubView.seat && pl.melds.length >= 3);
        if (oppThreat && kongAct.type === 'kakan') return null;
        const nextC = Int8Array.from(counts);
        if (kongAct.type === 'ankan') nextC[kongAct.tileType] = 0;
        else nextC[kongAct.tileType] -= 1;
        const nextSh = calculateShanten(nextC, pubView.players[pubView.seat].melds.length + 1);
        if (nextSh <= mySh) return kongAct;
      } else {
        return kongAct;
      }
    }
    return null;
  }

  function chooseClaim(pubView, legalClaims, level, rng) {
    const lv = Math.max(1, Math.min(6, Number(level) || 3));
    const r = rng || Math.random;
    const hu = legalClaims.find(c => c.type === 'hu');
    if (hu) return hu; // Always take legal 8-fan Ron!

    if (lv === 1) {
      if (r() < 0.42 && legalClaims.length) return legalClaims[Math.floor(r() * legalClaims.length)];
      return { type: 'pass' };
    }

    const me = pubView.players[pubView.seat];
    const counts = C.countsFromUids(pubView.myHand);
    const vis = getVisibleCounts(pubView);
    const openBefore = me.melds.length;
    const isMenqing = me.melds.every(m => m.kind === 'ankan');
    const shBefore = calculateShanten(counts, openBefore);
    const roundWindT = 27 + (pubView.roundWind % 4);
    const seatWindT = 27 + ((pubView.seat - pubView.dealerSeat + 4) % 4);
    const oppThreat = pubView.players.some(pl => pl.seat !== pubView.seat && pl.melds.length >= 3);

    // L5/L6 MCR Strict Calling Discipline:
    // Keep hand concealed for 不求人(4)/門前清(2)/七對(24)/全不靠(12) & high-fan pivots!
    // Only open on value-honor pongs or when a chi/pong locks DIRECTLY into a LEGAL >= minFan tenpai.
    if (lv >= 5) {
      for (const cl of legalClaims) {
        if (cl.type === 'pong' && (cl.tileType >= 31 || cl.tileType === roundWindT || cl.tileType === seatWindT)) {
          return cl;
        }
      }
      if (lv >= 6) {
        let bestTenpaiClaim = null;
        let bestTenpaiScore = -1;
        for (const cl of legalClaims) {
          if (cl.type !== 'chi' && cl.type !== 'pong') continue;
          const nc = Int8Array.from(counts);
          if (cl.type === 'pong') nc[cl.tileType] -= 2;
          else cl.useUids.forEach(u => { nc[T.tileType(u)]--; });
          const sh1 = calculateShanten(nc, openBefore + 1);
          if (sh1 === 0 && shBefore > 0) {
            const meld = cl.type === 'chi' ? { kind: 'chi', tile: Math.min(...cl.combo) } : { kind: 'pong', tile: cl.tileType };
            const ti = inspectTenpaiWaits(nc, [...me.melds, meld], vis, pubView);
            if (ti && ti.meetsMin) {
              const sc = ti.legalCopies * 10 + Math.min(24, ti.maxFan);
              if (sc > bestTenpaiScore) { bestTenpaiScore = sc; bestTenpaiClaim = cl; }
            }
          }
        }
        if (bestTenpaiClaim) return bestTenpaiClaim;
      }
      return { type: 'pass' };
    }

    let bestClaim = { type: 'pass' };
    let bestGain = 0;

    for (const cl of legalClaims) {
      if (cl.type === 'pass') continue;
      const nextC = Int8Array.from(counts);
      if (cl.type === 'kong') {
        nextC[cl.tileType] -= 3;
        if (oppThreat && lv >= 5) continue;
      } else if (cl.type === 'pong') {
        nextC[cl.tileType] -= 2;
      } else if (cl.type === 'chi') {
        for (const u of cl.useUids) nextC[T.tileType(u)]--;
      } else continue;

      const shAfter = calculateShanten(nextC, openBefore + 1);
      const isValHonor = cl.tileType >= 31 || cl.tileType === roundWindT || cl.tileType === seatWindT;
      let gain = (shBefore - shAfter) * 100;

      // MCR critical nuance: keep speed when opening toward viable 8-pt hands,
      // reject only dead sub-8 tenpai or wasteful open calls when concealed fan is strong.
      if (lv >= 4) {
        if (isValHonor && cl.type === 'pong') gain += 95;
        else if (isMenqing && pubView.rules.minFan >= 8 && shAfter >= 2) {
          const pot = estimateMcrFanPotential(nextC, pubView);
          if (pot.score < 1.2) gain -= 60;
        }
        if (cl.type === 'chi' && shAfter <= 0 && !oppThreat) {
          const ti = inspectTenpaiWaits(nextC, [...me.melds, { kind: 'chi', tile: Math.min(...cl.combo) }], vis, pubView);
          if (ti && !ti.meetsMin) gain -= 110;
          else if (ti && ti.meetsMin) gain += 55 + Math.min(20, ti.maxFan);
        }
      }
      if (cl.type === 'kong') gain += 30;
      if (shAfter < shBefore && !oppThreat) gain += 15;

      if (lv === 2 && r() < 0.25 && shAfter <= shBefore) return cl;
      if (gain > bestGain) { bestGain = gain; bestClaim = cl; }
    }
    return bestClaim;
  }

  const api = {
    makePublicView,
    getVisibleCounts,
    calculateStandardShanten,
    calculateSevenPairsShanten,
    calculateThirteenOrphansShanten,
    calculateKnittedHonorsShanten,
    calculateKnittedStraightShanten,
    calculateShanten,
    calculateUkeire,
    estimateMcrFanPotential,
    inspectTenpaiWaits,
    estimateDanger,
    evaluateHand,
    pickDiscard,
    chooseSelfAction,
    chooseClaim
  };

  root.McrmjAI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
