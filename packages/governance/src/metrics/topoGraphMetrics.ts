/** Computes longest path depth on the SCC condensation DAG using Kahn's algorithm. */
export const computeCondensationDepth = (sccs: readonly (readonly string[])[], adj: ReadonlyMap<string, readonly string[]>): number => {
  if (sccs.length === 0) return 0;

  const compOf = new Map<string, number>();
  for (let i = 0; i < sccs.length; i += 1) {
    for (const node of sccs[i] ?? []) compOf.set(node, i);
  }

  const dagEdges = sccs.map(() => new Set<number>());
  const inDegree = new Array<number>(sccs.length).fill(0);

  for (let i = 0; i < sccs.length; i += 1) {
    for (const node of sccs[i] ?? []) {
      for (const dep of adj.get(node) ?? []) {
        const targetComp = compOf.get(dep);
        if (targetComp === undefined || targetComp === i) continue;

        const targets = dagEdges[i];
        if (targets && !targets.has(targetComp)) {
          targets.add(targetComp);
          inDegree[targetComp] = (inDegree[targetComp] ?? 0) + 1;
        }
      }
    }
  }

  const depth = new Array<number>(sccs.length).fill(0);
  const queue = sccs.map((_, i) => i).filter((i) => (inDegree[i] ?? 0) === 0);
  let maxDepth = 0;

  while (queue.length > 0) {
    const u = queue.shift();
    if (u === undefined) break;

    const uDepth = depth[u] ?? 0;
    if (uDepth > maxDepth) maxDepth = uDepth;

    for (const v of dagEdges[u] ?? []) {
      if (uDepth + 1 > (depth[v] ?? 0)) depth[v] = uDepth + 1;
      const nextIn = (inDegree[v] ?? 1) - 1;
      inDegree[v] = nextIn;
      if (nextIn === 0) queue.push(v);
    }
  }
  return maxDepth;
};

/** Counts distinct nodes reachable from `start` via BFS, excluding `start` itself. */
export const countReachable = (start: string, adj: ReadonlyMap<string, readonly string[]>): number => {
  const visited = new Set<string>([start]);
  const queue = [start];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === undefined) break;
    for (const next of adj.get(cur) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited.size - 1;
};
