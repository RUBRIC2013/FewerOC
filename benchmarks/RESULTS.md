# Per-category results (historical v1.3.2 evidence)

For the v1.5.1 two-model results, see [RESULTS-v151.md](RESULTS-v151.md).

Recomputed from raw episode records by verification/verify-stats.mjs.
Pooled savings per category = 1 - (sum plug tokens / sum base tokens), all 4 batches, 40 episodes per category per arm.

## Material-rich suite

Pooled: **34.51%** (95% CI 25.87–40.13%), 560 episodes, 119,666,383 tokens.

| Category | Base tokens | Plugin tokens | Savings |
|---|---:|---:|---:|
| longsession2 | 14,397,584 | 7,885,974 | +45.23% |
| jsonapi2 | 5,109,392 | 2,861,377 | +44% |
| existinglong | 9,352,754 | 5,289,569 | +43.44% |
| existing | 5,703,130 | 3,277,705 | +42.53% |
| existingphases | 11,343,602 | 7,692,061 | +32.19% |
| jsonapi | 2,073,049 | 1,430,423 | +31% |
| longsession | 14,658,759 | 10,234,334 | +30.18% |
| logheavy | 1,112,292 | 797,086 | +28.34% |
| logheavy2 | 3,082,428 | 2,350,141 | +23.76% |
| greenfieldlarge | 1,640,628 | 1,273,808 | +22.36% |
| fresh | 529,988 | 461,606 | +12.9% |
| gocli | 856,603 | 760,729 | +11.19% |
| rustlib | 952,989 | 860,755 | +9.68% |
| greenfieldxl | 1,497,253 | 2,180,364 | -45.62% |

## General all-category suite

Pooled: **28.99%** (95% CI 16.99–35.68%), 560 episodes, 71,716,504 tokens.

| Category | Base tokens | Plugin tokens | Savings |
|---|---:|---:|---:|
| existing | 4,994,329 | 2,465,214 | +50.64% |
| logheavy | 1,194,378 | 700,219 | +41.37% |
| existinglong | 9,090,031 | 5,871,942 | +35.4% |
| greenfieldlarge | 2,176,941 | 1,425,169 | +34.53% |
| jsonapi | 2,013,259 | 1,405,847 | +30.17% |
| longsession | 14,765,284 | 10,461,167 | +29.15% |
| gocli | 951,025 | 751,163 | +21.02% |
| greenfieldxl | 1,711,780 | 1,372,297 | +19.83% |
| rustlib | 964,238 | 809,481 | +16.05% |
| fresh | 495,700 | 465,330 | +6.13% |
| polyglot | 1,247,098 | 1,288,744 | -3.34% |
| pyexisting | 806,615 | 838,899 | -4% |
| docsheavy | 657,209 | 716,034 | -8.95% |
| monorepo | 870,222 | 1,206,889 | -38.69% |

## Completion and operational figures

| Metric | Material | General |
|---|---:|---:|
| Verified base / total | 267/280 | 271/280 |
| Verified plugin / total | 268/280 | 268/280 |
| Plugin errors | 0 | 0 |
| Non-zero exits | 4 | 1 |
| Mean steps (base/plug) | 11.6 / 10.86 | 8.78 / 8.37 |
| Mean wall ms (base/plug) | 38619 / 37881 | 20686 / 19795 |
| Estimated cost USD (base/plug) | 1.4792 / 1.1183 | 0.9059 / 0.7013 |
| Estimated cost per verified success (base/plug) | 0.00554 / 0.00417 | 0.00334 / 0.00262 |

## Not recorded in public episode data

- per-episode admission counts
- per-episode recovery/expand counts
- per-reducer savings attribution (only aggregate ablation evidence exists)

## Deterministic benchmark (estimator-based)

| Scenario | Requests | Baseline est. | Plugin est. | Reduction |
|---|---:|---:|---:|---:|
| existing-long (fix + inspect + refactor) | 13 | 855,862 | 377,726 | 55.9% |
| log-heavy (verbose suite x3) | 6 | 862,675 | 114,009 | 86.8% |
| fresh scaffold (small files, short session) | 7 | 59,059 | 59,059 | 0% |
| json-heavy (large uniform JSON results x3) | 5 | 974,443 | 404,174 | 58.5% |
| polyglot repo (7 languages) | 11 | 181,838 | 151,122 | 16.9% |
| grep-heavy (broad symbol search x2) | 4 | 69,282 | 53,204 | 23.2% |
| docs research (large fetched prose x2) | 4 | 57,498 | 50,060 | 12.9% |
| **Total** | — | 3,060,657 | 1,209,354 | **60.49%** |

Request-growth violations: **0**.
