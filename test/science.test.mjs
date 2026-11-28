import test from 'node:test';
import assert from 'node:assert/strict';
import {
    ciede2000,
    COLOR_LEVELS,
    computeReflexReactionMs,
    decodeChallenge,
    encodeChallenge,
    evaluatePerformance,
    generateCalibratedColorPair,
    labToRgb,
    MEMORY_LEVELS,
    REFLEX_LEVELS,
    rgbToLab,
} from '../src/science.js';
import { detectBrowserLang, I18N, SUPPORTED_LANGS } from '../src/i18n.js';

test('N20-01: Exact CIEDE2000 matches Sharma, Wu & Dalal (2005) reference test pairs within 0.001', () => {
    // Official Sharma et al. (2005) Table 1 pair #1: (50, 2.6772, -79.7751) vs (50, 0, -82.7485) -> 2.0425
    const de1 = ciede2000({ L: 50.0, a: 2.6772, b: -79.7751 }, { L: 50.0, a: 0.0, b: -82.7485 });
    assert.ok(Math.abs(de1 - 2.0425) < 0.001, `Expected 2.0425, got ${de1}`);

    // Pair #2: (50, 3.1571, -77.2803) vs (50, 0, -82.7485) -> 2.8615
    const de2 = ciede2000({ L: 50.0, a: 3.1571, b: -77.2803 }, { L: 50.0, a: 0.0, b: -82.7485 });
    assert.ok(Math.abs(de2 - 2.8615) < 0.001, `Expected 2.8615, got ${de2}`);

    // Identical colors = 0
    assert.equal(ciede2000({ L: 60, a: 10, b: -20 }, { L: 60, a: 10, b: -20 }), 0);
});

test('N20-02: sRGB <-> CIELAB round-trip and calibrated color generator stay in gamut and hit target ΔE00', () => {
    const lab = rgbToLab(64, 158, 210);
    const back = labToRgb(lab.L, lab.a, lab.b);
    assert.ok(Math.abs(back.r - 64) <= 1 && Math.abs(back.g - 158) <= 1 && Math.abs(back.b - 210) <= 1);

    for (let i = 0; i < COLOR_LEVELS.length; i++) {
        const pair = generateCalibratedColorPair(i, () => 0.25);
        assert.notEqual(pair.baseCss, pair.oddCss);
        assert.ok(
            Math.abs(pair.actualDeltaE - pair.targetDeltaE) <= 0.8,
            `Level ${i + 1} ΔE mismatch: actual=${pair.actualDeltaE}, target=${pair.targetDeltaE}`,
        );
    }
});

test('N20-03: Psychophysics evaluation is monotonic (elite beats median beats slow) and bounded', () => {
    const elite = evaluatePerformance({ reactionMs: 245, bestDeltaE: 1.6, memorySpan: 9, refreshHz: 120 });
    const median = evaluatePerformance({ reactionMs: 445, bestDeltaE: 3.1, memorySpan: 7, refreshHz: 60 });
    const slow = evaluatePerformance({ reactionMs: 620, bestDeltaE: 9.0, memorySpan: 4, refreshHz: 60 });

    assert.ok(elite.brainAge < median.brainAge && median.brainAge < slow.brainAge);
    assert.ok(elite.topPercent < median.topPercent && median.topPercent < slow.topPercent);
    assert.ok(elite.brainAge >= 18 && slow.brainAge <= 72);
    assert.equal(elite.archetypeKey, 'apex_sensor');
});

test('N20-04: Challenge URL codec round-trips cleanly and rejects XSS / malformed params fail-closed', () => {
    const res = evaluatePerformance({ reactionMs: 198, bestDeltaE: 3.3, memorySpan: 6, refreshHz: 60 });
    const code = encodeChallenge(res);
    const decoded = decodeChallenge(code);
    assert.deepEqual(decoded, {
        brainAge: res.brainAge,
        reactionMs: 198,
        bestDeltaE: 3.3,
        memorySpan: 6,
    });
    assert.equal(decodeChallenge('<script>alert(1)</script>'), null);
    assert.equal(decodeChallenge('99-999-99-9'), null);
    assert.equal(decodeChallenge(''), null);
});

test('N20-05: Auto-detected 5-language i18n has 100% key & archetype parity across EN/KO/JA/ES/ZH', () => {
    assert.equal(detectBrowserLang(['ko-KR', 'en-US']), 'ko');
    assert.equal(detectBrowserLang(['ja']), 'ja');
    assert.equal(detectBrowserLang(['es-MX']), 'es');
    assert.equal(detectBrowserLang(['zh-TW']), 'zh');
    assert.equal(detectBrowserLang(['fr-FR', 'de-DE']), 'en');

    const baseKeys = Object.keys(I18N.en).sort();
    const baseArchs = Object.keys(I18N.en.archetypes).sort();
    for (const lang of SUPPORTED_LANGS) {
        assert.deepEqual(Object.keys(I18N[lang]).sort(), baseKeys, `Key mismatch in ${lang}`);
        assert.deepEqual(Object.keys(I18N[lang].archetypes).sort(), baseArchs, `Archetype mismatch in ${lang}`);
    }
});

test('N20-06 (L3 Ratchet): Preserves memorySpan=0, marks bestDeltaE=null unresolved, alternates CIELAB axes, and produces coherent standardized composite percentile', () => {
    const failedAll = evaluatePerformance({ reactionMs: 420, bestDeltaE: null, memorySpan: 0, refreshHz: 60 });
    assert.equal(failedAll.metrics.memorySpan, 0);
    assert.equal(failedAll.colorUnresolved, true);
    assert.equal(failedAll.metrics.bestDeltaE, 20.0);

    // Coherent standardized composite percentile: strong player across all 3 axes (194ms, ΔE 2.5, 8 tiles) must be Top <= 6%
    const strong = evaluatePerformance({ reactionMs: 194, bestDeltaE: 2.5, memorySpan: 8, refreshHz: 120 });
    assert.ok(strong.topPercent <= 6, `Expected coherent standardized composite Top <= 6%, got Top ${strong.topPercent}%`);
    // Composite must be tighter than the median sub-domain rank
    const subTops = [100 - strong.scores.reaction, 100 - strong.scores.color, 100 - strong.scores.memory].sort((a, b) => a - b);
    assert.ok(strong.topPercent <= subTops[1], `Composite Top ${strong.topPercent}% should beat median sub-domain Top ${subTops[1]}%`);

    // Strict axis alternation across levels 1..6
    const axes = COLOR_LEVELS.map((_, i) => generateCalibratedColorPair(i, () => 0.3).axis);
    for (let i = 1; i < axes.length; i++) {
        assert.notEqual(axes[i], axes[i - 1], `Consecutive levels ${i} and ${i + 1} repeated axis ${axes[i]}`);
    }

    // Continuous Hz compensation: 240Hz has smaller half-frame bias than 60Hz
    const r60 = evaluatePerformance({ reactionMs: 220, bestDeltaE: 4.9, memorySpan: 5, refreshHz: 60 });
    const r240 = evaluatePerformance({ reactionMs: 220, bestDeltaE: 4.9, memorySpan: 5, refreshHz: 240 });
    assert.ok(r60.metrics.calibratedRt < r240.metrics.calibratedRt);
});

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

test('N20-07 (L3 v2.0 Ratchet): app.js & share-card.js match science.js exact property contracts and ?lang= override', () => {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const appSrc = fs.readFileSync(path.join(dir, '..', 'src', 'app.js'), 'utf8');
    const cardSrc = fs.readFileSync(path.join(dir, '..', 'src', 'share-card.js'), 'utf8');

    // Never drift from science.js return keys (gridSize, baseCss, oddCss, scores.reaction, refreshHz)
    assert.equal(/\bcfg\.grid\b|\bbaseRgb\b|\boddRgb\b|\bpercentiles\.reflex\b/.test(appSrc), false, 'app.js must not reference stale keys');
    assert.equal(/\bpercentiles\.reflex\b/.test(cardSrc), false, 'share-card.js must not reference stale percentiles.reflex');
    assert.ok(appSrc.includes('pair.gridSize') && appSrc.includes('pair.oddCss') && appSrc.includes('pair.baseCss'), 'Round 2 must bind pair.gridSize/baseCss/oddCss');
    assert.ok(appSrc.includes("params.get('lang')"), 'init() must preserve ?lang= URL query override');

    // Runtime shape verification on generateCalibratedColorPair + evaluatePerformance
    const pair = generateCalibratedColorPair(0);
    assert.equal(pair.gridSize, 3);
    assert.match(pair.baseCss, /^rgb\(\d+,\s*\d+,\s*\d+\)$/);
    assert.match(pair.oddCss, /^rgb\(\d+,\s*\d+,\s*\d+\)$/);
});


test('N20-08 (v6.6 Unified 15-Level Parity): All 3 games scale LV.1->15 with aligned LV.7-8 ~50% midpoints', () => {
    assert.equal(REFLEX_LEVELS.length, 15);
    assert.equal(COLOR_LEVELS.length, 15);
    assert.equal(COLOR_LEVELS[0].gridSize, 3);
    assert.equal(COLOR_LEVELS[14].gridSize, 8);
    assert.equal(COLOR_LEVELS[14].targetDeltaE, 0.9);
    for (let i = 1; i < COLOR_LEVELS.length; i++) {
        assert.ok(COLOR_LEVELS[i].targetDeltaE < COLOR_LEVELS[i - 1].targetDeltaE, `Color ΔE must strictly decrease at LV.${i + 1}`);
        assert.ok(COLOR_LEVELS[i].gridSize >= COLOR_LEVELS[i - 1].gridSize, `Color gridSize must be monotonic at LV.${i + 1}`);
    }

    assert.equal(MEMORY_LEVELS.length, 15);
    assert.equal(MEMORY_LEVELS[0].span, 3);
    assert.equal(MEMORY_LEVELS[14].span, 11);
    assert.equal(MEMORY_LEVELS[14].gridSize, 6);
    for (let i = 1; i < MEMORY_LEVELS.length; i++) {
        const prev = MEMORY_LEVELS[i - 1];
        const cur = MEMORY_LEVELS[i];
        assert.ok(cur.span >= prev.span && cur.gridSize >= prev.gridSize, `Memory span/grid must be monotonic at LV.${i + 1}`);
        assert.ok(cur.span > prev.span || cur.gridSize > prev.gridSize || cur.showMs < prev.showMs, `Memory LV.${i + 1} must strictly increase difficulty`);
    }

    // Cross-round parity check: realistic midpoint levels (high-speed R1 LV.6 @ 305ms, R2 LV.8, R3 LV.8) sit near ~42..55%!
    const midAll = evaluatePerformance({
        reactionMs: computeReflexReactionMs(Array(6).fill(305), 6),
        bestDeltaE: COLOR_LEVELS[7].targetDeltaE,
        memorySpan: MEMORY_LEVELS[7].span,
        memoryLevel: 8,
        refreshHz: 60,
    });
    for (const key of ['reaction', 'color', 'memory']) {
        const top = 100 - midAll.scores[key];
        assert.ok(top >= 38 && top <= 56, `Midpoint ${key} should sit near ~45-50% (got TOP ${top}%)`);
    }

    // Codec round-trips new max span (11) and ΔE 0.9 cleanly
    const god = evaluatePerformance({ reactionMs: 175, bestDeltaE: 0.9, memorySpan: 11, memoryLevel: 15, refreshHz: 120 });
    const tok = encodeChallenge(god);
    const dec = decodeChallenge(tok);
    assert.deepEqual(dec, { brainAge: god.brainAge, reactionMs: 175, bestDeltaE: 0.9, memorySpan: 11 });
});


test('N20-09 (100K Monte-Carlo Balance Ratchet): Unified 15-Level RT/Color/Memory midpoints & 1..7 uniform decoy range', () => {
    const cautious = evaluatePerformance({ reactionMs: 540, bestDeltaE: 5.0, memorySpan: 5, memoryLevel: 5, refreshHz: 60 });
    const avgHuman = evaluatePerformance({ reactionMs: 520, bestDeltaE: 3.5, memorySpan: 7, memoryLevel: 7.5, refreshHz: 60 });
    const strongMem = evaluatePerformance({ reactionMs: 320, bestDeltaE: 1.7, memorySpan: 9, memoryLevel: 12, refreshHz: 120 });

    // Cautious 540ms effective RT must NEVER slam into Top 99% cliff
    assert.ok(100 - cautious.scores.reaction <= 88, `540ms Go/No-Go should be <= Top 88%, got Top ${100 - cautious.scores.reaction}%`);
    // Midpoint human (LV.7-8 across all 3 rounds) sits right at median (44..56%)
    assert.ok(100 - avgHuman.scores.reaction >= 44 && 100 - avgHuman.scores.reaction <= 56);
    assert.ok(100 - avgHuman.scores.color >= 44 && 100 - avgHuman.scores.color <= 56);
    assert.ok(100 - avgHuman.scores.memory >= 44 && 100 - avgHuman.scores.memory <= 56);
    // LV.12 (9 tiles) should be strong (Top 3..9%), NOT inflated Top 1%
    const mem12Top = 100 - strongMem.scores.memory;
    assert.ok(mem12Top >= 3 && mem12Top <= 9, `LV.12 memory should be Top 3..9%, got Top ${mem12Top}%`);

    const dir = path.dirname(fileURLToPath(import.meta.url));
    const appSrc = fs.readFileSync(path.join(dir, '..', 'src', 'app.js'), 'utf8');
    const htmlSrc = fs.readFileSync(path.join(dir, '..', 'index.html'), 'utf8');
    assert.ok(appSrc.includes('minDecoys: 0, maxDecoys: 6'), 'Round 1 must allow true 1..7 random flash positions (0..6 decoys)');
    assert.ok(htmlSrc.includes('id="r3TimerFill"') && appSrc.includes('startMemoryCountdown'), 'Round 3 must enforce recall countdown timer');
});


import { encodeQrMatrix } from '../src/qr.js';
import { createSeededRng, getDailySeedInfo } from '../src/seed.js';
import { buildEmojiMeter, buildLocalizedShareUrl, buildRoomShareUrl, buildSnsIntent, getTierMeta } from '../src/telemetry.js';
import { TARGET_COLORS } from '../src/i18n.js';

test('N20-10 (v4.0 QR + 5-SNS + 6-Hue Target): QR matrix valid, 5-SNS intents carry duel URL, and 6 target colors localized across all 5 languages', () => {
    const duelUrl = 'https://wonderpick.github.io/neuro20/ko/22/?c=22-310-3.1-8';
    const qr = encodeQrMatrix(duelUrl);
    assert.ok(qr.version >= 3 && qr.version <= 5, `Unexpected QR version ${qr.version}`);
    assert.equal(qr.size, 17 + qr.version * 4);
    for (let i = 0; i < 7; i++) {
        assert.equal(qr.matrix[0][i], true);
        assert.equal(qr.matrix[6][i], true);
        assert.equal(qr.matrix[i][0], true);
        assert.equal(qr.matrix[i][6], true);
    }
    assert.equal(qr.matrix[3][3], true);
    assert.equal(qr.matrix[qr.size - 8][8], true);

    for (const p of ['x', 'threads', 'linkedin']) {
        const res = buildSnsIntent(p, { text: 'Age 22', url: duelUrl, lang: 'ko' });
        assert.equal(res.mode, 'intent');
        assert.ok(res.url.includes(encodeURIComponent(duelUrl)), `${p} intent must embed duel URL`);
    }
    assert.ok(buildSnsIntent('messenger', { text: 'Age 22', url: duelUrl, lang: 'ko' }).url.startsWith('https://line.me/'));
    assert.ok(buildSnsIntent('messenger', { text: 'Age 22', url: duelUrl, lang: 'en' }).url.startsWith('https://wa.me/'));
    assert.equal(buildSnsIntent('native', { text: 'Age 22', url: duelUrl, lang: 'ko' }).mode, 'native');

    assert.equal(TARGET_COLORS.length, 6);
    for (const lang of SUPPORTED_LANGS) {
        for (const c of TARGET_COLORS) {
            assert.ok(typeof I18N[lang].colors[c.key] === 'string' && I18N[lang].colors[c.key].length > 0, `Missing color ${c.key} in ${lang}`);
        }
    }
});

test('N20-11 (v6.1 Strict System-vs-User Hygiene + 1-Shot Reveal + Zero-Download 5-Button Kakao/SNS Ratchet)', () => {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const root = path.join(dir, '..');
    const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const appSrc = fs.readFileSync(path.join(root, 'src', 'app.js'), 'utf8');
    const resUiSrc = fs.readFileSync(path.join(root, 'src', 'result-ui.js'), 'utf8');
    const cardSrc = fs.readFileSync(path.join(root, 'src', 'share-card.js'), 'utf8');
    const videoSrc = fs.readFileSync(path.join(root, 'src', 'share-video.js'), 'utf8');
    const telSrc = fs.readFileSync(path.join(root, 'src', 'telemetry.js'), 'utf8');

    // 1. ZERO system-internal status labels, ZERO forced file downloads, ZERO looping video restarts!
    assert.equal(/ΔE|\b310 ms\b|\b60Hz\b|hwNote|globalStatsDrawer|Works on phone|unifiedShareBtn|openVideoBtn|reelStatusBadge|resScanOverlay|LIVE FX|영상 준비됨|ANALYZING|liveReelVideo/.test(htmlSrc), false, 'index.html must contain ZERO system status labels or looping video elements');
    assert.equal(/triggerVideoDownload/.test(resUiSrc) || /triggerVideoDownload/.test(videoSrc), false, 'Zero forced file downloads anywhere (user must never manually download/attach)');
    assert.equal(/ΔE|\bm1Unit\b/.test(cardSrc), false, 'share-card.js must not show ΔE or ms');
    assert.equal(/ΔE|\bm1Unit\b/.test(videoSrc), false, 'share-video.js must not show ΔE or ms');
    assert.ok(appSrc.length < 30000, 'app.js stays lean and modular');
    assert.ok(htmlSrc.includes('id="liveReelStage"') && htmlSrc.includes('id="liveReelCanvas"') && htmlSrc.includes('id="bgRecCanvas"'), 'Result screen must render 1-shot reveal canvas with offscreen #bgRecCanvas');
    assert.ok(htmlSrc.includes('data-sns="x"') && htmlSrc.includes('data-sns="threads"') && htmlSrc.includes('data-sns="messenger"') && htmlSrc.includes('data-sns="kakao"') && htmlSrc.includes('data-sns="copy"'), '5-button SNS dock (X, Threads, LINE/WhatsApp, Kakao, Copy) must all exist');
    assert.ok(telSrc.includes('shareViaKakao') && telSrc.includes('preloadKakaoSdk') && telSrc.includes('Kakao.Share.sendDefault') && telSrc.includes('imageWidth = 960') && telSrc.includes('imageHeight = 504') && telSrc.includes("s.crossOrigin = 'anonymous'"), 'Official Kakao JS SDK integration must send exact 960x504 aspect ratio and warm cleanly');
    assert.ok(resUiSrc.includes("if (state.lang === 'ko')") && htmlSrc.includes('id="iconKakao"') && htmlSrc.includes('id="iconShare"'), 'Kakao SDK & yellow branding must be gated strictly to Korean locale');
    assert.ok(htmlSrc.includes('id="vsReplyBtn"') && htmlSrc.includes('id="dismissChallengerBtn"'), 'Friend win reply and solo-mode dismiss must stay cleanly separated');
    assert.ok(resUiSrc.includes('buildPublicShareBody') && resUiSrc.includes('handlePrivateFriendWinReply') && resUiSrc.includes('preloadFallbackVideo'), 'Public share must stay strictly separated from friend win reply and support pre-rendered MP4 fallback');
    const cssSrc = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
    assert.ok(cssSrc.includes('aspect-ratio: 4 / 5;') && cssSrc.includes('object-fit: contain;') && !cssSrc.includes('object-fit: cover;'), '.reel-stage must use full-width 4:5 aspect-ratio with object-fit: contain');
    const genSrc = fs.readFileSync(path.join(root, 'scripts', 'generate-og-assets.mjs'), 'utf8');
    assert.ok(genSrc.includes("'??' + p.ageUnit") && !genSrc.includes("'21' + p.ageUnit"), 'Shared fallback/og:video MP4 must be score-neutral (??) instead of hardcoding 21');
    for (const c of TARGET_COLORS) {
        assert.ok(I18N.ko.colors[c.key].endsWith('색'), `Korean color ${c.key} must end with 색 for grammatical particles`);
    }
    assert.ok(videoSrc.includes('createCachedQrCanvas') && videoSrc.includes('preloadFallbackVideo') && videoSrc.includes('Math.min(50'), 'share-video.js must cache QR, bound frame delta, and preload fallback MP4');
    for (const f of fs.readdirSync(path.join(root, 'src')).filter((n) => n.endsWith('.js'))) {
        const lines = fs.readFileSync(path.join(root, 'src', f), 'utf8').split('\n').length;
        assert.ok(lines <= 800, `src/${f} exceeds 800-line modularity limit (${lines} lines)`);
    }

    // 2. Wordle-style spoiler-free emoji meter + exact-age localized share URLs
    assert.equal(buildEmojiMeter(100, '🟩'), '🟩🟩🟩🟩🟩');
    assert.equal(buildEmojiMeter(58, '🟪'), '🟪🟪🟪⬜⬜');
    assert.equal(buildEmojiMeter(5, '🟦'), '🟦⬜⬜⬜⬜');
    assert.equal(getTierMeta(5).slug, 's-plus');

    const koUrl = buildLocalizedShareUrl({ lang: 'ko', brainAge: 21, token: '21-310-2.5-9' });
    assert.equal(koUrl, 'https://wonderpick.github.io/neuro20/ko/21/?c=21-310-2.5-9');
    assert.equal(koUrl.includes('workers.dev') || koUrl.includes('apify'), false, 'Share URL must stay clean consumer domain');

    // 3. All 5 languages have base OG JPEG, REAL 30fps explosive MP4 (> 50KB), and exact-age routes + JPEGs
    const sampleAges = [18, 21, 29, 44, 72];
    for (const lang of SUPPORTED_LANGS) {
        assert.ok(fs.existsSync(path.join(root, lang, 'index.html')), `Missing base route /${lang}/`);
        assert.ok(fs.existsSync(path.join(root, 'assets', 'og', `og-${lang}.jpg`)), `Missing base OG jpg for ${lang}`);
        const mp4Path = path.join(root, 'assets', 'og', `vid-${lang}.mp4`);
        assert.ok(fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 50000, `Explosive motion MP4 ${mp4Path} must exist and be real motion video (>50KB)`);
        const gifPath = path.join(root, 'assets', 'og', `highlight-${lang}.gif`);
        assert.ok(fs.existsSync(gifPath) && fs.statSync(gifPath).size > 50000, `Animated gameplay GIF ${gifPath} must exist and be real motion GIF (>50KB)`);
        for (const legacy of ['s-plus', 's', 'a', 'b', 'c']) {
            assert.equal(fs.existsSync(path.join(root, lang, legacy)), false, `Orphaned legacy tier dir /${lang}/${legacy} must stay removed`);
        }
        for (const age of sampleAges) {
            const ageHtml = path.join(root, lang, String(age), 'index.html');
            const ageJpg = path.join(root, 'assets', 'og', `og-${lang}-${age}.jpg`);
            assert.ok(fs.existsSync(ageHtml), `Missing exact-age route ${ageHtml}`);
            assert.ok(fs.existsSync(ageJpg) && fs.statSync(ageJpg).size > 5000, `Missing exact-age OG jpg ${ageJpg}`);
            const stub = fs.readFileSync(ageHtml, 'utf8');
            assert.ok(stub.includes(`og-${lang}-${age}.jpg`), `${ageHtml} must point og:image to og-${lang}-${age}.jpg`);
            assert.ok(stub.includes(`vid-${lang}.mp4`), `${ageHtml} must include og:video vid-${lang}.mp4`);
            assert.ok(stub.includes(`?lang=${lang}`), `${ageHtml} must redirect with ?lang=${lang}`);
        }
    }
});

test('N20-12 (v6.5 Passing-Color 15-Level Round 1 + Visual Intros): Monotonic speeding window, fair touch-time scoring, and visual intro contracts', () => {
    assert.equal(REFLEX_LEVELS.length, 15);
    assert.equal(REFLEX_LEVELS[0].level, 1);
    assert.equal(REFLEX_LEVELS[14].level, 15);
    for (let i = 1; i < REFLEX_LEVELS.length; i++) {
        assert.ok(REFLEX_LEVELS[i].windowMs < REFLEX_LEVELS[i - 1].windowMs, `LV.${i + 1} catch window must shrink strictly`);
        assert.ok(REFLEX_LEVELS[i].decoyMax < REFLEX_LEVELS[i - 1].decoyMax, `LV.${i + 1} decoy flash speed must increase strictly`);
    }

    // Smooth zero-cliff touch-time + level scoring across 15 levels:
    assert.equal(computeReflexReactionMs([], 0, 760), 840);
    const lv1Fast = computeReflexReactionMs([250], 1, 690);
    const lv3Fast = computeReflexReactionMs([340, 340, 340], 3, 575);
    const lv8Med = computeReflexReactionMs([340, 340, 340, 340, 340, 340, 340, 340], 8, 372);
    const lv15Pure = computeReflexReactionMs(Array(15).fill(215), 15, 230);
    assert.ok(lv1Fast >= 500, `1 lucky LV.1 tap must not look elite (${lv1Fast}ms)`);
    assert.ok(lv3Fast >= 520, `LV.3 fail at 340ms must stay below median (${lv3Fast}ms)`);
    assert.ok(lv1Fast > lv8Med && lv3Fast > lv8Med && lv8Med > lv15Pure, 'Effective RT must improve smoothly across cleared levels');
    assert.equal(lv15Pure, 215, 'LV.15 all-clear must equal exact median real touch time');

    const dir = path.dirname(fileURLToPath(import.meta.url));
    const root = path.join(dir, '..');
    const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const appSrc = fs.readFileSync(path.join(root, 'src', 'app.js'), 'utf8');
    const fxSrc = fs.readFileSync(path.join(root, 'src', 'fx.js'), 'utf8');
    assert.ok(htmlSrc.includes('id="r1Lv"') && htmlSrc.includes('id="r1TimerFill"') && htmlSrc.includes('id="introSub"'), 'Round 1 HUD and visual intro subtitle must exist');
    assert.ok(appSrc.includes('startReflexWindowCountdown') && appSrc.includes("handleR1Fail('missed'"), 'Round 1 must pass target color on window timeout');
    assert.ok(fxSrc.includes('demo-r1-stage') && fxSrc.includes('demo-r2-stage') && fxSrc.includes('demo-r3-stage'), 'All 3 rounds must render rich animated visual explainers');
    for (const lang of SUPPORTED_LANGS) {
        assert.ok(I18N[lang].intro1Sub && I18N[lang].intro2Sub && I18N[lang].intro3Sub, `Missing intro subtitles in ${lang}`);
        assert.ok(I18N[lang].r1Missed && I18N[lang].r1AllClear, `Missing Round 1 pass/clear strings in ${lang}`);
    }
});

test('N20-13 (v7.0 High-Speed R1 + Full-Screen VS Duel + Same-Community Victory Prompt): LV.10=255ms, 8-part codec, ?src= routing & VS canvas', () => {
    assert.equal(REFLEX_LEVELS[9].windowMs, 255, 'New LV.10 must match former LV.15 speed (255ms)');
    assert.equal(REFLEX_LEVELS[14].windowMs, 185, 'New LV.15 must push to 185ms godspeed');

    // 8-part VS challenge codec carries full opponent breakdown while preserving 4-part legacy links
    const res = evaluatePerformance({ reactionMs: 360, bestDeltaE: 2.1, memorySpan: 8, memoryLevel: 10, refreshHz: 120 });
    const v7Tok = encodeChallenge(res, { r1Lv: 10, r2Lv: 10, r3Lv: 10 });
    const v7Dec = decodeChallenge(v7Tok);
    assert.equal(v7Dec.topPercent, res.topPercent);
    assert.equal(v7Dec.r1Lv, 10);
    assert.equal(v7Dec.r2Lv, 10);
    assert.equal(v7Dec.r3Lv, 10);
    assert.equal(decodeChallenge('22-310-3.1-8-999-1-1-1'), null);

    // Channel-aware share URL preserves ?src=
    const kakaoUrl = buildLocalizedShareUrl({ lang: 'ko', brainAge: 28, token: v7Tok, src: 'kakao' });
    assert.ok(kakaoUrl.includes('&src=kakao'), 'Share URL must preserve ?src= community tag');

    const dir = path.dirname(fileURLToPath(import.meta.url));
    const root = path.join(dir, '..');
    const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const resUiSrc = fs.readFileSync(path.join(root, 'src', 'result-ui.js'), 'utf8');
    const vsSrc = fs.readFileSync(path.join(root, 'src', 'vs-canvas.js'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
    const stubSample = fs.readFileSync(path.join(root, 'ko', '28', 'index.html'), 'utf8');
    assert.ok(htmlSrc.includes('id="vsWinPrompt"') && htmlSrc.includes('id="vsWinSendBtn"'), 'Victory return prompt must exist in index.html');
    assert.ok(htmlSrc.includes('data-sns="instagram"') && cssSrc.includes('.sns-btn-ig') && cssSrc.includes('.sns-btn-line') && cssSrc.includes('.sns-btn-threads') && cssSrc.includes('.sns-btn-x'), '6-button brand-colored SNS dock with Instagram must exist');
    assert.ok(resUiSrc.includes('resolveReturnChannel') && resUiSrc.includes('shareToInstagram') && resUiSrc.includes('btn-rematch'), 'result-ui.js must route victory replies and Instagram card sharing');
    assert.ok(vsSrc.includes('drawVsReelFrame'), 'vs-canvas.js must export full-screen VS battle card renderer');
    assert.ok(stubSample.includes("q.get('src')"), 'Redirect stubs must forward ?src= parameter');
    const thIntent = buildSnsIntent('threads', { text: 'Top 10%', url: kakaoUrl, lang: 'ko' });
    assert.ok(thIntent.url.includes('&url='), 'Threads intent must pass url= separately for rich OG card preview');

    // 12 culturally localized archetypes across all 5 languages + zero "올라운더" mismatch on bottom-tier scores
    assert.equal(Object.keys(I18N.ko.archetypes).length, 12);
    const failedAll = evaluatePerformance({ reactionMs: 840, bestDeltaE: null, memorySpan: 0, memoryLevel: 0, refreshHz: 60 });
    assert.equal(failedAll.archetypeKey, 'zen_baby', 'Bottom-tier 99% score must get zen_baby instead of balanced_tactician');
    const colorOnly = evaluatePerformance({ reactionMs: 530, bestDeltaE: 1.4, memorySpan: 6, memoryLevel: 7, refreshHz: 60 });
    assert.equal(colorOnly.archetypeKey, 'chromatic_hawk');
    assert.equal(I18N.ko.archetypes.chromatic_hawk.name, '인간 포토샵');
});

test('N20-14 (v8.0 Extreme Viral Engine): Daily PRNG determinism, Card QR/URL watermark, Group Room & Streamer Live Raid, R1 quick-retry, and stub forwarding', () => {
    // 1. Mulberry32 seeded PRNG is 100% deterministic for same seed and diverges for different seeds
    const rngA1 = createSeededRng('daily-2026-11-28:r2:5');
    const rngA2 = createSeededRng('daily-2026-11-28:r2:5');
    const rngB = createSeededRng('daily-2026-11-29:r2:5');
    const seqA1 = [rngA1(), rngA1(), rngA1(), rngA1()];
    const seqA2 = [rngA2(), rngA2(), rngA2(), rngA2()];
    const seqB = [rngB(), rngB(), rngB(), rngB()];
    assert.deepEqual(seqA1, seqA2, 'Same seed must produce identical sequence');
    assert.notDeepEqual(seqA1, seqB, 'Different day seeds must produce distinct sequences');

    // Same-seed color pair is 100% identical across clients
    const p1 = generateCalibratedColorPair(6, createSeededRng('room-ABCD:r2:6'));
    const p2 = generateCalibratedColorPair(6, createSeededRng('room-ABCD:r2:6'));
    assert.equal(p1.baseCss, p2.baseCss);
    assert.equal(p1.oddCss, p2.oddCss);

    const daily = getDailySeedInfo(Date.UTC(2026, 10, 28, 3, 0, 0));
    assert.equal(daily.dayNum, 1);
    assert.equal(daily.seed, 'daily-2026-11-28');

    // 2. Room & Live share URLs stay on clean consumer domain
    const roomUrl = buildRoomShareUrl({ lang: 'ko', code: 'AB12', mode: 'group', src: 'kakao' });
    assert.equal(roomUrl, 'https://wonderpick.github.io/neuro20/ko/?room=AB12&src=kakao');
    const liveUrl = buildRoomShareUrl({ lang: 'en', code: 'XY99', mode: 'live', src: 'live' });
    assert.equal(liveUrl, 'https://wonderpick.github.io/neuro20/en/?live=XY99&src=live');

    // 3. Static asset contracts: QR/URL footer watermark, repaintFinal, Group Room, Live Raid, R1 Quick Retry, and stub forwarding
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const root = path.join(dir, '..');
    const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const appSrc = fs.readFileSync(path.join(root, 'src', 'app.js'), 'utf8');
    const resUiSrc = fs.readFileSync(path.join(root, 'src', 'result-ui.js'), 'utf8');
    const videoSrc = fs.readFileSync(path.join(root, 'src', 'share-video.js'), 'utf8');
    const vsSrc = fs.readFileSync(path.join(root, 'src', 'vs-canvas.js'), 'utf8');
    const baseStub = fs.readFileSync(path.join(root, 'ko', 'index.html'), 'utf8');
    const ageStub = fs.readFileSync(path.join(root, 'ko', '28', 'index.html'), 'utf8');

    assert.ok(videoSrc.includes('wonderpick.github.io/neuro20') && videoSrc.includes('ctx.drawImage(qrCanvas') && videoSrc.includes('repaintFinal'), 'Personal card must draw URL + QR watermark and support async repaintFinal');
    assert.ok(vsSrc.includes('wonderpick.github.io/neuro20') && vsSrc.includes('ctx.drawImage(qrCanvas'), 'VS battle card must draw URL + QR watermark');
    assert.ok(resUiSrc.includes('repaintFinal') && resUiSrc.includes('cardTag') && resUiSrc.includes('renderRoomResultBox'), 'result-ui.js must redraw live rank, pass cardTag, and render room leaderboard');
    assert.ok(appSrc.includes('createSeededRng') && appSrc.includes('getDailySeedInfo') && appSrc.includes('createRoomController'), 'app.js must wire seeded PRNG and room/live raid controller');
    assert.ok(appSrc.includes('/^[A-Z0-9]{4,8}$/') && !appSrc.includes('/^[A-Z0-9]{4}$/'), 'app.js must accept 4..8 char room & live codes (never reject 5-char group rooms!)');
    assert.ok(appSrc.includes('state.playSeed = state.activeSeed'), 'app.js must snapshot playSeed at round 1 start to prevent mid-game polling mutation');
    const roomUiSrc = fs.readFileSync(path.join(root, 'src', 'room-ui.js'), 'utf8');
    assert.ok(roomUiSrc.includes('roomHostToken') && roomUiSrc.includes("joinNickInput.placeholder = t.roomNickPlaceholder") && roomUiSrc.includes('roundChanged'), 'room-ui.js must pass hostToken, localize join nickname, and guard round skew');
    assert.ok(htmlSrc.includes('id="roomResultBox"') && htmlSrc.includes('id="liveRaidPanel"') && htmlSrc.includes('id="r1QuickRetryBtn"') && htmlSrc.includes('id="openLiveRaidBtn"'), 'index.html must include Group Room, Live Raid, and R1 Quick Retry UI');
    assert.ok(baseStub.includes("q.get('room')") && baseStub.includes("q.get('live')"), 'Base stubs must forward ?room= and ?live=');
    assert.ok(ageStub.includes("q.get('room')") && ageStub.includes("q.get('live')"), 'Age stubs must forward ?room= and ?live=');
});
