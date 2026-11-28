/**
 * Client-side 1080x1350 (4:5) Neuro20 v4.0 Holographic Shareable PNG Card with Scannable QR Code
 * Embeds a real ISO/IEC 18004 QR code pointing straight to the player's ?c= duel URL so even
 * image-only shares (Instagram Stories, group chats) drive direct friend-duel traffic!
 */
import { fmt, I18N } from './i18n.js';
import { drawQrToCanvas } from './qr.js';

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function getTier(topPercent) {
    if (topPercent <= 10) return 'TIER S+';
    if (topPercent <= 25) return 'TIER S';
    if (topPercent <= 45) return 'TIER A+';
    if (topPercent <= 68) return 'TIER A';
    return 'TIER B+';
}

export function renderResultCardDataUrl(result, lang = 'en', { duelUrl = 'https://wonderpick.github.io/neuro20/', liveRankLine = '' } = {}) {
    const t = I18N[lang] || I18N.en;
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    // Deep Matte Studio backdrop
    ctx.fillStyle = '#0A0A0D';
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle holographic studio glows
    const g1 = ctx.createRadialGradient(220, 200, 20, 220, 200, 560);
    g1.addColorStop(0, 'rgba(0, 229, 153, 0.20)');
    g1.addColorStop(1, 'rgba(0, 229, 153, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1080, 1350);

    const g2 = ctx.createRadialGradient(860, 1120, 20, 860, 1120, 520);
    g2.addColorStop(0, 'rgba(168, 85, 247, 0.18)');
    g2.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1080, 1350);

    // Holographic chassis card
    roundRect(ctx, 56, 56, 968, 1238, 42);
    ctx.fillStyle = 'rgba(20, 20, 26, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const sans = '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const mono = '"JetBrains Mono", Consolas, monospace';

    // Top row: NEURO20 brand + TIER badge
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00E599';
    ctx.beginPath();
    ctx.arc(118, 132, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `800 30px ${sans}`;
    ctx.fillText('NEURO20', 142, 142);

    const tierTxt = getTier(result.topPercent);
    roundRect(ctx, 796, 106, 174, 52, 14);
    ctx.fillStyle = 'rgba(0, 229, 153, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 153, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6EE7B7';
    ctx.font = `800 24px ${mono}`;
    ctx.fillText(tierTxt, 883, 140);

    // Eyebrow
    ctx.fillStyle = '#8E8E98';
    ctx.font = `700 25px ${sans}`;
    ctx.fillText(t.resLabel, 540, 226, 860);

    // Giant Age + Unit
    const ageStr = String(result.brainAge);
    const unitStr = t.ageUnit;
    ctx.font = `900 198px ${sans}`;
    const ageW = ctx.measureText(ageStr).width;
    ctx.font = `800 64px ${sans}`;
    const unitW = ctx.measureText(unitStr).width;
    const gap = 16;
    const startX = 540 - (ageW + gap + unitW) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 198px ${sans}`;
    ctx.fillText(ageStr, startX, 420);

    ctx.fillStyle = '#00E599';
    ctx.font = `800 64px ${sans}`;
    ctx.fillText(unitStr, startX + ageW + gap, 420);

    // Top % + Archetype pill
    const pillText = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.textAlign = 'center';
    ctx.font = `800 32px ${sans}`;
    const pillW = Math.min(820, Math.max(430, ctx.measureText(pillText).width + 82));
    roundRect(ctx, 540 - pillW / 2, 462, pillW, 70, 35);
    ctx.fillStyle = 'rgba(0, 229, 153, 0.15)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 153, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText(pillText, 540, 508, pillW - 44);

    // Live rank subtitle or archetype desc
    ctx.fillStyle = liveRankLine ? '#A7F3D0' : '#D4D4D8';
    ctx.font = `600 25px ${sans}`;
    ctx.fillText(liveRankLine || arch.desc, 540, 582, 860);

    // 3 Metric Breakdown Cards
    const deltaLabel = result.colorUnresolved ? '>16.0' : `${result.metrics.bestDeltaE}`;
    const rows = [
        { label: t.m1Name, val: `${result.metrics.reactionMs} ${t.m1Unit}`, pct: result.scores.reaction, c1: '#00A86B', c2: '#00E599', txt: '#6EE7B7' },
        { label: t.m2Name, val: `ΔE ${deltaLabel}`, pct: result.scores.color, c1: '#7C3AED', c2: '#C084FC', txt: '#D8B4FE' },
        { label: t.m3Name, val: `${result.metrics.memorySpan} ${t.m3Unit}`, pct: result.scores.memory, c1: '#0891B2', c2: '#22D3EE', txt: '#A5F3FC' },
    ];

    rows.forEach((row, idx) => {
        const y = 626 + idx * 146;
        roundRect(ctx, 108, y, 864, 126, 22);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E4E4E7';
        ctx.font = `700 27px ${sans}`;
        ctx.fillText(row.label, 144, y + 48, 460);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 32px ${mono}`;
        ctx.fillText(row.val, 934, y + 50);

        roundRect(ctx, 144, y + 74, 790, 18, 9);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.fill();

        const fillW = Math.max(40, Math.round((790 * Math.max(6, row.pct)) / 100));
        roundRect(ctx, 144, y + 74, fillW, 18, 9);
        const grad = ctx.createLinearGradient(144, 0, 144 + fillW, 0);
        grad.addColorStop(0, row.c1);
        grad.addColorStop(1, row.c2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = row.txt;
        ctx.font = `800 20px ${mono}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.pct) }), 934, y + 114);
    });

    // Bottom Duel CTA + Scannable QR Code (drives direct traffic even from Instagram Stories!)
    const footerY = 1094;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 34px ${sans}`;
    ctx.fillText(fmt(t.shareCta, { age: result.brainAge }), 112, footerY + 56, 600);

    ctx.fillStyle = '#00E599';
    ctx.font = `700 25px ${mono}`;
    ctx.fillText('wonderpick.github.io/neuro20', 112, footerY + 102, 600);

    ctx.fillStyle = '#8E8E98';
    ctx.font = `600 22px ${sans}`;
    ctx.fillText(t.qrHint || 'Scan to duel', 112, footerY + 140, 600);

    // Draw crisp white rounded tile + scannable QR code on bottom-right
    roundRect(ctx, 816, footerY + 2, 156, 156, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    try {
        drawQrToCanvas(ctx, duelUrl, 826, footerY + 12, 136, '#0A0A0D', '#FFFFFF');
    } catch {}

    return canvas.toDataURL('image/png');
}
