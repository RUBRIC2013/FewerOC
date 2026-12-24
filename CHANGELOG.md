# Changelog

## 1.5.7 — repository move to RUBRIC2013/FewerOC and npm metadata refresh (packaging release)

- **No optimization-logic changes** from v1.5.6. The only runtime-artifact
  change is the version banner (1.5.6 → 1.5.7).
- Repository moved to [`RUBRIC2013/FewerOC`](https://github.com/RUBRIC2013/FewerOC):
  README links, release downloads, the HOL Registry claim link, and
  `package.json` `homepage`/`repository`/`bugs` now point to the new repository.
- npm package [`feweroc`](https://www.npmjs.com/package/feweroc) republished as
  **1.5.7** (same package name and `opencode plugin add feweroc` install
  command; no new package name) with updated repository metadata. The npm
  tarball's `feweroc.js` is byte-identical to the GitHub v1.5.7 release asset.
- Tests: **62/62 pass** on the v1.5.7 build; deterministic benchmark and replay
  unchanged from v1.5.6 (60.49%, 7 scenarios, 0 request-growth violations;
  replay 57.6% serialized-byte reduction).
- Live matrix remains attributed to v1.5.1 (`F8A8E4…`); not rerun for v1.5.7.
- `LICENSE.txt` unchanged (proprietary freeware, free for personal and
  commercial use; not open source). `package.json` `author` still credits
  DanielStrandt.

## 1.5.6 — npm package and in-repo OpenCode example (packaging release)

- **No optimization-logic changes** from v1.5.5. The only runtime-artifact
  change is the version banner (1.5.5 → 1.5.6).
- Added a root `package.json` publishing FewerOC as the npm package
  [`feweroc`](https://www.npmjs.com/package/feweroc) (`opencode plugin add feweroc`);
  proprietary freeware license referenced as `SEE LICENSE IN LICENSE.txt`; zero
  runtime dependencies. The npm tarball's `feweroc.js` is byte-identical to the
  GitHub release asset.
- Added an in-repo OpenCode example: `.opencode/plugins/feweroc.js`
  (byte-identical auto-load copy) and a minimal `.opencode/opencode.jsonc`.
- Added launch assets under `assets/`: 512×512 logo, install/status
  screenshots, a 20-second terminal demo GIF, and the 1280×640 social preview
  source image.
- Tests: **62/62 pass** on the v1.5.6 build; deterministic benchmark and replay
  unchanged from v1.5.5 (60.49%, 7 scenarios, 0 request-growth violations;
  replay 57.6% serialized-byte reduction).
- Live matrix remains attributed to v1.5.1 (`F8A8E4…`); not rerun for v1.5.6.

## 1.5.5 — risk-floor fix for large contexts (includes all changes since 1.5.1)

- Fixed the omission risk floor: it now scales with the mutable envelope being
  changed (3% for sessions ≥16 spans, 6% for shorter sessions), not the whole
  request. Previously a huge context with a small compressible tool output could
  never clear the floor (e.g. 3% of a 2.3M-token request = 70k tokens required
  while the compressible span was only ~8k), so every candidate became
  `below_threshold`. Added a regression test for this case.
- Tests: **62/62 pass**.
- Includes v1.5.4 large-context deadline/estimator fixes, v1.5.3 status/reset
  fixes, and v1.5.2 provider-metadata protection fix (v1.5.2–v1.5.4 were
  internal builds folded into this release).
- Deterministic benchmark: 60.49%, 7 scenarios, 0 request-growth violations;
  replay 57.6% serialized-byte reduction.
- Live matrix remains attributed to v1.5.1 (`F8A8E4…`); not rerun for v1.5.5.

## 1.5.4 — large-context deadline and estimator performance fixes (unpublished; folded into 1.5.5)

- This release was not published separately; its changes are included in 1.5.5.
- Rewrote the internal token estimator as an equivalent manual scanner
  (verified identical estimates on 5,057 sample texts). Large-context routing is
  several times faster; a synthetic ~1.3M-estimated-token request dropped from
  ~610 ms to ~170 ms.
- Cooperative candidate-generation budget raised from 400 ms to **1,500 ms**.
- Removed the post-gate deadline rejection: once the whole-request admission
  gate has been computed, applying is cheap and completed work is no longer
  discarded for exceeding the budget after the gate. This fixes large rewrite
  sessions where every request was rejected by `deadline`.
- Optimized `statusLine` to scan lines instead of matching a whole-text `.*`
  regex.
- Added a regression test for a large rewrite context admitted under the
  cooperative budget. Tests: **61/61 pass**.
- Includes v1.5.2 provider-metadata protection fix and v1.5.3 status/reset
  fixes.
- Deterministic benchmark: 60.49% (value-equivalent estimator; routing unchanged
  from v1.5.2), 7 scenarios, 0 observed request-growth violations. Replay on
  v1.5.4: 57.6% serialized-byte reduction.
- The 2,240-episode live matrix was not rerun for v1.5.4; live evidence remains
  attributed to v1.5.1 (`F8A8E4…`).

## 1.5.3 — status/reset accounting fixes (unpublished; folded into 1.5.5)

- This release was not published separately; its changes are included in 1.5.4.
- `/feweroc-reset` now starts at zero and stays at zero until real requests
  arrive. Status/reset report prompts are detected by their report marker and
  routed with a throwaway stats copy, so they cannot add a full-history routing
  delta or change the last decision.
- Stats persistence is snapshotted and serialized so an older in-flight write
  cannot overwrite a reset.
- `/feweroc-status` output improved: requests seen/optimized percentage,
  estimated tokens saved, percent of baseline on optimized requests, average
  saved per optimized request, baseline/committed estimates, top span
  contributors, rejection reasons sorted by count, and explicit shared-counter /
  local-estimate notes. Reset sets last decision to `reset`.
- Includes the v1.5.2 provider-metadata protection fix (unpublished 1.5.2 build;
  folded into 1.5.3).
- Tests: **60/60 pass** (added reset/status report-prompt regression test).
- Deterministic benchmark: 60.49% (routing unchanged from v1.5.2), 7 scenarios,
  0 observed request-growth violations. Replay on v1.5.3: 57.6% serialized-byte
  reduction.
- The 2,240-episode live matrix was not rerun for v1.5.3; live evidence remains
  attributed to v1.5.1 (`F8A8E4…`).

## 1.5.2 — provider metadata protection compatibility fix (unpublished; folded into 1.5.5)

- Fixed over-protection of local tool results: `providerMetadata` attached to
  every tool-result part no longer marks the span protected. Provider-owned
  results are protected by `providerExecuted === true` or non-null `native`
  metadata; cache hints, opaque media/file content, non-string errors, and
  unknown result types remain protected. `providerMetadata` is preserved on
  replaced local parts.
- Added regression tests for `providerMetadata`-only local results,
  `providerExecuted: true`, and `native` metadata. Tests: **59/59 pass**.
- Deterministic benchmark on v1.5.2: **60.49%** estimated reduction, 7
  scenarios, 0 observed request-growth violations. Replay: 57.6% serialized-byte
  reduction.
- Artifact version/banner updated; banner encoding corrected to UTF-8 em dash.
- The 2,240-episode live matrix was **not rerun** for v1.5.2; live evidence
  remains attributed to v1.5.1 (`F8A8E4…`).
- Upgrade note: remove old pre-1.5 `feweroc.ts` files before installing
  `feweroc.js`.

## 1.5.1 — validation and documentation release

- No optimization-logic changes; version/banner and embedded license notice
  updated, plus validation, evidence, and documentation release.
- Full two-model matrix on v1.5.1: DeepSeek V4 Flash and Nemotron 3.5 Lightning,
  material and general suites, four sets each (2,240 episodes).
- Public reproducibility pack: fixture generator, exact prompts, sanitized A/B
  harness, acceptance tests, captured deterministic requests, black-box replay,
  and statistical verifier.
- Documentation corrected to 7 deterministic scenarios (the actual published
  fixture count) and refreshed with the v1.5.1 evidence, including paired
  completion outcomes and median/mean execution times.
- Public verifier corrected to match paired records by project + repetition +
  set tag, and extended to report the all-tests pooled result and 56-cluster CI.
  Cost totals recomputed from unrounded raw records ($17.1443 → $11.3111,
  34.02%; $0.01605 → $0.01071 per verified success, 33.27%).
- Technical boundaries documented precisely: JSON compaction is not universally
  lossless; recovery handles apply only to handle-bearing omission views;
  superseded folds do not verify the later read succeeded; non-handle reductions
  (ANSI/progress stripping, repetition/pattern culling, JSON compaction) are not
  expand-recoverable; retention/read-index semantics, cooperative deadline,
  status-command token use, shared suspension state, tiny-session exceptions, and
  no explicit prompt-cache guarantee are disclosed.
- Incident evidence for the Nemotron material credit-exhaustion rerun published
  under `benchmarks/data/v151/incident/`; interrupted batches were replaced, not
  trimmed.
- Competitive scope stated explicitly: native-OpenCode comparisons only; no
  superiority claim.

## 1.5.0 — security hardening and distribution candidate

- Recovery authorization: artifacts bound to host session and project;
  cross-session and cross-project recovery denied.
- Recovery fidelity: changed workspace files are never labeled or served as the
  exact original; unavailable originals reported explicitly.
- Memory: aggregate accounting (4,000,000 chars / 200 artifacts / 1,000,000
  chars per artifact) with oldest-first eviction.
- Durable retention: 200-entry index, 7-day TTL, deletion when host storage
  supports it; reads verify authorization, expiry, and digest.
- Path safety: canonical containment, symlink/junction resolution,
  absolute-path rejection, size caps.
- Removed obsolete legacy command aliases.
- 58/58 tests; deterministic benchmark 60.49%, 0 observed request-growth
  violations; soak and artifact tests pass.
- Artifact changed; historical live evidence identifies the v1.3.2 build.

## 1.3.2 — working-set protection

- Reads of files named by the user, and reads of files later edited without a
  subsequent full re-read, are protected from read-reducer omission (fold or
  skeleton). Duplicate/subset pointers and JSON compaction can still apply.
- Superseded folds require a later full-file read call of the same path (the
  check does not verify that the later read succeeded).
- Tests passed at that build; deterministic benchmark −60.5%, 0 observed
  request-growth violations.

## 1.3.1 — whole-task hardening

- Tiny-session guard: below 8 tool results, only JSON compaction, byte-identical
  duplicate/subset pointers at ≥1,024 estimated tokens, and large shell-result
  views at ≥4,000 estimated tokens; no tool pruning, skeletons, prose, or
  superseded-read folds.
- Risk-adjusted admission floor for omission-bearing requests.

## 1.3.0 — rename to FewerOC

- Product and all 28 components renamed.
- Tools: `feweroc_expand`, `feweroc_status`.

## 1.2.x — hardening

- Removed the debug-log writer from shipped code.
- Recovery schema reduced to 214 estimated tokens.
- Tiny-session suspension rules; deferred catalog pruning; diagnostic retention
  fixes.

## Earlier versions

1.0–1.2 were unreleased internal development builds. They were not publicly
distributed and created no license grants.
