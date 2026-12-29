---
description: Ticket-first flow, human gates, visible work logs, merge queues, handoffs, and workstation hygiene
---

# collaboration-worklog

<!-- rule:RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION -->
## RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION (SHOULD) — Human accountability, post-edit verification evidence, and anti-slop PR hygiene (Advisory)
- **Why:** Unreviewed AI-generated bloat inflates human review cost 2x-4x and lets subtle architectural regressions slip into main.
- **Fix:** Trim unrelated diff churn, verify tests after the final edit, confirm human comprehension of every line, and check the PR template AI verification box.

<!-- rule:RFC-004-API-FIRST-AND-OUTCOME-ONLY-WEB-GATES -->
## RFC-004-API-FIRST-AND-OUTCOME-ONLY-WEB-GATES (MUST) — Use API/CLI/declarative imports before manual web consoles, outcome-only human web gates, async ACME guards, and apex + www real-browser verification
- **Why:** Vendor docs lag live authenticated SaaS console rollouts by months (PM-005), early browser visits before HOST_ACTIVE/CERT_ACTIVE hit fallback TLS warnings and Fastly negative-cached 404s, and apex-only checks miss broken www. redirects (PM-006).
- **Fix:** Automate via CLI/REST/BIND import first, give deep links + exact values/invariants/outcomes for human-only web steps, poll customDomains API read-only until HOST_ACTIVE + CERT_ACTIVE before any browser load, and verify both apex and www. redirects in verify_live_origins.ts.

<!-- rule:RFC-004-CLEAN-ROOM-INVARIANT-VERIFICATION -->
## RFC-004-CLEAN-ROOM-INVARIANT-VERIFICATION (MUST) — Ship automated clean-room transfer regression tests with newly promoted behavioral invariants
- **Why:** Prose-only invariant additions passed unit tests while regressing silently in clean-room non-repo runs outside the workspace.
- **Fix:** Add an automated offline clean-room transfer test (plus opt-in live harness smoke evaluation) covering every promoted L0 behavior invariant.

<!-- rule:RFC-004-CLICKABLE-REFERENCE-HYGIENE -->
## RFC-004-CLICKABLE-REFERENCE-HYGIENE (MUST) — Require clickable, exact references for issues, PRs, files, RFC sections, commits, and URLs across responses, handoffs, and durable docs
- **Why:** Responses, handoffs, and runbooks contained bare issue numbers, raw backticked URLs, and unlinked paths, forcing humans and agents to search or guess targets and causing wrong-ticket/wrong-file actions.
- **Fix:** Link the first occurrence of every concrete artifact with exact URLs/deep links (`[owner/repo#N](url)`, relative repo paths, or `file://` in local chat), keep copyable URLs/commands flush-left, and never fabricate links.

<!-- rule:RFC-004-COMPOSITION-ROOT-DEFAULTS -->
## RFC-004-COMPOSITION-ROOT-DEFAULTS (MUST) — Keep repository-specific defaults and env/config boundaries only at the composition root and require injected values in reusable modules
- **Why:** Embedding repo-specific IDs or direct env/config reads in reusable modules, services, or helpers outside the composition root couples reusable code to one repository and hides the ownership boundary (PM-009); mechanical repo-wide auditing extends env/config boundary checks beyond controllers/.
- **Fix:** Keep repository-specific defaults and process.env/config resolution in a dedicated composition-root defaults/entrypoint module overridable via context/env/flags, and require callers of reusable stacks, services, and libraries to pass values explicitly.

<!-- rule:RFC-004-CONSUMER-REFERENCE-HYGIENE -->
## RFC-004-CONSUMER-REFERENCE-HYGIENE (SHOULD) — Prefer durable consumer references and avoid temporary feature-branch or placeholder wiring
- **Why:** Temporary feature-branch refs and stale pins force cleanup commits and redeploys, while mandatory public releases or extra gates for every shared change create quality theater and push unfinished components public.
- **Fix:** Wait for a durable coordinate (released version, internal/pre-release channel, immutable SHA/tag, or workspace path) and keep the consumer PR draft/blocked until ready; if the high-bar exception is truly required, document it in the PR description with an immutable SHA pin, owner, expected durable coordinate, and short expiry, and prefer existing release/review tooling over new mandatory checks.

<!-- rule:RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES -->
## RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES (SHOULD) — Require explicit executable instructions, concrete examples and safe ordered merge queues
- **Why:** Vague category sequences such as merge platform fixes first then consumers omit exact targets, prerequisites, and stop conditions, so a human or agent can execute the wrong merge order or proceed past an unresolved dependency. Real v2.38 fan-out incidents reported multi-target PRs ready without a persisted merge queue and omitted the approval-gated local install/verification tail step. The v2.40 wave also reported 10 technically independent PRs ready with no persisted order/exemption even though file overlaps, shared cross-repo ticket closures, and post-merge tails existed. Merge queues also omitted auto-generated package release/publish PRs (e.g. chore(release): version packages) from the plan, leaving publishes untracked.
- **Fix:** State an explicit ordered list of linked targets with dependency rationale, pick-up prerequisites, stop conditions, post-step verification, and a short valid example; mark queues as plan-only and refresh them from live PR/check state; never treat examples or queues as merge consent. Persist the ordered queue before reporting readiness and include installed-state verification (or explicit pending-approval note) in the completion report; run `build-once-agentic context handoff --check <path> --require merge-queue` and local `npm run install:check`. Narrow the exemption: technical independence alone does not exempt multi-PR batches; state `no ordered merge queue required — <concrete rationale>` explicitly when eligible, persist a queue otherwise, run `build-once-agentic context handoff --check HANDOFF.md --require merge-queue`, and surface the queue/exemption + gate result in the user-visible ready report. For published-package changes, also include the package release/publish PR (e.g. `chore(release): version packages` / `changeset-release/main`) in the queue as the publish approval gate with post-publish verification and fresh per-action approval.

<!-- rule:RFC-004-EXPLICIT-ZONE1-CONSENT -->
## RFC-004-EXPLICIT-ZONE1-CONSENT (MUST) — Require explicit per-action target-specific consent for Zone 1 actions and stop at the Zone 2 handoff boundary
- **Why:** CI-green PRs, completed bug fixes, and rollout mandates are not human consent; inferring approval lets agents merge or publish unapproved canonical artifacts and bypass the human accountability gate.
- **Fix:** Report the exact target and verification status, end the turn at the Zone 2 boundary, wait for an explicit user directive naming that action and target, and re-request approval after any new commit.

<!-- rule:RFC-004-EXTERNAL-CLAIM-VALIDATION -->
## RFC-004-EXTERNAL-CLAIM-VALIDATION (MUST) — Derive or validate external identity/protocol claims against provider config or live metadata instead of assuming legacy formats
- **Why:** GitHub immutable OIDC subject claims rejected a legacy-format AWS deploy role twice at AssumeRoleWithWebIdentity while pre-merge synth tests stayed green by re-asserting the same wrong assumption (PM-009, ~13.5h detection latency).
- **Fix:** Read provider OIDC customization metadata before wiring trust policies, inject numeric owner/repo IDs from workflow context, synthesize the exact target subject format, and assert it against provider metadata in planning/preflight; add no mandatory noisy gate upfront.

<!-- rule:RFC-004-GOODHART-INVARIANT-AUDIT -->
## RFC-004-GOODHART-INVARIANT-AUDIT (SHOULD) — Adaptive Post-Mortem & Goodhart's Law Invariant Audit with Bidirectional Pruning (Advisory)
- **Why:** Optimizing synthetic proxies (dispatchEvent tests, static 100/100 scores, console-error silence) lets real user regressions ship undetected while blind weekly cron audits create empty checkbox theater.
- **Fix:** Record CI-Blind Escapes in docs/post-mortems/PM-NNN-*.md with a Goodhart Audit table, replace gamed proxies with outcome-level checks, gate monthly audit workflows on real signal, and prune rules with 0 catches over 30+ days.

<!-- rule:RFC-004-NO-PLACEHOLDER-STUBS -->
## RFC-004-NO-PLACEHOLDER-STUBS (MUST) — Forbid unimplemented AI placeholder stubs in production source files
- **Why:** AI coding assistants frequently emit unimplemented stub comments or Not-implemented throws that silently pass typechecking and fail at runtime.
- **Fix:** Implement the full behavior with unit tests before committing, or delete the dead stub.

<!-- rule:RFC-004-PLAN-TICKET-GATE -->
## RFC-004-PLAN-TICKET-GATE (MUST) — End all multi-step tasks and file creation/edits at a plan gate and require fresh explicit approval before execution
- **Why:** Agents could read a new task (especially ad-hoc multi-step desktop or non-repo tasks), create files or mutate state immediately without stopping for plan approval, or write plans only in invisible tool logs/HANDOFF.md.
- **Fix:** End the turn after presenting the concise numbered plan and explicit approval question in the user-visible message for all multi-step work and file creation/edits (inside or outside repos); wait for fresh explicit user approval before claiming repo tickets, creating files/branches, or executing commands.

<!-- rule:RFC-004-PRIVACY-AND-NO-FABRICATION -->
## RFC-004-PRIVACY-AND-NO-FABRICATION (MUST) — Enforce AI data privacy, zero secret/IP leakage, and zero fabricated evidence (Advisory)
- **Why:** Ungoverned AI prompts and outputs can leak private data or hallucinate false metrics/UI instructions, creating legal, security, and trust failures.
- **Fix:** Run publish-safety scanning, verify every cited URL/UI label/benchmark against live sources, and keep private documents outside Git.

<!-- rule:RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY -->
## RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY (MUST) — Require user-visible Running/Why/Result/Next progress checkpoints (MUST) and concise pedagogical narration (SHOULD)
- **Why:** Agent harness progress transparency varies wildly (some narrate human-level activity while others stay opaque), and an agent can see tool calls/output that the human never sees, so users cannot tell what is happening, why, or when something is stuck and may receive neither the plan nor the evidence even when the rule was loaded. Derived ranking answers and file-only plans omitted user-visible checkpoints/provenance until the user asked. Agents also began execution after planning without first printing a semi-detailed summary of all planned steps in the gate message.
- **Fix:** Before the first post-planning action, print a concise semi-detailed ordered bullet list of all planned steps as part of the user-visible gate (re-print if the plan materially changes). Emit brief 1-3 line progress updates in the user-visible message at meaningful checkpoints (activity, target, why, next step), add a one-sentence first-use teaching note with a link, assume least-visible harness and consolidate checkpoints in the reply when streaming is unavailable, keep --compact output compact, coalesce chatter, and never fabricate progress or hide failures/approvals or expose hidden reasoning/secrets. Include a compact user-visible Commands/Method line (commands/queries/scripts + source/selection/computation), Progress/Checkpoints summary, and plan/approval question for derived answers/handoffs; never rely on tool logs or HANDOFF.md writes as the only communication; run build-once-agentic context handoff --check <path> --require provenance (single shared gate; PR-body presence enforced declaratively via config/template). For multi-step work, show exact commands + brief why, result/evidence, and next step at each checkpoint and an end-state summary at completion. When invoking interpreter/script commands (python, node, shell, etc.), include a clickable link to the executed script file plus a brief summary of what the file does; persist scripts as reviewable files rather than opaque inline heredocs. Separate completed checkpoints with a clear delimiter (e.g., horizontal rule ---) for parseability. Immediately after creating candidate PRs, publish clickable PR links in the user-visible work log before waiting on checks so the human can follow along. Require the detailed end-state report minimum: candidate PR links, changes with file/PR links, verification commands/outcomes/metrics, executed script links + summaries, merge queue/exemption + persisted artifact/gate result, remaining approval-gated steps/open tickets/PRs, unresolved gaps; script summary is mandatory (not optional); checkpoint blocks are structured and delimited. Require **Running:**, **Why:**, **Result/evidence:**, and **Next:** on separate lines with matching bold label formatting (Why on its own line, same font/label style as Running). Format each completed checkpoint consistently as `Checkpoint # - title` and separate completed checkpoints with a clear `---` delineator.

<!-- rule:RFC-004-SHARED-DEPENDENCY-FANOUT -->
## RFC-004-SHARED-DEPENDENCY-FANOUT (MUST) — Attribute shared-dependency ownership during planning and classify cross-repo consumers into Class A (MUST), Class B (SHOULD), and Class C (EXEMPT)
- **Why:** Single-repo triage produces consumer-only hacks or unpropagated fixes across sibling sites and metadata mirrors, while blind lockstep fan-out wastes CI and human review budget on unaffected disjoint-subpath consumers.
- **Fix:** Run audit_consumer_impact.ts during planning, fix shared defects in the owning upstream unit, sequence topological publish/deploy gates, update and live-verify all Class A consumers, and record Class C exemptions explicitly. Stop at each repository Zone 1 human gate and request explicit per-action approval.

<!-- rule:RFC-004-SKILLS-TOOLS-INVENTORY-AND-AUDIT -->
## RFC-004-SKILLS-TOOLS-INVENTORY-AND-AUDIT (SHOULD) — Require an inventoried, discoverable universal skills/tools/tasks catalog with reuse, usage audit and gap closure
- **Why:** Stale references and version pins, duplicate/orphan skills, missing index entries, single-harness install paths, and repeated ad-hoc scratch scripts go undetected because no invariant requires a canonical inventory, discoverability, reuse-first promotion, usage audit, gap closure, or mechanical validation.
- **Fix:** Maintain the canonical generated/validated inventory and index with owner/entry point/harnesses/pins; check and reuse matching skills/tools/tasks before scratch scripts, promote repeated (>=2) workflows, audit actual usage plus stale refs/orphans/install drift with recorded dispositions, close gaps by updating/creating/merging/pruning, and wire fail-closed validation with bounded approval-gated exemptions.

<!-- rule:RFC-004-VERBOSITY-HIGH-DEFAULT -->
## RFC-004-VERBOSITY-HIGH-DEFAULT (SHOULD) — Prefer high harness verbosity via polymorphic config mechanisms and prompt the user when protected settings block automation
- **Why:** Low-verbosity harness defaults obscure live progress, verification context, and blockers, while automated reads or edits against protected CLI settings violate user-control and security boundaries (CORE-ATTEMPT-READ-74).
- **Fix:** Use build-once-agentic config ensure-verbosity for non-protected writable harness settings; when protected CLI settings block access, leave the protected file untouched and instruct the user with the exact UI/slash-command or user-CLI step to set verbosity to high.

<!-- rule:RFC-004-WORKSTATION-TEARDOWN-HYGIENE -->
## RFC-004-WORKSTATION-TEARDOWN-HYGIENE (SHOULD) — Keep workstation startup/teardown hygiene with minimal profiles, bounded daemons, durable teardown contract, and local advisory metrics
- **Why:** Machine and dev-workflow startup degraded through duplicate shell PATH blocks, ad-hoc long-lived agent daemons, ephemeral /tmp teardown scripts, and conflicting teardown docs; without measured local hygiene and a durable contract, cleanup either rots or becomes ceremony.
- **Fix:** Adopt minimal single-source profiles, one active agent window, bounded intentional daemons, and a durable status/teardown contract in an owned runbook/tool (never /tmp); measure locally with advisory thresholds and audit on end-of-session/weekly or slowdown signals.

<!-- rule:RFC-006-COLLAB-CLAIMS -->
## RFC-006-COLLAB-CLAIMS (SHOULD) — Use claims, one writer per working tree, and a standard handoff format for parallel agents (Advisory)
- **Why:** Agents sharing one working tree can overwrite each other, and decisions recorded only in chat are lost at the next boundary.
- **Fix:** Give each parallel agent its own worktree, claim the issue with delivery:in-progress, and hand off using the standard Goal/State/Done/Decisions/Risks/Next fields.

<!-- rule:RFC-006-CONTEXT-BUDGET -->
## RFC-006-CONTEXT-BUDGET (SHOULD) — Keep the always-loaded AI context core within the 16,384-byte budget (Advisory)
- **Why:** A 37,488-byte rules file was truncated for another model, so 38.7% of the rules never reached it with no error; a size budget turns silent truncation into a visible finding.
- **Fix:** Move overflow content into .ai/modules/*.md, index each module in the core with a one-line description, and run build-once-gov context check --report.

<!-- rule:RFC-006-COST-LEDGER -->
## RFC-006-COST-LEDGER (SHOULD) — Record a milestone AI cost ledger across the 11 cost dimensions (Advisory)
- **Why:** AI cost is dominated by prefix reloads, rework, and human attention rather than token price alone; an unmeasured cost cannot be reduced.
- **Fix:** Add a short AI cost ledger to the milestone retro using the 11 dimensions; mark unmeasured cells Est. Pending Benchmark.

<!-- rule:RFC-006-HANDOFF-LEDGER -->
## RFC-006-HANDOFF-LEDGER (SHOULD) — Maintain a fresh 7-section handoff ledger across session boundaries and material changes (24h/48h window)
- **Why:** Open PR numbers, branches, decisions, and known failures lived only in chat summaries, degraded across compactions and model switches, or went stale beyond 24h active waves / 48h ceiling after material changes.
- **Fix:** Run build-once-gov context handoff and refresh all 7 sections on session boundaries, material changes (PRs/branches/decisions/blockers), and within 24h active / 48h maximum staleness bounds while keeping the ledger out of L0.

<!-- rule:RFC-006-MULTI-TOOL-HANDOFF-ECHO -->
## RFC-006-MULTI-TOOL-HANDOFF-ECHO (SHOULD) — Enforce privacy egress pre-checks and verifiable Turn-1 Context Echo digests on multi-tool handoffs
- **Why:** Ad-hoc copy-paste switches between AI coding tools risk leaking private repos to public-only free tiers and drop key invariants on Turn 1.
- **Fix:** Generate cross-tool handoffs via build-once-agentic handoff --to <tool> --task-class <cls> --data <class> and require Turn-1 CONTEXT_ECHO verification.

<!-- rule:RFC-006-PARALLEL-INDEPENDENT-EXECUTION -->
## RFC-006-PARALLEL-INDEPENDENT-EXECUTION (SHOULD) — Run independent agent tool calls, verification tasks, and write-isolated work in parallel when safe
- **Why:** Running independent reads, checks, and builds serially wastes wall-clock time and replays the full always-loaded prompt prefix across avoidable turns, whereas an unguarded blanket parallelism rule induces flaky races, cancelled CI runs, and subagent quota blowouts.
- **Fix:** Batch independent tool calls in parallel, use build-once-gov run-parallel or parallel workflow jobs for independent verification checks, and explicitly serialize operations that share mutable state, depend on prior stage outputs, or cross Zone 1 consent gates.

<!-- rule:RFC-006-SINGLE-SOURCE-ADAPTERS -->
## RFC-006-SINGLE-SOURCE-ADAPTERS (SHOULD) — Generate vendor adapter files from one canonical AGENTS.md source and verify the full source → dist → installed chain
- **Why:** Three overlapping hand-synced copies of the rules drifted; generating adapters from one source removes the drift class instead of patching each copy. The v2.38 pin fan-out updated canonical sources/dist but left installed workspace/global adapters and skills stale until the user asked for install:local.
- **Fix:** Edit only the .ai/ sources and run build-once-gov context sync; never hand-edit a file carrying the generated header. After approved `npm run install:local`, verify installed copies with `npm run install:check` and report the result or pending approval explicitly.
