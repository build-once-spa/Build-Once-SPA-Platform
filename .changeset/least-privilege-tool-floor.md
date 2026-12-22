---
"@build-once-spa/agentic": minor
---

### What Changed & Why It Matters

Implements `RFC-007 §3` Least-Privilege Tool Floor & MCP Server Filtering (`#66`) in `@build-once-spa/agentic`:

- Adds per-task-class capability/glob allowlists, denylists, and parked skill packs across all six canonical task classes (`DEFAULT_TOOL_FLOOR_PROFILES`, `resolveToolFloorProfile`, `evaluateMcpToolAccess`, `filterMcpToolsForTaskClass`).
- Adds task-scoped adapter generation (`renderFocusedTaskAdapter`, `renderToolFloorAdapterSection`, and `build-once-agentic context render-profile --profile <cls>`) embedding only task-relevant `L2` modules and the per-task-class tool-floor allowlist block (`<!-- tool-floor: taskClass=... -->`) without drifting root adapters.
- Adds a fail-closed MCP JSON-RPC 2.0 filter server (`createFilteredMcpServer`) that filters `tools/list`, guards `tools/call`, unconditionally preserves the Zone 1 human approval gate, enforces `AGENTIC_KILL_SWITCH=1`, and exposes the `build-once-agentic tool-floor` CLI command.
