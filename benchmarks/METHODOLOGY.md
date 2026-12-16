# Benchmark methodology

## What was measured

Two live A/B suites and one deterministic request-replay benchmark.

### Live A/B suites

Each episode:

1. Copies a pristine fixture project into a fresh directory.
2. Runs the bundled OpenCode CLI non-interactively:
   `opencode run --standalone --format json --auto --title <id> --model <model> "<task>"`.
3. In the `plug` arm, installs `feweroc.js` at `.opencode/plugins/feweroc.js` first. The `base` arm has no plugin.
4. Parses provider-reported `step_finish` events: `input`, `cache.read`, `cache.write`, `output`, `reasoning`.
5. Executes the fixture's own test suite after the run to verify functional success.

`grandTotal = input + cache.read + cache.write + output + reasoning`, summed
over the episode's steps. No client-side tokenizer is used for live totals.

Design:

- 14 categories per suite; 5 repetitions per category per arm; 4 independent batches per suite.
- General suite: includes small tasks and mixed languages.
- Material-rich suite: replaces the four smallest categories with large variants (multi-phase work, heavy logs, large JSON API). This is a deliberate workload-selection choice, disclosed wherever results are reported.
- Ordering: base and plug alternate within a category repetition; batches run sequentially. Order effects are not fully controlled (limitation).

### Deterministic request replay

Real system prompt, real tool catalog, and captured tool outputs are replayed
as cumulative request sequences through the plugin code with the plugin
enabled and disabled. Counts use the plugin's internal interval estimator,
cross-checked with a bytes/4 estimator. This isolates the transformation
effect from model behavior; it is not a whole-task claim.

## Statistics

- **Pooled savings** = `1 − (Σ plug grandTotal / Σ base grandTotal)`. This is token-weighted; large sessions dominate, as they do in real spend.
- **95% CI** = project-cluster bootstrap: resample the 14 categories with replacement, 10,000 draws, seeded LCG. Clustering avoids treating repeated tasks within a project as independent.
- **Median paired-episode savings** = median of per-pair `1 − plug/base` for pairs verified in both arms, matched by project+repetition+batch.
- **Unweighted mean of category savings** = each category weighted equally.
- **Cost estimates** use recorded provider list prices: input $0.06/M, cache read $0.015/M, cache write $0.06/M, output $0.18/M; reasoning billed as output. These are estimates, not invoices.

## What is not claimed

- No whole-task non-increase claim. Smaller requests can change model behavior.
- No provider-tokenizer proof. Admission is estimator-based.
- No cross-model or cross-OS generalization.
- No guarantee that monetary savings equal token savings percentages.

## Data integrity

- All 1,120 live episodes are included in the published totals; none were excluded.
- One batch was interrupted by a shell timeout. 110/140 episodes were recovered exactly from the run log; the three unfinished categories were re-run in full. This is disclosed in `BENCHMARK.md` and `RESULTS.md`.
- Unfavorable categories and batches are published in full.
