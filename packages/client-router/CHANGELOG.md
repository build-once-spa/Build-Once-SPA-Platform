# @build-once-spa/client-router

## 0.1.1

### Patch Changes

- 4fcf654: ### What Changed & Why It Matters
  
  Introduces `@build-once-spa/client-router@0.1.0` as the shared strict-TypeScript browser navigation contract (configurable `createClientRouter`, `matchRoutePattern`, `parseQuery`, query serialization/update, and SSR-safe `replaceQueryParams`/`syncQueryParam`) built on `@build-once-spa/runtime-base-path`.
  
  - **Platform demos + shared (`clinical-portal`, `mission-console`, `pnl-explorer`, `bio-imaging`, `heroLens`)**: migrated off hand-rolled base-path/location/history helpers to the shared router and query sync helpers while preserving demo URL shapes, hash enclave routes, institutional mount prefixes, and visible proof sections.
  - **Refs:** `build-once-spa/Build-Once-SPA-Platform#361`.
