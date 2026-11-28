/**
 * Neuro20 v6.2 — Full-Width 800x1000 (4:5) Explosive 1-Shot Reveal Card & Mobile Auto-Video Engine
 * - Edge-to-edge 4:5 layout fills mobile screens 100% with huge typography & glowing energy bars
 *   (no skinny 9:16 side margins, no duplicate top logo, no wasted bottom QR gutter!).
 * - Plays 1-shot explosive reveal cleanly (radial speed-lines -> RGB glitch -> white-hot slam
 *   -> double shockwave + 84 sparks + prism glare + glowing bars) and lands cleanly on the finished card!
 */
import { fmt, I18N, pickConsumerGrade } from './i18n.js';
import { drawQrToCanvas } from './qr.js';
import { getTierMeta } from './telemetry.js';
import { drawVsReelFrame } from './vs-canvas.js';

export const REEL_W = 800;
export const REEL_H = 1000;
export const REEL_DURATION_MS = 4200;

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
    qrCanvas.width = 120;
    qrCanvas.height = 120;
    const qCtx = qrCanvas.getContext('2d');
    if (qCtx) {
        try { drawQrToCanvas(qCtx, url, 0, 0, 120, '#09090D', '#FFFFFF'); } catch {}
    }
    return qrCanvas;
}

export function createExplosiveParticles(accent, glow) {
    const colors = [accent, glow, '#FFFFFF', '#F59E0B', '#A855F7', '#F43F5E'];
    const list = [];
    for (let i = 0; i < 84; i++) {
        const angle = (Math.PI * 2 * i) / 84 + ((i * 23) % 11) * 0.035;
        const speed = 200 + ((i * 67) % 440);
        list.push({
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 110,
            size: 6 + (i % 8) * 1.5,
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
    const { result, lang, r1Lv = 0, colorLv, memLv, particles, qrCanvas = null, liveRankLine = '', cardTag = '' } = opts;
    const t = I18N[lang] || I18N.en;
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const tier = getTierMeta(result.topPercent);
    const sec = Math.max(0, Math.min(REEL_DURATION_MS / 1000, elapsedMs / 1000));
    const W = REEL_W;
    const H = REEL_H;
    const sans = '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const mono = '"JetBrains Mono", Consolas, monospace';

    // Impact micro screen shake right at 0.95s slam
    const revT = sec - 0.95;
    let shakeX = 0;
    let shakeY = 0;
    if (revT >= 0 && revT < 0.26) {
        const amp = (1 - revT / 0.26) * 14;
        shakeX = Math.sin(revT * 115) * amp;
        shakeY = Math.cos(revT * 92) * amp;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Rich full-bleed studio backdrop + dual neon energy glows
    ctx.fillStyle = '#0B0B11';
    ctx.fillRect(-20, -20, W + 40, H + 40);

    const orbMove = Math.sin(sec * 3.0) * 54;
    const g1 = ctx.createRadialGradient(200 + orbMove, 180, 20, 200 + orbMove, 180, 480);
    g1.addColorStop(0, `${tier.accent}54`);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(620 - orbMove, 840, 20, 620 - orbMove, 840, 460);
    g2.addColorStop(0, `${tier.glow}42`);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Subtle arcade grid
    ctx.strokeStyle = 'rgba(255,255,255,0.032)';
    ctx.lineWidth = 1;
    for (let gx = 56; gx < W; gx += 56) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 56; gy < H; gy += 56) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // PHASE 1: HYPER-SPEED VORTEX BUILDUP (0.0s -> 0.95s)
    if (sec < 0.95) {
        const p = sec / 0.95;
        ctx.save();
        ctx.translate(W / 2, H / 2);
        for (let i = 0; i < 28; i++) {
            const ang = (Math.PI * 2 * i) / 28 + sec * 0.95;
            const rOuter = 520 - ((sec * 740 + i * 37) % 340);
            const rInner = Math.max(130, rOuter - 115);
            ctx.strokeStyle = i % 2 === 0 ? `${tier.accent}88` : `${tier.glow}66`;
            ctx.lineWidth = i % 3 === 0 ? 4 : 2.2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * rOuter, Math.sin(ang) * rOuter);
            ctx.lineTo(Math.cos(ang) * rInner, Math.sin(ang) * rInner);
            ctx.stroke();
        }
        ctx.restore();

        const ringR = 148 + Math.sin(p * Math.PI * 8) * 16;
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(W / 2, H / 2, ringR, sec * 5.2, sec * 5.2 + Math.PI * 1.45); ctx.stroke();
        ctx.strokeStyle = tier.glow;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(W / 2, H / 2, ringR + 24, -sec * 4.2, -sec * 4.2 + Math.PI * 1.2); ctx.stroke();

        const fakeAge = 18 + Math.floor((sec * 65) % 48);
        ctx.textAlign = 'center';
        ctx.font = `900 162px ${sans}`;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.fillText(String(fakeAge), W / 2 - 6, H / 2 + 54);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.fillText(String(fakeAge), W / 2 + 6, H / 2 + 54);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(fakeAge), W / 2, H / 2 + 54);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 48px ${sans}`;
        ctx.fillText(t.heroTitle, W / 2, 220, W - 80);
        ctx.restore();
        return;
    }

    // PHASE 2+: FULL-BLEED EXPLOSIVE RESULT CARD (0.95s -> 4.2s, rests crisp & bright!)
    const slamP = easeOutBack(Math.min(1, revT / 0.34));

    // Radial energy burst rays
    if (revT < 1.3) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.45 * (1 - revT / 1.3));
        ctx.translate(W / 2, 270);
        for (let i = 0; i < 20; i++) {
            const a = (Math.PI * 2 * i) / 20 + revT * 0.4;
            ctx.strokeStyle = i % 2 === 0 ? tier.accent : tier.glow;
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 95, Math.sin(a) * 95);
            ctx.lineTo(Math.cos(a) * (250 + revT * 460), Math.sin(a) * (250 + revT * 460));
            ctx.stroke();
        }
        ctx.restore();
    }

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(0.9 + 0.1 * slamP, 0.9 + 0.1 * slamP);
    ctx.translate(-W / 2, -H / 2);

    // Sweeping iridescent prism glare (sweeps cleanly across once during reveal)
    if (revT < 2.2) {
        const sheenX = -260 + revT * 560;
        const sg = ctx.createLinearGradient(sheenX, 0, sheenX + 260, H);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.45, `${tier.accent}24`);
        sg.addColorStop(0.55, 'rgba(255,255,255,0.16)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, W, H);
    }

    // Eyebrow
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A1A1B5';
    ctx.font = `800 28px ${sans}`;
    ctx.fillText(t.resLabel, W / 2, 92, W - 120);

    // Giant Glowing Brain Age (Edge-to-Edge Readable!)
    const ageStr = String(result.brainAge);
    const unitStr = t.ageUnit;
    ctx.font = `900 218px ${sans}`;
    const ageW = ctx.measureText(ageStr).width;
    ctx.font = `800 66px ${sans}`;
    const unitW = ctx.measureText(unitStr).width;
    const sx = W / 2 - (ageW + 14 + unitW) / 2;

    ctx.textAlign = 'left';
    ctx.font = `900 218px ${sans}`;
    if (revT < 0.42) {
        const off = (1 - revT / 0.42) * 9;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.fillText(ageStr, sx - off, 290);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.fillText(ageStr, sx + off, 290);
    }
    ctx.save();
    ctx.shadowColor = `${tier.accent}88`;
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(ageStr, sx, 290);
    ctx.restore();

    ctx.fillStyle = tier.accent;
    ctx.font = `800 66px ${sans}`;
    ctx.fillText(unitStr, sx + ageW + 14, 286);

    // Angled Metallic Tier Stamp (Top-Right)
    if (revT >= 0.14) {
        const stP = easeOutBack(Math.min(1, (revT - 0.14) / 0.25));
        ctx.save();
        ctx.translate(W - 102, 92);
        ctx.rotate(-0.12);
        ctx.scale(1.8 - 0.8 * stP, 1.8 - 0.8 * stP);
        roundRect(ctx, -64, -32, 128, 64, 16);
        ctx.fillStyle = `${tier.accent}3A`;
        ctx.fill();
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 34px ${mono}`;
        ctx.fillText(tier.code, 0, 12);
        ctx.restore();
    }

    // Top % + Archetype Hero Pill
    const pillTxt = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.textAlign = 'center';
    ctx.font = `800 32px ${sans}`;
    const pillW = Math.min(W - 88, Math.max(380, ctx.measureText(pillTxt).width + 76));
    roundRect(ctx, W / 2 - pillW / 2, 326, pillW, 68, 34);
    ctx.fillStyle = `${tier.accent}2B`;
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}99`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pillTxt, W / 2, 371, pillW - 32);

    // Crisp 1-line subtitle (World Rank if live, else archetype summary)
    ctx.fillStyle = liveRankLine ? '#A7F3D0' : '#D4D4E4';
    ctx.font = `700 26px ${sans}`;
    ctx.fillText(liveRankLine || arch.desc, W / 2, 438, W - 96);

    // 3 BIG Edge-to-Edge Electric Ability Bars
    const g1Lbl = `${r1Lv > 0 ? `LV.${r1Lv} · ` : ''}${pickConsumerGrade(t.reflexGrades, result.scores.reaction)}`;
    const g2Lbl = `${colorLv > 0 ? `LV.${colorLv} · ` : ''}${pickConsumerGrade(t.colorGrades, result.scores.color)}`;
    const g3Lbl = `${memLv > 0 ? `LV.${memLv} · ` : ''}${pickConsumerGrade(t.memGrades, result.scores.memory)}`;
    const rows = [
        { icon: '⚡', label: t.m1Name, val: g1Lbl, pct: result.scores.reaction, c1: '#00A86B', c2: '#00E599', txt: '#6EE7B7' },
        { icon: '👁️', label: t.m2Name, val: g2Lbl, pct: result.scores.color, c1: '#7C3AED', c2: '#C084FC', txt: '#D8B4FE' },
        { icon: '🧩', label: t.m3Name, val: g3Lbl, pct: result.scores.memory, c1: '#0891B2', c2: '#22D3EE', txt: '#A5F3FC' },
    ];

    rows.forEach((row, idx) => {
        const rowDelay = 0.36 + idx * 0.18;
        const barP = easeOutCubic(Math.min(1, Math.max(0, (revT - rowDelay) / 0.5)));
        const y = 456 + idx * 144;

        ctx.save();
        ctx.globalAlpha = Math.min(1, barP * 2.5);
        roundRect(ctx, 42, y, W - 84, 128, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.11)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E8E8F2';
        ctx.font = `800 26px ${sans}`;
        ctx.fillText(`${row.icon} ${row.label}`, 70, y + 44, 260);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 27px ${sans}`;
        ctx.fillText(row.val, W - 70, y + 45, 360);

        const trackW = W - 140;
        roundRect(ctx, 70, y + 66, trackW, 18, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();

        const targetW = Math.max(30, Math.round((trackW * Math.max(8, row.pct)) / 100));
        const curW = Math.max(16, Math.round(targetW * barP));
        roundRect(ctx, 70, y + 66, curW, 18, 9);
        const grad = ctx.createLinearGradient(70, 0, 70 + curW, 0);
        grad.addColorStop(0, row.c1);
        grad.addColorStop(1, row.c2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(70 + curW - 5, y + 75, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = row.txt;
        ctx.font = `800 21px ${sans}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.pct) }), W - 70, y + 114);
        ctx.restore();
    });

    // Sleek Bottom Brand + URL + Scannable QR Watermark (Recovers 100% of screenshot/story viral traffic!)
    ctx.save();
    roundRect(ctx, 42, 892, W - 84, 86, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = tier.accent;
    ctx.beginPath(); ctx.arc(74, 922, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 22px ${sans}`;
    ctx.fillText('NEURO', 92, 930);
    const nw = ctx.measureText('NEURO').width;
    ctx.fillStyle = tier.accent;
    ctx.fillText('20', 95 + nw, 930);
    if (cardTag) {
        ctx.fillStyle = '#A7F3D0';
        ctx.font = `800 18px ${mono}`;
        ctx.fillText(`·  ${cardTag}`, 132 + nw, 930, 380);
    }

    ctx.fillStyle = '#B8BACB';
    ctx.font = `700 18px ${mono}`;
    ctx.fillText('wonderpick.github.io/neuro20', 68, 960, 560);

    if (qrCanvas) {
        roundRect(ctx, W - 122, 899, 72, 72, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.drawImage(qrCanvas, W - 118, 903, 64, 64);
    }
    ctx.restore();

    ctx.restore();

    // Double Concentric Shockwaves at Slam
    if (revT < 0.7) {
        const rp1 = revT / 0.7;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - rp1);
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 14 * (1 - rp1 * 0.75);
        ctx.beginPath(); ctx.arc(W / 2, 260, 70 + rp1 * 450, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
    if (revT >= 0.08 && revT < 0.82) {
        const rp2 = (revT - 0.08) / 0.74;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.85 * (1 - rp2));
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 6 * (1 - rp2 * 0.75);
        ctx.beginPath(); ctx.arc(W / 2, 260, 48 + rp2 * 380, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // 84 Explosive Sparks
    if (revT < 1.8 && Array.isArray(particles)) {
        for (const p of particles) {
            const x = W / 2 + p.vx * revT;
            const y = 260 + p.vy * revT + 260 * revT * revT;
            const alpha = Math.max(0, 1 - revT / 1.8);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.rotate(p.rotSpeed * revT);
            ctx.fillStyle = p.color;
            if (p.isStreak) ctx.fillRect(-p.size * 1.3, -2.5, p.size * 2.6, 5);
            else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
            ctx.restore();
        }
    }

    // White-Hot Impact Flash
    if (revT >= 0 && revT < 0.14) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * (1 - revT / 0.14)).toFixed(3)})`;
        ctx.fillRect(-20, -20, W + 40, H + 40);
    }

    ctx.restore();
}

export function recordShareVideo({ canvasEl, mirrorCanvasEl = null, result, vs = null, lang, duelUrl, r1Lv = 0, colorLv = 0, memLv = 0, liveRankLine = '', cardTag = '', onProgress = null }) {
    canvasEl.width = REEL_W;
    canvasEl.height = REEL_H;
    const ctx = canvasEl.getContext('2d');
    const mCtx = mirrorCanvasEl ? mirrorCanvasEl.getContext('2d') : null;
    if (mirrorCanvasEl) {
        mirrorCanvasEl.width = REEL_W;
        mirrorCanvasEl.height = REEL_H;
    }

    const tier = getTierMeta(result.topPercent);
    const pAccent = vs ? (vs.kind === 'win' ? '#00E599' : (vs.kind === 'lose' ? '#F43F5E' : '#22D3EE')) : tier.accent;
    const pGlow = vs ? (vs.kind === 'win' ? '#22D3EE' : (vs.kind === 'lose' ? '#F59E0B' : '#A855F7')) : tier.glow;
    const particles = createExplosiveParticles(pAccent, pGlow);
    const qrCanvas = createCachedQrCanvas(duelUrl);
    const opts = { result, vs, lang, duelUrl, r1Lv, colorLv, memLv, liveRankLine, cardTag, particles, qrCanvas };
    const drawFrame = (c, ms) => (vs ? drawVsReelFrame(c, ms, opts) : drawReelFrame(c, ms, opts));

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

        let elapsed = 0;
        let prevNow = performance.now();
        const step = (now) => {
            if (cancelled || settled) return;
            const dt = Math.max(0, Math.min(50, now - prevNow));
            prevNow = now;
            elapsed += dt;

            drawFrame(ctx, elapsed);
            if (mCtx) mCtx.drawImage(canvasEl, 0, 0);
            if (typeof onProgress === 'function') {
                onProgress(Math.min(100, Math.round((elapsed / REEL_DURATION_MS) * 100)));
            }
            if (elapsed < REEL_DURATION_MS) {
                rafId = requestAnimationFrame(step);
            } else {
                drawFrame(ctx, REEL_DURATION_MS);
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

    const repaintFinal = (overrides = {}) => {
        Object.assign(opts, overrides);
        if (settled) {
            drawFrame(ctx, REEL_DURATION_MS);
            if (mCtx) mCtx.drawImage(canvasEl, 0, 0);
        }
    };

    return { promise, cancel, repaintFinal };
}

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
