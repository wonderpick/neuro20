import assert from 'node:assert/strict';
import test from 'node:test';
import {
    computeHybridCalibration,
    EMPIRICAL_FULL_N,
    HYBRID_START_N,
    isAllowedOrigin,
    validateRunPayload,
} from '../src/index.js';

test('W-01: Origin allowlist accepts wonderpick.github.io & localhost, rejects arbitrary domains', () => {
    assert.equal(isAllowedOrigin('https://wonderpick.github.io'), true);
    assert.equal(isAllowedOrigin('http://localhost:8080'), true);
    assert.equal(isAllowedOrigin('http://127.0.0.1:5500'), true);
    assert.equal(isAllowedOrigin('https://evil.example.com'), false);
    assert.equal(isAllowedOrigin('https://wonderpick.github.io.evil.com'), false);
    assert.equal(isAllowedOrigin(''), false);
});

test('W-02: Strict payload validator accepts valid anonymous runs and rejects out-of-range/malformed inputs', () => {
    const ok = validateRunPayload({
        rtMs: 325, bestDeltaE: 3.1, memorySpan: 7, brainAge: 26,
        priorTopPct: 18, refreshHz: 120, device: 'mobile', lang: 'ko', targetColor: 'blue',
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.data.device, 'mobile');
    assert.equal(ok.data.targetColor, 'blue');

    assert.equal(validateRunPayload({ rtMs: 50, bestDeltaE: 3.1, memorySpan: 7, brainAge: 26, priorTopPct: 18, device: 'pc', lang: 'en', targetColor: 'emerald' }).ok, false);
    assert.equal(validateRunPayload({ rtMs: 300, bestDeltaE: 3.1, memorySpan: 99, brainAge: 26, priorTopPct: 18, device: 'pc', lang: 'en', targetColor: 'emerald' }).ok, false);
    assert.equal(validateRunPayload({ rtMs: 300, bestDeltaE: 3.1, memorySpan: 7, brainAge: 26, priorTopPct: 18, device: 'smartfridge', lang: 'en', targetColor: 'emerald' }).ok, false);
    assert.equal(validateRunPayload({ rtMs: 300, bestDeltaE: 3.1, memorySpan: 7, brainAge: 26, priorTopPct: 18, device: 'pc', lang: 'en', targetColor: '<script>' }).ok, false);
});

test('W-03: Bayesian hybrid calibration transitions smoothly from scientific_prior -> hybrid_live -> empirical_live at N=10,000', () => {
    const early = computeHybridCalibration({ totalRuns: 120, empiricalTopPct: 10, priorTopPct: 30 });
    assert.equal(early.mode, 'scientific_prior');
    assert.equal(early.empiricalWeight, 0);
    assert.equal(early.blendedTopPct, 30);

    const mid = computeHybridCalibration({ totalRuns: Math.round((HYBRID_START_N + EMPIRICAL_FULL_N) / 2), empiricalTopPct: 10, priorTopPct: 30 });
    assert.equal(mid.mode, 'hybrid_live');
    assert.ok(mid.empiricalWeight > 0.45 && mid.empiricalWeight < 0.55);
    assert.ok(mid.blendedTopPct >= 19 && mid.blendedTopPct <= 21);

    const full = computeHybridCalibration({ totalRuns: 15_000, empiricalTopPct: 12, priorTopPct: 30 });
    assert.equal(full.mode, 'empirical_live');
    assert.equal(full.empiricalWeight, 1);
    assert.equal(full.blendedTopPct, 12);
    assert.equal(full.progressPct, 100);
});


import { computeHazenTopPct } from '../src/index.js';

test('W-04 (L3 Ratchet): Hazen mid-rank percentile never flags #1/1 as TOP 99.9%', () => {
    assert.equal(computeHazenTopPct(0, 1), 50.0);
    assert.equal(computeHazenTopPct(0, 100), 0.5);
    assert.equal(computeHazenTopPct(99, 100), 99.5);
    assert.ok(computeHazenTopPct(0, 5) < 20);
});
