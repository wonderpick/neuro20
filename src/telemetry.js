/**
 * Neuro20 v6.1 — Telemetry, Exact-Age (18..72) × 5-Lang Share URLs & Official Kakao SDK Integration
 * - Zero manual downloads: all 5 SNS channels (X · Threads · LINE/WhatsApp · Kakao/App · Copy)
 *   work directly with zero user file-saving friction.
 * - Drop a free Kakao Developers JavaScript App Key into KAKAO_JS_KEY below to enable 1-tap PC &
 *   Mobile native KakaoTalk Feed Card auto-sending via Kakao.Share.sendDefault().
 */
export const TELEMETRY_API_BASE = 'https://neuro20-telemetry.apify-factory-rapidapi-gateway.workers.dev';
export const CANONICAL_BASE = 'https://wonderpick.github.io/neuro20';
export const KAKAO_JS_KEY = '349d2bc3ac859cf8fb75c74c5d6f39f2'; // Public Kakao Developers client-side JS key (dedicated NEURO20 app #1670646)

const KAKAO_SDK_URL = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
let kakaoLoadPromise = null;

export function getTierMeta(topPercent) {
    if (topPercent <= 10) return { code: 'S+', slug: 's-plus', cls: 't-easy', accent: '#00E599', glow: '#22D3EE' };
    if (topPercent <= 25) return { code: 'S', slug: 's', cls: 't-normal', accent: '#22D3EE', glow: '#00E599' };
    if (topPercent <= 48) return { code: 'A', slug: 'a', cls: 't-god', accent: '#A855F7', glow: '#22D3EE' };
    if (topPercent <= 72) return { code: 'B', slug: 'b', cls: 't-hard', accent: '#F59E0B', glow: '#F43F5E' };
    return { code: 'C', slug: 'c', cls: 't-extreme', accent: '#F43F5E', glow: '#F59E0B' };
}

export function buildLocalizedShareUrl({ lang = 'en', brainAge = 28, token = '', src = '' }) {
    const safeLang = ['en', 'ko', 'ja', 'es', 'zh'].includes(lang) ? lang : 'en';
    const clampedAge = Math.max(18, Math.min(72, Math.round(Number(brainAge) || 28)));
    const safeSrc = ['kakao', 'instagram', 'x', 'threads', 'line', 'wa', 'copy', 'room', 'live'].includes(src) ? src : '';
    const qs = [];
    if (token) qs.push(`c=${encodeURIComponent(token)}`);
    if (safeSrc) qs.push(`src=${encodeURIComponent(safeSrc)}`);
    const suffix = qs.length > 0 ? `?${qs.join('&')}` : '';
    return `${CANONICAL_BASE}/${safeLang}/${clampedAge}/${suffix}`;
}

export function buildRoomShareUrl({ lang = 'en', code, mode = 'group', src = '' }) {
    const safeLang = ['en', 'ko', 'ja', 'es', 'zh'].includes(lang) ? lang : 'en';
    const safeCode = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const paramKey = mode === 'live' ? 'live' : 'room';
    const srcPart = src ? `&src=${encodeURIComponent(src)}` : '';
    return `${CANONICAL_BASE}/${safeLang}/?${paramKey}=${encodeURIComponent(safeCode)}${srcPart}`;
}

export function trackFunnelEvent(event, src = 'direct') {
    try {
        fetch(`${TELEMETRY_API_BASE}/api/event`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event, src }),
            mode: 'cors',
            keepalive: true,
        }).catch(() => {});
    } catch {}
}

export async function createRoomApi({ mode = 'group', hostName = '', entry = null }, timeoutMs = 4500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${TELEMETRY_API_BASE}/api/rooms`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode, hostName, entry }),
            signal: ctrl.signal,
            mode: 'cors',
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok && data.room ? { ...data.room, hostToken: data.hostToken || '' } : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function fetchRoomApi(code, timeoutMs = 3500) {
    const safe = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!safe) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${TELEMETRY_API_BASE}/api/rooms/${encodeURIComponent(safe)}`, {
            method: 'GET',
            signal: ctrl.signal,
            mode: 'cors',
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data.room : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function submitRoomEntryApi(code, entry, timeoutMs = 4500) {
    const safe = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!safe) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${TELEMETRY_API_BASE}/api/rooms/${encodeURIComponent(safe)}/entry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry),
            signal: ctrl.signal,
            mode: 'cors',
        });
        const data = await res.json().catch(() => null);
        if (res.status === 409 && data && data.error === 'ROUND_CHANGED') {
            return { ok: false, roundChanged: true, room: data.room || null };
        }
        if (!res.ok) return null;
        return data && data.ok ? { ok: true, room: data.room } : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function rematchRoomApi(code, hostToken = '', timeoutMs = 4500) {
    const safe = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!safe) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${TELEMETRY_API_BASE}/api/rooms/${encodeURIComponent(safe)}/rematch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hostToken }),
            signal: ctrl.signal,
            mode: 'cors',
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data.room : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export function buildLocalizedOgImageUrl({ lang = 'en', brainAge = 28 }) {
    const safeLang = ['en', 'ko', 'ja', 'es', 'zh'].includes(lang) ? lang : 'en';
    const clampedAge = Math.max(18, Math.min(72, Math.round(Number(brainAge) || 28)));
    return `${CANONICAL_BASE}/assets/og/og-${safeLang}-${clampedAge}.jpg?v=67`;
}

export function buildEmojiMeter(pct, filledEmoji) {
    const filled = Math.max(1, Math.min(5, Math.round((Number(pct) || 0) / 20)));
    return filledEmoji.repeat(filled) + '⬜'.repeat(5 - filled);
}

export function detectDeviceType() {
    try {
        const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
        const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
        return (coarse || mobileUa) ? 'mobile' : 'pc';
    } catch {
        return 'pc';
    }
}

export async function fetchGlobalStats(timeoutMs = 3000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${TELEMETRY_API_BASE}/api/stats`, { method: 'GET', signal: ctrl.signal, mode: 'cors' });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function submitAnonymousRun(payload, timeoutMs = 4500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const res = await fetch(`${TELEMETRY_API_BASE}/api/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: ctrl.signal,
            mode: 'cors',
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok && !data.degraded ? data : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function copyTextSilent(full) {
    try {
        await navigator.clipboard.writeText(full);
        return true;
    } catch {
        try {
            const ta = document.createElement('textarea');
            ta.value = full;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            return true;
        } catch {
            return false;
        }
    }
}

/**
 * Silently warms Kakao JS SDK when KAKAO_JS_KEY is set (for KO users) so click-time share
 * never waits on script loading or expires iOS Safari UserActivation.
 */
export function preloadKakaoSdk(timeoutMs = 2500) {
    if (!KAKAO_JS_KEY || typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(false);
    if (window.Kakao?.Share?.sendDefault) return Promise.resolve(true);
    if (kakaoLoadPromise) return kakaoLoadPromise;

    kakaoLoadPromise = new Promise((resolve) => {
        let done = false;
        const finish = (ok) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            if (!ok) kakaoLoadPromise = null;
            resolve(ok);
        };
        const timer = setTimeout(() => finish(false), timeoutMs);
        const s = document.createElement('script');
        s.src = KAKAO_SDK_URL;
        s.async = true;
        s.crossOrigin = 'anonymous';
        s.onload = () => {
            try {
                if (window.Kakao && !window.Kakao.isInitialized()) window.Kakao.init(KAKAO_JS_KEY);
                finish(Boolean(window.Kakao?.Share?.sendDefault));
            } catch {
                finish(false);
            }
        };
        s.onerror = () => finish(false);
        document.head.appendChild(s);
    });
    return kakaoLoadPromise;
}

/**
 * Sends a native KakaoTalk Feed Card when KAKAO_JS_KEY is configured and SDK is ready.
 * Returns true if KakaoTalk share dialog launched, false to fall through cleanly to OS Share / Copy.
 */
export async function shareViaKakao({ title, description, imageUrl, imageWidth = 960, imageHeight = 504, linkUrl, buttonTitle }) {
    if (!KAKAO_JS_KEY || typeof window === 'undefined') return false;
    try {
        if (!window.Kakao?.Share?.sendDefault) {
            const loaded = await preloadKakaoSdk(2500);
            if (!loaded || !window.Kakao?.Share?.sendDefault) return false;
        }
        if (!window.Kakao.isInitialized()) window.Kakao.init(KAKAO_JS_KEY);
        window.Kakao.Share.sendDefault({
            objectType: 'feed',
            content: {
                title,
                description,
                imageUrl,
                imageWidth,
                imageHeight,
                link: { mobileWebUrl: linkUrl, webUrl: linkUrl },
            },
            buttons: [
                {
                    title: buttonTitle,
                    link: { mobileWebUrl: linkUrl, webUrl: linkUrl },
                },
            ],
        });
        return true;
    } catch {
        kakaoLoadPromise = null;
        return false;
    }
}

export function buildSnsIntent(platform, { text, url, lang = 'en' }) {
    const fullText = `${text}\n${url}`;
    const encText = encodeURIComponent(text);
    const encUrl = encodeURIComponent(url);
    const encFull = encodeURIComponent(fullText);

    switch (platform) {
        case 'x':
            return { mode: 'intent', url: `https://x.com/intent/tweet?text=${encText}&url=${encUrl}` };
        case 'threads':
            return { mode: 'intent', url: `https://www.threads.net/intent/post?text=${encText}&url=${encUrl}` };
        case 'messenger':
            if (lang === 'ko' || lang === 'ja') {
                return { mode: 'intent', url: `https://line.me/R/msg/text/?${encFull}` };
            }
            return { mode: 'intent', url: `https://wa.me/?text=${encFull}` };
        case 'linkedin':
            return { mode: 'intent', url: `https://www.linkedin.com/feed/?shareActive=true&text=${encFull}` };
        case 'instagram':
        case 'kakao':
        case 'native':
        default:
            return { mode: 'native', url };
    }
}

export async function triggerSnsShare(platform, { title, text, url, lang = 'en', onCopied = null }) {
    const intent = buildSnsIntent(platform, { text, url, lang });
    if (intent.mode === 'intent') {
        window.open(intent.url, '_blank', 'noopener,noreferrer');
        return 'opened';
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
            await navigator.share({ title, text, url });
            return 'shared';
        } catch (err) {
            if (err && err.name === 'AbortError') return 'cancelled';
        }
    }
    const ok = await copyTextSilent(`${text}\n${url}`);
    if (ok && typeof onCopied === 'function') onCopied();
    return 'copied';
}
