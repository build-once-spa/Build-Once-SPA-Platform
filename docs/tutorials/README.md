<div align="center">

# Tutorials — Hands-On Labs & Screenshot-Backed Walkthroughs

**Learn by running real local edge mounts, `version.json` provenance stamps, `--compact` AI governance loops, and verified happy/sad-path walkthroughs across all packages.**

[![Diataxis: Tutorials](https://img.shields.io/badge/Quadrant-Tutorials-0ea5e9.svg)](#available-tutorials)
[![Credentials: Zero](https://img.shields.io/badge/Cloud_Credentials-None_Required-22c55e.svg)](#available-tutorials)

**Jump to:** &nbsp; [**← Docs Hub**](../README.md) &nbsp;·&nbsp; [**01: First Subpath & AI Lab →**](./01-first-subpath-and-ai-governed-change.md) &nbsp;·&nbsp; [**02: Edge & Canary Demos →**](./02-edge-routing-and-canary-walkthrough.md) &nbsp;·&nbsp; [**03: CLI, TV & Publishing →**](./03-cli-smart-tv-and-publishing-walkthrough.md) &nbsp;·&nbsp; [**Visual Demo Hub →**](../../DEMO.md) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

---

## Problem Solved

Reading architectural diagrams alone leaves gaps around how subpath routing, edge `403`/`302` token gating, canary cache-key isolation, and deterministic governance gates behave in practice. These step-by-step tutorials let you inspect and reproduce every transition locally with zero cloud credentials.

## Available Tutorials

| Tutorial | What You Practice or Inspect | Time |
| :--- | :--- | :---: |
| [**01 — First Subpath Boot & AI-Governed Change →**](./01-first-subpath-and-ai-governed-change.md) | Boot the local CloudFront + S3 edge simulator (`/` vs `/previews/pr-142/` vs `403` gate), stamp `version.json`, and run `agentic route`/`handoff` + `--compact` governance gates. | 15 min |
| [**02 — Edge Routing, Preview Gating & Canary Walkthrough →**](./02-edge-routing-and-canary-walkthrough.md) | Screenshot-backed HTTP and browser proofs for Demos 1–3 (`/` vs `/previews/pr-142/items/99`, `404` guardrail, `403`/`302` cookie bootstrap, and cache-safe canary). | 10 min |
| [**03 — Deploy CLI, Smart TV, Adapters & Publishing Walkthrough →**](./03-cli-smart-tv-and-publishing-walkthrough.md) | Verified CLI JSON outputs and sad-path catches for Demos 4–7 (`deploy-cli`, `file://` Smart TV, Vite/React/Vue adapters, topological `npm-publisher`, FAQ, and runbook). | 10 min |
| [**Visual Demo Hub (`DEMO.md`) →**](../../DEMO.md) | High-level 3-minute presenter walkthrough, live interactive boundary consoles, and full happy/sad-path coverage matrix. | 5 min |

---

## Where to Go Next

- **Status:** Tutorials landing page (`docs/tutorials/`).
- **Next Logical Steps:** [**Start Tutorial 01 →**](./01-first-subpath-and-ai-governed-change.md) &nbsp;·&nbsp; [**← Back to Docs Hub**](../README.md) &nbsp;·&nbsp; [**🤖 Daily AI Operator Playbook →**](../how-to/ai-assisted-development.md)
