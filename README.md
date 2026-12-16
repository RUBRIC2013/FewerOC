# FewerOC

**Same coding tasks. About one-third fewer tokens on context-heavy work.**

FewerOC is a token-economy plugin for [OpenCode](https://opencode.ai). It
reduces the redundant context that coding agents re-send on every request —
verbose logs, superseded file reads, bulky JSON, duplicate tool results — using
deterministic local optimization. One file, zero configuration, no additional
model calls.

The runtime plugin is distributed through this repository's **Releases** page.
The repository itself contains documentation, benchmark evidence, and
verification tools.

**Proprietary freeware — free for personal and commercial use.**

- **Download:** `feweroc.js` from this repository's **Releases** page (one file, 78,241 bytes)
- **SHA-256:** `67F52EE5C8498777E8F019A5CF581FCAC0538912615C81BF0A9B255DA10AFF5C`
- **Install:** copy to `.opencode/plugins/`, run `/reload` — [3 steps](INSTALL.md)
- **Verified on:** OpenCode v2.5.1 (Windows 11), DeepSeek V4 Flash via DeepInfra

---

## Measured results

Two internal 560-episode live validation suites (1,120 episodes,
**191,382,887 provider-reported tokens**), every episode functionally verified
by executing the project's own tests. These were collected on the historical
v1.3.2 build; the 1.5.0 artifact adds recovery-isolation and retention
corrections and was re-verified with the deterministic benchmark, a 330-request
soak, security regressions, and smoke tests (see [BENCHMARK.md](BENCHMARK.md)).

| Suite | Episodes | Pooled token savings | 95% CI |
|---|---:|---:|---|
| Material-rich (long sessions, logs, large repos/JSON) | 560 | **34.5%** | 25.9–40.1% |
| General all-category | 560 | **29.0%** | 17.0–35.7% |
| Deterministic identical-request benchmark | 10 scenarios | **60.5%** | estimator-based |

- Task completion: **268/280 vs 267/280** verified (material suite); **268/280 vs 271/280** (general suite). Differences are within model sampling variance; all observed failures were model- or provider-side.
- **0 plugin errors** across all 1,120 episodes.
- Median paired-episode savings: 28.2% (material), 15.4% (general).
- Estimated cost per verified successful task: **$0.0042 vs $0.0055** (material suite, list prices).
- Estimated monetary savings: **24.4%** (material), **22.6%** (general) — *estimated from recorded provider list prices, not invoices.*

Unfavorable results are published too: in the general suite, four small-task
categories averaged slightly negative (model step-count variance), and one
category in the material suite (a very large greenfield spec) is unreliable in
both arms at this model tier. Details: [BENCHMARK.md](BENCHMARK.md),
[benchmarks/RESULTS.md](benchmarks/RESULTS.md).

**Scope:** the material-rich suite intentionally targets workloads with more
compressible context. It is not representative of every coding workload. The
general suite is the broader estimate.

---

## Install

1. Download `feweroc.js` from this repository's **Releases** page.
2. Copy it to `.opencode/plugins/` in your project (or `~/.config/opencode/plugins/` for all projects).
3. Run `/reload` in OpenCode.

That's it. No configuration, no `npm install`, no account, no options.

Full instructions, including uninstall and upgrade: [INSTALL.md](INSTALL.md).

---

## What it does

On every model request, a deterministic local router inspects the outgoing
context and proposes smaller views of **old, completed tool results**:

- **Logs** — strips ANSI/progress noise, collapses exact and counter-varying repetition, keeps every error, warning, and location line.
- **Source reads** — older reads become declaration skeletons (20+ languages, exact-text fallback).
- **Superseded reads** — folded to one-line records only when a newer full copy is retained in the same request.
- **JSON/JSONL** — lossless re-encoding (schema-once rows), values never altered.
- **Fetched prose** — exact extractive paragraph selection; never paraphrased.
- **Duplicates** — byte-identical results collapse to a pointer.
- **Tool catalog** — session-sticky pruning, only when the schema saving is large.

Omitted content is bound to the session and project that produced it. A valid
handle cannot recover content from another session or project, and changed
workspace files are never served as the original.

**Protected from all transformations:** system and user messages, tool-call
pairings, the newest results, files you named in the current message, files
under active edit, error-typed results, and exact-output requests.

Omitted content carries a `fw_…` handle. `feweroc_expand` returns the exact
original bytes (SHA-256 verified), a line range, or up to eight ranges per call.

## How admission works

OpenCode does not expose provider tokenizers to plugins, so FewerOC uses
conservative interval estimates. Every candidate transformation must pass
same-request accounting that includes **all** added bytes — handle headers,
recovery tool schema, option deltas — against the bytes removed:

> `lower(baseline mutable) − upper(candidate mutable) ≥ 0` and above a materiality threshold.

If that inequality fails, the native request is sent unchanged. No request-growth
violations were observed in the deterministic validation benchmark under its
stated measurement method (0 of 10 scenarios). This is an estimator-based
admission rule, not a mathematical proof against every provider tokenizer.

If FewerOC is idle (nothing worth compressing), it adds no model-visible
content: no tool schemas, no handles, no system text. Its own tool listing
lines are removed from the request. Runtime overhead is local CPU only,
bounded by a 400 ms deadline after which the native request passes through.

## Privacy and security

- No network calls, no telemetry, no accounts, no phone-home.
- Imports only Node builtins: `node:fs`, `node:path`, `node:crypto`.
- No source maps, no embedded private source, no subprocesses, no `eval`.
- Local counters only; `/feweroc-status` shows estimated same-request savings.
- Recovery artifacts: ≤4,000,000 chars / 200 entries in memory, 1,000,000 chars
  per artifact, durable retention 200 entries with a 7-day TTL. Details and
  cleanup in [PRIVACY.md](PRIVACY.md).
- Uninstall is deleting the file; cleanup instructions in [PRIVACY.md](PRIVACY.md).

See [SECURITY.md](SECURITY.md) for the threat model, reporting process, and
known limitations.

## Requirements and compatibility

- **Validated:** OpenCode v2.5.1 desktop/CLI on Windows 11; model `deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731`.
- **Expected but unverified:** other OpenCode v2.5+ builds, other operating systems, other providers/models.
- **Not claimed:** equivalent savings across models; future OpenCode versions.

## Licensing

Proprietary freeware. Free to use personally, professionally, and commercially.
See [LICENSE.txt](LICENSE.txt) for the full terms, including restrictions on
redistribution and competing products. A short license notice is embedded in
the artifact header; the full terms are in [LICENSE.txt](LICENSE.txt).

## Documentation

| Document | Contents |
|---|---|
| [INSTALL.md](INSTALL.md) | Install, upgrade, uninstall, verify checksum |
| [FAQ.md](FAQ.md) | Common questions and honest limits |
| [ARCHITECTURE.md](ARCHITECTURE.md) | 28-component design and data flow |
| [BENCHMARK.md](BENCHMARK.md) | Results, methodology, limitations |
| [benchmarks/RESULTS.md](benchmarks/RESULTS.md) | Full per-category tables |
| [benchmarks/REPRODUCE.md](benchmarks/REPRODUCE.md) | Recompute stats; black-box A/B tool |
| [SECURITY.md](SECURITY.md) | Security model and vulnerability reporting |
| [PRIVACY.md](PRIVACY.md) | What is observed, stored, and sent |
| [SUPPORT.md](SUPPORT.md) | Support policy and issue template |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [release/RELEASE_NOTES.md](release/RELEASE_NOTES.md) | This release |

---

*FewerOC is an independent project. It is not affiliated with, endorsed by, or
sponsored by OpenCode or any model provider. Benchmark figures describe the
validated environment and workload; your results will vary. The per-request
admission rule reduces estimated request size; it does not guarantee
whole-task token or cost reductions for every workload.*

