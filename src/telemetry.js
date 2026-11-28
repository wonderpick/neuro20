/**
 * Neuro20 v4.0 Global Anonymous Telemetry Client + 5-SNS One-Tap Direct Link Share
 * Zero PII, fail-open timeouts, and direct pre-filled share intents pointing back to ?c= duel links.
 */

export const TELEMETRY_API_BASE = 'https://neuro20-telemetry.apify-factory-rapidapi-gateway.workers.dev';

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

/**
 * Builds direct 1-tap SNS composer URLs with pre-filled duel text + clickable ?c= link.
 * Returns { mode: 'intent', url } or { mode: 'native' } for OS share sheet (KakaoTalk / DM / iMessage).
 */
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
            // Auto-optimize messaging giant by locale: LINE for KO/JA, WhatsApp for EN/ES/ZH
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
    // Mobile native share sheet passes clickable URL card directly to KakaoTalk / iMessage / DM
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
            await navigator.share({ title, text, url });
            return 'shared';
        } catch (err) {
            if (err && err.name === 'AbortError') return 'cancelled';
        }
    }
    // Desktop fallback: copy clean score + duel URL to clipboard
    const full = `${text}\n${url}`;
    try {
        await navigator.clipboard.writeText(full);
    } catch {
        const ta = document.createElement('textarea');
        ta.value = full;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    }
    if (typeof onCopied === 'function') onCopied();
    return 'copied';
}
