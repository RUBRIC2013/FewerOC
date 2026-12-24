# Install, upgrade, uninstall

## Requirements

- OpenCode v2.5 or newer. **Directly validated on v2.5.1 (Windows 11, desktop/CLI).** Other v2.5+ builds and operating systems are expected to work but are not directly validated.
- No separate runtime dependencies, no account, and no API keys for FewerOC itself. Ordinary OpenCode model communication still requires whatever connectivity and provider credentials its configured model uses; FewerOC itself makes no network calls.

## Install with OpenCode (recommended)

Install the npm package and add it to your global configuration:

```sh
opencode plugin add feweroc
```

Alternatively, add it manually to `opencode.json(c)`:

```json
{
  "plugins": ["feweroc"]
}
```

Then run `/reload` in OpenCode (or start a new session). If OpenCode is already open, `/reload` picks up the change.

## Single-file install (manual)

1. Download `feweroc.js`.
2. Create `.opencode/plugins/` in your project if it does not exist, and copy the file to `.opencode/plugins/feweroc.js` (project only), or copy it to your global plugin folder (all projects):
   - **Windows:** `%USERPROFILE%\.config\opencode\plugins\feweroc.js`
   - **macOS/Linux:** `~/.config/opencode/plugins/feweroc.js`
3. In OpenCode, run `/reload` (or start a new session).

Only install one copy of FewerOC per profile/session; do not keep both a package install and a manual file copy active together.

> **Repository example:** this GitHub repository carries the same file at
> `.opencode/plugins/feweroc.js` (byte-identical to the release asset) with a
> minimal `.opencode/opencode.jsonc`. Opening a clone of this repo in OpenCode
> therefore loads FewerOC locally — convenient for trying it, but clone users
> should not also run `opencode plugin add feweroc` in the same profile
> without removing the local copy.

## Verify the download

Compare the file's SHA-256 against `SHA256SUMS.txt`:

```sh
# Windows PowerShell
Get-FileHash .\feweroc.js -Algorithm SHA256
# macOS/Linux
shasum -a 256 feweroc.js
```

Expected value is recorded in `SHA256SUMS.txt` and `release/MANIFEST.json`.

## Upgrade

1. Remove any old `feweroc.ts` file from `.opencode/plugins/` (project and global
   plugin folders), and replace the old `feweroc.js` with the new file. Do not
   leave both files installed.
2. `/reload`.

Old pre-1.5 builds distributed as `feweroc.ts` could treat the mere presence of
`providerMetadata` keys on local tool results as protection and therefore admit
nothing. v1.5.2 fixed that (`providerExecuted === true` or non-null `native`
metadata is the protection trigger); v1.5.3 fixed status/reset accounting so
`/feweroc-reset` starts at zero and status report prompts do not add counters;
v1.5.5 fixes large-context deadline rejections (faster estimator, 1,500 ms
cooperative budget, completed gate results applied) and the large-context
risk floor; v1.5.6 is a packaging release (npm package `feweroc`, in-repo
`.opencode/` example, launch assets); v1.5.7 is a packaging and
repository-metadata release (repository moved to
[`RUBRIC2013/FewerOC`](https://github.com/RUBRIC2013/FewerOC) and npm metadata
refreshed), with **no optimization-logic changes** from v1.5.6. Confirm the new
file's first line starts with `/*! FewerOC 1.5.7` and its SHA-256 matches
`SHA256SUMS.txt` / `release/MANIFEST.json`.

There is no migration step. Local counters continue from their previous values.
Recovery artifacts created by older versions may be unavailable under the
current session/project authorization and retention rules (session/project
binding, the 512,000-character persistence cap, the 200-entry index, and the
7-day TTL); if a handle is rejected, re-read or re-run the original tool to
recreate it. Native OpenCode history is not modified by upgrading.

## Uninstall

- **npm package install:** run `opencode plugin remove feweroc` (or remove `"feweroc"` from `plugins` in `opencode.json(c)`), then `/reload`.
- **manual single-file install:** delete `.opencode/plugins/feweroc.js` (and any global copy), then `/reload`.

This removes the plugin from new requests. It does **not** automatically delete
plugin-scoped storage that OpenCode may have retained (local counters and capped
recovery artifacts). See [PRIVACY.md](PRIVACY.md#clearing-local-data) for how to clear it.

## Troubleshooting

- **Little effect on tiny tasks:** expected. Below 8 tool results FewerOC admits only JSON compaction (safe values), byte-identical duplicate/subset pointers at ≥1,024 estimated tokens, and large shell-result views at ≥4,000 estimated tokens (which may include a handle-bearing head/tail omission). It does not create skeletons/prose/search/revision/superseded folds or prune tools below 8 results. Effects on tiny tasks are usually near zero but can vary with sampling.
- **`/feweroc-status` shows low admissions:** check whether your sessions contain large logs, large JSON, or long histories. Savings scale with compressible material. Counters are shared across sessions in the profile; `/feweroc-reset` zeros them and status immediately after reset should show zero.
- **Plugin not loading:** confirm the file is directly inside `.opencode/plugins/` and ends in `.js`; run `/reload`; check OpenCode's log for load errors.
- **Model errors after install:** remove the file and `/reload`. FewerOC falls back to the native request on any internal error, but if you suspect an interaction, please report it (see [SUPPORT.md](SUPPORT.md)).
