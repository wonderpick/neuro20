/**
 * Neuro20 v5.0 — Audio Synth, Particle VFX & Living Pre-Round Mini Demos
 * Keeps all sound, canvas particles, and looping intro animations isolated & lightweight.
 */
import { TARGET_COLORS } from './i18n.js';

export const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

let audioCtx = null;
let soundEnabled = true;

export function setSoundEnabled(val) {
    soundEnabled = Boolean(val);
}

export function isSoundEnabled() {
    return soundEnabled;
}

export function unlockAudio() {
    if (!soundEnabled) return;
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    } catch {}
}

export function playTone(freq, duration = 0.065, type = 'sine', gainVal = 0.065, delaySec = 0) {
    if (!soundEnabled || !audioCtx) return;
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

export function playRevealFanfare() {
    playTone(392.0, 0.09, 'triangle', 0.055, 0);
    playTone(523.25, 0.1, 'triangle', 0.065, 0.08);
    playTone(659.25, 0.11, 'triangle', 0.07, 0.16);
    playTone(1046.5, 0.28, 'sine', 0.075, 0.25);
}

export function playLevelClearChime() {
    playTone(587.33, 0.07, 'triangle', 0.055, 0);
    playTone(880.0, 0.13, 'sine', 0.065, 0.06);
}

/* ================= FULL-SCREEN PARTICLE & CONFETTI CANVAS ================= */
const fxParticles = [];
let fxRaf = null;

export function clearFxCanvas() {
    if (fxRaf) {
        cancelAnimationFrame(fxRaf);
        fxRaf = null;
    }
    fxParticles.length = 0;
    const canvas = document.getElementById('fxCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function runFxLoop() {
    const canvas = document.getElementById('fxCanvas');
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
            p.vx *= 0.965;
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
            if (p.rect) {
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        if (fxParticles.length > 0) fxRaf = requestAnimationFrame(tick);
        else {
            ctx.clearRect(0, 0, w, h);
            fxRaf = null;
        }
    };
    if (!fxRaf) fxRaf = requestAnimationFrame(tick);
}

export function spawnSpark(clientX, clientY, colors = ['#00E599', '#FAFAFA'], count = 16) {
    const cx = Number.isFinite(clientX) ? clientX : window.innerWidth / 2;
    const cy = Number.isFinite(clientY) ? clientY : window.innerHeight * 0.45;
    for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const sp = 2.8 + Math.random() * 5.6;
        fxParticles.push({
            x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            gravity: 0.13, size: 4 + Math.random() * 4.5, rot: 0, vrot: 0,
            color: colors[i % colors.length], life: 1, decay: 0.034 + Math.random() * 0.015, rect: false,
        });
    }
    runFxLoop();
}

export function fireConfetti(burstCount = 60) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const colors = ['#00E599', '#22D3EE', '#A855F7', '#F59E0B', '#F43F5E', '#FAFAFA'];
    for (let i = 0; i < burstCount; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.65;
        const sp = 5.5 + Math.random() * 9.5;
        fxParticles.push({
            x: w / 2 + (Math.random() - 0.5) * 120, y: h * 0.36,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.4,
            gravity: 0.24, size: 5 + Math.random() * 6,
            rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.3,
            color: colors[i % colors.length], life: 1, decay: 0.013, rect: true,
        });
    }
    runFxLoop();
}

export function startStaticNoiseLoop(state) {
    const canvas = document.getElementById('noiseCanvas');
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

/* ================= LIVING PRE-ROUND ANIMATED MINI DEMOS ================= */
let introDemoTimer = null;

export function stopIntroDemo() {
    if (introDemoTimer) {
        clearInterval(introDemoTimer);
        introDemoTimer = null;
    }
}

export function startIntroDemo(roundNum, containerEl, targetColor = TARGET_COLORS[0], labels = {}) {
    stopIntroDemo();
    if (!containerEl) return;

    if (roundNum === 1) {
        // Visual passing-color explainer: colors stream past -> TARGET flashes with shrinking bar + TAP burst BEFORE it passes!
        const decoys = TARGET_COLORS.filter((c) => c.key !== targetColor.key);
        const goWord = labels.goWord || 'TAP!';
        const targetLabel = labels.targetName || targetColor.key.toUpperCase();
        containerEl.innerHTML = [
            `<div class="demo-r1-stage">`,
            `  <div class="demo-top-row">`,
            `    <span class="demo-target-chip"><i style="background:${targetColor.hex};box-shadow:0 0 8px ${targetColor.hex}"></i>${targetLabel}</span>`,
            `    <span class="demo-lv-badge">LV.1 → 15 ⚡</span>`,
            `  </div>`,
            `  <div class="demo-stream-row">`,
            `    <span class="demo-card demo-card-side" data-slot="0"></span>`,
            `    <span class="demo-card demo-card-main" data-slot="1">`,
            `      <i class="demo-r1-ring"></i>`,
            `      <b class="demo-card-txt"></b>`,
            `    </span>`,
            `    <span class="demo-card demo-card-side" data-slot="2"></span>`,
            `  </div>`,
            `  <div class="demo-bar-track"><i class="demo-bar-fill"></i></div>`,
            `</div>`,
        ].join('');

        const s0 = containerEl.querySelector('[data-slot="0"]');
        const s1 = containerEl.querySelector('[data-slot="1"]');
        const s2 = containerEl.querySelector('[data-slot="2"]');
        const ring = containerEl.querySelector('.demo-r1-ring');
        const txt = containerEl.querySelector('.demo-card-txt');
        const bar = containerEl.querySelector('.demo-bar-fill');

        // Sequence of passing colors: decoy, decoy, decoy, TARGET (hit before passing!), decoy...
        const seq = [decoys[0], decoys[1], decoys[2], targetColor, decoys[3], decoys[4]];
        let idx = 0;
        const apply = () => {
            const prev = seq[(idx + seq.length - 1) % seq.length];
            const cur = seq[idx % seq.length];
            const next = seq[(idx + 1) % seq.length];
            const isTarget = cur.key === targetColor.key;

            s0.style.background = prev.hex;
            s1.style.background = cur.hex;
            s1.style.boxShadow = isTarget ? `0 0 26px ${cur.hex}CC` : `0 4px 12px rgba(0,0,0,0.35)`;
            s1.classList.toggle('is-target', isTarget);
            s2.style.background = next.hex;

            txt.textContent = isTarget ? goWord : '✕';
            txt.style.color = isTarget ? (targetColor.darkText ? '#05130D' : '#FFFFFF') : 'rgba(255,255,255,0.55)';
            ring.style.borderColor = isTarget ? '#FFFFFF' : 'transparent';
            ring.classList.remove('pulse');
            void ring.offsetWidth;
            if (isTarget) ring.classList.add('pulse');

            bar.classList.remove('drain');
            void bar.offsetWidth;
            if (isTarget) {
                bar.style.background = targetColor.hex;
                bar.classList.add('drain');
            } else {
                bar.style.background = 'rgba(255,255,255,0.16)';
                bar.style.width = '100%';
            }
            idx++;
        };
        apply();
        introDemoTimer = setInterval(apply, 720);
        return;
    }

    if (roundNum === 2) {
        // Visual Odd-Shade explainer: 3x3 grid + shrinking timer bar + glowing ring locking onto the 1 odd shade!
        const palettes = [
            { base: '#4F63D8', odd: '#96AEFF' },
            { base: '#0E9F72', odd: '#48F2B8' },
            { base: '#C84B7A', odd: '#FF8AC0' },
            { base: '#C97B22', odd: '#FFC162' },
        ];
        containerEl.innerHTML = [
            `<div class="demo-r2-stage">`,
            `  <div class="demo-top-row">`,
            `    <span class="demo-mini-pill">1 / 9</span>`,
            `    <span class="demo-lv-badge">LV.1 → 15 👁️</span>`,
            `  </div>`,
            `  <div class="demo-grid">${'<i class="demo-c"></i>'.repeat(9)}</div>`,
            `  <div class="demo-bar-track"><i class="demo-bar-fill demo-bar-r2"></i></div>`,
            `</div>`,
        ].join('');
        const tiles = Array.from(containerEl.querySelectorAll('.demo-c'));
        const bar = containerEl.querySelector('.demo-bar-r2');
        let step = 0;
        const apply = () => {
            const pal = palettes[step % palettes.length];
            const oddIdx = [4, 1, 7, 2, 6, 5][step % 6];
            tiles.forEach((tile, idx) => {
                const isOdd = idx === oddIdx;
                tile.style.background = isOdd ? pal.odd : pal.base;
                tile.classList.toggle('demo-odd-ping', isOdd);
            });
            bar.classList.remove('drain-slow');
            void bar.offsetWidth;
            bar.classList.add('drain-slow');
            step++;
        };
        apply();
        introDemoTimer = setInterval(apply, 1080);
        return;
    }

    // Round 3: Visual 3-Step Memory explainer (👀 Watch cyan -> ▦ Hide mask -> 👆 Tap emerald recall!)
    containerEl.innerHTML = [
        `<div class="demo-r3-stage">`,
        `  <div class="demo-top-row">`,
        `    <div class="demo-steps-pill"><span data-p="0">👀</span><i>→</i><span data-p="1">▦</span><i>→</i><span data-p="2">👆</span></div>`,
        `    <span class="demo-lv-badge">LV.1 → 15 🧩</span>`,
        `  </div>`,
        `  <div class="demo-grid demo-mem">${'<i class="demo-m"></i>'.repeat(9)}</div>`,
        `</div>`,
    ].join('');
    const cells = Array.from(containerEl.querySelectorAll('.demo-m'));
    const pills = [0, 1, 2].map((p) => containerEl.querySelector(`[data-p="${p}"]`));
    const patterns = [[0, 4, 8], [1, 3, 7], [2, 4, 6]];
    let patIdx = 0;
    let phase = 0; // 0: lit cyan, 1: hidden mask, 2..4: recall 1..3
    const apply = () => {
        const pat = patterns[patIdx % patterns.length];
        cells.forEach((c) => { c.className = 'demo-m'; });
        const activeStep = phase === 0 ? 0 : (phase === 1 ? 1 : 2);
        pills.forEach((el, idx) => el && el.classList.toggle('on', idx === activeStep));

        if (phase === 0) {
            pat.forEach((idx) => cells[idx].classList.add('lit'));
        } else if (phase === 1) {
            cells.forEach((c) => c.classList.add('masked'));
        } else if (phase >= 2 && phase <= 4) {
            const count = phase - 1;
            for (let k = 0; k < count; k++) cells[pat[k]].classList.add('ok');
        }
        phase++;
        if (phase > 4) {
            phase = 0;
            patIdx++;
        }
    };
    apply();
    introDemoTimer = setInterval(apply, 660);
}
