# Hardened Superset & Single-Active-Profile Switching (`#312`)

This guide documents how downstream teams layer a private or organization-specific **hardened superset** repository (for example, `my-private-ai-context`) on top of `@build-once-spa/agentic` without duplicating the generic compiler or colliding with standalone OSS defaults on the same workstation.

## Design Principles

1. **Build-time composition (`extends` + `patches`):** Inherit `@build-once-spa/agentic/base-context` and its rule registry rather than forking rules or templates.
2. **Single-active-profile runtime switching:** Generic OSS defaults and a hardened private superset both target the same shared workstation paths (`.agents/skills`, `~/.config/ai-context/`, and per-harness subagent/adapter files). Keep **one profile active at a time** to prevent concurrent last-writer-wins drift.
3. **Egress & data classification (`RFC-004 §3.2`):** Enforce `DataClassification` (`public-oss` | `private-repo` | `restricted-local`) in routing and tool-floor overrides so private repositories never route to `adOrTrainingFunded` or unvetted hosted targets.

---

## Sanitized `my-private-ai-context` Example (`build-once-spa.config.ts`)

```ts
import { defineAgenticConfig } from '@build-once-spa/agentic';

export default defineAgenticConfig({
  aiContext: {
    // 1. Inherit the bundled OSS base-context pack without duplicating prose.
    extends: ['node_modules/@build-once-spa/agentic/base-context'],
    dedupeInheritedCore: true,
    sourceDir: '.ai',
    coreFile: 'core.md',
    modulesDir: 'modules',
    targets: [
      { kind: 'agents-md', path: 'AGENTS.md' },
      { kind: 'claude-md', path: 'CLAUDE.md' },
      { kind: 'gemini-md', path: 'GEMINI.md' },
    ],
    budgets: { alwaysLoadedBytes: 16384 },
    // 2. Extend the base rule registry and apply org-specific patches.
    rules: {
      extends: ['node_modules/@build-once-spa/agentic/base-context/rules/registry.json'],
      registryPath: '.ai/rules/registry.json',
      patches: [
        {
          id: 'ORG-EGRESS-01',
          tier: 'MUST',
          cue: 'ALWAYS',
          summary: 'Enforce private-repo / restricted-local DataClassification egress guards (RFC-004 §3.2).',
          module: 'modules/security-egress.md',
        },
      ],
      digest: {
        enabled: true,
        format: 'cue-index',
      },
    },
    // 3. Declarative workstation installation layout.
    install: {
      files: [
        { source: 'AGENTS.md', target: '~/.config/ai-context/AGENTS.md' },
      ],
      directories: [
        { source: 'node_modules/@build-once-spa/agentic/base-context/modules', target: '~/.config/ai-context/base-modules' },
        { source: '.ai/modules', target: '~/.config/ai-context/modules' },
      ],
    },
  },
  // 4. Optional least-privilege subagent adapters (#138 Slice 1).
  subagents: {
    verifier: {
      description: 'Runs repository build, typecheck, and unit tests in sandboxed mode',
      taskClass: 'code-and-unit-test',
      role: 'mechanical',
      skills: ['multi-repo-verify'],
      maxSteps: 12,
      canDelegate: false,
      triggers: [{ taskClass: 'code-and-unit-test', changedPaths: ['**/*.ts'] }],
      handoff: { input: ['objective', 'changedPaths'], output: 'verification-report.v1' },
    },
  },
  delegation: {
    maxDepth: 1,
    maxParallel: 2,
    adapters: ['agy', 'opencode', 'claude', 'codex', 'copilot'],
  },
});
```

### Egress & Privacy Layering (`DataClassification` per `RFC-004 §3.2`)

When routing tasks or generating handoffs in `my-private-ai-context`:

- **`public-oss`**: Standard OSS repositories; all non-deprecated targets allowed.
- **`private-repo`**: Denies `adOrTrainingFunded` targets and enforces `allowCopilotPrivateRepo: false` unless explicitly opted in.
- **`restricted-local`**: Restricts execution to `offlineCapable` / `F3_SOVEREIGN_LOCAL` targets only (`build-once-agentic route --role mechanical --data restricted-local`).

---

## Single-Active-Profile Switching Runbook (Generic OSS ↔ Hardened Superset)

Use this runbook whenever switching the active workstation profile between standalone Generic OSS and your `my-private-ai-context` superset.

### Switching to the Hardened Private Superset

1. **Sync context adapters and global install layout:**
   ```bash
   npx build-once-agentic context sync --report
   npx build-once-agentic context install
   ```
2. **Compose lossless single-file context (if using `aiContext.compose`):**
   ```bash
   npx build-once-agentic context compose --check
   ```
3. **Sync portable skills to shared `.agents/skills` + all 5 harness directories:**
   ```bash
   npx build-once-agentic skills sync --harnesses agy,opencode,claude,codex,copilot --scope project --prune
   ```
4. **Sync 5-harness subagent adapters (`#138`):**
   ```bash
   npx build-once-agentic subagents sync
   ```
5. **Verify zero drift across context, skills, and subagent adapters:**
   ```bash
   npx build-once-agentic context check
   npx build-once-agentic context install --check
   npx build-once-agentic subagents check
   ```

### Switching Back to Generic OSS Clean-Room Profile

1. Run the same sequence from the Generic OSS workspace (with `--prune` on `skills sync` so superset-only skills are cleanly removed from shared `.agents/skills` and per-harness directories):
   ```bash
   npx build-once-agentic context sync
   npx build-once-agentic context install
   npx build-once-agentic skills sync --harnesses agy,opencode,claude,codex,copilot --scope project --prune
   npx build-once-agentic context check
   ```
2. Never run `context install` or `skills sync` concurrently from both profiles against the same `--home` or `--root`; always re-verify with `context install --check` after switching.
