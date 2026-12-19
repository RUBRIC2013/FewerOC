# Security policy and security model

## Supported versions

| Version | Status |
|---|---|
| 1.5.x | Current release line |
| ≤ 1.4.x | Superseded; upgrade to 1.5.4 or later |

## Release note

**1.5.4** fixes large-context deadline rejections: the token estimator is now a
value-equivalent manual scanner, the cooperative candidate-generation budget is
1,500 ms, and a request that has passed the whole-request gate is applied
instead of discarded for exceeding the budget after the gate. It includes the
1.5.3 status/reset fixes and the 1.5.2 provider-metadata protection fix
(v1.5.2/v1.5.3 were not published separately). The 2,240-episode live matrix was
not rerun for 1.5.4 and remains attributed to the 1.5.1 build.

**1.5.3** fixed status/reset accounting: status and reset report prompts are
routed with a throwaway stats copy and cannot change counters; `/feweroc-reset`
persists zero and an immediate status starts at zero. Persisted stats writes are
serialized.

**1.5.2** was a compatibility fix for provider metadata protection: local tool
results carrying `providerMetadata` are eligible again; provider-owned results
are protected by `providerExecuted === true` or non-null `native` metadata,
while cache hints and opaque content remain protected. The 2,240-episode live
matrix was not rerun for 1.5.2 and remains attributed to the 1.5.1 build.

**1.5.1** was a validation and documentation release: version/banner and embedded
license notice updated; no optimization-logic changes relative to 1.5.0.

## Corrections in 1.5.0

- **Cross-session/cross-project recovery:** recovery artifacts are bound to the
  host-provided session and project; a handle from another context is denied
  with the same unavailable response as an unknown handle. Reproduced before
  the fix; regression tests cover distinct sessions, projects, restarts,
  concurrent calls, and reused handles.
- **Changed-file fidelity:** current file bytes are never served or labeled as
  the exact original. A digest mismatch returns an explicit unavailable-original
  result.
- **Aggregate memory:** 4,000,000-character total, 200-artifact count,
  1,000,000-character per-artifact cap, oldest-first eviction.
- **Durable retention:** 200-entry index, 7-day TTL, deletion when the host
  storage API supports it.
- **Path containment:** absolute paths rejected; symlinks/junctions must
  resolve inside the project root; 2 MB read cap.

## Reporting a vulnerability

Report through **GitHub private vulnerability reporting** on the FewerOC
repository (Security → Report a vulnerability). Do not open a public issue for
an undisclosed vulnerability.

Please include:

- FewerOC version (from `release/MANIFEST.json` or the file header/checksum),
- OpenCode version and operating system,
- model/provider if relevant,
- a description and, where possible, a minimal reproduction.

Do **not** send API keys, credentials, or complete private session histories.
We aim to acknowledge reports within a reasonable period, but this is a
free, independently maintained product with no formal SLA.

## Security boundaries (what the design does and does not do)

- **No network egress by FewerOC.** The artifact imports only
  `node:fs/promises`, `node:path`, and `node:crypto`. It does not perform HTTP,
  DNS, sockets, subprocess execution, or dynamic code loading.
- **Local processing only.** Transformations are computed inside the OpenCode
  process from the outgoing request.
- **No telemetry.** No counters, prompts, or metadata are transmitted by FewerOC.
- **Recovery store.** Handle-bearing omitted originals are retained in memory
  (bounded: 200 artifacts, 4,000,000 characters total, 1,000,000 per artifact)
  and, for originals ≤512,000 characters, persisted in OpenCode's plugin-scoped
  storage under `artifact:<handle>` keys (200-entry index, 7-day TTL). These are
  local. They may contain whatever tool output was omitted, including sensitive
  file content that appeared in your session. Handle-less transformations
  (`FewerHistoryReducer` folds, ANSI/progress stripping, repetition/pattern
  culling, JSON compaction) do not create recovery artifacts.
- **Isolation.** Handles are content-addressed (`fw_<digest>_<length>_<tool>`)
  and **bound to the producing session and project**. Plugin-store recovery
  verifies digest, length, owner identity, and expiry before returning bytes.
  Malformed, unknown, expired, and unauthorized handles all return the same
  unavailable result. The native-history fallback searches only the caller's
  own persisted session messages and verifies digest and length; the read
  fallback resolves canonical paths and cannot escape the project root.
- **Retention semantics.** Expired entries are never served. The durable index
  bounds cleanup and eviction; setup prunes expired index entries and eviction
  deletes keys only when the host storage API exposes deletion. Reads load a
  durable entry by handle directly and verify authorization, expiry, and digest
  without re-checking current index membership. Loading a durable entry
  refreshes its in-memory timestamp; if its handle remains indexed, its durable
  timestamp is unchanged. If the handle was dropped from the index but its key
  survived (no delete API), loading it within TTL re-adds it to the index with
  a refreshed timestamp. Without a delete API, entries dropped from the index
  may remain readable until their own TTL, and residual bytes may remain in
  host storage until it is cleared.
- **Fallback.** A malformed request, an exception before apply, or a candidate
  generation pass that exceeds the 1,500 ms cooperative budget results in the
  native request being sent unchanged. The budget is checked at the subset scan
  and span loop, not enforced as a hard preemptive bound; the apply loop is not
  deadline-checked. Once the whole-request gate has been computed, the request
  is applied rather than rejected for exceeding the budget after the gate. If an
  exception occurs during the apply loop, it is caught and FewerOC's own tools
  are stripped, but replacements already applied are not guaranteed to be
  rolled back.
- **Provider-owned results.** Tool-result parts with `providerExecuted === true`
  or non-null `native` metadata are treated as provider-owned and protected;
  cache-hinted parts and opaque media/file content are also protected.
  `providerMetadata` alone on a local tool result is not a protection trigger
  (1.5.2 fix); `providerMetadata` is preserved on replaced local parts.
- **Data-fidelity boundaries.** JSON compaction uses
  `JSON.parse`/`JSON.stringify` and schema-once rows. It is not lossless for
  duplicate keys, integers outside the IEEE-754 safe range, high-precision
  decimals, exponent or trailing-zero forms, or negative zero; schema-once
  column headers are not escaped for keys containing comma, tab, or newline.
  ANSI/progress stripping and exact/pattern repetition culling are
  information-removing from the outgoing view and create no handles.
  Superseded-history folds rely on a later full-file read call and do not verify
  that the later read succeeded or that its result remains available; they are
  self-reconstructing only when that replacement content is actually present.
  The newest/recent/named/error/exact-output protections block content-omission
  transforms, but duplicate/subset pointers and normalization/compaction can
  still apply. Native OpenCode history is not modified by FewerOC.
- **Cache behavior.** FewerOC does not implement or guarantee provider prompt
  cache preservation. Transforming an older span can change the request prefix
  from that point; system text (apart from own tool listings) and persisted
  history are untouched.
- **Suspension state.** Reducer suspension uses shared local counters persisted
  in OpenCode plugin storage; it is not isolated per session.
- **Status commands.** `/feweroc-status` and `/feweroc-reset` call
  `ctx.session.prompt` and may consume ordinary model tokens when manually
  invoked. Report prompts are detected by their local-report marker and routed
  with a throwaway stats copy, so they do not change counters or last decision.
  `/feweroc-reset` persists a zeroed state through a serialized write queue;
  counters are shared across sessions in the same plugin profile. Automatic
  optimization makes no auxiliary model calls.
- **What is not protected.** FewerOC does not sandbox the model, the provider,
  or other plugins. Ordinary OpenCode operation sends your context to the
  configured model provider; that is outside FewerOC's control.

## Known limitations of this review

- The security review was performed internally by the maintainers, not by an
  independent third party.
- **Development-toolchain audit status:** an `npm audit` was run during the
  1.5.0 packaging pass: production dependencies reported 0 vulnerabilities; the
  dev-only toolchain reported 1 high and 15 moderate findings in development
  packages that are not shipped in the artifact. No new CVE scan of the
  development toolchain was run specifically for the 1.5.1
  documentation/validation release, the 1.5.2 compatibility fix, the 1.5.3
  status/reset fixes, or the 1.5.4 large-context/deadline fixes.
- Concurrent multi-session behavior was exercised in a 3-session, 330-request
  compression-heavy soak, but not under production load or adversarial
  concurrency.
- Compatibility with arbitrary third-party plugins was not exhaustively tested.
- The distribution is JavaScript; it is inspectable but cannot be made
  impossible to reverse engineer. No obfuscation or anti-debugging is used.

## Verifying the artifact

1. Compute SHA-256 of `feweroc.js`.
2. Compare against `SHA256SUMS.txt` and `release/MANIFEST.json`.
3. Confirm the import list contains only `node:` builtins:
   `Select-String -Path feweroc.js -Pattern '^import'` (PowerShell) or `grep '^import' feweroc.js`.
4. Optionally run the deterministic benchmark and stats verifier (see `benchmarks/REPRODUCE.md`).
