---
name: serverless-service-hardening
description: >-
  Hardens serverless APIs, edge workers, and IaC stacks with least-privilege
  IAM, KMS/OIDC auth, fail-closed input validation, bounded timeouts, and CDK
  synthesis assertions. Use when designing or auditing cloud backend services.
---

# Serverless Service & IaC Hardening

## 1. Security & Identity Baseline

1. **Least-privilege IAM:** Scope every role/policy to explicit actions and resource ARNs (never `*` wildcards on sensitive data/KMS planes); prefer short-lived OIDC federation over static long-lived keys.
2. **Fail-closed auth & validation:** Verify signatures, JWT claims, audience/issuer, and request schemas before invoking downstream business logic; deny by default on missing or malformed claims.
3. **Zero secret leakage:** Never log `Authorization` headers, cookies, tokens, or raw PII; store secrets in managed vaults/KMS and rotate on bounded schedules.

## 2. Resilience & Infrastructure Verification

- **Bounded execution:** Set explicit handler timeouts, retry budgets with jitter, and dead-letter queues for async event sources.
- **Cloud-agnostic capability separation:** Keep domain handlers decoupled from cloud SDK wiring via thin capability adapters.
- **Deterministic IaC assertions:** Run `cdk synth` / Terraform plan and unit assertion tests (`npm run test:cdk`) verifying encryption at rest, HTTPS-only policies, CORS allowlists, and non-regression of security boundaries before deployment.
