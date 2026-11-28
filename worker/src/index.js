/**
 * Neuro20 Global Anonymous Telemetry & Live Ranking Worker (Cloudflare Worker + D1)
 * - Zero PII (no IP, email, fingerprint, or account ever stored)
 * - O(1) Histogram bucket ranking across PC / Mobile / Global / Country
 * - Bayesian Hybrid Auto-Balancing Engine:
 *     N < 500      -> 'scientific_prior' (transparently shows 100K Monte-Carlo prior + exact run #)
 *     500..9,999   -> 'hybrid_live' (smoothly blends empirical real-user percentile with prior)
 *     N >= 10,000  -> 'empirical_live' (100% live real-user percentile!)
 * - Fail-open on quota burst so frontend never breaks during mega-viral surges.
 */

import { handleRoomAndFunnelRoutes, sanitizeNickname, validateFunnelEvent, validateRoomEntryPayload, verifyHostToken } from './rooms.js';
export { sanitizeNickname, validateFunnelEvent, validateRoomEntryPayload, verifyHostToken };

const ALLOWED_LANGS = new Set(['en', 'ko', 'ja', 'es', 'zh']);
const ALLOWED_DEVICES = new Set(['pc', 'mobile']);
const ALLOWED_COLORS = new Set(['emerald', 'coral', 'blue', 'violet', 'amber', 'pink']);

export const HYBRID_START_N = 500;
export const EMPIRICAL_FULL_N = 10_000;

function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
}

export function isAllowedOrigin(origin) {
    if (!origin) return false;
    try {
        const u = new URL(origin);
        if (u.protocol === 'https:' && u.hostname === 'wonderpick.github.io') return true;
        if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return true;
        return false;
    } catch {
        return false;
    }
}

function corsHeaders(origin) {
    const allowed = isAllowedOrigin(origin) ? origin : 'https://wonderpick.github.io';
    return {
        'Access-Control-Allow-Origin': allowed,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Vary': 'Origin',
        'Content-Type': 'application/json; charset=utf-8',
    };
}

export function validateRunPayload(raw) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'INVALID_JSON' };
    const rtMs = Math.round(Number(raw.rtMs));
    const bestDeltaE = Number(Number(raw.bestDeltaE).toFixed(1));
    const memorySpan = Math.round(Number(raw.memorySpan));
    const brainAge = Math.round(Number(raw.brainAge));
    const priorTopPct = Math.round(Number(raw.priorTopPct));
    const refreshHz = Math.round(Number(raw.refreshHz || 60));
    const device = String(raw.device || '').toLowerCase();
    const lang = String(raw.lang || 'en').toLowerCase().slice(0, 2);
    const targetColor = String(raw.targetColor || 'emerald').toLowerCase();

    if (!Number.isFinite(rtMs) || rtMs < 100 || rtMs > 1400) return { ok: false, error: 'INVALID_RT' };
    if (!Number.isFinite(bestDeltaE) || bestDeltaE < 0.8 || bestDeltaE > 20.0) return { ok: false, error: 'INVALID_DE' };
    if (!Number.isFinite(memorySpan) || memorySpan < 0 || memorySpan > 17) return { ok: false, error: 'INVALID_MEM' };
    if (!Number.isFinite(brainAge) || brainAge < 18 || brainAge > 72) return { ok: false, error: 'INVALID_AGE' };
    if (!Number.isFinite(priorTopPct) || priorTopPct < 1 || priorTopPct > 99) return { ok: false, error: 'INVALID_PRIOR' };
    if (!Number.isFinite(refreshHz) || refreshHz < 45 || refreshHz > 360) return { ok: false, error: 'INVALID_HZ' };
    if (!ALLOWED_DEVICES.has(device)) return { ok: false, error: 'INVALID_DEVICE' };
    if (!ALLOWED_LANGS.has(lang)) return { ok: false, error: 'INVALID_LANG' };
    if (!ALLOWED_COLORS.has(targetColor)) return { ok: false, error: 'INVALID_COLOR' };

    return {
        ok: true,
        data: { rtMs, bestDeltaE, memorySpan, brainAge, priorTopPct, refreshHz, device, lang, targetColor },
    };
}

export function computeHazenTopPct(betterCount, totalCount) {
    const safeTotal = Math.max(1, Number(totalCount) || 1);
    const safeBetter = Math.max(0, Math.min(safeTotal - 1, Number(betterCount) || 0));
    return Number(clamp(((safeBetter + 0.5) / safeTotal) * 100, 0.1, 99.9).toFixed(1));
}

export function computeHybridCalibration({ totalRuns, empiricalTopPct, priorTopPct }) {
    const safeEmp = clamp(Number(empiricalTopPct) || priorTopPct, 1, 99);
    const safePrior = clamp(Number(priorTopPct) || 50, 1, 99);
    const progressPct = Number(clamp((totalRuns / EMPIRICAL_FULL_N) * 100, 0, 100).toFixed(1));

    if (totalRuns < HYBRID_START_N) {
        return {
            mode: 'scientific_prior',
            empiricalWeight: 0,
            blendedTopPct: Math.round(safePrior),
            progressPct,
            targetN: EMPIRICAL_FULL_N,
        };
    }
    if (totalRuns < EMPIRICAL_FULL_N) {
        const w = clamp((totalRuns - HYBRID_START_N) / (EMPIRICAL_FULL_N - HYBRID_START_N), 0, 1);
        const blended = Math.round(clamp(safePrior * (1 - w) + safeEmp * w, 1, 99));
        return {
            mode: 'hybrid_live',
            empiricalWeight: Number(w.toFixed(3)),
            blendedTopPct: blended,
            progressPct,
            targetN: EMPIRICAL_FULL_N,
        };
    }
    return {
        mode: 'empirical_live',
        empiricalWeight: 1,
        blendedTopPct: Math.round(safeEmp),
        progressPct: 100,
        targetN: EMPIRICAL_FULL_N,
    };
}

function rtBucket(ms) {
    return clamp(Math.round(ms / 10) * 10, 100, 1400);
}

function deBucket(de) {
    return clamp(Math.round(de * 10), 8, 200);
}

async function checkRateLimit(request) {
    try {
        const ip = request.headers.get('CF-Connecting-IP') || 'anon';
        const windowKey = Math.floor(Date.now() / 300_000); // 5-minute rolling bucket
        const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}:${windowKey}`));
        const hex = Array.from(new Uint8Array(hashBuf)).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
        const cacheUrl = new URL(`https://rate.neuro20.internal/${hex}`);
        const cache = caches.default;
        const cached = await cache.match(cacheUrl);
        const count = cached ? Number(await cached.text()) : 0;
        // Relaxed for university/office NAT Wi-Fi (120 runs per 5-minute window per IP)
        if (count >= 120) return false;
        await cache.put(
            cacheUrl,
            new Response(String(count + 1), { headers: { 'Cache-Control': 'max-age=300' } }),
        );
        return true;
    } catch {
        return true;
    }
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') || '';
        const headers = corsHeaders(origin);
        const url = new URL(request.url);

        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers });
        }

        if (url.pathname === '/api/health') {
            return new Response(JSON.stringify({ ok: true, service: 'neuro20-telemetry', version: '8.0' }), { headers });
        }

        // v8.0 Group Ranking Rooms, Streamer Live Raids & Funnel K-Factor Routes
        if (url.pathname === '/api/event' || url.pathname === '/api/k-stats' || url.pathname.startsWith('/api/rooms')) {
            if (request.method === 'POST') {
                if (origin && !isAllowedOrigin(origin)) {
                    return new Response(JSON.stringify({ ok: false, error: 'ORIGIN_BLOCKED' }), { status: 403, headers });
                }
                const allowed = await checkRateLimit(request);
                if (!allowed) {
                    return new Response(JSON.stringify({ ok: false, error: 'RATE_LIMITED' }), { status: 429, headers });
                }
            }
            const roomRes = await handleRoomAndFunnelRoutes(request, env, url, headers);
            if (roomRes) return roomRes;
        }

        if (url.pathname === '/api/stats' && request.method === 'GET') {
            try {
                const row = await env.DB.prepare(
                    'SELECT total_runs, pc_runs, mobile_runs, age_sum, pc_age_sum, mobile_age_sum FROM global_counters WHERE id = 1',
                ).first();
                const topCountriesRes = await env.DB.prepare(
                    'SELECT country, runs, age_sum FROM country_stats ORDER BY runs DESC LIMIT 8',
                ).all();

                const totalRuns = Number(row?.total_runs || 0);
                const pcRuns = Number(row?.pc_runs || 0);
                const mobileRuns = Number(row?.mobile_runs || 0);
                const cal = computeHybridCalibration({ totalRuns, empiricalTopPct: 50, priorTopPct: 50 });

                return new Response(
                    JSON.stringify({
                        ok: true,
                        totalRuns,
                        pcRuns,
                        mobileRuns,
                        avgAge: totalRuns > 0 ? Number((row.age_sum / totalRuns).toFixed(1)) : null,
                        pcAvgAge: pcRuns > 0 ? Number((row.pc_age_sum / pcRuns).toFixed(1)) : null,
                        mobileAvgAge: mobileRuns > 0 ? Number((row.mobile_age_sum / mobileRuns).toFixed(1)) : null,
                        calibrationMode: cal.mode,
                        calibrationProgressPct: cal.progressPct,
                        targetN: cal.targetN,
                        topCountries: (topCountriesRes.results || []).map((c) => ({
                            code: c.country,
                            runs: Number(c.runs),
                            avgAge: c.runs > 0 ? Number((c.age_sum / c.runs).toFixed(1)) : null,
                        })),
                    }),
                    { headers: { ...headers, 'Cache-Control': 'public, max-age=15' } },
                );
            } catch {
                return new Response(JSON.stringify({ ok: false, degraded: true, totalRuns: 0 }), { status: 200, headers });
            }
        }

        if (url.pathname === '/api/submit' && request.method === 'POST') {
            if (origin && !isAllowedOrigin(origin)) {
                return new Response(JSON.stringify({ ok: false, error: 'ORIGIN_BLOCKED' }), { status: 403, headers });
            }
            const allowed = await checkRateLimit(request);
            if (!allowed) {
                return new Response(JSON.stringify({ ok: false, error: 'RATE_LIMITED' }), { status: 429, headers });
            }

            let rawBody = null;
            try {
                rawBody = await request.json();
            } catch {
                return new Response(JSON.stringify({ ok: false, error: 'BAD_JSON' }), { status: 400, headers });
            }

            const parsed = validateRunPayload(rawBody);
            if (!parsed.ok) {
                return new Response(JSON.stringify({ ok: false, error: parsed.error }), { status: 400, headers });
            }

            const d = parsed.data;
            const country = String(request.cf?.country || 'ZZ').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2) || 'ZZ';
            const nowIso = new Date().toISOString();
            const rtB = rtBucket(d.rtMs);
            const deB = deBucket(d.bestDeltaE);

            try {
                const isPc = d.device === 'pc' ? 1 : 0;
                const isMob = d.device === 'mobile' ? 1 : 0;

                const upsertHist = (dev, metric, bucket) =>
                    env.DB.prepare(
                        'INSERT INTO score_histograms (device, metric, bucket, count) VALUES (?, ?, ?, 1) ON CONFLICT(device, metric, bucket) DO UPDATE SET count = count + 1',
                    ).bind(dev, metric, bucket);

                // Atomic batch: update global counters, country stats, O(1) histograms, and raw anonymous log
                await env.DB.batch([
                    env.DB.prepare(
                        `UPDATE global_counters
                         SET total_runs = total_runs + 1,
                             pc_runs = pc_runs + ?,
                             mobile_runs = mobile_runs + ?,
                             age_sum = age_sum + ?,
                             pc_age_sum = pc_age_sum + ?,
                             mobile_age_sum = mobile_age_sum + ?
                         WHERE id = 1`,
                    ).bind(isPc, isMob, d.brainAge, isPc ? d.brainAge : 0, isMob ? d.brainAge : 0),
                    env.DB.prepare(
                        'INSERT INTO country_stats (country, runs, age_sum) VALUES (?, 1, ?) ON CONFLICT(country) DO UPDATE SET runs = runs + 1, age_sum = age_sum + ?',
                    ).bind(country, d.brainAge, d.brainAge),
                    upsertHist('all', 'top', d.priorTopPct),
                    upsertHist(d.device, 'top', d.priorTopPct),
                    upsertHist('all', 'age', d.brainAge),
                    upsertHist('all', 'rt', rtB),
                    upsertHist(d.device, 'rt', rtB),
                    upsertHist('all', 'de', deB),
                    upsertHist('all', 'mem', d.memorySpan),
                    env.DB.prepare(
                        'INSERT INTO run_logs (device, country, lang, refresh_hz, target_color, rt_ms, best_de, mem_span, brain_age, prior_top_pct, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    ).bind(d.device, country, d.lang, d.refreshHz, d.targetColor, d.rtMs, d.bestDeltaE, d.memorySpan, d.brainAge, d.priorTopPct, nowIso),
                ]);

                // Query exact live ranks in O(1) over compact bucket rows
                const [counters, countryRow, betterGlobal, betterDevice, betterRt, betterDe, betterMem] = await env.DB.batch([
                    env.DB.prepare('SELECT total_runs, pc_runs, mobile_runs, age_sum, pc_age_sum, mobile_age_sum FROM global_counters WHERE id = 1'),
                    env.DB.prepare('SELECT country, runs, age_sum FROM country_stats WHERE country = ?').bind(country),
                    env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS c FROM score_histograms WHERE device = 'all' AND metric = 'top' AND bucket < ?").bind(d.priorTopPct),
                    env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS c FROM score_histograms WHERE device = ? AND metric = 'top' AND bucket < ?").bind(d.device, d.priorTopPct),
                    env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS c FROM score_histograms WHERE device = 'all' AND metric = 'rt' AND bucket < ?").bind(rtB),
                    env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS c FROM score_histograms WHERE device = 'all' AND metric = 'de' AND bucket < ?").bind(deB),
                    env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS c FROM score_histograms WHERE device = 'all' AND metric = 'mem' AND bucket > ?").bind(d.memorySpan),
                ]);

                const cRow = counters.results?.[0] || { total_runs: 1, pc_runs: isPc, mobile_runs: isMob, age_sum: d.brainAge, pc_age_sum: 0, mobile_age_sum: 0 };
                const totalRuns = Math.max(1, Number(cRow.total_runs || 1));
                const pcRuns = Number(cRow.pc_runs || 0);
                const mobileRuns = Number(cRow.mobile_runs || 0);
                const deviceRuns = Math.max(1, d.device === 'pc' ? pcRuns : mobileRuns);

                const globalBetter = Number(betterGlobal.results?.[0]?.c || 0);
                const deviceBetter = Number(betterDevice.results?.[0]?.c || 0);
                const globalRank = globalBetter + 1;
                const deviceRank = deviceBetter + 1;

                const globalEmpTopPct = computeHazenTopPct(globalBetter, totalRuns);
                const deviceEmpTopPct = computeHazenTopPct(deviceBetter, deviceRuns);
                const cal = computeHybridCalibration({
                    totalRuns,
                    empiricalTopPct: globalEmpTopPct,
                    priorTopPct: d.priorTopPct,
                });

                const ctry = countryRow.results?.[0] || { country, runs: 1, age_sum: d.brainAge };
                const rtEmpTop = computeHazenTopPct(Number(betterRt.results?.[0]?.c || 0), totalRuns);
                const deEmpTop = computeHazenTopPct(Number(betterDe.results?.[0]?.c || 0), totalRuns);
                const memEmpTop = computeHazenTopPct(Number(betterMem.results?.[0]?.c || 0), totalRuns);

                return new Response(
                    JSON.stringify({
                        ok: true,
                        totalRuns,
                        device: d.device,
                        deviceRuns,
                        globalRank,
                        deviceRank,
                        globalEmpTopPct,
                        deviceEmpTopPct,
                        blendedTopPct: cal.blendedTopPct,
                        calibrationMode: cal.mode,
                        empiricalWeight: cal.empiricalWeight,
                        calibrationProgressPct: cal.progressPct,
                        targetN: cal.targetN,
                        globalAvgAge: Number((cRow.age_sum / totalRuns).toFixed(1)),
                        deviceComparison: {
                            pcRuns,
                            mobileRuns,
                            pcAvgAge: pcRuns > 0 ? Number((cRow.pc_age_sum / pcRuns).toFixed(1)) : null,
                            mobileAvgAge: mobileRuns > 0 ? Number((cRow.mobile_age_sum / mobileRuns).toFixed(1)) : null,
                        },
                        countryStat: {
                            code: country,
                            runs: Number(ctry.runs || 1),
                            avgAge: Number(((ctry.age_sum || d.brainAge) / Math.max(1, ctry.runs || 1)).toFixed(1)),
                        },
                        domainEmpirical: {
                            rtTopPct: rtEmpTop,
                            deTopPct: deEmpTop,
                            memTopPct: memEmpTop,
                        },
                    }),
                    { headers },
                );
            } catch {
                // Fail-open so mega-viral D1 quota bursts NEVER break the client game
                return new Response(JSON.stringify({ ok: true, degraded: true }), { status: 200, headers });
            }
        }

        return new Response(JSON.stringify({ ok: false, error: 'NOT_FOUND' }), { status: 404, headers });
    },
};
