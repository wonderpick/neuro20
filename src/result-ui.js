/**
 * Neuro20 v5.0 — Result Screen, 1:1 VS Duel, Holographic Tilt, 5s Video Studio & 5-SNS Share Controller
 * Extracted cleanly from app.js to keep every module lean, focused, and <= 800 lines.
 */
import { encodeChallenge, evaluatePerformance, median } from './science.js';
import { fmt, I18N, pickConsumerGrade } from './i18n.js';
import { fireConfetti, playRevealFanfare, playTone } from './fx.js';
import { renderResultCardDataUrl } from './share-card.js';
import { canRecordCanvasVideo, recordShareVideo, shareOrDownloadVideo } from './share-video.js';
import {
    buildEmojiMeter,
    buildLocalizedShareUrl,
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

export function createResultController({ state, getT, showScreen, clearTimers, renderLiveCounter }) {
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
            topPercent: getEffectiveTop(res),
            token: encodeChallenge(res),
        });
    }

    function buildShareBody(res) {
        const t = getT();
        const arch = t.archetypes[res.archetypeKey] || t.archetypes.balanced_tactician;
        const effTop = getEffectiveTop(res);
        const vs = getVsOutcome(res);
        const lines = [
            fmt(t.shareHeader, { age: res.brainAge, top: effTop }),
            fmt(t.shareArchLine, { arch: arch.name }),
        ];
        if (vs && vs.kind === 'win') {
            lines.push(fmt(t.shareWinLine, { mine: vs.mine, theirs: vs.theirs }));
        }
        lines.push(
            `⚡ ${buildEmojiMeter(res.scores.reaction, '🟩')}`,
            `👁️ ${buildEmojiMeter(res.scores.color, '🟪')}`,
            `🧩 ${buildEmojiMeter(res.scores.memory, '🟦')}`,
            fmt(t.shareCta, { age: res.brainAge }),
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
        }, 2400);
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

        // 1:1 Friend VS Battle Card + Revenge CTA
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
                $('videoHeroTitle').textContent = t.btnVideoRevenge;
            } else if (vs.kind === 'lose') {
                $('vsVerdictTitle').textContent = t.vsLoseTitle;
                $('vsVerdictSub').textContent = fmt(t.vsLoseSub, { diff: vs.diff });
                $('videoHeroTitle').textContent = t.btnVideoHero;
            } else {
                $('vsVerdictTitle').textContent = t.vsTieTitle;
                $('vsVerdictSub').textContent = fmt(t.vsTieSub, { mine: vs.mine });
                $('videoHeroTitle').textContent = t.btnVideoHero;
            }
        } else {
            vsCard.className = 'vs-card hidden';
            $('videoHeroTitle').textContent = t.btnVideoHero;
        }

        $('methodBody').textContent = t.methodBody;
    }

    function finishAllRounds() {
        clearTimers({ keepFx: true });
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
            state.liveRunStats = live;
            state.globalStats = { ...(state.globalStats || {}), totalRuns: live.totalRuns };
            renderLiveCounter();
            if (live.calibrationMode !== 'scientific_prior' && Number.isFinite(live.blendedTopPct)) {
                $('resTopBadge').textContent = fmt(getT().topBadge, { top: live.blendedTopPct });
                const tier = getTierMeta(live.blendedTopPct);
                const chip = $('resTierChip');
                chip.className = `tier-tag ${tier.cls}`;
                chip.textContent = state.lastIsNewBest ? `${tier.code} · ${getT().newBestTag}` : tier.code;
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

    function downloadShareCard() {
        if (!state.lastResult) return;
        const duelUrl = getDuelUrl(state.lastResult);
        const liveLine = !$('liveRankLine').classList.contains('hidden') ? $('liveRankLine').textContent : '';
        const cardRes = { ...state.lastResult, topPercent: getEffectiveTop(state.lastResult) };
        const dataUrl = renderResultCardDataUrl(cardRes, state.lang, {
            duelUrl,
            liveRankLine: liveLine,
            colorLv: state.r2ClearedLevel,
            memLv: state.r3ClearedLevel,
            vsSummary: getVsSummaryText(state.lastResult),
        });
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `neuro20-${state.lang}-age-${state.lastResult.brainAge}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    function openVideoStudio() {
        if (!state.lastResult) return;
        const t = getT();
        const canvasEl = $('videoPreviewCanvas');
        // Fast upfront check: if in-app WebView lacks MediaRecorder/captureStream, fallback instantly inside the user gesture!
        if (!canRecordCanvasVideo(canvasEl)) {
            downloadShareCard();
            showToast(t.videoFallbackToast);
            return;
        }

        const res = { ...state.lastResult, topPercent: getEffectiveTop(state.lastResult) };
        const duelUrl = getDuelUrl(state.lastResult);
        const cacheKey = `${state.lang}:${res.brainAge}:${res.topPercent}:${state.r2ClearedLevel}:${state.r3ClearedLevel}`;

        $('videoModal').classList.remove('hidden');
        $('videoCloseX').focus();
        const shareBtn = $('videoShareBtn');
        const dlBtn = $('videoDownloadBtn');
        const statusEl = $('videoStatus');
        const fillEl = $('videoProgressFill');

        if (state.cachedVideoKey === cacheKey && state.cachedVideoAsset && state.cachedVideoAsset.blob) {
            statusEl.textContent = t.videoReady;
            fillEl.style.width = '100%';
            shareBtn.disabled = false;
            dlBtn.disabled = false;
            return;
        }

        if (state.videoJob) {
            state.videoJob.cancel();
            state.videoJob = null;
        }

        shareBtn.disabled = true;
        dlBtn.disabled = true;
        statusEl.textContent = fmt(t.videoGenerating, { pct: 0 });
        fillEl.style.width = '0%';

        const job = recordShareVideo({
            canvasEl,
            result: res,
            lang: state.lang,
            duelUrl,
            colorLv: state.r2ClearedLevel,
            memLv: state.r3ClearedLevel,
            vsSummary: getVsSummaryText(state.lastResult),
            onProgress: (pct) => {
                statusEl.textContent = fmt(t.videoGenerating, { pct });
                fillEl.style.width = `${pct}%`;
            },
        });
        state.videoJob = job;

        job.promise.then((asset) => {
            if (state.videoJob !== job) return;
            state.videoJob = null;
            if (asset && asset.blob) {
                state.cachedVideoKey = cacheKey;
                state.cachedVideoAsset = asset;
                statusEl.textContent = t.videoReady;
                fillEl.style.width = '100%';
                shareBtn.disabled = false;
                dlBtn.disabled = false;
            } else {
                closeVideoStudio();
                downloadShareCard();
                showToast(t.videoFallbackToast);
            }
        });
    }

    function closeVideoStudio() {
        if (state.videoJob) {
            state.videoJob.cancel();
            state.videoJob = null;
        }
        const wasOpen = !$('videoModal').classList.contains('hidden');
        $('videoModal').classList.add('hidden');
        if (wasOpen && $('openVideoBtn')) $('openVideoBtn').focus();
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
        $('downloadPngBtn').addEventListener('click', downloadShareCard);
        $('openVideoBtn').addEventListener('click', openVideoStudio);
        $('videoCloseX').addEventListener('click', closeVideoStudio);
        $('videoModal').addEventListener('click', (e) => {
            if (e.target === $('videoModal')) closeVideoStudio();
        });
        $('videoShareBtn').addEventListener('click', () => {
            if (!state.lastResult || !state.cachedVideoAsset) return;
            shareOrDownloadVideo(state.cachedVideoAsset, {
                title: fmt(getT().shareHeader, { age: state.lastResult.brainAge, top: getEffectiveTop(state.lastResult) }),
                text: buildShareBody(state.lastResult),
                url: getDuelUrl(state.lastResult),
                forceDownload: false,
                onSaved: () => {
                    $('videoStatus').textContent = `✓ ${getT().videoSavedToast}`;
                    showToast(getT().videoSavedToast);
                },
            });
        });
        $('videoDownloadBtn').addEventListener('click', () => {
            if (!state.lastResult || !state.cachedVideoAsset) return;
            shareOrDownloadVideo(state.cachedVideoAsset, {
                title: 'Neuro20',
                text: '',
                url: '',
                forceDownload: true,
                onSaved: () => {
                    $('videoStatus').textContent = `✓ ${getT().videoSavedToast}`;
                    showToast(getT().videoSavedToast);
                },
            });
        });

        for (const btn of document.querySelectorAll('.sns-btn')) {
            btn.addEventListener('click', () => {
                if (!state.lastResult) return;
                const platform = btn.getAttribute('data-sns');
                triggerSnsShare(platform, {
                    title: fmt(getT().shareHeader, { age: state.lastResult.brainAge, top: getEffectiveTop(state.lastResult) }),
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
        closeVideoStudio,
        bindResultListeners,
    };
}
