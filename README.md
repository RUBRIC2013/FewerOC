# FewerOC — Spend fewer tokens. Get more out of OpenCode.

<p align="center"><img src="assets/logo-512.png" width="128" alt="FewerOC logo"></p>

**FewerOC trims redundant old tool output from each OpenCode request — logs,
superseded reads, bulky JSON, duplicate results — so you stop paying to re-send
context the model has already seen.** One file, zero config, no telemetry, no
auxiliary model calls.

[![Free for personal and commercial use](https://img.shields.io/badge/license-proprietary%20freeware-blue)](LICENSE.txt)
[![npm](https://img.shields.io/npm/v/feweroc)](https://www.npmjs.com/package/feweroc)
[![OpenCode v2.5.1 validated](https://img.shields.io/badge/OpenCode-v2.5.1%20validated-brightgreen)](BENCHMARK.md)
[![Listed in HOL Registry](https://img.shields.io/badge/HOL%20Registry-listed-blue)](https://hol.org/guard/plugins?claim=rubric2013%2Ffeweroc)
[![Listed in awesome-ai-plugins](https://img.shields.io/badge/awesome--ai--plugins-listed-blue)](https://github.com/hashgraph-online/awesome-ai-plugins)
[![Listed in awesome-coding-agents](https://img.shields.io/badge/awesome--coding--agents-listed-blue)](https://github.com/kailiu42/awesome-coding-agents)
[![Listed in awesome-ai-coding-tools](https://img.shields.io/badge/awesome--ai--coding--tools-listed-blue)](https://github.com/launchapp-dev/awesome-ai-coding-tools)
[![Listed in ToolIndex](https://toolindex.org/badges/feweroc.svg)](https://toolindex.org/tools/feweroc/)

**Free for personal and commercial use · No telemetry · OpenCode V2**

## Install in one command

```sh
opencode plugin add feweroc
```

Run `/reload` if OpenCode is already open. Prefer a single file? [Download
`feweroc.js` v1.5.7](https://github.com/RUBRIC2013/FewerOC/releases/download/v1.5.7/feweroc.js),
copy it to `.opencode/plugins/feweroc.js`, and `/reload`. Manual install and
checksum steps are in [INSTALL.md](INSTALL.md).

This repository also carries an example/auto-load copy at
`.opencode/plugins/feweroc.js` (byte-identical to the release file) with a
minimal `.opencode/opencode.jsonc`, so opening this repo in OpenCode loads
FewerOC locally. If you clone the repo for development, delete or ignore that
copy if you also use the npm install — run only one install method per profile.

No account, no config file, no build step. OpenCode still needs whatever
connectivity and provider credentials its configured model requires; FewerOC
itself makes no network calls.

## See it work

![FewerOC terminal demo — install, reset, task, status (illustrative)](assets/demo.gif)

Illustrative example from a v1.5.5 live validation run — a medium Node project
with a 900-line test log and six model requests (v1.5.7 changes no optimization
logic):

```text
After /feweroc-reset                    After the task (/feweroc-status)
requests seen=0                         requests seen=6 · optimized=4 (66.7%)
estimated tokens saved≈0                estimated tokens saved≈68,292
                                        (54.6% of baseline on optimized requests)
```

`/feweroc-status` shows a local, same-request estimate of what FewerOC saved
since your last reset. It takes one command to see your own number.

![FewerOC status screenshot (illustrative example)](assets/screenshot-status.png)

![FewerOC install screenshot](assets/screenshot-install.png)

## Why it works

On every model request, a deterministic local router proposes smaller views of
old, completed tool results — collapsed logs, declaration skeletons for old
source reads, JSON compaction for safe values, folded superseded reads,
deduplicated results. A single admission gate recounts the entire candidate
request (including handles, recovery schema, and options) and commits only when
it is estimated smaller. Persisted OpenCode history is never modified.

- **Verified recovery where handles exist:** omission views that create handles carry a digest-verified `fw_…` handle; `feweroc_expand` returns original lines (16,000-character cap per range with continuation), a line range, or up to eight ranges while the artifact is authorized and unexpired.
- **Honest boundaries:** superseded-history folds, ANSI/progress stripping, repetition culling, and JSON compaction create no handles. JSON compaction is not lossless for duplicate keys, integers beyond IEEE-754 safe range, high-precision decimals, exponent/trailing-zero forms, or negative zero. See [ARCHITECTURE.md](ARCHITECTURE.md#fidelity-and-recovery-boundaries).
- **Diagnostics are pattern-retained:** shell/log omission and search grouping keep errors, warnings, locations, and expected/got values by text pattern; this is not a formal guarantee for every format.
- **No standing overhead when idle:** no tool schemas, handles, or system text are added when nothing is admitted (unit-tested; not a byte-for-byte wire proof for every OpenCode build).
- **Recovery is session/project-bound; suspension counters are shared** across sessions in the same profile.

## Limits

Read this before relying on the numbers. Full detail is in
[BENCHMARK.md](BENCHMARK.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

- **Two models, one provider (DeepInfra), one OS (Windows 11), OpenCode v2.5.1.** Other providers, operating systems, and models are unverified.
- **Live-matrix build:** the 2,240-episode live matrix was measured on **v1.5.1** (`F8A8E4…`), not rerun on v1.5.7. v1.5.7 changes no optimization logic from v1.5.6 (version banner, repository links, and npm metadata only) and is verified by 62/62 tests, deterministic benchmark, and replay.
- **No head-to-head competitor benchmark.** Comparisons are against native OpenCode only; no superiority claim is made. See [COMPETITIVE.md](COMPETITIVE.md).
- **Observed completion is not proven equivalent.** The −1.07 percentage-point difference is reported, not dismissed as sampling noise; no formal equivalence test was performed.
- **Wall time:** median 14,672 → 14,708 ms (+0.25%); mean 29,815 → 32,367 ms (+8.56%). No speed improvement is claimed.
- **No prompt-cache guarantee:** views are deterministic per request, but transforming an older span can change the request prefix from that point.
- **Monetary figures are estimates** from recorded provider list prices, not invoices.
- **Small tasks can be intentionally untouched**; some general-suite small-task categories are negative, and Greenfield XL is unreliable for Nemotron.
- **Interruption disclosed:** Nemotron material set 4 hit zero-token provider failures when credits were exhausted, and set 3 was contaminated at the end; sets 3–4 were rerun after funds were restored, sets 1–2 were kept. Interrupted batches were replaced, not trimmed, so no episodes were excluded from the final retained matrix. Available rerun markers and logs are in [benchmarks/data/v151/incident/](benchmarks/data/v151/incident/README.md).
- **Security review is internal**, not independent; the evidence has not been independently reproduced by a third party.

## What's new in v1.5.7

v1.5.7 is a **packaging and repository-metadata release — no
optimization-logic changes** from v1.5.6 (only the artifact version banner
changes):

- **Repository moved to [`RUBRIC2013/FewerOC`](https://github.com/RUBRIC2013/FewerOC):**
  README links, release downloads, the HOL Registry claim link, and
  `package.json` (`homepage`, `repository`, `bugs`) now point to the new
  repository. The full version history (v1.5.0 → v1.5.7) and release assets
  live there.
- **npm metadata refresh:** [`feweroc`](https://www.npmjs.com/package/feweroc)
  now at **1.5.7** with the same 4-file tarball (`feweroc.js`, `LICENSE.txt`,
  `README.md`, `package.json`), updated repository/homepage/bugs links, and
  `feweroc.js` byte-identical to the v1.5.7 GitHub release asset. The existing
  package name and install command (`opencode plugin add feweroc`) are
  unchanged — no new package name was created.
- **Validation on v1.5.7:** **62/62 tests pass**; deterministic benchmark and
  replay unchanged from v1.5.6 (same routing code). The 2,240-episode live
  matrix was **not rerun**; it remains attributed to v1.5.1 (see Limits).
- **Author credit:** the `package.json` `author` field still credits
  `DanielStrandt`; the `LICENSE.txt` is unchanged (proprietary freeware, free for
  personal and commercial use).

## What's new in v1.5.6

v1.5.6 is a **packaging release — no optimization-logic changes** from v1.5.5
(only the artifact version banner changes):

- **npm package:** [`feweroc`](https://www.npmjs.com/package/feweroc) 1.5.6
  (install with `opencode plugin add feweroc`); the tarball's `feweroc.js` is
  byte-identical to the GitHub release asset.
- **In-repo OpenCode example:** `.opencode/plugins/feweroc.js` (byte-identical
  auto-load copy) plus a minimal `.opencode/opencode.jsonc`.
- **Launch assets:** logo, screenshots, terminal demo GIF, and social preview
  under [`assets/`](assets/).
- **Validation on v1.5.6:** **62/62 tests pass**; deterministic benchmark and
  replay unchanged from v1.5.5 (same routing code). The 2,240-episode live
  matrix was **not rerun**; it remains attributed to v1.5.1 (see Limits).

v1.5.5 includes **all changes since v1.5.1**; v1.5.2–v1.5.4 were internal builds
folded into that release:

- **Large-context risk-floor fix:** the omission risk floor now scales with the
  mutable envelope being changed (3% for long sessions, 6% for sessions under 16
  spans), not the whole request. Previously a huge context with a small
  compressible tool output could never clear the floor (for example 3% of a
  2.3M-token request = 70k tokens required while the compressible span was only
  ~8k), so every candidate became `below_threshold`.
- **Large-context deadline fix:** the internal token estimator was rewritten to
  an equivalent manual scanner (verified identical on 5,057 sample texts), making
  large-context routing several times faster. The cooperative candidate-generation
  budget is now **1,500 ms** (was 400 ms), and a request that has already passed
  the whole-request admission gate is applied instead of being discarded for
  exceeding the deadline after the gate was computed.
- **Status/reset fixes:** `/feweroc-reset` starts at zero and stays at zero until
  real requests arrive; status/reset report prompts are excluded from counters;
  stats writes are snapshotted and serialized; status reports estimated savings,
  percent of baseline, average per optimized request, and top contributors.
- **Includes the provider-metadata protection fix:** local tool results carrying
  `providerMetadata` are eligible again; provider-owned results are protected by
  `providerExecuted === true` or non-null `native` metadata. Cache hints and
  opaque content remain protected.
- **Validation on v1.5.5:** **62/62 tests**; deterministic benchmark **60.49%**
  (7 scenarios, 0 observed request-growth violations); replay **57.6%**
  serialized-byte reduction.

## Live evidence (validated on the v1.5.1 build)

**The 2,240-episode live matrix was measured on v1.5.1 (`F8A8E4…`), not rerun on
v1.5.7.** v1.5.7 changes no optimization logic from v1.5.6 (version banner,
repository links, and npm metadata only), and none of these versions makes
provider calls.

**2,240 live coding episodes** across two tested model families, two suites, and
four independent sets per suite/model. **813,202,056 provider-reported tokens
measured.** Each episode underwent functional verification.

- **39.3% pooled token savings** — token-weighted reduction in provider-reported tokens across all tests, counting cache reads at full weight (cache reads were 79.6% of baseline tokens); 95% CI 30.0–45.4%. Excluding cache reads, non-cached tokens fell 11.5% (see below).
- **34.0% lower estimated API cost** — $17.14 → $11.31 at recorded list prices (not invoices)
- **33.3% lower estimated cost per successful task** — $0.01605 → $0.01071, including unsuccessful attempts
- **Completion:** 1,056/1,120 plugin (94.3%) vs 1,068/1,120 baseline (95.4%); observed difference −1.07 percentage points (not an equivalence claim)
- **0 plugin errors** in 1,120 plugin-enabled episodes
- **Deterministic benchmark:** 60.5% estimated reduction, 7 scenarios, 0 observed request-growth violations under the stated estimator

| Model | Material-rich | General | Combined |
|---|---:|---:|---:|
| DeepSeek V4 Flash | **29.65%** (CI 22.5–33.6%) | **28.54%** (CI 12.4–37.0%) | **29.24%** |
| Nemotron 3.5 Lightning | **45.63%** (CI 28.7–51.2%) | **36.05%** (CI 10.3–47.0%) | **42.11%** |

The 39.3% figure is token-weighted and influenced by Nemotron's larger baseline
token consumption. Quote the per-model range (29.2%–42.1%) when naming a model.
Some general-suite small-task categories are negative, and Greenfield XL is
unreliable for Nemotron. Full tables: [benchmarks/RESULTS-v151.md](benchmarks/RESULTS-v151.md).

**What the 39.3% counts.** It is the reduction across all provider-reported
tokens (input + cache reads + cache writes + output), with cache reads weighted
the same as uncached input. Baseline cache reads were 402,731,200 of
505,956,460 tokens (79.6%). Excluding cache reads, non-cached tokens were
103,225,260 baseline vs 91,347,868 with FewerOC — an 11.5% reduction. Cost
estimates use the recorded cache-read prices and fell 34.0% overall, so token
and cost percentages are not interchangeable.

## Status and reset commands

- `/feweroc-status` shows a local estimate since the last reset: requests seen,
  optimized requests, estimated tokens saved, percent of baseline on optimized
  requests, average saved per optimized request, modules, and rejection reasons.
- `/feweroc-reset` resets counters to zero and persists the zero state. Its own
  report prompt and the status report prompt are excluded from counters.
- Counters are shared across sessions in the same OpenCode profile.
- Both slash commands send a report prompt through OpenCode and may consume
  ordinary model tokens; automatic optimization makes no auxiliary model calls.
- Figures are conservative same-request estimates from the internal estimator,
  not provider-reported token counts or whole-task guarantees.

## Reproducibility

Fixtures, exact prompts, the sanitized A/B harness, acceptance tests, raw episode
records, captured deterministic requests, a black-box replay tool, and statistical
verifiers are published in [repro/](repro/README.md) and
[benchmarks/](benchmarks/). The experiments have not been independently
reproduced by a third party.

Artifact to verify: `feweroc.js` v1.5.7, 81,459 bytes, SHA-256
`2500FCFFDF8AC475EFDB47AA4A77B56AC402885E1A8F4E5698293FC8AC9F3BDD`.

## Documentation

| Document | Contents |
|---|---|
| [INSTALL.md](INSTALL.md) | Install, upgrade, uninstall, verify checksum |
| [FAQ.md](FAQ.md) | Common questions and limits |
| [ARCHITECTURE.md](ARCHITECTURE.md) | 28-component design, protections, fidelity boundaries |
| [BENCHMARK.md](BENCHMARK.md) | Results, methodology, operational figures, limitations |
| [benchmarks/RESULTS-v151.md](benchmarks/RESULTS-v151.md) | Full v1.5.1 live per-category tables |
| [benchmarks/REPRODUCE.md](benchmarks/REPRODUCE.md) | Recompute statistics and reproduce runs |
| [repro/README.md](repro/README.md) | Fixtures, prompts, harness, replay |
| [COMPETITIVE.md](COMPETITIVE.md) | Competitive scope |
| [SECURITY.md](SECURITY.md) | Security model and reporting |
| [PRIVACY.md](PRIVACY.md) | Local storage, retention, cleanup |
| [SUPPORT.md](SUPPORT.md) | Support and issue template |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [release/RELEASE_NOTES.md](release/RELEASE_NOTES.md) | This release |

---

**If FewerOC saved you tokens, a star helps others find it: [⭐ Star RUBRIC2013/FewerOC](https://github.com/RUBRIC2013/FewerOC).**

*FewerOC is an independent project, not affiliated with or endorsed by OpenCode
or any model provider. Benchmark figures describe the validated environment and
workload; your results will vary. Admission is estimator-based and does not
guarantee whole-task token or cost reductions for every workload.*
