---
description: Privacy boundary, secrets hygiene, verified walkthroughs, and safety terminology baseline
---
# Security, Privacy & Hygiene

<!-- rule:RFC-004-PRIVACY-AND-NO-FABRICATION -->
## Privacy & secret boundary

- Never request, store, or commit raw API tokens, passwords, private legal/medical records, or proprietary former-employer code.
- Keep zero tracked secrets, `.env` files, `.DS_Store`, or local workstation paths in repositories; run publish-safety checks before release.
- Never fabricate URLs, benchmarks, contacts, console UI steps, or test evidence; mark unverified claims as gaps.
- Ground clean-room implementations in public specs and open-source references only.

<!-- rule:RFC-004-API-FIRST-AND-OUTCOME-ONLY-WEB-GATES -->
<!-- rule:RFC-004-EXTERNAL-CLAIM-VALIDATION -->
## Verified external operations

- Prefer API/CLI/declarative interfaces over manual web consoles for programmable work.
- When a manual human step is unavoidable, verify current official docs first and list exact screens/fields, required pauses (email/MFA), and success cues; never guess button labels or dialog options.
- Validate identity, trust-principal, registry, and protocol claims against provider config or live metadata instead of assuming legacy formats.
- Never bypass access controls, CAPTCHAs, or sandbox restrictions; respect protected settings files and tool boundaries.

## Safety terminology

- Safety and crisis safeguards always govern first-person, distress, or ambiguous mentions and are never bypassed.
- In impersonal third-person clinical, epidemiological, or healthcare-software work, engage objectively without assuming personal suicidal intent or attributing it to the author.

<!-- rule:RFC-004-GOODHART-INVARIANT-AUDIT -->
## Goodhart & invariant audits

- Audit green proxies for false negatives and zero-catch rules for dead weight; escalate repeated defects (2-3 strikes) into single-source invariants or automated gates with bidirectional pruning.
- Pair new invariants with deterministic validation (test, lint, or schema check) so prose-only rules cannot silently drift.
