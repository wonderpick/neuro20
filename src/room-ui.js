/**
 * Neuro20 v8.0 — Group Ranking Room (?room=XXXX) & Streamer 16:9 Live Raid (?live=CODE) Controller
 * Powers group-chat FOMO leaderboards (1st crown -> last-place turtle) and desktop wide broadcast raids!
 */
import { fmt } from './i18n.js';
import { drawQrToCanvas } from './qr.js';
import {
    buildLocalizedOgImageUrl,
    buildRoomShareUrl,
    copyTextSilent,
    createRoomApi,
    fetchRoomApi,
    rematchRoomApi,
    shareViaKakao,
    submitRoomEntryApi,
    trackFunnelEvent,
} from './telemetry.js';

const NICK_KEY = 'neuro20_nick_v8';
const $ = (id) => document.getElementById(id);

function loadSavedNick() {
    try { return String(window.localStorage.getItem(NICK_KEY) || '').slice(0, 12); } catch { return ''; }
}
function saveNick(nick) {
    try { if (nick) window.localStorage.setItem(NICK_KEY, String(nick).slice(0, 12)); } catch {}
}

export function createRoomController({ state, getT, onRoomUpdated, onStartRematch, showToast }) {
    let pollTimer = null;

    function stopPolling() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    function getArchetypeLabel(key) {
        const t = getT();
        const a = t.archetypes && t.archetypes[key];
        return a ? a.name : '';
    }

    function renderEntriesList(listEl, room, maxRows = 12) {
        if (!listEl) return;
        const t = getT();
        const sep = t.ageSep || '';
        listEl.innerHTML = '';
        if (!room || !Array.isArray(room.entries) || room.entries.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'room-empty';
            empty.textContent = t.roomEmpty;
            listEl.appendChild(empty);
            return;
        }
        const rows = room.entries.slice(0, maxRows);
        const lastIdx = room.entries.length > 1 ? room.entries.length - 1 : -1;
        rows.forEach((e, idx) => {
            const row = document.createElement('div');
            const isFirst = idx === 0;
            const isLast = idx === lastIdx && room.entries.length >= 2;
            row.className = `room-row${isFirst ? ' is-first' : ''}${isLast ? ' is-last' : ''}`;
            const badge = isFirst ? '👑' : (isLast ? '🐢' : `#${e.rank}`);
            const archName = getArchetypeLabel(e.archetype);

            const left = document.createElement('span');
            left.className = 'room-row-left';
            const rk = document.createElement('b');
            rk.className = 'room-rank';
            rk.textContent = badge;
            const nm = document.createElement('span');
            nm.className = 'room-nick';
            nm.textContent = e.nickname;
            left.appendChild(rk);
            left.appendChild(nm);

            const right = document.createElement('span');
            right.className = 'room-row-right';
            const sc = document.createElement('strong');
            sc.textContent = `${e.brainAge}${sep}${t.ageUnit} · ${fmt(t.topBadge, { top: e.topPct })}`;
            const ar = document.createElement('small');
            ar.textContent = archName;
            right.appendChild(sc);
            right.appendChild(ar);

            row.appendChild(left);
            row.appendChild(right);
            listEl.appendChild(row);
        });
    }

    function renderLiveRaidPanel() {
        const panel = $('liveRaidPanel');
        if (!panel) return;
        const isWide = Boolean(state.liveHostMode && state.room);
        document.body.classList.toggle('live-wide', isWide);
        panel.classList.toggle('hidden', !isWide);
        if (!isWide) return;

        const t = getT();
        const r = state.room;
        $('liveRaidCode').textContent = r.code;
        $('liveRaidRound').textContent = fmt(t.liveRoundTag, { n: r.roundNum });
        $('liveRaidCount').textContent = fmt(t.roomCount, { n: r.totalEntries });
        $('liveRaidAvg').textContent = r.avgAge ? fmt(t.roomAvg, { age: r.avgAge }) : '';

        const inviteUrl = buildRoomShareUrl({ lang: state.lang, code: r.code, mode: 'live', src: 'live' });
        const qrCv = $('liveRaidQrCanvas');
        if (qrCv) {
            const ctx = qrCv.getContext('2d');
            if (ctx) {
                try { drawQrToCanvas(ctx, inviteUrl, 0, 0, qrCv.width, '#09090D', '#FFFFFF'); } catch {}
            }
        }
        renderEntriesList($('liveRaidList'), r, 10);
    }

    function renderRoomResultBox() {
        const box = $('roomResultBox');
        if (!box) return;
        const t = getT();
        const nickInput = $('roomNickInput');
        const joinNickInput = $('roomJoinNickInput');
        const savedNick = loadSavedNick();
        if (nickInput) {
            if (!nickInput.value) nickInput.value = savedNick;
            nickInput.placeholder = t.roomNickPlaceholder;
        }
        if (joinNickInput) {
            if (!joinNickInput.value) joinNickInput.value = savedNick;
            joinNickInput.placeholder = t.roomNickPlaceholder;
        }

        if (!state.room) {
            $('roomCreateView').classList.remove('hidden');
            $('roomBoardView').classList.add('hidden');
            $('roomCreateTitle').textContent = t.roomCreateTitle;
            $('roomCreateBtn').textContent = t.roomCreateBtn;
            return;
        }

        $('roomCreateView').classList.add('hidden');
        $('roomBoardView').classList.remove('hidden');
        $('roomBoardCode').textContent = `${state.room.mode === 'live' ? 'LIVE' : 'ROOM'} · ${state.room.code}`;
        $('roomBoardMeta').textContent = state.room.avgAge
            ? `${fmt(t.roomCount, { n: state.room.totalEntries })} · ${fmt(t.roomAvg, { age: state.room.avgAge })}`
            : fmt(t.roomCount, { n: state.room.totalEntries });
        $('roomJoinRow').classList.toggle('hidden', Boolean(state.roomSubmittedRound === state.room.roundNum));
        $('roomJoinBtn').textContent = t.roomJoinBtn;
        $('roomShareBtn').textContent = t.roomShareBtn;
        renderEntriesList($('roomBoardList'), state.room, 12);
    }

    function startPolling(code) {
        stopPolling();
        if (!code) return;
        pollTimer = setInterval(async () => {
            if (!state.room || state.room.code !== code) { stopPolling(); return; }
            const fresh = await fetchRoomApi(code);
            if (!fresh) return;
            state.room = fresh;
            state.activeSeed = fresh.seed;
            renderLiveRaidPanel();
            if ($('screenResult').classList.contains('active')) renderRoomResultBox();
        }, 2800);
    }

    async function loadRoomByCode(code, expectedMode = 'group') {
        const room = await fetchRoomApi(code);
        if (!room) return null;
        state.room = room;
        state.activeSeed = room.seed;
        state.roomSubmittedRound = 0;
        trackFunnelEvent('room_join', expectedMode === 'live' ? 'live' : 'room');
        if (typeof onRoomUpdated === 'function') onRoomUpdated();
        if (room.mode === 'live') startPolling(room.code);
        return room;
    }

    async function shareRoomInvite(room) {
        if (!room) return;
        const t = getT();
        const url = buildRoomShareUrl({ lang: state.lang, code: room.code, mode: room.mode, src: state.lang === 'ko' ? 'kakao' : 'room' });
        const topEntry = room.entries && room.entries[0];
        const ageForOg = topEntry ? topEntry.brainAge : (state.lastResult ? state.lastResult.brainAge : 28);
        const title = fmt(t.roomKakaoTitle, { code: room.code, n: Math.max(1, room.totalEntries) });
        const desc = topEntry
            ? fmt(t.roomKakaoDesc, { nick: topEntry.nickname, age: topEntry.brainAge, top: topEntry.topPct })
            : t.roomCreateTitle;

        trackFunnelEvent('share', room.mode === 'live' ? 'live' : 'room');
        if (state.lang === 'ko' && room.mode !== 'live') {
            const okKakao = await shareViaKakao({
                title,
                description: desc,
                imageUrl: buildLocalizedOgImageUrl({ lang: state.lang, brainAge: ageForOg }),
                linkUrl: url,
                buttonTitle: t.roomKakaoBtn,
            });
            if (okKakao) return;
        }
        const copied = await copyTextSilent(`${title}\n${desc}\n${url}`);
        if (copied && typeof showToast === 'function') showToast(t.copiedToast);
    }

    function buildEntryPayload(nickRaw) {
        const res = state.lastResult;
        if (!res) return null;
        const nick = String(nickRaw || '').trim().slice(0, 12) || (state.lang === 'ko' ? '익명' : 'Player');
        saveNick(nick);
        return {
            nickname: nick,
            brainAge: res.brainAge,
            topPct: res.topPercent,
            r1Lv: state.r1ClearedLevel,
            r2Lv: state.r2ClearedLevel,
            r3Lv: state.r3ClearedLevel,
            archetype: res.archetypeKey,
            roundNum: state.playRoundNum || (state.room ? state.room.roundNum : 1),
        };
    }

    function bindRoomListeners() {
        $('roomCreateBtn')?.addEventListener('click', async () => {
            const entry = buildEntryPayload($('roomNickInput')?.value);
            if (!entry) return;
            const room = await createRoomApi({ mode: 'group', hostName: entry.nickname, entry });
            if (!room) return;
            state.room = room;
            state.roomHostToken = room.hostToken || '';
            state.activeSeed = room.seed;
            state.roomSubmittedRound = room.roundNum;
            trackFunnelEvent('room_create', 'room');
            if (typeof onRoomUpdated === 'function') onRoomUpdated();
            renderRoomResultBox();
            await shareRoomInvite(room);
        });

        $('roomJoinBtn')?.addEventListener('click', async () => {
            if (!state.room) return;
            const entry = buildEntryPayload($('roomJoinNickInput')?.value || $('roomNickInput')?.value);
            if (!entry) return;
            const resp = await submitRoomEntryApi(state.room.code, entry);
            if (!resp) return;
            if (resp.roundChanged && resp.room) {
                state.room = resp.room;
                state.activeSeed = resp.room.seed;
                state.roomSubmittedRound = 0;
                renderRoomResultBox();
                renderLiveRaidPanel();
                if (typeof showToast === 'function') showToast(fmt(getT().liveRoundTag, { n: resp.room.roundNum }));
                return;
            }
            if (!resp.ok || !resp.room) return;
            state.room = resp.room;
            state.roomSubmittedRound = resp.room.roundNum;
            renderRoomResultBox();
            renderLiveRaidPanel();
            if (typeof showToast === 'function') showToast(getT().roomSavedToast);
        });

        $('roomShareBtn')?.addEventListener('click', () => shareRoomInvite(state.room));

        $('openLiveRaidBtn')?.addEventListener('click', async () => {
            if (state.liveHostMode && state.room) {
                state.liveHostMode = false;
                stopPolling();
                renderLiveRaidPanel();
                return;
            }
            const nick = loadSavedNick() || (state.lang === 'ko' ? '방장' : 'Host');
            const room = await createRoomApi({ mode: 'live', hostName: nick });
            if (!room) return;
            state.room = room;
            state.roomHostToken = room.hostToken || '';
            state.activeSeed = room.seed;
            state.liveHostMode = true;
            state.roomSubmittedRound = 0;
            trackFunnelEvent('room_create', 'live');
            renderLiveRaidPanel();
            startPolling(room.code);
            if (typeof onRoomUpdated === 'function') onRoomUpdated();
        });

        $('liveRaidCopyBtn')?.addEventListener('click', async () => {
            if (!state.room) return;
            const url = buildRoomShareUrl({ lang: state.lang, code: state.room.code, mode: 'live', src: 'live' });
            const ok = await copyTextSilent(url);
            if (ok && typeof showToast === 'function') showToast(getT().copiedToast);
        });

        $('liveRaidRematchBtn')?.addEventListener('click', async () => {
            if (!state.room) return;
            const updated = await rematchRoomApi(state.room.code, state.roomHostToken);
            if (!updated) return;
            state.room = updated;
            state.activeSeed = updated.seed;
            state.roomSubmittedRound = 0;
            renderLiveRaidPanel();
            if (typeof onStartRematch === 'function') onStartRematch();
        });
    }

    return {
        loadRoomByCode,
        renderRoomResultBox,
        renderLiveRaidPanel,
        bindRoomListeners,
        stopPolling,
    };
}
