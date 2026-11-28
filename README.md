# Neuro20 — How Old Is Your Brain?

**Play live**: https://wonderpick.github.io/neuro20/

A fast, 3-round cognitive arcade challenge calibrated by real psychophysics and a 100,000-player Monte-Carlo balancing engine — wrapped in a 100% consumer-first experience across **5 languages (`EN · KO · JA · ES · ZH`)**.

## What Makes Neuro20 Different
- **Round 1 — Target Color Catch**: 6 vivid random target colors per run, blind 1st–7th decoy flash timing, `0ms` CSS onset accuracy.
- **Round 2 — Odd Shade Hunter**: 12 escalating stages (`3×3` → `8×8`) powered by exact **CIEDE2000** color calibration with live streak combos.
- **Round 3 — Flash Memory**: 10 escalating timed stages (`3×3` → `6×6`, 3 → 12 tiles) with visual masking and 3D tile flips.
- **5-Second 9:16 Viral Reels/Story Video Studio**: Generates a ready-to-share vertical MP4/WebM reveal clip right in the browser with scannable QR code (`$0` server cost).
- **5-Language × 5-Tier Localized Share Cards**: Every shared link (`/en/s-plus/`, `/ko/s/`, `/ja/a/`, `/es/b/`, `/zh/c/`) renders a native-language, tier-matched social preview card and launches **1:1 Friend VS Battle Mode** in that exact language.
- **Anonymous Live Global Ranking**: Powered by Cloudflare Workers + D1 (`zero PII`, automatic Bayesian transition to 100% real-user distribution as plays grow).

## Verification
```bash
node --test test/science.test.mjs worker/test/worker.test.mjs
node scripts/balance-engine.mjs
```

## License
MIT
