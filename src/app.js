/**
 * Neuro20 v3.0 — Ultra-Clean Full-Bleed Arcade Psychophysics Controller
 * - Pre-round 1-tap briefings before Round 1, Round 2, and Round 3 (no ambush starts)
 * - Round 1: 5-trial escalating blind decoy-color reflex (zero count text inside pad!)
 * - Round 2: 12-level CIEDE2000 color hunter (3x3 -> 8x8, ΔE 16.0 -> 1.0) with live countdown bar
 * - Round 3: 10-level expanding flash memory matrix (3x3 -> 6x6, 3 -> 12 tiles) with silent 280ms mask
 * - All L3 invariants preserved (0ms onset, rAF/timer tracking, active-screen guards, ?lang=, ?c=, honest 0/null)
 */
import {
    COLOR_LEVELS,
    decodeChallenge,
    encodeChallenge,
    evaluatePerformance,
    generateCalibratedColorPair,
    median,
    MEMORY_LEVELS,
} from './science.js';
import { detectBrowserLang, fmt, I18N, SUPPORTED_LANGS } from './i18n.js';
import { renderResultCardDataUrl } from './share-card.js';

const CANONICAL_URL = 'https://wonderpick.github.io/neuro20/';
const DECOY_CLASSES = ['decoy-coral', 'decoy-violet', 'decoy-amber', 'decoy-blue', 'decoy-pink'];
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const BEST_STORAGE_KEY = 'neuro20_best_age_v3';

// True 1..7 flash position (0..6 decoys before GREEN) so green can strike on the 1st flash OR up to the 7th!
const R1_PROFILES = [
    { tier: 'easy', minDecoys: 0, maxDecoys: 6, minMs: 440, maxMs: 740 },
    { tier: 'easy', minDecoys: 0, maxDecoys: 6, minMs: 400, maxMs: 700 },
    { tier: 'normal', minDecoys: 0, maxDecoys: 6, minMs: 360, maxMs: 640 },
    { tier: 'hard', minDecoys: 0, maxDecoys: 6, minMs: 320, maxMs: 580 },
    { tier: 'extreme', minDecoys: 0, maxDecoys: 6, minMs: 280, maxMs: 520 },
];

const INTRO_ICONS = {
    1: '<span class="step-glyph glyph-reflex" style="width:36px;height:36px;border-radius:11px;margin:0"></span>',
    2: '<span class="step-glyph glyph-color" style="width:40px;height:40px;padding:6px;margin:0;background:transparent"><i></i><i></i><i></i><i></i></span>',
    3: '<span class="step-glyph glyph-mem" style="width:40px;height:40px;padding:6px;margin:0;background:transparent"><i class="on"></i><i></i><i></i><i class="on"></i></span>',
};

const state = {
    lang: detectBrowserLang(),
    sound: true,
    refreshHz: 60,
    challenger: null,
    toastTimer: null,
    pendingRound: 1,
    // Round 1 Blind Decoy Reflex (5 escalating trials)
    r1Trials: [],
    r1Phase: 'idle', // idle | wait | go | early | pause
    r1Timer: null,
    r1Raf: null,
    r1GoAt: 0,
    r1LastDecoyIdx: -1,
    // Round 2 12-Level Color Hunter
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
    // Round 3 10-Level Memory Matrix
    r3Idx: 0,
    r3ClearedLevel: 0,
    r3MaxSpan: 0,
    r3TargetSet: new Set(),
    r3Picked: new Set(),
    r3Phase: 'idle', // watch | mask | recall | done
    r3Timers: [],
    r3CountdownRaf: null,
    r3DeadlineAt: 0,
    r3DurationMs: 6000,
    noiseRaf: null,
    // FX / Result
    ageAnimRaf: null,
    fxRaf: null,
    lastResult: null,
    lastIsNewBest: false,
};

const $ = (id) => document.getElementById(id);

function loadPersonalBest() {
    try {
        const raw = Number(window.localStorage.getItem(BEST_STORAGE_KEY));
        return Number.isFinite(raw) && raw >= 18 && raw <= 75 ? raw : null;
    } catch {
        return null;
    }
}

function savePersonalBest(age) {
    try {
        const prev = loadPersonalBest();
        if (prev === null || age < prev) {
            window.localStorage.setItem(BEST_STORAGE_KEY, String(age));
            return prev !== null;
        }
    } catch {}
    return false;
}

/* ================= WEB AUDIO ENGINE (iOS Safari Safe) ================= */
let audioCtx = null;
function unlockAudio() {
    if (!state.sound) return;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    } catch {}
}

function playTone(freq, duration = 0.065, type = 'sine', gainVal = 0.065, delaySec = 0) {
    if (!state.sound || !audioCtx) return;
    try {
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        const t0 = audioCtx.currentTime + delaySec;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(gainVal, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + duration);
    } catch {}
}

function playFanfare() {
    playTone(523.25, 0.1, 'triangle', 0.06, 0);
    playTone(659.25, 0.1, 'triangle', 0.06, 0.08);
    playTone(783.99, 0.12, 'triangle', 0.07, 0.16);
    playTone(1046.5, 0.22, 'sine', 0.07, 0.24);
}

/* ================= SUBTLE PARTICLE FX ================= */
const fxParticles = [];

function clearFxCanvas() {
    if (state.fxRaf) { cancelAnimationFrame(state.fxRaf); state.fxRaf = null; }
    fxParticles.length = 0;
    const canvas = $('fxCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function runFxLoop() {
    const canvas = $('fxCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const tick = () => {
        ctx.clearRect(0, 0, w, h);
        for (let i = fxParticles.length - 1; i >= 0; i--) {
            const p = fxParticles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.gravity;
            p.vx *= 0.96;
            p.life -= p.decay;
            if (p.life <= 0) {
                fxParticles.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        if (fxParticles.length > 0) {
            state.fxRaf = requestAnimationFrame(tick);
        } else {
            ctx.clearRect(0, 0, w, h);
            state.fxRaf = null;
        }
    };
    if (!state.fxRaf) state.fxRaf = requestAnimationFrame(tick);
}

function spawnSpark(clientX, clientY, colors = ['#00E599', '#FAFAFA'], count = 12) {
    const cx = Number.isFinite(clientX) ? clientX : window.innerWidth / 2;
    const cy = Number.isFinite(clientY) ? clientY : window.innerHeight * 0.45;
    for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const sp = 2.5 + Math.random() * 4.5;
        fxParticles.push({
            x: cx, y: cy,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            gravity: 0.12, size: 4 + Math.random() * 3.5,
            color: colors[i % colors.length],
            life: 1, decay: 0.038 + Math.random() * 0.014,
        });
    }
    runFxLoop();
}

/* ================= LIVE REFRESH RATE DETECTOR ================= */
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

/* ================= STAGE & I18N ================= */
function getT() {
    return I18N[state.lang] || I18N.en;
}

function updateStageBar(roundNum, pct) {
    const bar = $('stageBar');
    if (roundNum === 0) {
        bar.classList.add('hidden');
        return;
    }
    bar.classList.remove('hidden');
    for (let i = 1; i <= 3; i++) {
        const fill = $(`sb${i}`).querySelector('.sb-fill');
        if (i < roundNum) fill.style.width = '100%';
        else if (i === roundNum) fill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
        else fill.style.width = '0%';
    }
}

function showScreen(id) {
    for (const el of document.querySelectorAll('.screen')) {
        el.classList.toggle('active', el.id === id);
    }
    if (id === 'screenLanding' || id === 'screenResult') {
        updateStageBar(0, 0);
    }
}

function applyTierBadge(el, tierKey) {
    const t = getT();
    el.className = `tier-tag t-${tierKey}`;
    el.textContent = (t.tiers && t.tiers[tierKey]) || tierKey.toUpperCase();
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
            if ($('screenIntro').classList.contains('active')) {
                renderIntroContent(state.pendingRound);
            } else if (state.lastResult && $('screenResult').classList.contains('active')) {
                renderResult(state.lastResult, { animate: false, isNewBest: state.lastIsNewBest });
            }
        });
        bar.appendChild(btn);
    }
}

function formatDeltaEDisplay(res) {
    return res.colorUnresolved ? '>16.0' : `${res.metrics.bestDeltaE}`;
}

function applyI18n() {
    const t = getT();
    document.documentElement.lang = state.lang;
    for (const el of document.querySelectorAll('[data-i18n]')) {
        const key = el.getAttribute('data-i18n');
        if (t[key]) el.textContent = t[key];
    }

    $('soundIconOn').classList.toggle('hidden', !state.sound);
    $('soundIconOff').classList.toggle('hidden', state.sound);
    $('soundToggle').setAttribute('aria-label', state.sound ? t.soundOn : t.soundOff);
    $('soundToggle').setAttribute('aria-pressed', String(state.sound));

    if (state.challenger) {
        const b = $('challengerBanner');
        b.textContent = fmt(t.challengerBanner, {
            age: state.challenger.brainAge,
            rt: state.challenger.reactionMs,
            de: state.challenger.bestDeltaE >= 20 ? '>16.0' : state.challenger.bestDeltaE,
            span: state.challenger.memorySpan,
        });
        b.classList.remove('hidden');
    }
    renderLangBar();
}

function clearTimers({ keepFx = false } = {}) {
    if (state.r1Timer) { clearTimeout(state.r1Timer); state.r1Timer = null; }
    if (state.r1Raf) { cancelAnimationFrame(state.r1Raf); state.r1Raf = null; }
    if (state.r2Timer) { clearTimeout(state.r2Timer); state.r2Timer = null; }
    if (state.r2CountdownRaf) { cancelAnimationFrame(state.r2CountdownRaf); state.r2CountdownRaf = null; }
    for (const id of state.r3Timers) clearTimeout(id);
    state.r3Timers = [];
    if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
    if (state.noiseRaf) { cancelAnimationFrame(state.noiseRaf); state.noiseRaf = null; }
    if (state.ageAnimRaf) { cancelAnimationFrame(state.ageAnimRaf); state.ageAnimRaf = null; }
    if (!keepFx) clearFxCanvas();
}

/* ================= PER-ROUND PRE-START BRIEFING ================= */
function renderIntroContent(roundNum) {
    const t = getT();
    $('introKicker').textContent = fmt(t.introKicker, { n: roundNum });
    $('introVisual').innerHTML = INTRO_ICONS[roundNum] || '';
    $('introTitle').textContent = t[`intro${roundNum}Title`];
    $('introDesc').textContent = t[`intro${roundNum}Desc`];
    $('introMeta').textContent = t[`intro${roundNum}Meta`];
    $('introGoBtn').textContent = t.roundStartBtn;
}

function showRoundIntro(roundNum) {
    clearTimers({ keepFx: true });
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

/* ================= ROUND 1: 5-TRIAL BLIND DECOY REFLEX ================= */
function updateR1Hud() {
    const dots = $('r1Dots').querySelectorAll('span');
    dots.forEach((d, i) => d.classList.toggle('done', i < state.r1Trials.length));
    const prof = R1_PROFILES[Math.min(state.r1Trials.length, R1_PROFILES.length - 1)];
    applyTierBadge($('r1Tier'), prof.tier);
    updateStageBar(1, (state.r1Trials.length / R1_PROFILES.length) * 100);
}

function startRound1() {
    clearTimers();
    state.r1Trials = [];
    state.r1LastDecoyIdx = -1;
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

    const decoyCount = prof.minDecoys + Math.floor(Math.random() * (prof.maxDecoys - prof.minDecoys + 1));
    let stepIdx = 0;

    const runStep = () => {
        state.r1Timer = null;
        if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;

        if (stepIdx < decoyCount) {
            let nextIdx = Math.floor(Math.random() * DECOY_CLASSES.length);
            if (nextIdx === state.r1LastDecoyIdx) nextIdx = (nextIdx + 1) % DECOY_CLASSES.length;
            state.r1LastDecoyIdx = nextIdx;

            pad.className = `reflex-pad ${DECOY_CLASSES[nextIdx]}`;
            $('reflexLabel').textContent = t.r1Decoys[nextIdx % t.r1Decoys.length];
            $('reflexHint').textContent = '';
            playTone(280 + nextIdx * 32, 0.035, 'sine', 0.04);

            stepIdx++;
            const delay = prof.minMs + Math.floor(Math.random() * (prof.maxMs - prof.minMs));
            state.r1Timer = setTimeout(runStep, delay);
        } else {
            state.r1Raf = requestAnimationFrame(() => {
                state.r1Raf = null;
                if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;
                state.r1Phase = 'go';
                state.r1GoAt = performance.now();
                pad.className = 'reflex-pad state-go';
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
    $('reflexHint').textContent = t.r1EarlyHint;
    playTone(175, 0.14, 'sawtooth', 0.07);
    state.r1Timer = setTimeout(scheduleNextReflexTrial, 820);
}

function handleReflexTrigger() {
    if (!$('screenR1').classList.contains('active')) return;

    if (state.r1Phase === 'wait') {
        triggerEarlyFalseStart();
        return;
    }

    if (state.r1Phase === 'go') {
        const rawMs = Math.round(performance.now() - state.r1GoAt);
        if (rawMs < 100) {
            triggerEarlyFalseStart();
            return;
        }
        clearTimers({ keepFx: true });
        state.r1Phase = 'pause';
        state.r1Trials.push(rawMs);

        const pad = $('reflexPad');
        pad.className = 'reflex-pad state-result';
        $('reflexRing').className = 'reflex-ring burst';
        $('reflexLabel').textContent = `${rawMs} ms`;
        $('reflexHint').textContent = '';
        updateR1Hud();

        const rect = pad.getBoundingClientRect();
        spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#00E599', '#FAFAFA'], 14);
        playTone(PENTATONIC_HZ[state.r1Trials.length % PENTATONIC_HZ.length], 0.08, 'triangle', 0.07);

        state.r1Timer = setTimeout(() => {
            state.r1Timer = null;
            if (!$('screenR1').classList.contains('active')) return;
            if (state.r1Trials.length >= R1_PROFILES.length) showRoundIntro(2);
            else scheduleNextReflexTrial();
        }, 520);
    }
}

/* ================= ROUND 2: 12-LEVEL CIEDE2000 COLOR HUNTER ================= */
function startRound2() {
    clearTimers({ keepFx: true });
    state.r2Level = 0;
    state.r2ClearedLevel = 0;
    state.r2BestDeltaE = null;
    state.r2Locked = false;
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
        if (state.r2Locked || !$('screenR2').classList.contains('active')) {
            state.r2CountdownRaf = null;
            return;
        }
        const rem = Math.max(0, state.r2DeadlineAt - now);
        const pct = (rem / state.r2DurationMs) * 100;
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.classList.toggle('danger', rem < 2500);
        if (rem <= 0) {
            state.r2CountdownRaf = null;
            handleColorFail(true);
            return;
        }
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
    $('r2De').textContent = `ΔE ${pair.actualDeltaE.toFixed(1)}`;
    $('colorStatus').textContent = '';
    updateStageBar(2, (state.r2Level / COLOR_LEVELS.length) * 100);

    const grid = $('colorGrid');
    grid.className = `color-grid grid-${pair.gridSize}`;
    grid.innerHTML = '';

    for (let i = 0; i < totalTiles; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-tile';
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
    }, 850);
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
        spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#A855F7', '#00E599'], 12);
        playTone(PENTATONIC_HZ[state.r2Level % PENTATONIC_HZ.length], 0.07, 'triangle', 0.065);

        state.r2Level++;
        if (state.r2Level >= COLOR_LEVELS.length) {
            updateStageBar(2, 100);
            state.r2Timer = setTimeout(() => {
                state.r2Timer = null;
                if (!$('screenR2').classList.contains('active')) return;
                showRoundIntro(3);
            }, 340);
        } else {
            state.r2Timer = setTimeout(() => {
                state.r2Timer = null;
                if (!$('screenR2').classList.contains('active')) return;
                renderColorLevel();
            }, 220);
        }
    } else {
        handleColorFail(false, btnEl);
    }
}

/* ================= ROUND 3: 10-LEVEL EXPANDING FLASH MEMORY ================= */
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
        if (state.r3Phase !== 'mask') {
            state.noiseRaf = null;
            return;
        }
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
        if (state.r3Phase !== 'recall' || !$('screenR3').classList.contains('active')) {
            state.r3CountdownRaf = null;
            return;
        }
        const rem = Math.max(0, state.r3DeadlineAt - now);
        const pct = (rem / state.r3DurationMs) * 100;
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.classList.toggle('danger', rem < 2000);
        if (rem <= 0) {
            state.r3CountdownRaf = null;
            handleMemFail(true, null);
            return;
        }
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
        if (!state.r3Picked.has(targetIdx) && cells[targetIdx]) {
            cells[targetIdx].classList.add('missed-reveal');
        }
    }
    const t = getT();
    $('memStatus').textContent = isTimeout
        ? fmt(t.r3Timeout, { n: state.r3MaxSpan })
        : fmt(t.r3Fail, { n: state.r3MaxSpan });
    playTone(195, 0.14, 'sawtooth', 0.07);
    const tEnd = setTimeout(() => {
        if (!$('screenR3').classList.contains('active')) return;
        finishAllRounds();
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

    while (state.r3TargetSet.size < cfg.span) {
        state.r3TargetSet.add(Math.floor(Math.random() * totalCells));
    }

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
        spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#22D3EE', '#00E599'], 10);
        playTone(PENTATONIC_HZ[(state.r3Picked.size - 1) % PENTATONIC_HZ.length], 0.06, 'sine', 0.06);

        const left = state.r3TargetSet.size - state.r3Picked.size;
        if (left === 0) {
            if (state.r3CountdownRaf) { cancelAnimationFrame(state.r3CountdownRaf); state.r3CountdownRaf = null; }
            state.r3MaxSpan = state.r3TargetSet.size;
            state.r3ClearedLevel = state.r3Idx + 1;
            state.r3Phase = 'done';
            state.r3Idx++;
            $('memStatus').textContent = t.r3Clear;
            const tNext = setTimeout(() => {
                if (!$('screenR3').classList.contains('active')) return;
                if (state.r3Idx >= MEMORY_LEVELS.length) finishAllRounds();
                else runMemoryLevel();
            }, 340);
            state.r3Timers.push(tNext);
        } else {
            $('memStatus').textContent = fmt(t.r3Recall, { left });
        }
    } else {
        handleMemFail(false, cellEl);
    }
}

/* ================= FINAL RESULT ================= */
function getTierCode(topPercent) {
    if (topPercent <= 10) return { code: 'S+', cls: 't-god' };
    if (topPercent <= 25) return { code: 'S', cls: 't-easy' };
    if (topPercent <= 45) return { code: 'A+', cls: 't-normal' };
    if (topPercent <= 68) return { code: 'A', cls: 't-hard' };
    return { code: 'B+', cls: 't-extreme' };
}

function finishAllRounds() {
    clearTimers({ keepFx: true });
    const medRt = Math.round(median(state.r1Trials));
    const result = evaluatePerformance({
        reactionMs: medRt,
        bestDeltaE: state.r2BestDeltaE,
        memorySpan: state.r3MaxSpan,
        refreshHz: state.refreshHz,
    });
    state.lastResult = result;
    state.lastIsNewBest = savePersonalBest(result.brainAge);
    showScreen('screenResult');
    renderResult(result, { animate: true, isNewBest: state.lastIsNewBest });
    playFanfare();
}

function renderResult(res, { animate = true, isNewBest = false } = {}) {
    const t = getT();
    const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;
    const tierInfo = getTierCode(res.topPercent);

    const chip = $('resTierChip');
    chip.className = `tier-tag ${tierInfo.cls}`;
    chip.textContent = isNewBest ? `${tierInfo.code} · NEW BEST` : `TIER ${tierInfo.code}`;

    $('resAgeUnit').textContent = t.ageUnit;
    $('resTopBadge').textContent = fmt(t.topBadge, { top: res.topPercent });
    $('resArchBadge').textContent = arch.name;
    $('resArchDesc').textContent = arch.desc;

    if (state.ageAnimRaf) cancelAnimationFrame(state.ageAnimRaf);
    if (animate) {
        const startAge = Math.min(72, res.brainAge + 16);
        const t0 = performance.now();
        const stepAge = (now) => {
            const p = Math.min(1, (now - t0) / 480);
            const ease = 1 - Math.pow(1 - p, 3);
            $('resAge').textContent = String(Math.round(startAge - (startAge - res.brainAge) * ease));
            if (p < 1) state.ageAnimRaf = requestAnimationFrame(stepAge);
            else state.ageAnimRaf = null;
        };
        state.ageAnimRaf = requestAnimationFrame(stepAge);
    } else {
        $('resAge').textContent = String(res.brainAge);
    }

    $('resRtVal').textContent = `${res.metrics.reactionMs} ${t.m1Unit}`;
    const lvDePrefix = state.r2ClearedLevel > 0 ? `LV.${state.r2ClearedLevel} · ` : '';
    $('resDeVal').textContent = `${lvDePrefix}ΔE ${formatDeltaEDisplay(res)}`;
    const lvMemPrefix = state.r3ClearedLevel > 0 ? `LV.${state.r3ClearedLevel} · ` : '';
    $('resMemVal').textContent = `${lvMemPrefix}${res.metrics.memorySpan} ${t.m3Unit}`;

    $('resRtPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.reaction) });
    $('resDePct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.color) });
    $('resMemPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.memory) });

    requestAnimationFrame(() => {
        $('barRt').style.width = `${Math.max(6, res.scores.reaction)}%`;
        $('barDe').style.width = `${Math.max(6, res.scores.color)}%`;
        $('barMem').style.width = `${Math.max(6, res.scores.memory)}%`;
    });

    const duelEl = $('duelBanner');
    if (state.challenger) {
        duelEl.classList.remove('hidden', 'win', 'lose', 'tie');
        if (res.brainAge < state.challenger.brainAge) {
            duelEl.classList.add('win');
            duelEl.textContent = fmt(t.vsWin, { mine: res.brainAge, theirs: state.challenger.brainAge });
        } else if (res.brainAge > state.challenger.brainAge) {
            duelEl.classList.add('lose');
            duelEl.textContent = fmt(t.vsLose, { mine: res.brainAge, theirs: state.challenger.brainAge });
        } else {
            duelEl.classList.add('tie');
            duelEl.textContent = fmt(t.vsTie, { mine: res.brainAge });
        }
    } else {
        duelEl.classList.add('hidden');
    }

    $('hwNote').textContent = fmt(t.hwNote, {
        hz: res.refreshHz,
        frame: (1000 / res.refreshHz).toFixed(1),
    });
    $('methodBody').textContent = t.methodBody;
}

function buildShareText(res) {
    const t = getT();
    const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;
    const token = encodeChallenge(res);
    const shareUrl = `${CANONICAL_URL}?c=${encodeURIComponent(token)}`;
    return [
        t.shareHeader,
        fmt(t.shareLineAge, { age: res.brainAge, top: res.topPercent, arch: arch.name }),
        fmt(t.shareLine1, { rt: res.metrics.reactionMs, bar: res.bars.reaction }),
        fmt(t.shareLine2, { de: formatDeltaEDisplay(res), bar: res.bars.color }),
        fmt(t.shareLine3, { span: res.metrics.memorySpan, bar: res.bars.memory }),
        '',
        fmt(t.shareCta, { age: res.brainAge }),
        shareUrl,
    ].join('\n');
}

async function copyShareText() {
    if (!state.lastResult) return;
    const text = buildShareText(state.lastResult);
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    }
    const toast = $('toastMsg');
    toast.textContent = getT().copiedToast;
    toast.classList.remove('hidden');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
        state.toastTimer = null;
        toast.classList.add('hidden');
    }, 2500);
}

function downloadShareCard() {
    if (!state.lastResult) return;
    const dataUrl = renderResultCardDataUrl(state.lastResult, state.lang);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `neuro20-age-${state.lastResult.brainAge}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

/* ================= INIT ================= */
function init() {
    measureRefreshRate();
    const params = new URLSearchParams(window.location.search);
    const forcedLang = (params.get('lang') || '').trim().toLowerCase();
    if (SUPPORTED_LANGS.includes(forcedLang)) {
        state.lang = forcedLang;
    }
    if (params.has('c')) {
        state.challenger = decodeChallenge(params.get('c'));
    }
    applyI18n();

    $('brandHomeBtn').addEventListener('click', () => {
        clearTimers();
        showScreen('screenLanding');
    });
    $('startBtn').addEventListener('click', () => {
        unlockAudio();
        showRoundIntro(1);
    });
    $('introGoBtn').addEventListener('click', launchPendingRound);
    $('retryBtn').addEventListener('click', () => {
        unlockAudio();
        showRoundIntro(1);
    });
    $('copyShareBtn').addEventListener('click', copyShareText);
    $('downloadPngBtn').addEventListener('click', downloadShareCard);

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
