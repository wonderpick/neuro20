/**
 * Neuro20 v5.0 — 5-Language × 5-Tier OG Card PNG & Localized Entry Route Generator
 * Generates:
 *  - 5 base language OG cards (1200x630 PNG) + 5 base routes (/en/, /ko/, /ja/, /es/, /zh/)
 *  - 25 localized tier OG cards (1200x630 PNG) + 25 tier routes (/{lang}/{s-plus|s|a|b|c}/index.html)
 * Renders crisp multilingual typography via local headless Chromium (zero external server required!).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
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
    throw new Error('No Chromium/Edge binary found to render OG PNG cards');
}

const TIERS = [
    { slug: 's-plus', code: 'S+', accent: '#00E599', accent2: '#22D3EE', badgeBg: 'rgba(0,229,153,0.18)' },
    { slug: 's',      code: 'S',  accent: '#22D3EE', accent2: '#00E599', badgeBg: 'rgba(34,211,238,0.18)' },
    { slug: 'a',      code: 'A',  accent: '#A855F7', accent2: '#22D3EE', badgeBg: 'rgba(168,85,247,0.20)' },
    { slug: 'b',      code: 'B',  accent: '#F59E0B', accent2: '#F43F5E', badgeBg: 'rgba(245,158,11,0.20)' },
    { slug: 'c',      code: 'C',  accent: '#F43F5E', accent2: '#F59E0B', badgeBg: 'rgba(244,63,94,0.20)' },
];

const OG_COPY = {
    en: {
        baseTitle: 'Neuro20 — How Old Is Your Brain?',
        baseDesc: '3 fast games of color reflex, sharp eyes, and flash memory. Test your brain age now!',
        baseHeadline: 'How old is your brain?',
        baseSub: 'Color Catch · Odd Shade · Flash Memory',
        baseCta: 'Play in 30 Seconds →',
        tiers: {
            's-plus': { ogTitle: 'TIER S+ Brain Challenge — Can You Beat Top 10%?', headline: 'TOP 10% BRAIN ALERT', sub: 'Your friend unlocked Tier S+! Can you beat their brain age?', cta: 'Accept 1v1 Duel →' },
            's':      { ogTitle: 'TIER S Brain Challenge — Can You Beat This Score?', headline: 'TIER S ELITE MIND', sub: 'Your friend scored Tier S! Think your brain is faster?', cta: 'Beat Their Score →' },
            'a':      { ogTitle: 'TIER A Brain Challenge — Beat Your Friend!', headline: 'TIER A SHARP MIND', sub: 'Your friend sent a 1v1 brain challenge. Ready to play?', cta: 'Take the Challenge →' },
            'b':      { ogTitle: 'Brain Age Challenge — Can You Beat Your Friend?', headline: '1v1 BRAIN CHALLENGE', sub: 'Your friend dared you to beat their brain age!', cta: 'Play Now →' },
            'c':      { ogTitle: 'Brain Age Duel — Beat This Score in 30s!', headline: 'EASY TO BEAT? PROVE IT!', sub: 'Your friend just tested their brain age. Can you crush it?', cta: 'Crush Their Score →' },
        },
    },
    ko: {
        baseTitle: 'Neuro20 — 내 두뇌는 몇 살?',
        baseDesc: '목표색 반응 · 미세 색감 · 순간 기억 3단계 두뇌 챌린지! 지금 바로 확인하세요.',
        baseHeadline: '내 두뇌는 몇 살?',
        baseSub: '목표색 캐치 · 미세 색감 · 순간 기억',
        baseCta: '30초 만에 테스트하기 →',
        tiers: {
            's-plus': { ogTitle: '상위 10% S+ 두뇌 등장! — 내 기록 깰 수 있어?', headline: '상위 10% 천재 두뇌 등장', sub: '친구가 S+ 등급을 달성했습니다! 이 기록 깰 수 있나요?', cta: '1:1 기록 깨기 도전 →' },
            's':      { ogTitle: 'S등급 두뇌 도전장 도착! — 나보다 빠를까?', headline: 'S등급 초고속 두뇌', sub: '친구가 S등급 도전장을 보냈습니다. 당신의 두뇌 나이는?', cta: '지금 대결하기 →' },
            'a':      { ogTitle: 'A등급 두뇌 챌린지 — 친구 기록 깨보세요!', headline: 'A등급 예리한 두뇌', sub: '친구의 두뇌 나이 기록이 도착했어요. 바로 도전해 보세요!', cta: '내 두뇌 나이 측정 →' },
            'b':      { ogTitle: '친구의 두뇌 나이 도전장 — 30초 만에 깨볼래?', headline: '친구 두뇌 1:1 대결', sub: '친구가 먼저 테스트를 마쳤어요. 친구보다 젊은 두뇌일까요?', cta: '바로 도전하기 →' },
            'c':      { ogTitle: '이 기록은 이길 수 있겠지? — 두뇌 나이 1:1 대결!', headline: '이 기록, 깰 수 있겠지?', sub: '친구가 도전장을 보냈어요. 30초 만에 가볍게 이겨보세요!', cta: '친구 기록 깨기 →' },
        },
    },
    ja: {
        baseTitle: 'Neuro20 — あなたの脳は何歳？',
        baseDesc: '色反応・色彩センス・瞬間記憶の3ステージ脳チャレンジ！今すぐ診断。',
        baseHeadline: 'あなたの脳は何歳？',
        baseSub: '目標色キャッチ · 色ちがい探し · 瞬間記憶',
        baseCta: '30秒で診断する →',
        tiers: {
            's-plus': { ogTitle: '上位10% S+ランク出現！この記録を超えられる？', headline: '上位10% S+ 天才脳', sub: '友達がS+ランクを達成！あなたの脳は勝てる？', cta: '1対1で挑戦する →' },
            's':      { ogTitle: 'Sランク脳からの挑戦状！あなたは何歳？', headline: 'Sランク 超速ブレイン', sub: '友達からSランクの挑戦状が届きました！', cta: '記録に挑戦する →' },
            'a':      { ogTitle: 'Aランク脳チャレンジ — 友達の記録を破れ！', headline: 'Aランク シャープ脳', sub: '友達の脳年齢に挑戦してみよう！', cta: '今すぐテスト →' },
            'b':      { ogTitle: '友達からの脳年齢バトル！どっちが若い？', headline: '脳年齢 1対1バトル', sub: '友達より若い脳年齢を出せるかな？', cta: 'バトル開始 →' },
            'c':      { ogTitle: 'この記録なら勝てるはず？30秒脳年齢バトル！', headline: 'この記録、超えられる？', sub: '友達がテスト完了！30秒で記録を塗り替えよう！', cta: '今すぐ勝つ →' },
        },
    },
    es: {
        baseTitle: 'Neuro20 — ¿Qué edad tiene tu cerebro?',
        baseDesc: '3 juegos rápidos de reflejos, vista aguda y memoria flash. ¡Descúbrelo en 30 segundos!',
        baseHeadline: '¿Qué edad tiene tu cerebro?',
        baseSub: 'Color Meta · Tono Distinto · Memoria Flash',
        baseCta: 'Jugar en 30 segundos →',
        tiers: {
            's-plus': { ogTitle: '¡RANGO S+ TOP 10%! ¿Puedes superar a tu amigo?', headline: 'CEREBRO TOP 10% S+', sub: '¡Tu amigo logró Rango S+! ¿Tienes reflejos para ganarle?', cta: 'Aceptar Reto 1v1 →' },
            's':      { ogTitle: '¡Reto Rango S! ¿Tu cerebro es más rápido?', headline: 'MENTE ÉLITE RANGO S', sub: 'Tu amigo consiguió Rango S. ¿Puedes superarlo?', cta: 'Superar Récord →' },
            'a':      { ogTitle: 'Reto Cerebral Rango A — ¡Vence a tu amigo!', headline: 'MENTE AGUDA RANGO A', sub: 'Te llegó un reto 1v1 de edad cerebral.', cta: 'Aceptar Reto →' },
            'b':      { ogTitle: 'Duelo de Edad Cerebral — ¿Quién gana?', headline: 'DUELO CEREBRAL 1v1', sub: 'Tu amigo ya tiene su edad mental. ¡Ahora te toca!', cta: 'Jugar Ahora →' },
            'c':      { ogTitle: '¿Puedes vencer este récord en 30s? ¡Pruébalo!', headline: '¿FÁCIL DE SUPERAR?', sub: 'Tu amigo te retó. ¡Demuestra que tu cerebro es más rápido!', cta: 'Vencer Récord →' },
        },
    },
    zh: {
        baseTitle: 'Neuro20 — 你的大脑反应是几岁？',
        baseDesc: '目标色抢点 · 12关辨色 · 10关瞬时记忆！30秒测出你的大脑年龄。',
        baseHeadline: '你的大脑反应是几岁？',
        baseSub: '目标色抢点 · 找不同色块 · 瞬时闪记',
        baseCta: '30秒立即测试 →',
        tiers: {
            's-plus': { ogTitle: '全球前10% S+大神现身！你能打破他的纪录吗？', headline: '前10% S+ 巅峰大脑', sub: '好友刚打出 S+ 级神迹！敢来 1v1 破纪录吗？', cta: '接受 1v1 挑战 →' },
            's':      { ogTitle: 'S级大脑发来挑战书！你的反应更快吗？', headline: 'S级 极速大脑', sub: '好友拿下了 S 级评定，测测你的大脑几岁！', cta: '打破好友纪录 →' },
            'a':      { ogTitle: 'A级大脑挑战书 — 来测测你的大脑年龄！', headline: 'A级 敏锐大脑', sub: '好友向你发起大脑年龄 1v1 对决！', cta: '立即应战 →' },
            'b':      { ogTitle: '好友发来大脑年龄对决 — 谁的大脑更年轻？', headline: '大脑年龄 1v1 对决', sub: '好友已完成测试，30秒测出你比他年轻几岁！', cta: '开始挑战 →' },
            'c':      { ogTitle: '这个纪录你能轻松打破吧？30秒大脑对决！', headline: '这个纪录你能破吧？', sub: '好友刚测完大脑年龄，快来 30 秒碾压他！', cta: '立即破纪录 →' },
        },
    },
};

function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderCardHtml({ lang, tierCode, accent, accent2, badgeBg, headline, sub, cta }) {
    const fontStack = lang === 'ko'
        ? '"Malgun Gothic", "Apple SD Gothic Neo", "Segoe UI", sans-serif'
        : (lang === 'ja'
            ? '"Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif'
            : (lang === 'zh'
                ? '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif'
                : '"Segoe UI", system-ui, -apple-system, sans-serif'));
    return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px; height: 630px; overflow: hidden;
    background: #09090D; color: #FFFFFF;
    font-family: ${fontStack};
    position: relative;
  }
  .glow1 {
    position: absolute; left: -120px; top: -140px; width: 680px; height: 680px; border-radius: 50%;
    background: radial-gradient(circle, ${accent}40 0%, transparent 68%);
  }
  .glow2 {
    position: absolute; right: -120px; bottom: -160px; width: 640px; height: 640px; border-radius: 50%;
    background: radial-gradient(circle, ${accent2}33 0%, transparent 68%);
  }
  .grid {
    position: absolute; inset: 0;
    background-image: linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
    background-size: 60px 60px;
  }
  .card {
    position: absolute; inset: 38px;
    border-radius: 36px;
    background: linear-gradient(145deg, rgba(22,22,30,0.95), rgba(14,14,20,0.96));
    border: 2.5px solid ${accent}70;
    box-shadow: 0 24px 64px rgba(0,0,0,0.65);
    padding: 46px 56px;
    display: flex; flex-direction: column; justify-content: space-between;
  }
  .top { display: flex; justify-content: space-between; align-items: center; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 800; letter-spacing: 0.08em; }
  .dot { width: 16px; height: 16px; border-radius: 50%; background: ${accent}; box-shadow: 0 0 18px ${accent}; }
  .brand span { color: ${accent}; }
  .tier {
    padding: 12px 28px; border-radius: 999px;
    background: ${badgeBg}; border: 2.5px solid ${accent};
    font-size: 28px; font-weight: 900; color: #FFFFFF; letter-spacing: 0.06em;
  }
  .mid { margin: 12px 0; }
  .headline {
    font-size: 68px; font-weight: 900; line-height: 1.12; letter-spacing: -0.03em;
    color: #FFFFFF; margin-bottom: 18px; word-break: keep-all;
  }
  .sub {
    font-size: 30px; font-weight: 600; color: #C8C8D4; line-height: 1.38; word-break: keep-all;
  }
  .bottom { display: flex; justify-content: space-between; align-items: center; }
  .cta {
    display: inline-flex; align-items: center;
    padding: 18px 34px; border-radius: 18px;
    background: ${accent}; color: #05130D;
    font-size: 28px; font-weight: 900;
  }
  .icons { display: flex; gap: 16px; align-items: center; }
  .ic { width: 52px; height: 52px; border-radius: 14px; }
  .ic1 { background: ${accent}; box-shadow: 0 0 22px ${accent}88; }
  .ic2 { background: #1E1E2A; padding: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
  .ic2 i { border-radius: 4px; background: #4F63D8; display: block; }
  .ic2 i:nth-child(2) { background: #93ACFF; }
  .ic3 { background: #1E1E2A; padding: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
  .ic3 i { border-radius: 4px; background: #2D2D3B; display: block; }
  .ic3 i.on { background: #22D3EE; }
</style>
</head>
<body>
  <div class="glow1"></div>
  <div class="glow2"></div>
  <div class="grid"></div>
  <div class="card">
    <div class="top">
      <div class="brand"><i class="dot"></i>NEURO<span>20</span></div>
      ${tierCode ? `<div class="tier">TIER ${escHtml(tierCode)}</div>` : `<div class="tier">30s TEST</div>`}
    </div>
    <div class="mid">
      <div class="headline">${escHtml(headline)}</div>
      <div class="sub">${escHtml(sub)}</div>
    </div>
    <div class="bottom">
      <div class="cta">${escHtml(cta)}</div>
      <div class="icons">
        <span class="ic ic1"></span>
        <span class="ic ic2"><i></i><i></i><i></i><i></i></span>
        <span class="ic ic3"><i class="on"></i><i></i><i></i><i class="on"></i></span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildRedirectStub({ lang, title, description, canonicalUrl, ogImageUrl, relRoot }) {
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
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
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

async function main() {
    fs.mkdirSync(OG_DIR, { recursive: true });
    const browser = findBrowser();

    const jobs = [];
    for (const [lang, cfg] of Object.entries(OG_COPY)) {
        // 1. Base language OG card & route (/{lang}/index.html)
        const baseImgName = `og-${lang}.png`;
        jobs.push({
            id: `${lang}-base`,
            outPng: path.join(OG_DIR, baseImgName),
            html: renderCardHtml({
                lang,
                tierCode: '',
                accent: '#00E599',
                accent2: '#A855F7',
                badgeBg: 'rgba(0,229,153,0.16)',
                headline: cfg.baseHeadline,
                sub: cfg.baseSub,
                cta: cfg.baseCta,
            }),
        });
        const langDir = path.join(ROOT, lang);
        fs.mkdirSync(langDir, { recursive: true });
        fs.writeFileSync(
            path.join(langDir, 'index.html'),
            buildRedirectStub({
                lang,
                title: cfg.baseTitle,
                description: cfg.baseDesc,
                canonicalUrl: `${BASE_URL}/${lang}/`,
                ogImageUrl: `${BASE_URL}/assets/og/${baseImgName}`,
                relRoot: '../',
            }),
            'utf8',
        );

        // 2. 5 tier-specific OG cards & routes (/{lang}/{tier}/index.html)
        for (const tier of TIERS) {
            const tc = cfg.tiers[tier.slug];
            const imgName = `og-${lang}-${tier.slug}.png`;
            jobs.push({
                id: `${lang}-${tier.slug}`,
                outPng: path.join(OG_DIR, imgName),
                html: renderCardHtml({
                    lang,
                    tierCode: tier.code,
                    accent: tier.accent,
                    accent2: tier.accent2,
                    badgeBg: tier.badgeBg,
                    headline: tc.headline,
                    sub: tc.sub,
                    cta: tc.cta,
                }),
            });
            const tierDir = path.join(ROOT, lang, tier.slug);
            fs.mkdirSync(tierDir, { recursive: true });
            fs.writeFileSync(
                path.join(tierDir, 'index.html'),
                buildRedirectStub({
                    lang,
                    title: tc.ogTitle,
                    description: tc.sub,
                    canonicalUrl: `${BASE_URL}/${lang}/${tier.slug}/`,
                    ogImageUrl: `${BASE_URL}/assets/og/${imgName}`,
                    relRoot: '../../',
                }),
                'utf8',
            );
        }
    }

    // Serve cards on a local ephemeral port so headless Chrome screenshots all 30 in seconds
    const htmlMap = new Map(jobs.map((j) => [`/${j.id}`, j.html]));
    const server = http.createServer((req, res) => {
        const body = htmlMap.get(req.url);
        if (!body) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(body);
    });

    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address();

    try {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'neuro20-og-'));
        const CONCURRENCY = 4;
        let idx = 0;
        const worker = async (wId) => {
            const profDir = path.join(tmpRoot, `p${wId}`);
            fs.mkdirSync(profDir, { recursive: true });
            while (idx < jobs.length) {
                const job = jobs[idx++];
                await execFileAsync(browser, [
                    '--headless=new',
                    '--disable-gpu',
                    '--no-sandbox',
                    '--no-first-run',
                    '--no-default-browser-check',
                    `--user-data-dir=${profDir}`,
                    '--hide-scrollbars',
                    '--window-size=1200,630',
                    `--screenshot=${job.outPng}`,
                    `http://127.0.0.1:${port}/${job.id}`,
                ], { timeout: 25000 });
            }
        };
        await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));
        try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
        // Also keep legacy assets/og-card.png synced with og-en.png
        fs.copyFileSync(path.join(OG_DIR, 'og-en.png'), path.join(ROOT, 'assets', 'og-card.png'));
        console.log(`OG_ASSETS_GENERATED: ${jobs.length} PNGs + 30 localized HTML routes`);
    } finally {
        server.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
