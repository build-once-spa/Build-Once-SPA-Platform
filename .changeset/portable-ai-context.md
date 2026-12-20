---
'@build-once-spa/governance': patch
---

Add additive `aiContext` config and `build-once-gov context init|sync|check|handoff` for portable AI context (single `.ai/` source, generated vendor adapters, RFC pins from the manifest, 16,384-byte always-loaded budget, handoff ledger). Configs without `aiContext` behave identically. Version `0.2.0` stays reserved for the planned `business-logic` alias sunset.
