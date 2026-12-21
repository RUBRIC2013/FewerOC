# Support

FewerOC is free proprietary freeware maintained by its copyright holder. Support
is discretionary; no SLA, maintenance commitment, or compatibility guarantee is
provided.

## Before reporting

1. Check [FAQ.md](FAQ.md) and [INSTALL.md](INSTALL.md#troubleshooting).
2. Confirm the artifact checksum matches `SHA256SUMS.txt`.
3. Try with the plugin removed to determine whether the behavior is
   plugin-related.

## Where to report

Use the **Issues** tab of the FewerOC GitHub repository. Security reports go
through GitHub private vulnerability reporting, not public issues.

## Issue template

```
FewerOC version:            (e.g. 1.5.6)
Artifact SHA-256:           (from SHA256SUMS.txt)
OpenCode version:           (e.g. 2.5.1)
Operating system:           (e.g. Windows 11 23H2)
Model and provider:         (e.g. deepinfra/deepseek-ai/DeepSeek-V4-Flash-0731)
Symptoms:
Steps to reproduce:
Sanitized /feweroc-status output:
Relevant log lines:
```

**Do not include API keys, credentials, confidential source code, or complete
private session histories.** Redact paths and content as needed.

## Security issues

See [SECURITY.md](SECURITY.md). Do not open public issues for undisclosed
vulnerabilities.
