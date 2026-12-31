/** Generates a canonical `.github/PULL_REQUEST_TEMPLATE.md` placing context first and checklists last. */
export const buildPrTemplate = (): string => {
  return `## Linked Issue / Ticket

<!-- Closes #N -->

## Overview

<!-- 1-2 sentence summary of what changed and why. -->

## Description

<!-- List exact files changed and link any architectural context. -->

## Reviewer Roles

- **Major Reviewer (Domain Expert):** \`@handle\` — Architecture/code review and happy/sad path verification.
- **Minor Reviewer:** \`@handle\` — Readability, maintainability, naming, and docs review.

## Testing Instructions

<!-- Exact commands run after your final edit and observed results. -->

## PR Checklist

- [ ] **Overview Added** (concise one-line summary of what this PR does)
- [ ] **Issue / Ticket Linked**
- [ ] **Description Write-up Completed**
- [ ] **Testing Instructions Added**
- [ ] **Unit Tests Added / Updated**

## Operational Readiness Checklist

- [ ] **Compatibility & Rollback:** Additive/backwards-compatible change; reverting this PR restores prior behavior cleanly.
- [ ] **Monitoring & Verification:** Required CI workflows and automated checks pass after the final edit.
- [ ] **Safety & Privacy (\`RFC-004 §3.2\`):** Zero secrets, raw tokens, \`.env\` files, or private workstation paths committed.
`;
};
