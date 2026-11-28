/**
 * Neuro20 v6.0 — Exact-Age (18..72) × 5-Language Scoreboard OG Cards + REAL 30fps Explosive Motion MP4 Generator
 * - Renders 280 crisp 960x504 JPEG scoreboard OG cards via 1 local Chromium CDP session
 * - Renders 5 REAL 30fps (120 animated frames = 4.0s) explosive motion-graphics MP4 clips (`vid-{lang}.mp4`)
 *   featuring radial speed-lines, RGB glitch countdown, double shockwaves, 72 glow sparks, and giant slam!
 *   Used BOTH as `og:video` auto-play (Telegram/Discord) AND as instant zero-wait video fallback on mobile/PC!
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OG_DIR = path.join(ROOT, 'assets', 'og');
const BASE_URL = 'https://wonderpick.github.io/neuro20';

const CHROME_PATHS = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
    for (const p of CHROME_PATHS) {
        if (fs.existsSync(p)) return p;
    }
    throw new Error('No Chromium/Edge binary found');
}

function getAgeProfile(age) {
    if (age <= 24) return { band: 'elite', accent: '#00E599', accent2: '#22D3EE', bars: [94, 90, 92] };
    if (age <= 36) return { band: 'mid',   accent: age <= 29 ? '#22D3EE' : '#A855F7', accent2: '#00E599', bars: [76, 72, 74] };
    return { band: 'shock', accent: '#F59E0B', accent2: '#F43F5E', bars: [42, 46, 38] };
}

const COPY = {
    en: {
        font: '"Segoe UI", system-ui, -apple-system, sans-serif',
        baseTitle: 'Neuro20 — How Old Is Your Brain?',
        baseDesc: '30-second reflex, color vision & flash memory test.',
        baseHead: 'How old is your brain?',
        baseSub: '30s Reflex · Color · Memory',
        baseCta: 'Test My Brain →',
        kicker: '30s BRAIN AGE TEST',
        ageLabel: 'BRAIN AGE',
        ageUnit: 'yrs',
        ageSep: ' ',
        cta: 'Check My Brain Age →',
        m1: 'REFLEX', m2: 'COLOR', m3: 'MEMORY',
        vidHook: 'HOW OLD IS YOUR BRAIN?',
        vidSub: '30s REFLEX · COLOR · MEMORY',
        vidCta: 'CHECK YOURS NOW →',
        hook: {
            elite: { ogTitle: (a) => `🧠 Brain Age: ${a} yrs (Top 5%) — What's yours?`, ogDesc: (a) => `30-sec brain speed test result: ${a} yrs. Find out your real brain age.`, cardSub: 'Rare result · What is yours?', badge: 'TOP 5%' },
            mid:   { ogTitle: (a) => `🧠 Brain Age: ${a} yrs — Younger or older than you?`, ogDesc: (a) => `30-sec brain speed test result: ${a} yrs. Find out your real brain age.`, cardSub: 'Younger or older than your age?', badge: '30s TEST' },
            shock: { ogTitle: (a) => `🧠 Brain Age: ${a} yrs… Check yours in 30s`, ogDesc: (a) => `30-sec brain speed test result: ${a} yrs. How fast is your brain really?`, cardSub: 'Shocking result · Check yours', badge: 'SHOCK' },
        },
    },
    ko: {
        font: '"Malgun Gothic", "Apple SD Gothic Neo", "Segoe UI", sans-serif',
        baseTitle: 'Neuro20 — 내 두뇌는 몇 살?',
        baseDesc: '30초 반사 · 미세 색감 · 순간 기억 두뇌 나이 테스트',
        baseHead: '내 두뇌는 몇 살?',
        baseSub: '30초 반사 · 색감 · 기억력',
        baseCta: '내 두뇌 확인하기 →',
        kicker: '30초 두뇌 나이 테스트',
        ageLabel: '두뇌 나이',
        ageUnit: '세',
        ageSep: '',
        cta: '내 두뇌 나이 확인하기 →',
        m1: '반응 속도', m2: '미세 색감', m3: '순간 기억',
        vidHook: '내 두뇌는 몇 살?',
        vidSub: '30초 반사 · 색감 · 기억력 테스트',
        vidCta: '내 두뇌 나이 확인하기 →',
        hook: {
            elite: { ogTitle: (a) => `🧠 두뇌 나이 ${a}세 (상위 5%) — 당신은 몇 살?`, ogDesc: (a) => `30초 두뇌 속도 테스트 결과 ${a}세. 내 두뇌 나이 바로 확인!`, cardSub: '희귀 결과 · 나는 몇 살일까?', badge: '상위 5%' },
            mid:   { ogTitle: (a) => `🧠 두뇌 나이 ${a}세 — 실제 나이보다 젊을까?`, ogDesc: (a) => `30초 두뇌 속도 테스트 결과 ${a}세. 내 두뇌 나이 바로 확인!`, cardSub: '실제 나이보다 젊을까, 늙었을까?', badge: '30초 진단' },
            shock: { ogTitle: (a) => `🧠 두뇌 나이 ${a}세 충격… 나는 몇 살일까?`, ogDesc: (a) => `30초 두뇌 속도 테스트 결과 ${a}세. 당신 두뇌는 괜찮을까요?`, cardSub: '충격 결과 · 내 두뇌 확인하기', badge: '충격' },
        },
    },
    ja: {
        font: '"Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif',
        baseTitle: 'Neuro20 — あなたの脳は何歳？',
        baseDesc: '30秒 反応・色覚・瞬間記憶 脳年齢テスト',
        baseHead: 'あなたの脳は何歳？',
        baseSub: '30秒 反応・色覚・記憶',
        baseCta: '脳年齢を診断 →',
        kicker: '30秒 脳年齢テスト',
        ageLabel: '脳年齢',
        ageUnit: '歳',
        ageSep: '',
        cta: '自分の脳年齢を診断 →',
        m1: '色反応', m2: '色彩感覚', m3: '瞬間記憶',
        vidHook: 'あなたの脳は何歳？',
        vidSub: '30秒 反応・色覚・瞬間記憶テスト',
        vidCta: '自分の脳年齢を診断 →',
        hook: {
            elite: { ogTitle: (a) => `🧠 脳年齢 ${a}歳（上位5%）— あなたは何歳？`, ogDesc: (a) => `30秒脳年齢テスト結果：${a}歳。あなたの脳年齢を診断！`, cardSub: 'レア結果・あなたは何歳？', badge: '上位 5%' },
            mid:   { ogTitle: (a) => `🧠 脳年齢 ${a}歳 — 実年齢より若い？`, ogDesc: (a) => `30秒脳年齢テスト結果：${a}歳。あなたの脳年齢を診断！`, cardSub: '実年齢より若い？老けてる？', badge: '30秒診断' },
            shock: { ogTitle: (a) => `🧠 脳年齢 ${a}歳… あなたの脳は大丈夫？`, ogDesc: (a) => `30秒脳年齢テスト結果：${a}歳。今すぐ30秒チェック！`, cardSub: '衝撃結果・今すぐ診断', badge: '衝撃' },
        },
    },
    es: {
        font: '"Segoe UI", system-ui, -apple-system, sans-serif',
        baseTitle: 'Neuro20 — ¿Qué edad tiene tu cerebro?',
        baseDesc: 'Test de 30s de reflejos, color y memoria flash.',
        baseHead: '¿Qué edad tiene tu cerebro?',
        baseSub: '30s Reflejos · Color · Memoria',
        baseCta: 'Ver Mi Edad →',
        kicker: 'TEST CEREBRAL (30s)',
        ageLabel: 'EDAD CEREBRAL',
        ageUnit: 'años',
        ageSep: ' ',
        cta: 'Ver Mi Edad Cerebral →',
        m1: 'REFLEJO', m2: 'COLOR', m3: 'MEMORIA',
        vidHook: '¿QUÉ EDAD TIENE TU CEREBRO?',
        vidSub: '30s REFLEJOS · COLOR · MEMORIA',
        vidCta: 'DESCUBRE LA TUYA →',
        hook: {
            elite: { ogTitle: (a) => `🧠 Edad cerebral: ${a} años (Top 5%) — ¿Y tú?`, ogDesc: (a) => `Test cerebral de 30s: ${a} años. Descubre tu edad cerebral.`, cardSub: 'Resultado raro · ¿y el tuyo?', badge: 'TOP 5%' },
            mid:   { ogTitle: (a) => `🧠 Edad cerebral: ${a} años — ¿Más joven que tú?`, ogDesc: (a) => `Test cerebral de 30s: ${a} años. Descubre tu edad cerebral.`, cardSub: '¿Más joven o mayor que tú?', badge: 'TEST 30s' },
            shock: { ogTitle: (a) => `🧠 Edad cerebral: ${a} años… Pruébalo en 30s`, ogDesc: (a) => `Test cerebral de 30s: ${a} años. Comprueba el tuyo ahora.`, cardSub: 'Impactante · Comprueba el tuyo', badge: 'IMPACTO' },
        },
    },
    zh: {
        font: '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif',
        baseTitle: 'Neuro20 — 你的大脑是几岁？',
        baseDesc: '30秒 反应·辨色·瞬时记忆 大脑年龄测试',
        baseHead: '你的大脑是几岁？',
        baseSub: '30秒 反应 · 辨色 · 记忆',
        baseCta: '测测我的大脑 →',
        kicker: '30秒 大脑年龄测试',
        ageLabel: '大脑年龄',
        ageUnit: '岁',
        ageSep: '',
        cta: '测测我的大脑年龄 →',
        m1: '目标色反应', m2: '精细辨色', m3: '瞬时记忆',
        vidHook: '你的大脑是几岁？',
        vidSub: '30秒 反应 · 辨色 · 瞬时记忆',
        vidCta: '立即测测你的大脑 →',
        hook: {
            elite: { ogTitle: (a) => `🧠 大脑年龄 ${a}岁（前5%）— 你是几岁？`, ogDesc: (a) => `30秒大脑速度测试结果：${a}岁。30秒测出你的大脑年龄！`, cardSub: '稀有结果 · 你是几岁？', badge: '前 5%' },
            mid:   { ogTitle: (a) => `🧠 大脑年龄 ${a}岁 — 比实际年龄年轻吗？`, ogDesc: (a) => `30秒大脑速度测试结果：${a}岁。30秒测出你的大脑年龄！`, cardSub: '比实际年龄年轻还是老？', badge: '30秒自测' },
            shock: { ogTitle: (a) => `🧠 大脑年龄 ${a}岁… 你敢来测吗？`, ogDesc: (a) => `30秒大脑速度测试结果：${a}岁。测测你的大脑还好吗？`, cardSub: '扎心结果 · 测测你的', badge: '扎心' },
        },
    },
};

function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildRendererPageHtml() {
    return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #07070B; overflow: hidden; }
  canvas { display: block; }
</style>
</head>
<body>
<canvas id="c" width="960" height="504"></canvas>
<canvas id="v" width="720" height="1280"></canvas>
<script>
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function eBack(x) { const c = Math.max(0, Math.min(1, x)); return 1 + 2.70158 * Math.pow(c - 1, 3) + 1.70158 * Math.pow(c - 1, 2); }
function eCubic(x) { const c = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - c, 3); }

window.renderScoreCard = function(p) {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const W = 960, H = 504;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#09090D';
  ctx.fillRect(0, 0, W, H);

  const g1 = ctx.createRadialGradient(200, 120, 20, 200, 120, 460);
  g1.addColorStop(0, p.accent + '50'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(800, 420, 20, 800, 420, 420);
  g2.addColorStop(0, p.accent2 + '38'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = 1;
  for (let x = 48; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 48; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  rr(ctx, 28, 28, W - 56, H - 56, 30);
  ctx.fillStyle = 'rgba(18, 18, 26, 0.96)'; ctx.fill();
  ctx.strokeStyle = p.accent + '90'; ctx.lineWidth = 2.5; ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(72, 76, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '800 24px ' + p.font; ctx.fillText('NEURO', 92, 85);
  const nw = ctx.measureText('NEURO').width;
  ctx.fillStyle = p.accent; ctx.fillText('20', 96 + nw, 85);

  if (p.mode === 'base') {
    rr(ctx, 710, 52, 186, 46, 23);
    ctx.fillStyle = p.accent + '28'; ctx.fill();
    ctx.strokeStyle = p.accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; ctx.font = '900 19px ' + p.font;
    ctx.fillText(p.kicker, 803, 82, 168);

    ctx.textAlign = 'left'; ctx.fillStyle = '#FFFFFF'; ctx.font = '900 62px ' + p.font;
    ctx.fillText(p.head, 68, 224, 820);
    ctx.fillStyle = '#C4C4D0'; ctx.font = '700 28px ' + p.font;
    ctx.fillText(p.sub, 68, 284, 820);

    rr(ctx, 68, 354, 360, 74, 20);
    ctx.fillStyle = p.accent; ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#05130D'; ctx.font = '900 27px ' + p.font;
    ctx.fillText(p.cta, 248, 400, 320);
    return cv.toDataURL('image/jpeg', 0.86);
  }

  ctx.font = '800 18px ' + p.font;
  const kw = Math.min(350, ctx.measureText(p.kicker).width + 36);
  rr(ctx, 64, 118, kw, 36, 18);
  ctx.fillStyle = p.accent + '26'; ctx.fill();
  ctx.strokeStyle = p.accent + '88'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(p.kicker, 64 + kw / 2, 142, kw - 18);

  ctx.font = '900 20px ' + p.font;
  const bw = Math.min(200, Math.max(134, ctx.measureText(p.badge).width + 44));
  rr(ctx, 896 - bw, 52, bw, 46, 23);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)'; ctx.fill();
  ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#FDE68A';
  ctx.fillText(p.badge, 896 - bw / 2, 82, bw - 16);

  ctx.textAlign = 'left'; ctx.fillStyle = '#9E9EB0'; ctx.font = '700 21px ' + p.font;
  ctx.fillText(p.ageLabel, 68, 198, 380);

  const ageStr = String(p.age);
  ctx.font = '900 160px ' + p.font;
  const aw = ctx.measureText(ageStr).width;
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(ageStr, 62, 344);
  ctx.fillStyle = p.accent; ctx.font = '800 48px ' + p.font;
  ctx.fillText(p.ageUnit, 68 + aw + (p.ageSep ? 10 : 4), 342);

  ctx.fillStyle = '#E8E8F2'; ctx.font = '800 24px ' + p.font;
  ctx.fillText(p.cardSub, 68, 424, 412);

  const rx = 500, rw = 392;
  rr(ctx, rx, 124, rw, 212, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1.5; ctx.stroke();

  const barColors = [['#00A86B', '#00E599'], ['#7C3AED', '#C084FC'], ['#0891B2', '#22D3EE']];
  const labels = [p.m1, p.m2, p.m3];
  for (let i = 0; i < 3; i++) {
    const by = 150 + i * 62;
    ctx.textAlign = 'left'; ctx.fillStyle = '#D4D4E0'; ctx.font = '700 18px ' + p.font;
    ctx.fillText(labels[i], rx + 22, by + 14);
    rr(ctx, rx + 22, by + 26, rw - 44, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fill();
    const fw = Math.round(((rw - 44) * p.bars[i]) / 100);
    rr(ctx, rx + 22, by + 26, fw, 14, 7);
    const gr = ctx.createLinearGradient(rx + 22, 0, rx + 22 + fw, 0);
    gr.addColorStop(0, barColors[i][0]); gr.addColorStop(1, barColors[i][1]);
    ctx.fillStyle = gr; ctx.fill();
  }

  rr(ctx, rx, 360, rw, 74, 20);
  ctx.fillStyle = p.accent; ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = '#05130D'; ctx.font = '900 25px ' + p.font;
  ctx.fillText(p.cta, rx + rw / 2, 406, rw - 24);
  return cv.toDataURL('image/jpeg', 0.86);
};

// REAL 30fps Explosive Vertical 9:16 Promo Frame Renderer (for vid-{lang}.mp4!)
const PARTS = Array.from({ length: 72 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 72 + ((i * 19) % 11) * 0.04;
  const sp = 210 + ((i * 71) % 420);
  const cols = ['#00E599', '#22D3EE', '#A855F7', '#F59E0B', '#F43F5E', '#FFFFFF'];
  return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 110, s: 6 + (i % 7) * 1.5, c: cols[i % cols.length], st: i % 3 === 0 };
});

window.renderExplosiveVideoFrame = function(p) {
  const cv = document.getElementById('v');
  const ctx = cv.getContext('2d');
  const W = 720, H = 1280;
  const sec = p.sec;
  const revT = sec - 1.15;
  let sx = 0, sy = 0;
  if (revT >= 0 && revT < 0.28) {
    const amp = (1 - revT / 0.28) * 16;
    sx = Math.sin(revT * 120) * amp;
    sy = Math.cos(revT * 95) * amp;
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = '#07070B';
  ctx.fillRect(-24, -24, W + 48, H + 48);

  const shift = Math.sin(sec * 3.5) * 65;
  const g1 = ctx.createRadialGradient(180 + shift, 280, 20, 180 + shift, 280, 480);
  g1.addColorStop(0, 'rgba(0, 229, 153, 0.36)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(540 - shift, 1000, 20, 540 - shift, 1000, 480);
  g2.addColorStop(0, 'rgba(168, 85, 247, 0.32)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.038)'; ctx.lineWidth = 1;
  for (let x = 60; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 60; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Brand top
  ctx.textAlign = 'left';
  ctx.fillStyle = '#00E599'; ctx.beginPath(); ctx.arc(62, 74, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '900 26px ' + p.font; ctx.fillText('NEURO20', 84, 84);

  if (sec < 1.15) {
    // Hyper-speed converging speed-lines + RGB glitch countdown
    ctx.save(); ctx.translate(W / 2, 600);
    for (let i = 0; i < 30; i++) {
      const a = (Math.PI * 2 * i) / 30 + sec * 1.1;
      const rO = 560 - ((sec * 760 + i * 33) % 380);
      const rI = Math.max(130, rO - 120);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(0,229,153,0.65)' : 'rgba(34,211,238,0.5)';
      ctx.lineWidth = i % 3 === 0 ? 4 : 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * rO, Math.sin(a) * rO); ctx.lineTo(Math.cos(a) * rI, Math.sin(a) * rI); ctx.stroke();
    }
    ctx.restore();

    const r = 140 + Math.sin(sec * 24) * 16;
    ctx.strokeStyle = '#00E599'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(W / 2, 600, r, sec * 5.5, sec * 5.5 + Math.PI * 1.45); ctx.stroke();
    ctx.strokeStyle = '#A855F7'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(W / 2, 600, r + 24, -sec * 4.5, -sec * 4.5 + Math.PI * 1.25); ctx.stroke();

    const fake = 18 + Math.floor((sec * 71) % 45);
    ctx.textAlign = 'center'; ctx.font = '900 148px ' + p.font;
    ctx.fillStyle = 'rgba(244,63,94,0.6)'; ctx.fillText(String(fake), W / 2 - 6, 650);
    ctx.fillStyle = 'rgba(34,211,238,0.6)'; ctx.fillText(String(fake), W / 2 + 6, 650);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(String(fake), W / 2, 650);

    ctx.font = '900 50px ' + p.font; ctx.fillStyle = '#FFFFFF';
    ctx.fillText(p.vidHook, W / 2, 310, W - 76);
    ctx.font = '700 26px ' + p.font; ctx.fillStyle = '#A1A1B2';
    ctx.fillText(p.vidSub, W / 2, 860, W - 76);
    ctx.restore();
    return cv.toDataURL('image/jpeg', 0.84);
  }

  // Explosive reveal card slam
  const slam = eBack(Math.min(1, revT / 0.34));
  ctx.save();
  ctx.translate(W / 2, 590);
  ctx.scale(0.86 + 0.14 * slam, 0.86 + 0.14 * slam);
  ctx.translate(-W / 2, -590);

  rr(ctx, 44, 160, W - 88, 860, 38);
  ctx.fillStyle = 'rgba(18, 18, 26, 0.96)'; ctx.fill();
  ctx.strokeStyle = '#00E599'; ctx.lineWidth = 3.5; ctx.stroke();

  // Hologram sweep
  const shX = -260 + ((revT * 460) % (W + 520));
  ctx.save(); rr(ctx, 44, 160, W - 88, 860, 38); ctx.clip();
  const sg = ctx.createLinearGradient(shX, 160, shX + 240, 1020);
  sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.16)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(44, 160, W - 88, 860); ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#A1A1B2'; ctx.font = '800 26px ' + p.font;
  ctx.fillText(p.kicker, W / 2, 232, W - 140);

  // Score-neutral suspense mystery age ("??" + unit) so fallback & og:video never contradict any exact age!
  ctx.font = '900 184px ' + p.font;
  ctx.shadowColor = 'rgba(0,229,153,0.75)'; ctx.shadowBlur = 32;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('??' + p.ageUnit, W / 2, 412, W - 120);
  ctx.shadowBlur = 0;

  // 3 Animated glowing bars
  const bars = [
    { lbl: '⚡ ' + p.m1, c1: '#00A86B', c2: '#00E599', v: 94 },
    { lbl: '👁️ ' + p.m2, c1: '#7C3AED', c2: '#C084FC', v: 88 },
    { lbl: '🧩 ' + p.m3, c1: '#0891B2', c2: '#22D3EE', v: 91 },
  ];
  bars.forEach((b, i) => {
    const bp = eCubic(Math.min(1, Math.max(0, (revT - 0.35 - i * 0.18) / 0.48)));
    const y = 490 + i * 130;
    ctx.textAlign = 'left'; ctx.fillStyle = '#E4E4EE'; ctx.font = '800 25px ' + p.font;
    ctx.fillText(b.lbl, 94, y);
    rr(ctx, 94, y + 18, W - 188, 22, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    const fw = Math.max(18, Math.round(((W - 188) * b.v / 100) * bp));
    rr(ctx, 94, y + 18, fw, 22, 11);
    const gr = ctx.createLinearGradient(94, 0, 94 + fw, 0);
    gr.addColorStop(0, b.c1); gr.addColorStop(1, b.c2);
    ctx.fillStyle = gr; ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(94 + fw - 4, y + 29, 6.5, 0, Math.PI * 2); ctx.fill();
  });

  // Glowing bottom CTA inside card
  const pulse = 1 + Math.sin(sec * 8) * 0.03;
  ctx.save(); ctx.translate(W / 2, 924); ctx.scale(pulse, pulse);
  rr(ctx, -260, -42, 520, 84, 24);
  ctx.fillStyle = '#00E599'; ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = '#05130D'; ctx.font = '900 32px ' + p.font;
  ctx.fillText(p.vidCta, 0, 12, 480);
  ctx.restore();
  ctx.restore();

  // Double shockwaves + 72 particles
  if (revT < 0.72) {
    const rp = revT / 0.72;
    ctx.save(); ctx.globalAlpha = 1 - rp; ctx.strokeStyle = '#00E599'; ctx.lineWidth = 14 * (1 - rp * 0.7);
    ctx.beginPath(); ctx.arc(W / 2, 380, 70 + rp * 440, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  if (revT < 1.8) {
    for (const q of PARTS) {
      const x = W / 2 + q.vx * revT, y = 380 + q.vy * revT + 260 * revT * revT;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - revT / 1.8); ctx.translate(x, y); ctx.fillStyle = q.c;
      if (q.st) ctx.fillRect(-q.s * 1.4, -2.5, q.s * 2.8, 5);
      else ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * 0.65);
      ctx.restore();
    }
  }
  if (revT >= 0 && revT < 0.14) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.6 * (1 - revT / 0.14)).toFixed(3) + ')';
    ctx.fillRect(-24, -24, W + 48, H + 48);
  }
  ctx.restore();
  return cv.toDataURL('image/jpeg', 0.84);
};
</script>
</body>
</html>`;
}

function buildRedirectStub({ lang, title, description, canonicalUrl, ogImageUrl, ogVideoUrl, relRoot }) {
    return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escHtml(ogImageUrl)}" />
  <meta property="og:image:width" content="960" />
  <meta property="og:image:height" content="504" />
  <meta property="og:video" content="${escHtml(ogVideoUrl)}" />
  <meta property="og:video:secure_url" content="${escHtml(ogVideoUrl)}" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="720" />
  <meta property="og:video:height" content="1280" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(title)}" />
  <meta name="twitter:description" content="${escHtml(description)}" />
  <meta name="twitter:image" content="${escHtml(ogImageUrl)}" />
  <meta name="theme-color" content="#0A0A0D" />
  <script>
    (function () {
      var q = new URLSearchParams(window.location.search);
      var c = q.get('c');
      var dest = '${relRoot}?lang=${lang}' + (c ? '&c=' + encodeURIComponent(c) : '');
      window.location.replace(dest);
    })();
  </script>
  <noscript><meta http-equiv="refresh" content="0;url=${relRoot}?lang=${lang}" /></noscript>
</head>
<body style="background:#0A0A0D;color:#FAFAFA;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0">
  <p><a href="${relRoot}?lang=${lang}" style="color:#00E599;font-weight:700">${escHtml(title)}</a></p>
</body>
</html>
`;
}

async function waitForCdp(port) {
    for (let i = 0; i < 40; i++) {
        try {
            const r = await fetch(`http://127.0.0.1:${port}/json`);
            if (r.ok) {
                const list = await r.json();
                const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
                if (page) return page.webSocketDebuggerUrl;
            }
        } catch {}
        await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('CDP endpoint timed out');
}

async function createCdpClient(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let seq = 1;
    const pending = new Map();
    ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.id && pending.has(msg.id)) {
            const { res, rej } = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) rej(new Error(msg.error.message));
            else res(msg.result);
        }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
        const id = seq++;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
    });
    return { send, close: () => ws.close() };
}

async function main() {
    fs.mkdirSync(OG_DIR, { recursive: true });
    const browser = findBrowser();
    const rendererHtml = buildRendererPageHtml();
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(rendererHtml);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const httpPort = server.address().port;
    const cdpPort = 19300 + Math.floor(Math.random() * 400);
    const tmpProf = fs.mkdtempSync(path.join(os.tmpdir(), 'neuro20-v6-'));
    const framesDir = path.join(tmpProf, 'frames');
    fs.mkdirSync(framesDir, { recursive: true });

    const chrome = spawn(browser, [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${tmpProf}`,
        `--remote-debugging-port=${cdpPort}`,
        '--window-size=960,1280',
        `http://127.0.0.1:${httpPort}/`,
    ], { stdio: 'ignore' });

    try {
        const wsUrl = await waitForCdp(cdpPort);
        const cdp = await createCdpClient(wsUrl);
        await cdp.send('Runtime.enable');
        await new Promise((r) => setTimeout(r, 350));

        const evalImg = async (fnName, payload, outPath) => {
            const { result } = await cdp.send('Runtime.evaluate', {
                expression: `window.${fnName}(${JSON.stringify(payload)})`,
                returnByValue: true,
            });
            const b64 = String(result.value || '').replace(/^data:image\/jpeg;base64,/, '');
            fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
        };

        const langs = Object.keys(COPY);
        let cardCount = 0;
        let routeCount = 0;

        for (const lang of langs) {
            const c = COPY[lang];
            const videoUrl = `${BASE_URL}/assets/og/vid-${lang}.mp4`;

            // 1. Base language OG card & route
            const baseImgName = `og-${lang}.jpg`;
            await evalImg('renderScoreCard', {
                mode: 'base', font: c.font, accent: '#00E599', accent2: '#A855F7',
                kicker: c.kicker, head: c.baseHead, sub: c.baseSub, cta: c.baseCta,
            }, path.join(OG_DIR, baseImgName));
            cardCount++;

            const langDir = path.join(ROOT, lang);
            fs.mkdirSync(langDir, { recursive: true });
            fs.writeFileSync(path.join(langDir, 'index.html'), buildRedirectStub({
                lang, title: c.baseTitle, description: c.baseDesc,
                canonicalUrl: `${BASE_URL}/${lang}/`,
                ogImageUrl: `${BASE_URL}/assets/og/${baseImgName}`,
                ogVideoUrl: videoUrl,
                relRoot: '../',
            }), 'utf8');
            routeCount++;

            // 2. Exact Brain Ages 18..72
            for (let age = 18; age <= 72; age++) {
                const prof = getAgeProfile(age);
                const hk = c.hook[prof.band];
                const imgName = `og-${lang}-${age}.jpg`;
                await evalImg('renderScoreCard', {
                    mode: 'age', font: c.font,
                    accent: prof.accent, accent2: prof.accent2, bars: prof.bars,
                    kicker: c.kicker, badge: hk.badge, ageLabel: c.ageLabel,
                    age, ageUnit: c.ageUnit, ageSep: c.ageSep,
                    cardSub: hk.cardSub, cta: c.cta, m1: c.m1, m2: c.m2, m3: c.m3,
                }, path.join(OG_DIR, imgName));
                cardCount++;

                const ageDir = path.join(ROOT, lang, String(age));
                fs.mkdirSync(ageDir, { recursive: true });
                fs.writeFileSync(path.join(ageDir, 'index.html'), buildRedirectStub({
                    lang,
                    title: hk.ogTitle(age),
                    description: hk.ogDesc(age),
                    canonicalUrl: `${BASE_URL}/${lang}/${age}/`,
                    ogImageUrl: `${BASE_URL}/assets/og/${imgName}`,
                    ogVideoUrl: videoUrl,
                    relRoot: '../../',
                }), 'utf8');
                routeCount++;
            }

            // 3. REAL 30fps (96 frames = 3.2s) Explosive Motion-Graphics MP4 per language!
            const langFrames = path.join(framesDir, lang);
            fs.mkdirSync(langFrames, { recursive: true });
            const FPS = 30;
            const TOTAL_FRAMES = 96; // 3.2s punchy loop
            for (let f = 0; f < TOTAL_FRAMES; f++) {
                const sec = f / FPS;
                const frameFile = path.join(langFrames, `f_${String(f).padStart(4, '0')}.jpg`);
                await evalImg('renderExplosiveVideoFrame', {
                    sec, font: c.font, kicker: c.kicker, ageUnit: c.ageUnit,
                    vidHook: c.vidHook, vidSub: c.vidSub, vidCta: c.vidCta,
                    m1: c.m1, m2: c.m2, m3: c.m3,
                }, frameFile);
            }
            const outMp4 = path.join(OG_DIR, `vid-${lang}.mp4`);
            await execFileAsync('ffmpeg', [
                '-y', '-framerate', String(FPS),
                '-i', path.join(langFrames, 'f_%04d.jpg'),
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
                '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                outMp4,
            ], { timeout: 30000 });
        }

        cdp.close();
        fs.copyFileSync(path.join(OG_DIR, 'og-en.jpg'), path.join(ROOT, 'assets', 'og-card.jpg'));
        console.log(`V6_EXPLOSIVE_ASSETS_READY: ${cardCount} JPEGs + ${langs.length} real-motion 30fps MP4s + ${routeCount} routes`);
    } finally {
        try { chrome.kill(); } catch {}
        server.close();
        try { fs.rmSync(tmpProf, { recursive: true, force: true }); } catch {}
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
