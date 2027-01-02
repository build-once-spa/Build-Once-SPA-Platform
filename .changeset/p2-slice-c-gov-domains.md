---
"@build-once-spa/governance": patch
---

Consolidate 8 duplicate governance lint mode unions onto `InvariantRatchetMode` and freeze `VerificationFloor`, `VerificationTier`, `TicketCreationFloor`, `DeliveryState`, `DeliveryEvent`, and `HandoffArtifactRequirement` with table-driven FSM and CLI dispatch.
