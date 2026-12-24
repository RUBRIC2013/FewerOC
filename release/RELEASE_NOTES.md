# FewerOC 1.5.7 — release notes

**Proprietary freeware — free for personal and commercial use.**

This is a **packaging and repository-metadata release**: it changes **no
optimization logic** from v1.5.6 (only the artifact version banner). FewerOC
installs with one command:

```sh
opencode plugin add feweroc
```

v1.5.6 added the npm package and the in-repo OpenCode example; v1.5.5 included
**all optimization changes since v1.5.1** (v1.5.2 provider-metadata protection
fix, v1.5.3 status/reset fixes, v1.5.4 large-context deadline and estimator
performance fixes, and the v1.5.5 risk-floor fix). v1.5.2–v1.5.4 were internal
builds folded into v1.5.5.

- Artifact: `feweroc.js`, **81,459 bytes**
- SHA-256: `2500FCFFDF8AC475EFDB47AA4A77B56AC402885E1A8F4E5698293FC8AC9F3BDD`
- npm: [`feweroc@1.5.7`](https://www.npmjs.com/package/feweroc) — the tarball's
  `feweroc.js` is byte-identical to this release asset (same SHA-256).
- Repository: [`RUBRIC2013/FewerOC`](https://github.com/RUBRIC2013/FewerOC)

## What changed in v1.5.7

- **Repository move:** the project repository is now
  [`RUBRIC2013/FewerOC`](https://github.com/RUBRIC2013/FewerOC). README links,
  release downloads, the HOL Registry claim link, and `package.json`
  (`homepage`, `repository`, `bugs`) now point to the new repository.
- **npm metadata refresh:** the existing npm package `feweroc` is republished
  as **1.5.7** with the updated repository/homepage/bugs metadata and README
  links. The package name and `opencode plugin add feweroc` install command are
  unchanged — no new npm package name was created. The 4-file tarball remains
  `feweroc.js`, `LICENSE.txt`, `README.md`, `package.json` with zero runtime
  dependencies and license `SEE LICENSE IN LICENSE.txt`.
- **Version banner only:** `/*! FewerOC 1.5.7 …` — routing, admission, and
  provider-call behavior are unchanged from v1.5.6.
- **Unchanged:** proprietary freeware license (`LICENSE.txt`), benchmark
  evidence and caveats, author credit in `package.json` (`DanielStrandt`).

## Carried forward from v1.5.6 (unchanged in v1.5.7)

- **npm package (root `package.json`):** name `feweroc`, license
  `SEE LICENSE IN LICENSE.txt` (proprietary freeware; not open source),
  `main`/`exports` pointing at `feweroc.js`, `files` limited to the plugin
  entry, `LICENSE.txt`, and `README.md`, keywords including `opencode-plugin`,
  repository/homepage/bugs pointing at the GitHub repo, zero runtime
  dependencies. Install with `opencode plugin add feweroc` or by adding
  `"feweroc"` to `plugins` in `opencode.json`.
- **In-repo OpenCode example:** `.opencode/plugins/feweroc.js` (byte-identical
  auto-load copy of the release file) and a minimal `.opencode/opencode.jsonc`.
  Opening a clone of this repository in OpenCode loads FewerOC locally; do not
  combine it with an npm install in the same profile.
- **Launch assets** under `assets/`: 512×512 logo, install/status screenshots,
  a 20-second terminal demo GIF, and the 1280×640 social preview source.

## Carried forward from v1.5.5 (unchanged optimization behavior)

- **Large-context risk-floor fix (v1.5.5):** the omission risk floor now scales
  with the mutable envelope being changed (3% for sessions ≥16 spans, 6% for
  shorter sessions), not the whole request. Previously a huge context with a
  small compressible tool output could never clear the floor (for example 3% of
  a 2.3M-token request = 70k tokens required while the compressible span was
  only ~8k), so every candidate became `below_threshold`.
- **Large-context deadline fix (v1.5.4):** the internal token estimator was
  rewritten as an equivalent manual scanner (verified identical estimates on
  5,057 sample texts), making large-context routing several times faster. The
  cooperative candidate-generation budget is now **1,500 ms** (was 400 ms).
  Once the whole-request admission gate has been computed, the request is
  applied instead of being discarded for exceeding the deadline after the gate.
- Optimized `statusLine` to scan lines rather than run a whole-text `.*` regex.
- **Status/reset fixes (v1.5.3):** `/feweroc-reset` starts at zero and stays at
  zero until real requests arrive; status/reset report prompts are routed with a
  throwaway stats copy and excluded from counters; stats writes are snapshotted
  and serialized. `/feweroc-status` shows requests seen/optimized, estimated
  tokens saved and percent of baseline on optimized requests, average saved per
  optimized request, baseline/committed estimates, top span contributors,
  rejection reasons, and shared-counter/local-estimate notes.
- **Provider-metadata protection fix (unpublished v1.5.2 build; included since
  v1.5.5):** local tool results carrying `providerMetadata` are eligible again;
  provider-owned results are protected by `providerExecuted === true` or
  non-null `native` metadata. Cache hints, opaque media/file content, non-string
  errors, and unknown result types remain protected.

## Validation on v1.5.7

- Unit/integration tests: **62/62 pass** (identical routing code to v1.5.6;
  banner-only artifact change).
- Deterministic benchmark: **60.49%** estimated reduction, **7 scenarios**,
  **0** observed request-growth violations under the stated estimator.
- Black-box replay: **57.6%** serialized-byte reduction (8,733,255 → 3,701,383).

## Live validation evidence (v1.5.1 build)

The 2,240-episode live matrix was **not rerun for v1.5.7** (nor for v1.5.6 or
v1.5.5). Those results belong to the v1.5.1 build (`feweroc.js`, 78,246 bytes,
SHA-256 `F8A8E4BA53B0A22FBB7FE0EF0403D1A219E95017AC0196E9E1FCEE930013FD81`):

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

- Live matrix: two models, **one provider (DeepInfra)**, **one OS (Windows 11)**, OpenCode v2.5.1. v1.5.7 was not rerun through the live matrix.
- **No head-to-head competitor benchmark**; comparisons are against native OpenCode only. See `COMPETITIVE.md`.
- Greenfield XL remains unreliable for Nemotron; some general-suite small-task categories are negative.
- Admission is estimator-based, not a provider-tokenizer proof. Whole-task token or cost reductions are not guaranteed. Status figures are conservative same-request estimates, not provider-reported counts.
- Counters are shared across sessions in the same OpenCode profile.
- JSON compaction is not universally lossless; `FewerHistoryReducer` folds and non-handle reductions are not expand-recoverable; superseded folds do not verify the later read succeeded. See `ARCHITECTURE.md`.
- Reducer suspension uses shared local counters, not per-session isolation. `/feweroc-status` and `/feweroc-reset` send a prompt and may consume ordinary model tokens. The 1,500 ms budget is a cooperative check, not a hard preemptive bound. No explicit prompt-cache guarantee.
- Security review is internal, not independent. No independent reproduction has been performed.
- One interruption is disclosed: Nemotron material set 4 hit zero-token provider failures when credits were exhausted, and set 3 was contaminated at the end by the same condition. Sets 3–4 were rerun after funds were restored; sets 1–2 were kept. Interrupted batches were replaced, not trimmed; no episodes were excluded from the final retained matrix. Available rerun evidence is in `benchmarks/data/v151/incident/`.

## Licensing

Proprietary freeware, sole license, no prior public license grant. See
`LICENSE.txt`. A short license notice is embedded in the artifact header. No
legal certification is claimed.

## Upgrading

Recommended: `opencode plugin add feweroc`, then `/reload` — or remove any old
manual copy first. For a manual install, remove any old `feweroc.ts` file from
`.opencode/plugins/` (project and global folders), replace old `feweroc.js`
with the v1.5.7 file, and run `/reload`. Do not leave both files installed, and
do not combine an npm install with a manual file copy in the same profile. Old
pre-1.5 builds could treat mere `providerMetadata` presence as protection and
admit nothing.

Recovery artifacts created by older versions may be unavailable under the
current session/project authorization and retention rules (session/project
binding, 512,000-character persistence cap, 200-entry index, 7-day TTL); if a
handle is rejected, re-read or re-run the original tool to recreate it. Native
OpenCode history is not modified by upgrading.
