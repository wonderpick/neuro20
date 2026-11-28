/**
 * Neuro20 Psychophysics & Colorimetry Engine (Zero External Dependencies)
 * Grounded in peer-reviewed normative research:
 *  - SVRT: Woods et al. (2015), Frontiers in Human Neuroscience (n=1,469; 213ms calibrated / 231ms uncorrected; +0.55ms/yr slope)
 *          & Der & Deary (2006), Psychology and Aging
 *  - Color JND: Sharma, Wu & Dalal (2005) CIEDE2000 (Delta-E00); Knoblauch et al. (2001) & Paramei & Oakley (2014) JOSA A
 *  - Visuospatial Working Memory: Della Sala et al. (1999) Visual Patterns Test (VPT) & Sperling (1960) iconic-memory masking
 */

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
}

export function median(values) {
    const arr = values.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
    if (arr.length === 0) return 0;
    const mid = Math.floor(arr.length / 2);
    return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

/** Convert sRGB [0..255] to CIE L*a*b* (D65 2-degree standard observer) */
export function rgbToLab(r, g, b) {
    const lin = (c) => {
        const v = c / 255;
        return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const rl = lin(r);
    const gl = lin(g);
    const bl = lin(b);

    const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
    const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.00000;
    const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;

    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x);
    const fy = f(y);
    const fz = f(z);

    return {
        L: 116 * fy - 16,
        a: 500 * (fx - fy),
        b: 200 * (fy - fz),
    };
}

/** Convert CIE L*a*b* (D65) to clamped sRGB [0..255] + inGamut flag */
export function labToRgb(L, a, b) {
    const fy = (L + 16) / 116;
    const fx = a / 500 + fy;
    const fz = fy - b / 200;

    const inv = (t) => {
        const t3 = t * t * t;
        return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
    };
    const x = inv(fx) * 0.95047;
    const y = inv(fy) * 1.00000;
    const z = inv(fz) * 1.08883;

    const rl = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
    const gl = x * -0.9692660 + y * 1.8760108 + z * 0.0415560;
    const bl = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;

    const inGamut = rl >= 0 && rl <= 1 && gl >= 0 && gl <= 1 && bl >= 0 && bl <= 1;
    const compand = (u) => {
        const c = clamp(u, 0, 1);
        return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
    };
    return { r: compand(rl), g: compand(gl), b: compand(bl), inGamut };
}

/** Exact CIEDE2000 color-difference formula (Sharma, Wu & Dalal 2005) */
export function ciede2000(lab1, lab2) {
    const { L: L1, a: a1, b: b1 } = lab1;
    const { L: L2, a: a2, b: b2 } = lab2;

    const C1 = Math.hypot(a1, b1);
    const C2 = Math.hypot(a2, b2);
    const Cbar = (C1 + C2) / 2;
    const Cbar7 = Math.pow(Cbar, 7);
    const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 6103515625))); // 25^7

    const a1p = (1 + G) * a1;
    const a2p = (1 + G) * a2;
    const C1p = Math.hypot(a1p, b1);
    const C2p = Math.hypot(a2p, b2);

    const hp = (bp, ap) => {
        if (bp === 0 && ap === 0) return 0;
        const h = Math.atan2(bp, ap) * RAD;
        return h >= 0 ? h : h + 360;
    };
    const h1p = hp(b1, a1p);
    const h2p = hp(b2, a2p);

    const dLp = L2 - L1;
    const dCp = C2p - C1p;

    let dhp = 0;
    if (C1p * C2p !== 0) {
        const diff = h2p - h1p;
        if (Math.abs(diff) <= 180) dhp = diff;
        else if (diff > 180) dhp = diff - 360;
        else dhp = diff + 360;
    }
    const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * DEG);

    const Lbarp = (L1 + L2) / 2;
    const Cbarp = (C1p + C2p) / 2;

    let hbarp = h1p + h2p;
    if (C1p * C2p !== 0) {
        if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
        else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
        else hbarp = (h1p + h2p - 360) / 2;
    }

    const T =
        1 -
        0.17 * Math.cos((hbarp - 30) * DEG) +
        0.24 * Math.cos(2 * hbarp * DEG) +
        0.32 * Math.cos((3 * hbarp + 6) * DEG) -
        0.20 * Math.cos((4 * hbarp - 63) * DEG);

    const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
    const Cbarp7 = Math.pow(Cbarp, 7);
    const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 6103515625));
    const L50sq = Math.pow(Lbarp - 50, 2);
    const SL = 1 + (0.015 * L50sq) / Math.sqrt(20 + L50sq);
    const SC = 1 + 0.045 * Cbarp;
    const SH = 1 + 0.015 * Cbarp * T;
    const RT = -Math.sin(2 * dTheta * DEG) * RC;

    const termL = dLp / SL;
    const termC = dCp / SC;
    const termH = dHp / SH;

    return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
}

/**
 * Curated sRGB-safe chromatic anchors strictly split by CIELAB b* (yellow-blue)
 * and a* (red-green) axes so consecutive levels always alternate axes.
 */
const B_AXIS_ANCHORS = [
    { name: 'b_cyan', L: 58, a: -18, b: -22, axis: 'b', dir: 1 },
    { name: 'b_indigo', L: 48, a: 14, b: -34, axis: 'b', dir: 1 },
    { name: 'b_amber', L: 65, a: 10, b: 36, axis: 'b', dir: -1 },
];

const A_AXIS_ANCHORS = [
    { name: 'a_teal', L: 54, a: -26, b: 12, axis: 'a', dir: 1 },
    { name: 'a_coral', L: 57, a: 34, b: 18, axis: 'a', dir: -1 },
    { name: 'a_violet', L: 52, a: 28, b: -24, axis: 'a', dir: -1 },
];

export const REFLEX_LEVELS = [
    { level: 1,  tier: 'easy',    decoyMin: 340, decoyMax: 460, windowMs: 560 },
    { level: 2,  tier: 'easy',    decoyMin: 315, decoyMax: 425, windowMs: 515 },
    { level: 3,  tier: 'easy',    decoyMin: 292, decoyMax: 392, windowMs: 472 },
    { level: 4,  tier: 'normal',  decoyMin: 270, decoyMax: 362, windowMs: 432 },
    { level: 5,  tier: 'normal',  decoyMin: 250, decoyMax: 334, windowMs: 396 },
    { level: 6,  tier: 'normal',  decoyMin: 232, decoyMax: 308, windowMs: 362 },
    { level: 7,  tier: 'hard',    decoyMin: 214, decoyMax: 284, windowMs: 332 },
    { level: 8,  tier: 'hard',    decoyMin: 198, decoyMax: 262, windowMs: 304 },
    { level: 9,  tier: 'hard',    decoyMin: 183, decoyMax: 242, windowMs: 278 },
    { level: 10, tier: 'extreme', decoyMin: 168, decoyMax: 222, windowMs: 255 },
    { level: 11, tier: 'extreme', decoyMin: 156, decoyMax: 206, windowMs: 236 },
    { level: 12, tier: 'extreme', decoyMin: 145, decoyMax: 192, windowMs: 220 },
    { level: 13, tier: 'god',     decoyMin: 136, decoyMax: 180, windowMs: 206 },
    { level: 14, tier: 'god',     decoyMin: 128, decoyMax: 169, windowMs: 194 },
    { level: 15, tier: 'god',     decoyMin: 120, decoyMax: 160, windowMs: 185 },
];

/**
 * Compute representative effective reaction time (ms) from caught levels in high-speed 15-level Round 1.
 * Combines real median touch RT with a smooth uncaught-level adjustment calibrated so
 * faster real taps always beat slower taps at the same cleared level.
 */
export function computeReflexReactionMs(trials, clearedLevel = trials.length, _failWindowMs = 560) {
    const valid = Array.isArray(trials) ? trials.filter((n) => Number.isFinite(n) && n >= 100) : [];
    const safeLv = clamp(Math.round(Number(clearedLevel) || 0), 0, REFLEX_LEVELS.length);
    if (valid.length === 0 || safeLv === 0) return 840;
    const rawMed = median(valid);
    const unreached = REFLEX_LEVELS.length - safeLv;
    // High-speed 15-level curve: LV.15 -> +0ms, LV.10 -> +83ms, LV.8 -> +132ms, LV.7 -> +159ms, LV.1 -> +343ms
    const missPenaltyMs = Math.round(Math.pow(unreached, 1.38) * 9.0);
    return clamp(Math.round(rawMed + missPenaltyMs), 100, 1200);
}

export const COLOR_LEVELS = [
    { level: 1,  gridSize: 3, targetDeltaE: 16.5, tier: 'easy',    timeSec: 11 },
    { level: 2,  gridSize: 3, targetDeltaE: 13.0, tier: 'easy',    timeSec: 11 },
    { level: 3,  gridSize: 3, targetDeltaE: 10.2, tier: 'easy',    timeSec: 10 },
    { level: 4,  gridSize: 4, targetDeltaE: 8.0,  tier: 'normal',  timeSec: 10 },
    { level: 5,  gridSize: 4, targetDeltaE: 6.3,  tier: 'normal',  timeSec: 10 },
    { level: 6,  gridSize: 5, targetDeltaE: 5.0,  tier: 'normal',  timeSec: 10 },
    { level: 7,  gridSize: 5, targetDeltaE: 4.0,  tier: 'hard',    timeSec: 9 },
    { level: 8,  gridSize: 5, targetDeltaE: 3.2,  tier: 'hard',    timeSec: 9 },
    { level: 9,  gridSize: 6, targetDeltaE: 2.6,  tier: 'hard',    timeSec: 9 },
    { level: 10, gridSize: 6, targetDeltaE: 2.1,  tier: 'extreme', timeSec: 9 },
    { level: 11, gridSize: 7, targetDeltaE: 1.7,  tier: 'extreme', timeSec: 8 },
    { level: 12, gridSize: 7, targetDeltaE: 1.4,  tier: 'extreme', timeSec: 8 },
    { level: 13, gridSize: 7, targetDeltaE: 1.2,  tier: 'god',     timeSec: 8 },
    { level: 14, gridSize: 8, targetDeltaE: 1.0,  tier: 'god',     timeSec: 8 },
    { level: 15, gridSize: 8, targetDeltaE: 0.9,  tier: 'god',     timeSec: 8 },
];

export const MEMORY_LEVELS = [
    { level: 1,  gridSize: 3, span: 3,  showMs: 740, recallSec: 5.0, tier: 'easy' },
    { level: 2,  gridSize: 3, span: 4,  showMs: 710, recallSec: 5.0, tier: 'easy' },
    { level: 3,  gridSize: 4, span: 4,  showMs: 680, recallSec: 5.2, tier: 'easy' },
    { level: 4,  gridSize: 4, span: 5,  showMs: 650, recallSec: 5.4, tier: 'normal' },
    { level: 5,  gridSize: 4, span: 5,  showMs: 580, recallSec: 5.2, tier: 'normal' },
    { level: 6,  gridSize: 4, span: 6,  showMs: 600, recallSec: 5.6, tier: 'normal' },
    { level: 7,  gridSize: 5, span: 6,  showMs: 580, recallSec: 5.8, tier: 'hard' },
    { level: 8,  gridSize: 5, span: 7,  showMs: 560, recallSec: 6.0, tier: 'hard' },
    { level: 9,  gridSize: 5, span: 7,  showMs: 490, recallSec: 5.8, tier: 'hard' },
    { level: 10, gridSize: 5, span: 8,  showMs: 520, recallSec: 6.4, tier: 'extreme' },
    { level: 11, gridSize: 6, span: 8,  showMs: 500, recallSec: 6.6, tier: 'extreme' },
    { level: 12, gridSize: 6, span: 9,  showMs: 480, recallSec: 7.0, tier: 'extreme' },
    { level: 13, gridSize: 6, span: 9,  showMs: 420, recallSec: 6.8, tier: 'god' },
    { level: 14, gridSize: 6, span: 10, showMs: 440, recallSec: 7.4, tier: 'god' },
    { level: 15, gridSize: 6, span: 11, showMs: 380, recallSec: 7.8, tier: 'god' },
];

/**
 * Generates an exact sRGB base/odd tile pair calibrated to targetDeltaE (CIEDE2000)
 * via binary search in CIELAB space and quantized-sRGB verification.
 * Strictly alternates CIELAB b* (Yellow-Blue) and a* (Red-Green) axes by level parity.
 */
export function generateCalibratedColorPair(levelIndex, rng = Math.random) {
    const idx = clamp(levelIndex, 0, COLOR_LEVELS.length - 1);
    const cfg = COLOR_LEVELS[idx];
    const pool = idx % 2 === 0 ? B_AXIS_ANCHORS : A_AXIS_ANCHORS;
    const anchor = pool[Math.floor(rng() * pool.length) % pool.length];
    const baseRgb = labToRgb(anchor.L, anchor.a, anchor.b);
    const baseLab = rgbToLab(baseRgb.r, baseRgb.g, baseRgb.b);

    let lo = 0.25;
    let hi = 45;
    let bestRgb = baseRgb;
    let bestDe = 0;
    let bestErr = Infinity;

    for (let iter = 0; iter < 20; iter++) {
        const mid = (lo + hi) / 2;
        const candLab = {
            L: anchor.L,
            a: anchor.a + (anchor.axis === 'a' ? mid * anchor.dir : 0),
            b: anchor.b + (anchor.axis === 'b' ? mid * anchor.dir : 0),
        };
        const candRgb = labToRgb(candLab.L, candLab.a, candLab.b);
        const actualLab = rgbToLab(candRgb.r, candRgb.g, candRgb.b);
        const actualDe = ciede2000(baseLab, actualLab);
        const err = Math.abs(actualDe - cfg.targetDeltaE);
        if (err < bestErr && actualDe > 0.3) {
            bestErr = err;
            bestDe = actualDe;
            bestRgb = candRgb;
        }
        if (actualDe < cfg.targetDeltaE) lo = mid;
        else hi = mid;
    }

    const toCss = ({ r, g, b }) => `rgb(${r}, ${g}, ${b})`;
    return {
        level: cfg.level,
        gridSize: cfg.gridSize,
        tier: cfg.tier,
        timeSec: cfg.timeSec,
        axis: anchor.axis === 'b' ? 'CIELAB Yellow–Blue (b*)' : 'CIELAB Red–Green (a*)',
        baseCss: toCss(baseRgb),
        oddCss: toCss(bestRgb),
        actualDeltaE: Number(bestDe.toFixed(1)),
        targetDeltaE: cfg.targetDeltaE,
    };
}

/** Standard normal CDF approximation (Abramowitz & Stegun 7.1.26) */
function normalCdf(z) {
    const sign = z < 0 ? -1 : 1;
    const x = Math.abs(z) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * x);
    const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
    const erf = 1 - poly * Math.exp(-x * x);
    return 0.5 * (1 + sign * erf);
}

// Theoretical SD of weighted sum (w1=0.38, w2=0.31, w3=0.31) assuming inter-domain r=0.25:
// sqrt(0.38^2 + 0.31^2 + 0.31^2 + 2*0.25*(0.38*0.31 + 0.38*0.31 + 0.31*0.31)) ≈ 0.7088
const COMPOSITE_Z_SD = Math.sqrt(
    0.38 * 0.38 + 0.31 * 0.31 + 0.31 * 0.31 +
    2 * 0.25 * (0.38 * 0.31 + 0.38 * 0.31 + 0.31 * 0.31),
);

function spanToApproxMemLevel(span) {
    if (span <= 0) return 0;
    const map = { 3: 1, 4: 2.5, 5: 4.5, 6: 6.5, 7: 8.5, 8: 10.5, 9: 12.5, 10: 14 };
    if (span >= 11) return 15;
    return map[span] ?? clamp(span * 1.3, 0, 15);
}

/**
 * Computes scientifically grounded domain scores, standardized composite percentile,
 * perceptual speed & memory age estimate, and cognitive archetype.
 * All three 15-level rounds share a unified midpoint (~LV.7–8 = TOP ~45–52%) so
 * identical levels across rounds feel intuitively consistent to every player.
 */
export function evaluatePerformance({ reactionMs, bestDeltaE, memorySpan, memoryLevel = null, refreshHz = 60 }) {
    const rawRt = Number(reactionMs);
    const safeRt = clamp(Number.isFinite(rawRt) && rawRt > 0 ? rawRt : 440, 100, 1400);

    const colorFailedLv1 = bestDeltaE === null || bestDeltaE === undefined;
    const rawDe = Number(bestDeltaE);
    const safeDe = clamp(!colorFailedLv1 && Number.isFinite(rawDe) && rawDe > 0 ? rawDe : 20.0, 0.8, 20.0);

    const rawSpan = Number(memorySpan);
    const safeSpan = clamp(Number.isFinite(rawSpan) ? Math.round(rawSpan) : 0, 0, 17);
    const effectiveMemLv = (memoryLevel !== null && memoryLevel !== undefined && Number.isFinite(Number(memoryLevel)))
        ? clamp(Number(memoryLevel), 0, MEMORY_LEVELS.length)
        : spanToApproxMemLevel(safeSpan);

    const safeHz = clamp(Number.isFinite(Number(refreshHz)) && Number(refreshHz) > 0 ? Number(refreshHz) : 60, 45, 360);
    // Continuous expected half-frame wait compensation: 500 / refreshHz ms (e.g., 8.3ms @60Hz, 4.2ms @120Hz, 2.1ms @240Hz)
    const hzBias = 500 / safeHz;
    const calibratedRt = Math.max(100, safeRt - hzBias);

    // 1) Round 1 — Shifted Log-Normal High-Speed 15-Level Passing-Color Effective RT (P50 ~ 515ms)
    const rtShifted = Math.max(25, calibratedRt - 150);
    const zRt = clamp((Math.log(365) - Math.log(rtShifted)) / 0.285, -2.5, 2.5);

    // 2) Round 2 — Weber-Fechner log2(ΔE00) 15-Level Shade Hunter (LV.7–8 ~ ΔE 3.5 = TOP ~46–55%)
    const zColor = clamp((Math.log2(3.5) - Math.log2(safeDe)) / 0.85, -2.4, 2.4);

    // 3) Round 3 — Unified 15-Level Fast-Flash Masked VPT Memory Matrix (LV.7–8 = TOP ~43–57%)
    const zMem = clamp((effectiveMemLv - 7.5) / 2.8, -2.5, 2.5);

    const rtScore = Math.round(clamp(normalCdf(zRt) * 100, 1, 99));
    const colorScore = Math.round(clamp(normalCdf(zColor) * 100, 1, 99));
    const memScore = Math.round(clamp(normalCdf(zMem) * 100, 1, 99));

    // Properly standardized composite z-score (mean=0, SD=1) so overall percentile is mathematically coherent
    const rawCompositeZ = zRt * 0.38 + zColor * 0.31 + zMem * 0.31;
    const stdZ = clamp(rawCompositeZ / COMPOSITE_Z_SD, -2.6, 2.6);
    const percentile = Math.round(clamp(normalCdf(stdZ) * 100, 1, 99));
    const topPercent = clamp(100 - percentile, 1, 99);

    // Perceptual Speed & Working-Memory Age Estimate (18..72; P50 = 38 yrs, TOP 10% = 27 yrs, TOP 1% = 19 yrs)
    const brainAge = Math.round(clamp(38 - stdZ * 8.2, 18, 72));

    // 12-Type 3D Cognitive Archetype Classifier (Reaction x Color x Memory x Overall Tier)
    let archetypeKey = 'balanced_tactician';
    if (topPercent <= 5 || stdZ >= 1.65) {
        archetypeKey = 'apex_sensor';
    } else if (topPercent >= 85) {
        archetypeKey = 'zen_baby';
    } else if (topPercent >= 60 && zRt < Math.min(zColor, zMem) - 0.35) {
        archetypeKey = 'sloth_ping';
    } else if (topPercent >= 63) {
        archetypeKey = 'low_battery';
    } else if (zRt >= zColor + 0.42 && zRt >= zMem + 0.42) {
        archetypeKey = 'reflex_sprinter';
    } else if (zColor >= zRt + 0.42 && zColor >= zMem + 0.42) {
        archetypeKey = 'chromatic_hawk';
    } else if (zMem >= zRt + 0.42 && zMem >= zColor + 0.42) {
        archetypeKey = 'matrix_architect';
    } else if (zMem <= Math.min(zRt, zColor) - 0.38) {
        archetypeKey = 'goldfish_sniper';
    } else if (zColor <= Math.min(zRt, zMem) - 0.38) {
        archetypeKey = 'instinct_runner';
    } else if (zRt <= Math.min(zColor, zMem) - 0.38) {
        archetypeKey = 'slow_detective';
    } else if (topPercent <= 30) {
        archetypeKey = 'hex_elite';
    }

    const bar = (score) => {
        const filled = clamp(Math.round(score / 20), 1, 5);
        return '🟩'.repeat(filled) + '⬛'.repeat(5 - filled);
    };

    return {
        brainAge,
        percentile,
        topPercent,
        archetypeKey,
        refreshHz: Math.round(safeHz),
        colorUnresolved: colorFailedLv1 || safeDe >= 20.0,
        metrics: {
            reactionMs: Math.round(safeRt),
            calibratedRt: Math.round(calibratedRt),
            bestDeltaE: Number(safeDe.toFixed(1)),
            memorySpan: safeSpan,
        },
        scores: {
            reaction: rtScore,
            color: colorScore,
            memory: memScore,
        },
        bars: {
            reaction: bar(rtScore),
            color: bar(colorScore),
            memory: bar(memScore),
        },
    };
}

/** Compact, XSS-safe URL challenge codec: supports legacy 4-part (?c=22-310-3.1-8) and v7 8-part (?c=22-310-3.1-8-14-9-9-8) */
export function encodeChallenge(result, levels = null) {
    const a = clamp(Math.round(result.brainAge), 18, 72);
    const rt = clamp(Math.round(result.metrics.reactionMs), 100, 999);
    const de = clamp(Number(result.metrics.bestDeltaE), 0.8, 20).toFixed(1);
    const sp = clamp(Math.round(result.metrics.memorySpan), 0, 17);
    if (levels && typeof levels === 'object') {
        const top = clamp(Math.round(result.topPercent || 50), 1, 99);
        const r1 = clamp(Math.round(Number(levels.r1Lv) || 0), 0, 15);
        const r2 = clamp(Math.round(Number(levels.r2Lv) || 0), 0, 15);
        const r3 = clamp(Math.round(Number(levels.r3Lv) || 0), 0, 15);
        return `${a}-${rt}-${de}-${sp}-${top}-${r1}-${r2}-${r3}`;
    }
    return `${a}-${rt}-${de}-${sp}`;
}

export function decodeChallenge(param) {
    if (typeof param !== 'string') return null;
    const s = param.trim();
    const m8 = s.match(/^(\d{2})-(\d{3})-(\d{1,2}(?:\.\d)?)-(\d{1,2})-(\d{1,2})-(\d{1,2})-(\d{1,2})-(\d{1,2})$/);
    if (m8) {
        const brainAge = Number(m8[1]);
        const reactionMs = Number(m8[2]);
        const bestDeltaE = Number(m8[3]);
        const memorySpan = Number(m8[4]);
        const topPercent = Number(m8[5]);
        const r1Lv = Number(m8[6]);
        const r2Lv = Number(m8[7]);
        const r3Lv = Number(m8[8]);
        if (brainAge < 18 || brainAge > 72 || reactionMs < 100 || reactionMs > 999 || bestDeltaE < 0.8 || bestDeltaE > 20 || memorySpan > 17 || topPercent < 1 || topPercent > 99 || r1Lv > 15 || r2Lv > 15 || r3Lv > 15) {
            return null;
        }
        return { brainAge, reactionMs, bestDeltaE, memorySpan, topPercent, r1Lv, r2Lv, r3Lv };
    }
    const m = s.match(/^(\d{2})-(\d{3})-(\d{1,2}(?:\.\d)?)-(\d{1,2})$/);
    if (!m) return null;
    const brainAge = Number(m[1]);
    const reactionMs = Number(m[2]);
    const bestDeltaE = Number(m[3]);
    const memorySpan = Number(m[4]);
    if (brainAge < 18 || brainAge > 72 || reactionMs < 100 || reactionMs > 999 || bestDeltaE < 0.8 || bestDeltaE > 20 || memorySpan > 17) {
        return null;
    }
    return { brainAge, reactionMs, bestDeltaE, memorySpan };
}
