# Architecture

FewerOC is a single-file OpenCode plugin that reduces the size of the
**outgoing** model request without modifying persisted conversation history.

## Data flow

```
OpenCode builds request
        │
        ▼
context hook (FewerHostAdapter)
        │  snapshot request; on any failure → native bypass
        ▼
FewerContextRouter (deterministic; no model calls)
        │  read situation: recency, supersession, mentions, exactness
        │  propose per-span candidate views
        ▼
FewerSpanProtection
        │  lock system/user text, tool pairings, newest results,
        │  named files, edit targets, error results
        ▼
FewerAdmissionGate
        │  count complete candidate request incl. handles, recovery
        │  schema, option deltas; admit only if estimated smaller
        ▼
apply to request copy (single transaction)
        │  store omitted originals (digest-addressed, bounded)
        ▼
outgoing request
```

## Components (28)

Status legend: **A** active, **P** partial subset, **D** audited dormant.

### Control plane — decisions
| Component | Status | Role |
|---|---|---|
| FewerHostAdapter | A | OpenCode context-hook adapter; snapshot-or-bypass |
| FewerContextRouter | A | Deterministic per-span candidate selection |
| FewerAdmissionGate | A | Whole-request conservative accounting |
| FewerSpanProtection | A | Locks instructions, pairings, recency, edit targets, errors |
| FewerCachePolicy | A | Stable prefixes; deterministic views |
| FewerTokenAccounting | A | Local-only counters and status |
| FewerReducerPolicy | A | Session suspension for reducers that keep being expanded |

### Evidence plane — knowing the session
| Component | Status | Role |
|---|---|---|
| FewerRecoveryStore | A | Digest-verified originals behind handles |
| FewerSymbolIndex | P | Subset-read detection within the request |
| FewerSearchReducer | P | Relevance folds and grouped match lists |
| FewerDeclarationMap | P | Combined declaration maps replacing skeletons |
| FewerDocResolver | P | Manifest-based doc version terms |
| FewerFactIndex | D | No token-safe surface on the host |
| FewerSkillIndex | D | No token-safe surface on the host |

### Reduction plane — shrinking content
| Component | Status | Role |
|---|---|---|
| FewerShellReducer | A | ANSI/progress stripping; exact and pattern repetition collapse; diagnostics retained |
| FewerRecordCompactor | A | Lossless JSON/JSONL schema-once encoding |
| FewerHistoryReducer | A | Superseded-observation folds (only with a retained full copy) |
| FewerSyntaxReducer | A | Declaration skeletons, 20+ languages, exact-text fallback |
| FewerTextExtractor | A | Extractive prose selection; never paraphrases |
| FewerLatentContext | D | No latent-context surface in text APIs |

### Execution plane — shrinking work
| Component | Status | Role |
|---|---|---|
| FewerToolPruner | A | Session-sticky catalog pruning above a materiality floor |
| FewerProgressGuard | A | Repeated-action fingerprinting |
| FewerResultDeduplicator | A | Identical results → pointer |
| FewerTaskTracker | A | Intent/state from real traffic |
| FewerReasoningBudget | A | Narrow reasoning reduction on documented providers |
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

## Protections

- System and user messages are never altered.
- Tool-call/result pairing and message roles are preserved.
- Newest results, files named in the current message, files under active edit,
  error-typed results, and exact-output requests are never omitted.
- Diagnostics (errors, warnings, locations, expected/got values) are retained
  by every reducer.
- Omissions carry `fw_<sha256-prefix>_<length>_<tool>` handles; recovery
  verifies digest, length, **owner session and project**, and expiry. Malformed,
  unknown, expired, and unauthorized handles return the same unavailable result.
- Recovery artifacts are bounded: 1,000,000 characters per artifact,
  4,000,000 characters and 200 artifacts in memory, 200 durable entries with a
  7-day TTL.
- The read fallback resolves real paths, rejects absolute paths, blocks
  symlink/junction escapes from the project root, caps file size, and never
  substitutes changed bytes for the original.
- Reducers whose views are expanded back suspend themselves for the session.
- Any exception, malformed structure, or deadline overrun → native request.

## What is deliberately absent

- No model calls for routing or optimization.
- No network, telemetry, accounts, or license checks.
- No configuration surface.
- No whole-task non-increase claim: smaller requests can still change model
  behavior downstream.
