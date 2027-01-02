import { computeCondensationDepth, countReachable } from './topoGraphMetrics.ts';
import type { TopoGraphMetrics } from './types.ts';

interface TarjanState {
  index: number;
  readonly indices: Map<string, number>;
  readonly lowlinks: Map<string, number>;
  readonly onStack: Set<string>;
  readonly stack: string[];
  readonly sccs: string[][];
}

const strongConnect = (node: string, adj: ReadonlyMap<string, readonly string[]>, state: TarjanState): void => {
  state.indices.set(node, state.index);
  state.lowlinks.set(node, state.index);
  state.index += 1;
  state.stack.push(node);
  state.onStack.add(node);

  for (const dep of adj.get(node) ?? []) {
    const depIdx = state.indices.get(dep);
    if (depIdx === undefined) {
      strongConnect(dep, adj, state);
      const curLow = state.lowlinks.get(node) ?? 0;
      const depLow = state.lowlinks.get(dep) ?? 0;
      if (depLow < curLow) state.lowlinks.set(node, depLow);
    } else if (state.onStack.has(dep)) {
      const curLow = state.lowlinks.get(node) ?? 0;
      if (depIdx < curLow) state.lowlinks.set(node, depIdx);
    }
  }

  if (state.lowlinks.get(node) !== state.indices.get(node)) return;

  const component: string[] = [];
  while (state.stack.length > 0) {
    const w = state.stack.pop();
    if (w === undefined) break;
    state.onStack.delete(w);
    component.push(w);
    if (w === node) break;
  }
  state.sccs.push(component.sort());
};

const findAllTarjanSccs = (nodes: readonly string[], adj: ReadonlyMap<string, readonly string[]>): string[][] => {
  const state: TarjanState = {
    index: 0,
    indices: new Map(),
    lowlinks: new Map(),
    onStack: new Set(),
    stack: [],
    sccs: [],
  };

  for (const node of [...nodes].sort()) {
    if (!state.indices.has(node)) strongConnect(node, adj, state);
  }
  return state.sccs;
};

/** Computes Tarjan SCC cycles, Kahn condensation depth, average transitive reach, and isolated node counts. */
export const summarizeGraphMetrics = (
  nodes: readonly string[],
  adj: ReadonlyMap<string, readonly string[]>,
): TopoGraphMetrics => {
  const sortedNodes = [...nodes].sort();
  const sccs = findAllTarjanSccs(sortedNodes, adj);
  const cycles = sccs
    .filter((comp) => comp.length > 1 || (comp[0] !== undefined && (adj.get(comp[0]) ?? []).includes(comp[0])))
    .sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? ''));

  const edgeCount = sortedNodes.reduce((sum, n) => sum + (adj.get(n)?.length ?? 0), 0);
  const inCount = new Map<string, number>(sortedNodes.map((n) => [n, 0]));

  for (const n of sortedNodes) {
    for (const dep of adj.get(n) ?? []) inCount.set(dep, (inCount.get(dep) ?? 0) + 1);
  }

  const isolatedCount = sortedNodes.filter(
    (n) => (adj.get(n)?.length ?? 0) === 0 && (inCount.get(n) ?? 0) === 0,
  ).length;
  const totalReach = sortedNodes.reduce((sum, n) => sum + countReachable(n, adj), 0);
  const avgReach = sortedNodes.length === 0 ? 0 : Number((totalReach / sortedNodes.length).toFixed(2));

  return {
    nodeCount: sortedNodes.length,
    edgeCount,
    sccCount: cycles.length,
    cycles,
    maxDepth: computeCondensationDepth(sccs, adj),
    avgReach,
    isolatedCount,
  };
};
