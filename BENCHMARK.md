# Benchmark results and methodology

All figures below were recomputed from the raw episode records shipped in
[`benchmarks/data/`](benchmarks/data/) using
[`benchmarks/verification/verify-stats.mjs`](benchmarks/verification/verify-stats.mjs).
Run it yourself: `node benchmarks/verification/verify-stats.mjs`.

## Environment

| Item | Value |
|---|---|
| OpenCode | v2.5.1 desktop/CLI (`--standalone --format json --auto`) |
| Operating system | Windows 11 |
| Model | `deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731` |
| Pricing basis (estimates) | input $0.06/M, cache read $0.015/M, output $0.18/M |
| Measurement | Provider-reported `step_finish` token totals per episode |
| Verification | Each episode's project test suite executed after the run |
| Live-evidence build | v1.3.2 bundle, SHA-256 `B20F3915…` |
| Distributed artifact | v1.5.0 `feweroc.js`, SHA-256 `67F52EE5…` (security corrections; see build provenance) |

Two suites, each four independent batches of 14 categories × 5 repetitions ×
2 arms (base = no plugin, plug = plugin installed):

- **General all-category suite** — includes small-task categories.
- **Material-rich suite** — replaces the four smallest categories with large
  variants on the biggest fixtures (multi-phase sessions, heavy logs, large
  JSON API work). This suite intentionally targets compressible workloads and
  is **not** representative of every coding task.

## Headline results

| Suite | Episodes | Tokens measured | Pooled savings | 95% CI (project-cluster bootstrap) |
|---|---:|---:|---:|---|
| Material-rich | 560 | 119,666,383 | **34.5%** | 25.9–40.1% |
| General | 560 | 71,716,504 | **29.0%** | 17.0–35.7% |
| Combined | 1,120 | 191,382,887 | — | — |

Additional verified figures (material suite):

- Verified task completion: **268/280 plug vs 267/280 base**; general suite **268/280 vs 271/280**.
- Plugin errors: **0** in 1,120 episodes.
- Median paired-episode savings: 28.2% (material), 15.4% (general).
- Unweighted mean of per-category savings: 23.7% (material), 16.4% (general).
- Mean steps: 10.86 vs 11.60 (material); 8.37 vs 8.78 (general).
- Mean wall time: 37.9 s vs 38.6 s (material); 19.8 s vs 20.7 s (general).
- Estimated cost: $1.118 vs $1.479 (material); $0.701 vs $0.906 (general).
- Estimated cost per verified success: $0.00417 vs $0.00554 (material); $0.00262 vs $0.00334 (general).

## Build provenance: historical evidence vs distributed artifact

The live figures above were produced by the **v1.3.2** runtime bundle
(SHA-256 `B20F3915…`). The distributed **v1.5.0** artifact
(SHA-256 `67F52EE5…`) adds recovery authorization, retention bounds, path
hardening, and fidelity corrections. It is **not** byte-identical to the
historical build, and no new paid live campaign was run for it.

What was verified on the final artifact:

| Check | Result |
|---|---|
| Unit/integration tests | 58/58 pass (8 new recovery-security tests) |
| Deterministic identical-request benchmark | 60.49% estimated reduction, 0 observed request-growth violations |
| Behavior comparison on identical request sequences | 5 of 7 scenarios identical; 2 differ by 1 and 3 estimated tokens (estimator rounding) — no optimization-behavior change |
| Compression-heavy soak | 3 sessions × 110 turns, 330 requests, 240 admissions, 22 authorized recoveries, 30 cross-session denials, 0 exceptions |
| Routing overhead in soak | 26.6–27.3 ms average, 50.4–51.1 ms max (deadline 400 ms) |
| Heap growth | +2.7 MB over the soak |
| Artifact black-box test | pass |
| Clean-profile OpenCode install | pass |

Claims that require refreshed live validation: none of the percentage claims
are asserted as 1.5.0 measurements. They remain **historical v1.3.2
measurements** and are labeled as such wherever they appear.

## Per-category results

See [benchmarks/RESULTS.md](benchmarks/RESULTS.md) for full tables, including
every unfavorable category.

Summary of unfavorable findings:

- **General suite:** monorepo −38.7%, docsheavy −9.0%, pyexisting −4.0%, polyglot −3.3% (pooled per category). These are small-task categories where instrumented runs recorded zero plugin admissions; the negative averages are model step-count variance, matching an inert-plugin control.
- **Material suite:** greenfield-xl −45.6%. Acceptance is unreliable in **both** arms at this model tier; the fixture is excluded from support claims.
- **Whole-task variance:** individual batches ranged from +19.3% to +40.6%. All batches are published.

## Deterministic identical-request benchmark

Fixed request streams (real system prompt, real tool catalog, captured tool
outputs) routed through the plugin code with the plugin on and off. Counts use
the internal interval estimator, cross-checked with a bytes/4 estimator.

| Metric | Result |
|---|---:|
| Scenarios | 10 |
| Estimated tokens, baseline | 3,060,657 |
| Estimated tokens, plugin | 1,209,354 |
| Estimated reduction | **60.5%** |
| Bytes reduction | 57.5% |
| Request-growth violations under the estimator | **0** |

This benchmark measures the maximum effect on fixed request streams; it is not
a whole-task savings claim and its counts are estimator-based, not
provider-reported.

## Limitations (read before quoting)

- **Single model and provider.** Results do not establish equivalent savings on Claude, GPT, Gemini, DeepSeek-hosted variants, or others.
- **Single OS and OpenCode version.** Windows 11, OpenCode v2.5.1.
- **Workload selection.** The material suite over-represents compressible work. The general suite is the broader estimate; neither represents the entire OpenCode user population.
- **Step-count sampling.** Whole-task totals include model trajectory variance. ±1 step can move a small task by 20–40%. Instrumented runs and an inert-plugin control were used to separate plugin effects from sampling.
- **Estimator-based admission.** OpenCode exposes no provider tokenizer; admission uses conservative intervals. Zero observed violations is not a mathematical proof.
- **Monetary figures are estimates** from recorded list prices, not invoices.
- **Missing records.** Per-episode admission and recovery counts were not recorded in the public episode data; reducer-level attribution exists only as aggregate ablation evidence.
- **Routing overhead.** In the 110-turn, 3-session soak, routing averaged 26.6–27.3 ms per request (50.4–51.1 ms max). This is local CPU time; smaller requests are faster. The 400 ms deadline bounds the worst case.
- **Interrupted batch.** A shell timeout interrupted material suite set 3; 110/140 episodes were recovered exactly from the console log and the three unfinished categories were re-run in full (30 episodes). No episodes were excluded.
- **Language coverage.** Some language checks verify text fidelity only, not compiled/executed behavior.

## Evidence

- Raw episodes: `benchmarks/data/general.json`, `benchmarks/data/material.json`
- Deterministic run: `benchmarks/data/offline.json`
- Recomputed statistics: `benchmarks/verification/stats.json`
- Reproduce: [benchmarks/REPRODUCE.md](benchmarks/REPRODUCE.md)



