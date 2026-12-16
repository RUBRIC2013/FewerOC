# Reproduce the evidence

## 1. Verify the artifact

```sh
# Windows PowerShell
Get-FileHash .\feweroc.js -Algorithm SHA256
# macOS/Linux
shasum -a 256 feweroc.js
```

Compare with `../SHA256SUMS.txt`.

## 2. Recompute every published statistic

Requires Node.js 20+ (builtins only, no installs).

```sh
node benchmarks/verification/verify-stats.mjs
```

This reads `benchmarks/data/general.json`, `material.json`, and `offline.json`,
recomputes pooled savings, per-category savings, cluster-bootstrap CIs, medians,
completion, step/tool/latency means, and cost estimates, then writes
`benchmarks/verification/stats.json`.

Compare against [RESULTS.md](RESULTS.md). Rounding differences of ±0.1
percentage points can occur because the published tables round to one decimal.

## 3. Black-box A/B against your own workload

`verification/blackbox-ab.mjs` runs the same task with and without the plugin
using your installed OpenCode CLI and reports provider-reported token totals.
It does not require any FewerOC implementation source.

```sh
node benchmarks/verification/blackbox-ab.mjs \
  --template path/to/pristine-project-copy \
  --prompt "Your task prompt here" \
  --model provider/model \
  --repeat 3
```

Notes:

- The template is copied fresh for each run; provide a directory containing a
  project and a task the model can complete non-interactively.
- The script looks for `opencode` on PATH, or pass `--cli <path>`.
- It copies `feweroc.js` into `.opencode/plugins/` for the plug arm.
- Verification is your responsibility: run the project's tests afterwards if
  you want a functional-success comparison.
- This measures *your* workload. It will not reproduce the published fixtures
  exactly, because those fixture generators are not part of the public package.

## 4. Deterministic request replay

The replay harness requires captured request fixtures that are not part of the
public package. The published `data/offline.json` contains its results
(scenario-level baseline/plugin estimates and violation count). The method is
described in [METHODOLOGY.md](METHODOLOGY.md).

## Reproducibility limits

- Live results depend on model, provider, date, and sampling. Expect variation.
- The exact private fixture generators and task prompts are not published;
  their shapes and categories are described in `BENCHMARK.md`.
- Monetary figures depend on provider pricing at validation time.
