/**
 * Neuro20 Interactive Psychophysics App Controller (Hardened L3)
 * - Median-frame rAF Hz detector (immune to initial layout GC hiccups)
 * - Synchronous Web Audio unlock inside user click gesture (iOS Safari safe)
 * - Strict rAF + timeout tracking & active-screen guards (zero phantom timers)
 * - Anti-cheat e.repeat ignore & <100ms anticipatory false-start guard
 * - Honest Level-1 Color failure (>15.0) & honest Stage-1 Memory failure (0 tiles)
 */
import {
    COLOR_LEVELS,
    decodeChallenge,
    encodeChallenge,
    evaluatePerformance,
    generateCalibratedColorPair,
    median,
} from './science.js';
import { detectBrowserLang, fmt, I18N, SUPPORTED_LANGS } from './i18n.js';
import { renderResultCardDataUrl } from './share-card.js';

const CANONICAL_URL = 'https://wonderpick.github.io/neuro20/';

const state = {
    lang: detectBrowserLang(),
    sound: true,
    refreshHz: 60,
    challenger: null,
    toastTimer: null,
    // Round 1 SVRT
    r1Trials: [],
    r1Phase: 'idle', // idle | wait | go | early | pause
    r1Timer: null,
    r1Raf: null,
    r1GoAt: 0,
    // Round 2 Color JND
    r2Level: 0,
    r2BestDeltaE: null,
    r2Locked: false,
    r2OddIdx: 0,
    r2CurrentPair: null,
    r2Timer: null,
    // Round 3 VPT Memory
    r3Stages: [4, 5, 6],
    r3Idx: 0,
    r3MaxSpan: 0,
    r3TargetSet: new Set(),
    r3Picked: new Set(),
    r3Phase: 'idle', // watch | mask | recall | done
    r3Timers: [],
    // Final result
    lastResult: null,
};

const $ = (id) => document.getElementById(id);

/* Lightweight zero-asset Web Audio synthesizer (iOS Safari gesture-unlocked) */
let audioCtx = null;
function unlockAudio() {
    if (!state.sound) return;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
    } catch {}
}

function playTone(freq, duration = 0.07, type = 'sine', gainVal = 0.08) {
    if (!state.sound || !audioCtx) return;
    try {
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch {}
}

/** Measure live monitor refresh rate (Hz) via median rAF delta (skipping first 2 load frames) */
function measureRefreshRate() {
    const deltas = [];
    let prev = 0;
    const step = (now) => {
        if (prev > 0) deltas.push(now - prev);
        prev = now;
        if (deltas.length < 22) {
            requestAnimationFrame(step);
        } else {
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

function showScreen(id) {
    for (const el of document.querySelectorAll('.screen')) {
        el.classList.toggle('active', el.id === id);
    }
}

function getT() {
    return I18N[state.lang] || I18N.en;
}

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
            applyI18n();
            if (state.lastResult && $('screenResult').classList.contains('active')) {
                renderResult(state.lastResult);
            }
        });
        bar.appendChild(btn);
    }
}

function formatDeltaEDisplay(res) {
    return res.colorUnresolved ? '>15.0' : `${res.metrics.bestDeltaE}`;
}

function applyI18n() {
    const t = getT();
    document.documentElement.lang = state.lang;
    for (const el of document.querySelectorAll('[data-i18n]')) {
        const key = el.getAttribute('data-i18n');
        if (t[key]) el.textContent = t[key];
    }
    $('r1Tag').textContent = fmt(t.roundTag, { n: 1 });
    $('r2Tag').textContent = fmt(t.roundTag, { n: 2 });
    $('r3Tag').textContent = fmt(t.roundTag, { n: 3 });
    $('soundToggle').textContent = state.sound ? '🔊' : '🔇';
    $('soundToggle').setAttribute('aria-label', state.sound ? t.soundOn : t.soundOff);
    $('soundToggle').setAttribute('aria-pressed', String(state.sound));

    if (state.challenger) {
        const b = $('challengerBanner');
        b.textContent = fmt(t.challengerBanner, {
            age: state.challenger.brainAge,
            rt: state.challenger.reactionMs,
            de: state.challenger.bestDeltaE >= 20 ? '>15.0' : state.challenger.bestDeltaE,
            span: state.challenger.memorySpan,
        });
        b.classList.remove('hidden');
    }
    renderLangBar();
}

function clearTimers() {
    if (state.r1Timer) {
        clearTimeout(state.r1Timer);
        state.r1Timer = null;
    }
    if (state.r1Raf) {
        cancelAnimationFrame(state.r1Raf);
        state.r1Raf = null;
    }
    if (state.r2Timer) {
        clearTimeout(state.r2Timer);
        state.r2Timer = null;
    }
    for (const id of state.r3Timers) clearTimeout(id);
    state.r3Timers = [];
}

/* ================= ROUND 1: SVRT ================= */
function startRound1() {
    unlockAudio();
    clearTimers();
    state.r1Trials = [];
    showScreen('screenR1');
    scheduleNextReflexTrial();
}

function scheduleNextReflexTrial() {
    clearTimers();
    if (!$('screenR1').classList.contains('active')) return;
    const t = getT();
    state.r1Phase = 'wait';
    const pad = $('reflexPad');
    pad.className = 'reflex-pad state-wait';
    $('reflexLabel').textContent = t.r1Wait;
    $('reflexSub').textContent = `${state.r1Trials.length} / 3`;
    $('r1TrialsHud').textContent = `${state.r1Trials.length} / 3`;

    const delay = 1100 + Math.floor(Math.random() * 1300);
    state.r1Timer = setTimeout(() => {
        state.r1Timer = null;
        if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;
        state.r1Raf = requestAnimationFrame(() => {
            state.r1Raf = null;
            if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;
            state.r1Phase = 'go';
            state.r1GoAt = performance.now();
            pad.className = 'reflex-pad state-go';
            $('reflexLabel').textContent = t.r1Go;
            $('reflexSub').textContent = '';
            playTone(880, 0.05, 'triangle', 0.06);
        });
    }, delay);
}

function triggerEarlyFalseStart() {
    clearTimers();
    const t = getT();
    const pad = $('reflexPad');
    state.r1Phase = 'early';
    pad.className = 'reflex-pad state-early';
    $('reflexLabel').textContent = t.r1Early;
    $('reflexSub').textContent = '';
    playTone(180, 0.14, 'sawtooth', 0.08);
    state.r1Timer = setTimeout(scheduleNextReflexTrial, 850);
}

function handleReflexTrigger() {
    if (!$('screenR1').classList.contains('active')) return;
    const t = getT();
    const pad = $('reflexPad');

    if (state.r1Phase === 'wait') {
        triggerEarlyFalseStart();
        return;
    }

    if (state.r1Phase === 'go') {
        const rawMs = Math.round(performance.now() - state.r1GoAt);
        // Biologically impossible anticipation (< 100ms visual RT) treated as false start
        if (rawMs < 100) {
            triggerEarlyFalseStart();
            return;
        }
        clearTimers();
        state.r1Phase = 'pause';
        state.r1Trials.push(rawMs);
        pad.className = 'reflex-pad state-result';
        $('reflexLabel').textContent = `${rawMs} ms`;
        $('reflexSub').textContent = fmt(t.r1Trial, { n: state.r1Trials.length, ms: rawMs });
        $('r1TrialsHud').textContent = `${state.r1Trials.length} / 3`;
        playTone(620 + state.r1Trials.length * 90, 0.07, 'sine', 0.07);

        state.r1Timer = setTimeout(() => {
            state.r1Timer = null;
            if (!$('screenR1').classList.contains('active')) return;
            if (state.r1Trials.length >= 3) startRound2();
            else scheduleNextReflexTrial();
        }, 550);
    }
}

/* ================= ROUND 2: CIEDE2000 COLOR HUNTER ================= */
function startRound2() {
    clearTimers();
    state.r2Level = 0;
    state.r2BestDeltaE = null;
    state.r2Locked = false;
    showScreen('screenR2');
    renderColorLevel();
}

function renderColorLevel() {
    const t = getT();
    const pair = generateCalibratedColorPair(state.r2Level);
    state.r2CurrentPair = pair;
    state.r2Locked = false;

    const total = pair.gridSize * pair.gridSize;
    state.r2OddIdx = Math.floor(Math.random() * total);

    $('r2Hud').textContent = fmt(t.r2Hud, {
        lv: pair.level,
        de: pair.actualDeltaE.toFixed(1),
        axis: pair.axis,
    });
    $('colorStatus').textContent = '';

    const grid = $('colorGrid');
    grid.className = `color-grid grid-${pair.gridSize}`;
    grid.innerHTML = '';

    for (let i = 0; i < total; i++) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'color-tile';
        tile.style.backgroundColor = i === state.r2OddIdx ? pair.oddCss : pair.baseCss;
        tile.setAttribute('aria-label', `Tile ${i + 1}`);
        tile.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            onColorTilePick(i, tile);
        });
        grid.appendChild(tile);
    }
}

function onColorTilePick(idx, tileEl) {
    if (!$('screenR2').classList.contains('active') || state.r2Locked) return;
    state.r2Locked = true;
    const t = getT();

    if (idx === state.r2OddIdx) {
        state.r2BestDeltaE = state.r2CurrentPair.actualDeltaE;
        tileEl.classList.add('right-flash');
        playTone(540 + state.r2Level * 65, 0.07, 'sine', 0.07);
        state.r2Level += 1;
        state.r2Timer = setTimeout(() => {
            state.r2Timer = null;
            if (!$('screenR2').classList.contains('active')) return;
            if (state.r2Level >= COLOR_LEVELS.length) startRound3();
            else renderColorLevel();
        }, 260);
    } else {
        tileEl.classList.add('wrong-flash');
        const tiles = $('colorGrid').children;
        if (tiles[state.r2OddIdx]) tiles[state.r2OddIdx].classList.add('right-flash');
        const resolvedStr = state.r2BestDeltaE === null ? '>15.0' : state.r2BestDeltaE.toFixed(1);
        $('colorStatus').textContent = fmt(t.r2Miss, { de: resolvedStr });
        playTone(210, 0.16, 'sawtooth', 0.08);
        state.r2Timer = setTimeout(() => {
            state.r2Timer = null;
            if ($('screenR2').classList.contains('active')) startRound3();
        }, 720);
    }
}

/* ================= ROUND 3: VPT FLASH MEMORY + 280ms ICONIC MASK ================= */
function startRound3() {
    clearTimers();
    state.r3Idx = 0;
    state.r3MaxSpan = 0;
    showScreen('screenR3');
    runMemoryStage();
}

function runMemoryStage() {
    clearTimers();
    if (!$('screenR3').classList.contains('active')) return;
    const t = getT();
    const span = state.r3Stages[state.r3Idx];
    state.r3Phase = 'watch';
    state.r3Picked = new Set();

    const pool = Array.from({ length: 16 }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.r3TargetSet = new Set(pool.slice(0, span));

    $('r3Hud').textContent = fmt(t.r3Stage, { n: span, s: state.r3Idx + 1 });
    $('memStatus').textContent = fmt(t.r3Watch, { n: span });
    $('memMask').classList.add('hidden');

    const grid = $('memGrid');
    grid.innerHTML = '';
    for (let i = 0; i < 16; i++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `mem-cell${state.r3TargetSet.has(i) ? ' lit' : ''}`;
        cell.setAttribute('aria-label', `Cell ${i + 1}`);
        cell.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            onMemoryCellPick(i, cell);
        });
        grid.appendChild(cell);
    }

    // 850ms encoding -> 280ms Sperling iconic-memory visual noise mask -> recall
    state.r3Timers.push(setTimeout(() => {
        if (!$('screenR3').classList.contains('active')) return;
        for (const c of grid.children) c.classList.remove('lit');
        state.r3Phase = 'mask';
        $('memMask').classList.remove('hidden');
        $('memStatus').textContent = t.r3Mask;
        playTone(320, 0.04, 'square', 0.03);
    }, 850));

    state.r3Timers.push(setTimeout(() => {
        if (!$('screenR3').classList.contains('active')) return;
        $('memMask').classList.add('hidden');
        state.r3Phase = 'recall';
        $('memStatus').textContent = fmt(t.r3Recall, { left: span });
    }, 850 + 280));
}

function onMemoryCellPick(idx, cellEl) {
    if (!$('screenR3').classList.contains('active') || state.r3Phase !== 'recall') return;
    if (state.r3Picked.has(idx)) return;
    const t = getT();
    const span = state.r3Stages[state.r3Idx];

    if (state.r3TargetSet.has(idx)) {
        state.r3Picked.add(idx);
        cellEl.classList.add('picked-ok');
        playTone(660 + state.r3Picked.size * 55, 0.06, 'sine', 0.07);
        const left = span - state.r3Picked.size;
        if (left > 0) {
            $('memStatus').textContent = fmt(t.r3Recall, { left });
        } else {
            state.r3Phase = 'done';
            state.r3MaxSpan = span;
            state.r3Idx += 1;
            state.r3Timers.push(setTimeout(() => {
                if (!$('screenR3').classList.contains('active')) return;
                if (state.r3Idx >= state.r3Stages.length) finishAllRounds();
                else runMemoryStage();
            }, 380));
        }
    } else {
        state.r3Phase = 'done';
        cellEl.classList.add('picked-bad');
        const cells = $('memGrid').children;
        for (const target of state.r3TargetSet) {
            if (!state.r3Picked.has(target) && cells[target]) cells[target].classList.add('lit');
        }
        playTone(190, 0.18, 'sawtooth', 0.08);
        state.r3Timers.push(setTimeout(() => {
            if ($('screenR3').classList.contains('active')) finishAllRounds();
        }, 720));
    }
}

/* ================= FINAL SCORING & SHARE ================= */
function finishAllRounds() {
    clearTimers();
    const reactionMs = median(state.r1Trials);
    const result = evaluatePerformance({
        reactionMs,
        bestDeltaE: state.r2BestDeltaE,
        memorySpan: state.r3MaxSpan,
        refreshHz: state.refreshHz,
    });
    state.lastResult = result;
    showScreen('screenResult');
    renderResult(result);
    playTone(523, 0.09, 'sine', 0.07);
    setTimeout(() => playTone(784, 0.14, 'sine', 0.08), 90);
}

function renderResult(res) {
    const t = getT();
    const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;

    $('resAge').textContent = String(res.brainAge);
    $('resAgeUnit').textContent = t.ageUnit;
    $('resTopBadge').textContent = fmt(t.topBadge, { top: res.topPercent });
    $('resArchBadge').textContent = arch.name;
    $('resArchDesc').textContent = arch.desc;

    $('resRtVal').textContent = `${res.metrics.reactionMs} ${t.m1Unit}`;
    $('resDeVal').textContent = `ΔE ${formatDeltaEDisplay(res)}`;
    $('resMemVal').textContent = `${res.metrics.memorySpan} ${t.m3Unit}`;

    $('resRtPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.reaction) });
    $('resDePct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.color) });
    $('resMemPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.memory) });

    requestAnimationFrame(() => {
        $('barRt').style.width = `${res.scores.reaction}%`;
        $('barDe').style.width = `${res.scores.color}%`;
        $('barMem').style.width = `${res.scores.memory}%`;
    });

    const frameMs = (1000 / res.refreshHz).toFixed(1);
    $('hwNote').textContent = fmt(t.hwNote, { hz: res.refreshHz, frame: frameMs });
    $('methodBody').textContent = t.methodBody;

    const duel = $('duelBanner');
    if (state.challenger) {
        duel.classList.remove('hidden', 'win');
        if (res.brainAge < state.challenger.brainAge) {
            duel.classList.add('win');
            duel.textContent = fmt(t.vsWin, { mine: res.brainAge, theirs: state.challenger.brainAge });
        } else if (res.brainAge > state.challenger.brainAge) {
            duel.textContent = fmt(t.vsLose, { mine: res.brainAge, theirs: state.challenger.brainAge });
        } else {
            duel.textContent = fmt(t.vsTie, { mine: res.brainAge });
        }
    } else {
        duel.classList.add('hidden');
    }
}

function buildShareText(res) {
    const t = getT();
    const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;
    const challengeUrl = `${CANONICAL_URL}?c=${encodeChallenge(res)}`;
    return [
        t.shareHeader,
        fmt(t.shareLineAge, { age: res.brainAge, top: res.topPercent, arch: arch.name }),
        fmt(t.shareLine1, { rt: res.metrics.reactionMs, bar: res.bars.reaction }),
        fmt(t.shareLine2, { de: formatDeltaEDisplay(res), bar: res.bars.color }),
        fmt(t.shareLine3, { span: res.metrics.memorySpan, bar: res.bars.memory }),
        `${fmt(t.shareCta, { age: res.brainAge })} ${challengeUrl}`,
    ].join('\n');
}

/* ================= BOOTSTRAP ================= */
function init() {
    measureRefreshRate();
    const params = new URLSearchParams(window.location.search);
    state.challenger = decodeChallenge(params.get('c') || '');
    const forcedLang = params.get('lang');
    if (forcedLang && SUPPORTED_LANGS.includes(forcedLang.toLowerCase())) {
        state.lang = forcedLang.toLowerCase();
    }
    applyI18n();

    $('startBtn').addEventListener('click', startRound1);
    $('retryBtn').addEventListener('click', startRound1);
    $('soundToggle').addEventListener('click', () => {
        state.sound = !state.sound;
        if (state.sound) unlockAudio();
        applyI18n();
    });

    $('reflexPad').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handleReflexTrigger();
    });
    window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.code === 'Space' && $('screenR1').classList.contains('active')) {
            e.preventDefault();
            handleReflexTrigger();
        }
    });

    $('copyShareBtn').addEventListener('click', async () => {
        if (!state.lastResult) return;
        const text = buildShareText(state.lastResult);
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        const toast = $('toastMsg');
        toast.textContent = getT().copiedToast;
        toast.classList.remove('hidden');
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(() => {
            toast.classList.add('hidden');
            state.toastTimer = null;
        }, 2800);
    });

    $('downloadPngBtn').addEventListener('click', () => {
        if (!state.lastResult) return;
        const dataUrl = renderResultCardDataUrl(state.lastResult, getT());
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `neuro20-age-${state.lastResult.brainAge}.png`;
        a.click();
    });
}

init();
