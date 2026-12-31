---
name: incident-triage-and-postmortem
description: >-
  Rapid incident triage loop (blast radius, timeline, logs/metrics correlation,
  mitigation/rollback first) followed by a blameless postmortem template (root
  cause, contributing factors, detection/recovery gaps, concrete action items).
  Use during live outages, production regressions, or post-incident reviews.
---

# Incident Triage & Blameless Postmortem

## 1. Rapid Triage Loop (Mitigate First)

1. **Establish blast radius and severity:**
   - Identify affected endpoints/jobs, user cohorts, error rates, and whether data integrity or security boundaries are impacted.
2. **Build a factual timeline:**
   - Record UTC timestamps for first symptom, recent deploys/config flips, dependency incidents, and mitigation actions.
3. **Correlate signals before theorizing:**
   - Cross-check error logs, latency/saturation metrics, recent commits/rollouts, and upstream health checks; cite exact observed evidence.
4. **Mitigate and restore service first:**
   - Prefer fast, reversible mitigations (rollback, feature-flag disable, traffic shift, rate limit) over speculative forward fixes under pressure.
5. **Preserve forensic state:**
   - Capture failing request IDs, stack traces, and metric snapshots before restarting or scaling instances.

## 2. Blameless Postmortem Template

After service recovery, produce a blameless review focused on systems and guardrails rather than individual fault:
- **Summary & Impact:** Duration, affected scope, and user/business impact.
- **Timeline (UTC):** Detection, escalation, mitigation, and full resolution timestamps.
- **Root Cause & Contributing Factors:** Technical trigger plus systemic conditions that allowed it to propagate.
- **What Went Well / Detection & Recovery Gaps:** Where alerts, runbooks, or rollbacks helped or lagged.
- **Action Items:** Concrete, owner-assigned preventive/detective tasks (`regression test`, `alert threshold`, `automated rollback`, `guardrail`) with target priority.
