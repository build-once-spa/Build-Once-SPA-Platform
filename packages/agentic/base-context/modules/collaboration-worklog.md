---
description: Ticket-first flow, human gates, visible work logs, merge queues, handoffs, and workstation hygiene
---

# collaboration-worklog

<!-- rule:RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION -->
## RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION (SHOULD) — Human accountability, post-edit verification evidence, and anti-slop PR hygiene (Advisory)
- **Why:** Unreviewed AI-generated bloat inflates human review cost 2x-4x and lets subtle architectural regressions slip into main.
- **Fix:** Trim unrelated diff churn, verify tests after the final edit, confirm human comprehension of every line, and check the PR template AI verification box.
- **Examples:** `examples/rfc-004.md#rfc-004-ai-accountability-and-verification`

<!-- rule:RFC-004-API-FIRST-AND-OUTCOME-ONLY-WEB-GATES -->
## RFC-004-API-FIRST-AND-OUTCOME-ONLY-WEB-GATES (MUST) — Use API/CLI/declarative imports before manual web consoles, outcome-only human web gates, async ACME guards, and apex + www real-browser verification
- **Why:** Vendor docs lag live authenticated SaaS console rollouts by months (PM-005), early browser visits before HOST_ACTIVE/CERT_ACTIVE hit fallback TLS warnings and Fastly negative-cached 404s, and apex-only checks miss broken www. redirects (PM-006).
- **Fix:** Automate via CLI/REST/BIND import first, give deep links + exact values/invariants/outcomes for human-only web steps, poll customDomains API read-only until HOST_ACTIVE + CERT_ACTIVE before any browser load, and verify both apex and www. redirects in verify_live_origins.ts.
- **Examples:** `examples/rfc-004.md#rfc-004-api-first-and-outcome-only-web-gates`

<!-- rule:RFC-004-CLEAN-ROOM-INVARIANT-VERIFICATION -->
## RFC-004-CLEAN-ROOM-INVARIANT-VERIFICATION (MUST) — Ship automated clean-room transfer regression tests with newly promoted behavioral invariants
- **Why:** Prose-only invariant additions passed unit tests while regressing silently in clean-room non-repo runs outside the workspace.
- **Fix:** Add an automated offline clean-room transfer test (plus opt-in live harness smoke evaluation) covering every promoted L0 behavior invariant.
- **Examples:** `examples/rfc-004.md#rfc-004-clean-room-invariant-verification`

<!-- rule:RFC-004-CLICKABLE-REFERENCE-HYGIENE -->
## RFC-004-CLICKABLE-REFERENCE-HYGIENE (MUST) — Require clickable, exact references for issues, PRs, files, RFC sections, commits, and URLs across responses, handoffs, and durable docs
- **Why:** Responses, handoffs, and runbooks contained bare issue numbers, raw backticked URLs, and unlinked paths, forcing humans and agents to search or guess targets and causing wrong-ticket/wrong-file actions.
- **Fix:** Link the first occurrence of every concrete artifact with exact URLs/deep links (`[owner/repo#N](url)`, relative repo paths, or `file://` in local chat), keep copyable URLs/commands flush-left, and never fabricate links.
- **Examples:** `examples/rfc-004.md#rfc-004-clickable-reference-hygiene`

<!-- rule:RFC-004-COMPOSITION-ROOT-DEFAULTS -->
## RFC-004-COMPOSITION-ROOT-DEFAULTS (MUST) — Keep repository-specific defaults and env/config boundaries only at the composition root and require injected values in reusable modules
- **Why:** Embedding repo-specific IDs or direct env/config reads in reusable modules, services, or helpers outside the composition root couples reusable code to one repository and hides the ownership boundary (PM-009); mechanical repo-wide auditing extends env/config boundary checks beyond controllers/.
- **Fix:** Keep repository-specific defaults and process.env/config resolution in a dedicated composition-root defaults/entrypoint module overridable via context/env/flags, and require callers of reusable stacks, services, and libraries to pass values explicitly.
- **Examples:** `examples/rfc-004.md#rfc-004-composition-root-defaults`

<!-- rule:RFC-004-CONSUMER-REFERENCE-HYGIENE -->
## RFC-004-CONSUMER-REFERENCE-HYGIENE (SHOULD) — Prefer durable consumer references and avoid temporary feature-branch or placeholder wiring
- **Why:** Temporary feature-branch refs and stale pins force cleanup commits and redeploys, while mandatory public releases or extra gates for every shared change create quality theater and push unfinished components public.
- **Fix:** Wait for a durable coordinate (released version, internal/pre-release channel, immutable SHA/tag, or workspace path) and keep the consumer PR draft/blocked until ready; if the high-bar exception is truly required, document it in the PR description with an immutable SHA pin, owner, expected durable coordinate, and short expiry, and prefer existing release/review tooling over new mandatory checks.
- **Examples:** `examples/rfc-004.md#rfc-004-consumer-reference-hygiene`

<!-- rule:RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES -->
## RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES (SHOULD) — Require explicit executable instructions, concrete examples and safe ordered merge queues
- **Why:** Vague category sequences such as merge platform fixes first then consumers omit exact targets, prerequisites, and stop conditions, so a human or agent can execute the wrong merge order or proceed past an unresolved dependency. Real v2.38 fan-out incidents reported multi-target PRs ready without a persisted merge queue and omitted the approval-gated local install/verification tail step. The v2.40 wave also reported 10 technically independent PRs ready with no persisted order/exemption even though file overlaps, shared cross-repo ticket closures, and post-merge tails existed. Merge queues also omitted auto-generated package release/publish PRs (e.g. chore(release): version packages) from the plan, leaving publishes untracked.
- **Fix:** State an explicit ordered list of linked targets with dependency rationale, pick-up prerequisites, stop conditions, post-step verification, and a short valid example; mark queues as plan-only and refresh them from live PR/check state; never treat examples or queues as merge consent. Persist the ordered queue before reporting readiness and include installed-state verification (or explicit pending-approval note) in the completion report; run `build-once-agentic context handoff --check <path> --require merge-queue` and local `npm run install:check`. Narrow the exemption: technical independence alone does not exempt multi-PR batches; state `no ordered merge queue required — <concrete rationale>` explicitly when eligible, persist a queue otherwise, run `build-once-agentic context handoff --check HANDOFF.md --require merge-queue`, and surface the queue/exemption + gate result in the user-visible ready report. For published-package changes, also include the package release/publish PR (e.g. `chore(release): version packages` / `changeset-release/main`) in the queue as the publish approval gate with post-publish verification and fresh per-action approval.
- **Examples:** `examples/rfc-004.md#rfc-004-explicit-instructions-and-merge-queues`

<!-- rule:RFC-004-EXPLICIT-ZONE1-CONSENT -->
## RFC-004-EXPLICIT-ZONE1-CONSENT (MUST) — Require explicit per-action target-specific consent for Zone 1 actions and stop at the Zone 2 handoff boundary
- **Why:** CI-green PRs, completed bug fixes, and rollout mandates are not human consent; inferring approval lets agents merge or publish unapproved canonical artifacts and bypass the human accountability gate.
- **Fix:** Report the exact target and verification status, end the turn at the Zone 2 boundary, wait for an explicit user directive naming that action and target, and re-request approval after any new commit.
- **Examples:** `examples/rfc-004.md#rfc-004-explicit-zone1-consent`

<!-- rule:RFC-004-EXTERNAL-CLAIM-VALIDATION -->
## RFC-004-EXTERNAL-CLAIM-VALIDATION (MUST) — Derive or validate external identity/protocol claims against provider config or live metadata instead of assuming legacy formats
- **Why:** GitHub immutable OIDC subject claims rejected a legacy-format AWS deploy role twice at AssumeRoleWithWebIdentity while pre-merge synth tests stayed green by re-asserting the same wrong assumption (PM-009, ~13.5h detection latency).
- **Fix:** Read provider OIDC customization metadata before wiring trust policies, inject numeric owner/repo IDs from workflow context, synthesize the exact target subject format, and assert it against provider metadata in planning/preflight; add no mandatory noisy gate upfront.
- **Examples:** `examples/rfc-004.md#rfc-004-external-claim-validation`

<!-- rule:RFC-004-FREQUENT-BASE-REBASE -->
## RFC-004-FREQUENT-BASE-REBASE (SHOULD) — Rebase feature branches frequently onto origin/main to fail fast on conflicts and prevent stale superseded literals
- **Why:** Stale feature branches accumulate merge conflicts and re-introduce superseded manifest counts, version strings, or retired patterns.
- **Fix:** Run git fetch origin main && git rebase origin/main before pre-push verification and after upstream merges.
- **Examples:** `examples/rfc-004.md#rfc-004-frequent-base-rebase`

<!-- rule:RFC-004-GOODHART-INVARIANT-AUDIT -->
## RFC-004-GOODHART-INVARIANT-AUDIT (MUST) — Auto-Triggered Goodhart + Anti-Ceremony Combo Analysis & Human-Guarded Changeset Gate
- **Why:** Optimizing synthetic proxies lets real regressions ship while unchecked rule growth (>135 rules, >5500 rubric words) and ceremony theater erode developer trust and inflate context/CI overhead.
- **Fix:** Trigger Goodhart + Anti-Ceremony combo audits on escapes or manifest thresholds (135 rules, 5500 rubric words, 120w/rubric, 160KB manifest, 5 bumps), manage rule lifecycles via aliases, and open a Draft PR gated strictly by Zone 1 human approval.
- **Examples:** `examples/rfc-004.md#rfc-004-goodhart-invariant-audit`

<!-- rule:RFC-004-INSTRUMENT-FIRST-RELEASE-QUALIFICATION -->
## RFC-004-INSTRUMENT-FIRST-RELEASE-QUALIFICATION (MUST) — Require the 5-step Instrument-First Release Qualification sequence (Instrument -> Red T0 -> Remediate to Green T1 -> CI Ratchet -> Final Metrics)
- **Why:** Ad-hoc remediation or publishing milestone benchmarks before running an unfiltered automated quality probe invites threshold-moving Goodhart drift and ships broken surfaces.
- **Fix:** Build and run the automated release-qualification probe first to record T0 failures, fix every defect to 0 violations under the identical probe (T1), wire the suite into CI, and capture final metrics only after qualification passes green.
- **Examples:** `examples/rfc-004.md#rfc-004-instrument-first-release-qualification`

<!-- rule:RFC-004-NO-PLACEHOLDER-STUBS -->
## RFC-004-NO-PLACEHOLDER-STUBS (MUST) — Forbid unimplemented AI placeholder stubs in production source files
- **Why:** AI coding assistants frequently emit unimplemented stub comments or Not-implemented throws that silently pass typechecking and fail at runtime.
- **Fix:** Implement the full behavior with unit tests before committing, or delete the dead stub.
- **Examples:** `examples/rfc-004.md#rfc-004-no-placeholder-stubs`

<!-- rule:RFC-004-PLAN-APPROVAL-GATE -->
## RFC-004-PLAN-APPROVAL-GATE (MUST) — Plan/Ticket Gate, Pre-Execution Step Summary, and Assign-at-Work-Start
- **Why:** Executing multi-step tasks or mutating files before user-visible plan approval—or auto-assigning backlog tickets during planning—bypasses human accountability.
- **Fix:** Present a concise numbered plan with ticket links, ordered step summary, and explicit approval question in the user-visible response; end turn; assign/claim only after fresh explicit approval.
- **Examples:** `examples/rfc-004.md#rfc-004-plan-approval-gate`

<!-- rule:RFC-004-PRE-PUSH-PARITY-GATE -->
## RFC-004-PRE-PUSH-PARITY-GATE (MUST) — Enforce VCS-agnostic tree-digest verification stamp, offline lockfile parity, pre-submit PR policy, and no --no-verify
- **Why:** Pushing unverified trees, out-of-sync lockfiles, or incomplete PR metadata wastes CI cycles and lets bypassed hooks ship broken dependency graphs.
- **Fix:** Run build-once-gov verify to emit .build-once/verified-tree.json, verify lockfile parity offline when package.json changes, validate PR/MR policy via ChangeSubmissionPort (build-once-gov check-changeset), and remove --no-verify.
- **Examples:** `examples/rfc-004.md#rfc-004-pre-push-parity-gate`

<!-- rule:RFC-004-PRIVACY-AND-NO-FABRICATION -->
## RFC-004-PRIVACY-AND-NO-FABRICATION (MUST) — Enforce AI data privacy, zero secret leakage, and zero fabricated evidence (Advisory)
- **Why:** Ungoverned AI prompts and outputs can leak private data or hallucinate false metrics/UI instructions, creating security and trust failures.
- **Fix:** Run publish-safety scanning, verify every cited URL/UI label/benchmark against live sources, and keep private documents outside Git.
- **Examples:** `examples/rfc-004.md#rfc-004-privacy-and-no-fabrication`

<!-- rule:RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY -->
## RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY (MUST) — Require user-visible Running/Why/Result/Next progress checkpoints (MUST) and concise pedagogical narration (SHOULD)
- **Why:** Tool logs and file writes are not guaranteed visible to the human; uncheckpointed runs hide stalls, provenance, and approval gates.
- **Fix:** Emit concise Running/Why/Result/Next checkpoints, Commands/Method provenance, clickable script/PR links, and 1-sentence first-use teaching notes in the user-visible response.
- **Examples:** `examples/rfc-004.md#rfc-004-progress-observability-and-pedagogy`

<!-- rule:RFC-004-REACTIVE-CI-SETTLEMENT -->
## RFC-004-REACTIVE-CI-SETTLEMENT (MUST) — Enforce reactive, zero-token closed-loop remote CI settlement after pushing a branch or opening/updating a PR
- **Why:** Dropping pending PRs leaves broken or conflicting changes un-triaged, while static sleep loops waste tokens and miss CONFLICTING base-branch drift.
- **Fix:** Run `build-once-gov watch-ci --fail-fast --repos <owner/repo,...>` as a background task after pushing or updating PRs and triage any failure or CONFLICTING state immediately.
- **Examples:** `examples/rfc-004.md#rfc-004-reactive-ci-settlement`

<!-- rule:RFC-004-SHARED-DEPENDENCY-FANOUT -->
## RFC-004-SHARED-DEPENDENCY-FANOUT (MUST) — Attribute shared-dependency ownership during planning and classify cross-repo consumers into Class A (MUST), Class B (SHOULD), and Class C (EXEMPT)
- **Why:** Single-repo triage produces consumer-only hacks or unpropagated fixes across sibling sites and metadata mirrors, while blind lockstep fan-out wastes CI and human review budget on unaffected disjoint-subpath consumers.
- **Fix:** Run audit_consumer_impact.ts during planning, fix shared defects in the owning upstream unit, sequence topological publish/deploy gates, update and live-verify all Class A consumers, and record Class C exemptions explicitly. Stop at each repository Zone 1 human gate and request explicit per-action approval.
- **Examples:** `examples/rfc-004.md#rfc-004-shared-dependency-fanout`

<!-- rule:RFC-004-SKILLS-TOOLS-INVENTORY-AND-AUDIT -->
## RFC-004-SKILLS-TOOLS-INVENTORY-AND-AUDIT (SHOULD) — Require an inventoried, discoverable universal skills/tools/tasks catalog with reuse, usage audit and gap closure
- **Why:** Stale references and version pins, duplicate/orphan skills, missing index entries, single-harness install paths, and repeated ad-hoc scratch scripts go undetected because no invariant requires a canonical inventory, discoverability, reuse-first promotion, usage audit, gap closure, or mechanical validation.
- **Fix:** Maintain the canonical generated/validated inventory and index with owner/entry point/harnesses/pins; check and reuse matching skills/tools/tasks before scratch scripts, promote repeated (>=2) workflows, audit actual usage plus stale refs/orphans/install drift with recorded dispositions, close gaps by updating/creating/merging/pruning, and wire fail-closed validation with bounded approval-gated exemptions.
- **Examples:** `examples/rfc-004.md#rfc-004-skills-tools-inventory-and-audit`

<!-- rule:RFC-004-STAGE2-SELF-HOSTING-FIXED-POINT -->
## RFC-004-STAGE2-SELF-HOSTING-FIXED-POINT (MUST) — Enforce acyclic L0/L1/L2 stratification, Stage-2 self-hosting dogfood gate (Check_new(Source_new) = PASS), and generator-validator round-trip fixed point (Validate(Generate(x)) = PASS)
- **Why:** Circular layer imports, self-exempted linters, and generators that emit invalid artifacts break bootstrap determinism and cause silent governance drift.
- **Fix:** Break upward/cyclic layer imports into L0 contracts, run the newly built checker against its own source, and assert Validate(Generate(x)) = PASS in CI.
- **Examples:** `examples/rfc-004.md#rfc-004-stage2-self-hosting-fixed-point`

<!-- rule:RFC-004-WAIVER-AND-DISPUTE-GOVERNANCE -->
## RFC-004-WAIVER-AND-DISPUTE-GOVERNANCE (MUST) — Enforce time-boxed .build-once/waivers.json exceptions, fail-closed expiry, and empirical rule dispute/appeal governance
- **Why:** Silent permanent suppressions and ad-hoc overrides rot indefinitely, while ungrounded rule debates waste engineering time without empirical false-positive data.
- **Fix:** Declare narrow time-boxed waivers in .build-once/waivers.json (max 90d TTL, tracked issueUrl, non-self approvedBy), fail CI on expiry or malformed metadata, and file empirical data-backed appeals for contested rules.
- **Examples:** `examples/rfc-004.md#rfc-004-waiver-and-dispute-governance`

<!-- rule:RFC-004-WORKSTATION-TEARDOWN-HYGIENE -->
## RFC-004-WORKSTATION-TEARDOWN-HYGIENE (SHOULD) — Keep workstation startup/teardown hygiene with minimal profiles, bounded daemons, durable teardown contract, and local advisory metrics
- **Why:** Machine and dev-workflow startup degraded through duplicate shell PATH blocks, ad-hoc long-lived agent daemons, ephemeral /tmp teardown scripts, stale post-merge local branches, conflicting teardown docs, and agent edits or branch switches colliding with active human work in primary repository checkouts; without measured local hygiene, a durable teardown contract, and a read-only primary-checkout boundary, cleanup rots and concurrent work collides.
- **Fix:** Adopt minimal single-source profiles, one active agent window, bounded intentional daemons, Option B workspace isolation (keep primary human checkouts read-only for edits/mutating git and run all agent mutations/builds/tests/commits in /tmp/wt-*, /tmp/agent-workspaces/<repo>/<slug>, or Workspace: 'branch', while allowing read-only inspection, git fetch, git worktree, git pull --ff-only, and explicit npm install), post-merge fetch/prune + --ff-only main + clean branch cleanup (skipping dirty/in-progress/detached/linked-worktree/WIP states with structured reasons), and a durable status/teardown contract in an owned runbook/tool (never /tmp); measure locally with advisory thresholds and audit on end-of-session/weekly or slowdown signals.
- **Examples:** `examples/rfc-004.md#rfc-004-workstation-teardown-hygiene`

<!-- rule:RFC-006-COLLAB-CLAIMS -->
## RFC-006-COLLAB-CLAIMS (SHOULD) — Use claims, one writer per working tree, and a standard handoff format for parallel agents (Advisory)
- **Why:** Agents sharing one working tree can overwrite each other, and decisions recorded only in chat are lost at the next boundary.
- **Fix:** Give each parallel agent its own worktree, claim the issue with delivery:in-progress, and hand off using the standard Goal/State/Done/Decisions/Risks/Next fields.
- **Examples:** `examples/rfc-006.md#rfc-006-collab-claims`

<!-- rule:RFC-006-CONTEXT-BUDGET -->
## RFC-006-CONTEXT-BUDGET (SHOULD) — Keep the always-loaded AI context core within the 16,384-byte budget (Advisory)
- **Why:** A 37,488-byte rules file was truncated for another model, so 38.7% of the rules never reached it with no error; a size budget turns silent truncation into a visible finding.
- **Fix:** Move overflow content into .ai/modules/*.md, index each module in the core with a one-line description, and run build-once-gov context check --report.
- **Examples:** `examples/rfc-006.md#rfc-006-context-budget`

<!-- rule:RFC-006-COST-LEDGER -->
## RFC-006-COST-LEDGER (SHOULD) — Record a milestone AI cost ledger across the 11 cost dimensions (Advisory)
- **Why:** AI cost is dominated by prefix reloads, rework, and human attention rather than token price alone; an unmeasured cost cannot be reduced.
- **Fix:** Add a short AI cost ledger to the milestone retro using the 11 dimensions; mark unmeasured cells Est. Pending Benchmark.
- **Examples:** `examples/rfc-006.md#rfc-006-cost-ledger`

<!-- rule:RFC-006-HANDOFF-LEDGER -->
## RFC-006-HANDOFF-LEDGER (MUST) — Enforce event-driven handoff ledger checkpoints, Updated ISO-8601 header, live git worktree list parity, 7 sections, and fresh sibling HANDOFF.pdf
- **Why:** Infrequent HANDOFF.md updates lose active worktrees, branch states, and verification evidence during quota exhaustion or multi-tool takeovers, while updating on pure read-only Q&A turns wastes tokens and quota.
- **Fix:** Refresh HANDOFF.md (Updated: <ISO-8601>, live git worktree list parity, open PRs, ordered queue, hard constraints, and all 7 sections) on wave/subagent, PR, milestone/blocker, and <= 15% quota/compaction/end checkpoints, and regenerate sibling HANDOFF.pdf.
- **Examples:** `examples/rfc-006.md#rfc-006-handoff-ledger`

<!-- rule:RFC-006-MAP-REDUCE-SWEEP-CONVERGENCE -->
## RFC-006-MAP-REDUCE-SWEEP-CONVERGENCE (MUST) — Conclude sharded Map migrations with a whole-graph Reduce sweep under a Uniform-Lens Pin
- **Why:** Parallel Map_i workers over disjoint write sets optimize local shards in isolation, leaving 1+1 duplicate helpers at shard seams, unowned excluded pockets, and inconsistent fixes when shards run under heterogeneous rule or scanner cohorts.
- **Fix:** Pin the identical rule manifest, scanner version, and context cohort across all Map_1..Map_k workers, then run a post-merge whole-graph Reduce verification and deduplication sweep across shard seams before declaring the migration complete.
- **Examples:** `examples/rfc-006.md#rfc-006-map-reduce-sweep-convergence`

<!-- rule:RFC-006-SINGLE-SOURCE-ADAPTERS -->
## RFC-006-SINGLE-SOURCE-ADAPTERS (MUST) — Generate vendor adapter files from one canonical AGENTS.md source and verify the full source → dist → installed chain
- **Why:** Three overlapping hand-synced copies of the rules drifted; generating adapters from one source removes the drift class instead of patching each copy. The v2.38 pin fan-out updated canonical sources/dist but left installed workspace/global adapters and skills stale until the user asked for install:local.
- **Fix:** Edit only the .ai/ sources and run build-once-gov context sync; never hand-edit a file carrying the generated header. After approved `npm run install:local`, verify installed copies with `npm run install:check` and report the result or pending approval explicitly.
- **Examples:** `examples/rfc-006.md#rfc-006-single-source-adapters`
