/**
 * Neuro20 v6.1 — 1-Shot Explosive Reveal Result Card + Zero-Download 5-Button SNS Dock
 * - Strict System-vs-User separation: ZERO internal status badges ("LIVE FX", "영상 준비됨", "ANALYZING...").
 * - Plays the explosive reveal animation ONCE cleanly and stops gracefully on the finished glowing card.
 * - ZERO file downloads anywhere (never dumps files to disk or forces manual user attachment!).
 * - Exact 5-button dock: X · Threads · LINE/WhatsApp · Kakao/Share (SDK + mobile auto-MP4 OS share) · Copy Link.
 * - Private 1:1 Friend Victory Reply stays strictly inside #vsBattleCard (NEVER leaks into public SNS!).
 */
import { computeReflexReactionMs, encodeChallenge, evaluatePerformance } from './science.js';
import { fmt } from './i18n.js';
import { fireConfetti, playRevealFanfare } from './fx.js';
import {
    preloadFallbackVideo,
    recordShareVideo,
    shareVideoNatively,
} from './share-video.js';
import {
    buildEmojiMeter,
    buildLocalizedOgImageUrl,
    buildLocalizedShareUrl,
    copyTextSilent,
    preloadKakaoSdk,
    shareViaKakao,
    submitAnonymousRun,
    trackFunnelEvent,
    triggerSnsShare,
} from './telemetry.js';

const BEST_STORAGE_KEY = 'neuro20_best_age_v6';
const $ = (id) => document.getElementById(id);

function loadPersonalBest() {
    try {
        const raw = Number(window.localStorage.getItem(BEST_STORAGE_KEY));
        return Number.isFinite(raw) && raw >= 18 && raw <= 75 ? raw : null;
    } catch {
        return null;
    }
}

function savePersonalBest(age) {
    try {
        const prev = loadPersonalBest();
        if (prev === null || age < prev) {
            window.localStorage.setItem(BEST_STORAGE_KEY, String(age));
            return prev !== null;
        }
    } catch {}
    return false;
}

export function createResultController({ state, getT, showScreen, clearTimers, renderLiveCounter, getRoomCtrl }) {
    const fallbackVideoCache = new Map();
    let winPromptTimer = null;

    function clearWinPromptTimer() {
        if (winPromptTimer) {
            clearTimeout(winPromptTimer);
            winPromptTimer = null;
        }
        const promptEl = $('vsWinPrompt');
        if (promptEl) promptEl.classList.add('hidden');
    }

    function ensureFallbackPreloaded(lang) {
        if (fallbackVideoCache.has(lang)) return fallbackVideoCache.get(lang);
        const p = preloadFallbackVideo(lang).then((asset) => {
            if (asset) state.fallbackVideoByLang[lang] = asset;
            return asset;
        });
        fallbackVideoCache.set(lang, p);
        return p;
    }

    function getEffectiveTop(res) {
        if (state.liveRunStats && state.liveRunStats.calibrationMode !== 'scientific_prior' && Number.isFinite(state.liveRunStats.blendedTopPct)) {
            return state.liveRunStats.blendedTopPct;
        }
        return res.topPercent;
    }

    function getLiveRankLine() {
        const live = state.liveRunStats;
        if (!live || !Number.isFinite(live.totalRuns) || live.totalRuns < 5) return '';
        return fmt(getT().rankLineLive, {
            rank: live.globalRank.toLocaleString(),
            total: live.totalRuns.toLocaleString(),
        });
    }

    function getVsOutcome(res) {
        if (!state.challenger) return null;
        const ch = state.challenger;
        const theirEval = evaluatePerformance({
            reactionMs: ch.reactionMs,
            bestDeltaE: ch.bestDeltaE,
            memorySpan: ch.memorySpan,
            memoryLevel: Number.isFinite(ch.r3Lv) ? ch.r3Lv : null,
            refreshHz: 60,
        });
        const myTop = getEffectiveTop(res);
        const theirTop = Number.isFinite(ch.topPercent) ? ch.topPercent : theirEval.topPercent;
        const mine = res.brainAge;
        const theirs = ch.brainAge;
        const diff = Math.abs(theirs - mine);
        let roundWins = 0;
        if (res.scores.reaction > theirEval.scores.reaction) roundWins++;
        if (res.scores.color > theirEval.scores.color) roundWins++;
        if (res.scores.memory > theirEval.scores.memory) roundWins++;

        let kind = 'tie';
        if (myTop < theirTop) kind = 'win';
        else if (myTop > theirTop) kind = 'lose';
        else if (mine < theirs) kind = 'win';
        else if (mine > theirs) kind = 'lose';
        else if (roundWins >= 2) kind = 'win';
        else if (roundWins === 0) kind = 'lose';

        return {
            kind,
            mine,
            theirs,
            diff,
            myTop,
            theirTop,
            roundWins,
            myScores: res.scores,
            theirScores: theirEval.scores,
            myLvs: { r1: state.r1ClearedLevel, r2: state.r2ClearedLevel, r3: state.r3ClearedLevel },
            theirLvs: { r1: ch.r1Lv || 0, r2: ch.r2Lv || 0, r3: ch.r3Lv || 0 },
        };
    }

    function getDuelUrl(res, src = '') {
        const effRes = { ...res, topPercent: getEffectiveTop(res) };
        return buildLocalizedShareUrl({
            lang: state.lang,
            brainAge: res.brainAge,
            token: encodeChallenge(effRes, {
                r1Lv: state.r1ClearedLevel,
                r2Lv: state.r2ClearedLevel,
                r3Lv: state.r3ClearedLevel,
            }),
            src,
        });
    }

    function resolveReturnChannel() {
        const src = state.challengerSrc || '';
        if (['kakao', 'instagram', 'x', 'threads', 'line', 'wa'].includes(src)) return src;
        return state.lang === 'ko' ? 'kakao' : 'copy';
    }

    function captureLiveCardImageFile() {
        try {
            const cv = $('liveReelCanvas');
            if (!cv || typeof cv.toDataURL !== 'function') return null;
            const dataUrl = cv.toDataURL('image/png');
            const parts = dataUrl.split(',');
            if (parts.length < 2) return null;
            const bin = atob(parts[1]);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const age = state.lastResult ? state.lastResult.brainAge : 25;
            return new File([bytes], `neuro20-${state.lang}-${age}.png`, { type: 'image/png' });
        } catch {
            return null;
        }
    }

    async function shareToInstagram({ title, text, url, toastMsg }) {
        // Silently copy challenge text + URL so Story Link Sticker / DM paste is 1 tap!
        await copyTextSilent(`${text}\n${url}`);

        // On mobile (iOS Safari / Android Chrome), open native OS Share Sheet with our exact 4:5 card PNG or MP4 attached!
        const videoAsset = state.cachedVideoAsset && state.cachedVideoAsset.blob ? state.cachedVideoAsset : null;
        if (videoAsset) {
            const out = await shareVideoNatively(videoAsset, { title, text, url });
            if (out === 'shared' || out === 'cancelled') return;
        }
        const imgFile = captureLiveCardImageFile();
        if (imgFile && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                if (!navigator.canShare || navigator.canShare({ files: [imgFile] })) {
                    await navigator.share({ title, text: `${text}\n${url}`, files: [imgFile] });
                    return;
                }
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }
        // Desktop / unsupported browser fallback: link already copied + open Instagram cleanly
        showToast(toastMsg);
        window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
    }

    function getArchetypeName(res) {
        const t = getT();
        const arch = (t.archetypes && t.archetypes[res.archetypeKey]) || t.archetypes.balanced_tactician;
        return arch ? arch.name : '';
    }

    /**
     * Public SNS copy: Front-loads "Top N% · Viral Archetype" bragging hook + 3-round levels!
     */
    function buildPublicShareBody(res) {
        const t = getT();
        const effTop = getEffectiveTop(res);
        return [
            fmt(t.shareLine1, { age: res.brainAge, top: effTop, arch: getArchetypeName(res) }),
            fmt(t.shareLine2, { r1: state.r1ClearedLevel, r2: state.r2ClearedLevel, r3: state.r3ClearedLevel }),
        ].join('\n');
    }

    function showToast(msg) {
        const toast = $('toastMsg');
        toast.textContent = msg;
        toast.classList.remove('hidden');
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(() => {
            state.toastTimer = null;
            toast.classList.add('hidden');
        }, 2400);
    }

    function cancelBackgroundVideo() {
        clearWinPromptTimer();
        state.lastCompletedVideoJob = null;
        if (state.videoJob) {
            state.videoJob.cancel();
            state.videoJob = null;
        }
    }

    /**
     * Plays the dramatic explosive reveal (personal OR full-screen VS Battle comparison!)
     * ONCE directly onto #liveReelCanvas and rests cleanly on the finished glowing card.
     */
    function runOneShotExplosiveReveal(res, vs = null) {
        cancelBackgroundVideo();
        ensureFallbackPreloaded(state.lang);

        const recCanvas = $('bgRecCanvas');
        const liveCanvas = $('liveReelCanvas');
        const effRes = { ...res, topPercent: getEffectiveTop(res) };
        const duelUrl = getDuelUrl(res, state.lang === 'ko' ? 'kakao' : 'copy');
        const cardTag = state.room
            ? `${state.room.mode === 'live' ? 'LIVE' : 'ROOM'} ${state.room.code}`
            : (state.dailyInfo ? `#Day ${state.dailyInfo.dayNum}` : '');
        const cacheKey = `${state.lang}:${effRes.brainAge}:${effRes.topPercent}:${state.r1ClearedLevel}:${state.r2ClearedLevel}:${state.r3ClearedLevel}:${vs ? vs.kind : 'solo'}`;

        const job = recordShareVideo({
            canvasEl: recCanvas,
            mirrorCanvasEl: liveCanvas,
            result: effRes,
            vs,
            lang: state.lang,
            duelUrl,
            r1Lv: state.r1ClearedLevel,
            colorLv: state.r2ClearedLevel,
            memLv: state.r3ClearedLevel,
            liveRankLine: getLiveRankLine(),
            cardTag,
        });
        state.videoJob = job;
        state.lastCompletedVideoJob = job;

        job.promise.then((asset) => {
            if (state.videoJob !== job) return;
            state.videoJob = null;
            if (asset && asset.blob) {
                state.cachedVideoKey = cacheKey;
                state.cachedVideoAsset = asset;
            }
        });
    }

    function getBestReadyVideoAsset() {
        if (state.cachedVideoAsset && state.cachedVideoAsset.blob) return state.cachedVideoAsset;
        if (state.fallbackVideoByLang[state.lang]) return state.fallbackVideoByLang[state.lang];
        return null;
    }

    function renderResult(res) {
        const t = getT();
        const vs = getVsOutcome(res);
        // Full-screen VS Battle Canvas replaces the old compact top strip so there's ZERO duplicate clutter!
        $('vsBattleCard').className = 'vs-card hidden';
        $('vsReplyBtn').classList.add('hidden');

        const retryBtn = $('retryBtn');
        if (vs && vs.kind === 'lose') {
            retryBtn.textContent = t.vsRetryWinBtn;
            retryBtn.classList.add('btn-rematch');
        } else {
            retryBtn.textContent = t.btnRetry;
            retryBtn.classList.remove('btn-rematch');
        }

        $('methodBody').textContent = t.methodBody;
        runOneShotExplosiveReveal(res, vs);
        if (typeof getRoomCtrl === 'function') getRoomCtrl()?.renderRoomResultBox();

        // 1.5s after victory slam lands, ask once if player wants to send victory back to the exact same community!
        if (vs && vs.kind === 'win') {
            const retChannel = resolveReturnChannel();
            const channelName = (t.channelNames && t.channelNames[retChannel]) || retChannel.toUpperCase();
            winPromptTimer = setTimeout(() => {
                winPromptTimer = null;
                if (!$('screenResult').classList.contains('active')) return;
                $('vsWinPromptText').textContent = fmt(t.vsPromptTitle, { channel: channelName });
                $('vsWinSendBtn').textContent = t.vsPromptSend;
                $('vsWinDismissBtn').textContent = t.vsPromptDismiss;
                $('vsWinPrompt').classList.remove('hidden');
            }, 1500);
        }
    }

    function finishAllRounds() {
        clearTimers({ keepFx: true });
        cancelBackgroundVideo();

        const medRt = computeReflexReactionMs(state.r1Trials, state.r1ClearedLevel, state.r1FailWindowMs);
        const result = evaluatePerformance({
            reactionMs: medRt,
            bestDeltaE: state.r2BestDeltaE,
            memorySpan: state.r3MaxSpan,
            memoryLevel: state.r3ClearedLevel,
            refreshHz: state.refreshHz,
        });
        state.lastResult = result;
        state.liveRunStats = null;
        state.cachedVideoKey = '';
        state.cachedVideoAsset = null;
        state.lastIsNewBest = savePersonalBest(result.brainAge);
        ensureFallbackPreloaded(state.lang);

        showScreen('screenResult');
        renderResult(result);
        playRevealFanfare();

        const vs = getVsOutcome(result);
        if (result.topPercent <= 48 || state.lastIsNewBest || (vs && vs.kind === 'win')) {
            // Fire celebratory screen confetti right as the 0.95s slam lands!
            state.scanTimer = setTimeout(() => {
                state.scanTimer = null;
                if (!$('screenResult').classList.contains('active')) return;
                fireConfetti(vs && vs.kind === 'win' ? 84 : 62);
            }, 950);
        }

        // Silent background global ranking submission (never clutters consumer UI)
        trackFunnelEvent('submit', state.room ? state.room.mode : (state.challenger ? 'duel' : 'solo'));
        const reqId = ++state.submitSeq;
        submitAnonymousRun({
            rtMs: result.metrics.reactionMs,
            bestDeltaE: result.metrics.bestDeltaE,
            memorySpan: result.metrics.memorySpan,
            brainAge: result.brainAge,
            priorTopPct: result.topPercent,
            refreshHz: result.refreshHz,
            device: state.device,
            lang: state.lang,
            targetColor: state.targetColor.key,
        }).then((live) => {
            if (!live || reqId !== state.submitSeq || !$('screenResult').classList.contains('active')) return;
            state.liveRunStats = live;
            state.globalStats = { ...(state.globalStats || {}), totalRuns: live.totalRuns };
            renderLiveCounter();
            if (state.lastCompletedVideoJob && typeof state.lastCompletedVideoJob.repaintFinal === 'function') {
                state.lastCompletedVideoJob.repaintFinal({
                    liveRankLine: getLiveRankLine(),
                    result: { ...state.lastResult, topPercent: getEffectiveTop(state.lastResult) },
                });
            }
        });
    }

    async function handleSnsClick(platform) {
        if (!state.lastResult) return;
        const t = getT();
        const effTop = getEffectiveTop(state.lastResult);
        const text = buildPublicShareBody(state.lastResult);
        const srcTag = platform === 'messenger' ? ((state.lang === 'ko' || state.lang === 'ja') ? 'line' : 'wa') : platform;
        trackFunnelEvent('share', srcTag);
        const url = getDuelUrl(state.lastResult, srcTag);
        const title = fmt(t.shareLine1, { age: state.lastResult.brainAge, top: effTop, arch: getArchetypeName(state.lastResult) });

        // 1. Copy Link
        if (platform === 'copy') {
            const ok = await copyTextSilent(`${text}\n${url}`);
            if (ok) showToast(t.copiedToast);
            return;
        }

        // 1.5. Instagram (Mobile OS Share with exact 4:5 card/video + silent link copy; Desktop copy + open Instagram)
        if (platform === 'instagram') {
            await shareToInstagram({ title, text, url, toastMsg: t.igCopiedToast });
            return;
        }

        // 2. KakaoTalk (KO) / Native App Share (EN/JA/ES/ZH) — ZERO downloads!
        if (platform === 'kakao') {
            if (state.lang === 'ko') {
                const kakaoDesc = `반응 LV.${state.r1ClearedLevel} · 색감 LV.${state.r2ClearedLevel} · 기억 LV.${state.r3ClearedLevel}`;
                const sentKakao = await shareViaKakao({
                    title,
                    description: kakaoDesc,
                    imageUrl: buildLocalizedOgImageUrl({ lang: state.lang, brainAge: state.lastResult.brainAge }),
                    linkUrl: url,
                    buttonTitle: t.kakaoChallengeCta,
                });
                if (sentKakao) return;
            }

            // Mobile OS Share Sheet: auto-attaches MP4 video (personal or pre-rendered fallback) + text + link with ZERO download!
            const videoAsset = getBestReadyVideoAsset();
            if (videoAsset) {
                const outcome = await shareVideoNatively(videoAsset, { title, text, url });
                if (outcome === 'shared' || outcome === 'cancelled') return;
            }

            // Graceful clean fallback (no forced file download!)
            await triggerSnsShare('kakao', { title, text, url, lang: state.lang, onCopied: () => showToast(t.copiedToast) });
            return;
        }

        // 3. Direct SNS Intents (X · Threads · LINE/WhatsApp) — clean 1-tap, ZERO file downloads!
        await triggerSnsShare(platform, { title, text, url, lang: state.lang, onCopied: () => showToast(t.copiedToast) });
    }

    async function handlePrivateFriendWinReply() {
        if (!state.lastResult) return;
        const vs = getVsOutcome(state.lastResult);
        if (!vs || vs.kind !== 'win') return;
        const t = getT();
        const returnChannel = resolveReturnChannel();
        trackFunnelEvent('share', `${returnChannel}_win`);
        const text = fmt(t.vsReplyText, { myTop: vs.myTop, theirTop: vs.theirTop, wins: vs.roundWins, mine: vs.mine, theirs: vs.theirs });
        const url = getDuelUrl(state.lastResult, returnChannel);
        $('vsWinPrompt').classList.add('hidden');

        if (returnChannel === 'kakao' && state.lang === 'ko') {
            const sentKakao = await shareViaKakao({
                title: fmt(t.vsWinShareTitle, { myTop: vs.myTop, theirTop: vs.theirTop }),
                description: fmt(t.vsWinShareSub, { wins: vs.roundWins, mine: vs.mine, theirs: vs.theirs }),
                imageUrl: buildLocalizedOgImageUrl({ lang: state.lang, brainAge: state.lastResult.brainAge }),
                linkUrl: url,
                buttonTitle: t.kakaoRematchCta,
            });
            if (sentKakao) return;
        }

        if (returnChannel === 'instagram') {
            await shareToInstagram({ title: text, text, url, toastMsg: t.igCopiedToast });
            return;
        }

        if (returnChannel === 'x' || returnChannel === 'threads') {
            await triggerSnsShare(returnChannel, { title: text, text, url, lang: state.lang, onCopied: () => showToast(t.replyCopiedToast) });
            return;
        }

        if (returnChannel === 'line' || returnChannel === 'wa') {
            await triggerSnsShare('messenger', { title: text, text, url, lang: returnChannel === 'line' ? 'ko' : 'en', onCopied: () => showToast(t.replyCopiedToast) });
            return;
        }

        const videoAsset = getBestReadyVideoAsset();
        if (videoAsset) {
            const outcome = await shareVideoNatively(videoAsset, { title: text, text, url });
            if (outcome === 'shared' || outcome === 'cancelled') return;
        }
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                await navigator.share({ title: text, text, url });
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }
        const ok = await copyTextSilent(`${text}\n${url}`);
        if (ok) showToast(t.replyCopiedToast);
    }

    function bindResultListeners() {
        ensureFallbackPreloaded(state.lang);
        if (state.lang === 'ko') preloadKakaoSdk();
        $('vsReplyBtn').addEventListener('click', handlePrivateFriendWinReply);
        $('vsWinSendBtn').addEventListener('click', handlePrivateFriendWinReply);
        $('vsWinDismissBtn').addEventListener('click', () => { $('vsWinPrompt').classList.add('hidden'); });
        for (const btn of document.querySelectorAll('.sns-btn')) {
            btn.addEventListener('click', () => {
                handleSnsClick(btn.getAttribute('data-sns'));
            });
        }
    }

    return {
        finishAllRounds,
        renderResult,
        ensureFallbackPreloaded,
        showToast,
        closeVideoStudio: () => { cancelBackgroundVideo(); },
        bindResultListeners,
    };
}
