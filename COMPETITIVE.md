# Competitive scope

FewerOC's published benchmarks compare the plugin with **native OpenCode** on
identical tasks, fixtures, models, and repetitions.

**No head-to-head benchmark against other optimization plugins has been run,
and no claim of superiority over them is made.**

This is deliberate, not an omission of unfavorable data. The main competing
tools use different mechanisms and configuration surfaces — model-driven
compression tools, ruleset/persona injection, shell-output wrappers, and hosted
proxies. A fair comparison would require a separate, pre-registered protocol
that tunes each tool per its own documentation, controls for prompt-cache
effects and model-driven tool calls, and publishes results even where FewerOC
loses.

If you want to run a comparison, the public harness in `repro/` runs any
OpenCode model against the same fixtures. Report the tool versions, settings,
model/provider, OS, repetitions, completion, tokens, and cost; do not compare a
tuned configuration with an untuned one.

When a controlled competitive study is available, it will be published in full,
including losses.
