<div align="center">

# Agent Setup & Multi-Tool Parity Guide

**One-shot setup for running Antigravity, Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot, Freebuff, OpenCode, or Aider/Ollama with identical invariants and `<= 600`-token MCP governance.**

[![RFC-007 §3.4](https://img.shields.io/badge/RFC--007-3.4%20Compact%20MCP-22c55e.svg)](#2-one-block-stdio-mcp-server-wiring--600-schema-tokens)
[![MCP Floor](https://img.shields.io/badge/MCP%20Budget-%3C%3D600%20Tokens-0ea5e9.svg)](#2-one-block-stdio-mcp-server-wiring--600-schema-tokens)

**Jump to:** &nbsp; [**← Docs Hub**](./README.md) &nbsp;·&nbsp; [**🤖 Full AI Operator Playbook →**](./how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🧪 First Lab →**](./tutorials/01-first-subpath-and-ai-governed-change.md) &nbsp;·&nbsp; [**🏛️ Domain Model →**](./explanation/architecture-and-domain-model.md)

</div>

## 1. Prerequisites
- Node.js `>= 22.18` (native TypeScript type-stripping, zero `ts-node` overhead).
- Install workspace deps once: `npm ci`.
- Always read `AGENTS.md` (or your tool's generated adapter: `GEMINI.md`, `CLAUDE.md`, `.cursor/rules/core.mdc`, `.github/copilot-instructions.md`) before making edits.

## 2. One-Block Stdio MCP Server Wiring (`<= 600` Schema Tokens)

Add this MCP entry to Claude Code (`~/.claude.json` or `.mcp.json`), Cursor (`.cursor/mcp.json`), OpenCode (`opencode.json`), Codex, or Antigravity:

```json
{
  "mcpServers": {
    "build-once-gov": {
      "command": "npx",
      "args": ["--yes", "@build-once-spa/governance", "mcp", "--task-class", "code-and-unit-test"]
    }
  }
}
```

Inspect the exact exposed tools and measured token budget without opening stdio:

```bash
npx --yes @build-once-spa/governance mcp --task-class code-and-unit-test --describe --compact
```

- Read/code task classes (`read-only-audit`, `docs-only`, `code-and-unit-test`, `ui-surface`) expose **read-only** `rfc_score` and `check_changeset` (`2` tools, `< 350` tokens).
- Release/CI task classes (`cloud-iam-or-ci`, `release-or-incident`) additionally expose `ticket_delivery` (`3` tools, `< 500` tokens), hard-gated by `AGENTIC_KILL_SWITCH=1`.

## 3. Quota-Safe Multi-Tool Routing & Handoffs

1. Pick the lowest-burn compliant harness (`C0` local -> `C1` free -> `C2` subscription -> `C3` PAYG):
```bash
npx --yes @build-once-spa/agentic route --role executor --data public-oss --compact
```
2. Generate a privacy-checked handoff with Turn-1 `CONTEXT_ECHO` digest:
```bash
npx --yes @build-once-spa/agentic handoff --to freebuff --task-class code-and-unit-test --data public-oss
```
3. Check session telemetry and empirical quota advisories:
```bash
npx --yes @build-once-spa/agentic observe summary --agy-remaining-pct 35 --compact
```
4. Discover and sync `agentskills.io` skill packs across workspace, `node_modules`, and `~/.cache/build-once-agentic/skill-store` into `opencode` and universal `.agents/skills` (see [**Skills & Command Side-Effects Matrix →**](./reference/agentic-skills-contract.md)):
```bash
npx --yes @build-once-spa/agentic skills doctor --strict
npx --yes @build-once-spa/agentic skills sync --harnesses opencode,agents --scope user
```

## 4. Token-Lean Verification Loop (`--compact`)

```bash
npm run typecheck && npx --yes @build-once-spa/governance lint --compact && npx --yes @build-once-spa/governance rfc-score --compact
```

## 5. Progress Observability & Checkpoint Checklist (`RFC-004` / `#177`)

- **Pre-tool markers:** Emit ordered `**Running:**`, `**Why:**`, and `**Next:**` lines before dispatching tool batches (`evaluateCheckpointGate`).
- **Milestone checkpoints:** Separate completed `### Checkpoint #N` blocks (`**Running:**`, `**Why:**`, `**Result/evidence:**`, `**Next:**`) with `---` delimiters and place links flush-left outside tables/quotes/code fences (`validateVisibleWorkLog`).
- **Session & hook checks:** Inspect efficiency budgets, pre-tool hooks, and handoff artifacts before opening a PR:

```bash
npx --yes @build-once-spa/agentic hooks check --kind pre-tool --compact
npx --yes @build-once-spa/agentic budget status --compact
npx --yes @build-once-spa/agentic observe summary --compact
```

## 6. Safety Boundaries (Always Active)
- **Zone 1 Human Gate:** Never push directly to `main`/`master`/`release/*`, never merge PRs, never publish npm packages, and never tag `v*` without explicit human approval.
- **Privacy Egress Guard:** Never route `private-repo` or `restricted-local` code to `public-oss`-only free tiers (`build-once-agentic handoff` fails closed with `403 PRIVACY_EGRESS_BLOCKED`).
- **Emergency Brake:** Export `AGENTIC_KILL_SWITCH=1` to halt all non-`--dry-run` Zone 2 remote writes (`409 Kill Switch Active`) across `deploy-cli`, `governance`, and MCP.

End of setup file.
