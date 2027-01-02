import type { MetricsSchemaVersion } from './types.ts';

type ArchitectureLayer =
  | 'ui'
  | 'state'
  | 'service'
  | 'data_infra'
  | 'platform'
  | 'contracts'
  | 'domain'
  | 'tooling';

interface LayerFileInput {
  readonly relPath: string;
  readonly owner?: string;
  readonly imports?: readonly string[];
}

interface ClassifiedLayerFile {
  readonly relPath: string;
  readonly layer: ArchitectureLayer;
  readonly owner: string;
}

interface LayerMisclassification {
  readonly relPath: string;
  readonly fromLayer: ArchitectureLayer;
  readonly importedTarget: string;
  readonly targetLayer: ArchitectureLayer;
  readonly reason: string;
}

interface OwnerLayerBreadth {
  readonly owner: string;
  readonly fileCount: number;
  readonly distinctLayers: readonly ArchitectureLayer[];
  readonly breadthScore: number;
}

interface LayerClassificationReport {
  readonly schemaVersion: MetricsSchemaVersion;
  readonly ok: boolean;
  readonly totalFiles: number;
  readonly distinctLayersPresent: readonly ArchitectureLayer[];
  readonly layerCounts: Readonly<Record<ArchitectureLayer, number>>;
  readonly ownerBreadth: readonly OwnerLayerBreadth[];
  readonly misclassifications: readonly LayerMisclassification[];
  readonly files: readonly ClassifiedLayerFile[];
}

const ALL_LAYERS: readonly ArchitectureLayer[] = [
  'ui', 'state', 'service', 'data_infra', 'platform', 'contracts', 'domain', 'tooling',
];

const LAYER_RULES: ReadonlyArray<{ readonly layer: ArchitectureLayer; readonly pattern: RegExp }> = [
  { layer: 'contracts', pattern: /(?:^|\/)(?:contracts|types|schemas)(?:\/|$)|(?:^|\/)types\.ts$/ },
  { layer: 'ui', pattern: /(?:^|\/)(?:ui|components|routes|views|app)(?:\/|$)|(?:Styles|Render)[^/]*\.ts$/ },
  { layer: 'state', pattern: /(?:^|\/)(?:state|store|selectors|budget)(?:\/|$)/ },
  { layer: 'platform', pattern: /(?:^|\/)(?:platform|browser|device|viewerRequest|cloud)(?:\/|$)/ },
  { layer: 'data_infra', pattern: /(?:^|\/)(?:adapters|providers|storage|cache|infra|cdk[^/]*|terraform)(?:\/|$)/ },
  { layer: 'service', pattern: /(?:^|\/)(?:services|controllers|handlers|cli|router|mcp|verify|deploy)(?:\/|$)/ },
  { layer: 'domain', pattern: /(?:^|\/)(?:domain|engine|metrics|gates|lint|rfc|handoff|tracker|context|core|utils|pr|scaffolds|parallel|polyglot|changeset|coverage-gate|validators)(?:\/|$)/ },
];

const FORBIDDEN_LAYER_EDGES: ReadonlyArray<readonly [ArchitectureLayer, ArchitectureLayer, string]> = [
  ['contracts', 'ui', 'contracts layer must not import ui layer'],
  ['contracts', 'platform', 'contracts layer must not import platform layer'],
  ['contracts', 'data_infra', 'contracts layer must not import data_infra layer'],
  ['domain', 'ui', 'domain layer must not import ui layer'],
  ['domain', 'platform', 'domain layer must not depend directly on platform/DOM layer'],
  ['ui', 'data_infra', 'ui layer must not import data_infra directly; route through service/state'],
];

const classifyFileLayer = (relPath: string): ArchitectureLayer => {
  const norm = relPath.replace(/\\/g, '/');
  for (const rule of LAYER_RULES) {
    if (rule.pattern.test(norm)) return rule.layer;
  }
  return 'tooling';
};

/** Classifies files across >=7 architectural layers, computes owner breadth scores, and reports misclassifications. */
export const classifyArchitectureLayers = (
  files: readonly LayerFileInput[],
): LayerClassificationReport => {
  const sorted = [...files].sort((a, b) => a.relPath.localeCompare(b.relPath));
  const counts: Record<ArchitectureLayer, number> = {
    ui: 0, state: 0, service: 0, data_infra: 0, platform: 0, contracts: 0, domain: 0, tooling: 0,
  };

  const ownerMap = new Map<string, { files: number; layers: Set<ArchitectureLayer> }>();
  const classified: ClassifiedLayerFile[] = [];
  const misclassifications: LayerMisclassification[] = [];

  for (const entry of sorted) {
    const layer = classifyFileLayer(entry.relPath);
    const owner = entry.owner ?? 'unassigned';
    counts[layer] += 1;
    classified.push({ relPath: entry.relPath, layer, owner });

    const rec = ownerMap.get(owner) ?? { files: 0, layers: new Set<ArchitectureLayer>() };
    rec.files += 1;
    rec.layers.add(layer);
    ownerMap.set(owner, rec);

    for (const imp of entry.imports ?? []) {
      const targetLayer = classifyFileLayer(imp);
      const hit = FORBIDDEN_LAYER_EDGES.find(([f, t]) => f === layer && t === targetLayer);
      if (hit) {
        misclassifications.push({
          relPath: entry.relPath,
          fromLayer: layer,
          importedTarget: imp,
          targetLayer,
          reason: hit[2],
        });
      }
    }
  }

  const ownerBreadth: OwnerLayerBreadth[] = [...ownerMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([owner, rec]) => {
      const distinctLayers = [...rec.layers].sort();
      return {
        owner,
        fileCount: rec.files,
        distinctLayers,
        breadthScore: Number((distinctLayers.length / 7).toFixed(2)),
      };
    });

  return {
    schemaVersion: '1.0',
    ok: misclassifications.length === 0,
    totalFiles: classified.length,
    distinctLayersPresent: ALL_LAYERS.filter((k) => counts[k] > 0).sort(),
    layerCounts: counts,
    ownerBreadth,
    misclassifications,
    files: classified,
  };
};
