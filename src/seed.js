/**
 * Neuro20 v8.0 — Deterministic Mulberry32 Seeded PRNG for Daily Global Challenges (#Day N),
 * Fair Same-Board 1:1 VS Duels, Group Ranking Rooms (?room=XXXX), and Streamer Live Raids (?live=CODE).
 */

const LAUNCH_EPOCH_UTC = Date.UTC(2026, 10, 28); // 2026-11-28 = Day #1

/** Hash any arbitrary string seed into a non-zero 32-bit unsigned integer */
export function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'neuro20');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 0x9e3779b9;
}

/** Deterministic Mulberry32 PRNG returning floats in [0, 1) */
export function createSeededRng(seedStr) {
    let s = hashSeed(seedStr);
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Returns today's KST/UTC-anchored Daily Challenge metadata (same global board for 24h) */
export function getDailySeedInfo(nowMs = Date.now()) {
    const kstMs = nowMs + 9 * 3600 * 1000;
    const d = new Date(kstMs);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const dayKey = `${yyyy}-${mm}-${dd}`;
    const todayMidnightUtc = Date.UTC(yyyy, d.getUTCMonth(), d.getUTCDate());
    const dayNum = Math.max(1, Math.floor((todayMidnightUtc - LAUNCH_EPOCH_UTC) / 86400000) + 1);
    return { dayKey, dayNum, seed: `daily-${dayKey}` };
}
