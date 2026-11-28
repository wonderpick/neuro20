import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
    computeHazenTopPct,
    computeHybridCalibration,
    EMPIRICAL_FULL_N,
    HYBRID_START_N,
    isAllowedOrigin,
    sanitizeNickname,
    validateFunnelEvent,
    validateRoomEntryPayload,
    validateRunPayload,
    verifyHostToken,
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


test('W-04 (L3 Ratchet): Hazen mid-rank percentile never flags #1/1 as TOP 99.9%', () => {
    assert.equal(computeHazenTopPct(0, 1), 50.0);
    assert.equal(computeHazenTopPct(0, 100), 0.5);
    assert.equal(computeHazenTopPct(99, 100), 99.5);
    assert.ok(computeHazenTopPct(0, 5) < 20);
});

test('W-05 (v8.0 Rooms + Funnel Validators & L3 Security Ratchet): Nickname XSS, room entry bounds, hostToken rematch auth, round skew, and POST rate limiting', () => {
    assert.equal(sanitizeNickname('<script>지수</script>', 'Player'), 'script지수/scr');
    assert.equal(sanitizeNickname('   ', '익명'), '익명');
    assert.equal(validateRoomEntryPayload({ nickname: '철수', brainAge: 24, topPct: 8, r1Lv: 11, r2Lv: 10, r3Lv: 9, archetype: 'apex_sensor' }).ok, true);
    assert.equal(validateRoomEntryPayload({ nickname: '철수', brainAge: 99, topPct: 8 }).ok, false);
    assert.equal(validateFunnelEvent({ event: 'share', src: 'kakao' }).ok, true);
    assert.equal(validateFunnelEvent({ event: 'share', src: 'kakao_win' }).data.src, 'kakao_win');
    assert.equal(validateFunnelEvent({ event: 'evil_drop_table', src: 'kakao' }).ok, false);

    // Host token constant-time check
    const tok = '0123456789abcdef0123456789abcdef';
    assert.equal(verifyHostToken(tok, tok), true);
    assert.equal(verifyHostToken(tok, '0123456789abcdef0123456789abcde0'), false);
    assert.equal(verifyHostToken('', ''), false);
    assert.equal(verifyHostToken(tok, ''), false);

    // Static L3 ratchets on Worker routes
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const idxSrc = fs.readFileSync(path.join(dir, '..', 'src', 'index.js'), 'utf8');
    const rmSrc = fs.readFileSync(path.join(dir, '..', 'src', 'rooms.js'), 'utf8');
    assert.ok(idxSrc.includes("url.pathname.startsWith('/api/rooms')") && idxSrc.includes('checkRateLimit(request)'), 'Worker must enforce checkRateLimit on POST /api/rooms* & /api/event');
    assert.ok(rmSrc.includes('HOST_AUTH_REQUIRED') && rmSrc.includes('ROUND_CHANGED'), 'Worker must enforce hostToken on rematch (403) and roundNum skew check on entry (409)');
});
