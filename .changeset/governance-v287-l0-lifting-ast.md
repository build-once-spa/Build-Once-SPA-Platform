---
"@build-once-spa/governance": minor
---

Add mechanical AST check for RFC-001 v2.87 L0 literal/object lifting in `closedWorldEnums`, detecting cross-file repeated discriminant string literals (`>= 2` files) and open `Record<string, ...>` keyed by known closed-world domains while exempting standard DOM/HTML/CSS tokens, one-off UI prose, and test/fixture files.
