/**
 * Neuro20 v6.0 — Explosive AAA Motion-Graphics 9:16 Video Engine & Live Result Card Renderer
 * - Renders high-impact commercial arcade motion graphics:
 *     0.0s–1.05s: Radial neon speed lines + RGB chromatic glitch scan + vortex countdown slam
 *     1.05s–2.45s: White-hot impact flash + double concentric shockwaves + micro screen shake
 *                  + 84 explosive sparks/confetti + giant slamming Brain Age + metallic Tier Stamp
 *     2.45s–3.85s: Diagonal iridescent prism sheen + electric surge across 3 glowing power bars
 *     3.85s–5.00s: Pulsing neon challenge frame + cached ISO/IEC 18004 scannable QR code
 * - Powers BOTH the live auto-playing Result Card AND the background MP4 MediaRecorder!
 * - Provides automatic pre-rendered explosive `assets/og/vid-{lang}.mp4` fallback when live
 *   recording is unavailable or not yet finished.
 */
import { fmt, I18N, pickConsumerGrade } from './i18n.js';
import { drawQrToCanvas } from './qr.js';
import { getTierMeta } from './telemetry.js';

export const REEL_W = 720;
export const REEL_H = 1280;
export const REEL_DURATION_MS = 5000;

export function getSupportedVideoMimes() {
    if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return [];
    const candidates = [
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
    ];
    const supported = [];
    for (const mime of candidates) {
        try {
            if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
                supported.push(mime);
            }
        } catch {}
    }
    return supported;
}

export function canRecordCanvasVideo(canvasEl) {
    return Boolean(canvasEl && typeof canvasEl.captureStream === 'function' && getSupportedVideoMimes().length > 0);
}

export function createCachedQrCanvas(url) {
    const qrCanvas = document.createElement('canvas');
    qrCanvas.width = 140;
    qrCanvas.height = 140;
    const qCtx = qrCanvas.getContext('2d');
    if (qCtx) {
        try { drawQrToCanvas(qCtx, url, 0, 0, 140, '#09090D', '#FFFFFF'); } catch {}
    }
    return qrCanvas;
}

export function createExplosiveParticles(accent, glow) {
    const colors = [accent, glow, '#FFFFFF', '#F59E0B', '#A855F7', '#F43F5E'];
    const list = [];
    for (let i = 0; i < 84; i++) {
        const angle = (Math.PI * 2 * i) / 84 + ((i * 23) % 11) * 0.035;
        const speed = 180 + ((i * 67) % 420);
        list.push({
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 110,
            size: 5 + (i % 8) * 1.45,
            rotSpeed: (i % 2 === 0 ? 1 : -1) * (3 + (i % 5)),
            color: colors[i % colors.length],
            isStreak: i % 3 === 0,
        });
    }
    return list;
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function easeOutCubic(x) {
    const c = Math.max(0, Math.min(1, x));
    return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(x) {
    const c = Math.max(0, Math.min(1, x));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function drawReelFrame(ctx, elapsedMs, opts) {
    const { result, lang, duelUrl, colorLv, memLv, particles, qrCanvas, liveRankLine = '' } = opts;
    const t = I18N[lang] || I18N.en;
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const tier = getTierMeta(result.topPercent);
    const sec = Math.max(0, Math.min(REEL_DURATION_MS / 1000, elapsedMs / 1000));
    const W = REEL_W;
    const H = REEL_H;
    const sans = '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const mono = '"JetBrains Mono", Consolas, monospace';

    // Impact micro screen shake right at 1.05s slam
    const revT = sec - 1.05;
    let shakeX = 0;
    let shakeY = 0;
    if (revT >= 0 && revT < 0.28) {
        const amp = (1 - revT / 0.28) * 14;
        shakeX = Math.sin(revT * 115) * amp;
        shakeY = Math.cos(revT * 92) * amp;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Deep dark studio backdrop + breathing dual energy orbs
    ctx.fillStyle = '#07070B';
    ctx.fillRect(-20, -20, W + 40, H + 40);

    const orbMove = Math.sin(sec * 3.1) * 60;
    const g1 = ctx.createRadialGradient(170 + orbMove, 250, 20, 170 + orbMove, 250, 480);
    g1.addColorStop(0, `${tier.accent}52`);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(560 - orbMove, 1020, 20, 560 - orbMove, 1020, 480);
    g2.addColorStop(0, `${tier.glow}42`);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Perspective cyber-arcade grid
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let gx = 60; gx < W; gx += 60) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 60; gy < H; gy += 60) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Top Brand + Live Progress Bar
    ctx.textAlign = 'left';
    ctx.fillStyle = tier.accent;
    ctx.beginPath(); ctx.arc(60, 68, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 24px ${sans}`;
    ctx.fillText('NEURO', 78, 76);
    const nw = ctx.measureText('NEURO').width;
    ctx.fillStyle = tier.accent;
    ctx.fillText('20', 82 + nw, 76);

    roundRect(ctx, 48, 98, W - 96, 5, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRect(ctx, 48, 98, Math.max(8, (W - 96) * (sec / 5)), 5, 3);
    ctx.fillStyle = tier.accent;
    ctx.fill();

    // PHASE 1: HYPER-SPEED VORTEX BUILDUP (0.0s -> 1.05s)
    if (sec < 1.05) {
        const p = sec / 1.05;
        // Radial neon speed-lines converging into center!
        ctx.save();
        ctx.translate(W / 2, 580);
        for (let i = 0; i < 28; i++) {
            const ang = (Math.PI * 2 * i) / 28 + sec * 0.9;
            const rOuter = 540 - ((sec * 700 + i * 37) % 360);
            const rInner = Math.max(120, rOuter - 110);
            ctx.strokeStyle = i % 2 === 0 ? `${tier.accent}88` : `${tier.glow}66`;
            ctx.lineWidth = i % 3 === 0 ? 3.5 : 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * rOuter, Math.sin(ang) * rOuter);
            ctx.lineTo(Math.cos(ang) * rInner, Math.sin(ang) * rInner);
            ctx.stroke();
        }
        ctx.restore();

        // Double spinning energy rings
        const ringR = 132 + Math.sin(p * Math.PI * 8) * 16;
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(W / 2, 580, ringR, sec * 5, sec * 5 + Math.PI * 1.45); ctx.stroke();
        ctx.strokeStyle = tier.glow;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(W / 2, 580, ringR + 22, -sec * 4, -sec * 4 + Math.PI * 1.2); ctx.stroke();

        // Chromatic RGB glitch spinning age numbers
        const fakeAge = 18 + Math.floor((sec * 63) % 48);
        ctx.textAlign = 'center';
        ctx.font = `900 138px ${sans}`;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.fillText(String(fakeAge), W / 2 - 5, 626);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.fillText(String(fakeAge), W / 2 + 5, 626);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(fakeAge), W / 2, 626);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 48px ${sans}`;
        ctx.fillText(t.heroTitle, W / 2, 300, W - 84);
        ctx.restore();
        return;
    }

    // PHASE 2+: EXPLOSIVE REVEAL SLAM (1.05s -> 5.0s)
    const slamP = easeOutBack(Math.min(1, revT / 0.34));

    // Radial energy burst rays behind the card
    if (revT < 1.4) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.45 * (1 - revT / 1.4));
        ctx.translate(W / 2, 360);
        for (let i = 0; i < 20; i++) {
            const a = (Math.PI * 2 * i) / 20 + revT * 0.4;
            ctx.strokeStyle = i % 2 === 0 ? tier.accent : tier.glow;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
            ctx.lineTo(Math.cos(a) * (240 + revT * 460), Math.sin(a) * (240 + revT * 460));
            ctx.stroke();
        }
        ctx.restore();
    }

    // Main Holographic Chassis
    ctx.save();
    ctx.translate(W / 2, 570);
    ctx.scale(0.88 + 0.12 * slamP, 0.88 + 0.12 * slamP);
    ctx.translate(-W / 2, -570);

    roundRect(ctx, 40, 128, W - 80, 886, 36);
    ctx.fillStyle = 'rgba(18, 18, 26, 0.96)';
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}AA`;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Sweeping iridescent prism light glare
    const sheenX = -260 + ((revT * 440) % (W + 520));
    ctx.save();
    roundRect(ctx, 40, 128, W - 80, 886, 36);
    ctx.clip();
    const sg = ctx.createLinearGradient(sheenX, 128, sheenX + 240, 1014);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.45, `${tier.accent}24`);
    sg.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(40, 128, W - 80, 886);
    ctx.restore();

    // Eyebrow
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A1A1B2';
    ctx.font = `800 23px ${sans}`;
    ctx.fillText(t.resLabel, W / 2, 188, W - 140);

    // Giant Glowing Brain Age + Chromatic Rim on Slam
    const ageStr = String(result.brainAge);
    const unitStr = t.ageUnit;
    ctx.font = `900 176px ${sans}`;
    const ageW = ctx.measureText(ageStr).width;
    ctx.font = `800 54px ${sans}`;
    const unitW = ctx.measureText(unitStr).width;
    const sx = W / 2 - (ageW + 12 + unitW) / 2;

    ctx.textAlign = 'left';
    ctx.font = `900 176px ${sans}`;
    if (revT < 0.45) {
        const off = (1 - revT / 0.45) * 8;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.fillText(ageStr, sx - off, 356);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.fillText(ageStr, sx + off, 356);
    }
    ctx.save();
    ctx.shadowColor = `${tier.accent}88`;
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(ageStr, sx, 356);
    ctx.restore();

    ctx.fillStyle = tier.accent;
    ctx.font = `800 54px ${sans}`;
    ctx.fillText(unitStr, sx + ageW + 12, 354);

    // Tier Stamp Slam
    if (revT >= 0.16) {
        const stP = easeOutBack(Math.min(1, (revT - 0.16) / 0.25));
        ctx.save();
        ctx.translate(W - 122, 198);
        ctx.rotate(-0.14);
        ctx.scale(1.8 - 0.8 * stP, 1.8 - 0.8 * stP);
        roundRect(ctx, -60, -29, 120, 58, 15);
        ctx.fillStyle = `${tier.accent}3A`;
        ctx.fill();
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 30px ${mono}`;
        ctx.fillText(tier.code, 0, 11);
        ctx.restore();
    }

    // Top % + Archetype Pill
    const pillTxt = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.textAlign = 'center';
    ctx.font = `800 27px ${sans}`;
    const pillW = Math.min(W - 120, Math.max(320, ctx.measureText(pillTxt).width + 68));
    roundRect(ctx, W / 2 - pillW / 2, 392, pillW, 58, 29);
    ctx.fillStyle = `${tier.accent}2B`;
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}99`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pillTxt, W / 2, 430, pillW - 30);

    // Live World Rank (if active) or crisp archetype line
    ctx.fillStyle = liveRankLine ? '#A7F3D0' : '#D4D4E0';
    ctx.font = `700 22px ${sans}`;
    ctx.fillText(liveRankLine || arch.desc, W / 2, 492, W - 124);

    // 3 Electric Power Bars with Glowing Surge Flare
    const g1Lbl = pickConsumerGrade(t.reflexGrades, result.scores.reaction);
    const g2Lbl = `${colorLv > 0 ? `LV.${colorLv} · ` : ''}${pickConsumerGrade(t.colorGrades, result.scores.color)}`;
    const g3Lbl = `${memLv > 0 ? `LV.${memLv} · ` : ''}${pickConsumerGrade(t.memGrades, result.scores.memory)}`;
    const rows = [
        { icon: '⚡', label: t.m1Name, val: g1Lbl, pct: result.scores.reaction, c1: '#00A86B', c2: '#00E599', txt: '#6EE7B7' },
        { icon: '👁️', label: t.m2Name, val: g2Lbl, pct: result.scores.color, c1: '#7C3AED', c2: '#C084FC', txt: '#D8B4FE' },
        { icon: '🧩', label: t.m3Name, val: g3Lbl, pct: result.scores.memory, c1: '#0891B2', c2: '#22D3EE', txt: '#A5F3FC' },
    ];

    rows.forEach((row, idx) => {
        const rowDelay = 0.44 + idx * 0.2;
        const barP = easeOutCubic(Math.min(1, Math.max(0, (revT - rowDelay) / 0.52)));
        const y = 534 + idx * 146;

        ctx.save();
        ctx.globalAlpha = Math.min(1, barP * 2.4);
        roundRect(ctx, 74, y, W - 148, 124, 20);
        ctx.fillStyle = 'rgba(255,255,255,0.048)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.11)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E4E4EE';
        ctx.font = `700 23px ${sans}`;
        ctx.fillText(`${row.icon} ${row.label}`, 100, y + 44, 260);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 24px ${sans}`;
        ctx.fillText(row.val, W - 100, y + 45, 290);

        const trackW = W - 200;
        roundRect(ctx, 100, y + 68, trackW, 17, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();

        const targetW = Math.max(26, Math.round((trackW * Math.max(8, row.pct)) / 100));
        const curW = Math.max(14, Math.round(targetW * barP));
        roundRect(ctx, 100, y + 68, curW, 17, 9);
        const grad = ctx.createLinearGradient(100, 0, 100 + curW, 0);
        grad.addColorStop(0, row.c1);
        grad.addColorStop(1, row.c2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Glowing flare tip at the end of each energy bar
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(100 + curW - 4, y + 76.5, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = row.txt;
        ctx.font = `800 18px ${sans}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.pct) }), W - 100, y + 109);
        ctx.restore();
    });

    ctx.restore(); // end chassis

    // Double Concentric Shockwave Rings at Slam
    if (revT < 0.72) {
        const rp1 = revT / 0.72;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - rp1);
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 12 * (1 - rp1 * 0.75);
        ctx.beginPath(); ctx.arc(W / 2, 355, 65 + rp1 * 430, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
    if (revT >= 0.08 && revT < 0.85) {
        const rp2 = (revT - 0.08) / 0.77;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.85 * (1 - rp2));
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 6 * (1 - rp2 * 0.75);
        ctx.beginPath(); ctx.arc(W / 2, 355, 45 + rp2 * 360, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // Bottom Viral CTA + Cached Scannable QR Code
    const ctaP = easeOutCubic(Math.min(1, Math.max(0, (revT - 0.9) / 0.45)));
    if (ctaP > 0) {
        ctx.save();
        ctx.globalAlpha = ctaP;
        const pulse = 1 + Math.sin(sec * 7.5) * 0.03;
        ctx.textAlign = 'left';
        ctx.save();
        ctx.translate(58, 1112);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 35px ${sans}`;
        ctx.fillText(t.videoCta, 0, 0, 445);
        ctx.restore();

        ctx.fillStyle = tier.accent;
        ctx.font = `700 22px ${mono}`;
        ctx.fillText('wonderpick.github.io/neuro20', 58, 1158, 445);

        ctx.fillStyle = '#A1A1B2';
        ctx.font = `700 20px ${sans}`;
        ctx.fillText(t.qrHint, 58, 1196, 445);

        roundRect(ctx, W - 210, 1044, 160, 160, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        if (qrCanvas) {
            ctx.drawImage(qrCanvas, W - 200, 1054, 140, 140);
        } else {
            try { drawQrToCanvas(ctx, duelUrl, W - 200, 1054, 140, '#09090D', '#FFFFFF'); } catch {}
        }
        ctx.restore();
    }

    // 84 Explosive Particles + Neon Streaks
    if (revT < 1.9 && Array.isArray(particles)) {
        for (const p of particles) {
            const x = W / 2 + p.vx * revT;
            const y = 355 + p.vy * revT + 250 * revT * revT;
            const alpha = Math.max(0, 1 - revT / 1.9);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.rotate(p.rotSpeed * revT);
            ctx.fillStyle = p.color;
            if (p.isStreak) {
                ctx.fillRect(-p.size * 1.3, -2, p.size * 2.6, 4);
            } else {
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
            }
            ctx.restore();
        }
    }

    // White-Hot Impact Flash (0.14s right at slam!)
    if (revT >= 0 && revT < 0.14) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * (1 - revT / 0.14)).toFixed(3)})`;
        ctx.fillRect(-20, -20, W + 40, H + 40);
    }

    ctx.restore();
}

/**
 * Records a real 5s 9:16 explosive MP4/WebM onto a non-display:none canvas while optionally mirroring
 * every frame onto a visible Result Screen canvas (`mirrorCanvasEl`) for live auto-playing playback!
 */
export function recordShareVideo({ canvasEl, mirrorCanvasEl = null, result, lang, duelUrl, colorLv = 0, memLv = 0, liveRankLine = '', onProgress = null }) {
    canvasEl.width = REEL_W;
    canvasEl.height = REEL_H;
    const ctx = canvasEl.getContext('2d');
    const mCtx = mirrorCanvasEl ? mirrorCanvasEl.getContext('2d') : null;
    if (mirrorCanvasEl) {
        mirrorCanvasEl.width = REEL_W;
        mirrorCanvasEl.height = REEL_H;
    }

    const tier = getTierMeta(result.topPercent);
    const particles = createExplosiveParticles(tier.accent, tier.glow);
    const qrCanvas = createCachedQrCanvas(duelUrl);
    const opts = { result, lang, duelUrl, colorLv, memLv, liveRankLine, particles, qrCanvas };

    const mimes = getSupportedVideoMimes();
    let cancelled = false;
    let rafId = null;
    let recorder = null;
    let stream = null;
    let settled = false;

    const promise = new Promise((resolve) => {
        const done = (val) => {
            if (settled) return;
            settled = true;
            if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
            if (stream) { try { stream.getTracks().forEach((tr) => tr.stop()); } catch {} }
            resolve(val);
        };

        const chunks = [];
        let activeMime = '';
        if (mimes.length > 0 && typeof canvasEl.captureStream === 'function') {
            try {
                stream = canvasEl.captureStream(30);
                for (const candidate of mimes) {
                    try {
                        const rec = new MediaRecorder(stream, { mimeType: candidate, videoBitsPerSecond: 4_800_000 });
                        rec.ondataavailable = (ev) => {
                            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
                        };
                        rec.onerror = () => {
                            done({ blob: null, file: null, ext: '', mimeType: '' });
                        };
                        rec.onstop = () => {
                            if (cancelled || chunks.length === 0) {
                                done({ blob: null, file: null, ext: '', mimeType: '' });
                                return;
                            }
                            const ext = candidate.includes('mp4') ? 'mp4' : 'webm';
                            const blob = new Blob(chunks, { type: candidate });
                            const file = new File([blob], `neuro20-${lang}-${result.brainAge}.${ext}`, { type: candidate });
                            done({ blob, file, ext, mimeType: candidate });
                        };
                        rec.start(250);
                        recorder = rec;
                        activeMime = candidate;
                        break;
                    } catch {
                        recorder = null;
                    }
                }
            } catch {
                recorder = null;
            }
        }

        // Even if MediaRecorder is unavailable, still animate live onto mirrorCanvasEl so the Result Card explodes with FX!
        let elapsed = 0;
        let prevNow = performance.now();
        const step = (now) => {
            if (cancelled || settled) return;
            const dt = Math.max(0, Math.min(50, now - prevNow));
            prevNow = now;
            elapsed += dt;

            drawReelFrame(ctx, elapsed, opts);
            if (mCtx) mCtx.drawImage(canvasEl, 0, 0);
            if (typeof onProgress === 'function') {
                onProgress(Math.min(100, Math.round((elapsed / REEL_DURATION_MS) * 100)));
            }
            if (elapsed < REEL_DURATION_MS) {
                rafId = requestAnimationFrame(step);
            } else {
                drawReelFrame(ctx, REEL_DURATION_MS, opts);
                if (mCtx) mCtx.drawImage(canvasEl, 0, 0);
                if (typeof onProgress === 'function') onProgress(100);
                if (recorder && activeMime && recorder.state !== 'inactive') {
                    try { recorder.stop(); } catch { done({ blob: null, file: null, ext: '', mimeType: '' }); }
                } else {
                    done({ blob: null, file: null, ext: '', mimeType: '' });
                }
            }
        };
        rafId = requestAnimationFrame(step);
    });

    const cancel = () => {
        cancelled = true;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        if (recorder && recorder.state !== 'inactive') {
            try { recorder.stop(); } catch {}
        }
        if (stream) {
            try { stream.getTracks().forEach((tr) => tr.stop()); } catch {}
        }
    };

    return { promise, cancel };
}

/**
 * Preloads the static pre-rendered explosive language MP4 (`./assets/og/vid-{lang}.mp4`)
 * so even browsers without MediaRecorder OR instant taps always have a real explosive MP4 ready!
 */
export async function preloadFallbackVideo(lang = 'en') {
    const safeLang = ['en', 'ko', 'ja', 'es', 'zh'].includes(lang) ? lang : 'en';
    try {
        const res = await fetch(`./assets/og/vid-${safeLang}.mp4`, { cache: 'force-cache' });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob || blob.size < 5000) return null;
        const file = new File([blob], `neuro20-${safeLang}.mp4`, { type: 'video/mp4' });
        return { blob, file, ext: 'mp4', mimeType: 'video/mp4', isFallback: true };
    } catch {
        return null;
    }
}

export function triggerVideoDownload(videoAsset, filename = 'neuro20-result.mp4') {
    if (!videoAsset || !videoAsset.blob) return false;
    const objUrl = URL.createObjectURL(videoAsset.blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = videoAsset.file ? videoAsset.file.name : filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(objUrl);
    }, 150);
    return true;
}

export async function shareVideoNatively(videoAsset, { title, text, url }) {
    if (!videoAsset || !videoAsset.file || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
        return 'unsupported';
    }
    try {
        const shareData = { title, text: `${text}\n${url}`, files: [videoAsset.file] };
        if (navigator.canShare && !navigator.canShare({ files: [videoAsset.file] })) return 'unsupported';
        await navigator.share(shareData);
        return 'shared';
    } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
        return 'failed';
    }
}
