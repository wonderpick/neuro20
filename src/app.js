/**
 * Neuro20 v5.0 — Lean Consumer Arcade Gameplay Controller (Rounds 1–3 + Intro Demos)
 * Result reveal, 1:1 VS Duel, 5s Video Studio, and 5-SNS sharing live in ./result-ui.js.
 */
import {
    COLOR_LEVELS,
    decodeChallenge,
    generateCalibratedColorPair,
    median,
    MEMORY_LEVELS,
} from './science.js';
import {
    detectBrowserLang,
    fmt,
    I18N,
    SUPPORTED_LANGS,
    TARGET_COLORS,
} from './i18n.js';
import {
    clearFxCanvas,
    isSoundEnabled,
    PENTATONIC_HZ,
    playLevelClearChime,
    playTone,
    setSoundEnabled,
    spawnSpark,
    startIntroDemo,
    stopIntroDemo,
    unlockAudio,
} from './fx.js';
import { detectDeviceType, fetchGlobalStats } from './telemetry.js';
import { createResultController } from './result-ui.js';

const R1_PROFILES = [
    { tier: 'easy', minDecoys: 0, maxDecoys: 6, minMs: 440, maxMs: 740 },
    { tier: 'easy', minDecoys: 0, maxDecoys: 6, minMs: 400, maxMs: 700 },
    { tier: 'normal', minDecoys: 0, maxDecoys: 6, minMs: 360, maxMs: 640 },
    { tier: 'hard', minDecoys: 0, maxDecoys: 6, minMs: 320, maxMs: 580 },
    { tier: 'extreme', minDecoys: 0, maxDecoys: 6, minMs: 280, maxMs: 520 },
];

const state = {
    lang: detectBrowserLang(),
    device: detectDeviceType(),
    refreshHz: 60,
    challenger: null,
    globalStats: null,
    liveRunStats: null,
    toastTimer: null,
    pendingRound: 1,
    targetColor: TARGET_COLORS[0],
    lastTargetKey: null,
    r1Trials: [],
    r1Phase: 'idle',
    r1Timer: null,
    r1Raf: null,
    r1GoAt: 0,
    r1LastDecoyKey: null,
    r2Level: 0,
    r2ClearedLevel: 0,
    r2BestDeltaE: null,
    r2Locked: false,
    r2OddIdx: 0,
    r2CurrentPair: null,
    r2Timer: null,
    r2CountdownRaf: null,
    r2DeadlineAt: 0,
    r2DurationMs: 10000,
    r3Idx: 0,
    r3ClearedLevel: 0,
    r3MaxSpan: 0,
    r3TargetSet: new Set(),
    r3Picked: new Set(),
    r3Phase: 'idle',
    r3Timers: [],
    r3CountdownRaf: null,
    r3DeadlineAt: 0,
    r3DurationMs: 6000,
    noiseRaf: null,
    scanTimer: null,
    ageAnimRaf: null,
    lastResult: null,
    lastIsNewBest: false,
    submitSeq: 0,
    videoJob: null,
    cachedVideoKey: '',
    cachedVideoAsset: null,
};

const $ = (id) => document.getElementById(id);

function getT() {
    return I18N[state.lang] || I18N.en;
}

function getTargetColorName() {
    const t = getT();
    return (t.colors && t.colors[state.targetColor.key]) || state.targetColor.key.toUpperCase();
}

function pickRandomTargetColor() {
    const pool = TARGET_COLORS.filter((c) => c.key !== state.lastTargetKey);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || TARGET_COLORS[0];
    state.targetColor = chosen;
    state.lastTargetKey = chosen.key;
    return chosen;
}

function measureRefreshRate() {
    const deltas = [];
    let prev = 0;
    const step = (now) => {
        if (prev > 0) deltas.push(now - prev);
        prev = now;
        if (deltas.length < 22) requestAnimationFrame(step);
        else {
            const stable = deltas.slice(2).filter((d) => d > 2 && d < 50);
            const med = median(stable);
            if (med > 0) {
                const hz = Math.round(1000 / med);
                if (hz >= 45 && hz <= 360) state.refreshHz = hz;
            }
        }
    };
    requestAnimationFrame(step);
}

function updateStageBar(roundNum, pct) {
    const bar = $('stageBar');
    if (roundNum === 0) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    for (let i = 1; i <= 3; i++) {
        const fill = $(`sb${i}`).querySelector('.sb-fill');
        if (i < roundNum) fill.style.width = '100%';
        else if (i === roundNum) fill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
        else fill.style.width = '0%';
    }
}

function showScreen(id) {
    if (id !== 'screenIntro') stopIntroDemo();
    for (const el of document.querySelectorAll('.screen')) {
        el.classList.toggle('active', el.id === id);
    }
    if (id === 'screenLanding' || id === 'screenResult') updateStageBar(0, 0);
}

function applyTierBadge(el, tierKey) {
    const t = getT();
    el.className = `tier-tag t-${tierKey}`;
    el.textContent = (t.tiers && t.tiers[tierKey]) || tierKey.toUpperCase();
}

function showArenaPop(elId, text) {
    const el = $(elId);
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
}

function renderLiveCounter() {
    const pill = $('liveCountPill');
    if (!state.globalStats || !Number.isFinite(state.globalStats.totalRuns) || state.globalStats.totalRuns < 1) {
        pill.classList.add('hidden');
        return;
    }
    $('liveCountText').textContent = fmt(getT().liveCountPill, { n: state.globalStats.totalRuns.toLocaleString() });
    pill.classList.remove('hidden');
}

function clearTimers({ keepFx = false } = {}) {
    stopIntroDemo();
    if (state.r1Timer) { clearTimeout(state.r1Timer); state.r1Timer = null; }
    if (state.r1Raf) { cancelAnimationFrame(state.r1Raf); state.r1Raf = null; }
    if (state.r2Timer) { clearTimeout(state.r2Timer); state.r2Timer = null; }
    if (state.r2CountdownRaf) { cancelAnimationFrame(state.r2CountdownRaf); state.r2CountdownRaf = null; }
    for (const id of state.r3Timers) clearTimeout(id);
    state.r3Timers = [];
    if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
    if (state.noiseRaf) { cancelAnimationFrame(state.noiseRaf); state.noiseRaf = null; }
    if (state.scanTimer) { clearTimeout(state.scanTimer); state.scanTimer = null; }
    if (state.ageAnimRaf) { cancelAnimationFrame(state.ageAnimRaf); state.ageAnimRaf = null; }
    if (!keepFx) clearFxCanvas();
}

const resultCtrl = createResultController({ state, getT, showScreen, clearTimers, renderLiveCounter });

function renderLangBar() {
    const bar = $('langBar');
    bar.innerHTML = '';
    for (const code of SUPPORTED_LANGS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `lang-btn${state.lang === code ? ' active' : ''}`;
        btn.textContent = code.toUpperCase();
        btn.addEventListener('click', () => {
            state.lang = code;
            state.cachedVideoKey = '';
            state.cachedVideoAsset = null;
            applyI18n();
            if ($('screenIntro').classList.contains('active')) renderIntroContent(state.pendingRound);
            else if ($('screenR1').classList.contains('active')) updateR1TargetPin();
            else if (state.lastResult && $('screenResult').classList.contains('active')) {
                resultCtrl.renderResult(state.lastResult, { animate: false, isNewBest: state.lastIsNewBest });
                if (state.liveRunStats) resultCtrl.renderLiveGlobalRank(state.liveRunStats);
            }
        });
        bar.appendChild(btn);
    }
}

function applyI18n() {
    const t = getT();
    document.documentElement.lang = state.lang;
    for (const el of document.querySelectorAll('[data-i18n]')) {
        const key = el.getAttribute('data-i18n');
        if (t[key]) el.textContent = t[key];
    }

    const soundOn = isSoundEnabled();
    $('soundIconOn').classList.toggle('hidden', !soundOn);
    $('soundIconOff').classList.toggle('hidden', soundOn);
    $('soundToggle').setAttribute('aria-label', soundOn ? t.soundOn : t.soundOff);
    $('soundToggle').setAttribute('aria-pressed', String(soundOn));

    if (state.challenger) {
        $('challengerKicker').textContent = t.challengerKicker;
        $('challengerTitle').textContent = fmt(t.challengerTitle, { age: state.challenger.brainAge });
        $('challengerSub').textContent = t.challengerSub;
        $('challengerCard').classList.remove('hidden');
    } else {
        $('challengerCard').classList.add('hidden');
    }

    renderLiveCounter();
    renderLangBar();
}

/* ================= PER-ROUND BRIEFING (LIVE DEMOS) ================= */
function renderIntroContent(roundNum) {
    const t = getT();
    $('introKicker').textContent = fmt(t.introKicker, { n: roundNum });
    const goBtn = $('introGoBtn');
    startIntroDemo(roundNum, $('introVisual'), state.targetColor);

    if (roundNum === 1) {
        const cName = getTargetColorName();
        $('introTitle').textContent = fmt(t.intro1Title, { color: cName });
        $('introDesc').textContent = fmt(t.intro1Desc, { color: cName });
        $('introMeta').textContent = t.intro1Meta;
        goBtn.style.background = state.targetColor.hex;
        goBtn.style.color = state.targetColor.darkText ? '#05130D' : '#FFFFFF';
    } else if (roundNum === 2) {
        $('introTitle').textContent = t.intro2Title;
        $('introDesc').textContent = t.intro2Desc;
        $('introMeta').textContent = t.intro2Meta;
        goBtn.style.background = '';
        goBtn.style.color = '';
    } else {
        $('introTitle').textContent = t.intro3Title;
        $('introDesc').textContent = t.intro3Desc;
        $('introMeta').textContent = t.intro3Meta;
        goBtn.style.background = '';
        goBtn.style.color = '';
    }
    goBtn.textContent = t.roundStartBtn;
}

function showRoundIntro(roundNum) {
    clearTimers({ keepFx: true });
    if (roundNum === 1) pickRandomTargetColor();
    state.pendingRound = roundNum;
    renderIntroContent(roundNum);
    updateStageBar(roundNum, 4);
    showScreen('screenIntro');
}

function launchPendingRound() {
    unlockAudio();
    if (state.pendingRound === 1) startRound1();
    else if (state.pendingRound === 2) startRound2();
    else startRound3();
}

/* ================= ROUND 1: RANDOM 6-HUE TARGET REFLEX ================= */
function updateR1TargetPin() {
    $('r1TargetDot').style.background = state.targetColor.hex;
    $('r1TargetDot').style.color = state.targetColor.hex;
    $('r1TargetName').textContent = fmt(getT().r1TargetPin, { color: getTargetColorName() });
}

function updateR1Hud() {
    const dots = $('r1Dots').querySelectorAll('span');
    dots.forEach((d, i) => d.classList.toggle('done', i < state.r1Trials.length));
    const prof = R1_PROFILES[Math.min(state.r1Trials.length, R1_PROFILES.length - 1)];
    applyTierBadge($('r1Tier'), prof.tier);
    updateR1TargetPin();
    updateStageBar(1, (state.r1Trials.length / R1_PROFILES.length) * 100);
}

function startRound1() {
    clearTimers();
    state.r1Trials = [];
    state.r1LastDecoyKey = null;
    showScreen('screenR1');
    updateR1Hud();
    scheduleNextReflexTrial();
}

function scheduleNextReflexTrial() {
    clearTimers({ keepFx: true });
    if (!$('screenR1').classList.contains('active')) return;
    const t = getT();
    const prof = R1_PROFILES[Math.min(state.r1Trials.length, R1_PROFILES.length - 1)];
    state.r1Phase = 'wait';

    const pad = $('reflexPad');
    pad.className = 'reflex-pad state-wait';
    $('reflexRing').className = 'reflex-ring';
    $('reflexLabel').textContent = t.r1Wait;
    $('reflexHint').textContent = '';

    const decoyPool = TARGET_COLORS.filter((c) => c.key !== state.targetColor.key);
    const decoyCount = prof.minDecoys + Math.floor(Math.random() * (prof.maxDecoys - prof.minDecoys + 1));
    let stepIdx = 0;

    const runStep = () => {
        state.r1Timer = null;
        if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;

        if (stepIdx < decoyCount) {
            let candidates = decoyPool.filter((c) => c.key !== state.r1LastDecoyKey);
            if (candidates.length === 0) candidates = decoyPool;
            const decoy = candidates[Math.floor(Math.random() * candidates.length)];
            state.r1LastDecoyKey = decoy.key;

            pad.className = `reflex-pad ${decoy.cls}`;
            $('reflexLabel').textContent = t.r1Decoys[stepIdx % t.r1Decoys.length];
            $('reflexHint').textContent = '';
            playTone(270 + (stepIdx % 5) * 32, 0.035, 'sine', 0.04);

            stepIdx++;
            const delay = prof.minMs + Math.floor(Math.random() * (prof.maxMs - prof.minMs));
            state.r1Timer = setTimeout(runStep, delay);
        } else {
            state.r1Raf = requestAnimationFrame(() => {
                state.r1Raf = null;
                if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;
                state.r1Phase = 'go';
                state.r1GoAt = performance.now();
                pad.className = `reflex-pad ${state.targetColor.cls} state-go`;
                $('reflexLabel').textContent = t.r1Go;
                $('reflexHint').textContent = '';
                playTone(920, 0.05, 'triangle', 0.06);
            });
        }
    };

    const initialDelay = 420 + Math.floor(Math.random() * 440);
    state.r1Timer = setTimeout(runStep, initialDelay);
}

function triggerEarlyFalseStart() {
    clearTimers({ keepFx: true });
    const t = getT();
    state.r1Phase = 'early';
    $('reflexPad').className = 'reflex-pad state-early';
    $('reflexLabel').textContent = t.r1Early;
    $('reflexHint').textContent = fmt(t.r1EarlyHint, { color: getTargetColorName() });
    playTone(175, 0.14, 'sawtooth', 0.07);
    state.r1Timer = setTimeout(scheduleNextReflexTrial, 820);
}

function handleReflexTrigger() {
    if (!$('screenR1').classList.contains('active')) return;
    if (state.r1Phase === 'wait') { triggerEarlyFalseStart(); return; }

    if (state.r1Phase === 'go') {
        const rawMs = Math.round(performance.now() - state.r1GoAt);
        if (rawMs < 100) { triggerEarlyFalseStart(); return; }
        clearTimers({ keepFx: true });
        state.r1Phase = 'pause';
        state.r1Trials.push(rawMs);

        const t = getT();
        const pad = $('reflexPad');
        pad.className = 'reflex-pad state-result hit-punch';
        $('reflexRing').className = 'reflex-ring burst';

        const verdicts = t.r1HitVerdicts;
        const verdict = rawMs <= 290 ? verdicts[0] : (rawMs <= 360 ? verdicts[1] : (rawMs <= 440 ? verdicts[2] : verdicts[3]));
        $('reflexLabel').textContent = verdict;
        $('reflexHint').textContent = `${state.r1Trials.length} / ${R1_PROFILES.length}`;

        updateR1Hud();
        const rect = pad.getBoundingClientRect();
        spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, [state.targetColor.hex, '#FAFAFA'], 18);
        playTone(PENTATONIC_HZ[state.r1Trials.length % PENTATONIC_HZ.length], 0.08, 'triangle', 0.07);

        state.r1Timer = setTimeout(() => {
            state.r1Timer = null;
            if (!$('screenR1').classList.contains('active')) return;
            if (state.r1Trials.length >= R1_PROFILES.length) showRoundIntro(2);
            else scheduleNextReflexTrial();
        }, 520);
    }
}

/* ================= ROUND 2: 12-LEVEL ODD SHADE HUNTER ================= */
function startRound2() {
    clearTimers({ keepFx: true });
    state.r2Level = 0;
    state.r2ClearedLevel = 0;
    state.r2BestDeltaE = null;
    state.r2Locked = false;
    $('r2Streak').classList.add('hidden');
    $('r2Pop').classList.add('hidden');
    showScreen('screenR2');
    renderColorLevel();
}

function startColorCountdown(timeSec) {
    if (state.r2CountdownRaf) { cancelAnimationFrame(state.r2CountdownRaf); state.r2CountdownRaf = null; }
    state.r2DurationMs = timeSec * 1000;
    state.r2DeadlineAt = performance.now() + state.r2DurationMs;
    const fill = $('r2TimerFill');
    fill.classList.remove('danger');
    fill.style.width = '100%';

    const tick = (now) => {
        if (state.r2Locked || !$('screenR2').classList.contains('active')) { state.r2CountdownRaf = null; return; }
        const rem = Math.max(0, state.r2DeadlineAt - now);
        fill.style.width = `${((rem / state.r2DurationMs) * 100).toFixed(1)}%`;
        fill.classList.toggle('danger', rem < 2500);
        if (rem <= 0) { state.r2CountdownRaf = null; handleColorFail(true); return; }
        state.r2CountdownRaf = requestAnimationFrame(tick);
    };
    state.r2CountdownRaf = requestAnimationFrame(tick);
}

function renderColorLevel() {
    if (!$('screenR2').classList.contains('active')) return;
    const pair = generateCalibratedColorPair(state.r2Level);
    state.r2CurrentPair = pair;
    state.r2Locked = false;

    const totalTiles = pair.gridSize * pair.gridSize;
    state.r2OddIdx = Math.floor(Math.random() * totalTiles);

    $('r2Lv').textContent = `LV. ${pair.level}`;
    applyTierBadge($('r2Tier'), pair.tier);
    if (state.r2Level >= 2) {
        $('r2Streak').textContent = fmt(getT().r2Combo, { n: state.r2Level });
        $('r2Streak').classList.remove('hidden');
    } else {
        $('r2Streak').classList.add('hidden');
    }
    $('colorStatus').textContent = '';
    updateStageBar(2, (state.r2Level / COLOR_LEVELS.length) * 100);

    const grid = $('colorGrid');
    grid.className = `color-grid grid-${pair.gridSize}`;
    grid.innerHTML = '';

    for (let i = 0; i < totalTiles; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-tile';
        btn.style.setProperty('--i', String(i % 16));
        btn.style.backgroundColor = i === state.r2OddIdx ? pair.oddCss : pair.baseCss;
        btn.setAttribute('aria-label', `Tile ${i + 1}`);
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            onColorTilePick(i, btn);
        });
        grid.appendChild(btn);
    }
    startColorCountdown(pair.timeSec);
}

function handleColorFail(isTimeout = false, wrongBtn = null) {
    if (state.r2Locked || !$('screenR2').classList.contains('active')) return;
    state.r2Locked = true;
    if (state.r2CountdownRaf) { cancelAnimationFrame(state.r2CountdownRaf); state.r2CountdownRaf = null; }
    const t = getT();
    if (wrongBtn) wrongBtn.classList.add('wrong-tile');
    const tiles = $('colorGrid').querySelectorAll('.color-tile');
    if (tiles[state.r2OddIdx]) tiles[state.r2OddIdx].classList.add('reveal-odd');
    $('colorStatus').textContent = fmt(isTimeout ? t.r2Timeout : t.r2Miss, { lv: state.r2Level + 1 });
    playTone(205, 0.14, 'triangle', 0.075);

    state.r2Timer = setTimeout(() => {
        state.r2Timer = null;
        if (!$('screenR2').classList.contains('active')) return;
        showRoundIntro(3);
    }, 820);
}

function onColorTilePick(idx, btnEl) {
    if (state.r2Locked || !$('screenR2').classList.contains('active')) return;
    if (idx === state.r2OddIdx) {
        state.r2Locked = true;
        if (state.r2CountdownRaf) { cancelAnimationFrame(state.r2CountdownRaf); state.r2CountdownRaf = null; }
        state.r2BestDeltaE = state.r2CurrentPair.actualDeltaE;
        state.r2ClearedLevel = state.r2Level + 1;
        btnEl.classList.add('correct-flash');

        const rect = btnEl.getBoundingClientRect();
        spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, [state.r2CurrentPair.oddCss, '#FAFAFA', '#00E599'], 16);
        const popWords = getT().r2PopWords;
        showArenaPop('r2Pop', popWords[state.r2Level % popWords.length]);
        playTone(PENTATONIC_HZ[state.r2Level % PENTATONIC_HZ.length], 0.075, 'triangle', 0.07);

        state.r2Level++;
        if (state.r2Level >= COLOR_LEVELS.length) {
            updateStageBar(2, 100);
            playLevelClearChime();
            state.r2Timer = setTimeout(() => {
                state.r2Timer = null;
                if (!$('screenR2').classList.contains('active')) return;
                showRoundIntro(3);
            }, 380);
        } else {
            state.r2Timer = setTimeout(() => {
                state.r2Timer = null;
                if (!$('screenR2').classList.contains('active')) return;
                renderColorLevel();
            }, 240);
        }
    } else {
        handleColorFail(false, btnEl);
    }
}

/* ================= ROUND 3: 10-LEVEL TIMED MEMORY MATRIX ================= */
function startStaticNoiseLoop() {
    const canvas = $('noiseCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cell = 12;

    const renderFrame = () => {
        for (let y = 0; y < h; y += cell) {
            for (let x = 0; x < w; x += cell) {
                const v = Math.random();
                ctx.fillStyle = v > 0.62 ? '#F4F4F5' : (v > 0.30 ? '#52525B' : '#0A0A0D');
                ctx.fillRect(x, y, cell, cell);
            }
        }
    };
    const draw = () => {
        if (state.r3Phase !== 'mask') { state.noiseRaf = null; return; }
        renderFrame();
        state.noiseRaf = requestAnimationFrame(draw);
    };
    renderFrame();
    state.noiseRaf = requestAnimationFrame(draw);
}

function startRound3() {
    clearTimers({ keepFx: true });
    state.r3Idx = 0;
    state.r3ClearedLevel = 0;
    state.r3MaxSpan = 0;
    $('r3Pop').classList.add('hidden');
    showScreen('screenR3');
    runMemoryLevel();
}

function startMemoryCountdown(recallSec) {
    if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
    state.r3DurationMs = recallSec * 1000;
    state.r3DeadlineAt = performance.now() + state.r3DurationMs;
    const fill = $('r3TimerFill');
    fill.classList.remove('danger');
    fill.style.width = '100%';

    const tick = (now) => {
        if (state.r3Phase !== 'recall' || !$('screenR3').classList.contains('active')) { state.r3CountdownRaf = null; return; }
        const rem = Math.max(0, state.r3DeadlineAt - now);
        fill.style.width = `${((rem / state.r3DurationMs) * 100).toFixed(1)}%`;
        fill.classList.toggle('danger', rem < 2000);
        if (rem <= 0) { state.r3CountdownRaf = null; handleMemFail(true, null); return; }
        state.r3CountdownRaf = requestAnimationFrame(tick);
    };
    state.r3CountdownRaf = requestAnimationFrame(tick);
}

function handleMemFail(isTimeout = false, wrongCellEl = null) {
    if (state.r3Phase !== 'recall' || !$('screenR3').classList.contains('active')) return;
    if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
    state.r3Phase = 'done';
    if (wrongCellEl) wrongCellEl.classList.add('wrong');
    const cells = $('memGrid').querySelectorAll('.mem-cell');
    for (const targetIdx of state.r3TargetSet) {
        if (!state.r3Picked.has(targetIdx) && cells[targetIdx]) cells[targetIdx].classList.add('missed-reveal');
    }
    const t = getT();
    $('memStatus').textContent = fmt(isTimeout ? t.r3Timeout : t.r3Fail, { lv: state.r3ClearedLevel });
    playTone(195, 0.14, 'sawtooth', 0.07);
    const tEnd = setTimeout(() => {
        if (!$('screenR3').classList.contains('active')) return;
        resultCtrl.finishAllRounds();
    }, 820);
    state.r3Timers.push(tEnd);
}

function runMemoryLevel() {
    if (!$('screenR3').classList.contains('active')) return;
    if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
    const t = getT();
    const cfg = MEMORY_LEVELS[state.r3Idx];
    const totalCells = cfg.gridSize * cfg.gridSize;
    state.r3TargetSet = new Set();
    state.r3Picked = new Set();
    state.r3Phase = 'watch';

    while (state.r3TargetSet.size < cfg.span) state.r3TargetSet.add(Math.floor(Math.random() * totalCells));

    $('r3Lv').textContent = `LV. ${cfg.level}`;
    applyTierBadge($('r3Tier'), cfg.tier);
    $('r3Count').textContent = `${cfg.span} ${t.m3Unit}`;
    $('memStatus').textContent = fmt(t.r3Watch, { n: cfg.span });
    $('memMask').classList.add('hidden');
    const r3Fill = $('r3TimerFill');
    r3Fill.classList.remove('danger');
    r3Fill.style.width = '100%';
    updateStageBar(3, (state.r3Idx / MEMORY_LEVELS.length) * 100);

    const grid = $('memGrid');
    grid.className = `mem-grid mg-${cfg.gridSize}`;
    grid.innerHTML = '';

    for (let i = 0; i < totalCells; i++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `mem-cell${state.r3TargetSet.has(i) ? ' lit' : ''}`;
        cell.setAttribute('aria-label', `Cell ${i + 1}`);
        cell.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            onMemCellPick(i, cell);
        });
        grid.appendChild(cell);
    }

    playTone(460, 0.055, 'sine', 0.05);

    const t1 = setTimeout(() => {
        if (!$('screenR3').classList.contains('active') || state.r3Phase !== 'watch') return;
        for (const c of grid.children) c.classList.remove('lit');
        state.r3Phase = 'mask';
        $('memMask').classList.remove('hidden');
        $('memStatus').textContent = '';
        startStaticNoiseLoop();

        const t2 = setTimeout(() => {
            if (!$('screenR3').classList.contains('active') || state.r3Phase !== 'mask') return;
            state.r3Phase = 'recall';
            if (state.noiseRaf) { cancelAnimationFrame(state.noiseRaf); state.noiseRaf = null; }
            $('memMask').classList.add('hidden');
            $('memStatus').textContent = fmt(t.r3Recall, { left: cfg.span });
            playTone(680, 0.04, 'triangle', 0.045);
            startMemoryCountdown(cfg.recallSec);
        }, 280);
        state.r3Timers.push(t2);
    }, cfg.showMs);
    state.r3Timers.push(t1);
}

function onMemCellPick(idx, cellEl) {
    if (state.r3Phase !== 'recall' || !$('screenR3').classList.contains('active')) return;
    if (state.r3Picked.has(idx)) return;
    const t = getT();

    if (state.r3TargetSet.has(idx)) {
        state.r3Picked.add(idx);
        cellEl.classList.add('picked');
        const rect = cellEl.getBoundingClientRect();
        spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#22D3EE', '#00E599'], 12);
        playTone(PENTATONIC_HZ[(state.r3Picked.size - 1) % PENTATONIC_HZ.length], 0.06, 'sine', 0.065);

        const left = state.r3TargetSet.size - state.r3Picked.size;
        if (left === 0) {
            if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
            state.r3MaxSpan = state.r3TargetSet.size;
            state.r3ClearedLevel = state.r3Idx + 1;
            state.r3Phase = 'done';
            state.r3Idx++;

            for (const c of $('memGrid').querySelectorAll('.mem-cell.picked')) c.classList.add('clear-pulse');
            showArenaPop('r3Pop', t.r3Clear);
            playLevelClearChime();
            $('memStatus').textContent = t.r3Clear;

            const tNext = setTimeout(() => {
                if (!$('screenR3').classList.contains('active')) return;
                if (state.r3Idx >= MEMORY_LEVELS.length) resultCtrl.finishAllRounds();
                else runMemoryLevel();
            }, 380);
            state.r3Timers.push(tNext);
        } else {
            $('memStatus').textContent = fmt(t.r3Recall, { left });
        }
    } else {
        handleMemFail(false, cellEl);
    }
}

/* ================= INIT ================= */
function init() {
    measureRefreshRate();
    const params = new URLSearchParams(window.location.search);
    const forcedLang = (params.get('lang') || '').trim().toLowerCase();
    if (SUPPORTED_LANGS.includes(forcedLang)) state.lang = forcedLang;
    if (params.has('c')) state.challenger = decodeChallenge(params.get('c'));

    applyI18n();
    resultCtrl.bindResultListeners();

    fetchGlobalStats().then((stats) => {
        if (!stats) return;
        state.globalStats = stats;
        renderLiveCounter();
    });

    $('brandHomeBtn').addEventListener('click', () => {
        clearTimers();
        resultCtrl.closeVideoStudio();
        showScreen('screenLanding');
    });
    $('startBtn').addEventListener('click', () => {
        unlockAudio();
        showRoundIntro(1);
    });
    $('introGoBtn').addEventListener('click', launchPendingRound);
    $('retryBtn').addEventListener('click', () => {
        unlockAudio();
        resultCtrl.closeVideoStudio();
        showRoundIntro(1);
    });
    $('soundToggle').addEventListener('click', () => {
        setSoundEnabled(!isSoundEnabled());
        if (isSoundEnabled()) unlockAudio();
        applyI18n();
    });
    $('reflexPad').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handleReflexTrigger();
    });

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape' && !$('videoModal').classList.contains('hidden')) {
            resultCtrl.closeVideoStudio();
            return;
        }
        if (e.code === 'Space' && !e.repeat) {
            if ($('screenR1').classList.contains('active')) {
                e.preventDefault();
                handleReflexTrigger();
            } else if ($('screenIntro').classList.contains('active')) {
                e.preventDefault();
                launchPendingRound();
            }
        }
    });
}

init();
