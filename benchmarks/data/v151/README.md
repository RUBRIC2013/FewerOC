# v1.5.1 raw episode records (live-matrix evidence build)

These 2,240 live records were measured on v1.5.1 (`F8A8E4…`). v1.5.4 (including
the unpublished v1.5.2 provider-metadata fix, v1.5.3 status/reset fixes, and
v1.5.4 large-context deadline/estimator fixes) was not rerun through the live
matrix.

Four files, each containing 560 records (14 categories × 5 repetitions × 2 arms × 4 sets):

- `material-deepseek.json` — DeepSeek V4 Flash, material-rich suite
- `general-deepseek.json` — DeepSeek V4 Flash, general suite
- `material-nemotron.json` — Nemotron 3.5 Lightning, material-rich suite
- `general-nemotron.json` — Nemotron 3.5 Lightning, general suite

Each record includes provider-reported `input`, `cacheRead`, `cacheWrite`,
`output`, `reasoning`, `grandTotal`, `steps`, `toolUses`, `verified`, `exit`,
`elapsedMs`, `model`, `suite`, `tag`, and `project`. The set is encoded in the
`tag` suffix (`-s1` through `-s4`); there is no separate `set` field.

Recompute the statistics with:

```sh
node benchmarks/verification/verify-v151.mjs
```

The Nemotron material-suite interruption and rerun evidence is in
[`incident/`](incident/README.md). Interrupted batches were replaced, not
trimmed; all 2,240 retained episodes are included in the published totals.
