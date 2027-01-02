import { spawn } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import type {
  CiCommandRequest,
  CiCommandResult,
  CiCommandRunner,
  KubeconformRunnerOptions,
  KubeconformValidationResult,
} from './types.ts';

/** Default Kubernetes JSON schema version validated by `kubeconform`. */
export const DEFAULT_KUBERNETES_VERSION = '1.31.0';

/** Default CRDs-catalog schema template covering Gateway API `HTTPRoute` and core CRDs. */
export const DEFAULT_GATEWAY_API_SCHEMA_LOCATION =
  'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json';

/** Builds strict `kubeconform` CLI arguments including Gateway API CRD schema locations. */
export const buildKubeconformArgs = (options: KubeconformRunnerOptions): readonly string[] => {
  const strict = options.strict ?? true;
  const ignoreMissingSchemas = options.ignoreMissingSchemas ?? false;
  const summary = options.summary ?? true;
  const kubernetesVersion = options.kubernetesVersion ?? DEFAULT_KUBERNETES_VERSION;
  const schemaLocations = options.schemaLocations ?? [DEFAULT_GATEWAY_API_SCHEMA_LOCATION];

  const args: string[] = [];

  if (strict) {
    args.push('-strict');
  }

  args.push(`-ignore-missing-schemas=${String(ignoreMissingSchemas)}`);
  args.push('-kubernetes-version', kubernetesVersion);
  args.push('-schema-location', 'default');

  for (const location of schemaLocations) {
    args.push('-schema-location', location);
  }

  if (summary) {
    args.push('-summary');
  }

  args.push(options.manifestPath);
  return args;
};

/** Default Node.js `child_process.spawn` command runner for CI tooling. */
export const createNodeCommandRunner = (): CiCommandRunner => async (
  request: CiCommandRequest,
): Promise<CiCommandResult> =>
  new Promise((resolve, reject) => {
    const child = spawn(request.command, [...request.args], {
      cwd: request.cwd,
      stdio: [STDIO_MODE.PIPE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk: Buffer | string) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk: Buffer | string) => {
      stderr += String(chunk);
    });
    child.on('error', reject);

    child.on('close', (code) => {
      resolve({
        exitCode: code ?? 1,
        stdout,
        stderr,
      });
    });

    if (request.stdin !== undefined) {
      child.stdin.write(request.stdin);
    }
    child.stdin.end();
  });

/** Runs `kubeconform` in strict mode against compiled core K8s + Gateway API manifests. */
export const runKubeconform = async (
  options: KubeconformRunnerOptions,
): Promise<KubeconformValidationResult> => {
  const runner = options.runner ?? createNodeCommandRunner();
  const schemaLocations = options.schemaLocations ?? [DEFAULT_GATEWAY_API_SCHEMA_LOCATION];
  const args = buildKubeconformArgs({ ...options, schemaLocations });

  const result = await runner({
    command: 'kubeconform',
    args,
  });

  return {
    valid: result.exitCode === 0,
    exitCode: result.exitCode,
    command: 'kubeconform',
    args,
    stdout: result.stdout,
    stderr: result.stderr,
    schemaLocations,
  };
};
