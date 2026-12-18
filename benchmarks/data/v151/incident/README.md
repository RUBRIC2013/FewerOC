# Nemotron material-suite interruption and rerun

The final v1.5.1 matrix contains four sets per suite per model (2,240 episodes
total). One interruption affected Nemotron material-rich sets 3 and 4:

- Set 4 hit zero-token provider failures when DeepInfra credits were exhausted.
- Set 3 was contaminated at the end by the same condition.
- Sets 3 and 4 were rerun after funds were restored; sets 1 and 2 were kept.
- No episodes were excluded from the final retained matrix. The interrupted
  batches were replaced, not trimmed.

## What is preserved here

- `nemotron-ABORT.txt` — the fail-fast runner's abort marker for set 4
  (`material-nemotron-set4: material: 140 non-zero exits`).
- `nemotron-material-console.log` — console output from the interrupted run,
  including the zero-token set-4 records and the abort.
- `nemotron-material-rerun-console.log` — console output from the successful
  rerun of sets 3 and 4.
- `nemotron-material-sets34-complete.json` — completion marker for the rerun.

The rerun removed and replaced the target set files before running. The
interrupted set-3 and set-4 JSON record files are therefore not retained; the
final set-3 and set-4 files are the rerun records included in
`../material-nemotron.json`. The logs above are the available original
interrupted evidence and rerun decision record.
