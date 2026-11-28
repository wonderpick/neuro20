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

/* ================= LIVING PRE-ROUND ANIMATED MINI DEMOS ================= */
let introDemoTimer = null;

export function stopIntroDemo() {
    if (introDemoTimer) {
        clearInterval(introDemoTimer);
        introDemoTimer = null;
    }
}

export function startIntroDemo(roundNum, containerEl, targetColor = TARGET_COLORS[0]) {
    stopIntroDemo();
    if (!containerEl) return;

    if (roundNum === 1) {
        // Live mini reflex demo: flashes decoy colors then pulses TARGET with ring!
        const decoys = TARGET_COLORS.filter((c) => c.key !== targetColor.key);
        containerEl.innerHTML = `<div class="demo-r1"><span class="demo-r1-ring"></span><span class="demo-r1-dot"></span></div>`;
        const dot = containerEl.querySelector('.demo-r1-dot');
        const ring = containerEl.querySelector('.demo-r1-ring');
        let step = 0;
        const apply = () => {
            const isTarget = step % 4 === 3;
            const col = isTarget ? targetColor : decoys[step % decoys.length];
            dot.style.background = col.hex;
            dot.style.boxShadow = isTarget ? `0 0 28px ${col.hex}BB` : `0 0 12px ${col.hex}44`;
            dot.style.transform = isTarget ? 'scale(1.12)' : 'scale(0.94)';
            ring.style.borderColor = col.hex;
            ring.classList.toggle('pulse', isTarget);
            step++;
        };
        apply();
        introDemoTimer = setInterval(apply, 680);
        return;
    }

    if (roundNum === 2) {
        // Live mini Odd-Shade demo: shifts color families & hops odd tile with highlight ring!
        const palettes = [
            { base: '#4F63D8', odd: '#8DA4FF' },
            { base: '#0E9F72', odd: '#34E8AA' },
            { base: '#C84B7A', odd: '#FF7EB3' },
            { base: '#C97B22', odd: '#FFB74D' },
        ];
        containerEl.innerHTML = `<div class="demo-grid">${'<i class="demo-c"></i>'.repeat(9)}</div>`;
        const tiles = Array.from(containerEl.querySelectorAll('.demo-c'));
        let step = 0;
        const apply = () => {
            const pal = palettes[step % palettes.length];
            const oddIdx = [4, 1, 7, 2, 6, 5][step % 6];
            tiles.forEach((tile, idx) => {
                const isOdd = idx === oddIdx;
                tile.style.background = isOdd ? pal.odd : pal.base;
                tile.classList.toggle('demo-odd-ping', isOdd);
            });
            step++;
        };
        apply();
        introDemoTimer = setInterval(apply, 1050);
        return;
    }

    // Round 3: Live mini Memory demo (light 3 tiles -> hide -> snap emerald recall!)
    containerEl.innerHTML = `<div class="demo-grid demo-mem">${'<i class="demo-m"></i>'.repeat(9)}</div>`;
    const cells = Array.from(containerEl.querySelectorAll('.demo-m'));
    const patterns = [[0, 4, 8], [1, 3, 7], [2, 4, 6]];
    let patIdx = 0;
    let phase = 0; // 0: lit cyan, 1: hidden, 2: recall 1, 3: recall 2, 4: recall 3
    const apply = () => {
        const pat = patterns[patIdx % patterns.length];
        cells.forEach((c) => { c.className = 'demo-m'; });
        if (phase === 0) {
            pat.forEach((idx) => cells[idx].classList.add('lit'));
        } else if (phase === 1) {
            // brief hidden memory hold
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
    introDemoTimer = setInterval(apply, 620);
}
