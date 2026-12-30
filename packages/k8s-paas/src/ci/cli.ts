import { pathToFileURL } from 'node:url';
import { collectK8sFailureDiagnostics } from './diagnostics.ts';
import { writeCiManifestFixtures } from './fixtureEmitter.ts';
import { runKubeconform } from './kubeconformRunner.ts';
import type { CiCommandRunner } from './types.ts';

export type ParsedCiCliCommand =
  | { readonly subcommand: 'emit'; readonly outDir: string; readonly prNumber?: number; readonly slug?: string; readonly ttlSeconds?: number }
  | { readonly subcommand: 'validate'; readonly manifestPath: string; readonly kubernetesVersion?: string }
  | { readonly subcommand: 'diagnostics'; readonly namespace: string; readonly context?: string };

const readFlag = (args: readonly string[], flag: string): string | undefined => {
  const index = args.indexOf(flag);
  if (index === -1 || index + 1 >= args.length) return undefined;
  return args[index + 1];
};

/** Parses CLI arguments for the `k8s-paas` CI helper (`emit`, `validate`, `diagnostics`). */
export const parseCiCliArgs = (argv: readonly string[]): ParsedCiCliCommand => {
  const [subcommand, ...rest] = argv;

  if (subcommand === 'emit') {
    const outDir = readFlag(rest, '--out');
    if (!outDir) throw new Error('Missing required --out <dir> flag for emit subcommand.');

    const prRaw = readFlag(rest, '--pr');
    const ttlRaw = readFlag(rest, '--ttl');
    const slug = readFlag(rest, '--slug');
    return {
      subcommand: 'emit',
      outDir,
      ...(prRaw !== undefined ? { prNumber: Number(prRaw) } : {}),
      ...(ttlRaw !== undefined ? { ttlSeconds: Number(ttlRaw) } : {}),
      ...(slug !== undefined ? { slug } : {}),
    };
  }

  if (subcommand === 'validate') {
    const manifestPath = readFlag(rest, '--manifest');
    if (!manifestPath) throw new Error('Missing required --manifest <path> flag for validate subcommand.');
    const kubernetesVersion = readFlag(rest, '--k8s-version');
    return {
      subcommand: 'validate',
      manifestPath,
      ...(kubernetesVersion !== undefined ? { kubernetesVersion } : {}),
    };
  }

  if (subcommand === 'diagnostics') {
    const namespace = readFlag(rest, '--namespace');
    if (!namespace) throw new Error('Missing required --namespace <ns> flag for diagnostics subcommand.');
    const context = readFlag(rest, '--context');
    return {
      subcommand: 'diagnostics',
      namespace,
      ...(context !== undefined ? { context } : {}),
    };
  }

  throw new Error(`Unknown CI subcommand "${subcommand ?? ''}". Expected emit, validate, or diagnostics.`);
};

/** Executes the `k8s-paas` CI CLI and returns a process exit code. */
export const runCiCli = async (
  argv: readonly string[],
  runner?: CiCommandRunner,
  writeLine: (line: string) => void = (line) => console.log(line),
): Promise<number> => {
  const parsed = parseCiCliArgs(argv);

  if (parsed.subcommand === 'emit') {
    const written = await writeCiManifestFixtures(parsed.outDir, {
      ...(parsed.prNumber !== undefined ? { prNumber: parsed.prNumber } : {}),
      ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
      ...(parsed.ttlSeconds !== undefined ? { ttlSeconds: parsed.ttlSeconds } : {}),
    });
    writeLine(`Emitted ${written.bundle.resourceCount} resources to ${written.combinedPath}`);
    return 0;
  }

  if (parsed.subcommand === 'validate') {
    const result = await runKubeconform({
      manifestPath: parsed.manifestPath,
      ...(parsed.kubernetesVersion !== undefined ? { kubernetesVersion: parsed.kubernetesVersion } : {}),
      ...(runner ? { runner } : {}),
    });
    if (result.stdout.trim()) writeLine(result.stdout.trim());
    if (result.stderr.trim()) writeLine(result.stderr.trim());
    return result.valid ? 0 : result.exitCode;
  }

  const report = await collectK8sFailureDiagnostics({
    namespace: parsed.namespace,
    ...(parsed.context !== undefined ? { context: parsed.context } : {}),
    ...(runner ? { runner } : {}),
  });
  writeLine(report.formatted);
  return 0;
};

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  runCiCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err: unknown) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    });
}
