/**
 * Neuro20 v5.5 — Global Anonymous Telemetry, Exact-Age (18..72) × 5-Lang Share URLs & Wordle Meter
 * - Routes every share link to /neuro20/{lang}/{exactBrainAge}/?c={token} so KakaoTalk, X, Threads,
 *   LINE, WhatsApp, and LinkedIn render the player's EXACT Brain Age scoreboard card, while
 *   Discord & Telegram auto-play the localized og:video MP4!
 */
export const TELEMETRY_API_BASE = 'https://neuro20-telemetry.apify-factory-rapidapi-gateway.workers.dev';
export const CANONICAL_BASE = 'https://wonderpick.github.io/neuro20';

export function getTierMeta(topPercent) {
    if (topPercent <= 10) return { code: 'S+', slug: 's-plus', cls: 't-easy', accent: '#00E599', glow: '#22D3EE' };
    if (topPercent <= 25) return { code: 'S', slug: 's', cls: 't-normal', accent: '#22D3EE', glow: '#00E599' };
    if (topPercent <= 48) return { code: 'A', slug: 'a', cls: 't-god', accent: '#A855F7', glow: '#22D3EE' };
    if (topPercent <= 72) return { code: 'B', slug: 'b', cls: 't-hard', accent: '#F59E0B', glow: '#F43F5E' };
    return { code: 'C', slug: 'c', cls: 't-extreme', accent: '#F43F5E', glow: '#F59E0B' };
}

export function buildLocalizedShareUrl({ lang = 'en', brainAge = 28, token = '' }) {
    const safeLang = ['en', 'ko', 'ja', 'es', 'zh'].includes(lang) ? lang : 'en';
    const clampedAge = Math.max(18, Math.min(72, Math.round(Number(brainAge) || 28)));
    const suffix = token ? `?c=${encodeURIComponent(token)}` : '';
    return `${CANONICAL_BASE}/${safeLang}/${clampedAge}/${suffix}`;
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
        const res = await fetch(`${TELEMETRY_API_BASE}/api/stats`, {
            method: 'GET',
            signal: ctrl.signal,
            mode: 'cors',
        });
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

export function buildSnsIntent(platform, { text, url, lang = 'en' }) {
    const fullText = `${text}\n${url}`;
    const encText = encodeURIComponent(text);
    const encUrl = encodeURIComponent(url);
    const encFull = encodeURIComponent(fullText);

    switch (platform) {
        case 'x':
            return { mode: 'intent', url: `https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}` };
        case 'threads':
            return { mode: 'intent', url: `https://www.threads.net/intent/post?text=${encFull}` };
        case 'messenger':
            if (lang === 'ko' || lang === 'ja') {
                return { mode: 'intent', url: `https://line.me/R/msg/text/?${encFull}` };
            }
            return { mode: 'intent', url: `https://wa.me/?text=${encFull}` };
        case 'linkedin':
            return { mode: 'intent', url: `https://www.linkedin.com/feed/?shareActive=true&text=${encFull}` };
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
    await copyTextSilent(`${text}\n${url}`);
    if (typeof onCopied === 'function') onCopied();
    return 'copied';
}
