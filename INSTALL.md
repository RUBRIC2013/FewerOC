# Install, upgrade, uninstall

## Requirements

- OpenCode v2.5 or newer. **Directly validated on v2.5.1 (Windows 11, desktop/CLI).** Other v2.5+ builds and operating systems are expected to work but are not directly validated.
- No Node.js install, no `npm install`, no account, no API keys for FewerOC itself.

## Install (project)

1. Download `feweroc.js`.
2. Create `.opencode/plugins/` in your project if it does not exist, and copy the file to `.opencode/plugins/feweroc.js`.
3. In OpenCode, run `/reload` (or start a new session).

## Install (all projects)

Copy the same file to:

- **Windows:** `%USERPROFILE%\.config\opencode\plugins\feweroc.js`
- **macOS/Linux:** `~/.config/opencode/plugins/feweroc.js`

Then `/reload`.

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

1. Replace the old `feweroc.js` with the new file.
2. `/reload`.

There is no migration step. Local counters continue from their previous values;
recovery artifacts from the previous version remain readable because the handle
format is unchanged.

## Uninstall

1. Delete `.opencode/plugins/feweroc.js` (and any global copy).
2. `/reload`.

This removes the plugin from new requests. It does **not** automatically delete
plugin-scoped storage that OpenCode may have retained (local counters and capped
recovery artifacts). See [PRIVACY.md](PRIVACY.md#cleanup) for how to clear it.

## Troubleshooting

- **No effect on tiny tasks:** expected. Below 8 tool results FewerOC admits only lossless encodings; short sessions are re-sent too few times for marginal omissions to pay off.
- **`/feweroc-status` shows low admissions:** check whether your sessions contain large logs, large JSON, or long histories. Savings scale with compressible material.
- **Plugin not loading:** confirm the file is directly inside `.opencode/plugins/` and ends in `.js`; run `/reload`; check OpenCode's log for load errors.
- **Model errors after install:** remove the file and `/reload`. FewerOC falls back to the native request on any internal error, but if you suspect an interaction, please report it (see [SUPPORT.md](SUPPORT.md)).
