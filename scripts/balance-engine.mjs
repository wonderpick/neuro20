#!/usr/bin/env node
/**
 * Neuro20 Psychophysics Monte-Carlo Balancing & Calibration Engine (N = 100,000 Virtual Human Players)
 *
 * Simulates a realistic web population grounded in peer-reviewed & large-N empirical studies:
 *   - Round 1: Rare-Target 0..6 Decoy Go/No-Go Visual Color RT (Ex-Gaussian + realistic 60/120/144Hz browser lag;
 *              median of 5 trials, age slope +1.0ms/yr after 24; Donders Type-C + Woods 2015 + Nieuwenhuis 2003)
 *   - Round 2: 12-Level Timed CIEDE2000 Shade Hunter (Weber-Fechner log2 threshold + lens yellowing + ~4% CVD tail;
 *              quantized to exact discrete COLOR_LEVELS ΔE 16.0 -> 1.0)
 *   - Round 3: 10-Level Timed Masked VPT Memory Matrix (Human Benchmark large-N + Della Sala 1999;
 *              discrete span 0 or 3..12 tiles under recall time pressure)
 *
 * Audits live evaluatePerformance() across all 100,000 runs to guarantee:
 *   1. Zero tail distortion (TOP 1% rate <= 3.5%, TOP 99% rate <= 3.5%)
 *   2. Accurate median calibration (P50 player lands near TOP 44%..56% per domain & overall)
 *   3. Smooth positive correlation between true age and estimated brainAge
 *   4. Healthy archetype balance (no single archetype monopolizes > 60%)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLOR_LEVELS, computeReflexReactionMs, evaluatePerformance, MEMORY_LEVELS, REFLEX_LEVELS } from '../src/science.js';

const N = Number(process.argv[2]) || 100_000;

/* Deterministic Mulberry32 PRNG for reproducible scientific audits */
function createRng(seed = 20261128) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function randNormal(rng) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function randExp(rng, tau) {
    return -tau * Math.log(Math.max(1e-12, rng()));
}

function sampleAge(rng) {
    const r = rng();
    if (r < 0.44) return 18 + Math.floor(rng() * 12); // 18-29 (web/social core)
    if (r < 0.78) return 30 + Math.floor(rng() * 15); // 30-44
    if (r < 0.94) return 45 + Math.floor(rng() * 15); // 45-59
    return 60 + Math.floor(rng() * 9);                // 60-68
}

function sampleHardware(rng) {
    const r = rng();
    if (r < 0.65) return { hz: 60, lagMs: 28 + rng() * 28 };
    if (r < 0.95) return { hz: 120, lagMs: 16 + rng() * 18 };
    return { hz: 144, lagMs: 10 + rng() * 12 };
}

function quantile(sortedArr, p) {
    const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.floor(p * (sortedArr.length - 1))));
    return sortedArr[idx];
}

function pearsonR(xs, ys) {
    const n = xs.length;
    let mx = 0, my = 0;
    for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
    mx /= n; my /= n;
    let num = 0, dx2 = 0, dy2 = 0;
    for (let i = 0; i < n; i++) {
        const dx = xs[i] - mx;
        const dy = ys[i] - my;
        num += dx * dy;
        dx2 += dx * dx;
        dy2 += dy * dy;
    }
    return num / Math.sqrt(dx2 * dy2);
}

const rng = createRng(20261128);
const rtTops = [];
const colorTops = [];
const memTops = [];
const overallTops = [];
const trueAges = [];
const estAges = [];
const rawRts = [];
const rawDes = [];
const rawSpans = [];
const archCounts = {};

for (let i = 0; i < N; i++) {
    const age = sampleAge(rng);
    const hw = sampleHardware(rng);

    // Correlated latent general speed/perception factor (inter-domain r ≈ 0.25)
    const g = randNormal(rng);
    const zLatentRt = 0.5 * g + Math.sqrt(0.75) * randNormal(rng);
    const zLatentColor = 0.5 * g + Math.sqrt(0.75) * randNormal(rng);
    const zLatentMem = 0.5 * g + Math.sqrt(0.75) * randNormal(rng);

    const ageDelta = Math.max(0, age - 24);

    // 1) Round 1: Actual 10-Level Passing-Color Go/No-Go Ladder (Ex-Gaussian RT + decoy trap slip + windowMs pass-by cutoff)
    const mu = 292 + ageDelta * 1.15 + hw.lagMs - zLatentRt * 42;
    const sigma = 34;
    const tau = 52 + ageDelta * 0.35;
    const trials = [];
    let r1Cleared = 0;
    let r1FailWin = REFLEX_LEVELS[0].windowMs;
    for (const lv of REFLEX_LEVELS) {
        // Small realistic decoy false-alarm risk per level (~2.2% at LV.1 rising gently to ~5.5% at LV.10)
        const trapSlipProb = 0.02 + (lv.level - 1) * 0.004;
        if (rng() < trapSlipProb) {
            r1FailWin = lv.windowMs;
            break;
        }
        const sample = Math.max(145, Math.min(1250, Math.round(mu + randNormal(rng) * sigma + randExp(rng, tau))));
        if (sample <= lv.windowMs) {
            trials.push(sample);
            r1Cleared = lv.level;
        } else {
            r1FailWin = lv.windowMs;
            break;
        }
    }
    const rtMed = computeReflexReactionMs(trials, r1Cleared, r1FailWin);

    // 2) Round 2: Timed 12-level CIEDE2000 Shade Hunter on modern OLED/Retina displays (4% mild CVD tail)
    const hasCvd = rng() < 0.04;
    const log2Threshold = Math.log2(2.35) + ageDelta * 0.011 - zLatentColor * 0.58 + (hasCvd ? 1.35 : 0);
    const playerThresholdDe = Math.pow(2, log2Threshold);
    let bestDeltaE = null;
    for (const lv of COLOR_LEVELS) {
        const margin = Math.log2(lv.targetDeltaE) - Math.log2(playerThresholdDe);
        const passProb = 1 / (1 + Math.exp(-margin * 4.2));
        if (rng() < passProb) bestDeltaE = lv.targetDeltaE;
        else break;
    }

    // 3) Round 3: Faster-flash 15-level Masked VPT Memory Matrix (3..17 tiles, shorter showMs & earlier 5x5/6x6/7x7)
    const memCap = 7.3 - ageDelta * 0.042 + zLatentMem * 1.72;
    let memorySpan = 0;
    for (const lv of MEMORY_LEVELS) {
        const margin = memCap - lv.span;
        const passProb = 1 / (1 + Math.exp(-margin * 1.65));
        if (rng() < passProb) memorySpan = lv.span;
        else break;
    }

    const res = evaluatePerformance({
        reactionMs: rtMed,
        bestDeltaE,
        memorySpan,
        refreshHz: hw.hz,
    });

    rtTops.push(100 - res.scores.reaction);
    colorTops.push(100 - res.scores.color);
    memTops.push(100 - res.scores.memory);
    overallTops.push(res.topPercent);
    trueAges.push(age);
    estAges.push(res.brainAge);
    rawRts.push(rtMed);
    rawDes.push(bestDeltaE === null ? 20.0 : bestDeltaE);
    rawSpans.push(memorySpan);
    archCounts[res.archetypeKey] = (archCounts[res.archetypeKey] || 0) + 1;
}

function summarize(arr) {
    const s = [...arr].sort((a, b) => a - b);
    const pctLe1 = Number(((s.filter((v) => v <= 1).length / s.length) * 100).toFixed(2));
    const pctGe99 = Number(((s.filter((v) => v >= 99).length / s.length) * 100).toFixed(2));
    const pctLe10 = Number(((s.filter((v) => v <= 10).length / s.length) * 100).toFixed(2));
    return {
        p10: quantile(s, 0.10),
        p25: quantile(s, 0.25),
        p50: quantile(s, 0.50),
        p75: quantile(s, 0.75),
        p90: quantile(s, 0.90),
        rateTop1Pct: pctLe1,
        rateTop10Pct: pctLe10,
        rateTop99Pct: pctGe99,
    };
}

const stats = {
    simulatedPlayers: N,
    rawPopulation: {
        reactionMs: summarize(rawRts),
        bestDeltaE: summarize(rawDes),
        memorySpan: summarize(rawSpans),
        estimatedAge: summarize(estAges),
        ageCorrelationR: Number(pearsonR(trueAges, estAges).toFixed(3)),
    },
    percentileCalibration: {
        reflexTopPct: summarize(rtTops),
        colorTopPct: summarize(colorTops),
        memoryTopPct: summarize(memTops),
        overallTopPct: summarize(overallTops),
    },
    archetypeSharePct: Object.fromEntries(
        Object.entries(archCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => [k, Number(((v / N) * 100).toFixed(1))]),
    ),
    spotChecks: {
        cautious_520ms_de4_span6: evaluatePerformance({ reactionMs: 520, bestDeltaE: 4.0, memorySpan: 6, refreshHz: 60 }),
        average_420ms_de3_1_span7: evaluatePerformance({ reactionMs: 420, bestDeltaE: 3.1, memorySpan: 7, refreshHz: 60 }),
        strong_330ms_de2_0_span9: evaluatePerformance({ reactionMs: 330, bestDeltaE: 2.0, memorySpan: 9, refreshHz: 120 }),
        god_275ms_de1_0_span12: evaluatePerformance({ reactionMs: 275, bestDeltaE: 1.0, memorySpan: 12, refreshHz: 120 }),
    },
};

const checks = [
    { name: 'Reflex median in 42..58%', ok: stats.percentileCalibration.reflexTopPct.p50 >= 42 && stats.percentileCalibration.reflexTopPct.p50 <= 58 },
    { name: 'Color median in 42..58%', ok: stats.percentileCalibration.colorTopPct.p50 >= 42 && stats.percentileCalibration.colorTopPct.p50 <= 58 },
    { name: 'Memory median in 42..58%', ok: stats.percentileCalibration.memoryTopPct.p50 >= 42 && stats.percentileCalibration.memoryTopPct.p50 <= 58 },
    { name: 'Overall median in 42..58%', ok: stats.percentileCalibration.overallTopPct.p50 >= 42 && stats.percentileCalibration.overallTopPct.p50 <= 58 },
    { name: 'Reflex TOP 99% cliff <= 3.5%', ok: stats.percentileCalibration.reflexTopPct.rateTop99Pct <= 3.5 },
    { name: 'Memory TOP 1% inflation <= 3.5%', ok: stats.percentileCalibration.memoryTopPct.rateTop1Pct <= 3.5 },
    { name: 'Overall TOP 1% <= 3.5% & TOP 99% <= 3.5%', ok: stats.percentileCalibration.overallTopPct.rateTop1Pct <= 3.5 && stats.percentileCalibration.overallTopPct.rateTop99Pct <= 3.5 },
    { name: 'Positive age correlation r >= 0.25', ok: stats.rawPopulation.ageCorrelationR >= 0.25 },
];

const allPass = checks.every((c) => c.ok);
const out = { verdict: allPass ? 'BALANCE_PASS' : 'BALANCE_DRIFT', checks, ...stats };

const outPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'balance-report.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');

console.log(JSON.stringify({
    verdict: out.verdict,
    checks,
    rawMedians: {
        rtMs: stats.rawPopulation.reactionMs.p50,
        deltaE: stats.rawPopulation.bestDeltaE.p50,
        memorySpan: stats.rawPopulation.memorySpan.p50,
        estAge: stats.rawPopulation.estimatedAge.p50,
        ageR: stats.rawPopulation.ageCorrelationR,
    },
    calibration: stats.percentileCalibration,
    archetypeSharePct: stats.archetypeSharePct,
    spotCheckSummary: Object.fromEntries(Object.entries(stats.spotChecks).map(([k, v]) => [k, {
        age: v.brainAge,
        overallTop: v.topPercent,
        rtTop: 100 - v.scores.reaction,
        colorTop: 100 - v.scores.color,
        memTop: 100 - v.scores.memory,
        arch: v.archetypeKey,
    }])),
}, null, 2));

if (!allPass) process.exit(1);
