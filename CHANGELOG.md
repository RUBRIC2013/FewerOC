# Changelog

## 1.5.0 — security hardening and distribution candidate

- Recovery authorization: artifacts bound to host session and project; cross-session and cross-project recovery denied.
- Recovery fidelity: changed workspace files are never labeled or served as the exact original; unavailable originals reported explicitly.
- Memory: aggregate accounting (4,000,000 chars / 200 artifacts / 1,000,000 chars per artifact) with oldest-first eviction.
- Durable retention: 200-entry index, 7-day TTL, deletion when host storage supports it.
- Path safety: canonical containment, symlink/junction resolution, absolute-path rejection, size caps.
- Removed obsolete legacy command aliases.
- 58/58 tests; deterministic benchmark 60.49%, 0 observed request-growth violations; soak and artifact tests pass.
- Artifact changed; historical live evidence identifies the v1.3.2 build.

## 1.3.2 — working-set protection

- Reads of files named by the user, and reads of files later edited without a subsequent full re-read, are never omitted.
- Superseded folds require a later full-file read of the same path.
- Tests passed at that build; deterministic benchmark −60.5%, 0 observed request-growth violations.

## 1.3.1 — whole-task hardening

- Tiny-session guard: below 8 tool results, only lossless encodings and byte-identical deduplication; no tool pruning.
- Risk-adjusted admission floor for omission-bearing requests.

## 1.3.0 — rename to FewerOC

- Product and all 28 components renamed.
- Tools: `feweroc_expand`, `feweroc_status`.

## 1.2.x — hardening

- Removed the debug-log writer from shipped code.
- Recovery schema reduced to 214 estimated tokens.
- Tiny-session suspension rules; deferred catalog pruning; diagnostic retention fixes.

## Earlier versions

1.0–1.2 were unreleased internal development builds. They were not publicly
distributed and created no license grants.
