/** Supported output schema version for deterministic governance metrics reports. */
export type MetricsSchemaVersion = '1.0' | '1.1';

/** Options controlling topological graph extraction and SCC analysis. */
export interface AnalyzeTopologyOptions {
  readonly rootDir: string;
  readonly targetSubdir?: string;
  readonly skipDirs?: readonly string[];
  readonly includeTests?: boolean;
}

/** Aggregated Tarjan SCC, Kahn depth, and reachability metrics for one dependency view. */
export interface TopoGraphMetrics {
  readonly nodeCount: number;
  readonly edgeCount: number;
  readonly sccCount: number;
  readonly cycles: readonly (readonly string[])[];
  readonly maxDepth: number;
  readonly avgReach: number;
  readonly isolatedCount: number;
}

/** Extracted runtime and full (runtime + type) adjacency graphs plus barrel diagnostics. */
export interface ExtractedTopoGraphs {
  readonly nodes: readonly string[];
  readonly runtimeAdj: ReadonlyMap<string, readonly string[]>;
  readonly fullAdj: ReadonlyMap<string, readonly string[]>;
  readonly undeclaredBarrels: readonly string[];
  readonly barrelImportCount: number;
  readonly phantomEdgeCount: number;
}

/** Deterministic, schema-validated topological sort, Tarjan SCC, and phantom-edge report. */
export interface TopologicalAnalysisReport {
  readonly schemaVersion: MetricsSchemaVersion;
  readonly scope: string;
  readonly undeclaredBarrelCount: number;
  readonly undeclaredBarrels: readonly string[];
  readonly barrelImportCount: number;
  readonly phantomEdgeCount: number;
  readonly runtime: TopoGraphMetrics;
  readonly full: TopoGraphMetrics;
}
