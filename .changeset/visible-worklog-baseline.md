---
"@build-once-spa/governance": patch
---

Show the visible work-log baseline (checkpoint/phase, Running commands + Why, Result/evidence, Next; completion end-state summary) in the handoff template and provenance-gate guidance/tests.

Also require a clickable link to the executed script file plus a short summary for interpreter/script commands.

Separate completed checkpoints with a clear --- delimiter for parseability.

Publish clickable candidate PR links immediately after creation before waiting on checks.

Make the detailed end-state report (PR links, changes, verification evidence/metrics, script links+summaries, merge queue/exemption, pending approvals/open tickets, unresolved gaps) the required baseline.
Render checkpoint fields on separate lines with matching bold labels: **Running:**, **Why:** (own line, same font/label style as Running), **Result/evidence:**, and **Next:**.
Use consistent `Checkpoint # - title` headings and separate completed checkpoints with a clear `---` delineator.
