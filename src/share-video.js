/**
 * Neuro20 v5.0 — Client-Side 5-Second 9:16 Viral Reels/Story MP4 Video Engine ($0 Server Cost!)
 * - Renders a 720x1280 @ 30fps animated vertical reveal video directly on a live preview canvas
 * - Timeline:
 *     0.0s–1.1s: Neon scan buildup + "HOW OLD IS MY BRAIN?" hook + spinning age teaser
 *     1.1s–2.4s: DRAMATIC SLAM into player's Brain Age + shockwave ring + confetti + Tier Stamp
 *     2.4s–3.9s: Hologram light sweep + Archetype + 3 consumer-pure power bars (+ VS Duel win banner!)
 *     3.9s–5.0s: Pulsing "CAN YOU BEAT X?" curiosity CTA + crisp scannable localized QR code
 * - Captures native MP4 (H.264 on Safari/iOS & Chrome 126+) or WebM fallback via MediaRecorder
 */
import { fmt, I18N, pickConsumerGrade } from './i18n.js';
import { drawQrToCanvas } from './qr.js';
import { getTierMeta } from './telemetry.js';

const W = 720;
const H = 1280;
const DURATION_MS = 5000;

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

function createCachedQrCanvas(url) {
    const qrCanvas = document.createElement('canvas');
    qrCanvas.width = 136;
    qrCanvas.height = 136;
    const qCtx = qrCanvas.getContext('2d');
    if (qCtx) {
        try {
            drawQrToCanvas(qCtx, url, 0, 0, 136, '#0A0A0D', '#FFFFFF');
        } catch {}
    }
    return qrCanvas;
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

function createBurstParticles(accent, glow) {
    const colors = [accent, glow, '#FAFAFA', '#F59E0B', '#A855F7', '#F43F5E'];
    const list = [];
    for (let i = 0; i < 46; i++) {
        const angle = (Math.PI * 2 * i) / 46 + ((i * 19) % 10) * 0.04;
        const speed = 150 + ((i * 53) % 240);
        list.push({
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 90,
            size: 6 + (i % 7) * 1.4,
            rotSpeed: ((i % 2 === 0 ? 1 : -1) * (2.5 + (i % 4))),
            color: colors[i % colors.length],
        });
    }
    return list;
}

export function drawReelFrame(ctx, elapsedMs, opts) {
    const { result, lang, duelUrl, colorLv, memLv, vsSummary, particles } = opts;
    const t = I18N[lang] || I18N.en;
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const tier = getTierMeta(result.topPercent);
    const sec = Math.max(0, Math.min(DURATION_MS / 1000, elapsedMs / 1000));
    const sans = '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const mono = '"JetBrains Mono", Consolas, monospace';

    // 1. Deep animated dark studio background
    ctx.fillStyle = '#09090D';
    ctx.fillRect(0, 0, W, H);

    // Breathing neon studio orbs
    const orbShift = Math.sin(sec * 2.4) * 38;
    const g1 = ctx.createRadialGradient(180 + orbShift, 240, 20, 180 + orbShift, 240, 420);
    g1.addColorStop(0, `${tier.accent}3D`);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(560 - orbShift, 1020, 20, 560 - orbShift, 1020, 440);
    g2.addColorStop(0, `${tier.glow}33`);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Subtle grid lines for premium arcade depth
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let gx = 60; gx < W; gx += 60) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 60; gy < H; gy += 60) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Top brand bar
    ctx.textAlign = 'left';
    ctx.fillStyle = tier.accent;
    ctx.beginPath();
    ctx.arc(62, 74, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `800 24px ${sans}`;
    ctx.fillText('NEURO20', 82, 82);

    // Top progress bar
    roundRect(ctx, 48, 106, W - 96, 5, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRect(ctx, 48, 106, Math.max(8, (W - 96) * (sec / 5)), 5, 3);
    ctx.fillStyle = tier.accent;
    ctx.fill();

    // PHASE 1: Suspense Hook (0.0s -> 1.15s)
    if (sec < 1.15) {
        const p = sec / 1.15;
        // Laser scan line sweeping vertically
        const scanY = 200 + Math.sin(p * Math.PI * 3.5) * 320 + 320;
        const lg = ctx.createLinearGradient(0, scanY - 50, 0, scanY + 50);
        lg.addColorStop(0, 'rgba(0,229,153,0)');
        lg.addColorStop(0.5, `${tier.accent}AA`);
        lg.addColorStop(1, 'rgba(0,229,153,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(48, scanY - 40, W - 96, 80);

        // Pulsing energy ring
        const ringR = 128 + Math.sin(p * Math.PI * 6) * 14;
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(W / 2, 540, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Spinning placeholder age numbers
        const fakeAge = 18 + Math.floor((sec * 47) % 45);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 124px ${sans}`;
        ctx.fillText(String(fakeAge), W / 2, 580);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 44px ${sans}`;
        ctx.fillText(t.videoHookTop, W / 2, 310, W - 96);

        ctx.fillStyle = '#A1A1AA';
        ctx.font = `700 24px ${sans}`;
        ctx.fillText(t.resScanLabel, W / 2, 760, W - 96);
        return;
    }

    // PHASE 2+: Dramatic Reveal Card (1.15s -> 5.0s)
    const revT = sec - 1.15;
    const slamP = easeOutBack(Math.min(1, revT / 0.36));

    // Expanding shockwave ring right at slam
    if (revT < 0.65) {
        const ringP = revT / 0.65;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - ringP);
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 10 * (1 - ringP * 0.7);
        ctx.beginPath();
        ctx.arc(W / 2, 360, 70 + ringP * 380, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // Main Hologram Card Container
    ctx.save();
    ctx.translate(W / 2, 580);
    ctx.scale(0.92 + 0.08 * slamP, 0.92 + 0.08 * slamP);
    ctx.translate(-W / 2, -580);

    roundRect(ctx, 42, 138, W - 84, 868, 34);
    ctx.fillStyle = 'rgba(20, 20, 28, 0.96)';
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}66`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Sweeping iridescent holographic sheen across card
    const sheenX = -220 + ((revT * 380) % (W + 460));
    ctx.save();
    roundRect(ctx, 42, 138, W - 84, 868, 34);
    ctx.clip();
    const sg = ctx.createLinearGradient(sheenX, 138, sheenX + 200, 1006);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(42, 138, W - 84, 868);
    ctx.restore();

    // Label
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `700 22px ${sans}`;
    ctx.fillText(t.resLabel, W / 2, 198, W - 140);

    // Big Brain Age + Unit
    const ageStr = String(result.brainAge);
    const unitStr = t.ageUnit;
    ctx.font = `900 162px ${sans}`;
    const ageW = ctx.measureText(ageStr).width;
    ctx.font = `800 50px ${sans}`;
    const unitW = ctx.measureText(unitStr).width;
    const sx = W / 2 - (ageW + 12 + unitW) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 162px ${sans}`;
    ctx.fillText(ageStr, sx, 358);
    ctx.fillStyle = tier.accent;
    ctx.font = `800 50px ${sans}`;
    ctx.fillText(unitStr, sx + ageW + 12, 358);

    // Tier Stamp slam (appears at revT >= 0.22)
    if (revT >= 0.22) {
        const stP = easeOutBack(Math.min(1, (revT - 0.22) / 0.28));
        ctx.save();
        ctx.translate(W - 122, 206);
        ctx.rotate(-0.14);
        ctx.scale(1.6 - 0.6 * stP, 1.6 - 0.6 * stP);
        roundRect(ctx, -58, -28, 116, 56, 14);
        ctx.fillStyle = `${tier.accent}33`;
        ctx.fill();
        ctx.strokeStyle = tier.accent;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 28px ${mono}`;
        ctx.fillText(tier.code, 0, 10);
        ctx.restore();
    }

    // Top % + Archetype pill
    const pillTxt = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.textAlign = 'center';
    ctx.font = `800 26px ${sans}`;
    const pillW = Math.min(W - 128, Math.max(320, ctx.measureText(pillTxt).width + 64));
    roundRect(ctx, W / 2 - pillW / 2, 392, pillW, 56, 28);
    ctx.fillStyle = `${tier.accent}24`;
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}78`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pillTxt, W / 2, 429, pillW - 32);

    // Optional VS Duel Win/Lose Line or Archetype Desc
    ctx.fillStyle = vsSummary ? '#FDE68A' : '#D4D4D8';
    ctx.font = `700 22px ${sans}`;
    ctx.fillText(vsSummary || arch.desc, W / 2, 492, W - 130);

    // 3 Animated Consumer Power Bars (staggered entrance after revT >= 0.55)
    const g1Lbl = pickConsumerGrade(t.reflexGrades, result.scores.reaction);
    const g2Lbl = `${colorLv > 0 ? `LV.${colorLv} · ` : ''}${pickConsumerGrade(t.colorGrades, result.scores.color)}`;
    const g3Lbl = `${memLv > 0 ? `LV.${memLv} · ` : ''}${pickConsumerGrade(t.memGrades, result.scores.memory)}`;
    const rows = [
        { label: t.m1Name, val: g1Lbl, pct: result.scores.reaction, c1: '#00A86B', c2: '#00E599', txt: '#6EE7B7' },
        { label: t.m2Name, val: g2Lbl, pct: result.scores.color, c1: '#7C3AED', c2: '#C084FC', txt: '#D8B4FE' },
        { label: t.m3Name, val: g3Lbl, pct: result.scores.memory, c1: '#0891B2', c2: '#22D3EE', txt: '#A5F3FC' },
    ];

    rows.forEach((row, idx) => {
        const rowDelay = 0.52 + idx * 0.24;
        const barP = easeOutCubic(Math.min(1, Math.max(0, (revT - rowDelay) / 0.55)));
        const y = 532 + idx * 144;

        ctx.save();
        ctx.globalAlpha = Math.min(1, barP * 2.2);
        roundRect(ctx, 76, y, W - 152, 122, 20);
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E4E4E7';
        ctx.font = `700 23px ${sans}`;
        ctx.fillText(row.label, 102, y + 44, 240);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 24px ${sans}`;
        ctx.fillText(row.val, W - 102, y + 45, 310);

        const trackW = W - 204;
        roundRect(ctx, 102, y + 68, trackW, 16, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();

        const targetW = Math.max(24, Math.round((trackW * Math.max(8, row.pct)) / 100));
        const curW = Math.max(12, Math.round(targetW * barP));
        roundRect(ctx, 102, y + 68, curW, 16, 8);
        const grad = ctx.createLinearGradient(102, 0, 102 + curW, 0);
        grad.addColorStop(0, row.c1);
        grad.addColorStop(1, row.c2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = row.txt;
        ctx.font = `800 18px ${sans}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.pct) }), W - 102, y + 108);
        ctx.restore();
    });

    ctx.restore(); // end card container

    // Bottom Viral CTA + Live QR Code (pulses in smoothly)
    const ctaP = easeOutCubic(Math.min(1, Math.max(0, (revT - 1.1) / 0.45)));
    if (ctaP > 0) {
        ctx.save();
        ctx.globalAlpha = ctaP;
        const pulse = 1 + Math.sin(sec * 7) * 0.025;
        ctx.textAlign = 'left';
        ctx.save();
        ctx.translate(64, 1106);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 34px ${sans}`;
        ctx.fillText(fmt(t.shareCta, { age: result.brainAge }), 0, 0, 440);
        ctx.restore();

        ctx.fillStyle = tier.accent;
        ctx.font = `700 22px ${mono}`;
        ctx.fillText('wonderpick.github.io/neuro20', 64, 1152, 440);

        ctx.fillStyle = '#A1A1AA';
        ctx.font = `700 20px ${sans}`;
        ctx.fillText(t.qrHint, 64, 1190, 440);

        // Crisp QR badge on bottom right (drawn from 1x pre-rendered offscreen canvas!)
        roundRect(ctx, W - 208, 1044, 156, 156, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        if (opts.qrCanvas) {
            ctx.drawImage(opts.qrCanvas, W - 198, 1054, 136, 136);
        } else {
            try { drawQrToCanvas(ctx, duelUrl, W - 198, 1054, 136, '#0A0A0D', '#FFFFFF'); } catch {}
        }
        ctx.restore();
    }

    // Confetti particles burst at slam (revT 0 -> 1.8s)
    if (revT < 1.8 && Array.isArray(particles)) {
        for (const p of particles) {
            const x = W / 2 + p.vx * revT;
            const y = 350 + p.vy * revT + 220 * revT * revT;
            const alpha = Math.max(0, 1 - revT / 1.8);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.rotate(p.rotSpeed * revT);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
            ctx.restore();
        }
    }
}

/**
 * Generates a real 5s 9:16 vertical MP4/WebM clip while animating live onto `canvasEl`.
 * Returns `{ blob, file, ext, mimeType }` (or `{ blob: null }` if MediaRecorder unsupported).
 */
export function recordShareVideo({ canvasEl, result, lang, duelUrl, colorLv = 0, memLv = 0, vsSummary = '', onProgress = null }) {
    canvasEl.width = W;
    canvasEl.height = H;
    const ctx = canvasEl.getContext('2d');
    const tier = getTierMeta(result.topPercent);
    const particles = createBurstParticles(tier.accent, tier.glow);
    const qrCanvas = createCachedQrCanvas(duelUrl);
    const opts = { result, lang, duelUrl, colorLv, memLv, vsSummary, particles, qrCanvas };

    const mimes = getSupportedVideoMimes();
    let cancelled = false;
    let rafId = null;
    let recorder = null;
    let stream = null;
    let activeMime = '';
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
        if (mimes.length === 0 || typeof canvasEl.captureStream !== 'function') {
            done({ blob: null, file: null, ext: '', mimeType: '' });
            return;
        }

        try {
            stream = canvasEl.captureStream(30);
        } catch {
            done({ blob: null, file: null, ext: '', mimeType: '' });
            return;
        }

        for (const candidate of mimes) {
            try {
                const rec = new MediaRecorder(stream, { mimeType: candidate, videoBitsPerSecond: 4_500_000 });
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
                    const file = new File([blob], `neuro20-brain-age-${result.brainAge}.${ext}`, { type: candidate });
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

        if (!recorder || !activeMime) {
            done({ blob: null, file: null, ext: '', mimeType: '' });
            return;
        }

        let elapsed = 0;
        let prevNow = performance.now();
        const step = (now) => {
            if (cancelled || settled) return;
            // Cap frame delta at 50ms so backgrounding the tab never jumps straight to DURATION_MS in 1 frame
            const dt = Math.max(0, Math.min(50, now - prevNow));
            prevNow = now;
            elapsed += dt;

            drawReelFrame(ctx, elapsed, opts);
            if (typeof onProgress === 'function') {
                onProgress(Math.min(100, Math.round((elapsed / DURATION_MS) * 100)));
            }
            if (elapsed < DURATION_MS) {
                rafId = requestAnimationFrame(step);
            } else {
                drawReelFrame(ctx, DURATION_MS, opts);
                if (typeof onProgress === 'function') onProgress(100);
                if (recorder && recorder.state !== 'inactive') {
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
 * Triggers native mobile video share (Instagram Stories / Reels / TikTok / KakaoTalk / X)
 * or direct MP4/WebM file download on desktop. MUST be called directly from a user click handler!
 */
export async function shareOrDownloadVideo(videoAsset, { title, text, url, forceDownload = false, onSaved = null }) {
    if (!videoAsset || !videoAsset.blob) return 'unavailable';

    if (!forceDownload && videoAsset.file && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
            if (!navigator.canShare || navigator.canShare({ files: [videoAsset.file] })) {
                await navigator.share({ title, text: `${text}\n${url}`, files: [videoAsset.file] });
                return 'shared';
            }
        } catch (err) {
            if (err && err.name === 'AbortError') return 'cancelled';
        }
    }

    const objUrl = URL.createObjectURL(videoAsset.blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = videoAsset.file ? videoAsset.file.name : `neuro20-result.${videoAsset.ext || 'mp4'}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(objUrl);
    }, 150);
    if (typeof onSaved === 'function') onSaved();
    return 'downloaded';
}
