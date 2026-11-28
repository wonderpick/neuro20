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
        g1Pop: 'LIGHTNING!', g2Pop: 'HAWK EYE!', g3Pop: 'CLEAR!', g1Target: 'GREEN', g1Go: 'TAP!',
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
        g1Pop: '초광속!', g2Pop: '매의 눈!', g3Pop: '클리어!', g1Target: '초록색', g1Go: '지금!',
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
        g1Pop: '神速！', g2Pop: '鷹の目！', g3Pop: 'クリア！', g1Target: '緑', g1Go: '今！',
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
        g1Pop: '¡RAYO!', g2Pop: '¡HALCÓN!', g3Pop: '¡LISTO!', g1Target: 'VERDE', g1Go: '¡YA!',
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
        g1Pop: '闪电！', g2Pop: '鹰眼！', g3Pop: '通关！', g1Target: '绿色', g1Go: '快点！',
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

  // Full-bleed edge-to-edge dark studio backdrop (ZERO outer margins, ZERO double card frame, ZERO fake button!)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0B0B13');
  bg.addColorStop(1, '#121220');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const g1 = ctx.createRadialGradient(220, 220, 20, 220, 220, 440);
  g1.addColorStop(0, p.accent + '48'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(780, 340, 20, 780, 340, 400);
  g2.addColorStop(0, p.accent2 + '36'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

  // Hairline arcade grid
  ctx.strokeStyle = 'rgba(255,255,255,0.032)'; ctx.lineWidth = 1;
  for (let x = 48; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 48; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Helper: right-side real 3-game live visual showcase (1R Passing Color + 2R Odd Shade + 3R Memory)
  function drawThreeGameShowcase(rx) {
    const rw = 398;
    // Card 1 (top): Round 1 Passing Color Stream
    rr(ctx, rx, 44, rw, 194, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.textAlign = 'left'; ctx.fillStyle = '#E2E8F0'; ctx.font = '800 18px ' + p.font;
    ctx.fillText('⚡ ' + p.m1, rx + 22, 78, 220);
    ctx.textAlign = 'right'; ctx.fillStyle = '#00E599'; ctx.font = '800 16px ' + p.font;
    ctx.fillText('LV.1 → 15', rx + rw - 22, 78);

    // 3 streaming color cards
    rr(ctx, rx + 36, 98, 76, 84, 16); ctx.fillStyle = 'rgba(244,63,94,0.42)'; ctx.fill();
    rr(ctx, rx + 286, 98, 76, 84, 16); ctx.fillStyle = 'rgba(59,130,246,0.42)'; ctx.fill();
    ctx.save();
    ctx.shadowColor = 'rgba(0,229,153,0.65)'; ctx.shadowBlur = 24;
    rr(ctx, rx + 128, 90, 142, 100, 20); ctx.fillStyle = '#00E599'; ctx.fill();
    ctx.restore();
    rr(ctx, rx + 128, 90, 142, 100, 20); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#04150E'; ctx.font = '900 30px ' + p.font;
    ctx.fillText(p.g1Go || 'TAP!', rx + 199, 151, 126);

    // Shrinking window bar
    rr(ctx, rx + 24, 208, rw - 48, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    rr(ctx, rx + 24, 208, Math.round((rw - 48) * 0.64), 10, 5); ctx.fillStyle = '#00E599'; ctx.fill();

    // Card 2 (bottom-left): Round 2 Odd Shade 3x3 Grid
    const bw = 190;
    rr(ctx, rx, 256, bw, 204, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#E2E8F0'; ctx.font = '800 17px ' + p.font;
    ctx.fillText('👁️ ' + p.m2, rx + 18, 288, bw - 36);
    const gx1 = rx + 28, gy1 = 304, gs = 40, gap = 7;
    for (let i = 0; i < 9; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const isOdd = i === 4;
      const tx = gx1 + col * (gs + gap), ty = gy1 + row * (gs + gap);
      rr(ctx, tx, ty, gs, gs, 9);
      ctx.fillStyle = isOdd ? '#A4BAFF' : '#4F63D8';
      ctx.fill();
      if (isOdd) {
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      }
    }

    // Card 3 (bottom-right): Round 3 Flash Memory 3x3 Grid
    const rx2 = rx + bw + 18;
    rr(ctx, rx2, 256, bw, 204, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#E2E8F0'; ctx.font = '800 17px ' + p.font;
    ctx.fillText('🧩 ' + p.m3, rx2 + 18, 288, bw - 36);
    const gx2 = rx2 + 28;
    const litSet = new Set([0, 2, 4, 7]);
    for (let i = 0; i < 9; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const tx = gx2 + col * (gs + gap), ty = gy1 + row * (gs + gap);
      rr(ctx, tx, ty, gs, gs, 9);
      if (litSet.has(i)) {
        ctx.save(); ctx.shadowColor = 'rgba(34,211,238,0.65)'; ctx.shadowBlur = 12;
        ctx.fillStyle = i === 7 ? '#00E599' : '#22D3EE'; ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = '#222230'; ctx.fill();
      }
    }
  }

  // Brand top-left (minimal, seamless)
  ctx.textAlign = 'left';
  ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(64, 66, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '900 26px ' + p.font; ctx.fillText('NEURO', 86, 75);
  const nw = ctx.measureText('NEURO').width;
  ctx.fillStyle = p.accent; ctx.fillText('20', 90 + nw, 75);

  if (p.mode === 'base') {
    ctx.fillStyle = '#FFFFFF'; ctx.font = '900 58px ' + p.font;
    ctx.fillText(p.head, 56, 240, 444);
    ctx.fillStyle = '#C4C8D8'; ctx.font = '700 26px ' + p.font;
    ctx.fillText(p.sub, 56, 304, 444);
    rr(ctx, 56, 356, 260, 48, 24);
    ctx.fillStyle = p.accent + '28'; ctx.fill();
    ctx.strokeStyle = p.accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; ctx.font = '800 20px ' + p.font;
    ctx.fillText(p.kicker, 186, 387, 230);
    drawThreeGameShowcase(518);
    return cv.toDataURL('image/jpeg', 0.88);
  }

  // Exact-age full-bleed hero (ZERO fake CTA button inside image!)
  ctx.font = '800 18px ' + p.font;
  const kw = Math.min(280, ctx.measureText(p.kicker).width + 38);
  rr(ctx, 56, 114, kw, 38, 19);
  ctx.fillStyle = p.accent + '24'; ctx.fill();
  ctx.strokeStyle = p.accent + '88'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(p.kicker, 56 + kw / 2, 140, kw - 20);

  ctx.textAlign = 'left'; ctx.fillStyle = '#A6A8BA'; ctx.font = '700 24px ' + p.font;
  ctx.fillText(p.ageLabel, 58, 206, 400);

  const ageStr = String(p.age);
  ctx.font = '900 188px ' + p.font;
  const aw = ctx.measureText(ageStr).width;
  ctx.save();
  ctx.shadowColor = p.accent + '88'; ctx.shadowBlur = 32;
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(ageStr, 50, 378);
  ctx.restore();
  ctx.fillStyle = p.accent; ctx.font = '800 56px ' + p.font;
  ctx.fillText(p.ageUnit, 58 + aw + (p.ageSep ? 10 : 6), 374);

  ctx.fillStyle = '#E4E6F2'; ctx.font = '700 25px ' + p.font;
  ctx.fillText(p.cardSub, 58, 444, 430);

  drawThreeGameShowcase(518);
  return cv.toDataURL('image/jpeg', 0.88);
};

// REAL 30fps Current v6.6 3-Game Gameplay Highlight Video & GIF Renderer!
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

  ctx.save();
  ctx.fillStyle = '#09090F';
  ctx.fillRect(0, 0, W, H);

  const shift = Math.sin(sec * 3.2) * 55;
  const g1 = ctx.createRadialGradient(180 + shift, 260, 20, 180 + shift, 260, 460);
  g1.addColorStop(0, 'rgba(0, 229, 153, 0.28)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(540 - shift, 1020, 20, 540 - shift, 1020, 460);
  g2.addColorStop(0, 'rgba(168, 85, 247, 0.26)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.032)'; ctx.lineWidth = 1;
  for (let x = 60; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 60; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Top Header + 3-segment stage bar
  ctx.textAlign = 'left';
  ctx.fillStyle = '#00E599'; ctx.beginPath(); ctx.arc(58, 72, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '900 28px ' + p.font; ctx.fillText('NEURO', 82, 82);
  const nw = ctx.measureText('NEURO').width;
  ctx.fillStyle = '#00E599'; ctx.fillText('20', 86 + nw, 82);

  function drawStageBar(activeStage, fillPct) {
    const segW = (W - 112 - 20) / 3;
    for (let i = 0; i < 3; i++) {
      const sx = 56 + i * (segW + 10);
      rr(ctx, sx, 114, segW, 8, 4); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
      const fw = i < activeStage ? segW : (i === activeStage ? Math.max(12, segW * fillPct) : 0);
      if (fw > 0) { rr(ctx, sx, 114, fw, 8, 4); ctx.fillStyle = '#00E599'; ctx.fill(); }
    }
  }

  function drawTapRipple(cx, cy, tLocal, color) {
    if (tLocal < 0 || tLocal > 0.5) return;
    const rp = tLocal / 0.5;
    ctx.save(); ctx.globalAlpha = 1 - rp;
    ctx.strokeStyle = color; ctx.lineWidth = 10 * (1 - rp * 0.7);
    ctx.beginPath(); ctx.arc(cx, cy, 34 + rp * 160, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawPopBadge(text, cy, tLocal, color) {
    if (tLocal < 0) return;
    const sc = eBack(Math.min(1, tLocal / 0.22));
    ctx.save(); ctx.translate(W / 2, cy - Math.min(1, tLocal / 0.35) * 26); ctx.scale(sc, sc);
    ctx.textAlign = 'center'; ctx.font = '900 62px ' + p.font;
    ctx.shadowColor = color; ctx.shadowBlur = 24;
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(text, 0, 0, W - 96);
    ctx.restore();
  }

  // SCENE 1 (0.00s -> 1.15s): ACTUAL ROUND 1 — 15-LEVEL PASSING COLOR CATCH!
  if (sec < 1.15) {
    drawStageBar(0, Math.min(1, 0.3 + sec * 0.6));
    ctx.textAlign = 'left'; ctx.fillStyle = '#FFFFFF'; ctx.font = '900 42px ' + p.font;
    ctx.fillText('LV. 8', 56, 212);
    rr(ctx, 186, 176, 110, 40, 12); ctx.fillStyle = 'rgba(245,158,11,0.22)'; ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#FCD34D'; ctx.font = '800 20px ' + p.font; ctx.fillText('HARD', 241, 203);

    // Target pin
    rr(ctx, 476, 172, 188, 48, 24); ctx.fillStyle = '#161620'; ctx.fill();
    ctx.fillStyle = '#00E599'; ctx.beginPath(); ctx.arc(508, 196, 10, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#FFFFFF'; ctx.font = '800 22px ' + p.font;
    ctx.fillText(p.g1Target || 'GREEN', 530, 204, 122);

    // Timer track
    rr(ctx, 56, 244, W - 112, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    const isTarget = sec >= 0.56 && sec < 0.86;
    const isHit = sec >= 0.86;
    const barRatio = isTarget ? Math.max(0.18, 1 - (sec - 0.56) / 0.36) : 1;
    rr(ctx, 56, 244, Math.round((W - 112) * barRatio), 12, 6);
    ctx.fillStyle = isTarget && barRatio < 0.42 ? '#F43F5E' : '#00E599'; ctx.fill();

    // Big reflex pad flashing decoys -> Target GREEN -> HIT!
    let padBg = '#F43F5E', padTxt = '✕', txtCol = '#FFFFFF';
    if (sec >= 0.22 && sec < 0.42) { padBg = '#3B82F6'; padTxt = '✕'; }
    else if (sec >= 0.42 && sec < 0.56) { padBg = '#8B5CF6'; padTxt = '✕'; }
    else if (isTarget) { padBg = '#00E599'; padTxt = p.g1Go || 'TAP!'; txtCol = '#04150E'; }
    else if (isHit) { padBg = '#14141D'; padTxt = ''; }

    rr(ctx, 56, 294, W - 112, 650, 42);
    ctx.save();
    if (isTarget) { ctx.shadowColor = 'rgba(0,229,153,0.65)'; ctx.shadowBlur = 40; }
    ctx.fillStyle = padBg; ctx.fill();
    ctx.restore();
    if (padTxt) {
      ctx.textAlign = 'center'; ctx.fillStyle = txtCol; ctx.font = '900 104px ' + p.font;
      ctx.fillText(padTxt, W / 2, 646, W - 180);
    }
    if (isHit) {
      drawTapRipple(W / 2, 620, sec - 0.86, '#00E599');
      drawPopBadge(p.g1Pop || 'LIGHTNING!', 636, sec - 0.86, 'rgba(0,229,153,0.9)');
    }

    ctx.textAlign = 'center'; ctx.fillStyle = '#B8BCCC'; ctx.font = '800 34px ' + p.font;
    ctx.fillText('01 · ' + p.m1, W / 2, 1084, W - 96);
    ctx.restore();
    return cv.toDataURL('image/jpeg', 0.85);
  }

  // SCENE 2 (1.15s -> 2.25s): ACTUAL ROUND 2 — 15-LEVEL ODD SHADE HUNTER!
  if (sec < 2.25) {
    const t2 = sec - 1.15;
    drawStageBar(1, Math.min(1, 0.25 + t2 * 0.7));
    ctx.textAlign = 'left'; ctx.fillStyle = '#FFFFFF'; ctx.font = '900 42px ' + p.font;
    ctx.fillText('LV. 9', 56, 212);
    rr(ctx, 186, 176, 110, 40, 12); ctx.fillStyle = 'rgba(245,158,11,0.22)'; ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#FCD34D'; ctx.font = '800 20px ' + p.font; ctx.fillText('HARD', 241, 203);

    rr(ctx, 56, 244, W - 112, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    rr(ctx, 56, 244, Math.round((W - 112) * Math.max(0.22, 1 - t2 * 0.65)), 12, 6);
    ctx.fillStyle = '#A855F7'; ctx.fill();

    // 4x4 Odd-Shade Grid
    const gx = 68, gy = 312, cell = 134, gap = 16;
    const oddIdx = 10;
    const hit2 = t2 >= 0.68;
    let oddCx = 0, oddCy = 0;
    for (let i = 0; i < 16; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const tx = gx + col * (cell + gap), ty = gy + row * (cell + gap);
      const isOdd = i === oddIdx;
      rr(ctx, tx, ty, cell, cell, 20);
      ctx.fillStyle = isOdd ? '#96B2FF' : '#4B60D4';
      ctx.fill();
      if (isOdd) {
        oddCx = tx + cell / 2; oddCy = ty + cell / 2;
        if (t2 >= 0.42) {
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = hit2 ? 8 : 5; ctx.stroke();
        }
      }
    }
    if (hit2) {
      drawTapRipple(oddCx, oddCy, t2 - 0.68, '#C084FC');
      drawPopBadge(p.g2Pop || 'HAWK EYE!', 620, t2 - 0.68, 'rgba(168,85,247,0.9)');
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#B8BCCC'; ctx.font = '800 34px ' + p.font;
    ctx.fillText('02 · ' + p.m2, W / 2, 1084, W - 96);
    ctx.restore();
    return cv.toDataURL('image/jpeg', 0.85);
  }

  // SCENE 3 (2.25s -> 3.35s): ACTUAL ROUND 3 — 15-LEVEL FLASH MEMORY MATRIX!
  if (sec < 3.35) {
    const t3 = sec - 2.25;
    drawStageBar(2, Math.min(1, 0.25 + t3 * 0.7));
    ctx.textAlign = 'left'; ctx.fillStyle = '#FFFFFF'; ctx.font = '900 42px ' + p.font;
    ctx.fillText('LV. 8', 56, 212);
    rr(ctx, 186, 176, 110, 40, 12); ctx.fillStyle = 'rgba(245,158,11,0.22)'; ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#FCD34D'; ctx.font = '800 20px ' + p.font; ctx.fillText('HARD', 241, 203);

    rr(ctx, 56, 244, W - 112, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    rr(ctx, 56, 244, Math.round((W - 112) * Math.max(0.28, 1 - Math.max(0, t3 - 0.55) * 0.9)), 12, 6);
    ctx.fillStyle = '#22D3EE'; ctx.fill();

    const gx = 68, gy = 312, cell = 134, gap = 16;
    const targets = [1, 5, 6, 10, 14];
    const inWatch = t3 < 0.38;
    const inMask = t3 >= 0.38 && t3 < 0.56;
    const recalledCount = t3 >= 0.56 ? Math.min(targets.length, Math.floor((t3 - 0.56) / 0.085) + 1) : 0;

    for (let i = 0; i < 16; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const tx = gx + col * (cell + gap), ty = gy + row * (cell + gap);
      rr(ctx, tx, ty, cell, cell, 20);
      const tPos = targets.indexOf(i);
      if (inWatch && tPos !== -1) {
        ctx.save(); ctx.shadowColor = 'rgba(34,211,238,0.75)'; ctx.shadowBlur = 24;
        ctx.fillStyle = '#22D3EE'; ctx.fill(); ctx.restore();
      } else if (!inWatch && !inMask && tPos !== -1 && tPos < recalledCount) {
        ctx.save(); ctx.shadowColor = 'rgba(0,229,153,0.75)'; ctx.shadowBlur = 22;
        ctx.fillStyle = '#00E599'; ctx.fill(); ctx.restore();
      } else {
        ctx.fillStyle = '#181824'; ctx.fill();
      }
    }
    if (inMask) {
      rr(ctx, 64, 308, 592, 592, 24); ctx.fillStyle = '#0A0A0D'; ctx.fill();
      for (let y = 320; y < 888; y += 24) {
        for (let x = 76; x < 644; x += 24) {
          const h = ((x * 37 + y * 17 + Math.floor(t3 * 60) * 13) % 10);
          ctx.fillStyle = h > 6 ? '#E4E4E7' : (h > 3 ? '#52525B' : '#14141C');
          ctx.fillRect(x, y, 20, 20);
        }
      }
    }
    if (recalledCount >= targets.length) {
      drawPopBadge(p.g3Pop || 'CLEAR!', 620, t3 - 0.9, 'rgba(34,211,238,0.9)');
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#B8BCCC'; ctx.font = '800 34px ' + p.font;
    ctx.fillText('03 · ' + p.m3, W / 2, 1084, W - 96);
    ctx.restore();
    return cv.toDataURL('image/jpeg', 0.85);
  }

  // SCENE 4 (3.35s -> 4.50s): EXPLOSIVE SCORE-NEUTRAL BRAIN AGE REVEAL ("??세")!
  const revT = sec - 3.35;
  let sx = 0, sy = 0;
  if (revT < 0.24) {
    const amp = (1 - revT / 0.24) * 14;
    sx = Math.sin(revT * 120) * amp;
    sy = Math.cos(revT * 95) * amp;
  }
  ctx.translate(sx, sy);

  const slam = eBack(Math.min(1, revT / 0.3));
  ctx.save();
  ctx.translate(W / 2, 620);
  ctx.scale(0.86 + 0.14 * slam, 0.86 + 0.14 * slam);
  ctx.translate(-W / 2, -620);

  rr(ctx, 44, 180, W - 88, 860, 38);
  ctx.fillStyle = 'rgba(18, 18, 28, 0.96)'; ctx.fill();
  ctx.strokeStyle = '#00E599'; ctx.lineWidth = 3.5; ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#A1A1B5'; ctx.font = '800 28px ' + p.font;
  ctx.fillText(p.vidHook, W / 2, 266, W - 140);

  // Score-neutral suspense mystery age ("??" + unit) so fallback & og:video never contradict any exact age!
  ctx.font = '900 192px ' + p.font;
  ctx.shadowColor = 'rgba(0,229,153,0.78)'; ctx.shadowBlur = 34;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('??' + p.ageUnit, W / 2, 476, W - 120);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#C8CCD8'; ctx.font = '700 28px ' + p.font;
  ctx.fillText(p.vidSub, W / 2, 566, W - 140);

  // 3 glowing summary bars
  const bars = [
    { lbl: '⚡ ' + p.m1, c1: '#00A86B', c2: '#00E599', v: 90 },
    { lbl: '👁️ ' + p.m2, c1: '#7C3AED', c2: '#C084FC', v: 86 },
    { lbl: '🧩 ' + p.m3, c1: '#0891B2', c2: '#22D3EE', v: 92 },
  ];
  bars.forEach((b, i) => {
    const bp = eCubic(Math.min(1, Math.max(0, (revT - 0.15 - i * 0.1) / 0.36)));
    const y = 640 + i * 86;
    ctx.textAlign = 'left'; ctx.fillStyle = '#E4E4EE'; ctx.font = '800 24px ' + p.font;
    ctx.fillText(b.lbl, 94, y);
    rr(ctx, 94, y + 14, W - 188, 18, 9); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    const fw = Math.max(18, Math.round(((W - 188) * b.v / 100) * bp));
    rr(ctx, 94, y + 14, fw, 18, 9);
    const gr = ctx.createLinearGradient(94, 0, 94 + fw, 0);
    gr.addColorStop(0, b.c1); gr.addColorStop(1, b.c2);
    ctx.fillStyle = gr; ctx.fill();
  });

  const pulse = 1 + Math.sin(sec * 8) * 0.03;
  ctx.save(); ctx.translate(W / 2, 954); ctx.scale(pulse, pulse);
  rr(ctx, -260, -42, 520, 84, 24); ctx.fillStyle = '#00E599'; ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = '#05130D'; ctx.font = '900 32px ' + p.font;
  ctx.fillText(p.vidCta, 0, 12, 480);
  ctx.restore();
  ctx.restore();

  if (revT < 0.72) {
    const rp = revT / 0.72;
    ctx.save(); ctx.globalAlpha = 1 - rp; ctx.strokeStyle = '#00E599'; ctx.lineWidth = 14 * (1 - rp * 0.7);
    ctx.beginPath(); ctx.arc(W / 2, 420, 70 + rp * 440, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  if (revT < 1.2) {
    for (const q of PARTS) {
      const x = W / 2 + q.vx * revT, y = 420 + q.vy * revT + 260 * revT * revT;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - revT / 1.2); ctx.translate(x, y); ctx.fillStyle = q.c;
      if (q.st) ctx.fillRect(-q.s * 1.4, -2.5, q.s * 2.8, 5);
      else ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * 0.65);
      ctx.restore();
    }
  }
  if (revT >= 0 && revT < 0.14) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * (1 - revT / 0.14)).toFixed(3) + ')';
    ctx.fillRect(-24, -24, W + 48, H + 48);
  }
  ctx.restore();
  return cv.toDataURL('image/jpeg', 0.85);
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
      var src = q.get('src');
      var room = q.get('room');
      var live = q.get('live');
      var dest = '${relRoot}?lang=${lang}' + (c ? '&c=' + encodeURIComponent(c) : '') + (src ? '&src=' + encodeURIComponent(src) : '') + (room ? '&room=' + encodeURIComponent(room) : '') + (live ? '&live=' + encodeURIComponent(live) : '');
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
                m1: c.m1, m2: c.m2, m3: c.m3, g1Go: c.g1Go,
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
                    cardSub: hk.cardSub, cta: c.cta, m1: c.m1, m2: c.m2, m3: c.m3, g1Go: c.g1Go,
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

            // 3. REAL 30fps (135 frames = 4.5s) Actual v6.6 3-Game Gameplay Highlight MP4 + Animated GIF per language!
            const langFrames = path.join(framesDir, lang);
            fs.mkdirSync(langFrames, { recursive: true });
            const FPS = 30;
            const TOTAL_FRAMES = 135; // 4.5s: R1 Passing Color -> R2 Odd Shade -> R3 Memory -> Explosive Reveal
            for (let f = 0; f < TOTAL_FRAMES; f++) {
                const sec = f / FPS;
                const frameFile = path.join(langFrames, `f_${String(f).padStart(4, '0')}.jpg`);
                await evalImg('renderExplosiveVideoFrame', {
                    sec, font: c.font, kicker: c.kicker, ageUnit: c.ageUnit,
                    vidHook: c.vidHook, vidSub: c.vidSub, vidCta: c.vidCta,
                    m1: c.m1, m2: c.m2, m3: c.m3,
                    g1Pop: c.g1Pop, g2Pop: c.g2Pop, g3Pop: c.g3Pop, g1Target: c.g1Target, g1Go: c.g1Go,
                }, frameFile);
            }
            const outMp4 = path.join(OG_DIR, `vid-${lang}.mp4`);
            await execFileAsync('ffmpeg', [
                '-y', '-framerate', String(FPS),
                '-i', path.join(langFrames, 'f_%04d.jpg'),
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
                '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                outMp4,
            ], { timeout: 45000 });

            const outGif = path.join(OG_DIR, `highlight-${lang}.gif`);
            await execFileAsync('ffmpeg', [
                '-y', '-framerate', String(FPS),
                '-i', path.join(langFrames, 'f_%04d.jpg'),
                '-vf', 'fps=15,scale=420:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3',
                '-loop', '0',
                outGif,
            ], { timeout: 45000 });
        }

        cdp.close();
        fs.copyFileSync(path.join(OG_DIR, 'og-en.jpg'), path.join(ROOT, 'assets', 'og-card.jpg'));
        console.log(`V6_EXPLOSIVE_ASSETS_READY: ${cardCount} JPEGs + ${langs.length} gameplay MP4s + ${langs.length} animated GIFs + ${routeCount} routes`);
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
