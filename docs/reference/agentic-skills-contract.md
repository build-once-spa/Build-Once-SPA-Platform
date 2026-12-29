<div align="center">

# Reference — Agentic Skills Registry & Command Side-Effects Contract

**Zero-side-effect `SkillRegistry`, 3-layer `skills` CLI, first-class `opencode` and `.agents/skills` targets, and complete `build-once-agentic` command side-effects matrix.**

**Jump to:** &nbsp; [**← Reference Hub**](./README.md) &nbsp;·&nbsp; [**Agent Setup →**](../agent-setup.md)

</div>

## Problem Solved & 3-Layer Architecture

`@build-once-spa/agentic/skills` honors `"sideEffects": false` (zero FS writes, symlinks, or subprocess/network calls on import) and discovers skills across `--from <dirs>` -> `workspace` (`package.json#agentskills` / `"./skills"`) -> `node_modules` -> isolated store (`--store-dir` > `AGENTIC_SKILL_STORE_DIR` > `~/.cache/build-once-agentic/skill-store`). `DEFAULT_SKILL_PACK` (`@build-once-spa/governance`, `@build-once-spa/npm-publisher`, `@build-once-spa/docs-tooling`) bootstraps via `npm install --ignore-scripts --no-audit --no-fund --no-save`; `SkillCompatibilitySpec` (`minNode`, `harnesses`, `requiredBins`, `requiredPackages`, `os`, `networkRequired`) skips incompatible skills across all 8 harnesses (`opencode` `~/.config/opencode/skills` + `.opencode/skills` without mutating `opencode.json`, `agents` `~/.agents/skills` + `.agents/skills`, `agy`, `gemini-cli`, `claude-code`, `codex`, `cursor`, `copilot`).

## Command Behavior & Side-Effects Matrix

| Command | Behavior | FS Paths Written / Deleted | Network / Pkg-Mgr & Guards | Exit Codes |
| :--- | :--- | :--- | :--- | :--- |
| `skills list` / `doctor` | Read-only discovery & `SkillCompatibilitySpec` check | Read-only (none) | None; `--strict` fails on issues/empty | `0`, `1` strict, `2` usage |
| `skills bootstrap` | Installs `DEFAULT_SKILL_PACK` or `--packages` into store | `<store-dir>/package.json` & `node_modules/` (+ exposed if `--harnesses`) | `npm install --ignore-scripts --no-audit --no-fund --no-save`; `--dry-run`, protected guard | `0`, `1`, `2`, `3` |
| `skills expose` / `sync` | `sync --install-defaults` bootstraps, then materializes (`user`/`project`, `copy`/`symlink`) | `<harnessSkillsDir>/<skill>/` (or symlink); `--prune` deletes stale dirs | `npm` only on `sync --install-defaults`; `--dry-run`, `--check`, compat skips, never mutates `opencode.json` | `0`, `1` drift, `2`, `3` |
| `skills mine` | Mines session logs for workflow candidates | Read-only unless `--out <file>` | None; redacts secrets/paths, skips protected settings | `0`, `2` |
| `context init` / `sync` | Scaffolds `.ai/**` or renders adapters (`--skills` delegates to `skills sync`) | `.ai/**` (`init`); `aiContext.targets` (+ skills dirs if `--skills`) | None (unless `--skills --install-defaults`); `--dry-run`, `--scaffold`, fail-closed rules | `0`, `1`, `2` |
| `context check*` (`check`\|`check-duplicates`\|`check-coverage`\|`check-hooks`) | Checks drift, budgets, duplicates, coverage, and hooks | Read-only (none) | None; read-only verification | `0` clean, `1` fail, `2` config |
| `context bundle` / `compose` / `handoff` | Renders bundle, lossless composed doc, or `L4` handoff | `aiContext.bundle.output` / `--out` / `.ai/handoff.md` | Optional read-only `git`/`gh` in `handoff`; `--dry-run`, `--check <file>`, secret guard | `0`, `1`, `2` |
| `context install` | Installs adapters/modules/registry (`--skills` delegates to `skills sync`) | `files`/`directories`/`pointers`; deletes `cleanupPaths` | None; `--dry-run`, `--check`, blocks `~/.gemini/**` protected settings | `0`, `1`, `2` |
| `config get\|set\|ensure-verbosity` | Reads/writes harness JSON settings or verbosity | `get` read-only; `set`/`ensure-verbosity` write non-protected JSON | None; `--dry-run`, `--actor agent` blocks `~/.gemini/antigravity-cli/settings.json` & `~/.gemini/config/config.json` | `0`, `1`, `2`, `3` (`403`) |
| `observe` / `route` / `tool-floor` / `watch-checks` / `metrics` | Telemetry JSONL, routing, MCP floor, PR check polling, metrics | `observe record` appends `--ledger`; `metrics` writes `--json`/`--md` only; others read-only | `watch-checks` queries `gh` PR checks read-only; `--dry-run`, secret guard, `AGENTIC_KILL_SWITCH=1` | `0`, `1`, `2` |
