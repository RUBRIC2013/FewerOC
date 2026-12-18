# FewerOC 1.5.1 — two-model validation results

Generated from the raw set files in this directory. Recompute with `node benchmarks/verification/verify-v151.mjs`.

| Model | Suite | Episodes | Tokens | Pooled savings | 95% CI | Verified (plug) | Plugin errors |
|---|---|---:|---:|---:|---|---:|---:|
| deepseek | material | 560 | 118,230,010 | **+29.6%** | 22.5–33.6% | 264/280 | 0 |
| deepseek | general | 560 | 71,985,492 | **+28.5%** | 12.4–37.0% | 269/280 | 0 |
| deepseek | combined | 1120 | 190,215,502 | **+29.2%** | 21.6–33.4% | 533/560 | 0 |
| nemotron | material | 560 | 385,352,916 | **+45.6%** | 28.7–51.2% | 256/280 | 0 |
| nemotron | general | 560 | 237,633,638 | **+36.0%** | 10.3–47.0% | 267/280 | 0 |
| nemotron | combined | 1120 | 622,986,554 | **+42.1%** | 24.9–49.4% | 523/560 | 0 |
| **All tests** | **All suites** | **2,240** | **813,202,056** | **39.27%** | **30.0–45.4%** | **1056/1120** | **0** |

The all-tests figure is token-weighted; per-model combined results are 29.2% (DeepSeek) and 42.1% (Nemotron).

## Per-category pooled savings

| Category | DeepSeek material | DeepSeek general | Nemotron material | Nemotron general |
|---|---:|---:|---:|---:|
| docsheavy | — | +10.4% | — | +16.1% |
| existing | +14.0% | +51.9% | +40.8% | +48.9% |
| existinglong | +37.8% | +40.3% | +53.0% | +51.7% |
| existingphases | +37.4% | — | +50.5% | — |
| fresh | -8.4% | -1.6% | -3.2% | +19.1% |
| gocli | -0.5% | -2.8% | +31.2% | -33.1% |
| greenfieldlarge | -2.4% | -6.6% | +48.1% | +33.8% |
| greenfieldxl | +28.3% | -2.6% | -58.7% | -43.8% |
| jsonapi | +28.7% | +29.1% | +29.2% | +12.6% |
| jsonapi2 | +33.5% | — | +41.7% | — |
| logheavy | +29.7% | +52.9% | +53.9% | +75.5% |
| logheavy2 | +19.9% | — | +56.9% | — |
| longsession | +27.0% | +29.1% | +52.2% | +46.2% |
| longsession2 | +35.7% | — | +53.2% | — |
| monorepo | — | -7.3% | — | -67.5% |
| polyglot | — | -0.8% | — | -4.3% |
| pyexisting | — | -1.2% | — | +10.7% |
| rustlib | +2.5% | -19.9% | +10.7% | -2.7% |

## Operational figures

| Model | Suite | Median paired | Steps base/plug | Mean wall ms base/plug | Median wall ms base/plug | Cost USD base/plug | Cost/verified base/plug |
|---|---|---:|---|---|---|---|---|
| deepseek | material | +19.9% | 11.21/11.26 | 25453/27235 | 17422/17587 | 1.4318/1.1199 | 0.00534/0.00424 |
| deepseek | general | +10.4% | 8.4/8.31 | 17800/20471 | 10309/10562 | 0.916/0.7307 | 0.00337/0.00272 |
| nemotron | material | +44.4% | 21.49/21.22 | 39414/46744 | 23492/22350 | 9.3583/5.6555 | 0.03545/0.02209 |
| nemotron | general | +16.8% | 17.26/17.54 | 36593/35018 | 11830/12402 | 5.4382/3.8049 | 0.0206/0.01425 |
| **All tests** | **All** | — | 14.59/14.58 | 29815/32367 | 14672/14708 | 17.1443/11.3111 | 0.01605/0.01071 |

## Paired completion outcomes

| Model | Suite | Both verified | Base only | Plugin only | Neither |
|---|---|---:|---:|---:|---:|
| deepseek | material | 256 | 12 | 8 | 4 |
| deepseek | general | 262 | 10 | 7 | 1 |
| nemotron | material | 246 | 18 | 10 | 6 |
| nemotron | general | 255 | 9 | 12 | 4 |
| **All tests** | **All** | **1019** | **49** | **37** | **15** |
