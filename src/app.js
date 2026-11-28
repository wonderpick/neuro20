/**
 * Neuro20 v2.0 Interactive Arcade Psychophysics Controller (Hardened L3)
 * - Round 1: Dynamic Decoy-Color Cycling -> Instant 0ms NEON EMERALD Go/No-Go Reflex
 * - Round 2: Exact CIEDE2000 Micro Shade Hunter with wrong-tap reveal
 * - Round 3: Masked Flash Memory Matrix with live animated 280ms TV-static noise canvas
 * - All L3 timing/security invariants preserved (median rAF Hz, iOS AudioContext unlock,
 *   tracked timers/rAF, active-screen guards, e.repeat & <100ms anti-cheat, honest 0/null scoring)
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
const DECOY_CLASSES = ['decoy-coral', 'decoy-violet', 'decoy-amber', 'decoy-blue', 'decoy-magenta'];
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const BEST_STORAGE_KEY = 'neuro20_best_age_v2';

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
            return prev !== null; // true = beat previous record!
        }
    } catch {}
    return false;
}

const ARCHETYPE_SVGS = {
    apex_sensor: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M16 3L27 11.5L22.5 27H9.5L5 11.5L16 3Z" stroke="#00E599" stroke-width="2.3" stroke-linejoin="round"/><circle cx="16" cy="15.5" r="4" fill="#00E599"/></svg>',
    reflex_sprinter: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M18.5 3L7 17.5H15.5L13.5 29L25 14.5H16.5L18.5 3Z" fill="#00E599" stroke="#A7F3D0" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    chromatic_hawk: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><path d="M3 16C6.5 9.5 11 6.5 16 6.5C21 6.5 25.5 9.5 29 16C25.5 22.5 21 25.5 16 25.5C11 25.5 6.5 22.5 3 16Z" stroke="#C084FC" stroke-width="2.3"/><circle cx="16" cy="16" r="4.5" fill="#C084FC"/></svg>',
    matrix_architect: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><rect x="5" y="5" width="9" height="9" rx="2.5" fill="#22D3EE"/><rect x="18" y="5" width="9" height="9" rx="2.5" stroke="#22D3EE" stroke-width="2.2"/><rect x="5" y="18" width="9" height="9" rx="2.5" stroke="#22D3EE" stroke-width="2.2"/><rect x="18" y="18" width="9" height="9" rx="2.5" fill="#00E599"/></svg>',
    balanced_tactician: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none"><circle cx="16" cy="16" r="11" stroke="#22D3EE" stroke-width="2.3"/><circle cx="16" cy="16" r="5" fill="#00E599"/></svg>',
};

const state = {
    lang: detectBrowserLang(),
    sound: true,
    refreshHz: 60,
    challenger: null,
    toastTimer: null,
    // Round 1 Decoy-Color Reflex
    r1Trials: [],
    r1Phase: 'idle', // idle | wait | go | early | pause
    r1Timer: null,
    r1Raf: null,
    r1GoAt: 0,
    r1LastDecoyIdx: -1,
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
    noiseRaf: null,
    // FX / Result
    ageAnimRaf: null,
    fxRaf: null,
    lastResult: null,
};

const $ = (id) => document.getElementById(id);

/* ================= WEB AUDIO ENGINE (iOS Safari Gesture-Unlocked) ================= */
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

function playTone(freq, duration = 0.07, type = 'sine', gainVal = 0.075, delaySec = 0) {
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
    playTone(523.25, 0.11, 'triangle', 0.07, 0);
    playTone(659.25, 0.11, 'triangle', 0.07, 0.08);
    playTone(783.99, 0.13, 'triangle', 0.08, 0.16);
    playTone(1046.5, 0.24, 'sine', 0.08, 0.25);
}

/* ================= LIVE PARTICLE & CONFETTI FX ================= */
const fxParticles = [];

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
            p.rot += p.vrot;
            p.life -= p.decay;
            if (p.life <= 0) {
                fxParticles.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.circle) {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
            }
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

function spawnHitSpark(clientX, clientY, colors = ['#00E599', '#A7F3D0', '#FAFAFA'], count = 16) {
    const cx = Number.isFinite(clientX) ? clientX : window.innerWidth / 2;
    const cy = Number.isFinite(clientY) ? clientY : window.innerHeight * 0.45;
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 2.8 + Math.random() * 5.2;
        fxParticles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.14,
            size: 4 + Math.random() * 4.5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.2,
            color: colors[i % colors.length],
            life: 1,
            decay: 0.035 + Math.random() * 0.015,
            circle: true,
        });
    }
    runFxLoop();
}

function fireConfetti() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const colors = ['#00E599', '#22D3EE', '#A855F7', '#FFB020', '#FAFAFA'];
    for (let i = 0; i < 48; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
        const speed = 5.5 + Math.random() * 8.5;
        fxParticles.push({
            x: w / 2 + (Math.random() - 0.5) * 90,
            y: h * 0.36,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.2,
            gravity: 0.25,
            size: 5 + Math.random() * 5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.26,
            color: colors[i % colors.length],
            life: 1,
            decay: 0.015,
            circle: false,
        });
    }
    runFxLoop();
}

/* ================= LIVE REFRESH RATE DETECTOR (Median rAF) ================= */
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

/* ================= SCREEN & PROGRESS MANAGEMENT ================= */
function updateProgressBar(roundIdx, pctInRound) {
    const bar = $('gameProgress');
    if (roundIdx === 0) {
        bar.classList.add('hidden');
        return;
    }
    bar.classList.remove('hidden');
    for (let i = 1; i <= 3; i++) {
        const fill = $(`gp${i}`).querySelector('.gp-fill');
        if (i < roundIdx) fill.style.width = '100%';
        else if (i === roundIdx) fill.style.width = `${Math.max(8, Math.min(100, pctInRound))}%`;
        else fill.style.width = '0%';
    }
}

function showScreen(id) {
    for (const el of document.querySelectorAll('.screen')) {
        el.classList.toggle('active', el.id === id);
    }
    if (id === 'screenLanding' || id === 'screenResult') {
        updateProgressBar(0, 0);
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
                renderResult(state.lastResult, { animate: false });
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

    $('soundIconOn').classList.toggle('hidden', !state.sound);
    $('soundIconOff').classList.toggle('hidden', state.sound);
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

function clearFxCanvas() {
    if (state.fxRaf) { cancelAnimationFrame(state.fxRaf); state.fxRaf = null; }
    fxParticles.length = 0;
    const canvas = $('fxCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function clearTimers({ keepFx = false } = {}) {
    if (state.r1Timer) { clearTimeout(state.r1Timer); state.r1Timer = null; }
    if (state.r1Raf) { cancelAnimationFrame(state.r1Raf); state.r1Raf = null; }
    if (state.r2Timer) { clearTimeout(state.r2Timer); state.r2Timer = null; }
    for (const id of state.r3Timers) clearTimeout(id);
    state.r3Timers = [];
    if (state.noiseRaf) { cancelAnimationFrame(state.noiseRaf); state.noiseRaf = null; }
    if (state.ageAnimRaf) { cancelAnimationFrame(state.ageAnimRaf); state.ageAnimRaf = null; }
    if (!keepFx) clearFxCanvas();
}

/* ================= ROUND 1: RANDOM DECOY COLOR FLASH -> NEON EMERALD ================= */
function updateR1Dots() {
    const dots = $('r1Dots').querySelectorAll('.tdot');
    dots.forEach((d, idx) => d.classList.toggle('done', idx < state.r1Trials.length));
    $('r1TrialsHud').textContent = `${state.r1Trials.length} / 3`;
    updateProgressBar(1, (state.r1Trials.length / 3) * 100);
}

function startRound1() {
    unlockAudio();
    clearTimers();
    state.r1Trials = [];
    state.r1LastDecoyIdx = -1;
    showScreen('screenR1');
    updateR1Dots();
    scheduleNextReflexTrial();
}

function scheduleNextReflexTrial() {
    clearTimers({ keepFx: true });
    if (!$('screenR1').classList.contains('active')) return;
    const t = getT();
    state.r1Phase = 'wait';

    const pad = $('reflexPad');
    pad.className = 'reflex-pad state-wait';
    $('reflexRing').className = 'reflex-ring';
    $('reflexBadge').textContent = t.r1Ready;
    $('reflexLabel').textContent = t.r1Wait;
    $('reflexSub').textContent = `${state.r1Trials.length} / 3`;

    // Plan 1 to 3 unpredictable decoy color switches before the true NEON EMERALD flash
    const decoyCount = 1 + Math.floor(Math.random() * 3); // 1, 2, or 3 decoys
    let stepIdx = 0;

    const runStep = () => {
        state.r1Timer = null;
        if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;

        if (stepIdx < decoyCount) {
            // Pick a random vivid decoy color different from previous
            let nextIdx = Math.floor(Math.random() * DECOY_CLASSES.length);
            if (nextIdx === state.r1LastDecoyIdx) {
                nextIdx = (nextIdx + 1) % DECOY_CLASSES.length;
            }
            state.r1LastDecoyIdx = nextIdx;
            const decoyMsg = t.r1Decoys[nextIdx % t.r1Decoys.length];

            pad.className = `reflex-pad ${DECOY_CLASSES[nextIdx]}`;
            $('reflexBadge').textContent = t.r1DecoyBadge;
            $('reflexLabel').textContent = decoyMsg;
            $('reflexSub').textContent = `${state.r1Trials.length} / 3`;
            playTone(300 + nextIdx * 35, 0.04, 'sine', 0.045);

            stepIdx++;
            const nextDelay = 460 + Math.floor(Math.random() * 440);
            state.r1Timer = setTimeout(runStep, nextDelay);
        } else {
            // Exact rAF-locked snap to NEON EMERALD (0ms CSS transition)
            state.r1Raf = requestAnimationFrame(() => {
                state.r1Raf = null;
                if (state.r1Phase !== 'wait' || !$('screenR1').classList.contains('active')) return;
                state.r1Phase = 'go';
                state.r1GoAt = performance.now();
                pad.className = 'reflex-pad state-go';
                $('reflexBadge').textContent = t.r1GoBadge;
                $('reflexLabel').textContent = t.r1Go;
                $('reflexSub').textContent = '';
                playTone(920, 0.055, 'triangle', 0.065);
            });
        }
    };

    const initialDelay = 480 + Math.floor(Math.random() * 420);
    state.r1Timer = setTimeout(runStep, initialDelay);
}

function triggerEarlyFalseStart() {
    clearTimers();
    const t = getT();
    const pad = $('reflexPad');
    state.r1Phase = 'early';
    pad.className = 'reflex-pad state-early';
    $('reflexBadge').textContent = t.r1EarlyBadge;
    $('reflexLabel').textContent = t.r1Early;
    $('reflexSub').textContent = '';
    playTone(175, 0.15, 'sawtooth', 0.075);
    state.r1Timer = setTimeout(scheduleNextReflexTrial, 880);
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
        clearTimers({ keepFx: true });
        state.r1Phase = 'pause';
        state.r1Trials.push(rawMs);

        pad.className = 'reflex-pad state-result';
        $('reflexRing').className = 'reflex-ring burst';
        $('reflexBadge').textContent = t.r1HitBadge;
        $('reflexLabel').textContent = `${rawMs} ms`;
        $('reflexSub').textContent = fmt(t.r1Trial, { n: state.r1Trials.length, ms: rawMs });
        updateR1Dots();
        const rect = pad.getBoundingClientRect();
        spawnHitSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#00E599', '#A7F3D0', '#FAFAFA'], 18);
        playTone(PENTATONIC_HZ[(state.r1Trials.length + 1) % PENTATONIC_HZ.length], 0.09, 'triangle', 0.08);

        state.r1Timer = setTimeout(() => {
            state.r1Timer = null;
            if (!$('screenR1').classList.contains('active')) return;
            if (state.r1Trials.length >= 3) startRound2();
            else scheduleNextReflexTrial();
        }, 560);
    }
}

/* ================= ROUND 2: CIEDE2000 MICRO SHADE HUNTER ================= */
function updateR2Pips() {
    const pips = $('r2Pips').querySelectorAll('.lpip');
    pips.forEach((p, idx) => {
        p.classList.toggle('done', idx < state.r2Level);
        p.classList.toggle('current', idx === state.r2Level);
    });
    updateProgressBar(2, (state.r2Level / COLOR_LEVELS.length) * 100);
}

function startRound2() {
    clearTimers({ keepFx: true });
    state.r2Level = 0;
    state.r2BestDeltaE = null;
    state.r2Locked = false;
    showScreen('screenR2');
    renderColorLevel();
}

function renderColorLevel() {
    if (!$('screenR2').classList.contains('active')) return;
    const t = getT();
    const pair = generateCalibratedColorPair(state.r2Level);
    state.r2CurrentPair = pair;
    state.r2Locked = false;

    const totalTiles = pair.gridSize * pair.gridSize;
    state.r2OddIdx = Math.floor(Math.random() * totalTiles);

    updateR2Pips();
    $('r2Hud').textContent = fmt(t.r2Hud, {
        lv: state.r2Level + 1,
        de: pair.actualDeltaE.toFixed(1),
    });
    $('colorStatus').textContent = '';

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
}

function onColorTilePick(idx, btnEl) {
    if (state.r2Locked || !$('screenR2').classList.contains('active')) return;
    state.r2Locked = true;
    const t = getT();

    if (idx === state.r2OddIdx) {
        state.r2BestDeltaE = state.r2CurrentPair.actualDeltaE;
        btnEl.classList.add('correct-flash');
        const rect = btnEl.getBoundingClientRect();
        spawnHitSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#A855F7', '#E9D5FF', '#00E599'], 14);
        $('colorStatus').textContent = t.r2Clear;
        playTone(PENTATONIC_HZ[state.r2Level % PENTATONIC_HZ.length], 0.085, 'triangle', 0.075);
        state.r2Level++;
        if (state.r2Level >= COLOR_LEVELS.length) {
            updateR2Pips();
            state.r2Timer = setTimeout(() => {
                state.r2Timer = null;
                if (!$('screenR2').classList.contains('active')) return;
                startRound3();
            }, 340);
        } else {
            state.r2Timer = setTimeout(() => {
                state.r2Timer = null;
                if (!$('screenR2').classList.contains('active')) return;
                renderColorLevel();
            }, 260);
        }
    } else {
        btnEl.classList.add('wrong-tile');
        const tiles = $('colorGrid').querySelectorAll('.color-tile');
        if (tiles[state.r2OddIdx]) tiles[state.r2OddIdx].classList.add('reveal-odd');
        const reachedLabel = state.r2BestDeltaE === null ? '>15.0' : state.r2BestDeltaE.toFixed(1);
        $('colorStatus').textContent = fmt(t.r2Miss, { de: reachedLabel });
        playTone(210, 0.14, 'triangle', 0.08);
        state.r2Timer = setTimeout(() => {
            state.r2Timer = null;
            if (!$('screenR2').classList.contains('active')) return;
            startRound3();
        }, 850);
    }
}

/* ================= ROUND 3: FLASH MEMORY MATRIX + ANIMATED STATIC NOISE ================= */
function startStaticNoiseLoop() {
    const canvas = $('noiseCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cell = 12;

    const renderStaticFrame = () => {
        for (let y = 0; y < h; y += cell) {
            for (let x = 0; x < w; x += cell) {
                const v = Math.random();
                ctx.fillStyle = v > 0.62 ? '#F4F4F5' : (v > 0.30 ? '#52525B' : '#09090B');
                ctx.fillRect(x, y, cell, cell);
            }
        }
    };

    const draw = () => {
        if (state.r3Phase !== 'mask') {
            state.noiseRaf = null;
            return;
        }
        renderStaticFrame();
        state.noiseRaf = requestAnimationFrame(draw);
    };
    // Paint frame 1 synchronously so there is 0ms transparent bleed before first rAF
    renderStaticFrame();
    state.noiseRaf = requestAnimationFrame(draw);
}

function updateR3Dots() {
    const dots = $('r3Dots').querySelectorAll('.tdot');
    dots.forEach((d, idx) => d.classList.toggle('done', idx < state.r3Idx));
    updateProgressBar(3, (state.r3Idx / state.r3Stages.length) * 100);
}

function startRound3() {
    clearTimers({ keepFx: true });
    state.r3Idx = 0;
    state.r3MaxSpan = 0;
    showScreen('screenR3');
    updateR3Dots();
    runMemoryStage();
}

function runMemoryStage() {
    if (!$('screenR3').classList.contains('active')) return;
    const t = getT();
    const span = state.r3Stages[state.r3Idx];
    state.r3TargetSet = new Set();
    state.r3Picked = new Set();
    state.r3Phase = 'watch';

    while (state.r3TargetSet.size < span) {
        state.r3TargetSet.add(Math.floor(Math.random() * 16));
    }

    updateR3Dots();
    $('r3Hud').textContent = fmt(t.r3Stage, { n: span, s: state.r3Idx + 1 });
    $('memStatus').textContent = fmt(t.r3Watch, { n: span });
    $('memMask').classList.add('hidden');

    const grid = $('memGrid');
    grid.innerHTML = '';
    for (let i = 0; i < 16; i++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `mem-cell${state.r3TargetSet.has(i) ? ' lit' : ''}`;
        cell.dataset.idx = String(i);
        cell.setAttribute('aria-label', `Cell ${i + 1}`);
        cell.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            onMemCellPick(i, cell);
        });
        grid.appendChild(cell);
    }

    playTone(460, 0.06, 'sine', 0.055);

    const t1 = setTimeout(() => {
        if (!$('screenR3').classList.contains('active') || state.r3Phase !== 'watch') return;
        for (const c of grid.children) c.classList.remove('lit');
        state.r3Phase = 'mask';
        $('memMask').classList.remove('hidden');
        $('memStatus').textContent = t.r3Mask;
        startStaticNoiseLoop();

        const t2 = setTimeout(() => {
            if (!$('screenR3').classList.contains('active') || state.r3Phase !== 'mask') return;
            state.r3Phase = 'recall';
            if (state.noiseRaf) { cancelAnimationFrame(state.noiseRaf); state.noiseRaf = null; }
            $('memMask').classList.add('hidden');
            $('memStatus').textContent = fmt(t.r3Recall, { left: span });
            playTone(680, 0.045, 'triangle', 0.05);
        }, 280);
        state.r3Timers.push(t2);
    }, 850);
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
        spawnHitSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#22D3EE', '#00E599', '#FAFAFA'], 12);
        playTone(PENTATONIC_HZ[(state.r3Picked.size - 1) % PENTATONIC_HZ.length], 0.07, 'sine', 0.07);
        const left = state.r3TargetSet.size - state.r3Picked.size;
        if (left === 0) {
            state.r3MaxSpan = state.r3TargetSet.size;
            state.r3Phase = 'done';
            state.r3Idx++;
            updateR3Dots();
            $('memStatus').textContent = t.r3StageClear;
            const tNext = setTimeout(() => {
                if (!$('screenR3').classList.contains('active')) return;
                if (state.r3Idx >= state.r3Stages.length) finishAllRounds();
                else runMemoryStage();
            }, 340);
            state.r3Timers.push(tNext);
        } else {
            $('memStatus').textContent = fmt(t.r3Recall, { left });
        }
    } else {
        cellEl.classList.add('wrong');
        state.r3Phase = 'done';
        // Reveal missed target tiles so user immediately sees where they were
        const cells = $('memGrid').querySelectorAll('.mem-cell');
        for (const targetIdx of state.r3TargetSet) {
            if (!state.r3Picked.has(targetIdx) && cells[targetIdx]) {
                cells[targetIdx].classList.add('missed-reveal');
            }
        }
        playTone(195, 0.14, 'sawtooth', 0.075);
        const tEnd = setTimeout(() => {
            if (!$('screenR3').classList.contains('active')) return;
            finishAllRounds();
        }, 780);
        state.r3Timers.push(tEnd);
    }
}

/* ================= FINAL SCORING & VIRAL RESULT ================= */
function getTierLabel(topPercent, compact = false) {
    const code = topPercent <= 10 ? 'S+' : (topPercent <= 25 ? 'S' : (topPercent <= 45 ? 'A+' : (topPercent <= 68 ? 'A' : 'B+')));
    return compact ? code : `TIER ${code}`;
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
    const isNewBest = savePersonalBest(result.brainAge);
    showScreen('screenResult');
    renderResult(result, { animate: true, isNewBest });
    playFanfare();
    if (result.topPercent <= 35 || isNewBest) fireConfetti();
}

function renderResult(res, { animate = true, isNewBest = false } = {}) {
    const t = getT();
    const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;

    $('resTierChip').textContent = isNewBest ? `${getTierLabel(res.topPercent, true)} · NEW BEST` : getTierLabel(res.topPercent);
    $('resEmblem').innerHTML = ARCHETYPE_SVGS[res.archetypeKey] || ARCHETYPE_SVGS.balanced_tactician;
    $('resAgeUnit').textContent = t.ageUnit;
    $('resTopBadge').textContent = fmt(t.topBadge, { top: res.topPercent });
    $('resArchBadge').textContent = arch.name;
    $('resArchDesc').textContent = arch.desc;

    // Smooth age number roll-in
    if (state.ageAnimRaf) cancelAnimationFrame(state.ageAnimRaf);
    if (animate) {
        const startAge = Math.min(72, res.brainAge + 18);
        const tStart = performance.now();
        const dur = 520;
        const stepAge = (now) => {
            const p = Math.min(1, (now - tStart) / dur);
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
    $('resDeVal').textContent = `ΔE ${formatDeltaEDisplay(res)}`;
    $('resMemVal').textContent = `${res.metrics.memorySpan} ${t.m3Unit}`;

    $('resRtPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.reaction) });
    $('resDePct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.color) });
    $('resMemPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.memory) });

    requestAnimationFrame(() => {
        $('barRt').style.width = `${Math.max(8, res.scores.reaction)}%`;
        $('barDe').style.width = `${Math.max(8, res.scores.color)}%`;
        $('barMem').style.width = `${Math.max(8, res.scores.memory)}%`;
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
    }, 2600);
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
    $('startBtn').addEventListener('click', startRound1);
    $('retryBtn').addEventListener('click', startRound1);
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
        if (e.code === 'Space' && $('screenR1').classList.contains('active')) {
            e.preventDefault();
            if (e.repeat) return;
            handleReflexTrigger();
        }
    });
}

init();
