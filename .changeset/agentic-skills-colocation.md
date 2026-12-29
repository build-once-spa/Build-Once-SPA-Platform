---
"@build-once-spa/agentic": patch
"@build-once-spa/governance": patch
"@build-once-spa/npm-publisher": patch
---

Co-locate governance (`rfc-001-audit`, `strict-ts-migration`) and publisher (`npm-package-publish`) Agent Skills with `skills/manifest.json` and `package.json#agentskills` metadata, and support `{ skills: [{ name, path }] }` discovery in `SkillRegistry`.
