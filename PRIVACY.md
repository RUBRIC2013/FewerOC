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
- It never alters system or user messages, tool-call pairings, or the newest
  results.

## What FewerOC stores

- **Local counters** in OpenCode's plugin-scoped storage under the key `stats`:
  request/admission counts, per-module parts and estimated gains, suspension
  state, and short path labels used to detect re-reads. No prompt text, no file
  contents, no secrets.
- **Recovery artifacts** for omitted originals: in memory (bounded to 200
  artifacts, 4,000,000 characters total, 1,000,000 characters per artifact) and,
  when an original is ≤512,000 characters, persisted in OpenCode's plugin-scoped
  storage under `artifact:<handle>`. Persistence is indexed and bounded to 200
  entries with a 7-day TTL; expired entries are deleted when the host storage
  API supports deletion. These copies can contain whatever the omitted tool
  result contained, including sensitive project content. Artifacts are bound to
  the session and project that produced them.

## Where it is stored

OpenCode's own plugin storage. On OpenCode v2.5.1 Windows this is the local
OpenCode data store (SQLite `kv` table with plugin-prefixed keys). FewerOC does
not choose or transmit the location.

## Retention

- Counters persist until reset or storage is cleared.
- In-memory recovery artifacts are evicted oldest-first at 200 entries or
  4,000,000 characters, and expire after 7 days.
- Persisted recovery artifacts are indexed (maximum 200), expire after 7 days,
  and are deleted on expiry when the host storage API exposes deletion. Without
  a delete API, expired entries are never served and newer writes replace the
  index; residual bytes may remain in the host store until it is cleared.

## What is sent to model providers

FewerOC itself sends nothing. Ordinary OpenCode operation sends your request
context to the model provider you configured; that is true with or without
FewerOC. FewerOC's transformations change the size of some tool-result content
in that request, and omitted content can be recovered into later requests only
if the model calls `feweroc_expand` — which is itself an ordinary tool call sent
to your provider.

## Clearing local data

- `/feweroc-reset` clears counters (not recovery artifacts).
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
