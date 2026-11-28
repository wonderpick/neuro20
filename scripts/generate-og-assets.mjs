/**
 * Neuro20 v5.5 — Stranger-Proof Behavioral-Psychology Exact-Age (18..72) × 5-Lang OG Card + og:video Generator
 * Uses Jonah Berger STEPPS + Cognitive Dissonance + Self-Diagnosis Curiosity Gap:
 * - Instant 0.5s context ("30s Brain Age Test") so complete strangers understand immediately
 * - Score-adaptive emotional hook (scarcity flex <=24, ego check 25..36, comedic shock >=37)
 * - Self-focused high-CTR CTA ("Check My Brain Age →") instead of generic "beat my score" spam
 * - Embeds og:video MP4 per language so Telegram & Discord auto-play video directly in chat!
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
    if (age <= 24) return { band: 'elite', code: 'S+', accent: '#00E599', accent2: '#22D3EE', bars: [94, 90, 92] };
    if (age <= 36) return { band: 'mid',   code: age <= 29 ? 'S' : 'A', accent: age <= 29 ? '#22D3EE' : '#A855F7', accent2: '#00E599', bars: [76, 72, 74] };
    return { band: 'shock', code: age <= 48 ? 'B' : 'C', accent: '#F59E0B', accent2: '#F43F5E', bars: [42, 46, 38] };
}

const COPY = {
    en: {
        font: '"Segoe UI", system-ui, -apple-system, sans-serif',
        baseTitle: '30-Second Brain Age Test — Is Your Brain Younger Than Your Real Age?',
        baseDesc: 'Color reflex, micro shade vision & flash memory. Most people are shocked by their real brain age.',
        baseHead: 'How old is your brain really?',
        baseSub: '30-second reflex · color · memory test',
        baseCta: 'Check My Brain Age →',
        kicker: '30-SEC BRAIN AGE TEST',
        ageLabel: 'TEST RESULT',
        ageUnit: 'yrs',
        ageSep: ' ',
        cta: 'Check My Brain Age →',
        m1: 'REFLEX', m2: 'SHADE EYE', m3: 'MEMORY',
        hook: {
            elite: {
                ogTitle: (a) => `😳 Brain Age: ${a} yrs — Only rare reflexes hit this in 30s. What's yours?`,
                ogDesc: (a) => `Someone just scored ${a} yrs on this 30-sec reflex, color & memory test. Is your brain younger or older than your real age?`,
                cardSub: 'Way harder than it looks. What is yours?',
                badge: 'RARE RESULT',
            },
            mid: {
                ogTitle: (a) => `🤔 Brain Age: ${a} yrs — Is your brain younger or older than your real age?`,
                ogDesc: (a) => `Result: ${a} yrs on the 30-sec reflex, color & flash memory test. Take 30 seconds to find out yours.`,
                cardSub: 'Younger or older than your real age?',
                badge: '30s DIAGNOSIS',
            },
            shock: {
                ogTitle: (a) => `😭 Shocking… Brain Age came back ${a} yrs. Surely yours is younger?`,
                ogDesc: (a) => `This brutal 30-sec color reflex & flash memory test just gave ${a} yrs. Check your own brain age right now.`,
                cardSub: 'Brutally honest test… check yours now',
                badge: 'SHOCK RESULT',
            },
        },
    },
    ko: {
        font: '"Malgun Gothic", "Apple SD Gothic Neo", "Segoe UI", sans-serif',
        baseTitle: '30초 두뇌 나이 테스트 — 내 두뇌는 실제 나이보다 젊을까?',
        baseDesc: '순간 색감·반응속도·단기기억 3단계로 들키는 진짜 두뇌 나이. 지금 30초 만에 확인해보세요.',
        baseHead: '내 두뇌는 실제 몇 살?',
        baseSub: '30초 반사신경 · 미세색감 · 순간기억 진단',
        baseCta: '내 두뇌 나이 확인하기 →',
        kicker: '30초 두뇌 나이 테스트',
        ageLabel: '방금 나온 결과',
        ageUnit: '세',
        ageSep: '',
        cta: '내 두뇌 나이 확인하기 →',
        m1: '반응 속도', m2: '미세 색감', m3: '순간 기억',
        hook: {
            elite: {
                ogTitle: (a) => `😳 30초 두뇌 나이 테스트 결과 ${a}세 실화? — 당신 두뇌는 몇 살일까`,
                ogDesc: (a) => `방금 3단계 반사·색감·기억 테스트에서 ${a}세가 나왔습니다. 실제 나이보다 젊을까 늙었을까? 30초 만에 확인!`,
                cardSub: '생각보다 소름… 내 두뇌는 몇 살일까?',
                badge: '희귀 결과',
            },
            mid: {
                ogTitle: (a) => `🤔 두뇌 나이 ${a}세 나옴 — 내 두뇌는 실제 나이보다 젊을까 늙었을까?`,
                ogDesc: (a) => `30초 반사·색감·순간기억 테스트 결과 ${a}세! 지금 당신의 진짜 두뇌 나이를 확인해보세요.`,
                cardSub: '실제 나이보다 젊을까, 늙었을까?',
                badge: '30초 자가진단',
            },
            shock: {
                ogTitle: (a) => `😭 충격… 30초 두뇌 나이 테스트 ${a}세 나옴 (설마 너도?)`,
                ogDesc: (a) => `반사·색감·기억력 3단계 테스트 결과 ${a}세 충격 진단… 당신 두뇌는 괜찮을까요? 30초 만에 확인!`,
                cardSub: '팩폭 주의… 당신 두뇌는 괜찮을까요?',
                badge: '충격 결과',
            },
        },
    },
    ja: {
        font: '"Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif',
        baseTitle: '30秒の脳年齢テスト — あなたの脳は実年齢より若い？老けてる？',
        baseDesc: '色反応・色彩感覚・瞬間記憶の3段階でバレる本当の脳年齢。今すぐ30秒で診断！',
        baseHead: 'あなたの脳は本当は何歳？',
        baseSub: '30秒 反応・色覚・瞬間記憶テスト',
        baseCta: '自分の脳年齢を診断 →',
        kicker: '30秒 脳年齢テスト',
        ageLabel: '診断結果',
        ageUnit: '歳',
        ageSep: '',
        cta: '自分の脳年齢を診断 →',
        m1: '色反応', m2: '色彩感覚', m3: '瞬間記憶',
        hook: {
            elite: {
                ogTitle: (a) => `😳 30秒の脳年齢テストで${a}歳出た…あなたの脳は何歳？`,
                ogDesc: (a) => `反射・色覚・記憶の3段階テストで${a}歳！実年齢より若いか老けてるか30秒でチェック。`,
                cardSub: '意外とガチで難しい…あなたは何歳？',
                badge: 'レア結果',
            },
            mid: {
                ogTitle: (a) => `🤔 脳年齢${a}歳だった — 実年齢より若い？それとも老けてる？`,
                ogDesc: (a) => `30秒の反応・色覚・瞬間記憶テストで${a}歳。あなたの本当の脳年齢をチェック！`,
                cardSub: '実年齢より若い？老けてる？',
                badge: '30秒診断',
            },
            shock: {
                ogTitle: (a) => `😭 衝撃…30秒の脳年齢テストで${a}歳って出たんだが`,
                ogDesc: (a) => `反射・色覚・記憶テストでまさかの${a}歳判定…あなたの脳は大丈夫？今すぐ30秒診断。`,
                cardSub: '衝撃判定続出…あなたの脳は大丈夫？',
                badge: '衝撃結果',
            },
        },
    },
    es: {
        font: '"Segoe UI", system-ui, -apple-system, sans-serif',
        baseTitle: 'Test de Edad Cerebral en 30s — ¿Tu cerebro es más joven o mayor que tú?',
        baseDesc: 'Reflejos, visión de color y memoria flash en 30 segundos. Descubre tu edad cerebral real.',
        baseHead: '¿Qué edad tiene tu cerebro?',
        baseSub: 'Test de 30s · reflejos · color · memoria',
        baseCta: 'Ver Mi Edad Cerebral →',
        kicker: 'TEST DE EDAD CEREBRAL (30s)',
        ageLabel: 'RESULTADO',
        ageUnit: 'años',
        ageSep: ' ',
        cta: 'Ver Mi Edad Cerebral →',
        m1: 'REFLEJO', m2: 'COLOR', m3: 'MEMORIA',
        hook: {
            elite: {
                ogTitle: (a) => `😳 Edad cerebral: ${a} años en este test de 30s — ¿Cuánto sacas tú?`,
                ogDesc: (a) => `Resultado: ${a} años en reflejos, color y memoria. ¿Tu cerebro es más joven o mayor que tu edad real?`,
                cardSub: 'Más difícil de lo que parece… ¿y tú?',
                badge: 'RESULTADO RARO',
            },
            mid: {
                ogTitle: (a) => `🤔 Me salió ${a} años — ¿Tu cerebro es más joven que tu edad real?`,
                ogDesc: (a) => `Test cerebral de 30 segundos: ${a} años. Descubre tu resultado ahora.`,
                cardSub: '¿Más joven o mayor que tu edad real?',
                badge: 'TEST DE 30s',
            },
            shock: {
                ogTitle: (a) => `😭 Impactante… este test de 30s dice que mi cerebro tiene ${a} años`,
                ogDesc: (a) => `Un test brutal de reflejos y memoria acaba de dar ${a} años. Comprueba cómo está tu cerebro ahora.`,
                cardSub: 'Demasiado sincero… comprueba el tuyo',
                badge: 'IMPACTO',
            },
        },
    },
    zh: {
        font: '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif',
        baseTitle: '30秒大脑年龄测试 — 你的大脑比实际年龄年轻还是老？',
        baseDesc: '反应速度·精细辨色·瞬时记忆3关，30秒测出你的真实大脑年龄！',
        baseHead: '你的大脑真实是几岁？',
        baseSub: '30秒 反应 · 辨色 · 瞬时记忆测试',
        baseCta: '测测我的大脑年龄 →',
        kicker: '30秒 大脑年龄测试',
        ageLabel: '测试结果',
        ageUnit: '岁',
        ageSep: '',
        cta: '测测我的大脑年龄 →',
        m1: '目标色反应', m2: '精细辨色', m3: '瞬时记忆',
        hook: {
            elite: {
                ogTitle: (a) => `😳 30秒大脑测试居然测出 ${a}岁 — 你测出来是几岁？`,
                ogDesc: (a) => `反应·辨色·记忆3关测出 ${a}岁！你的大脑比实际年龄年轻还是老？30秒立即揭晓。`,
                cardSub: '比想象中难多了…测测你是几岁？',
                badge: '稀有结果',
            },
            mid: {
                ogTitle: (a) => `🤔 大脑年龄 ${a}岁 — 你的大脑比实际年龄年轻还是老？`,
                ogDesc: (a) => `30秒反应·辨色·瞬时记忆测试结果 ${a}岁。花30秒看看你的真实大脑年龄！`,
                cardSub: '比实际年龄年轻，还是老了？',
                badge: '30秒自测',
            },
            shock: {
                ogTitle: (a) => `😭 离谱…30秒大脑年龄测试居然说我 ${a}岁（你敢测吗？）`,
                ogDesc: (a) => `3关硬核测试直接判定 ${a}岁…你的大脑还好吗？30秒测测看！`,
                cardSub: '扎心预警…你的大脑还好吗？',
                badge: '扎心结果',
            },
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
  html, body { width: 960px; height: 504px; overflow: hidden; background: #09090D; color: #FFFFFF; }
  canvas { display: block; width: 960px; height: 504px; }
</style>
</head>
<body>
<canvas id="c" width="960" height="504"></canvas>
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

window.renderScoreCard = function(p) {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const W = 960, H = 504;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#09090D';
  ctx.fillRect(0, 0, W, H);

  const g1 = ctx.createRadialGradient(200, 120, 20, 200, 120, 460);
  g1.addColorStop(0, p.accent + '4D');
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(800, 420, 20, 800, 420, 420);
  g2.addColorStop(0, p.accent2 + '38');
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 48; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 48; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  rr(ctx, 28, 28, W - 56, H - 56, 30);
  ctx.fillStyle = 'rgba(19, 19, 27, 0.95)';
  ctx.fill();
  ctx.strokeStyle = p.accent + '88';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Brand top-left
  ctx.textAlign = 'left';
  ctx.fillStyle = p.accent;
  ctx.beginPath(); ctx.arc(72, 76, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px ' + p.font;
  ctx.fillText('NEURO', 92, 85);
  const nw = ctx.measureText('NEURO').width;
  ctx.fillStyle = p.accent;
  ctx.fillText('20', 96 + nw, 85);

  if (p.mode === 'base') {
    rr(ctx, 710, 52, 186, 46, 23);
    ctx.fillStyle = p.accent + '28'; ctx.fill();
    ctx.strokeStyle = p.accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 20px ' + p.font;
    ctx.fillText(p.kicker, 803, 82, 168);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 58px ' + p.font;
    ctx.fillText(p.head, 68, 224, 820);

    ctx.fillStyle = '#C4C4D0';
    ctx.font = '700 26px ' + p.font;
    ctx.fillText(p.sub, 68, 282, 820);

    rr(ctx, 68, 354, 380, 72, 18);
    ctx.fillStyle = p.accent; ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#05130D';
    ctx.font = '900 26px ' + p.font;
    ctx.fillText(p.cta, 258, 399, 340);
    return cv.toDataURL('image/jpeg', 0.86);
  }

  // Instant Stranger Context Pill ("30초 두뇌 나이 테스트")
  ctx.font = '800 18px ' + p.font;
  const kw = Math.min(350, ctx.measureText(p.kicker).width + 36);
  rr(ctx, 64, 118, kw, 36, 18);
  ctx.fillStyle = p.accent + '26'; ctx.fill();
  ctx.strokeStyle = p.accent + '88'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(p.kicker, 64 + kw / 2, 142, kw - 18);

  // Right-top emotional shock/rarity badge
  ctx.font = '900 20px ' + p.font;
  const bw = Math.min(220, Math.max(148, ctx.measureText(p.badge).width + 44));
  rr(ctx, 896 - bw, 52, bw, 46, 23);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)'; ctx.fill();
  ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.fillText(p.badge, 896 - bw / 2, 82, bw - 16);

  // Giant Exact Brain Age on Left
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9E9EB0';
  ctx.font = '700 21px ' + p.font;
  ctx.fillText(p.ageLabel, 68, 198, 380);

  const ageStr = String(p.age);
  ctx.font = '900 156px ' + p.font;
  const aw = ctx.measureText(ageStr).width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(ageStr, 62, 342);
  ctx.fillStyle = p.accent;
  ctx.font = '800 48px ' + p.font;
  ctx.fillText(p.ageUnit, 68 + aw + (p.ageSep ? 10 : 4), 340);

  // Psychological curiosity hook
  ctx.fillStyle = '#E8E8F2';
  ctx.font = '800 24px ' + p.font;
  ctx.fillText(p.cardSub, 68, 424, 412);

  // Right panel: 3 Glowing Arcade Power Bars + Self-Focused CTA ("내 두뇌 나이 확인하기 →")
  const rx = 500, rw = 392;
  rr(ctx, rx, 124, rw, 212, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1.5; ctx.stroke();

  const barColors = [
    ['#00A86B', '#00E599'],
    ['#7C3AED', '#C084FC'],
    ['#0891B2', '#22D3EE'],
  ];
  const labels = [p.m1, p.m2, p.m3];
  for (let i = 0; i < 3; i++) {
    const by = 150 + i * 62;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#D4D4E0';
    ctx.font = '700 18px ' + p.font;
    ctx.fillText(labels[i], rx + 22, by + 14);

    rr(ctx, rx + 22, by + 26, rw - 44, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fill();

    const fw = Math.round(((rw - 44) * p.bars[i]) / 100);
    rr(ctx, rx + 22, by + 26, fw, 14, 7);
    const gr = ctx.createLinearGradient(rx + 22, 0, rx + 22 + fw, 0);
    gr.addColorStop(0, barColors[i][0]);
    gr.addColorStop(1, barColors[i][1]);
    ctx.fillStyle = gr; ctx.fill();
  }

  // Self-Focused High-CTR CTA Button
  rr(ctx, rx, 360, rw, 74, 20);
  ctx.fillStyle = p.accent; ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#05130D';
  ctx.font = '900 25px ' + p.font;
  ctx.fillText(p.cta, rx + rw / 2, 406, rw - 24);

  return cv.toDataURL('image/jpeg', 0.86);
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
  <meta property="og:video:width" content="960" />
  <meta property="og:video:height" content="504" />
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

async function buildOgVideos(langs) {
    for (const lang of langs) {
        const img1 = path.join(OG_DIR, `og-${lang}.jpg`);
        const img2 = path.join(OG_DIR, `og-${lang}-21.jpg`);
        const img3 = path.join(OG_DIR, `og-${lang}-44.jpg`);
        const outMp4 = path.join(OG_DIR, `vid-${lang}.mp4`);
        await execFileAsync('ffmpeg', [
            '-y',
            '-loop', '1', '-t', '1.2', '-i', img1,
            '-loop', '1', '-t', '1.4', '-i', img2,
            '-loop', '1', '-t', '1.4', '-i', img3,
            '-filter_complex',
            '[0:v]scale=960:504[v0];[1:v]scale=960:504[v1];[2:v]scale=960:504[v2];[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[out]',
            '-map', '[out]',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-movflags', '+faststart', '-r', '24',
            outMp4,
        ], { timeout: 25000 });
    }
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
    const tmpProf = fs.mkdtempSync(path.join(os.tmpdir(), 'neuro20-cdp-'));

    const chrome = spawn(browser, [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${tmpProf}`,
        `--remote-debugging-port=${cdpPort}`,
        '--window-size=960,504',
        `http://127.0.0.1:${httpPort}/`,
    ], { stdio: 'ignore' });

    try {
        const wsUrl = await waitForCdp(cdpPort);
        const cdp = await createCdpClient(wsUrl);
        await cdp.send('Runtime.enable');
        await new Promise((r) => setTimeout(r, 350));

        const renderToJpg = async (payload, outPath) => {
            const expr = `window.renderScoreCard(${JSON.stringify(payload)})`;
            const { result } = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
            const b64 = String(result.value || '').replace(/^data:image\/jpeg;base64,/, '');
            fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
        };

        const langs = Object.keys(COPY);
        let cardCount = 0;
        let routeCount = 0;

        for (const lang of langs) {
            const c = COPY[lang];
            const videoUrl = `${BASE_URL}/assets/og/vid-${lang}.mp4`;

            const baseImgName = `og-${lang}.jpg`;
            await renderToJpg({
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

            for (let age = 18; age <= 72; age++) {
                const prof = getAgeProfile(age);
                const hk = c.hook[prof.band];
                const imgName = `og-${lang}-${age}.jpg`;
                await renderToJpg({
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
        }

        cdp.close();
        await buildOgVideos(langs);
        // Clean legacy v5.0 png files so assets/og stays compact (< 9 MB total!)
        for (const f of fs.readdirSync(OG_DIR)) {
            if (f.endsWith('.png')) fs.unlinkSync(path.join(OG_DIR, f));
        }
        // Sync root assets/og-card.jpg for fallback
        fs.copyFileSync(path.join(OG_DIR, 'og-en.jpg'), path.join(ROOT, 'assets', 'og-card.jpg'));
        console.log(`PSYCH_VIRAL_OG_GENERATED: ${cardCount} JPEGs + ${langs.length} og:video MP4s + ${routeCount} routes`);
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
