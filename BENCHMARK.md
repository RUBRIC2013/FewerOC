# Benchmark results and methodology

> **Build attribution:** the 2,240-episode live matrix below was measured on
> **v1.5.1** (`feweroc.js`, 78,246 bytes, SHA-256 `F8A8E4…`). It was not rerun
> on v1.5.7. v1.5.5 includes all changes since v1.5.1: the v1.5.2 tool-result
> protection fix, v1.5.3 status/reset fixes, and v1.5.5 large-context deadline
> and estimator performance fixes (v1.5.2/v1.5.3 unpublished separately);
> v1.5.6 and v1.5.7 change no optimization logic from v1.5.5 (version banner,
> packaging, repository links, and npm metadata only). All three were verified
> with 62/62 unit/integration tests, deterministic benchmark/replay, and
> black-box replay.

All live-matrix figures below were recomputed from the raw v1.5.1 episode
records shipped in [`benchmarks/data/v151/`](benchmarks/data/v151/) using
[`benchmarks/verification/verify-v151.mjs`](benchmarks/verification/verify-v151.mjs).
Run it yourself: `node benchmarks/verification/verify-v151.mjs`. The script
writes `benchmarks/verification/stats-v151.json`, including the all-tests row,
paired outcomes, and median/mean execution times.

## Environment

| Item | Value |
|---|---|
| OpenCode | v2.5.1 desktop/CLI (`--standalone --format json --auto`) |
| Operating system | Windows 11 |
| Models | `deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731`; `deepinfra/nvidia/NVIDIA-Nemotron-3.5-Lightning` |
| Provider | DeepInfra |
| Pricing basis (estimates) | DeepSeek: input $0.06/M, cache read $0.015/M, output $0.18/M. Nemotron: input $0.06/M, cache read $0.03/M, output $0.16/M |
| Measurement | Provider-reported `step_finish` token totals per episode |
| Verification | Functional verification executed after each run (project tests or injected greenfield acceptance tests; records pass/fail, not every episode passed) |
| Live-matrix artifact | v1.5.1 `feweroc.js`, SHA-256 `F8A8E4…` (78,246 bytes) |
| Current release artifact | v1.5.7 `feweroc.js`, SHA-256 `2500FCFF…` (81,459 bytes); protection/status/deadline fixes carried from v1.5.5, packaging/metadata-only changes since, not live-matrix rerun |

## Matrix

Four independent sets per suite per model; each set = 14 categories × 5
repetitions × 2 arms = 140 episodes. Total **2,240 episodes**, **813,202,056
provider-reported tokens**.

| Model | Suite | Episodes | Base tokens | Plugin tokens | Tokens saved | Pooled savings | 95% CI | Verified (plug) |
|---|---|---:|---:|---:|---:|---:|---|---:|
| DeepSeek V4 Flash | Material-rich | 560 | 69,406,041 | 48,823,969 | 20,582,072 | **29.65%** | 22.5–33.6% | 264/280 |
| DeepSeek V4 Flash | General | 560 | 41,984,295 | 30,001,197 | 11,983,098 | **28.54%** | 12.4–37.0% | 269/280 |
| DeepSeek V4 Flash | Combined | 1,120 | 111,390,336 | 78,825,166 | 32,565,170 | **29.24%** | 21.6–33.4% | 533/560 |
| Nemotron 3.5 Lightning | Material-rich | 560 | 249,621,582 | 135,731,334 | 113,890,248 | **45.63%** | 28.7–51.2% | 256/280 |
| Nemotron 3.5 Lightning | General | 560 | 144,944,542 | 92,689,096 | 52,255,446 | **36.05%** | 10.3–47.0% | 267/280 |
| Nemotron 3.5 Lightning | Combined | 1,120 | 394,566,124 | 228,420,430 | 166,145,694 | **42.11%** | 24.9–49.4% | 523/560 |
| **All tests** | **All suites** | **2,240** | **505,956,460** | **307,245,596** | **198,710,864** | **39.27%** | **30.0–45.4%** | **1,056/1,120** |

The all-tests 39.3% figure is token-weighted; per-model combined results are
29.2% (DeepSeek) and 42.1% (Nemotron). Report them separately when quoting a
specific model. Per-suite and per-model combined 95% CIs are cluster bootstraps
over unique category names (14 categories per suite; 18 unique names for the
per-model combined row). The all-tests 95% CI resamples the 56
model/suite/category clusters. Intervals are low-precision because the number
of clusters is small.

- Verified completion: base **1,068/1,120** (95.36%) vs plugin **1,056/1,120** (94.29%), difference **−1.07 percentage points**. This is an observed difference, not a formal equivalence claim; failures were task/acceptance or provider exits, and causes were classified according to available evidence (0 plugin errors).
- Paired completion outcomes: **1,019 both verified, 49 baseline-only, 37 plugin-only, 15 neither**. No formal equivalence test was performed.
- Plugin errors: **0** in 1,120 plugin-enabled episodes (0 across all 2,240). Non-zero exits: 34/2,240 (1.5%).
- Median execution time: **14,672 ms base vs 14,708 ms plugin** (+0.25%). Mean execution time: **29,815 ms vs 32,367 ms** (+8.56%). No speed improvement is claimed.
- Mean model steps: **14.59 base vs 14.58 plugin**.
- Median paired-episode savings (both arms verified, matched by project + repetition + set tag): **19.9% / 10.4%** (DeepSeek material / general); **44.4% / 16.8%** (Nemotron material / general).
- Unweighted mean category savings: 20.2% / 12.2% (DeepSeek); 32.8% / 11.6% (Nemotron).

**Token accounting (what 39.3% counts).** Pooled savings counts every
provider-reported token at full weight: input, cache reads, cache writes (zero
here), and output. Baseline cache reads were 402,731,200 of 505,956,460 tokens
(79.6%); plugin cache reads were 215,907,728 of 307,245,596 (70.3%). Excluding
cache reads, non-cached tokens were 103,225,260 baseline vs 91,347,868 plugin
(11.5% reduction). Cache-read tokens themselves fell 46.4%. Estimated API cost
uses recorded cache-read prices and fell 34.02% (see Operational and cost
figures), so token and cost percentages differ.

## Per-category results

See [benchmarks/RESULTS-v151.md](benchmarks/RESULTS-v151.md) for all 18
categories and both suites/models.

Summary of unfavorable findings:

- **General suite:** several small-task categories are negative for one or both models (for example monorepo −7.3% DeepSeek / −67.5% Nemotron; rustlib −19.9% DeepSeek / −2.7% Nemotron; gocli −2.8% DeepSeek / −33.1% Nemotron). These categories have little compressible material and are sensitive to step-count variance; the negative results are reported in full.
- **Greenfield XL:** unreliable at this model tier. DeepSeek material +28.3%, general −2.6%; Nemotron material −58.7%, general −43.8%. Acceptance failures occur in both arms.
- **Material suite:** fresh is negative for both models (−8.4% DeepSeek, −3.2% Nemotron); Greenfield Large is negative for DeepSeek (−2.4%) and positive for Nemotron (+48.1%).
- **Batch spread:** individual material sets ranged widely (for example Nemotron material set 1 50.8%, set 2 39.1%, set 3 46.9%, set 4 45.9% after rerun). All sets are published.

## Deterministic identical-request benchmark

Fixed request streams (real system prompt, real tool catalog, captured tool
outputs) routed through the plugin code with the plugin on and off. Counts use
the internal interval estimator, cross-checked with a bytes/4 estimator.

| Metric | Result |
|---|---:|
| Scenarios | **7** |
| Estimated tokens, baseline | 3,060,657 |
| Estimated tokens, plugin (v1.5.2 routing; unchanged through v1.5.5) | 1,209,349 |
| Estimated reduction | **60.49%** (60.5%) |
| Bytes reduction, captured requests | 57.5% (8,749,055 → 3,717,183) |
| Request-growth violations under the estimator | **0** |

The black-box replay tool (`repro/replay-offline.mjs`) measures serialized hook
events rather than the raw captured-request byte totals: it reports 57.6%
(8,733,255 → 3,701,383) on the v1.5.5 artifact. This benchmark measures the
maximum effect on fixed request streams; it is not a whole-task savings claim,
and its token counts are estimator-based, not provider-reported. v1.5.5 keeps
the v1.5.2 routing behavior; its estimator rewrite is value-equivalent and its
deadline change only affects large-context admission timing.

## Operational and cost figures

| Model | Suite | Median paired | Steps base/plug | Mean wall ms base/plug | Median wall ms base/plug | Est. cost base/plug | Cost saved | Cost/verified base/plug |
|---|---|---:|---|---|---|---:|---:|---|
| DeepSeek | Material | 19.9% | 11.21 / 11.26 | 25,453 / 27,235 | 17,422 / 17,587 | $1.4318 / $1.1199 | 21.8% | $0.00534 / $0.00424 |
| DeepSeek | General | 10.4% | 8.40 / 8.31 | 17,800 / 20,471 | 10,309 / 10,562 | $0.9160 / $0.7307 | 20.2% | $0.00337 / $0.00272 |
| Nemotron | Material | 44.4% | 21.49 / 21.22 | 39,414 / 46,744 | 23,492 / 22,350 | $9.3583 / $5.6555 | 39.6% | $0.03545 / $0.02209 |
| Nemotron | General | 16.8% | 17.26 / 17.54 | 36,593 / 35,018 | 11,830 / 12,402 | $5.4382 / $3.8049 | 30.0% | $0.02060 / $0.01425 |
| **All tests** | **All** | — | 14.59 / 14.58 | 29,815 / 32,367 | 14,672 / 14,708 | $17.1443 / $11.3111 | 34.02% | $0.01605 / $0.01071 |

Costs are **estimates from recorded list prices**, not invoices. The all-tests
totals are computed from unrounded per-episode costs; summing the rounded
per-model subtotals produces slightly different fourth-decimal values. Cost per
successful task includes expenditure on unsuccessful attempts: $17.1443 / 1,068
= **$0.01605** base vs $11.3111 / 1,056 = **$0.01071** plugin, a **33.27%**
estimated reduction per successful task. Median wall time was essentially
unchanged (+0.25%); mean wall time increased 8.56% and is skewed by long-tail
episodes. No auxiliary model calls are made.

## Incident disclosure

Nemotron material set 4 hit zero-token provider failures when credits were
exhausted, and set 3 was contaminated at the end by the same condition. Sets 3
and 4 were rerun after funds were restored; sets 1 and 2 were kept. Interrupted
batches were replaced, not trimmed; no episodes were excluded from the final
retained matrix. The fail-fast runner removed/replaced the target set files
before rerunning, so the interrupted set-3/set-4 JSON files are not retained;
the abort marker, original/rerun console logs, and rerun completion marker are
published in [`benchmarks/data/v151/incident/`](benchmarks/data/v151/incident/README.md).

## Historical evidence

The earlier 1,120-episode v1.3.2 validation is retained in
`benchmarks/data/{general,material}.json` and `benchmarks/RESULTS.md` for
provenance only. It is not used for the v1.5.1 headline.

## Limitations (read before quoting)

- **Two models, one provider, one OS.** Both models ran through DeepInfra on Windows 11 with OpenCode v2.5.1. Provider and OS diversity remain limited.
- **No head-to-head competitor benchmark.** Comparisons are against native OpenCode only; no superiority claim is made. See [COMPETITIVE.md](COMPETITIVE.md).
- **Workload selection.** The material suite intentionally targets compressible work and is not representative of every task. The general suite is the broader estimate.
- **Step-count sampling.** Whole-task totals include model trajectory variance. Small tasks and Greenfield XL are noisy; observed completion differences are reported, not dismissed.
- **Estimator-based admission.** OpenCode exposes no provider tokenizer; admission uses conservative intervals. Zero observed violations is not a mathematical proof.
- **Monetary figures are estimates** from recorded list prices, not invoices. Provider cache pricing is included in the cost estimate via recorded cache-read rates; prompt-cache reuse behavior is not independently measured.
- **Interruption/rerun** is disclosed above.
- **Language coverage.** Some language checks verify text fidelity only, not compiled/executed behavior.
- **Runtime fidelity/recovery boundaries.** Not every transformation is expand-recoverable, JSON compaction is not universally lossless, superseded folds do not verify the later read succeeded, and reducer suspension state is shared. See [ARCHITECTURE.md](ARCHITECTURE.md#fidelity-and-recovery-boundaries).
- **Independent reproduction.** The evidence and tooling are public, but the experiments have not been independently reproduced by a third party.

## Evidence and reproduction

- Raw v1.5.1 episodes: `benchmarks/data/v151/{material,general}-{deepseek,nemotron}.json` (560 records each).
- Incident/rerun evidence: `benchmarks/data/v151/incident/`.
- Recomputed statistics: `benchmarks/verification/stats-v151.json` (per-model, per-suite, and all-tests; paired outcomes; median and mean wall times).
- Reproduce: [benchmarks/REPRODUCE.md](benchmarks/REPRODUCE.md) and [`repro/`](repro/README.md).
- Deterministic data: `benchmarks/data/offline.json`; captured requests: `repro/offline-requests.json`.
