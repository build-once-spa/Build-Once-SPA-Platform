---
description: Evidence-first verification, behavioral tests, fail-closed workflow DAGs, and live delivery checks
---
# Verification & Delivery

<!-- rule:RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION -->
## Evidence-first completion

- Run the repository's required checks/tests/builds after the final edit before claiming they pass.
- Write behavioral tests structured `describe -> it('should <outcome> when <condition>')`; assert real behavior instead of snapshot or coverage theater.
- Never ship or claim placeholder implementations; surface missing verification as a gap instead of fabricating passing evidence.

<!-- rule:RFC-001-WORKFLOW-STAGE-DAG -->
<!-- rule:RFC-001-POST-DEPLOY-REGRESSION -->
<!-- rule:RFC-001-DELIVERY-LIFECYCLE-FSM -->
## Fail-closed delivery gates

- Express explicit stage dependencies in CI/deploy/automation workflows: typecheck/lint → build → test → deploy → verify → downstream side effects.
- Fail closed on failure, cancellation, timeout, or unexpected skip; keep only labeled cleanup/rollback/report branches off the correctness path while preserving independent parallelism.
- After merge or deploy, inspect every workflow run for the exact merged SHA (required and non-required) and verify the live origin, version SHA parity, deep links, and runtime regressions before reporting verified.
- Track delivery status from CI-driven evidence, not from "PR merged"; apply human-approved skip exceptions only.

<!-- rule:RFC-001-SHARED-CORE-HARNESS-FIRST -->
<!-- rule:RFC-004-SHARED-DEPENDENCY-FANOUT -->
<!-- rule:RFC-001-ATOMIC-TASK-EFFORT-CAP -->
## Sequencing, shared-core harness & fan-out

- Keep atomic tasks within the `<= 1` engineering-day soft cap; split or justify oversized work before implementation.
- Trace shared root causes upstream; classify downstream consumers and roll out fixes topologically (publish shared contracts before consuming them).
- Follow the 3-layer **Shared-Core + Isolated Harness First -> Consumer Fan-Out** progression for reusable capabilities:
  1. **Shared Core:** Author consumer-agnostic contracts/DI with zero concrete consumer imports.
  2. **Isolated Reference Harness:** Prove the core in a self-contained harness (decoupling litmus test + fast, flake-free verification layer) before touching downstream apps.
  3. **Versioned Consumer Fan-Out:** Release/tag topologically and wire thin consumer adapters.

| Domain | Shared Core | Isolated Reference Harness | Consumer Fan-Out |
| :--- | :--- | :--- | :--- |
| **UI & Design Systems** | Framework-agnostic primitives, Web Components, tokens | Component workbench / headless DOM harness | Product web & TV apps via thin adapters |
| **SDKs & Client Libs** | Protocol client, typed models, transport interfaces | In-memory conformance / wire-mock suite | CLI, web, and backend consumers |
| **Backend & APIs** | Domain services, middleware, storage ports | Local API emulator / contract test server | Production services & edge workers |
| **Cloud & IaC** | Composable constructs & capability contracts | Ephemeral sandbox / `synth` + policy checks | Staging & production stacks |
| **CLIs & Tooling** | Pure command/AST core & schema validators | Fixture repos / clean-room temp dirs | CI workflows & local developer CLIs |

- **Rule-of-Two Carve-Out:** Do not extract a shared package for a single consumer with no planned second consumer; extract once a second consumer or independent release boundary emerges.
- **Anti-Harness-Leakage:** Production bundles and published packages **MUST NOT** import harness mocks, fixture servers, or dev workbenches.
- **Exploration Escape Hatch:** Time-boxed (`< 2 week`) spikes **MAY** explore in a single sandbox before refactoring into the 3-layer model prior to multi-consumer adoption.

## Rollback & compatibility evidence

- Keep changes revertible with deterministic gates; verify compatibility and publish-safety checks before release (`RFC-007-AUTOMATED-ROLLBACK-AND-REVERT`, `RFC-004-CONSUMER-REFERENCE-HYGIENE`).
- Prefer durable consumer references (released semver, immutable SHA/tag) over mutable feature-branch wiring; document any temporary exception (`RFC-004-CONSUMER-REFERENCE-HYGIENE`).

<!-- rule:RFC-006-PARALLEL-INDEPENDENT-EXECUTION -->
## Parallel independent execution

- Batch independent read, search, disjoint-edit, and read-only command tool calls in parallel within one turn to avoid redundant full-context replays.
- Run independent local and CI verification checks concurrently (for example, `build-once-gov run-parallel` or parallel DAG jobs) when they share no write targets or stage ordering dependency.
- Fan out parallel subagents only when slices are write-isolated (disjoint files or `share`/`branch` worktrees) and net-positive on token/quota cost.
- Never parallelize across shared mutable state (same file, lockfiles, `.git/index.lock`, `dist/`), overlapping PR/CI concurrency triggers, strict DAG stage dependencies, trivial quota-amplifying subagents, or Zone 1 human-consent actions.
