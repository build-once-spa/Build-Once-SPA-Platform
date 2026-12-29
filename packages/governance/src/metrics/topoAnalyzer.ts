import type * as TsModule from 'typescript';
import { extractModuleTopoGraphs } from './topoGraphBuilder.ts';
import { summarizeGraphMetrics } from './topoTarjan.ts';
import type {
  AnalyzeTopologyOptions,
  TopoGraphMetrics,
  TopologicalAnalysisReport,
} from './types.ts';

const TOPO_ANALYZER_SCHEMA_VERSION = '1.0' as const;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isValidGraphMetrics = (value: unknown): value is TopoGraphMetrics => {
  if (!isRecord(value)) return false;
  return (
    typeof value['nodeCount'] === 'number' &&
    typeof value['edgeCount'] === 'number' &&
    typeof value['sccCount'] === 'number' &&
    Array.isArray(value['cycles']) &&
    typeof value['maxDepth'] === 'number' &&
    typeof value['avgReach'] === 'number' &&
    typeof value['isolatedCount'] === 'number'
  );
};

const validateTopologicalReport = (value: unknown): value is TopologicalAnalysisReport => {
  if (!isRecord(value)) return false;
  return (
    value['schemaVersion'] === TOPO_ANALYZER_SCHEMA_VERSION &&
    typeof value['scope'] === 'string' &&
    typeof value['undeclaredBarrelCount'] === 'number' &&
    Array.isArray(value['undeclaredBarrels']) &&
    typeof value['barrelImportCount'] === 'number' &&
    typeof value['phantomEdgeCount'] === 'number' &&
    isValidGraphMetrics(value['runtime']) &&
    isValidGraphMetrics(value['full'])
  );
};

/** Runs runtime-only vs. full topological sort, Tarjan SCC cycle detection, and phantom-edge analysis. */
export const analyzeRepoTopology = (
  ts: typeof TsModule,
  options: AnalyzeTopologyOptions,
): TopologicalAnalysisReport => {
  const scope = options.targetSubdir ?? 'packages';
  const graphs = extractModuleTopoGraphs(
    ts,
    options.rootDir,
    scope,
    options.skipDirs,
    Boolean(options.includeTests),
  );

  const report: TopologicalAnalysisReport = {
    schemaVersion: TOPO_ANALYZER_SCHEMA_VERSION,
    scope,
    undeclaredBarrelCount: graphs.undeclaredBarrels.length,
    undeclaredBarrels: graphs.undeclaredBarrels,
    barrelImportCount: graphs.barrelImportCount,
    phantomEdgeCount: graphs.phantomEdgeCount,
    runtime: summarizeGraphMetrics(graphs.nodes, graphs.runtimeAdj),
    full: summarizeGraphMetrics(graphs.nodes, graphs.fullAdj),
  };

  if (!validateTopologicalReport(report)) {
    throw new Error('Generated topological analysis report failed schema validation.');
  }

  return report;
};
