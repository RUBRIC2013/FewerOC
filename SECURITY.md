# Security policy and security model

## Supported versions

| Version | Status |
|---|---|
| 1.5.x | Current release line |
| ≤ 1.4.x | Superseded; upgrade to 1.5.0 or later |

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

- **No network egress by FewerOC.** The artifact imports only `node:fs`, `node:path`, `node:crypto`. It does not perform HTTP, DNS, sockets, subprocess execution, or dynamic code loading.
- **Local processing only.** Transformations are computed inside the OpenCode process from the outgoing request.
- **No telemetry.** No counters, prompts, or metadata are transmitted by FewerOC.
- **Recovery store.** Omitted originals are retained in memory (bounded: 200 artifacts, 4,000,000 characters total, 1,000,000 per artifact) and, for originals ≤512,000 characters, persisted in OpenCode's plugin-scoped storage under `artifact:<handle>` keys (200-entry index, 7-day TTL). These are local. They may contain whatever tool output was omitted, including sensitive file content that appeared in your session.
- **Isolation.** Handles are content-addressed (`fw_<digest>_<length>_<tool>`) and **bound to the producing session and project**. Recovery verifies digest, length, owner identity, and expiry before returning bytes. Malformed, unknown, expired, and unauthorized handles all return the same unavailable result. The read fallback resolves canonical paths and cannot escape the project root.
- **Fallback.** Any internal error, deadline overrun, or malformed structure results in the native request being sent unchanged.
- **What is not protected.** FewerOC does not sandbox the model, the provider, or other plugins. Ordinary OpenCode operation sends your context to the configured model provider; that is outside FewerOC's control.

## Known limitations of this review

- The security review was performed internally by the maintainers, not by an independent third party.
- No CVE scan of the development toolchain was performed for this release.
- Concurrent multi-session behavior was exercised in a 3-session, 330-request compression-heavy soak, but not under production load or adversarial concurrency.
- Compatibility with arbitrary third-party plugins was not exhaustively tested.
- The distribution is JavaScript; it is inspectable but cannot be made impossible to reverse engineer. No obfuscation or anti-debugging is used.

## Verifying the artifact

1. Compute SHA-256 of `feweroc.js`.
2. Compare against `SHA256SUMS.txt` and `release/MANIFEST.json`.
3. Confirm the import list contains only `node:` builtins:
   `Select-String -Path feweroc.js -Pattern '^import'` (PowerShell) or `grep '^import' feweroc.js`.
4. Optionally run the deterministic benchmark and stats verifier (see `benchmarks/REPRODUCE.md`).
