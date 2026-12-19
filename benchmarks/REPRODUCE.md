# Reproduce the evidence

> **Build attribution:** the live matrix in `benchmarks/data/v151/` was measured
> on v1.5.1 (`F8A8E4…`). v1.5.4 includes all changes since v1.5.1 (v1.5.2
> provider-metadata protection fix, v1.5.3 status/reset fixes, v1.5.4
> large-context deadline/estimator fixes) and was not rerun through the live
> matrix. v1.5.4 was verified with 61/61 tests, the deterministic benchmark
> (60.49%), and replay (57.6% bytes).

## 1. Verify the artifact

Download `feweroc.js` and `SHA256SUMS.txt` from the same GitHub Release.
Run the command for your system in the directory where you saved them:

```powershell
Get-FileHash .\feweroc.js -Algorithm SHA256
```

```sh
shasum -a 256 feweroc.js
```

Compare the hash with the `feweroc.js` entry in `SHA256SUMS.txt`. The expected
hash is also recorded in [`release/MANIFEST.json`](../release/MANIFEST.json).

## 2. Recompute the v1.5.1 two-model live statistics

```sh
node benchmarks/verification/verify-v151.mjs
```

This reads `benchmarks/data/v151/{material,general}-{deepseek,nemotron}.json`
(560 records each), recomputes pooled savings, per-category savings,
cluster-bootstrap CIs, completion, paired outcomes, step/latency means and
medians, and cost estimates, and writes
`benchmarks/verification/stats-v151.json` (including the all-tests row).

## 3. Recompute the earlier general evidence

```sh
node benchmarks/verification/verify-stats.mjs
```

This recomputes the historical 1,120-episode v1.3.2 evidence from
`benchmarks/data/{general,material}.json` and `offline.json`.

## 4. Reproduce the live runs

The public reproduction pack is in [`../repro/`](../repro/README.md):

- `gen-fixtures.mjs` regenerates the fixture templates (12 template directories serving the 13 logical fixture families; `longsession` reuses `existing`).
- `prompts.json` contains the exact prompts and suite membership.
- `run-ab.mjs` is the sanitized A/B harness.
- `acceptance/` contains the hidden greenfield acceptance tests.
- `offline-requests.json` + `replay-offline.mjs` reproduce the deterministic request replay (rerun on v1.5.4: 57.6% bytes; `benchmarks/data/offline.json` records the 60.49% estimator totals).

The interruption/rerun evidence for Nemotron material sets 3–4 is in
`benchmarks/data/v151/incident/`.

## 5. Black-box A/B against your own workload

```sh
cd repro
node gen-fixtures.mjs ./fixtures
node run-ab.mjs --suite material --repeat 5 \
  --model provider/model --cli /path/to/opencode --plugin ../feweroc.js
```

Results are written to `repro/ab-results.json`.

## Reproducibility limits

- Live results depend on model, provider, date, and sampling. Expect variation.
- The fixture generators are public in `repro/`; generated projects are deterministic.
- Monetary figures depend on provider pricing at validation time.
- The deterministic replay tool measures serialized bytes; the published token
  estimates come from the plugin's internal estimator and are not independently
  recomputable from the replay tool alone.
- The experiments have not been independently reproduced by a third party.
