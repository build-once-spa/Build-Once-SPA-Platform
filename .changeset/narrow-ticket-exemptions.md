---
'@build-once-spa/governance': minor
---

Narrow ticket exemption labels to human-applied `chore:no-ticket`/`hotfix` with required `Refs #<N>` or explicit justification evidence (`UNJUSTIFIED_TICKET_EXEMPTION`), remove the default `dependencies` label exemption (bot actors remain exempt), and make `audit-ticket-drift` flag unjustified and repeated exemptions via `repeatExemptionThreshold` instead of ignoring exemption labels by default.
