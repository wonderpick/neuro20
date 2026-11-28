/**
 * Neuro20 v6.0 — Live Auto-Playing Explosive Video Card + Clean 1-Row SNS Dock & Separated Friend Reply
 * - Result Screen centerpiece IS the live auto-playing explosive 9:16 video reel (#liveReelStage)
 * - Clean 1-row SNS buttons ONLY (X · Threads · 카톡/앱 · LINE/WhatsApp · 링크복사)
 * - Wordle-grade 2-line public flex (ONLY my brain age + top % + emoji bars + exact-age URL)
 * - Automatic explosive MP4 delivery: uses personal recorded MP4, or pre-rendered `vid-{lang}.mp4`
 *   instantly if live MediaRecorder is unsupported or still encoding!
 * - Friend Victory Reply lives strictly inside the optional VS strip (NEVER leaks into public SNS!)
 */
import { encodeChallenge, evaluatePerformance, median } from './science.js';
import { fmt } from './i18n.js';
import { fireConfetti, playRevealFanfare, playTone } from './fx.js';
import {
    preloadFallbackVideo,
    recordShareVideo,
    shareVideoNatively,
    triggerVideoDownload,
} from './share-video.js';
import {
    buildEmojiMeter,
    buildLocalizedShareUrl,
    copyTextSilent,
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
    let reelObjUrl = '';
    const fallbackVideoCache = new Map();

    function revokeReelVideo() {
        if (reelObjUrl) {
            try { URL.revokeObjectURL(reelObjUrl); } catch {}
            reelObjUrl = '';
        }
        const vid = $('liveReelVideo');
        if (vid) {
            try { vid.pause(); } catch {}
            vid.removeAttribute('src');
            vid.classList.add('hidden');
        }
        const cv = $('liveReelCanvas');
        if (cv) cv.classList.remove('hidden');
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
     * Public SNS copy: Wordle-grade 2-line zero-cringe flex (NEVER mentions sender/challenger!)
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
        }, 2600);
    }

    function cancelBackgroundVideo() {
        if (state.videoJob) {
            state.videoJob.cancel();
            state.videoJob = null;
        }
    }

    function playLoopingReelVideo(asset) {
        const vid = $('liveReelVideo');
        const cv = $('liveReelCanvas');
        if (!vid || !asset || !asset.blob) return;
        revokeReelVideo();
        reelObjUrl = URL.createObjectURL(asset.blob);
        vid.src = reelObjUrl;
        vid.classList.remove('hidden');
        if (cv) cv.classList.add('hidden');
        vid.play().catch(() => {
            // If autoplay blocked, keep final crisp canvas visible cleanly
            vid.classList.add('hidden');
            if (cv) cv.classList.remove('hidden');
        });
    }

    /**
     * Launches live explosive 5s animation directly onto the visible Result Card (#liveReelCanvas)
     * while simultaneously recording it via #bgRecCanvas into a real looping MP4/WebM!
     */
    function startLiveExplosiveReel(res) {
        cancelBackgroundVideo();
        ensureFallbackPreloaded(state.lang);

        const recCanvas = $('bgRecCanvas');
        const liveCanvas = $('liveReelCanvas');
        const badge = $('reelStatusBadge');
        if (badge) {
            badge.textContent = getT().reelBadgeLive;
            badge.classList.remove('ready');
        }

        const effRes = { ...res, topPercent: getEffectiveTop(res) };
        const duelUrl = getDuelUrl(res);
        const cacheKey = `${state.lang}:${effRes.brainAge}:${effRes.topPercent}:${state.r2ClearedLevel}:${state.r3ClearedLevel}`;
        if (state.cachedVideoKey === cacheKey && state.cachedVideoAsset && state.cachedVideoAsset.blob) {
            playLoopingReelVideo(state.cachedVideoAsset);
            if (badge) {
                badge.textContent = getT().reelBadgeMp4;
                badge.classList.add('ready');
            }
            return;
        }

        revokeReelVideo();
        const job = recordShareVideo({
            canvasEl: recCanvas,
            mirrorCanvasEl: liveCanvas,
            result: effRes,
            lang: state.lang,
            duelUrl,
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
                playLoopingReelVideo(asset);
                if (badge) {
                    badge.textContent = getT().reelBadgeMp4;
                    badge.classList.add('ready');
                }
            } else {
                // Live MediaRecorder unavailable: keep crisp explosive canvas + fallback MP4 ready for share!
                if (badge && state.fallbackVideoByLang[state.lang]) {
                    badge.textContent = getT().reelBadgeMp4;
                    badge.classList.add('ready');
                }
            }
        });
    }

    function getBestReadyVideoAsset() {
        if (state.cachedVideoAsset && state.cachedVideoAsset.blob) return state.cachedVideoAsset;
        if (state.fallbackVideoByLang[state.lang]) return state.fallbackVideoByLang[state.lang];
        return null;
    }

    function renderResult(res, { animate = true } = {}) {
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
        if (animate || !state.cachedVideoAsset) {
            startLiveExplosiveReel(res);
        } else {
            playLoopingReelVideo(state.cachedVideoAsset);
        }
    }

    function finishAllRounds() {
        clearTimers({ keepFx: true });
        cancelBackgroundVideo();
        revokeReelVideo();

        const medRt = Math.round(median(state.r1Trials));
        const result = evaluatePerformance({
            reactionMs: medRt,
            bestDeltaE: state.r2BestDeltaE,
            memorySpan: state.r3MaxSpan,
            refreshHz: state.refreshHz,
        });
        state.lastResult = result;
        state.liveRunStats = null;
        state.cachedVideoKey = '';
        state.cachedVideoAsset = null;
        state.lastIsNewBest = savePersonalBest(result.brainAge);
        ensureFallbackPreloaded(state.lang);

        showScreen('screenResult');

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
            const prevTop = getEffectiveTop(result);
            state.liveRunStats = live;
            state.globalStats = { ...(state.globalStats || {}), totalRuns: live.totalRuns };
            renderLiveCounter();
            if (live.calibrationMode !== 'scientific_prior' && Number.isFinite(live.blendedTopPct) && live.blendedTopPct !== prevTop && !state.scanTimer) {
                state.cachedVideoKey = '';
                state.cachedVideoAsset = null;
                startLiveExplosiveReel(result);
            }
        });

        const overlay = $('resScanOverlay');
        overlay.classList.remove('hidden');
        playTone(340, 0.14, 'sine', 0.04, 0);
        playTone(520, 0.14, 'sine', 0.04, 0.2);

        state.scanTimer = setTimeout(() => {
            state.scanTimer = null;
            if (!$('screenResult').classList.contains('active')) return;
            overlay.classList.add('hidden');
            renderResult(result, { animate: true });
            playRevealFanfare();
            const vs = getVsOutcome(result);
            if (result.topPercent <= 48 || state.lastIsNewBest || (vs && vs.kind === 'win')) {
                fireConfetti(vs && vs.kind === 'win' ? 84 : 62);
            }
        }, 550);
    }

    async function handleSnsClick(platform) {
        if (!state.lastResult) return;
        const t = getT();
        const text = buildPublicShareBody(state.lastResult);
        const url = getDuelUrl(state.lastResult);
        const title = fmt(t.shareLine1, { age: state.lastResult.brainAge, top: getEffectiveTop(state.lastResult) });

        // 1. Copy Link button: pure clean copy (no unwanted video download!)
        if (platform === 'copy') {
            const ok = await copyTextSilent(`${text}\n${url}`);
            if (ok) showToast(t.copiedToast);
            return;
        }

        // Grab personal recorded MP4 OR pre-rendered localized explosive MP4 synchronously!
        const videoAsset = getBestReadyVideoAsset();

        // 2. Native / Kakao / App Share button: tries OS share sheet with MP4 video + 2-line text + link!
        if (platform === 'native') {
            if (videoAsset) {
                const outcome = await shareVideoNatively(videoAsset, { title, text, url });
                if (outcome === 'shared' || outcome === 'cancelled') return;
                // Desktop / unsupported native file share: auto-save explosive MP4 + copy 2-line flex!
                triggerVideoDownload(videoAsset, `neuro20-${state.lang}-${state.lastResult.brainAge}.mp4`);
                await copyTextSilent(`${text}\n${url}`);
                showToast(t.videoDropToast);
                return;
            }
            await triggerSnsShare('native', { title, text, url, lang: state.lang, onCopied: () => showToast(t.copiedToast) });
            return;
        }

        // 3. Direct SNS buttons (X · Threads · LINE/WhatsApp):
        //    - Open direct pre-filled composer cleanly on both mobile & PC (no mobile download popup hijack!)
        //    - On Desktop PC only, also auto-save ready explosive MP4 for instant 0-second drag-and-drop!
        triggerSnsShare(platform, { title, text, url, lang: state.lang, onCopied: () => showToast(t.copiedToast) });
        if (state.device === 'pc' && videoAsset) {
            triggerVideoDownload(videoAsset, `neuro20-${state.lang}-${state.lastResult.brainAge}.mp4`);
            showToast(t.videoDropToast);
        }
    }

    async function handlePrivateFriendWinReply() {
        if (!state.lastResult) return;
        const vs = getVsOutcome(state.lastResult);
        if (!vs || vs.kind !== 'win') return;
        const t = getT();
        const text = fmt(t.vsReplyText, { mine: vs.mine, theirs: vs.theirs });
        const url = getDuelUrl(state.lastResult);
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
        closeVideoStudio: () => { cancelBackgroundVideo(); revokeReelVideo(); },
        bindResultListeners,
    };
}
