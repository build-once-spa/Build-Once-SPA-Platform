<div align="center">

# How-To — AI-Assisted Development & Multi-Tool Operator Playbook

**RFC-standard (`RFC-001`, `RFC-004`, `RFC-006`, `RFC-007`) workflows for running `Antigravity`, `OpenCode`, `Gemini CLI`, local `Ollama`, and `Claude Code` without losing codebase mastery or burning quota.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![RFC-004 Privacy](https://img.shields.io/badge/Privacy-RFC--004%20Egress%20Guard-ef4444.svg)](#workflow-3--0-0-egress-private-and-offline-tasks-opencode--ollama)
[![MCP Floor](https://img.shields.io/badge/MCP%20Floor-%3C%3D600%20Tokens-22c55e.svg)](#workflow-2--0-public-oss-tasks-opencode-or-gemini-cli)

**Jump to:** &nbsp; [**← Docs Hub**](../README.md) &nbsp;·&nbsp; [**1. Single Entrypoint & Teardown →**](#1-single-entrypoint-operating-model-and-session-teardown) &nbsp;·&nbsp; [**2. Running Processes →**](#2-what-is-running-on-your-machine-process-anatomy) &nbsp;·&nbsp; [**3. Daily Tool Recipes →**](#3-step-by-step-daily-workflows-3-tier-granular-split) &nbsp;·&nbsp; [**4. Pre-PR & Safety Gates →**](#4-pre-pr-verification-telemetry-and-kill-switch) &nbsp;·&nbsp; [**5. Closing the Gap →**](#5-closing-the-codebase-comprehension-gap-5-anti-atrophy-habits)

</div>

> [!TIP]
> **Plain-Language Key Terms:** **Harness** = the CLI/TUI program (`Antigravity`, `OpenCode`, `Gemini CLI`, `Claude Code`) that reads your repo and invokes tools · **Quota Pool** = the model compute backend (`Antigravity` credits, `$0` hosted free tiers, or local `Ollama`) · **Data Classification** = `public-oss` (open-source GitHub repos), `private-repo` (`ai-context`, `HANDOFF.md`), or `restricted-local` (personal/legal/credentials).

---

## 1. Single-Entrypoint Operating Model and Session Teardown

**Rule #1 — One Active Interactive Window (Never 3 Open TUIs on One Repo):** Do **not** keep `agy`, `opencode`, and `gemini` interactive chat sessions open at the same time against the same repository. Concurrent interactive writers cause context fragmentation and Git working-tree collisions.

- **Your default entrypoint is `agy` (Antigravity):** Open one `agy` session for planning, architecture, and orchestration.
- **Pattern A — Headless Delegation (Default, Zero Window Switching):** Stay in your single `agy` window. Invoke `$0` `opencode run -m ...` or `gemini -p "..."` as one-shot CLI commands (just like `eslint` or `tsc`) for bounded mechanical tasks—no extra interactive chat window to juggle.
- **Pattern B — Sequential Single-Window Handoff:** When conserving `agy` quota for an extended mechanical sprint, close or idle `agy`, open **one** `opencode` session in that terminal (it reads `AGENTS.md`, `HANDOFF.md`, and `build-once-gov` MCP automatically), and exit `opencode` (`/exit` or `Ctrl+C`) before resuming `agy`.

### End-of-Session Teardown Procedure

1. Exit your active interactive CLI (`Ctrl+C` or `/exit`) and confirm `HANDOFF.md` captures any open PRs or next steps.
2. Stop idle local background daemons cleanly (`gemini` CLI is stateless and exits automatically):

```bash
pkill -x ollama 2>/dev/null || true
opencode service stop 2>/dev/null || pkill -f "opencode serve" 2>/dev/null || true
pgrep -fl "ollama serve|opencode serve" || echo "Clean teardown: 0 local AI daemons running"
```

Both `ollama` and `opencode` start back up on demand next session with zero data loss.

---

## 2. What Is Running on Your Machine (Process Anatomy)

When you adopt multi-tool AI routing, seeing background services in your terminal or Activity Monitor can be confusing. Here is what each local runtime actually is and how to control it:

| Runtime / Process | What It Does | Idle Footprint | Start / Inspect / Stop |
| :--- | :--- | :--- | :--- |
| **`agy` daemon** *(path includes `.gemini/antigravity-cli/`)* | Antigravity CLI server — **this is `agy` itself, not standalone `gemini` CLI** | `~0%` CPU | Managed automatically by `agy` |
| **`opencode serve --service`** | Lightweight OpenCode local server bridging `AGENTS.md`, `build-once-gov` MCP, and providers | `~0–1%` CPU | `opencode reload` · `opencode service --help` |
| **`ollama serve`** | Local HTTP inference listener at `127.0.0.1:11434` for `$0`, `0`-egress models (`C0`) | `0%` CPU (`~50 MB` RAM; GPU weights auto-unload after 5 min idle) | Start: `OLLAMA_CONTEXT_LENGTH=32768 ollama serve` · Inspect: `ollama ps` / `ollama list` · Stop: `pkill -x ollama` |
| **`gemini` CLI** | Stateless Google CLI binary — starts on command and exits immediately when done | `0` when not invoked | `gemini mcp list` · `gemini -p "..."` |

> [!NOTE]
> **Apple Silicon (`32 GB` Unified RAM) Sizing:** Prefer `qwen2.5-coder:7b` (`~4.7 GB`, `~50 tok/s`) or `qwen2.5-coder:14b` (`~9.0 GB`, `~28 tok/s`) with `OLLAMA_CONTEXT_LENGTH=32768`. Avoid `32B` dense models (`~20+ GB` + KV cache) alongside Chrome and Node builds so macOS never swaps.

---

## 3. Step-by-Step Daily Workflows (3-Tier Granular Split)

Pick your tool in 5 seconds using the **3-Tier Split** (see [**Architecture & Domain Model**](../explanation/architecture-and-domain-model.md) for how `@build-once-spa/agentic` automates routing):

### Workflow 1 — `Planner` & Cross-Repo `Executor` (`Antigravity` `agy` or `Claude Code`)

Use `agy` for high-leverage work where frontier reasoning pays for itself: architecture, RFC design, security-plane IAM, tricky multi-package TypeScript refactors, and final design reviews.

1. Start complex work with `/plan` so design decisions happen before file edits.
2. Adjust reasoning effort with `/model` and `/effort` (`medium` for routine edits, `high` for architecture).
3. Run `/compact` before long sessions overflow context, and check headroom with `/usage`.
4. Never let any tool bypass **Zone 1 human gates** (direct pushes to `main`, merging PRs, publishing npm packages, or tagging `v*`).

### Workflow 2 — `$0` `public-oss` Tasks (`OpenCode` or `Gemini CLI`)

Offload **Mechanical & bounded single-repo tasks** on public repos (docs updates, workflow renames, unit tests, single-package fixes) to `$0` pools so `agy` quota lasts `35%–50%` longer.

1. **Generate a privacy-checked handoff packet** (computes a 12-char Turn-1 `CONTEXT_ECHO` digest):
```bash
node packages/agentic/bin/cli.mjs handoff \
  --to opencode \
  --task-class code-and-unit-test \
  --data public-oss
```
2. **Run interactively** inside any public repo (`OpenCode` auto-reads `AGENTS.md` and exposes `build-once-gov` MCP tools `rfc_score` and `check_changeset`):
```bash
opencode
```
3. **Or run one-shot headless** for fast bounded tasks (`$0` hosted free tier):
```bash
opencode run -m opencode/deepseek-v4.1-flash-free "Read AGENTS.md and add a unit test for X"
# Alternative via Gemini CLI (auto-reads GEMINI.md + build-once-gov MCP):
gemini -p "Read GEMINI.md and audit docs/ links in this repo"
```
4. **Verify Turn-1 alignment** before letting a new harness edit code:
```bash
node packages/agentic/bin/cli.mjs handoff --verify-echo "<turn-1-reply>" --expected-digest <12-hex> --compact
```

### Workflow 3 — `$0`, `0`-Egress Private & Offline Tasks (`OpenCode` + `Ollama`)

Per **`RFC-004 Section 3.2` (Privacy Egress Guard)**, never route `private-repo` (`ai-context`, `HANDOFF.md`) or `restricted-local` files to hosted free tiers—`build-once-agentic handoff` hard-blocks those with `403 PRIVACY_EGRESS_BLOCKED`.

1. Ensure local Ollama is running with a 32K context window (`ollama list` shows `qwen2.5-coder:7b` or `14b`):
```bash
OLLAMA_CONTEXT_LENGTH=32768 ollama serve
```
2. Run `OpenCode` pointed strictly at local `127.0.0.1:11434` (`0` bytes leave your Mac):
```bash
opencode run -m ollama/qwen2.5-coder:7b "Read AGENTS.md and summarize uncommitted git diff"
```

---

## 4. Pre-PR Verification, Telemetry, and Kill Switch

Every tool—human or AI—must pass the exact same deterministic local gates before pushing a feature branch:

```bash
# 1. Token-lean verification loop (1 line on pass, failures-only on error)
npm run typecheck
node packages/governance/bin/cli.mjs lint --root . --compact
node packages/governance/bin/cli.mjs check-quality --root . --compact
node packages/governance/bin/cli.mjs rfc-score --root . --base origin/main --compact

# 2. Generate exact Operational Readiness Checklist & validate PR body locally
node packages/governance/bin/cli.mjs render-checklist --root . --base origin/main --format markdown
node packages/governance/bin/cli.mjs check-changeset --root . --provider local-git --base origin/main \
  --title "feat(scope): summary" --body-file /tmp/pr.md --compact

# 3. Check empirical quota advisories (flags over-burning C2 on mechanical work)
node packages/agentic/bin/cli.mjs observe summary --agy-remaining-pct 35 --compact
```

**Emergency Brake (`RFC-007`):** Export `AGENTIC_KILL_SWITCH=1` at any time to immediately halt all non-`--dry-run` remote mutations across `deploy-cli`, `governance`, and MCP (`409 Kill Switch Active`).

---

## 5. Closing the Codebase Comprehension Gap (5 Anti-Atrophy Habits)

High-velocity AI coding can create a silent gap between *what shipped* and *what you deeply understand*. Use these 5 habits to make AI **deepen** your architectural mastery instead of replacing it:

1. **Orient on the Spine Before Prompting:** Spend 3 minutes reading [**`CODEBASE_TOUR.md`**](../../CODEBASE_TOUR.md) or the target plane in [**Architecture & Domain Model**](../explanation/architecture-and-domain-model.md) before opening a session, so you dictate the boundary instead of guessing.
2. **Require Plain-English *What Changed & Why* (`RFC-001 Section 15.2.1`):** Never approve an opaque diff. Insist that every plan, PR `## Overview`, and `.changeset/*.md` states the problem, root cause, and invariant in plain English.
3. **Trace One Vertical Call Chain per Feature:** Pick one changed command or endpoint and manually click through **Entrypoint -> Port Interface -> Adapter -> Behavioral Test** (usually 3–4 short files).
4. **Own One Adversarial Sad-Path Probe:** Before merging an AI-authored PR, read or write at least one failure test (`403`, `409`, `exit 1`, malformed input) so you verify the real safety boundary—not just the happy path.
5. **Enforce Single-Screen Modularity (`<= 150` LOC, `RFC-001 Section 7.5`):** Keep files small with clear `Guard -> Setup -> Compute -> Return` phases so any human can read and reason through an AI-edited module in under two minutes.

---

## Where to Go Next

- **Status:** You have the daily multi-tool recipes, process lifecycle commands, and 5 anti-atrophy comprehension habits.
- **Next Logical Steps:** [**⚡ 1-Block MCP Setup (`agent-setup.md`) →**](../agent-setup.md) &nbsp;·&nbsp; [**🧪 Hands-On Tutorial 01 →**](../tutorials/01-first-subpath-and-ai-governed-change.md) &nbsp;·&nbsp; [**🏛️ Architecture & Domain Model →**](../explanation/architecture-and-domain-model.md)
