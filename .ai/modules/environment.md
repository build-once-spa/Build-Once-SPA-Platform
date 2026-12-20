---
description: Verified machine and toolchain facts (dated; re-verify when older than 30 days)
---
# Environment facts

- ripgrep (`rg`) is not installed; use `grep` or `git grep` (verifiedAt: 2026-12-18)
- macOS has no `timeout` binary; do not wrap commands with it (verifiedAt: 2026-12-18)
- `python3` is 3.9; avoid newer syntax in helper scripts (verifiedAt: 2026-12-18)
- `gh` is not configured as a git credential helper; push over the already-authenticated remote or use the GitHub API (verifiedAt: 2026-12-18)
- Node must satisfy `.nvmrc` (22.18.0) so native TypeScript type stripping works (verifiedAt: 2026-12-18)
