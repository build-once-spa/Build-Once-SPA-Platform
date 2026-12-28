---
name: crdt-realtime-collaboration
description: >-
  Guides designing and verifying CRDT and real-time collaborative state engines
  with deterministic merge laws, causal clocks, reconnect delta replay, and
  bounded tombstone garbage collection. Use when building SyncPlay, shared
  annotations, or offline-first state sync.
---

# CRDT & Real-Time Collaboration Invariants

## 1. Convergence & Merge Laws

Every replicated state structure must satisfy **Strong Eventual Consistency (SEC)** via a semilattice merge function that is:
1. **Commutative:** `merge(A, B) === merge(B, A)` regardless of network delivery order.
2. **Associative:** `merge(merge(A, B), C) === merge(A, merge(B, C))`.
3. **Idempotent:** `merge(A, A) === A` so duplicate packet delivery and reconnect replays are safe.

## 2. Clocks, Reconnect Replay & Memory Bounds

- **Causal ordering:** Pair Lamport/hybrid logical clocks (`HLC`) with deterministic tie-breakers (`actorId` lexicographical order) so concurrent writes never diverge across peers.
- **Bounded tombstones:** Compact deleted-item metadata once all active peers acknowledge a stability frontier, preventing unbounded memory growth on long-lived sessions.
- **Transport decoupling:** Keep CRDT state transitions pure and synchronous; isolate WebSocket/SSE framing, heartbeat, and exponential backoff reconnect in a separate transport adapter.
- **Property tests:** Test randomized message reordering, duplication, partition-and-heal, and concurrent edits to assert identical final snapshots across all simulated replicas.
