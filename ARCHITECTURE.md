# Architecture

FewerOC is a single-file OpenCode plugin that reduces the size of the
**outgoing** model request without modifying persisted conversation history.

## Data flow

```
OpenCode builds request
        │
        ▼
context hook (FewerHostAdapter)
        │  snapshot request; pre-apply failure → native bypass
        ▼
FewerContextRouter (deterministic; no model calls)
        │  read situation: recency, supersession, mentions, exactness
        │  propose per-span candidate views
        ▼
FewerSpanProtection
        │  block omission on newest results, named files, edit targets, errors
        │  (dedup/compaction exceptions are listed below)
        ▼
FewerAdmissionGate
        │  count complete candidate request incl. handles, recovery
        │  schema, option deltas; admit only if estimated smaller
        ▼
apply admitted replacements to request copy
        │  store handle-bearing originals (digest-addressed, bounded)
        ▼
outgoing request
```

## Components (28)

Status legend: **A** active, **P** partial subset, **D** audited dormant.

### Control plane — decisions
| Component | Status | Role |
|---|---|---|
| FewerHostAdapter | A | OpenCode context-hook adapter; snapshot; strips own tool listings |
| FewerContextRouter | A | Deterministic per-span candidate selection |
| FewerAdmissionGate | A | Whole-request conservative accounting |
| FewerSpanProtection | A | Exact protection rules; see Protections below |
| FewerCachePolicy | A | Deterministic per-request views; no explicit provider prompt-cache optimization or guarantee |
| FewerTokenAccounting | A | Local-only counters and status |
| FewerReducerPolicy | A | Suspends reducers that keep being expanded; shared local counters, not per-session isolation |

### Evidence plane — knowing the session
| Component | Status | Role |
|---|---|---|
| FewerRecoveryStore | A | Digest-verified originals behind handle-bearing omissions |
| FewerSymbolIndex | P | Subset-read detection within the request |
| FewerSearchReducer | P | Relevance folds and grouped match lists |
| FewerDeclarationMap | P | Combined declaration maps replacing skeletons |
| FewerDocResolver | P | Manifest-based doc version terms |
| FewerFactIndex | D | No token-safe surface on the host |
| FewerSkillIndex | D | No token-safe surface on the host |

### Reduction plane — shrinking content
| Component | Status | Role |
|---|---|---|
| FewerShellReducer | A | ANSI/progress strip; exact and pattern repetition collapse; head/tail omission keeps diagnostic-pattern lines (not a formal guarantee) |
| FewerRecordCompactor | A | JSON/JSONL compaction and schema-once rows; lossless only for safe values and delimiter-safe keys (see boundaries) |
| FewerHistoryReducer | A | Superseded-observation folds; no handle; relies on a later full-file read call |
| FewerSyntaxReducer | A | Declaration skeletons, 20+ languages, exact-text fallback |
| FewerTextExtractor | A | Extractive prose selection; never paraphrases |
| FewerLatentContext | D | No latent-context surface in text APIs |

### Execution plane — shrinking work
| Component | Status | Role |
|---|---|---|
| FewerToolPruner | A | Session-sticky catalog pruning above a materiality floor (web tools may be re-enabled when current message asks for web/docs work) |
| FewerProgressGuard | A | Repeated-action fingerprinting |
| FewerResultDeduplicator | A | Identical results → pointer (handle-bearing) |
| FewerTaskTracker | A | Intent/state from real traffic |
| FewerReasoningBudget | A | Narrow reasoning reduction for trivial OpenAI tasks |
| FewerBatchRecovery | P | Multi-range recovery in one call |
| FewerRevisionTracker | P | Revision-bound edit records |
| FewerSubagents | D | Excluded by design: adds inference calls |

Totals: **18 active, 6 partial, 4 dormant.**

## Admission arithmetic

Unchanged spans cancel between baseline and candidate. The gate bounds only
the changed envelope:

```
mutableBase = Σ est(original spans) + est(pruned schemas) + opt-down
mutableCand = Σ est(new spans) + est(expand schema) + opt-up
gainLower   = floor(0.80 · mutableBase) − (ceil(1.22 · mutableCand) + slack)
admit      ⇔ gainLower ≥ max(minGainTokens, minGainFraction · mutableBase)
             and estimated total gain > 0
```

Estimates come from an internal BPE-shaped estimator (word/hump splitting,
number and punctuation costs, CJK handling). The 0.80/1.22 interval is
deliberately wide. **This is estimator-based admission accounting, not a
mathematical proof against every provider tokenizer or serializer.**

For omission-bearing candidates, the risk floor (3% of the mutable envelope, or
6% in sessions under 16 spans) is measured against the **mutable envelope being
changed**, not the whole request. v1.5.5 fixed this: scaling the floor by the
whole request made it impossible to clear on large contexts where compressible
tool output is a small fraction of total context, rejecting every candidate as
`below_threshold`.

## Protections (exact scope)

- System and user messages are never altered apart from removing FewerOC's own
  tool-listing lines from the system prompt; tool-call/result pairing and roles
  are preserved.
- The **newest** tool result is protected from content-omission transforms
  (shell head/tail, syntax skeleton, prose extraction, search/revision/history
  folds, web extraction). Exact duplicate/subset pointers (content retained
  earlier in the request) and non-handle normalization/compaction can still
  apply. Other recent results (up to four, or two in sessions with fewer than
  six tool results) are likewise protected from content omission except that a
  very large artifact (≥4,000 estimated tokens), older than the newest result
  and outside an exact-output request, may take a handle-bearing omission view;
  duplicate/subset pointers and normalization can still apply to them.
- Reads of files named in the current user or recent assistant text are
  protected from read-reducer skeleton/prose/fold transforms. JSON compaction
  and exact duplicate/subset pointers can still apply. Reads of files edited
  after the read are protected from read-reducer omission unless a later
  full-file read **call** exists for the same path.
- Error-typed results are not content-omitted, though an exact duplicate error
  result may still be replaced by a duplicate pointer. A string-valued error
  result may still receive the shell sieve (ANSI/progress stripping and
  repetition/pattern culling) without a handle; non-string error values are
  treated as opaque and protected.
- Exact-output requests block content-omission candidates (shell head/tail,
  search grouping, revision/write folds, read omission, web extraction). They
  do not block byte-identical duplicate/subset pointers, JSON compaction, or
  shell normalization.
- Tool-result parts are treated as provider-owned and protected when
  `providerExecuted === true` or non-null `native` metadata is present;
  cache-hinted parts (`cache` non-null/non-empty) are also protected. A
  `providerMetadata` value alone on a local tool result is **not** a protection
  trigger (v1.5.2 compatibility fix); `providerMetadata` is preserved on
  replaced local parts. Opaque content (media/file parts, non-string errors,
  unknown result types) remains protected.
- Shell head/tail omission and search grouping retain lines matching
  diagnostic patterns (errors, warnings, locations, expected/got values,
  codes, exit status). This is text-pattern based and is **not** a formal
  guarantee for every format; syntax, prose, and JSON reductions can omit
  non-declaration or unusual diagnostic content.
- Handle-bearing omission views carry `fw_<sha256-prefix>_<length>_<tool>` and
  plugin-store recovery verifies digest, length, owner session/project, and
  expiry. Malformed, unknown, expired, and unauthorized handles return the same
  unavailable result. The native-history fallback searches only the caller's
  own persisted session messages and verifies digest and length.
- **Exceptions:** `FewerHistoryReducer` folds do not create handles. They are
  triggered by a later full-file read **call** for the same path; the check
  does not verify that the later read succeeded or that its result remains in
  the request. Non-handle reductions (`omission:false`) do not create handles.
- Recovery artifacts are bounded: 1,000,000 chars per artifact; 4,000,000
  chars and 200 artifacts in memory; 200 durable index entries with a 7-day
  age-based TTL. The index bounds cleanup and eviction: setup prunes expired
  entries, and eviction deletes durable keys only when the host storage API
  supports deletion. Reads load durable entries by handle directly and verify
  authorization, expiry, and digest; index membership is not re-checked on
  read. Loading a durable entry refreshes its in-memory timestamp; if the
  handle is still indexed, its durable timestamp is unchanged. If the handle
  was dropped from the index but its storage key survived (no delete API),
  loading it within TTL re-adds it to the index with a refreshed timestamp.
  Without a delete API, an entry dropped from the index may remain readable
  until its own TTL, and residual bytes may remain in host storage.
- The read fallback resolves real paths, rejects absolute paths, blocks
  symlink/junction escapes from the project root, caps file size, and never
  substitutes changed bytes for the original. It runs only for an authorized,
  unexpired artifact whose handle names a read tool.
- Reducer suspension is shared local plugin state persisted in OpenCode plugin
  storage; counters and suspension are not isolated per session.
- The **1,500 ms** cooperative candidate-generation budget is checked at the
  subset scan and span loop. It is not a hard preemptive execution bound, and
  the apply loop itself is not deadline-checked. If the budget expires before
  candidate generation finishes, the native request is returned. Once the
  whole-request gate has been computed, the request is applied rather than
  discarded for exceeding the budget after the gate (v1.5.4 fix); discarding
  completed work saved no time and caused large-context requests to be rejected
  by deadline. Exceptions are caught and own tools are stripped, but
  replacements already applied are not guaranteed to be rolled back.
- There is no explicit provider prompt-cache optimization. System text (apart
  from own tool listings) and persisted history are untouched, and views are
  deterministic for a given request. When an older span is first transformed,
  the request prefix from that point can change, which may affect provider
  cache reuse; recency, thresholds, and shared suspension state can change
  eligibility across requests.

## Fidelity and recovery boundaries

- **Handle-bearing omission views:** large shell head/tail views, syntax
  skeletons, prose extraction, duplicate/subset pointers, search folds, and
  revision records carry handles and can be recovered through
  `feweroc_expand` while the artifact remains authorized and unexpired. Returned
  line ranges are capped at 16,000 characters per call with a continuation hint.
- **Self-reconstructing reductions:** `FewerHistoryReducer` folds replace
  superseded reads with a one-line record and create no handle. They rely on
  the later full-file read's content remaining in the request. If that read
  failed, was itself omitted, or is otherwise unavailable, recovery through
  `feweroc_expand` is unavailable.
- **Non-handle normalization and repetition reductions:** ANSI/progress
  stripping, exact and pattern repetition culling, and JSON compaction create
  no recovery handles. Repetition culling is information-removing from the
  outgoing view: exact repeats become counts, and pattern culling replaces
  varying counter/timestamp lines with one exemplar plus a count. JSON
  compaction uses `JSON.parse`/`JSON.stringify` and schema-once rows; it is
  **not lossless** for duplicate object keys, integers outside the IEEE-754
  safe range, high-precision decimals, exponent or trailing-zero forms, or
  negative zero. Schema-once column headers join keys with commas/tabs without
  escaping, so keys containing comma, tab, or newline can make the header
  ambiguous. Ordinary safe values are preserved.
- **Irreversible removal from the outgoing view:** non-handle reductions,
  superseded folds whose replacement is unavailable, and heuristic
  syntax/prose/JSON selection can remove information from the outgoing view
  without a recovery handle. The original is not modified in OpenCode's
  persisted history; re-read or re-run the source tool to recreate it.
- **Native history:** OpenCode's persisted conversation history is never
  modified by FewerOC. For a handle-bearing view, recovery may also succeed
  from the caller's own native session history after the plugin store expires,
  because the fallback searches that history and verifies digest and length.

## Tiny sessions

With fewer than 8 tool results, the router admits only:

- `FewerRecordCompactor` JSON/JSONL compaction (safe values; above the normal
  per-span materiality threshold);
- byte-identical duplicate/subset pointers (`FewerResultDeduplicator`,
  `FewerSymbolIndex`) at ≥1,024 estimated tokens;
- `FewerShellReducer` views at ≥4,000 estimated tokens, which may include a
  handle-bearing head/tail omission view.

The newest result is protected from content omission, though duplicate/subset
pointers and normalization/compaction can still apply, and exact-output rules
still apply. No syntax skeletons, prose extraction, search grouping,
revision/write folds, superseded-history folds, or tool pruning occur below 8
tool results. Tiny tasks usually see little or no effect, but behavior is not
guaranteed to be identical to native.

## Status and reset commands

`/feweroc-status`, `/feweroc-reset`, and the `feweroc_status` tool produce local
reports. The slash commands call `ctx.session.prompt` to display the report, so
**manually requesting them sends a prompt and may consume ordinary model
tokens**. Automatic optimization makes no auxiliary model calls.

- Report prompts (recognized by the `[FewerOC local report` marker) are routed
  with a throwaway stats copy: they may still be optimized for that request, but
  they do not increment counters or change the last decision.
- `/feweroc-reset` replaces counters with a fresh zeroed state (`lastReason =
  reset`), persists it through a serialized write queue, and then sends its own
  excluded report prompt. An immediate `/feweroc-status` therefore shows zero
  until real requests arrive.
- Counters are plugin-profile-wide, shared across sessions in the same OpenCode
  profile. Status reports requests seen/optimized, estimated tokens saved,
  percent of baseline on optimized requests, average saved per optimized
  request, baseline/committed estimates, module contributors, and rejection
  reasons. Savings are conservative same-request estimator deltas across
  optimized requests, not provider-reported counts or whole-task guarantees.
- Persisted stats writes are snapshotted and serialized so an older in-flight
  write cannot overwrite a reset.

## What is deliberately absent

- No model calls for routing or optimization.
- No network, telemetry, accounts, or license checks.
- No configuration surface.
- No whole-task non-increase claim: smaller requests can still change model
  behavior downstream.
