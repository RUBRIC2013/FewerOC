# Benchmark methodology

## Build attribution

The two live A/B suites were measured on **v1.5.1** (`feweroc.js`, 78,246 bytes,
SHA-256 `F8A8E4…`). They were not rerun for **v1.5.4**, which includes all
changes since v1.5.1 (v1.5.2 provider-metadata protection fix, v1.5.3
status/reset fixes, and v1.5.4 large-context deadline/estimator fixes). The
deterministic request-replay benchmark was rerun on v1.5.4 (60.49% estimated
reduction; 57.6% serialized bytes in the black-box replay); the estimator
rewrite is value-equivalent and routing behavior is unchanged from v1.5.2.

## What was measured

Two live A/B suites on two models, plus one deterministic request-replay
benchmark.

### Live matrix

| Dimension | Coverage |
|---|---|
| Models | `deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731`, `deepinfra/nvidia/NVIDIA-Nemotron-3.5-Lightning` |
| Provider | DeepInfra |
| Suites | material-rich and general all-category |
| Sets | 4 independent sets per suite per model |
| Episodes | 14 categories × 5 repetitions × 2 arms = 140 per set |
| Total | **2,240 episodes** |

Each episode:

1. Copies a pristine fixture project into a fresh directory.
2. Runs the bundled OpenCode CLI non-interactively:
   `opencode run --standalone --format json --auto --title <id> --model <model> "<task>"`.
3. In the `plug` arm, installs `feweroc.js` at `.opencode/plugins/feweroc.js`. The `base` arm has no plugin.
4. Parses provider-reported `step_finish` events: `input`, `cache.read`, `cache.write`, `output`, `reasoning`.
5. Runs functional verification after the episode (the fixture's own test suite, or injected greenfield acceptance tests) to record pass/fail. Each episode underwent functional verification; not every episode passed.

`grandTotal = input + cache.read + cache.write + output + reasoning`, summed
over the episode's steps. No client-side tokenizer is used for live totals.

### Suite composition

- **Material-rich:** fresh, existing, log-heavy, Go CLI, Rust library, JSON API, Greenfield XL, long session, Greenfield Large, existing-long, existing-phases, log-heavy-large, JSON-API-large, long-session-large.
- **General:** fresh, existing, log-heavy, polyglot, Python existing, Go CLI, Rust library, JSON API, docs-heavy, monorepo, Greenfield XL, long session, Greenfield Large, existing-long.

The material suite intentionally targets compressible workloads and is not
representative of every coding task. The general suite is the broader estimate.

### Deterministic request replay

Real system prompt, real tool catalog, and captured tool outputs are replayed
as cumulative request sequences through the plugin code with the plugin
enabled and disabled. Counts use the plugin's internal interval estimator,
cross-checked with a bytes/4 estimator. This isolates the transformation effect
from model behavior. **7 scenarios**; the captured request sequences are
published in `repro/offline-requests.json`, and a black-box replay tool is in
`repro/replay-offline.mjs`. The replay tool measures serialized hook-event bytes
(57.6% reduction); the published captured-request byte totals in
`benchmarks/data/offline.json` report 57.5%. Neither is a provider-token count.

## Statistics

- **Pooled savings** = `1 − (Σ plug grandTotal / Σ base grandTotal)`. Token-weighted; large sessions dominate, as in real spend.
- **95% CI** = project-cluster bootstrap: resample categories with replacement, 10,000 draws, seeded LCG. Per-suite rows resample the 14 categories. Per-model combined rows resample the 18 unique category names across both suites. The all-tests row resamples the 56 model/suite/category clusters. Clustering avoids treating repeated tasks within a project as independent; with few clusters, intervals are low-precision.
- **Median paired savings** = median of per-pair `1 − plug/base` for pairs verified in both arms, matched by project + repetition + set tag (the tag encodes model, suite, and set).
- **Paired completion** = counts of both-verified, baseline-only, plugin-only, and neither-verified pairs using the same matching. No formal equivalence test is performed.
- **Cost estimates** use recorded provider list prices:
  - DeepSeek V4 Flash: input $0.06/M, cache read $0.015/M, output $0.18/M.
  - Nemotron 3.5 Lightning: input $0.06/M, cache read $0.03/M, output $0.16/M.
  - Cost per episode = `(input × input price + cacheRead × cache price + output × output price) / 1e6`; reasoning and cacheWrite were zero in all records.
  - These are estimates, not invoices. All-tests totals are computed from unrounded per-episode costs; summing rounded per-model subtotals can differ in the fourth decimal.
- **Cost per successful task** = total estimated cost for the arm divided by verified completions in that arm, so expenditure on unsuccessful attempts is included.

## Validation and data integrity

- Every set was checked automatically: 140 records, 14 categories × 5 reps × 2 arms, correct model/suite/tag, zero plugin errors, non-zero tokens, acceptable exits and verification. A structural failure stopped that model’s job before further spend.
- All 2,240 episodes in the final retained matrix are included in the published totals; none were excluded. Interrupted batches were replaced, not trimmed.
- One interruption is disclosed: Nemotron material set 4 hit zero-token provider failures when credits were exhausted, and set 3 was contaminated at the end by the same condition. Sets 3 and 4 were rerun after funds were restored; sets 1–2 were kept. The rerun removed/replaced the target set files, so the interrupted set-3/set-4 JSON records are not retained; the abort marker, original/rerun console logs, and rerun completion marker are published under `benchmarks/data/v151/incident/`.
- Unfavorable categories and batches are published in full.

## Reproducibility

- `repro/gen-fixtures.mjs` regenerates the fixture templates (12 template directories serving the 13 logical fixture families; `longsession` reuses `existing`).
- `repro/prompts.json` contains the exact prompts and suite membership.
- `repro/run-ab.mjs` is the sanitized A/B harness.
- `repro/acceptance/` contains the hidden greenfield acceptance tests.
- `repro/offline-requests.json` and `repro/replay-offline.mjs` reproduce the deterministic request replay; `benchmarks/data/offline.json` contains the v1.5.4 deterministic totals (7 scenarios, 60.49%, 0 violations; value-equivalent estimator, router unchanged from v1.5.2).
- `benchmarks/verification/verify-v151.mjs` recomputes pooled savings, per-category savings, cluster-bootstrap CIs, completion, paired outcomes, step/latency means and medians, and cost estimates from the raw v1.5.1 live-matrix records.
- These materials have not been independently reproduced by a third party.

## What is not claimed

- No whole-task non-increase claim. Smaller requests can change model behavior.
- No provider-tokenizer proof. Admission is estimator-based.
- No cross-provider or cross-OS generalization: both models ran through DeepInfra on Windows 11.
- No head-to-head comparison with other optimization plugins; see `COMPETITIVE.md`.
- No guarantee that monetary savings equal token savings percentages.
- No prompt-cache optimization or preservation guarantee.
- No proof that observed completion differences are zero or that task quality is equivalent.
