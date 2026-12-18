// Approximate expected-putts-by-distance baseline, bucketed since a player
// can only eyeball first-putt distance (see the "1st Putt" column in
// HoleTable). Rough published PGA Tour-average figures. SG:Putting compares
// actual putts against this, so it's a "vs. tour average" number -- useful
// for tracking a player's trend and comparing teammates against each other,
// not literal parity with tour pros (high schoolers will run negative here,
// and that's expected).
const EXPECTED_PUTTS_BY_BUCKET = {
  '0-3': 1.02,
  '3-10': 1.3,
  '10-20': 1.5,
  '20-30': 1.75,
  '30-50': 1.95,
  '50+': 2.15
};

// Approximate expected-strokes-to-hole-out by distance (yards), a scratch-
// golfer baseline curve used for SG:OTT. We don't track exact yardages or
// tee-shot outcomes (just fairway hit/miss), so this is a rough model, not
// tour ShotLink data -- linear interpolation between the listed points.
const EXPECTED_STROKES_BY_YARDS = [
  [0, 0], [10, 1.0], [20, 1.4], [30, 1.6], [40, 1.7], [50, 1.8], [60, 1.9],
  [80, 2.1], [100, 2.4], [120, 2.5], [150, 2.8], [175, 2.9], [200, 3.0],
  [225, 3.2], [250, 3.5], [275, 3.6], [300, 3.8], [325, 3.9], [350, 4.0],
  [375, 4.1], [400, 4.2], [425, 4.3], [450, 4.4], [475, 4.5], [500, 4.6],
  [525, 4.7], [550, 4.8]
];

// Typical hole yardage by par, used for SG:OTT when a course doesn't have
// real per-tee yardages on file (see courses.js -- a `tees[].yardages`
// array, one entry per hole, is picked up automatically if a course ever
// gets one; today none do, so every course falls back to this).
const TYPICAL_YARDAGE_BY_PAR = { 3: 155, 4: 380, 5: 510 };

// Assumed typical drive distance (yards) by whether the tee shot found the
// fairway. There's no real distance-remaining data, so SG:OTT models it
// from this plus hole yardage -- a rough estimate, not a measurement.
const DRIVE_DISTANCE_BY_LIE = { hit: 200, miss: 165 };

// Pure functions for turning raw hole-score rows into the stats coaches
// care about. Shared between player.html (personal stats) and admin.html
// (roster + per-player stats), so all the math lives in exactly one place.
const Stats = {
  classifyHole(par, score) {
    const diff = score - par;
    if (diff <= -2) return 'eagle';
    if (diff === -1) return 'birdie';
    if (diff === 0) return 'par';
    if (diff === 1) return 'bogey';
    if (diff === 2) return 'double';
    return 'worse';
  },

  groupBy(rows, key) {
    const out = {};
    rows.forEach((r) => {
      const k = r[key];
      (out[k] = out[k] || []).push(r);
    });
    return out;
  },

  // Zero is a recorded result. Missing, negative and invalid counts are unknown.
  recorded(value, max = Infinity) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n <= max;
  },

  fairwayOpportunity(hole) {
    return [4, 5].includes(Number(hole.Par)) &&
      ['Y', 'N', 'L', 'R', 'LONG', 'SHORT'].includes(hole.FairwayHit);
  },

  // holeRows: array of {Par, Score, FairwayHit, GIR, Putts, Penalties}
  aggregateHoles(holeRows) {
    const agg = {
      holesPlayed: 0,
      totalStrokes: 0,
      eagles: 0,
      birdies: 0,
      pars: 0,
      bogeys: 0,
      doubles: 0,
      worse: 0,
      fairwaysHit: 0,
      fairwaysAttempted: 0,
      girHit: 0,
      girCounted: 0,
      totalPutts: 0,
      puttsCounted: 0,
      totalPenalties: 0,
      penaltiesCounted: 0,
      sgPuttingSum: 0,
      sgPuttingHoles: 0
    };
    const bucket = { eagle: 'eagles', birdie: 'birdies', par: 'pars', bogey: 'bogeys', double: 'doubles', worse: 'worse' };

    holeRows.forEach((h) => {
      const par = Number(h.Par);
      const score = Number(h.Score);
      if (!par || !score) return;
      agg.holesPlayed++;
      agg.totalStrokes += score;
      agg[bucket[Stats.classifyHole(par, score)]]++;

      if (Stats.fairwayOpportunity(h)) {
        agg.fairwaysAttempted++;
        if (h.FairwayHit === 'Y') agg.fairwaysHit++;
      }
      if (h.GIR === 'Y' || h.GIR === 'N') {
        agg.girCounted++;
        if (h.GIR === 'Y') agg.girHit++;
      }
      if (Stats.recorded(h.Penalties)) {
        agg.totalPenalties += Number(h.Penalties);
        agg.penaltiesCounted++;
      }
      if (!Stats.recorded(h.Putts)) return;
      agg.totalPutts += Number(h.Putts);
      agg.puttsCounted++;

      const expectedPutts = EXPECTED_PUTTS_BY_BUCKET[h.PuttDistance];
      if (expectedPutts != null) {
        agg.sgPuttingSum += expectedPutts - Number(h.Putts);
        agg.sgPuttingHoles++;
      }
    });

    return agg;
  },

  // Adds derived rates/averages on top of aggregateHoles() output.
  withRates(agg) {
    return Object.assign({}, agg, {
      fairwayPct: agg.fairwaysAttempted ? agg.fairwaysHit / agg.fairwaysAttempted : null,
      girPct: agg.girCounted ? agg.girHit / agg.girCounted : null,
      puttingAvgPerHole: agg.puttsCounted ? agg.totalPutts / agg.puttsCounted : null,
      puttingAvgPer18: agg.puttsCounted ? (agg.totalPutts / agg.puttsCounted) * 18 : null,
      penaltiesPer18: agg.penaltiesCounted ? agg.totalPenalties * 18 / agg.penaltiesCounted : null,
      scoringAvgPerHole: agg.holesPlayed ? agg.totalStrokes / agg.holesPlayed : null,
      scoringAvgPer18: agg.holesPlayed ? (agg.totalStrokes / agg.holesPlayed) * 18 : null,
      sgPuttingPerHole: agg.sgPuttingHoles ? agg.sgPuttingSum / agg.sgPuttingHoles : null,
      sgPuttingPer18: agg.sgPuttingHoles ? (agg.sgPuttingSum / agg.sgPuttingHoles) * 18 : null
    });
  },

  roundTotal(holeRows) {
    return holeRows.reduce((sum, h) => sum + (Number(h.Score) || 0), 0);
  },

  // Imported rounds may still have string booleans.
  isTournamentRound(round) {
    return round.IsTournament === true || round.IsTournament === 'TRUE' || round.IsTournament === 'true';
  },

  isSummaryRound(round) {
    return round.EntryMode === 'summary';
  },

  // HolesPlayed is stored as "18", "9F", or "9B" (the front/back distinction
  // only matters for rendering the hole-by-hole table) -- this just wants
  // the count.
  holesCountFor(round) {
    return Number(round.HolesPlayed === '9F' || round.HolesPlayed === '9B' ? 9 : round.HolesPlayed) || 0;
  },

  // The score and par for one round regardless of how it was entered --
  // from its hole rows for a normal round, from the typed totals for a
  // summary-only one.
  roundScoreAndPar(round, holeRows) {
    if (Stats.isSummaryRound(round)) {
      return {
        score: round.SummaryScore === '' || round.SummaryScore == null ? null : Number(round.SummaryScore),
        par: round.SummaryPar === '' || round.SummaryPar == null ? null : Number(round.SummaryPar)
      };
    }
    const score = Stats.roundTotal(holeRows);
    const par = holeRows.reduce((s, h) => s + (Number(h.Par) || 0), 0);
    return { score, par: par || null };
  },

  // A partial putting total would look like an unusually good whole round.
  roundPutts(round, holeRows) {
    if (Stats.isSummaryRound(round)) {
      return Stats.recorded(round.SummaryPutts) ? Number(round.SummaryPutts) : null;
    }
    if (holeRows.length !== Stats.holesCountFor(round) || !holeRows.every(h => Stats.recorded(h.Putts))) return null;
    return holeRows.reduce((sum, h) => sum + Number(h.Putts), 0);
  },

  // Combine summary totals and individual holes using the same denominators
  // as the leaderboard. A partial fairway pair contributes neither count.
  aggregateRounds(rounds, holesByRound) {
    const holeByHoleRounds = rounds.filter((r) => !Stats.isSummaryRound(r));
    const summaryRounds = rounds.filter(Stats.isSummaryRound);
    const agg = Stats.aggregateHoles(holeByHoleRounds.flatMap((r) => holesByRound[r.RoundID] || []));

    summaryRounds.forEach((r) => {
      const holes = Stats.holesCountFor(r);
      const num = v => Stats.recorded(v) ? Number(v) : 0;
      agg.holesPlayed += holes;
      agg.totalStrokes += num(r.SummaryScore);
      const attempts = num(r.SummaryFairwaysAttempted);
      if (attempts > 0 && attempts <= holes && Stats.recorded(r.SummaryFairwaysHit, attempts)) {
        agg.fairwaysAttempted += attempts;
        agg.fairwaysHit += Number(r.SummaryFairwaysHit);
      }
      if (Stats.recorded(r.SummaryGIR, holes)) {
        agg.girHit += Number(r.SummaryGIR);
        agg.girCounted += holes;
      }
      if (Stats.recorded(r.SummaryPutts)) {
        agg.totalPutts += Number(r.SummaryPutts);
        agg.puttsCounted += holes;
      }
      if (Stats.recorded(r.SummaryPenalties)) {
        agg.totalPenalties += Number(r.SummaryPenalties);
        agg.penaltiesCounted += holes;
      }
      agg.eagles += num(r.SummaryEagles);
      agg.birdies += num(r.SummaryBirdies);
      agg.pars += num(r.SummaryPars);
      agg.bogeys += num(r.SummaryBogeys);
      agg.doubles += num(r.SummaryDoubles);
      agg.worse += num(r.SummaryWorse);
    });

    return agg;
  },

  // Linear interpolation over EXPECTED_STROKES_BY_YARDS -- the scratch-
  // golfer baseline used by SG:OTT. Clamped at both ends of the table.
  expectedStrokesFromDistance(yards) {
    const table = EXPECTED_STROKES_BY_YARDS;
    if (yards <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const [y0, s0] = table[i - 1];
      const [y1, s1] = table[i];
      if (yards <= y1) return s0 + (s1 - s0) * (yards - y0) / (y1 - y0);
    }
    return table[table.length - 1][1];
  },

  // A hole's tee yardage for SG:OTT -- real per-tee yardage if the course
  // has one on file (courses.js), otherwise a typical distance for that par.
  holeYardage(hole, par, courseData, teeName) {
    if (courseData && courseData.tees && teeName) {
      const tee = courseData.tees.find((t) => t.name === teeName);
      if (tee && tee.yardages && tee.yardages[hole - 1] != null) return tee.yardages[hole - 1];
    }
    return TYPICAL_YARDAGE_BY_PAR[par] || TYPICAL_YARDAGE_BY_PAR[4];
  },

  /**
   * SG: Off the Tee for one round -- par 4/5 holes only (a par-3 tee shot is
   * an approach shot, not "off the tee", and we don't track it separately).
   * Needs each hole's Par and FairwayHit; models distance remaining after
   * the tee shot from an assumed drive distance rather than a measurement.
   * `findCourse(name)` should return the matching courses.js entry or null.
   */
  sgOffTeeForRound(round, holeRows, findCourse) {
    const courseData = findCourse ? findCourse(round.Course) : null;
    let sum = 0;
    let count = 0;
    holeRows.forEach((h) => {
      const par = Number(h.Par);
      if (!Stats.fairwayOpportunity(h)) return;
      const teeYards = Stats.holeYardage(Number(h.Hole), par, courseData, round.Tees);
      const drive = h.FairwayHit === 'Y' ? DRIVE_DISTANCE_BY_LIE.hit : DRIVE_DISTANCE_BY_LIE.miss;
      const remaining = Math.max(teeYards - drive, 20);
      sum += Stats.expectedStrokesFromDistance(teeYards) - Stats.expectedStrokesFromDistance(remaining) - 1;
      count++;
    });
    return { sum, count };
  },

  // Aggregates SG:OTT across every hole-by-hole round (summary rounds have
  // no per-hole fairway data to work from, so they contribute nothing).
  aggregateOffTee(rounds, holesByRound, findCourse) {
    let sum = 0;
    let count = 0;
    rounds.filter((r) => !Stats.isSummaryRound(r)).forEach((r) => {
      const holeResult = Stats.sgOffTeeForRound(r, holesByRound[r.RoundID] || [], findCourse);
      sum += holeResult.sum;
      count += holeResult.count;
    });
    return {
      sgOffTeePerHole: count ? sum / count : null,
      sgOffTeePer18: count ? (sum / count) * 18 : null
    };
  },

  // Standard USGA-style score differential: how a round compares to scratch
  // once the tee's difficulty is normalized out. Needs a course rating and
  // slope rating for the tee played -- null if either is missing (e.g. an
  // "Other" course entered without them).
  //
  // Course Rating is always the 18-hole figure, so a shorter round (9 holes,
  // or an 18 cut short) is compared against the matching share of it, then
  // scaled back up to an 18-hole-equivalent differential -- otherwise a 45
  // on the front nine reads as ~27 under a 72 rating. Scaling up keeps 9-
  // and 18-hole rounds on the same footing for Avg Differential.
  scoreDifferential(round, holeRows) {
    const rating = round.CourseRating === '' || round.CourseRating == null ? null : Number(round.CourseRating);
    const slope = round.SlopeRating === '' || round.SlopeRating == null ? null : Number(round.SlopeRating);
    if (rating == null || !slope) return null;
    const { score } = Stats.roundScoreAndPar(round, holeRows);
    if (score == null) return null;
    const holes = Stats.isSummaryRound(round)
      ? Stats.holesCountFor(round)
      : holeRows.filter((h) => Number(h.Par) && Number(h.Score)).length;
    if (!holes) return null;
    return (113 / slope) * (score - rating * holes / 18) * (18 / holes);
  },

  // Average score differential across rounds, tournament-weighted the same
  // way scoring average is. Rounds missing a rating/slope are excluded
  // entirely (not treated as 0).
  averageDifferential(rounds, holesByRound) {
    let weightedSum = 0;
    let weightedCount = 0;
    rounds.forEach((r) => {
      const diff = Stats.scoreDifferential(r, holesByRound[r.RoundID] || []);
      if (diff == null) return;
      const weight = Stats.isTournamentRound(r) ? 2 : 1;
      weightedSum += diff * weight;
      weightedCount += weight;
    });
    return weightedCount ? weightedSum / weightedCount : null;
  },

  /**
   * Recomputes scoring average so tournament rounds count double, leaving
   * every other stat on `agg` (fairway%, GIR%, putting, birdie/bogey counts,
   * etc.) untouched -- only "average scoring" is meant to be weighted.
   * `holesByRound` is Stats.groupBy(holeScores, 'RoundID'). Handles a mix of
   * hole-by-hole and summary-only rounds.
   */
  applyTournamentWeighting(agg, rounds, holesByRound) {
    let weightedStrokes = 0;
    let weightedHoles = 0;
    rounds.forEach((r) => {
      const weight = Stats.isTournamentRound(r) ? 2 : 1;
      const { score } = Stats.roundScoreAndPar(r, holesByRound[r.RoundID] || []);
      const holeCount = Stats.isSummaryRound(r)
        ? Stats.holesCountFor(r)
        : (holesByRound[r.RoundID] || []).filter((h) => Number(h.Par) && Number(h.Score)).length;
      weightedStrokes += (score || 0) * weight;
      weightedHoles += holeCount * weight;
    });
    return Object.assign({}, agg, {
      scoringAvgPerHole: weightedHoles ? weightedStrokes / weightedHoles : null,
      scoringAvgPer18: weightedHoles ? (weightedStrokes / weightedHoles) * 18 : null
    });
  },

  fmtPct(v) {
    return v == null ? '—' : Math.round(v * 100) + '%';
  },

  fmtAvg(v) {
    return v == null ? '—' : v.toFixed(1);
  },

  fmtDiff(v) {
    if (v == null) return '—';
    return (v > 0 ? '+' : '') + v.toFixed(1);
  }
};
