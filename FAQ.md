# Frequently asked questions

**Will it change what the model sees incorrectly?**
It changes views of old tool results in the outgoing request — never your
persisted history, system/user instructions, tool-call pairings, or the newest
results. Every omission is recoverable byte-exact via `feweroc_expand`, and
diagnostics (errors, locations, expected/got values) are retention-protected.

**Can it increase my token usage?**
Per request, FewerOC enforces conservative same-request accounting that includes
all added bytes and rejects anything that is not estimated smaller. In the
deterministic benchmark, no request-growth violations were observed (0 of 10
scenarios). This is an estimator-based admission rule — OpenCode does not expose
provider tokenizers — not a mathematical proof for every provider. Whole-task
totals also depend on the model's path: on very small tasks the effect is ≈0%,
and one category family in our material suite (very large greenfield specs) is
unreliable in both arms at the tested model tier.

**What happens on tiny one-shot tasks?**
Nothing — deliberately. Below 8 tool results the router admits only lossless
encodings and byte-identical deduplication.

**Which languages does it work with?**
Tested live on JavaScript/TypeScript, Python, Go, Rust, JSON data, and mixed
repositories; declaration skeletonization covers 20+ languages with exact-text
fallback. Some language checks validate text fidelity only, not compiled or
executed behavior. Unrecognized languages fall back to exact text.

**Does it need my API keys, an account, or the internet?**
No. No network calls at all.

**Does it slow requests down?**
No auxiliary inference calls are made. Local routing overhead is sub-millisecond
typical and hard-bounded by a 400 ms deadline, after which the native request
passes through. In live A/B testing, mean wall time was 38.6 s vs 37.9 s
(material suite) and 20.7 s vs 19.8 s (general suite) — differences within
model variance.

**What if the model needs something FewerOC shrank?**
It calls `feweroc_expand` with the handle and gets the exact original bytes
(SHA-256 verified), a line range, or up to eight ranges in one call. Reducers
whose views keep being expanded suspend themselves automatically.

**Is my code or data collected anywhere?**
No telemetry, no phone-home. Local counters only. Note that recovery artifacts
containing omitted tool output are stored locally in OpenCode's plugin storage;
see [PRIVACY.md](PRIVACY.md).

**Why is the headline ~35% but the deterministic benchmark 60%?**
The deterministic benchmark compresses fixed request streams where the same
bloated history repeats verbatim. Live whole-task totals also include the
model's own step variance, output tokens, and tasks with little compressible
material. Both figures are reported with their method.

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
disable FewerOC entirely, remove the file.

**What does it cost?**
Nothing. Free for personal and commercial use.

**Which OpenCode version?**
Validated on v2.5.1. v2.5+ is expected but unverified; future versions are not
claimed.

**Does FewerOC guarantee lower bills?**
No. It reduces estimated request size and measured pooled tokens on the tested
workloads. Monetary savings depend on provider pricing (uncached input, cached
input, output, reasoning) and on your workload mix. Published dollar figures are
estimates from recorded list prices.
