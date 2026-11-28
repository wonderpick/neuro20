/**
 * Client-side 1080x1350 HD Shareable Result Card Generator (Zero Server Cost)
 * Renders an obsidian precision-lab scorecard localized in the user's detected language.
 */
import { fmt } from './i18n.js';

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

export function renderResultCardDataUrl(result, t, shareUrl = 'wonderpick.github.io/neuro20') {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Obsidian gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#070B14');
    bg.addColorStop(0.55, '#0B1324');
    bg.addColorStop(1, '#060913');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle precision grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 60) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Top cyan radial glow
    const glow = ctx.createRadialGradient(540, 340, 20, 540, 340, 420);
    glow.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
    glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Outer card frame
    roundRect(ctx, 52, 52, W - 104, H - 104, 34);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const fontStack = '"Segoe UI", system-ui, -apple-system, "Noto Sans KR", "Noto Sans JP", sans-serif';

    // Header pill
    ctx.fillStyle = '#22D3EE';
    ctx.font = `800 24px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('●  NEURO20 · PSYCHOPHYSICS BENCHMARK', W / 2, 134);

    // Label
    ctx.fillStyle = '#94A3B8';
    ctx.font = `700 26px ${fontStack}`;
    ctx.fillText(t.resLabel, W / 2, 208);

    // Giant Brain Age Number (dynamically centered across all 5 languages)
    const ageStr = `${result.brainAge}`;
    ctx.font = `900 184px ${fontStack}`;
    const ageW = ctx.measureText(ageStr).width;
    ctx.font = `800 54px ${fontStack}`;
    const unitW = ctx.measureText(t.ageUnit).width;
    const gap = 16;
    const startX = (W - (ageW + gap + unitW)) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `900 184px ${fontStack}`;
    ctx.fillText(ageStr, startX, 396);
    ctx.fillStyle = '#34D399';
    ctx.font = `800 54px ${fontStack}`;
    ctx.fillText(t.ageUnit, startX + ageW + gap, 386);

    // Top % + Archetype pill
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const badgeText = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.font = `800 30px ${fontStack}`;
    const bw = Math.min(860, ctx.measureText(badgeText).width + 72);
    roundRect(ctx, (W - bw) / 2, 444, bw, 68, 34);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#6EE7B7';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, W / 2, 488, bw - 32);

    // Archetype desc (bounded cleanly via maxWidth, zero character slicing)
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `500 26px ${fontStack}`;
    ctx.fillText(arch.desc, W / 2, 566, W - 180);

    // 3 Metric Bars
    const deDisp = result.colorUnresolved ? '>15.0' : `${result.metrics.bestDeltaE}`;
    const rows = [
        { label: t.m1Name, val: `${result.metrics.reactionMs} ${t.m1Unit}`, score: result.scores.reaction, color: '#22D3EE' },
        { label: t.m2Name, val: `ΔE ${deDisp}`, score: result.scores.color, color: '#A78BFA' },
        { label: t.m3Name, val: `${result.metrics.memorySpan} ${t.m3Unit}`, score: result.scores.memory, color: '#34D399' },
    ];

    let y = 640;
    for (const row of rows) {
        roundRect(ctx, 104, y, W - 208, 152, 22);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#94A3B8';
        ctx.font = `700 26px ${fontStack}`;
        ctx.fillText(row.label, 144, y + 52);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#F8FAFC';
        ctx.font = `900 38px ${fontStack}`;
        ctx.fillText(row.val, W - 144, y + 54);

        // Bar track
        roundRect(ctx, 144, y + 84, W - 288, 28, 14);
        ctx.fillStyle = '#1E293B';
        ctx.fill();

        const fillW = Math.max(36, ((W - 288) * row.score) / 100);
        roundRect(ctx, 144, y + 84, fillW, 28, 14);
        ctx.fillStyle = row.color;
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = row.color;
        ctx.font = `800 22px ${fontStack}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.score) }), W - 144, y + 138);

        y += 176;
    }

    // Bottom CTA & clean subtle URL
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `800 34px ${fontStack}`;
    ctx.fillText(fmt(t.shareCta, { age: result.brainAge }), W / 2, 1212);

    ctx.fillStyle = '#38BDF8';
    ctx.font = `700 24px Consolas, monospace`;
    ctx.fillText(shareUrl, W / 2, 1262);

    return canvas.toDataURL('image/png');
}
