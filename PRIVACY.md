# Privacy

FewerOC runs locally inside your OpenCode installation. It has no servers, no
accounts, and no telemetry.

## What FewerOC observes

- The outgoing request that OpenCode is about to send to the model: system
  messages, conversation messages, tool results, tool catalog, and request
  options.
- It reads project manifest files (for example `package.json`) from the project
  directory to resolve installed documentation versions for one optional
  reducer. Files are read locally and only token-relevant terms are retained.

## What FewerOC transforms

- Only copies of old tool results in the **outgoing request**. Persisted
  OpenCode history is never modified.
- It never alters user messages or tool-call pairings, and does not alter
  system text apart from removing FewerOC's own tool-listing lines. The newest
  result is protected from content-omission transforms, though duplicate/subset
  pointers and normalization (ANSI/progress stripping, repetition/pattern
  culling, JSON compaction) may still apply to it.
- Handle-bearing omission views replace content with a pointer and a recovery
  handle. `FewerHistoryReducer` folds and non-handle normalizations/repetition
  reductions do not create handles; their originals remain only in OpenCode's
  persisted history unless re-read or re-run.

## What FewerOC stores

- **Local counters** in OpenCode's plugin-scoped storage under the key `stats`:
  request/admission counts, per-module parts and estimated gains, suspension
  state, and short path labels used to detect re-reads. No prompt text, no file
  contents, no secrets. Counters and suspension state are shared across
  sessions using the same plugin storage.
- **Recovery artifacts** for handle-bearing omitted originals: in memory
  (bounded to 200 artifacts, 4,000,000 characters total, 1,000,000 characters
  per artifact) and, when an original is ≤512,000 characters, persisted in
  OpenCode's plugin-scoped storage under `artifact:<handle>`. Persistence is
  indexed and bounded to 200 entries with a 7-day TTL. These copies can contain
  whatever the omitted tool result contained, including sensitive project
  content. Artifacts are bound to the session and project that produced them.
  Handle-less transformations do not create these copies.

## Where it is stored

OpenCode's own plugin storage. On OpenCode v2.5.1 Windows this is the local
OpenCode data store (SQLite `kv` table with plugin-prefixed keys). FewerOC does
not choose or transmit the location.

## Retention

- Counters persist until reset or storage is cleared.
- In-memory recovery artifacts are evicted oldest-first at 200 entries or
  4,000,000 characters, and expire 7 days after their `storedAt` timestamp.
- Persisted recovery artifacts are indexed (maximum 200), expire 7 days after
  their original `storedAt` timestamp, and are deleted during index cleanup
  (at setup) or index eviction when the host storage API exposes deletion.
  Expired entries are never served. Reads load a durable entry by handle
  directly and verify authorization, expiry, and digest; current index
  membership is not re-checked. Loading an artifact refreshes its in-memory
  timestamp; if its handle remains indexed, the durable timestamp is unchanged.
  If the handle was dropped from the index but its storage key survived (no
  delete API), loading it within TTL re-adds it to the index with a refreshed
  timestamp. Without a delete API, an entry dropped from the index may remain
  readable until its own TTL, and residual bytes may remain in the host store
  until it is cleared.
- **Logical expiry vs native history:** the 7-day TTL applies to FewerOC's
  recovery store only. Expired entries are not served from that store, but
  OpenCode's own persisted conversation history is not modified and may still
  contain the original content. For a handle-bearing view, recovery can still
  succeed from the caller's own native session history, or from a later
  full-file read for superseded-history folds. The TTL is not a guarantee that
  content is permanently deleted or inaccessible elsewhere.

## What is sent to model providers

FewerOC itself sends nothing. Ordinary OpenCode operation sends your request
context to the model provider you configured; that is true with or without
FewerOC. FewerOC's transformations change the size of some tool-result content
in that request, and handle-bearing omitted content can be recovered into later
requests only if the model calls `feweroc_expand` — which is itself an ordinary
tool call sent to your provider.

## Clearing local data

- `/feweroc-status` and `/feweroc-reset` display local reports by calling
  `ctx.session.prompt`; manually invoking them sends a prompt and may consume
  ordinary model tokens. Report prompts are excluded from counters. `/feweroc-reset`
  clears counters (not recovery artifacts), persists zero, and an immediate
  status starts at zero. Counters are shared across sessions in the profile.
- Recovery artifacts are scoped to the session and project that produced them;
  other sessions cannot read them even with a valid handle.
- To remove persisted recovery artifacts, delete the plugin-scoped keys from
  OpenCode's storage. With the OpenCode v2.5.1 SQLite store, the keys are
  prefixed `plugin:<hex-encoded plugin id>:artifact:` and
  `plugin:<hex-encoded plugin id>:stats`. Back up the database first; deleting
  rows is an advanced operation and outside FewerOC's support scope.
- Deleting the plugin file does **not** automatically delete this storage.

## Uninstall

See [INSTALL.md](INSTALL.md#uninstall). Uninstalling stops all FewerOC activity
and transformations; residual local storage is described above.
