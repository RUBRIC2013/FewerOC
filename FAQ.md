# Frequently asked questions

**What changed in v1.5.5 since v1.5.1?**
v1.5.5 includes all changes since v1.5.1 (v1.5.2–v1.5.4 were internal builds
folded into v1.5.5):
- **Risk-floor fix for huge contexts:** the omission risk floor now scales with
  the mutable envelope being changed (3% for long sessions, 6% for sessions
  under 16 spans), not the whole request. Previously a huge context with a small
  compressible tool output could never clear the floor and every candidate
  became `below_threshold`.
- **Large-context deadline fix (v1.5.4):** an equivalent faster token estimator
  makes routing several times quicker; the cooperative candidate-generation
  budget is now 1,500 ms; and once the admission gate has been computed the
  request is applied instead of being discarded for exceeding the deadline after
  the gate.
- **Provider-metadata protection fix (from v1.5.2):** local tool results
  carrying `providerMetadata` are eligible again; provider-owned results are
  protected by `providerExecuted === true` or non-null `native` metadata.
- **Status/reset fixes (from v1.5.3):** `/feweroc-reset` starts at zero and its
  report prompt (and the status report prompt) no longer adds a full-history
  routing delta; the status summary shows optimized-request percentage,
  estimated tokens saved as a percentage of baseline, average saved per
  optimized request, and clearer module/rejection details.

The 2,240-episode live matrix was not rerun after v1.5.1; those numbers belong
to the v1.5.1 build. v1.5.5 passes 62/62 tests, the deterministic benchmark
(60.49%), and black-box replay (57.6% byte reduction). v1.5.6 changes no
optimization logic (version banner and packaging: npm package, in-repo
`.opencode/` example, launch assets) and likewise passes 62/62 tests. v1.5.7
is a packaging and metadata release (repository moved to RUBRIC2013/FewerOC and
npm metadata refreshed) with no optimization-logic changes from v1.5.6 and
likewise passes 62/62 tests.

**Why were all my requests rejected as `below_threshold`?**
`below_threshold` means candidates were formed but the certified gain did not
clear the materiality/risk floor. Before v1.5.5 the omission risk floor was 3–6%
of the **whole request**, so a 2M-token context required 60k+ tokens of savings
even when only ~8k tokens were compressible. v1.5.5 scales the floor to the
mutable envelope actually being changed, so large contexts with modest but real
compressible tool output can be admitted. Very small or marginal candidates are
still rejected intentionally.

**Why were all my large-rewrite requests rejected by `deadline`?**
Before v1.5.5, the 400 ms budget could be exceeded while routing a large context,
and even a request that had already passed the admission gate was rejected if
the final deadline check fired. v1.5.5 uses a faster value-equivalent estimator,
raises the cooperative budget to 1,500 ms, and applies completed gate results
instead of discarding them. If a request is still rejected by deadline, it means
candidate generation itself did not finish within 1,500 ms.

**I upgraded from an old build and still see zero admissions. What should I check?**
Remove old `feweroc.ts` files from `.opencode/plugins/` (project and global) and
make sure only v1.5.7 `feweroc.js` is installed (via the npm package or a
single manual copy — not both, and not the repo's `.opencode/` example copy on
top of an npm install). Pre-1.5 builds used a different filename and could
treat metadata key presence as protection. Confirm the first line starts with
`/*! FewerOC 1.5.7` and the SHA-256 matches `SHA256SUMS.txt`.

**Why did `/feweroc-status` show a large number right after `/feweroc-reset`?**
Before v1.5.3, the reset command's own report prompt re-entered the context hook
and counted a full-history routing delta. v1.5.3+ detects report prompts and
routes them with a throwaway stats copy, so reset stays at zero until real
requests arrive. Counters are shared across sessions in the profile; use reset
to zero them.

**Will it change what the model sees incorrectly?**
It changes views of old tool results in the outgoing request; persisted OpenCode
history is never modified, and user messages and tool-call pairings are never
altered (FewerOC only removes its own tool-listing lines from the system
prompt). The newest result is protected from content-omission transforms,
though duplicate/subset pointers and normalization may apply. Diagnostics are
intended to be retained by shell/log omission and search
grouping, but reduction is text-pattern based and not a formal guarantee for
every format. JSON compaction is not lossless for duplicate keys, integers
beyond the IEEE-754 safe range, high-precision decimals, exponent or
trailing-zero forms, or negative zero, and schema-once headers can be ambiguous
for keys containing comma, tab, or newline. See
[ARCHITECTURE.md](ARCHITECTURE.md#fidelity-and-recovery-boundaries).

**Is every omission recoverable with `feweroc_expand`?**
No. Handle-bearing omission views (large shell head/tail views, syntax
skeletons, prose extraction, duplicate/subset pointers, search folds, and
revision records) are recoverable while the authorized artifact remains
unexpired. `FewerHistoryReducer` folds are self-reconstructing from a later
full-file read and do not create handles; the later read's success and
continued availability are not independently verified. ANSI/progress stripping,
exact/pattern repetition culling, and JSON compaction are non-handle reductions
and cannot be expanded. OpenCode's persisted history still contains the
original, and handle recovery can also search the caller's native session
history.

**Can it increase my token usage?**
Per request, FewerOC uses conservative same-request accounting that includes all
added bytes and rejects anything not estimated smaller. In the deterministic
benchmark, 0 request-growth violations were observed across 7 scenarios under
the stated estimator; this is not a mathematical proof for every provider
tokenizer. Whole-task totals depend on the model's path. Some categories are
negative, including general-suite small tasks and Greenfield XL for Nemotron.

**What happens on tiny one-shot tasks?**
Below 8 tool results the router admits only JSON compaction (safe values),
byte-identical duplicate/subset pointers at ≥1,024 estimated tokens, and large
shell-result views at ≥4,000 estimated tokens (which may include a
handle-bearing head/tail omission). It does not create syntax skeletons, prose
extraction, search grouping, revision/write folds, superseded-history folds, or
tool pruning below 8 results. Effects on tiny tasks are usually near zero but
can vary with sampling.

**Which languages does it work with?**
Tested live on JavaScript/TypeScript, Python, Go, Rust, JSON data, and mixed
repositories; declaration skeletonization covers 20+ languages with exact-text
fallback. Some language checks validate text fidelity only, not compiled or
executed behavior. Unrecognized languages fall back to exact text.

**Does it need my API keys, an account, or the internet?**
FewerOC itself makes no network calls and needs no account. Ordinary OpenCode
model communication still requires whatever connectivity and provider
credentials its configured model uses.

**Does it slow requests down?**
No auxiliary inference calls are made. Local routing overhead measured
26.6–27.3 ms average (50.4–51.1 ms max) in a 110-turn, 3-session soak. The
400 ms deadline is checked cooperatively at several points, not enforced as a
hard preemptive bound. In the v1.5.1 live matrix, median wall time was
14,672 vs 14,708 ms (+0.25%) and mean wall time was 29,815 vs 32,367 ms
(+8.56%). No speed improvement is claimed.

**Does it preserve provider prompt caching?**
FewerOC has no explicit prompt-cache optimization or guarantee. System text
(apart from own tool listings) and persisted history are untouched, and views
are deterministic for a given request. When an older span is first transformed,
the request prefix from that point can change, which may affect provider cache
reuse. Once a handle-bearing view is admitted it is skipped on later requests,
but recency, thresholds, and shared suspension state can change eligibility.

**What if the model needs something FewerOC shrank?**
For handle-bearing views it calls `feweroc_expand` with the handle and gets
digest-verified original lines (16,000-character cap per range, with a
continuation hint), a line range, or up to eight ranges. Superseded-history
folds rely on the later full read remaining in the request.
Reducers whose views keep being expanded suspend themselves using shared local
plugin-storage counters, not per-session isolation.

**Is my code or data collected anywhere?**
No telemetry, no phone-home. Local counters only. Recovery artifacts containing
handle-bearing omitted tool output are stored locally in OpenCode's plugin
storage; see [PRIVACY.md](PRIVACY.md). The 7-day TTL is logical expiry for
FewerOC's store and does not delete native OpenCode history or guarantee content
is permanently deleted if the host storage lacks deletion.

**Why is the headline 30–45% but the deterministic benchmark 60%?**
The deterministic benchmark compresses fixed request streams where the same
bloated history repeats verbatim. Live whole-task totals include model step
variance, output tokens, and tasks with little compressible material. DeepSeek
V4 Flash combined 29.2%, Nemotron 3.5 Lightning combined 42.1%, all-tests
token-weighted 39.3%. The 39.3% counts cache reads at full weight (79.6% of
baseline tokens); excluding cache reads, non-cached tokens fell 11.5%, and
estimated API cost at recorded prices fell 34.0%. Both figures are reported
with their method.

**Is completion proven equivalent?**
No. Observed completion was 1,056/1,120 plugin (94.3%) vs 1,068/1,120 baseline
(95.4%), a −1.07 percentage-point difference. Paired outcomes were 1,019 both
verified, 49 baseline-only, 37 plugin-only, and 15 neither verified. This is an
observed difference, not an equivalence claim; no formal equivalence test was
performed.

**Is this open source?**
No. FewerOC is proprietary freeware: free to use personally, professionally,
and commercially, but not open source. The runtime file is inspectable, and the
benchmark data and verifier are published so the performance claims can be
checked. There is no prior public license grant.

**Can I redistribute it or bundle it into my product?**
No. See [LICENSE.txt](LICENSE.txt). Resale, public redistribution, sublicensing,
and incorporation into competing products require written permission.

**Can I configure or disable parts of it?**
There is intentionally nothing to configure; the router decides per request. To
disable FewerOC entirely, uninstall it (`opencode plugin remove feweroc` for
the npm install) or remove the file (manual install), then `/reload`.

**What does it cost?**
Nothing. Free for personal and commercial use.

**Which OpenCode version?**
Live-validated on v2.5.1 (v1.5.1 matrix); v1.5.7 is the current release
(packaging/metadata-only change from v1.5.6, which carried the compatibility,
status-accounting, and large-context fixes) tested against the same OpenCode
plugin schema. v2.5+ is expected but unverified; future versions are not claimed.

**Does FewerOC guarantee lower bills?**
No. It reduces estimated request size and measured pooled tokens on the tested
workloads. Monetary savings depend on provider pricing and workload mix.
Published dollar figures are estimates from recorded list prices, not invoices.
