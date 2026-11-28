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

export function createResultController({ state, getT, showScreen, clearTimers, renderLiveCounter }) {
    const fallbackVideoCache = new Map();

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
        if (!live || !Number.isFinite(live.totalRuns) || live.totalRuns < 500) return '';
        return fmt(getT().rankLineLive, {
            rank: live.globalRank.toLocaleString(),
            total: live.totalRuns.toLocaleString(),
        });
    }

    function getVsOutcome(res) {
        if (!state.challenger) return null;
        const mine = res.brainAge;
        const theirs = state.challenger.brainAge;
        const diff = Math.abs(theirs - mine);
        if (mine < theirs) return { kind: 'win', mine, theirs, diff };
        if (mine > theirs) return { kind: 'lose', mine, theirs, diff };
        return { kind: 'tie', mine, theirs, diff: 0 };
    }

    function getDuelUrl(res) {
        return buildLocalizedShareUrl({
            lang: state.lang,
            brainAge: res.brainAge,
            token: encodeChallenge(res),
        });
    }

    /**
     * Public SNS copy: Wordle-grade 2-line zero-cringe flex (NEVER mentions challenger/sender!)
     */
    function buildPublicShareBody(res) {
        const t = getT();
        const effTop = getEffectiveTop(res);
        return [
            fmt(t.shareLine1, { age: res.brainAge, top: effTop }),
            `⚡${buildEmojiMeter(res.scores.reaction, '🟩')} 👁️${buildEmojiMeter(res.scores.color, '🟪')} 🧩${buildEmojiMeter(res.scores.memory, '🟦')}`,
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
        if (state.videoJob) {
            state.videoJob.cancel();
            state.videoJob = null;
        }
    }

    /**
     * Plays the dramatic explosive reveal ONCE directly onto #liveReelCanvas and rests cleanly
     * on the finished glowing card — while silently recording the MP4 on #bgRecCanvas for mobile OS share!
     */
    function runOneShotExplosiveReveal(res) {
        cancelBackgroundVideo();
        ensureFallbackPreloaded(state.lang);

        const recCanvas = $('bgRecCanvas');
        const liveCanvas = $('liveReelCanvas');
        const effRes = { ...res, topPercent: getEffectiveTop(res) };
        const duelUrl = getDuelUrl(res);
        const cacheKey = `${state.lang}:${effRes.brainAge}:${effRes.topPercent}:${state.r1ClearedLevel}:${state.r2ClearedLevel}:${state.r3ClearedLevel}`;

        const job = recordShareVideo({
            canvasEl: recCanvas,
            mirrorCanvasEl: liveCanvas,
            result: effRes,
            lang: state.lang,
            duelUrl,
            r1Lv: state.r1ClearedLevel,
            colorLv: state.r2ClearedLevel,
            memLv: state.r3ClearedLevel,
            liveRankLine: getLiveRankLine(),
        });
        state.videoJob = job;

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
        const vsCard = $('vsBattleCard');
        const replyBtn = $('vsReplyBtn');
        const sep = t.ageSep || '';

        if (vs) {
            vsCard.className = `vs-card ${vs.kind}`;
            $('vsMyAge').textContent = `${vs.mine}${sep}${t.ageUnit}`;
            $('vsFriendAge').textContent = `${vs.theirs}${sep}${t.ageUnit}`;
            if (vs.kind === 'win') {
                $('vsVerdictTitle').textContent = fmt(t.vsWinTitle, { diff: vs.diff });
                replyBtn.textContent = t.vsReplyBtn;
                replyBtn.classList.remove('hidden');
            } else if (vs.kind === 'lose') {
                $('vsVerdictTitle').textContent = fmt(t.vsLoseTitle, { diff: vs.diff });
                replyBtn.classList.add('hidden');
            } else {
                $('vsVerdictTitle').textContent = fmt(t.vsTieTitle, { mine: vs.mine });
                replyBtn.classList.add('hidden');
            }
        } else {
            vsCard.className = 'vs-card hidden';
            replyBtn.classList.add('hidden');
        }

        $('methodBody').textContent = t.methodBody;
        runOneShotExplosiveReveal(res);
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
        });
    }

    async function handleSnsClick(platform) {
        if (!state.lastResult) return;
        const t = getT();
        const text = buildPublicShareBody(state.lastResult);
        const url = getDuelUrl(state.lastResult);
        const title = fmt(t.shareLine1, { age: state.lastResult.brainAge, top: getEffectiveTop(state.lastResult) });

        // 1. Copy Link
        if (platform === 'copy') {
            const ok = await copyTextSilent(`${text}\n${url}`);
            if (ok) showToast(t.copiedToast);
            return;
        }

        // 2. KakaoTalk (KO) / Native App Share (EN/JA/ES/ZH) — ZERO downloads!
        if (platform === 'kakao') {
            if (state.lang === 'ko') {
                const effTop = getEffectiveTop(state.lastResult);
                const kakaoTitle = `두뇌 나이 ${state.lastResult.brainAge}세 · 상위 ${effTop}%`;
                const kakaoDesc = `반응 LV.${state.r1ClearedLevel} · 색감 LV.${state.r2ClearedLevel} · 기억 LV.${state.r3ClearedLevel}`;
                const sentKakao = await shareViaKakao({
                    title: kakaoTitle,
                    description: kakaoDesc,
                    imageUrl: buildLocalizedOgImageUrl({ lang: state.lang, brainAge: state.lastResult.brainAge }),
                    linkUrl: url,
                    buttonTitle: '나도 30초 측정하기',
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
        const text = fmt(t.vsReplyText, { mine: vs.mine, theirs: vs.theirs });
        const url = getDuelUrl(state.lastResult);

        if (state.lang === 'ko') {
            const sentKakao = await shareViaKakao({
                title: text,
                description: fmt(t.shareLine1, { age: state.lastResult.brainAge, top: getEffectiveTop(state.lastResult) }),
                imageUrl: buildLocalizedOgImageUrl({ lang: state.lang, brainAge: state.lastResult.brainAge }),
                linkUrl: url,
                buttonTitle: t.videoCta.replace(/\s*→$/, ''),
            });
            if (sentKakao) return;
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
        closeVideoStudio: () => { cancelBackgroundVideo(); },
        bindResultListeners,
    };
}
