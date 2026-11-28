/**
 * Neuro20 v5.0 — Consumer-Pure 1080x1350 Holographic Shareable QR Card
 * Displays Brain Age, Tier Stamp, Archetype, Consumer Grades, optional VS Duel badge,
 * and a crisp ISO/IEC 18004 QR code pointing straight to the player's localized tier URL.
 */
import { fmt, I18N, pickConsumerGrade } from './i18n.js';
import { drawQrToCanvas } from './qr.js';
import { getTierMeta } from './telemetry.js';

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

export function renderResultCardDataUrl(
    result,
    lang = 'en',
    { duelUrl = 'https://wonderpick.github.io/neuro20/', liveRankLine = '', colorLv = 0, memLv = 0, vsSummary = '' } = {},
) {
    const t = I18N[lang] || I18N.en;
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const tier = getTierMeta(result.topPercent);
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    // Deep Matte Studio backdrop
    ctx.fillStyle = '#0A0A0D';
    ctx.fillRect(0, 0, 1080, 1350);

    // Tier-tinted holographic glows
    const g1 = ctx.createRadialGradient(220, 200, 20, 220, 200, 560);
    g1.addColorStop(0, `${tier.accent}36`);
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1080, 1350);

    const g2 = ctx.createRadialGradient(860, 1120, 20, 860, 1120, 540);
    g2.addColorStop(0, `${tier.glow}30`);
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1080, 1350);

    // Holographic chassis card
    roundRect(ctx, 56, 56, 968, 1238, 42);
    ctx.fillStyle = 'rgba(20, 20, 26, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const sans = '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const mono = '"JetBrains Mono", Consolas, monospace';

    // Top row: NEURO20 brand + TIER badge
    ctx.textAlign = 'left';
    ctx.fillStyle = tier.accent;
    ctx.beginPath();
    ctx.arc(118, 132, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `800 30px ${sans}`;
    ctx.fillText('NEURO20', 142, 142);

    roundRect(ctx, 810, 104, 160, 54, 15);
    ctx.fillStyle = `${tier.accent}28`;
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}88`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 26px ${mono}`;
    ctx.fillText(`${tier.code}`, 890, 141);

    // Eyebrow
    ctx.fillStyle = '#8E8E98';
    ctx.font = `700 26px ${sans}`;
    ctx.fillText(t.resLabel, 540, 224, 860);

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
    ctx.fillText(ageStr, startX, 418);

    ctx.fillStyle = tier.accent;
    ctx.font = `800 64px ${sans}`;
    ctx.fillText(unitStr, startX + ageW + gap, 418);

    // Top % + Archetype pill
    const pillText = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.textAlign = 'center';
    ctx.font = `800 32px ${sans}`;
    const pillW = Math.min(840, Math.max(430, ctx.measureText(pillText).width + 84));
    roundRect(ctx, 540 - pillW / 2, 458, pillW, 70, 35);
    ctx.fillStyle = `${tier.accent}24`;
    ctx.fill();
    ctx.strokeStyle = `${tier.accent}78`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pillText, 540, 504, pillW - 44);

    // Optional VS victory or live rank or archetype subtitle
    const subLine = vsSummary || liveRankLine || arch.desc;
    ctx.fillStyle = vsSummary ? '#FDE68A' : (liveRankLine ? '#A7F3D0' : '#D4D4D8');
    ctx.font = `700 26px ${sans}`;
    ctx.fillText(subLine, 540, 578, 860);

    // 3 Consumer-Pure Metric Breakdown Cards
    const g1Lbl = pickConsumerGrade(t.reflexGrades, result.scores.reaction);
    const g2Lbl = `${colorLv > 0 ? `LV.${colorLv} · ` : ''}${pickConsumerGrade(t.colorGrades, result.scores.color)}`;
    const g3Lbl = `${memLv > 0 ? `LV.${memLv} · ` : ''}${pickConsumerGrade(t.memGrades, result.scores.memory)}`;

    const rows = [
        { label: t.m1Name, val: g1Lbl, pct: result.scores.reaction, c1: '#00A86B', c2: '#00E599', txt: '#6EE7B7' },
        { label: t.m2Name, val: g2Lbl, pct: result.scores.color, c1: '#7C3AED', c2: '#C084FC', txt: '#D8B4FE' },
        { label: t.m3Name, val: g3Lbl, pct: result.scores.memory, c1: '#0891B2', c2: '#22D3EE', txt: '#A5F3FC' },
    ];

    rows.forEach((row, idx) => {
        const y = 622 + idx * 146;
        roundRect(ctx, 108, y, 864, 126, 22);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E4E4E7';
        ctx.font = `700 28px ${sans}`;
        ctx.fillText(row.label, 144, y + 48, 360);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 30px ${sans}`;
        ctx.fillText(row.val, 934, y + 49, 440);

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
        ctx.font = `800 21px ${sans}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.pct) }), 934, y + 114);
    });

    // Bottom Duel CTA + Scannable QR Code
    const footerY = 1092;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 35px ${sans}`;
    ctx.fillText(fmt(t.shareCta, { age: result.brainAge }), 112, footerY + 56, 600);

    ctx.fillStyle = tier.accent;
    ctx.font = `700 24px ${mono}`;
    ctx.fillText('wonderpick.github.io/neuro20', 112, footerY + 102, 600);

    ctx.fillStyle = '#8E8E98';
    ctx.font = `600 22px ${sans}`;
    ctx.fillText(t.qrHint || 'Scan to duel', 112, footerY + 140, 600);

    roundRect(ctx, 816, footerY + 2, 156, 156, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    try {
        drawQrToCanvas(ctx, duelUrl, 826, footerY + 12, 136, '#0A0A0D', '#FFFFFF');
    } catch {}

    return canvas.toDataURL('image/png');
}
