/**
 * Client-side 1080x1350 (4:5) Neuro20 v2.0 Neo-Arcade Shareable PNG Result Card
 * Matches the Zinc-950 Apple Dark Studio UI + Mint-Emerald / Violet / Cyan accents.
 */
import { fmt, I18N } from './i18n.js';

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

export function renderResultCardDataUrl(result, lang = 'en') {
    const t = I18N[lang] || I18N.en;
    const arch = t.archetypes[result.archetypeKey] || t.archetypes.balanced_tactician;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    // Deep Zinc-950 Studio backdrop
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle studio ambient glows
    const g1 = ctx.createRadialGradient(200, 180, 20, 200, 180, 520);
    g1.addColorStop(0, 'rgba(0, 229, 153, 0.22)');
    g1.addColorStop(1, 'rgba(0, 229, 153, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1080, 1350);

    const g2 = ctx.createRadialGradient(880, 1140, 20, 880, 1140, 520);
    g2.addColorStop(0, 'rgba(168, 85, 247, 0.20)');
    g2.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle studio dot pattern
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let x = 36; x < 1080; x += 48) {
        for (let y = 36; y < 1350; y += 48) {
            ctx.beginPath();
            ctx.arc(x, y, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Elevated dark-glass chassis card
    roundRect(ctx, 56, 56, 968, 1238, 42);
    ctx.fillStyle = 'rgba(20, 20, 25, 0.94)';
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
    ctx.arc(118, 134, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `800 30px ${sans}`;
    ctx.fillText('NEURO20', 142, 144);

    const tierTxt = getTier(result.topPercent);
    roundRect(ctx, 796, 108, 174, 52, 14);
    ctx.fillStyle = 'rgba(0, 229, 153, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 153, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6EE7B7';
    ctx.font = `800 24px ${mono}`;
    ctx.fillText(tierTxt, 883, 142);

    // Eyebrow
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `700 26px ${sans}`;
    ctx.fillText(t.resLabel, 540, 240, 860);

    // Giant Age + Unit centered dynamically
    const ageStr = String(result.brainAge);
    const unitStr = t.ageUnit;
    ctx.font = `900 208px ${sans}`;
    const ageW = ctx.measureText(ageStr).width;
    ctx.font = `800 66px ${sans}`;
    const unitW = ctx.measureText(unitStr).width;
    const gap = 16;
    const totalHeroW = ageW + gap + unitW;
    const startX = 540 - totalHeroW / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 208px ${sans}`;
    ctx.fillText(ageStr, startX, 444);

    ctx.fillStyle = '#00E599';
    ctx.font = `800 66px ${sans}`;
    ctx.fillText(unitStr, startX + ageW + gap, 444);

    // Top % + Archetype pill
    const pillText = `${fmt(t.topBadge, { top: result.topPercent })}  ·  ${arch.name}`;
    ctx.textAlign = 'center';
    ctx.font = `800 33px ${sans}`;
    const pillW = Math.min(820, Math.max(430, ctx.measureText(pillText).width + 86));
    roundRect(ctx, 540 - pillW / 2, 490, pillW, 74, 37);
    ctx.fillStyle = 'rgba(0, 229, 153, 0.15)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 153, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText(pillText, 540, 538, pillW - 44);

    // Archetype subtitle
    ctx.fillStyle = '#D4D4D8';
    ctx.font = `500 27px ${sans}`;
    ctx.fillText(arch.desc, 540, 616, 860);

    // 3 Metric Breakdown Cards
    const deltaLabel = result.colorUnresolved ? '>16.0' : `${result.metrics.bestDeltaE}`;
    const rows = [
        { label: t.m1Name, val: `${result.metrics.reactionMs} ${t.m1Unit}`, pct: result.scores.reaction, c1: '#00A86B', c2: '#00E599', txt: '#6EE7B7' },
        { label: t.m2Name, val: `ΔE ${deltaLabel}`, pct: result.scores.color, c1: '#7C3AED', c2: '#C084FC', txt: '#D8B4FE' },
        { label: t.m3Name, val: `${result.metrics.memorySpan} ${t.m3Unit}`, pct: result.scores.memory, c1: '#0891B2', c2: '#22D3EE', txt: '#A5F3FC' },
    ];

    rows.forEach((row, idx) => {
        const y = 674 + idx * 162;
        roundRect(ctx, 108, y, 864, 138, 24);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E4E4E7';
        ctx.font = `700 28px ${sans}`;
        ctx.fillText(row.label, 146, y + 52, 460);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 34px ${mono}`;
        ctx.fillText(row.val, 932, y + 54);

        // Bar track
        roundRect(ctx, 146, y + 82, 786, 20, 10);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.fill();

        const fillW = Math.max(40, Math.round((786 * Math.max(6, row.pct)) / 100));
        roundRect(ctx, 146, y + 82, fillW, 20, 10);
        const grad = ctx.createLinearGradient(146, 0, 146 + fillW, 0);
        grad.addColorStop(0, row.c1);
        grad.addColorStop(1, row.c2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = row.txt;
        ctx.font = `800 21px ${mono}`;
        ctx.fillText(fmt(t.topBadge, { top: Math.max(1, 100 - row.pct) }), 932, y + 125);
    });

    // Bottom Viral CTA + Clean URL
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 34px ${sans}`;
    ctx.fillText(fmt(t.shareCta, { age: result.brainAge }), 540, 1202, 860);

    ctx.fillStyle = '#00E599';
    ctx.font = `700 25px ${mono}`;
    ctx.fillText('wonderpick.github.io/neuro20', 540, 1248);

    return canvas.toDataURL('image/png');
}
