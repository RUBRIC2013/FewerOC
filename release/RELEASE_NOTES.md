# FewerOC 1.5.1 — release notes

**Proprietary freeware — free for personal and commercial use.**

This is a validation and documentation release. **No optimization-logic changes**
were made relative to 1.5.0; the artifact version/banner changed and the full
two-model matrix was run on the v1.5.1 build.

- Artifact: `feweroc.js`, 78,246 bytes
- SHA-256: `F8A8E4BA53B0A22FBB7FE0EF0403D1A219E95017AC0196E9E1FCEE930013FD81`

## Validation results

| Model | Suite | Episodes | Base tokens | Plugin tokens | Pooled savings | 95% CI |
|---|---|---:|---:|---:|---:|---|
| DeepSeek V4 Flash | Material-rich | 560 | 69,406,041 | 48,823,969 | **29.65%** | 22.5–33.6% |
| DeepSeek V4 Flash | General | 560 | 41,984,295 | 30,001,197 | **28.54%** | 12.4–37.0% |
| Nemotron 3.5 Lightning | Material-rich | 560 | 249,621,582 | 135,731,334 | **45.63%** | 28.7–51.2% |
| Nemotron 3.5 Lightning | General | 560 | 144,944,542 | 92,689,096 | **36.05%** | 10.3–47.0% |
| **All tests** | **All suites** | **2,240** | **505,956,460** | **307,245,596** | **39.27%** | 30.0–45.4% |

- Total tokens measured: **813,202,056**.
- Verified completion: **1,056/1,120 plugin vs 1,068/1,120 base** (94.29% vs 95.36%; difference −1.07 percentage points, an observed difference rather than an equivalence claim). Each episode underwent functional verification; not every episode passed.
- Paired completion outcomes: **1,019 both verified, 49 baseline-only, 37 plugin-only, 15 neither**. No formal equivalence test was performed.
- **0 plugin errors** across 2,240 episodes.
- Deterministic benchmark: **60.5%** estimated reduction, **7 scenarios**, **0** observed request-growth violations.
- Tests: **58/58**.
- Estimated cost: **$17.14 → $11.31** overall (**34.0%** saved; exact raw-cost totals **$17.1443 → $11.3111**, **34.02%**; estimates from recorded list prices, not invoices).
- Estimated cost per successful task: **$0.01605 → $0.01071** (**33.27%** lower, including unsuccessful attempts).
- Median execution time: **14,672 → 14,708 ms** (+0.25%); mean **29,815 → 32,367 ms** (+8.56%). No speed improvement is claimed.

The 39.3% all-tests figure is token-weighted; per-model combined results are
29.2% (DeepSeek) and 42.1% (Nemotron). Report them separately when quoting a
specific model.

## Reproducibility

The public `repro/` pack includes the fixture generator, exact prompts, the
sanitized A/B harness, greenfield acceptance tests, captured deterministic
requests, a black-box replay tool, and a statistical verifier. Raw v1.5.1
episode records, incident/rerun evidence, and the verifier are in
`benchmarks/data/v151/` and `benchmarks/verification/`. The experiments have not
been independently reproduced by a third party.

## Scope and known limitations

- Two models, **one provider (DeepInfra)**, **one OS (Windows 11)**, OpenCode v2.5.1.
- **No head-to-head competitor benchmark**; comparisons are against native OpenCode only. See `COMPETITIVE.md`.
- Greenfield XL remains unreliable for Nemotron; some general-suite small-task categories are negative.
- Admission is estimator-based, not a provider-tokenizer proof. Whole-task token or cost reductions are not guaranteed.
- JSON compaction is not universally lossless (duplicate keys, integers outside IEEE-754 safe range, high-precision decimals, exponent/trailing-zero forms, negative zero, and ambiguous schema-once headers). `FewerHistoryReducer` folds and non-handle reductions (ANSI/progress stripping, repetition/pattern culling, JSON compaction) are not expand-recoverable; superseded folds do not verify the later read succeeded. See `ARCHITECTURE.md`.
- Reducer suspension uses shared local counters, not per-session isolation. `/feweroc-status` and `/feweroc-reset` send a prompt and may consume ordinary model tokens. The 400 ms deadline is a cooperative check, not a hard bound. No explicit prompt-cache guarantee.
- Security review is internal, not independent.
- One interruption is disclosed: Nemotron material set 4 hit zero-token provider failures when credits were exhausted, and set 3 was contaminated at the end by the same condition. Sets 3–4 were rerun after funds were restored; sets 1–2 were kept. Interrupted batches were replaced, not trimmed; no episodes were excluded from the final retained matrix. Available rerun evidence is in `benchmarks/data/v151/incident/`.

## Licensing

Proprietary freeware, sole license, no prior public license grant. See
`LICENSE.txt`. A short license notice is embedded in the artifact header. No
legal certification is claimed.

## Upgrading

Replace the plugin file and run `/reload`. Recovery artifacts created by older
versions may be unavailable under the current session/project authorization and
retention rules (session/project binding, 512,000-character persistence cap,
200-entry index, 7-day TTL); if a handle is rejected, re-read or re-run the
original tool to recreate it. Native OpenCode history is not modified by
upgrading.
