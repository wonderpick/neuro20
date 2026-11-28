# Neuro20 — 20-Second Scientific Brain Speed Age Benchmark

Play live (zero login, 100% client-side): **https://wonderpick.github.io/neuro20/**

3 peer-reviewed psychophysics tests calibrated for modern phones and desktops in 20 seconds:
1. **Simple Visual Reaction Time (SVRT, ms)** — `pointerdown` + `performance.now()` sub-ms timing with automatic display refresh-rate (`Hz`) detection, calibrated against *Woods et al. (2015, Frontiers in Human Neuroscience, n=1,469)* and *Der & Deary (2006, Psychology and Aging)*.
2. **Perceptual Color Discrimination (CIEDE2000 ΔE₀₀ JND)** — Exact *Sharma, Wu & Dalal (2005)* CIEDE2000 formula calibrated in CIELAB across age-sensitive blue-yellow `S-(L+M)` and red-green `L-M` cone-opponent axes (*Knoblauch et al. 2001*; *Paramei & Oakley 2014*).
3. **Visuospatial Working Memory Span (VPT)** — Progressive 4×4 matrix pattern recall (*Della Sala et al. 1999*) followed by a **280ms dynamic visual noise mask** to erase *Sperling (1960)* iconic retinal persistence.

## Features
- **Auto-detected Top 5 Languages**: English (`EN`), Korean (`KO`), Japanese (`JA`), Spanish (`ES`), Chinese (`ZH`) with instant switcher.
- **Zero Backend / Zero Tracking**: Runs 100% locally in your browser; zero cookies, zero analytics, zero login.
- **1-Click Viral Share**: Localized Wordle-style emoji summary, downloadable `1080×1350` PNG scorecard, and direct `?c=` friend-challenge duel URLs.

## Local Test
```bash
node --test test/science.test.mjs
```

## License
MIT
