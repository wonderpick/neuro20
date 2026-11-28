/**
 * Neuro20 v5.5 — Unified Auto-Video + Exact-Age Psychological Viral Share & Result Controller
 * - Pre-renders the personalized 9:16 MP4 reel onto a non-display:none offscreen canvas (#bgRecCanvas)
 *   so iOS Safari/WebKit captureStream works reliably without modal flicker.
 * - Plays back the actual generated MP4/WebM reel in <video autoplay loop muted playsinline> when previewed.
 * - Uses synchronous dataUrlToFile() so navigator.share({ files }) never loses iOS UserActivation!
 */
import { encodeChallenge, evaluatePerformance, median } from './science.js';
import { fmt, pickConsumerGrade } from './i18n.js';
import { fireConfetti, playRevealFanfare, playTone } from './fx.js';
import { renderResultCardDataUrl } from './share-card.js';
import { canRecordCanvasVideo, recordShareVideo, shareOrDownloadVideo } from './share-video.js';
import {
    buildEmojiMeter,
    buildLocalizedShareUrl,
    copyTextSilent,
    getTierMeta,
    submitAnonymousRun,
    triggerSnsShare,
} from './telemetry.js';

const BEST_STORAGE_KEY = 'neuro20_best_age_v5';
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

/**
 * Synchronous base64 dataURL -> File conversion (preserves strict iOS Safari UserActivation!)
 */
function dataUrlToFile(dataUrl, filename, mime = 'image/png') {
    const b64 = String(dataUrl || '').split(',')[1] || '';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], filename, { type: mime });
}

export function createResultController({ state, getT, showScreen, clearTimers, renderLiveCounter }) {
    let previewObjUrl = '';
    let videoProgressPct = 0;

    function revokePreviewUrl() {
        if (previewObjUrl) {
            try { URL.revokeObjectURL(previewObjUrl); } catch {}
            previewObjUrl = '';
        }
        const player = $('videoPreviewPlayer');
        if (player) {
            try { player.pause(); } catch {}
            player.removeAttribute('src');
            player.classList.add('hidden');
        }
    }

    function getEffectiveTop(res) {
        if (state.liveRunStats && state.liveRunStats.calibrationMode !== 'scientific_prior' && Number.isFinite(state.liveRunStats.blendedTopPct)) {
            return state.liveRunStats.blendedTopPct;
        }
        return res.topPercent;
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

    function getVsSummaryText(res) {
        const vs = getVsOutcome(res);
        if (!vs) return '';
        const t = getT();
        if (vs.kind === 'win') return `${t.vsWinTitle} · ${fmt(t.vsWinSub, { diff: vs.diff })}`;
        if (vs.kind === 'lose') return `${t.vsLoseTitle} · ${fmt(t.vsLoseSub, { diff: vs.diff })}`;
        return `${t.vsTieTitle} · ${fmt(t.vsTieSub, { mine: vs.mine })}`;
    }

    function getDuelUrl(res) {
        return buildLocalizedShareUrl({
            lang: state.lang,
            brainAge: res.brainAge,
            token: encodeChallenge(res),
        });
    }

    function getAdaptiveHook(res) {
        const t = getT();
        const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;
        const effTop = getEffectiveTop(res);
        const hookTpl = res.brainAge <= 24
            ? t.shareHookElite
            : (res.brainAge <= 36 ? t.shareHookMid : t.shareHookShock);
        return fmt(hookTpl, { age: res.brainAge, top: effTop, arch: arch.name });
    }

    function buildShareBody(res) {
        const t = getT();
        const vs = getVsOutcome(res);
        const lines = [getAdaptiveHook(res)];
        if (vs && vs.kind === 'win') {
            lines.push(fmt(t.shareWinLine, { diff: vs.diff, mine: vs.mine, theirs: vs.theirs }));
        }
        lines.push(
            `⚡ ${buildEmojiMeter(res.scores.reaction, '🟩')}`,
            `👁️ ${buildEmojiMeter(res.scores.color, '🟪')}`,
            `🧩 ${buildEmojiMeter(res.scores.memory, '🟦')}`,
            t.shareCta,
        );
        return lines.join('\n');
    }

    function showToast(msg) {
        const toast = $('toastMsg');
        toast.textContent = msg;
        toast.classList.remove('hidden');
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(() => {
            state.toastTimer = null;
            toast.classList.add('hidden');
        }, 2800);
    }

    function updateUnifiedShareIndicator() {
        const t = getT();
        const subEl = $('unifiedShareSub');
        const pillEl = $('unifiedVideoPill');
        if (!subEl || !pillEl) return;

        if (state.cachedVideoAsset && state.cachedVideoAsset.blob) {
            subEl.textContent = t.btnUnifiedSubReady;
            pillEl.textContent = 'MP4 ✓';
            pillEl.classList.add('ready');
        } else if (state.videoJob) {
            subEl.textContent = t.btnUnifiedSubPrep;
            pillEl.textContent = 'AUTO';
            pillEl.classList.remove('ready');
        } else {
            subEl.textContent = t.btnUnifiedSubCard;
            pillEl.textContent = 'CARD';
            pillEl.classList.remove('ready');
        }
    }

    function cancelBackgroundVideo() {
        if (state.videoJob) {
            state.videoJob.cancel();
            state.videoJob = null;
        }
        videoProgressPct = 0;
    }

    function attachLiveVideoPreview(asset) {
        const player = $('videoPreviewPlayer');
        const canvas = $('videoPreviewCanvas');
        if (!player || !asset || !asset.blob) return;
        revokePreviewUrl();
        previewObjUrl = URL.createObjectURL(asset.blob);
        player.src = previewObjUrl;
        player.classList.remove('hidden');
        if (canvas) canvas.classList.add('hidden');
        player.play().catch(() => {});
    }

    /**
     * Silently pre-renders the player's personalized 9:16 MP4 video onto the non-display:none
     * offscreen #bgRecCanvas so iOS Safari/WebKit captureStream works reliably!
     */
    function startBackgroundAutoVideo(res) {
        cancelBackgroundVideo();
        const recCanvas = $('bgRecCanvas');
        if (!canRecordCanvasVideo(recCanvas)) {
            updateUnifiedShareIndicator();
            return;
        }

        const effRes = { ...res, topPercent: getEffectiveTop(res) };
        const duelUrl = getDuelUrl(res);
        const cacheKey = `${state.lang}:${effRes.brainAge}:${effRes.topPercent}:${state.r2ClearedLevel}:${state.r3ClearedLevel}`;
        if (state.cachedVideoKey === cacheKey && state.cachedVideoAsset && state.cachedVideoAsset.blob) {
            updateUnifiedShareIndicator();
            return;
        }

        videoProgressPct = 0;
        const job = recordShareVideo({
            canvasEl: recCanvas,
            result: effRes,
            lang: state.lang,
            duelUrl,
            colorLv: state.r2ClearedLevel,
            memLv: state.r3ClearedLevel,
            vsSummary: getVsSummaryText(res),
            onProgress: (pct) => {
                videoProgressPct = pct;
                if (!$('videoModal').classList.contains('hidden')) {
                    $('videoStatus').textContent = fmt(getT().videoGenerating, { pct });
                    $('videoProgressFill').style.width = `${pct}%`;
                    const pvCanvas = $('videoPreviewCanvas');
                    if (pvCanvas && !pvCanvas.classList.contains('hidden')) {
                        const pCtx = pvCanvas.getContext('2d');
                        if (pCtx) pCtx.drawImage(recCanvas, 0, 0, pvCanvas.width, pvCanvas.height);
                    }
                }
            },
        });
        state.videoJob = job;
        updateUnifiedShareIndicator();

        job.promise.then((asset) => {
            if (state.videoJob !== job) return;
            state.videoJob = null;
            if (asset && asset.blob) {
                state.cachedVideoKey = cacheKey;
                state.cachedVideoAsset = asset;
                videoProgressPct = 100;
                if (!$('videoModal').classList.contains('hidden')) {
                    attachLiveVideoPreview(asset);
                    $('videoStatus').textContent = getT().videoReady;
                    $('videoProgressFill').style.width = '100%';
                    $('videoShareBtn').disabled = false;
                    $('videoDownloadBtn').disabled = false;
                }
            }
            updateUnifiedShareIndicator();
        });
    }

    function renderLiveGlobalRank(live) {
        const rankLine = $('liveRankLine');
        if (!live || !Number.isFinite(live.totalRuns) || live.totalRuns < 500) {
            rankLine.classList.add('hidden');
            return;
        }
        rankLine.textContent = fmt(getT().rankLineLive, {
            rank: live.globalRank.toLocaleString(),
            total: live.totalRuns.toLocaleString(),
        });
        rankLine.classList.remove('hidden');
    }

    function renderResult(res, { animate = true, isNewBest = false } = {}) {
        const t = getT();
        const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;
        const effTop = getEffectiveTop(res);
        const tier = getTierMeta(effTop);

        const card = $('holoCard');
        card.classList.remove('reveal-slam');
        if (animate) {
            void card.offsetWidth;
            card.classList.add('reveal-slam');
        }

        const chip = $('resTierChip');
        chip.className = `tier-tag ${tier.cls}${animate ? ' stamp-in' : ''}`;
        chip.textContent = isNewBest ? `${tier.code} · ${t.newBestTag}` : tier.code;

        $('resAgeUnit').textContent = t.ageUnit;
        $('resTopBadge').textContent = fmt(t.topBadge, { top: effTop });
        $('resArchBadge').textContent = arch.name;
        $('resArchDesc').textContent = arch.desc;

        if (state.ageAnimRaf) cancelAnimationFrame(state.ageAnimRaf);
        if (animate) {
            const startAge = Math.min(72, res.brainAge + 16);
            const t0 = performance.now();
            const stepAge = (now) => {
                const p = Math.min(1, (now - t0) / 480);
                const ease = 1 - Math.pow(1 - p, 3);
                $('resAge').textContent = String(Math.round(startAge - (startAge - res.brainAge) * ease));
                if (p < 1) state.ageAnimRaf = requestAnimationFrame(stepAge);
                else state.ageAnimRaf = null;
            };
            state.ageAnimRaf = requestAnimationFrame(stepAge);
        } else {
            $('resAge').textContent = String(res.brainAge);
        }

        const g1 = pickConsumerGrade(t.reflexGrades, res.scores.reaction);
        const g2 = `${state.r2ClearedLevel > 0 ? `LV.${state.r2ClearedLevel} · ` : ''}${pickConsumerGrade(t.colorGrades, res.scores.color)}`;
        const g3 = `${state.r3ClearedLevel > 0 ? `LV.${state.r3ClearedLevel} · ` : ''}${pickConsumerGrade(t.memGrades, res.scores.memory)}`;

        $('resRtVal').textContent = g1;
        $('resDeVal').textContent = g2;
        $('resMemVal').textContent = g3;

        $('resRtPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.reaction) });
        $('resDePct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.color) });
        $('resMemPct').textContent = fmt(t.topBadge, { top: Math.max(1, 100 - res.scores.memory) });

        requestAnimationFrame(() => {
            $('barRt').style.width = `${Math.max(8, res.scores.reaction)}%`;
            $('barDe').style.width = `${Math.max(8, res.scores.color)}%`;
            $('barMem').style.width = `${Math.max(8, res.scores.memory)}%`;
        });

        const vs = getVsOutcome(res);
        const vsCard = $('vsBattleCard');
        const sep = t.ageSep || '';
        if (vs) {
            vsCard.className = `vs-card ${vs.kind}`;
            $('vsMyAge').textContent = `${vs.mine}${sep}${t.ageUnit}`;
            $('vsFriendAge').textContent = `${vs.theirs}${sep}${t.ageUnit}`;
            if (vs.kind === 'win') {
                $('vsVerdictTitle').textContent = t.vsWinTitle;
                $('vsVerdictSub').textContent = fmt(t.vsWinSub, { diff: vs.diff });
                $('unifiedShareTitle').textContent = t.btnUnifiedWin;
            } else if (vs.kind === 'lose') {
                $('vsVerdictTitle').textContent = t.vsLoseTitle;
                $('vsVerdictSub').textContent = fmt(t.vsLoseSub, { diff: vs.diff });
                $('unifiedShareTitle').textContent = t.btnUnifiedShare;
            } else {
                $('vsVerdictTitle').textContent = t.vsTieTitle;
                $('vsVerdictSub').textContent = fmt(t.vsTieSub, { mine: vs.mine });
                $('unifiedShareTitle').textContent = t.btnUnifiedShare;
            }
        } else {
            vsCard.className = 'vs-card hidden';
            $('unifiedShareTitle').textContent = t.btnUnifiedShare;
        }

        $('methodBody').textContent = t.methodBody;
        startBackgroundAutoVideo(res);
    }

    function finishAllRounds() {
        clearTimers({ keepFx: true });
        cancelBackgroundVideo();
        revokePreviewUrl();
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

        showScreen('screenResult');
        $('liveRankLine').classList.add('hidden');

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
            if (live.calibrationMode !== 'scientific_prior' && Number.isFinite(live.blendedTopPct)) {
                $('resTopBadge').textContent = fmt(getT().topBadge, { top: live.blendedTopPct });
                const tier = getTierMeta(live.blendedTopPct);
                const chip = $('resTierChip');
                chip.className = `tier-tag ${tier.cls}`;
                chip.textContent = state.lastIsNewBest ? `${tier.code} · ${getT().newBestTag}` : tier.code;
                // If blended percentile changed after reveal started, refresh cached auto-video cleanly
                if (live.blendedTopPct !== prevTop && !state.scanTimer) {
                    state.cachedVideoKey = '';
                    state.cachedVideoAsset = null;
                    startBackgroundAutoVideo(result);
                }
            }
            renderLiveGlobalRank(live);
        });

        const overlay = $('resScanOverlay');
        overlay.classList.remove('hidden');
        playTone(340, 0.14, 'sine', 0.04, 0);
        playTone(520, 0.14, 'sine', 0.04, 0.22);

        state.scanTimer = setTimeout(() => {
            state.scanTimer = null;
            if (!$('screenResult').classList.contains('active')) return;
            overlay.classList.add('hidden');
            renderResult(result, { animate: true, isNewBest: state.lastIsNewBest });
            if (state.liveRunStats) renderLiveGlobalRank(state.liveRunStats);
            playRevealFanfare();
            const vs = getVsOutcome(result);
            if (result.topPercent <= 48 || state.lastIsNewBest || (vs && vs.kind === 'win')) {
                fireConfetti(vs && vs.kind === 'win' ? 80 : 60);
            }
        }, 650);
    }

    function buildPngCardData(res) {
        const duelUrl = getDuelUrl(res);
        const liveLine = !$('liveRankLine').classList.contains('hidden') ? $('liveRankLine').textContent : '';
        const cardRes = { ...res, topPercent: getEffectiveTop(res) };
        const dataUrl = renderResultCardDataUrl(cardRes, state.lang, {
            duelUrl,
            liveRankLine: liveLine,
            colorLv: state.r2ClearedLevel,
            memLv: state.r3ClearedLevel,
            vsSummary: getVsSummaryText(res),
        });
        return { dataUrl, duelUrl };
    }

    async function handleUnifiedShare() {
        if (!state.lastResult) return;
        const t = getT();
        const text = buildShareBody(state.lastResult);
        const url = getDuelUrl(state.lastResult);
        const title = getAdaptiveHook(state.lastResult);

        // 1. Auto-generated MP4 video ready -> share MP4 + adaptive psychology copy + exact-age link together!
        if (state.cachedVideoAsset && state.cachedVideoAsset.blob) {
            const outcome = await shareOrDownloadVideo(state.cachedVideoAsset, {
                title,
                text,
                url,
                forceDownload: false,
                onSaved: async () => {
                    const ok = await copyTextSilent(`${text}\n${url}`);
                    showToast(ok ? t.videoSavedToast : t.videoDownloadBtn);
                },
            });
            if (outcome === 'shared' || outcome === 'downloaded' || outcome === 'cancelled') return;
        }

        // 2. Synchronous PNG File creation (ZERO await before navigator.share -> preserves iOS UserActivation!)
        const { dataUrl } = buildPngCardData(state.lastResult);
        const file = dataUrlToFile(dataUrl, `neuro20-${state.lang}-${state.lastResult.brainAge}.png`, 'image/png');
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                    await navigator.share({ title, text: `${text}\n${url}`, files: [file] });
                    return;
                }
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }

        // Desktop fallback: download HD card + copy full viral text & exact-age URL in 1 click
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        const copied = await copyTextSilent(`${text}\n${url}`);
        showToast(copied ? t.videoFallbackToast : t.videoDownloadBtn);
    }

    function openVideoPreviewModal() {
        if (!state.lastResult) return;
        const t = getT();
        const recCanvas = $('bgRecCanvas');
        if (!canRecordCanvasVideo(recCanvas)) {
            handleUnifiedShare();
            return;
        }

        $('videoModal').classList.remove('hidden');
        $('videoCloseX').focus();
        const shareBtn = $('videoShareBtn');
        const dlBtn = $('videoDownloadBtn');
        const statusEl = $('videoStatus');
        const fillEl = $('videoProgressFill');
        const pvCanvas = $('videoPreviewCanvas');

        if (state.cachedVideoAsset && state.cachedVideoAsset.blob) {
            attachLiveVideoPreview(state.cachedVideoAsset);
            statusEl.textContent = t.videoReady;
            fillEl.style.width = '100%';
            shareBtn.disabled = false;
            dlBtn.disabled = false;
        } else {
            revokePreviewUrl();
            if (pvCanvas) pvCanvas.classList.remove('hidden');
            shareBtn.disabled = true;
            dlBtn.disabled = true;
            statusEl.textContent = fmt(t.videoGenerating, { pct: videoProgressPct });
            fillEl.style.width = `${videoProgressPct}%`;
            if (!state.videoJob) startBackgroundAutoVideo(state.lastResult);
        }
    }

    function closeVideoModalOnly() {
        revokePreviewUrl();
        const wasOpen = !$('videoModal').classList.contains('hidden');
        $('videoModal').classList.add('hidden');
        if (wasOpen && $('unifiedShareBtn')) $('unifiedShareBtn').focus();
    }

    function bindHoloTilt() {
        const card = $('holoCard');
        const sheen = $('holoSheen');
        if (!card || !sheen) return;

        const handleMove = (clientX, clientY) => {
            const r = card.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return;
            const px = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
            const py = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
            card.style.transform = `rotateX(${((0.5 - py) * 9).toFixed(2)}deg) rotateY(${((px - 0.5) * 10).toFixed(2)}deg)`;
            sheen.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
            sheen.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        };
        const reset = () => {
            card.style.transform = 'rotateX(0deg) rotateY(0deg)';
            sheen.style.setProperty('--mx', '50%');
            sheen.style.setProperty('--my', '30%');
        };
        card.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
        card.addEventListener('pointerleave', reset);
    }

    function bindResultListeners() {
        bindHoloTilt();
        $('unifiedShareBtn').addEventListener('click', handleUnifiedShare);
        $('previewReelBtn').addEventListener('click', openVideoPreviewModal);
        $('videoCloseX').addEventListener('click', closeVideoModalOnly);
        $('videoModal').addEventListener('click', (e) => {
            if (e.target === $('videoModal')) closeVideoModalOnly();
        });
        $('videoShareBtn').addEventListener('click', () => {
            if (!state.lastResult || !state.cachedVideoAsset) return;
            const text = buildShareBody(state.lastResult);
            const url = getDuelUrl(state.lastResult);
            shareOrDownloadVideo(state.cachedVideoAsset, {
                title: getAdaptiveHook(state.lastResult),
                text,
                url,
                forceDownload: false,
                onSaved: async () => {
                    const ok = await copyTextSilent(`${text}\n${url}`);
                    const msg = ok ? getT().videoSavedToast : getT().videoDownloadBtn;
                    $('videoStatus').textContent = `✓ ${msg}`;
                    showToast(msg);
                },
            });
        });
        $('videoDownloadBtn').addEventListener('click', () => {
            if (!state.lastResult || !state.cachedVideoAsset) return;
            const text = buildShareBody(state.lastResult);
            const url = getDuelUrl(state.lastResult);
            shareOrDownloadVideo(state.cachedVideoAsset, {
                title: 'Neuro20',
                text: '',
                url: '',
                forceDownload: true,
                onSaved: async () => {
                    const ok = await copyTextSilent(`${text}\n${url}`);
                    const msg = ok ? getT().videoSavedToast : getT().videoDownloadBtn;
                    $('videoStatus').textContent = `✓ ${msg}`;
                    showToast(msg);
                },
            });
        });

        for (const btn of document.querySelectorAll('.sns-btn')) {
            btn.addEventListener('click', () => {
                if (!state.lastResult) return;
                const platform = btn.getAttribute('data-sns');
                triggerSnsShare(platform, {
                    title: getAdaptiveHook(state.lastResult),
                    text: buildShareBody(state.lastResult),
                    url: getDuelUrl(state.lastResult),
                    lang: state.lang,
                    onCopied: () => showToast(getT().copiedToast),
                });
            });
        }
    }

    return {
        finishAllRounds,
        renderResult,
        renderLiveGlobalRank,
        closeVideoStudio: () => { cancelBackgroundVideo(); closeVideoModalOnly(); },
        bindResultListeners,
    };
}
