---
"@build-once-spa/cdk-spa-preview": minor
---

Add `cdk-security-defaults` (`resolveSecurityDefaults`, `createSecurityResponseHeadersPolicy`, `CdkSecurityDefaultsError`) and attach default CloudFront security response headers (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) to `BuildOnceSpaConstruct` with `enableSecurityHeaders: false` opt-out.
