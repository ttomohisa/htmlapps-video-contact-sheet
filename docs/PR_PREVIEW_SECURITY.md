# PR preview security

PR builds run with a read-only token, no Cloudflare secrets, and no persisted checkout credentials. A default-branch workflow validates the source run, repository, open PR, current head SHA, and named artifact before deploying static files on a fresh runner. Artifact code, npm settings, and Wrangler configuration are never executed by the deployment job.

A separate runner with read-only repository access and no Cloudflare credentials probes the deployed URL for HTTP 200. A trusted job reports that result on the PR commit as `PR preview browser tests`. Despite the check name, the probe does not interact with the UI or upload browser-test evidence. For hands-on verification, see [Offline verification](../VERIFY_OFFLINE.md). Preview configuration changes take effect after merge into the default branch. Cleanup uses the trusted base workflow and never checks out PR content. Cloudflare secrets must remain scoped to the least privileges required; repository writers can change workflows, so this separation does not replace branch protection or review.

No Codex Security scan or paid scanning workflow is introduced.
