# FewerOC 1.5.3 — release notes

**Proprietary freeware — free for personal and commercial use.**

This release includes **all changes since v1.5.1**: the v1.5.2 provider-metadata
protection compatibility fix and the v1.5.3 status/reset accounting and
reporting fixes. v1.5.2 was not published separately.

- Artifact: `feweroc.js`, **80,343 bytes**
- SHA-256: `A38A94AE072E699845FAEB39FD1836CC6F0E88173B3F7C6D78293A2AA60F6E10`

## What changed

- **`/feweroc-reset` starts at zero and stays at zero.** Status and reset report
  prompts are detected by their local-report marker and routed with a throwaway
  stats copy, so they no longer add a full-history routing delta or change the
  last decision. An immediate `/feweroc-status` shows zero until real requests
  arrive.
- **Stats persistence is serialized** with snapshotted writes, so an older
  in-flight write cannot overwrite a reset.
- **`/feweroc-status` improved:** shows requests seen, optimized count and
  percentage, estimated tokens saved and percent of baseline on optimized
  requests, average saved per optimized request, baseline/committed estimates,
  top span contributors, rejection reasons sorted by count, and explicit
  shared-counter/local-estimate notes. Reset sets last decision to `reset`.
- **Provider-metadata protection fix (unpublished v1.5.2 build; included here):**
  local tool results carrying `providerMetadata` are eligible again;
  provider-owned results are protected by `providerExecuted === true` or
  non-null `native` metadata. Cache hints, opaque media/file content, non-string
  errors, and unknown result types remain protected.
- Version/banner updated to 1.5.3; banner encoding is UTF-8.

## Validation on v1.5.3

- Unit/integration tests: **60/60 pass**.
- Deterministic benchmark: **60.49%** estimated reduction, **7 scenarios**,
  **0** observed request-growth violations under the stated estimator.
- Black-box replay: **57.6%** serialized-byte reduction (8,733,255 → 3,701,383).

## Live validation evidence (v1.5.1 build)

The 2,240-episode live matrix was **not rerun for v1.5.3**. Those results belong
to the v1.5.1 build (`feweroc.js`, 78,246 bytes, SHA-256
`F8A8E4BA53B0A22FBB7FE0EF0403D1A219E95017AC0196E9E1FCEE930013FD81`):

- Total tokens measured: **813,202,056** (505,956,460 base → 307,245,596 plugin; 198,710,864 saved).
- DeepSeek V4 Flash: **29.65%** material-rich, **28.54%** general (combined 29.24%).
- Nemotron 3.5 Lightning: **45.63%** material-rich, **36.05%** general (combined 42.11%).
- All tests token-weighted: **39.27%** (95% CI 30.0–45.4%).
- Verified completion: **1,056/1,120 plugin vs 1,068/1,120 base** (94.29% vs 95.36%; difference −1.07 percentage points, an observed difference rather than an equivalence claim). Each episode underwent functional verification; not every episode passed.
- Paired completion outcomes: **1,019 both verified, 49 baseline-only, 37 plugin-only, 15 neither**.
- **0 plugin errors** across 2,240 episodes.
- Estimated cost: **$17.14 → $11.31** overall (**34.0%** saved; exact raw-cost totals **$17.1443 → $11.3111**, **34.02%**; estimates from recorded list prices, not invoices). Cost per successful task: **$0.01605 → $0.01071** (**33.27%** lower, including unsuccessful attempts).
- Median execution time: **14,672 → 14,708 ms** (+0.25%); mean **29,815 → 32,367 ms** (+8.56%). No speed improvement is claimed.

## Scope and known limitations

- Live matrix: two models, **one provider (DeepInfra)**, **one OS (Windows 11)**, OpenCode v2.5.1. v1.5.3 was not rerun through the live matrix.
- **No head-to-head competitor benchmark**; comparisons are against native OpenCode only. See `COMPETITIVE.md`.
- Greenfield XL remains unreliable for Nemotron; some general-suite small-task categories are negative.
- Admission is estimator-based, not a provider-tokenizer proof. Whole-task token or cost reductions are not guaranteed. Status figures are conservative same-request estimates, not provider-reported counts.
- Counters are shared across sessions in the same OpenCode profile.
- JSON compaction is not universally lossless; `FewerHistoryReducer` folds and non-handle reductions are not expand-recoverable; superseded folds do not verify the later read succeeded. See `ARCHITECTURE.md`.
- Reducer suspension uses shared local counters, not per-session isolation. `/feweroc-status` and `/feweroc-reset` send a prompt and may consume ordinary model tokens. The 400 ms deadline is a cooperative check, not a hard bound. No explicit prompt-cache guarantee.
- Security review is internal, not independent. No independent reproduction has been performed.
- One interruption is disclosed: Nemotron material set 4 hit zero-token provider failures when credits were exhausted, and set 3 was contaminated at the end by the same condition. Sets 3–4 were rerun after funds were restored; sets 1–2 were kept. Interrupted batches were replaced, not trimmed; no episodes were excluded from the final retained matrix. Available rerun evidence is in `benchmarks/data/v151/incident/`.

## Licensing

Proprietary freeware, sole license, no prior public license grant. See
`LICENSE.txt`. A short license notice is embedded in the artifact header. No
legal certification is claimed.

## Upgrading

Remove any old `feweroc.ts` file from `.opencode/plugins/` (project and global
folders), replace old `feweroc.js` with the v1.5.3 file, and run `/reload`. Do not
leave both files installed. Old pre-1.5 builds could treat mere
`providerMetadata` presence as protection and admit nothing.

Recovery artifacts created by older versions may be unavailable under the
current session/project authorization and retention rules (session/project
binding, 512,000-character persistence cap, 200-entry index, 7-day TTL); if a
handle is rejected, re-read or re-run the original tool to recreate it. Native
OpenCode history is not modified by upgrading.
