---
"@build-once-spa/governance": minor
---

Upgrade `literalCensus` (`audit-literals`) to classify `TemplateExpression` AST nodes into `STRUCTURED_TEMPLATE_CANDIDATE` vs `TEMPLATE_PROSE_OR_GLUE` with 100% template accounting, promote repeated static skeletons across `>= 2` files, and report top repeated template skeletons and `TemplateHead` prefixes in JSON and Markdown output.
