/**
 * Neuro20 v8.0 — Group Ranking Rooms (?room=XXXX), Streamer Live Raids (?live=XXXX),
 * and Zero-PII Viral K-Factor Funnel Telemetry handlers for Cloudflare Worker + D1.
 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_EVENTS = new Set(['landing', 'ref_landing', 'r1_start', 'submit', 'share', 'retry', 'room_create', 'room_join']);
const ALLOWED_SRC = new Set([
    'direct', 'solo', 'duel', 'group', 'room', 'live', 'r1_quick',
    'kakao', 'instagram', 'x', 'threads', 'line', 'wa', 'copy',
    'kakao_win', 'instagram_win', 'x_win', 'threads_win', 'line_win', 'wa_win', 'copy_win',
]);

function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
}

export function sanitizeNickname(raw, fallback = 'Player') {
    const cleaned = String(raw || '')
        .replace(/[<>"'`\r\n\t]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 12);
    return cleaned || fallback;
}

export function sanitizeRoomCode(raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    return code.length >= 4 ? code : '';
}

export function generateRoomCode(len = 4) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < len; i++) out += CODE_ALPHABET[arr[i] % CODE_ALPHABET.length];
    return out;
}

function generateSeedToken(prefix = 'rm') {
    const arr = new Uint8Array(4);
    crypto.getRandomValues(arr);
    const hex = Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}-${hex}`;
}

function generateHostToken() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function verifyHostToken(expected, provided) {
    if (typeof expected !== 'string' || typeof provided !== 'string') return false;
    if (expected.length < 16 || expected.length !== provided.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
    return diff === 0;
}

export function validateRoomEntryPayload(raw) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'INVALID_JSON' };
    const nickname = sanitizeNickname(raw.nickname, 'Player');
    const brainAge = Math.round(Number(raw.brainAge));
    const topPct = Math.round(Number(raw.topPct));
    const r1Lv = clamp(Math.round(Number(raw.r1Lv) || 0), 0, 15);
    const r2Lv = clamp(Math.round(Number(raw.r2Lv) || 0), 0, 15);
    const r3Lv = clamp(Math.round(Number(raw.r3Lv) || 0), 0, 15);
    const archetype = String(raw.archetype || 'balanced_tactician').replace(/[^a-z0-9_]/gi, '').slice(0, 28) || 'balanced_tactician';
    if (!Number.isFinite(brainAge) || brainAge < 18 || brainAge > 72) return { ok: false, error: 'INVALID_AGE' };
    if (!Number.isFinite(topPct) || topPct < 1 || topPct > 99) return { ok: false, error: 'INVALID_TOP' };
    return { ok: true, data: { nickname, brainAge, topPct, r1Lv, r2Lv, r3Lv, archetype } };
}

export function validateFunnelEvent(raw) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'INVALID_JSON' };
    const event = String(raw.event || '').trim().toLowerCase();
    const rawSrc = String(raw.src || 'direct').trim().toLowerCase();
    const src = ALLOWED_SRC.has(rawSrc) ? rawSrc : 'direct';
    if (!ALLOWED_EVENTS.has(event)) return { ok: false, error: 'INVALID_EVENT' };
    return { ok: true, data: { event, src } };
}

export async function fetchRoomState(env, code) {
    const room = await env.DB.prepare(
        'SELECT code, mode, seed, round_num, host_name, created_at FROM rooms WHERE code = ?',
    ).bind(code).first();
    if (!room) return null;

    const [entriesRes, statsRow] = await env.DB.batch([
        env.DB.prepare(
            `SELECT id, nickname, brain_age, top_pct, r1_lv, r2_lv, r3_lv, archetype, created_at
             FROM room_entries
             WHERE room_code = ? AND round_num = ?
             ORDER BY top_pct ASC, brain_age ASC, (r1_lv + r2_lv + r3_lv) DESC, id ASC
             LIMIT 50`,
        ).bind(room.code, room.round_num),
        env.DB.prepare(
            `SELECT COUNT(*) AS cnt, AVG(brain_age) AS avg_age, AVG(r1_lv) AS avg_r1, AVG(r2_lv) AS avg_r2, AVG(r3_lv) AS avg_r3
             FROM room_entries
             WHERE room_code = ? AND round_num = ?`,
        ).bind(room.code, room.round_num),
    ]);

    const entries = (entriesRes.results || []).map((e, idx) => ({
        rank: idx + 1,
        nickname: e.nickname,
        brainAge: Number(e.brain_age),
        topPct: Number(e.top_pct),
        r1Lv: Number(e.r1_lv),
        r2Lv: Number(e.r2_lv),
        r3Lv: Number(e.r3_lv),
        archetype: e.archetype,
    }));

    const st = statsRow.results?.[0] || {};
    const totalEntries = Number(st.cnt || entries.length);
    return {
        code: room.code,
        mode: room.mode,
        seed: room.seed,
        roundNum: Number(room.round_num),
        hostName: room.host_name || '',
        totalEntries,
        avgAge: totalEntries > 0 ? Number(Number(st.avg_age || 0).toFixed(1)) : null,
        avgLevels: totalEntries > 0 ? {
            r1: Number(Number(st.avg_r1 || 0).toFixed(1)),
            r2: Number(Number(st.avg_r2 || 0).toFixed(1)),
            r3: Number(Number(st.avg_r3 || 0).toFixed(1)),
        } : null,
        entries,
    };
}

export async function handleRoomAndFunnelRoutes(request, env, url, headers) {
    // 1. Fire-and-forget Zero-PII Funnel Event
    if (url.pathname === '/api/event' && request.method === 'POST') {
        try {
            const raw = await request.json();
            const parsed = validateFunnelEvent(raw);
            if (!parsed.ok) return new Response(JSON.stringify({ ok: false, error: parsed.error }), { status: 400, headers });
            const day = new Date().toISOString().slice(0, 10);
            await env.DB.prepare(
                'INSERT INTO funnel_daily (day, event, src, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, event, src) DO UPDATE SET count = count + 1',
            ).bind(day, parsed.data.event, parsed.data.src).run();
            return new Response(JSON.stringify({ ok: true }), { headers });
        } catch {
            return new Response(JSON.stringify({ ok: true, degraded: true }), { headers });
        }
    }

    // 2. Real-time Viral K-Factor Dashboard (last 7 days)
    if (url.pathname === '/api/k-stats' && request.method === 'GET') {
        try {
            const rows = await env.DB.prepare(
                "SELECT day, event, SUM(count) AS total FROM funnel_daily WHERE day >= date('now', '-7 days') GROUP BY day, event ORDER BY day DESC",
            ).all();
            const totals = {};
            for (const r of (rows.results || [])) {
                totals[r.event] = (totals[r.event] || 0) + Number(r.total || 0);
            }
            const landings = Math.max(1, totals.landing || 0);
            const submits = totals.submit || 0;
            const shares = totals.share || 0;
            const refLandings = totals.ref_landing || 0;
            const completionRate = Number((submits / landings).toFixed(3));
            const shareRate = submits > 0 ? Number((shares / submits).toFixed(3)) : 0;
            const refPerShare = shares > 0 ? Number((refLandings / shares).toFixed(2)) : 0;
            const estimatedK = Number((shareRate * refPerShare * completionRate).toFixed(3));
            return new Response(JSON.stringify({
                ok: true,
                windowDays: 7,
                totals,
                metrics: { completionRate, shareRate, refPerShare, estimatedK },
            }), { headers: { ...headers, 'Cache-Control': 'public, max-age=15' } });
        } catch {
            return new Response(JSON.stringify({ ok: false, degraded: true }), { headers });
        }
    }

    // 3. Create Room (Group Ranking or Streamer Live Raid)
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
        try {
            const body = await request.json();
            const mode = body?.mode === 'live' ? 'live' : 'group';
            const hostName = sanitizeNickname(body?.hostName || body?.entry?.nickname, mode === 'live' ? 'Host' : 'Player');
            const seed = generateSeedToken(mode);
            const nowIso = new Date().toISOString();

            let code = '';
            for (let attempt = 0; attempt < 5; attempt++) {
                const cand = generateRoomCode(mode === 'live' ? 4 : 5);
                const exists = await env.DB.prepare('SELECT code FROM rooms WHERE code = ?').bind(cand).first();
                if (!exists) { code = cand; break; }
            }
            if (!code) code = generateRoomCode(6);

            const hostToken = generateHostToken();
            await env.DB.prepare(
                'INSERT INTO rooms (code, mode, seed, round_num, host_name, host_token, created_at) VALUES (?, ?, ?, 1, ?, ?, ?)',
            ).bind(code, mode, seed, hostName, hostToken, nowIso).run();

            if (body?.entry) {
                const parsedEntry = validateRoomEntryPayload({ ...body.entry, nickname: body.entry.nickname || hostName });
                if (parsedEntry.ok) {
                    const e = parsedEntry.data;
                    await env.DB.prepare(
                        'INSERT INTO room_entries (room_code, round_num, nickname, brain_age, top_pct, r1_lv, r2_lv, r3_lv, archetype, created_at) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?)',
                    ).bind(code, e.nickname, e.brainAge, e.topPct, e.r1Lv, e.r2Lv, e.r3Lv, e.archetype, nowIso).run();
                }
            }
            const roomState = await fetchRoomState(env, code);
            return new Response(JSON.stringify({ ok: true, room: roomState, hostToken }), { headers });
        } catch {
            return new Response(JSON.stringify({ ok: false, error: 'ROOM_CREATE_FAILED' }), { status: 500, headers });
        }
    }

    // 4. Room Read / Entry / Live Rematch
    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})(?:\/(entry|rematch))?$/);
    if (roomMatch) {
        const code = sanitizeRoomCode(roomMatch[1]);
        const sub = roomMatch[2] || '';
        if (!code) return new Response(JSON.stringify({ ok: false, error: 'INVALID_CODE' }), { status: 400, headers });

        if (!sub && request.method === 'GET') {
            try {
                const room = await fetchRoomState(env, code);
                if (!room) return new Response(JSON.stringify({ ok: false, error: 'ROOM_NOT_FOUND' }), { status: 404, headers });
                return new Response(JSON.stringify({ ok: true, room }), {
                    headers: { ...headers, 'Cache-Control': 'public, max-age=2' },
                });
            } catch {
                return new Response(JSON.stringify({ ok: false, degraded: true }), { status: 200, headers });
            }
        }

        if (sub === 'entry' && request.method === 'POST') {
            try {
                const room = await env.DB.prepare('SELECT code, round_num FROM rooms WHERE code = ?').bind(code).first();
                if (!room) return new Response(JSON.stringify({ ok: false, error: 'ROOM_NOT_FOUND' }), { status: 404, headers });
                const raw = await request.json();
                const reqRound = raw && raw.roundNum != null ? Math.round(Number(raw.roundNum)) : null;
                if (reqRound !== null && (!Number.isFinite(reqRound) || reqRound !== Number(room.round_num))) {
                    const current = await fetchRoomState(env, code);
                    return new Response(JSON.stringify({ ok: false, error: 'ROUND_CHANGED', room: current }), { status: 409, headers });
                }
                const parsed = validateRoomEntryPayload(raw);
                if (!parsed.ok) return new Response(JSON.stringify({ ok: false, error: parsed.error }), { status: 400, headers });
                const e = parsed.data;
                await env.DB.prepare(
                    'INSERT INTO room_entries (room_code, round_num, nickname, brain_age, top_pct, r1_lv, r2_lv, r3_lv, archetype, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                ).bind(code, room.round_num, e.nickname, e.brainAge, e.topPct, e.r1Lv, e.r2Lv, e.r3Lv, e.archetype, new Date().toISOString()).run();
                const updated = await fetchRoomState(env, code);
                return new Response(JSON.stringify({ ok: true, room: updated }), { headers });
            } catch {
                return new Response(JSON.stringify({ ok: false, error: 'ENTRY_FAILED' }), { status: 500, headers });
            }
        }

        if (sub === 'rematch' && request.method === 'POST') {
            try {
                const room = await env.DB.prepare('SELECT code, mode, round_num, host_token FROM rooms WHERE code = ?').bind(code).first();
                if (!room) return new Response(JSON.stringify({ ok: false, error: 'ROOM_NOT_FOUND' }), { status: 404, headers });
                let body = {};
                try { body = await request.json(); } catch {}
                if (!verifyHostToken(room.host_token || '', String(body?.hostToken || ''))) {
                    return new Response(JSON.stringify({ ok: false, error: 'HOST_AUTH_REQUIRED' }), { status: 403, headers });
                }
                const nextRound = Number(room.round_num || 1) + 1;
                const nextSeed = generateSeedToken(room.mode || 'live');
                await env.DB.prepare(
                    'UPDATE rooms SET round_num = ?, seed = ? WHERE code = ?',
                ).bind(nextRound, nextSeed, code).run();
                const updated = await fetchRoomState(env, code);
                return new Response(JSON.stringify({ ok: true, room: updated }), { headers });
            } catch {
                return new Response(JSON.stringify({ ok: false, error: 'REMATCH_FAILED' }), { status: 500, headers });
            }
        }
    }

    return null;
}
