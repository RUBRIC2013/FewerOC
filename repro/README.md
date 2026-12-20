# FewerOC reproducibility pack

This pack lets you regenerate the benchmark fixtures, run the same A/B harness
against the distributed plugin, and inspect the exact task prompts. It does not
contain the runtime implementation source; it is verification tooling only.

## Contents

- `gen-fixtures.mjs` — generates 12 template directories under `fixtures/templates/`, serving the 13 logical fixture families (the `longsession` family reuses the `existing` template).
- `prompts.json` — exact prompts for every category, plus the material/general suite membership.
- `run-ab.mjs` — the A/B harness used for live evidence. Writes `ab-results.json`.
- `acceptance/` — hidden acceptance tests for the two greenfield categories.
- `offline-requests.json` — captured request sequences for the deterministic benchmark.
- `replay-offline.mjs` — black-box replay of those requests through the distributed artifact; measures serialized bytes, not provider tokens.
- `replay-results.json` — recorded replay output for the v1.5.5 artifact (same byte result as v1.5.1/v1.5.2/v1.5.3 on these captured requests).

## Requirements

- OpenCode v2.5 or newer, with credentials configured for your chosen model/provider.
- Node.js 20+.
- The distributed `feweroc.js`.

## Models used in the published matrix

- `deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731`
- `deepinfra/nvidia/NVIDIA-Nemotron-3.5-Lightning`

Both were run through DeepInfra. The harness accepts any OpenCode model id.

Run the commands below from this `repro/` directory, with `feweroc.js` one level
up (as in the release ZIP) or copied into this directory.

## 1. Generate fixtures

```sh
node gen-fixtures.mjs ./fixtures
```

This writes `fixtures/templates/{fresh,existing,logheavy,polyglot,pyexisting,gocli,rustlib,jsonapi,docsheavy,monorepo,greenfieldlarge,greenfieldxl}/`. The `longsession` family uses the `existing` template via its `template` mapping in `run-ab.mjs`.

## 2. Run the A/B suite

```sh
node run-ab.mjs \
  --suite material \
  --repeat 5 \
  --model deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731 \
  --cli /path/to/opencode \
  --plugin ../feweroc.js
```

- `--suite material` runs the 14 context-heavy categories.
- `--suite general` runs the 14 general categories (including small tasks).
- Each repetition produces one `base` and one `plug` episode per category.
- Results are written to `ab-results.json` (or `--out <path>`).
- Verification runs each fixture's tests (or injected greenfield acceptance tests) after the episode; `verified` records the outcome.

Use `--only <category>` for a single category and `--tag <label>` to separate run directories.

## 3. Deterministic request replay

```sh
node replay-offline.mjs --plugin ../feweroc.js
```

This loads the captured request sequences in `offline-requests.json`, runs the
distributed plugin's context hook, and reports serialized-request byte changes.
It measures bytes, not provider tokens. The recorded `replay-results.json`
reports 57.6% byte reduction on the v1.5.5 artifact (8,733,255 → 3,701,383).
`benchmarks/data/offline.json` reports the v1.5.5 captured-request byte totals
(57.5%) and the estimator-based token figures (60.49%); the token figures are
not independently recomputable from the replay tool alone. The live A/B matrix
in `benchmarks/data/v151/` remains the v1.5.1 evidence build.

## 4. Reproduce the published sets

The published evidence used four independent sets per suite/model. To reproduce:

```sh
for i in 1 2 3 4; do
  node run-ab.mjs --suite material --repeat 5 --tag set$i \
    --model deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731 \
    --cli /path/to/opencode --plugin ../feweroc.js \
    --out results/material-set$i.json
done
```

Repeat with `--suite general` and with each model listed in `BENCHMARK.md`.

## Expected shape

Each set contains `14 categories × 5 repetitions × 2 arms = 140` records.
Fields include provider-reported `input`, `cacheRead`, `cacheWrite`, `output`,
`reasoning`, `grandTotal`, `steps`, `toolUses`, `verified`, `exit`, `model`,
`suite`, `tag`, and `project`.

Pooled savings are computed as `1 − (sum plug grandTotal / sum base grandTotal)`.
Do not pool different models into one headline; report them separately.

## Notes and limits

- Live results depend on model, provider, date, and sampling. Expect variation.
- The harness does not mock the model; it uses your configured provider and will incur normal API costs.
- The fixture generators are deterministic. Generated projects are intentionally small except for the `greenfieldlarge` and `greenfieldxl` specs.
- The deterministic request-replay benchmark is described in `../BENCHMARK.md`.
- The interruption/rerun evidence for Nemotron material sets 3–4 is in `../benchmarks/data/v151/incident/`.
- These experiments have not been independently reproduced by a third party.

## License

This reproduction tooling is licensed under the MIT License (see `LICENSE-TOOLING`).
That license applies to this tooling only. It does not grant any rights to the
FewerOC runtime implementation, which remains proprietary freeware under the
terms in `../LICENSE.txt`.
