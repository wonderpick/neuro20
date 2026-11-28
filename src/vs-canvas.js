/**
 * Neuro20 v7.0 — Full-Screen 800x1000 (4:5) Explosive VS Head-to-Head Battle Card Renderer
 * Plays dramatic VS buildup -> WIN/LOSE/TIE impact slam -> 3-axis head-to-head comparison bars!
 */
import { fmt, I18N } from './i18n.js';

const W = 800;
const H = 1000;
const DURATION_MS = 4200;

function rr(ctx, x, y, w, h, r) {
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
    return 1 + 2.70158 * Math.pow(c - 1, 3) + 1.70158 * Math.pow(c - 1, 2);
}

export function drawVsReelFrame(ctx, elapsedMs, opts) {
    const { vs, lang, particles, qrCanvas = null, cardTag = '' } = opts;
    const t = I18N[lang] || I18N.en;
    const sec = Math.max(0, Math.min(DURATION_MS / 1000, elapsedMs / 1000));
    const sans = '"Pretendard Variable", "Pretendard", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    const mono = '"JetBrains Mono", Consolas, monospace';

    const accent = vs.kind === 'win' ? '#00E599' : (vs.kind === 'lose' ? '#F43F5E' : '#22D3EE');
    const glow = vs.kind === 'win' ? '#22D3EE' : (vs.kind === 'lose' ? '#F59E0B' : '#A855F7');

    const revT = sec - 0.88;
    let shakeX = 0;
    let shakeY = 0;
    if (revT >= 0 && revT < 0.28) {
        const amp = (1 - revT / 0.28) * 16;
        shakeX = Math.sin(revT * 125) * amp;
        shakeY = Math.cos(revT * 98) * amp;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. High-energy battle arena backdrop
    ctx.fillStyle = '#0A0A12';
    ctx.fillRect(-24, -24, W + 48, H + 48);

    const orb = Math.sin(sec * 3.2) * 52;
    const g1 = ctx.createRadialGradient(200 + orb, 220, 20, 200 + orb, 220, 480);
    g1.addColorStop(0, `${accent}52`);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(620 - orb, 820, 20, 620 - orb, 820, 460);
    g2.addColorStop(0, `${glow}3E`);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.032)';
    ctx.lineWidth = 1;
    for (let gx = 56; gx < W; gx += 56) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = 56; gy < H; gy += 56) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

    // PHASE 1: HIGH-VOLTAGE VS CLASH BUILDUP (0.0s -> 0.88s)
    if (sec < 0.88) {
        const p = sec / 0.88;
        ctx.save();
        ctx.translate(W / 2, H / 2);
        for (let i = 0; i < 28; i++) {
            const ang = (Math.PI * 2 * i) / 28 + sec * 1.1;
            const rOut = 520 - ((sec * 780 + i * 35) % 340);
            const rIn = Math.max(120, rOut - 125);
            ctx.strokeStyle = i % 2 === 0 ? `${accent}88` : `${glow}66`;
            ctx.lineWidth = i % 3 === 0 ? 4.5 : 2.2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
            ctx.lineTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
            ctx.stroke();
        }
        ctx.restore();

        const slide = easeOutCubic(Math.min(1, p * 1.5));
        ctx.textAlign = 'center';
        ctx.fillStyle = '#00E599';
        ctx.font = `900 44px ${sans}`;
        ctx.fillText(t.vsYou, 220 * slide + 30, 440);
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(t.vsFriend, W - (220 * slide + 30), 440);

        const vsScale = 0.7 + Math.sin(p * Math.PI * 6) * 0.14 + p * 0.45;
        ctx.save();
        ctx.translate(W / 2, H / 2 + 20);
        ctx.scale(vsScale, vsScale);
        ctx.shadowColor = accent;
        ctx.shadowBlur = 34;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 156px ${mono}`;
        ctx.fillText('VS', 0, 50);
        ctx.restore();
        ctx.restore();
        return;
    }

    // PHASE 2+: EXPLOSIVE FULL-SCREEN VS COMPARISON REPORT (0.88s -> 4.2s)
    const slam = easeOutBack(Math.min(1, revT / 0.34));

    if (revT < 1.3) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.48 * (1 - revT / 1.3));
        ctx.translate(W / 2, 230);
        for (let i = 0; i < 22; i++) {
            const a = (Math.PI * 2 * i) / 22 + revT * 0.45;
            ctx.strokeStyle = i % 2 === 0 ? accent : glow;
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 85, Math.sin(a) * 85);
            ctx.lineTo(Math.cos(a) * (240 + revT * 460), Math.sin(a) * (240 + revT * 460));
            ctx.stroke();
        }
        ctx.restore();
    }

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(0.9 + 0.1 * slam, 0.9 + 0.1 * slam);
    ctx.translate(-W / 2, -H / 2);

    // Prism sheen sweep
    if (revT < 2.2) {
        const sheenX = -260 + revT * 560;
        const sg = ctx.createLinearGradient(sheenX, 0, sheenX + 260, H);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.16)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, W, H);
    }

    // Top Verdict Stamp
    const stampTxt = vs.kind === 'win' ? t.vsStampWin : (vs.kind === 'lose' ? t.vsStampLose : t.vsStampTie);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = `${accent}AA`;
    ctx.shadowBlur = 32;
    ctx.fillStyle = accent;
    ctx.font = `900 72px ${sans}`;
    ctx.fillText(stampTxt, W / 2, 114, W - 80);
    ctx.restore();

    // Subtitle: win count + rank diff
    const subTxt = vs.kind === 'win'
        ? fmt(t.vsSubWin, { wins: vs.roundWins, topDiff: Math.max(1, vs.theirTop - vs.myTop) })
        : (vs.kind === 'lose'
            ? fmt(t.vsSubLose, { topDiff: Math.max(1, vs.myTop - vs.theirTop) })
            : fmt(t.vsSubTie, { top: vs.myTop }));
    ctx.fillStyle = '#E4E6F4';
    ctx.font = `800 26px ${sans}`;
    ctx.fillText(subTxt, W / 2, 158, W - 88);

    // Side-by-Side Hero Scoreboard (YOU vs OPPONENT)
    const sep = t.ageSep || '';
    const boxY = 186;
    const boxH = 224;
    const boxW = 330;

    const drawFighterBox = (x, label, topPct, age, isWinner, isMe) => {
        rr(ctx, x, boxY, boxW, boxH, 26);
        ctx.fillStyle = isWinner ? `${accent}22` : 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = isWinner ? accent : 'rgba(255,255,255,0.13)';
        ctx.lineWidth = isWinner ? 3.5 : 2;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = isMe ? '#6EE7B7' : '#FCD34D';
        ctx.font = `800 24px ${sans}`;
        ctx.fillText(isWinner ? `👑 ${label}` : label, x + boxW / 2, boxY + 44, boxW - 24);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 52px ${sans}`;
        ctx.fillText(fmt(t.topBadge, { top: topPct }), x + boxW / 2, boxY + 124, boxW - 24);

        ctx.fillStyle = isWinner ? accent : '#B4B6C8';
        ctx.font = `800 32px ${sans}`;
        ctx.fillText(`${age}${sep}${t.ageUnit}`, x + boxW / 2, boxY + 186, boxW - 24);
    };

    drawFighterBox(42, t.vsYou, vs.myTop, vs.mine, vs.kind === 'win', true);
    drawFighterBox(W - 42 - boxW, t.vsFriend, vs.theirTop, vs.theirs, vs.kind === 'lose', false);

    // Center glowing VS orb
    ctx.save();
    ctx.fillStyle = '#12121D';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(W / 2, boxY + boxH / 2, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 26px ${mono}`;
    ctx.fillText('VS', W / 2, boxY + boxH / 2 + 9);
    ctx.restore();

    // 3 Head-to-Head Comparison Cards (Reflex / Color / Memory)
    const rows = [
        { icon: '⚡', name: t.m1Name, myPct: vs.myScores.reaction, theirPct: vs.theirScores.reaction, myLv: vs.myLvs.r1, theirLv: vs.theirLvs.r1, c1: '#00A86B', c2: '#00E599' },
        { icon: '👁️', name: t.m2Name, myPct: vs.myScores.color, theirPct: vs.theirScores.color, myLv: vs.myLvs.r2, theirLv: vs.theirLvs.r2, c1: '#7C3AED', c2: '#C084FC' },
        { icon: '🧩', name: t.m3Name, myPct: vs.myScores.memory, theirPct: vs.theirScores.memory, myLv: vs.myLvs.r3, theirLv: vs.theirLvs.r3, c1: '#0891B2', c2: '#22D3EE' },
    ];

    rows.forEach((row, idx) => {
        const barP = easeOutCubic(Math.min(1, Math.max(0, (revT - 0.34 - idx * 0.16) / 0.48)));
        const y = 428 + idx * 150;
        const winRow = row.myPct > row.theirPct;
        const tieRow = row.myPct === row.theirPct;

        ctx.save();
        ctx.globalAlpha = Math.min(1, barP * 2.6);
        rr(ctx, 42, y, W - 84, 138, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = winRow ? `${row.c2}77` : 'rgba(255,255,255,0.11)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Header: domain name + per-round WIN/LOSE pill
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 26px ${sans}`;
        ctx.fillText(`${row.icon} ${row.name}`, 70, y + 40, 240);

        const tagTxt = winRow ? t.vsRowWin : (tieRow ? t.vsRowTie : t.vsRowLose);
        const tagBg = winRow ? 'rgba(0,229,153,0.22)' : (tieRow ? 'rgba(34,211,238,0.2)' : 'rgba(244,63,94,0.22)');
        const tagFg = winRow ? '#6EE7B7' : (tieRow ? '#67E8F9' : '#FDA4AF');
        rr(ctx, W - 188, y + 14, 120, 32, 16);
        ctx.fillStyle = tagBg;
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = tagFg;
        ctx.font = `900 17px ${sans}`;
        ctx.fillText(tagTxt, W - 128, y + 36, 108);

        // Dual stacked bars: YOU (bright) vs OPPONENT (muted)
        const trackX = 160;
        const trackW = W - 360;
        const myTop = Math.max(1, 100 - row.myPct);
        const theirTop = Math.max(1, 100 - row.theirPct);

        // YOU row
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6EE7B7';
        ctx.font = `800 19px ${sans}`;
        ctx.fillText(t.vsYou, 70, y + 78, 80);
        rr(ctx, trackX, y + 61, trackW, 18, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();
        const myW = Math.max(20, Math.round((trackW * Math.max(8, row.myPct) / 100) * barP));
        rr(ctx, trackX, y + 61, myW, 18, 9);
        const gr = ctx.createLinearGradient(trackX, 0, trackX + myW, 0);
        gr.addColorStop(0, row.c1); gr.addColorStop(1, row.c2);
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 20px ${sans}`;
        const myStat = `${row.myLv > 0 ? `LV.${row.myLv} · ` : ''}${fmt(t.topBadge, { top: myTop })}`;
        ctx.fillText(myStat, W - 68, y + 78, 186);

        // OPPONENT row
        ctx.textAlign = 'left';
        ctx.fillStyle = '#A1A1B5';
        ctx.font = `700 18px ${sans}`;
        ctx.fillText(t.vsFriend, 70, y + 116, 80);
        rr(ctx, trackX, y + 101, trackW, 15, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        const thW = Math.max(16, Math.round((trackW * Math.max(8, row.theirPct) / 100) * barP));
        rr(ctx, trackX, y + 101, thW, 15, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
        ctx.textAlign = 'right';
        ctx.fillStyle = '#A1A1B5';
        ctx.font = `700 18px ${sans}`;
        const thStat = `${row.theirLv > 0 ? `LV.${row.theirLv} · ` : ''}${fmt(t.topBadge, { top: theirTop })}`;
        ctx.fillText(thStat, W - 68, y + 116, 186);
        ctx.restore();
    });

    // Sleek Bottom Brand + URL + Scannable QR Watermark (Zero lost screenshot viral traffic!)
    ctx.save();
    rr(ctx, 42, 892, W - 84, 86, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(74, 922, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 22px ${sans}`;
    ctx.fillText('NEURO', 92, 930);
    const nw = ctx.measureText('NEURO').width;
    ctx.fillStyle = accent;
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
        rr(ctx, W - 122, 899, 72, 72, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.drawImage(qrCanvas, W - 118, 903, 64, 64);
    }
    ctx.restore();

    ctx.restore();

    // Double Shockwaves at Impact Slam
    if (revT < 0.72) {
        const rp1 = revT / 0.72;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - rp1);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 14 * (1 - rp1 * 0.75);
        ctx.beginPath(); ctx.arc(W / 2, 230, 70 + rp1 * 460, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
    if (revT >= 0.08 && revT < 0.84) {
        const rp2 = (revT - 0.08) / 0.76;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.85 * (1 - rp2));
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 6 * (1 - rp2 * 0.75);
        ctx.beginPath(); ctx.arc(W / 2, 230, 48 + rp2 * 380, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // 84 Explosive Sparks
    if (revT < 1.8 && Array.isArray(particles)) {
        for (const p of particles) {
            const x = W / 2 + p.vx * revT;
            const y = 230 + p.vy * revT + 260 * revT * revT;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - revT / 1.8);
            ctx.translate(x, y);
            ctx.rotate(p.rotSpeed * revT);
            ctx.fillStyle = p.color;
            if (p.isStreak) ctx.fillRect(-p.size * 1.3, -2.5, p.size * 2.6, 5);
            else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
            ctx.restore();
        }
    }

    // White-hot Impact Flash
    if (revT >= 0 && revT < 0.14) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.58 * (1 - revT / 0.14)).toFixed(3)})`;
        ctx.fillRect(-24, -24, W + 48, H + 48);
    }

    ctx.restore();
}
