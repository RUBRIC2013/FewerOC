# FewerOC 1.5.0 — release notes

**Proprietary freeware — free for personal and commercial use.**

This release corrects security and retention defects found in review and is the
first distribution-candidate artifact. It is **not** byte-identical to the
historical validated build; the differences are listed below.

- Artifact: `feweroc.js`, 78,241 bytes
- SHA-256: `67F52EE5C8498777E8F019A5CF581FCAC0538912615C81BF0A9B255DA10AFF5C`

## Security and correctness corrections

- **Recovery authorization:** artifacts are now bound to the host-provided
  session and project. A valid handle cannot recover content from another
  session or project; unauthorized, expired, and unknown handles all return the
  same unavailable result.
- **Recovery fidelity:** changed workspace files are never served or labeled as
  the exact original. If the digest does not match, recovery reports the
  original as unavailable.
- **Memory limits:** genuine aggregate accounting (4,000,000 characters,
  200 artifacts, 1,000,000 characters per artifact) with oldest-first eviction.
- **Durable retention:** bounded index (200 entries), 7-day TTL, deletion when
  the host storage API supports it.
- **Path safety:** read fallback resolves real paths, rejects absolute paths and
  symlink/junction escapes, and enforces a file-size cap.
- **Former-name cleanup:** obsolete legacy command aliases removed.

## Verification

- 58/58 unit/integration tests (8 new recovery-security tests).
- Deterministic identical-request benchmark: **60.49%** estimated reduction,
  **0** observed request-growth violations.
- Behavior comparison against the historical build on identical request
  sequences: 5 of 7 scenarios identical in estimated tokens; 2 differ by 1 and
  3 tokens (estimator rounding). Optimization behavior is unchanged.
- Compression-heavy soak: 3 sessions × 110 turns, 330 requests, 240 admissions,
  22 authorized recoveries, 30 cross-session denials, 0 exceptions; routing
  27.1 ms average / 61.5 ms max; heap growth 2.7 MB.
- Artifact black-box test and clean-profile OpenCode install drill: pass.

## Benchmark evidence status

The 1,120-episode live benchmark (191,382,887 tokens) was collected on the
historical **v1.3.2** build (SHA-256 `B20F3915…`). No new paid live campaign was
run for 1.5.0. Published performance claims identify that build and workload;
final-artifact verification covers deterministic behavior, security regressions,
soak, and smoke tests. See `BENCHMARK.md` and `benchmarks/RESULTS.md`.

## Known limitations

- Validated on one model/provider, one OS, and OpenCode v2.5.1.
- Very large greenfield specs are unreliable in both arms at this model tier.
- Four small-task categories average slightly negative in the general suite due
  to model step-count variance.
- Admission is estimator-based, not a provider-tokenizer proof.
- Whole-task token or cost reductions are not guaranteed.
- Security review is internal, not independent.

## Licensing

Proprietary freeware, sole license, no prior public license grant. See
`LICENSE.txt`. A short license notice is embedded in the artifact header. No
legal certification is claimed.

## Upgrading

Replace the plugin file and run `/reload`. Recovery artifacts from earlier
builds are not served across the ownership boundary; re-read or re-run the
original tool to recreate them.

