---
"@build-once-spa/governance": patch
---

Clarify the `context handoff --template` output to require surfacing plans, provenance, checkpoints, approval questions, and the merge-queue/exemption + gate result in the user-visible message rather than only in tool logs or files. Tighten the no-ordered-queue exemption to require a concrete rationale (technical independence alone does not exempt multi-PR batches).
