/**
 * Neuro20 v6.3 — Minimal UI Shell (i18n binding, Stage Progress, Visual Intro Briefings, Refresh-Rate Probe)
 */
import { median } from './science.js';
import { fmt, SUPPORTED_LANGS } from './i18n.js';
import { isSoundEnabled, startIntroDemo, stopIntroDemo } from './fx.js';
import { preloadKakaoSdk } from './telemetry.js';

const $ = (id) => document.getElementById(id);

export function measureRefreshRate(state) {
    const deltas = [];
    let prev = 0;
    const step = (now) => {
        if (prev > 0) deltas.push(now - prev);
        prev = now;
        if (deltas.length < 22) requestAnimationFrame(step);
        else {
            const stable = deltas.slice(2).filter((d) => d > 2 && d < 50);
            const med = median(stable);
            if (med > 0) {
                const hz = Math.round(1000 / med);
                if (hz >= 45 && hz <= 360) state.refreshHz = hz;
            }
        }
    };
    requestAnimationFrame(step);
}

export function updateStageBar(roundNum, pct) {
    const bar = $('stageBar');
    if (roundNum === 0) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    for (let i = 1; i <= 3; i++) {
        const fill = $(`sb${i}`).querySelector('.sb-fill');
        if (i < roundNum) fill.style.width = '100%';
        else if (i === roundNum) fill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
        else fill.style.width = '0%';
    }
}

export function showScreen(id) {
    if (id !== 'screenIntro') stopIntroDemo();
    for (const el of document.querySelectorAll('.screen')) {
        el.classList.toggle('active', el.id === id);
    }
    if (id === 'screenLanding' || id === 'screenResult') updateStageBar(0, 0);
}

export function showArenaPop(elId, text) {
    const el = $(elId);
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
}

export function createUiShell({ state, getT, getTargetColorName, updateR1TargetPin, getResultCtrl, getRoomCtrl }) {
    function applyTierBadge(el, tierKey) {
        const t = getT();
        el.className = `tier-tag t-${tierKey}`;
        el.textContent = (t.tiers && t.tiers[tierKey]) || tierKey.toUpperCase();
    }

    function renderLiveCounter() {
        const pill = $('liveCountPill');
        if (!state.globalStats || !Number.isFinite(state.globalStats.totalRuns) || state.globalStats.totalRuns < 1) {
            pill.classList.add('hidden');
            return;
        }
        $('liveCountText').textContent = fmt(getT().liveCountPill, { n: state.globalStats.totalRuns.toLocaleString() });
        pill.classList.remove('hidden');
    }

    function renderIntroContent(roundNum) {
        const t = getT();
        $('introKicker').textContent = fmt(t.introKicker, { n: roundNum });
        const goBtn = $('introGoBtn');
        const cName = getTargetColorName();
        startIntroDemo(roundNum, $('introVisual'), state.targetColor, { targetName: cName, goWord: t.r1Go });

        if (roundNum === 1) {
            $('introTitle').textContent = fmt(t.intro1Title, { color: cName });
            $('introSub').textContent = t.intro1Sub;
            goBtn.style.background = state.targetColor.hex;
            goBtn.style.color = state.targetColor.darkText ? '#05130D' : '#FFFFFF';
        } else if (roundNum === 2) {
            $('introTitle').textContent = t.intro2Title;
            $('introSub').textContent = t.intro2Sub;
            goBtn.style.background = '';
            goBtn.style.color = '';
        } else {
            $('introTitle').textContent = t.intro3Title;
            $('introSub').textContent = t.intro3Sub;
            goBtn.style.background = '';
            goBtn.style.color = '';
        }
        goBtn.textContent = t.roundStartBtn;
    }

    function renderLangBar() {
        const bar = $('langBar');
        bar.innerHTML = '';
        for (const code of SUPPORTED_LANGS) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `lang-btn${state.lang === code ? ' active' : ''}`;
            btn.textContent = code.toUpperCase();
            btn.addEventListener('click', () => {
                state.lang = code;
                state.cachedVideoKey = '';
                state.cachedVideoAsset = null;
                const resultCtrl = getResultCtrl();
                resultCtrl.ensureFallbackPreloaded(code);
                applyI18n();
                if ($('screenIntro').classList.contains('active')) renderIntroContent(state.pendingRound);
                else if ($('screenR1').classList.contains('active')) updateR1TargetPin();
                else if (state.lastResult && $('screenResult').classList.contains('active')) {
                    resultCtrl.renderResult(state.lastResult, { animate: true });
                }
            });
            bar.appendChild(btn);
        }
    }

    function applyI18n() {
        const t = getT();
        document.documentElement.lang = state.lang;
        for (const el of document.querySelectorAll('[data-i18n]')) {
            const key = el.getAttribute('data-i18n');
            if (t[key]) el.textContent = t[key];
        }

        const soundOn = isSoundEnabled();
        $('soundIconOn').classList.toggle('hidden', !soundOn);
        $('soundIconOff').classList.toggle('hidden', soundOn);
        $('soundToggle').setAttribute('aria-label', soundOn ? t.soundOn : t.soundOff);
        $('soundToggle').setAttribute('aria-pressed', String(soundOn));

        // Match 4th button styling & icon cleanly to locale: Kakao yellow for KO, mint Share for EN/JA/ES/ZH
        const isKo = state.lang === 'ko';
        const kakaoBtn = $('snsKakaoBtn');
        if (kakaoBtn) {
            kakaoBtn.classList.toggle('sns-btn-kakao', isKo);
            kakaoBtn.classList.toggle('sns-btn-accent', !isKo);
            kakaoBtn.setAttribute('aria-label', t.snsKakao);
            $('iconKakao').classList.toggle('hidden', !isKo);
            $('iconShare').classList.toggle('hidden', isKo);
        }
        if (isKo) preloadKakaoSdk();

        if (state.challenger) {
            const pillTxt = Number.isFinite(state.challenger.topPercent)
                ? fmt(t.challengerPillTop, { top: state.challenger.topPercent, age: state.challenger.brainAge })
                : fmt(t.challengerPill, { age: state.challenger.brainAge });
            $('challengerPillText').textContent = pillTxt;
            $('challengerPill').classList.remove('hidden');
        } else {
            $('challengerPill').classList.add('hidden');
        }

        const roomPill = $('roomPill');
        if (roomPill) {
            if (state.room) {
                roomPill.textContent = fmt(t.roomPill, { code: state.room.code, n: state.room.totalEntries || 0 });
                roomPill.classList.remove('hidden');
            } else {
                roomPill.classList.add('hidden');
            }
        }

        const dailyPill = $('dailyPill');
        if (dailyPill && state.dailyInfo) {
            dailyPill.textContent = fmt(t.dailyPill, { day: state.dailyInfo.dayNum });
            dailyPill.classList.toggle('hidden', Boolean(state.room));
        }

        renderLiveCounter();
        renderLangBar();
        if (typeof getRoomCtrl === 'function') {
            const rc = getRoomCtrl();
            rc?.renderLiveRaidPanel();
            if ($('screenResult')?.classList.contains('active')) rc?.renderRoomResultBox();
        }
    }

    return { applyTierBadge, renderLiveCounter, renderIntroContent, applyI18n };
}
