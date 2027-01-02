import { SPA_BUNDLER } from '#create-app/config';
import type {
  AgenticMode,
  DeployTarget,
  GovernanceMode,
  LivingTemplatePresetId,
  ScaffoldOptions,
  SpaBundler,
  SpaFramework,
} from '#create-app/types';

interface ParsedCliArgs {
  readonly help: boolean;
  readonly version: boolean;
  readonly dryRun: boolean;
  readonly json: boolean;
  readonly checkSync: boolean;
  readonly syncTemplates: boolean;
  readonly install: boolean;
  readonly targetDir?: string;
  readonly options: ScaffoldOptions;
}

const FRAMEWORKS = new Set<SpaFramework>(['react', 'vue', 'zero-dep']);
const BUNDLERS = new Set<SpaBundler>([SPA_BUNDLER.VITE, SPA_BUNDLER.WEBPACK, SPA_BUNDLER.TSC_ESM]);
const DEPLOYS = new Set<DeployTarget>([
  'firebase',
  'github-pages',
  'cloudflare',
  'aws-cdk',
  'none',
]);
const GOVERNANCES = new Set<GovernanceMode>(['minimal', 'strict']);
const AGENTICS = new Set<AgenticMode>(['none', 'base']);
const PRESETS = new Set<LivingTemplatePresetId>([
  'template-spa-react',
  'template-spa-vue',
  'template-spa-zero-dep',
]);

const isOneOf = <T extends string>(value: string, valid: Set<T>): value is T => {
  return [...valid].some((entry) => entry === value);
};

const readFlagValue = (argv: readonly string[], index: number, flag: string): string => {
  const next = argv[index + 1];
  if (!next || next.startsWith('-')) {
    throw new Error(`Flag ${flag} requires a value.`);
  }
  return next;
};

/** Parses CLI arguments into validated flags and scaffold options. */
export const parseCliArgs = (argv: readonly string[]): ParsedCliArgs => {
  let help = false;
  let version = false;
  let dryRun = false;
  let json = false;

  let checkSync = false;
  let syncTemplates = false;
  let install = false;

  let targetDir: string | undefined;
  let appName: string | undefined;
  let framework: SpaFramework | undefined;
  let bundler: SpaBundler | undefined;

  let deploy: DeployTarget | undefined;
  let governance: GovernanceMode | undefined;
  let agentic: AgenticMode | undefined;
  let preset: LivingTemplatePresetId | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === '--help' || arg === '-h') help = true;
    else if (arg === '--version' || arg === '-v') version = true;
    else if (arg === '--dry-run') dryRun = true;
    else if (arg === '--json') json = true;
    else if (arg === '--check-sync') checkSync = true;
    else if (arg === '--sync-templates') syncTemplates = true;
    else if (arg === '--install') install = true;
    else if (arg === '--name') {
      appName = readFlagValue(argv, i, arg);
      i += 1;
    }
    else if (arg === '--framework') {
      const val = readFlagValue(argv, i, arg);
      i += 1;
      if (!isOneOf(val, FRAMEWORKS)) throw new Error(`Invalid --framework "${val}".`);
      framework = val;
    } else if (arg === '--bundler') {
      const val = readFlagValue(argv, i, arg);
      i += 1;
      if (!isOneOf(val, BUNDLERS)) throw new Error(`Invalid --bundler "${val}".`);
      bundler = val;
    } else if (arg === '--deploy') {
      const val = readFlagValue(argv, i, arg);
      i += 1;
      if (!isOneOf(val, DEPLOYS)) throw new Error(`Invalid --deploy "${val}".`);
      deploy = val;
    } else if (arg === '--governance') {
      const val = readFlagValue(argv, i, arg);
      i += 1;
      if (!isOneOf(val, GOVERNANCES)) throw new Error(`Invalid --governance "${val}".`);
      governance = val;
    } else if (arg === '--agentic') {
      const val = readFlagValue(argv, i, arg);
      i += 1;
      if (!isOneOf(val, AGENTICS)) throw new Error(`Invalid --agentic "${val}".`);
      agentic = val;
    } else if (arg === '--preset') {
      const val = readFlagValue(argv, i, arg);
      i += 1;
      if (!isOneOf(val, PRESETS)) throw new Error(`Invalid --preset "${val}".`);
      preset = val;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    } else if (!targetDir) {
      targetDir = arg;
    } else {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
  }

  return {
    help,
    version,
    dryRun,
    json,
    checkSync,
    syncTemplates,
    install,
    ...(targetDir ? { targetDir } : {}),
    options: {
      ...(appName ? { appName } : {}),
      ...(framework ? { framework } : {}),
      ...(bundler ? { bundler } : {}),
      ...(deploy ? { deploy } : {}),
      ...(governance ? { governance } : {}),
      ...(agentic ? { agentic } : {}),
      ...(preset ? { preset } : {}),
    },
  };
};
