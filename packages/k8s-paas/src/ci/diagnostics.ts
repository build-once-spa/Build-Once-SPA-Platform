import { createNodeCommandRunner } from './kubeconformRunner.ts';
import type {
  DiagnosticCollectionOptions,
  DiagnosticSection,
  K8sFailureDiagnostics,
} from './types.ts';

type DiagnosticProbe = {
  readonly title: string;
  readonly args: readonly string[];
};

const buildProbes = (namespace: string, context?: string): readonly DiagnosticProbe[] => {
  const ctxArgs = context ? ['--context', context] : [];

  return [
    {
      title: 'Pods',
      args: [
        ...ctxArgs,
        'get',
        'pods',
        '-n',
        namespace,
        '-o',
        'wide',
      ],
    },
    {
      title: 'Events',
      args: [
        ...ctxArgs,
        'get',
        'events',
        '-n',
        namespace,
        '--sort-by=.lastTimestamp',
      ],
    },
    {
      title: 'HTTPRoutes',
      args: [
        ...ctxArgs,
        'get',
        'httproute',
        '-n',
        namespace,
        '-o',
        'yaml',
      ],
    },
    {
      title: 'Workloads & Services',
      args: [
        ...ctxArgs,
        'get',
        'deployment,service,networkpolicy',
        '-n',
        namespace,
        '-o',
        'wide',
      ],
    },
  ];
};

/** Formats collected `kubectl` diagnostic sections into a single CI-friendly log block. */
export const formatK8sDiagnosticsReport = (
  namespace: string,
  sections: readonly DiagnosticSection[],
  collectedAt: string,
): string => {
  const header = `=== Kubernetes E2E Failure Diagnostics (namespace=${namespace}, collectedAt=${collectedAt}) ===`;
  const body = sections.map((section) => [
    `--- ${section.title} (exit=${section.exitCode}) ---`,
    `$ ${section.command}`,
    section.output.trim() || '(no output)',
  ].join('\n'));

  return [header, ...body].join('\n\n');
};

/** Collects pods, events, `HTTPRoute`, and workload/service status dumps on E2E failure. */
export const collectK8sFailureDiagnostics = async (
  options: DiagnosticCollectionOptions,
): Promise<K8sFailureDiagnostics> => {
  const runner = options.runner ?? createNodeCommandRunner();
  const date = options.now instanceof Date
    ? options.now
    : options.now !== undefined
      ? new Date(options.now)
      : new Date();
  const collectedAt = Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();

  const probes = buildProbes(options.namespace, options.context);
  const sections: DiagnosticSection[] = [];

  for (const probe of probes) {
    const result = await runner({
      command: 'kubectl',
      args: probe.args,
    });
    const combinedOutput = [result.stdout.trim(), result.stderr.trim()]
      .filter((chunk) => chunk.length > 0)
      .join('\n');

    sections.push({
      title: probe.title,
      command: `kubectl ${probe.args.join(' ')}`,
      exitCode: result.exitCode,
      output: combinedOutput,
    });
  }

  return {
    namespace: options.namespace,
    collectedAt,
    sections,
    formatted: formatK8sDiagnosticsReport(options.namespace, sections, collectedAt),
  };
};
