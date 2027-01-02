import {
  AGENTIC_MODE,
  DEPLOY_TARGET,
  GOVERNANCE_MODE,
  LIVING_TEMPLATE_PRESET_ID,
  SPA_BUNDLER,
  SPA_FRAMEWORK,
} from '#create-app/config';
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

interface MutableCliState {
  help: boolean;
  version: boolean;
  dryRun: boolean;
  json: boolean;
  checkSync: boolean;
  syncTemplates: boolean;
  install: boolean;
  targetDir?: string;
  appName?: string;
  framework?: SpaFramework;
  bundler?: SpaBundler;
  deploy?: DeployTarget;
  governance?: GovernanceMode;
  agentic?: AgenticMode;
  preset?: LivingTemplatePresetId;
}

const BOOLEAN_FLAG_HANDLERS: ReadonlyMap<string, (state: MutableCliState) => void> = new Map([
  ['--help', (s) => { s.help = true; }],
  ['-h', (s) => { s.help = true; }],
  ['--version', (s) => { s.version = true; }],
  ['-v', (s) => { s.version = true; }],
  ['--dry-run', (s) => { s.dryRun = true; }],
  ['--json', (s) => { s.json = true; }],
  ['--check-sync', (s) => { s.checkSync = true; }],
  ['--sync-templates', (s) => { s.syncTemplates = true; }],
  ['--install', (s) => { s.install = true; }],
]);

const isOneOf = <T extends string>(value: string, valid: readonly T[]): value is T => {
  return valid.some((entry) => entry === value);
};

const makeEnumFlagSetter = <T extends string>(
  flag: string,
  domain: Readonly<Record<string, T>>,
  assign: (state: MutableCliState, value: T) => void,
): ((state: MutableCliState, value: string) => void) => {
  const allowed = Object.values(domain);
  return (state, value) => {
    if (!isOneOf(value, allowed)) {
      throw new Error(`Invalid ${flag} "${value}".`);
    }
    assign(state, value);
  };
};

const VALUE_FLAG_HANDLERS: ReadonlyMap<string, (state: MutableCliState, value: string) => void> = new Map([
  ['--name', (s, v) => { s.appName = v; }],
  ['--framework', makeEnumFlagSetter('--framework', SPA_FRAMEWORK, (s, v) => { s.framework = v; })],
  ['--bundler', makeEnumFlagSetter('--bundler', SPA_BUNDLER, (s, v) => { s.bundler = v; })],
  ['--deploy', makeEnumFlagSetter('--deploy', DEPLOY_TARGET, (s, v) => { s.deploy = v; })],
  ['--governance', makeEnumFlagSetter('--governance', GOVERNANCE_MODE, (s, v) => { s.governance = v; })],
  ['--agentic', makeEnumFlagSetter('--agentic', AGENTIC_MODE, (s, v) => { s.agentic = v; })],
  ['--preset', makeEnumFlagSetter('--preset', LIVING_TEMPLATE_PRESET_ID, (s, v) => { s.preset = v; })],
]);

const readFlagValue = (argv: readonly string[], index: number, flag: string): string => {
  const next = argv[index + 1];
  if (!next || next.startsWith('-')) {
    throw new Error(`Flag ${flag} requires a value.`);
  }
  return next;
};

/** Parses CLI arguments into validated flags and scaffold options. */
export const parseCliArgs = (argv: readonly string[]): ParsedCliArgs => {
  const state: MutableCliState = {
    help: false,
    version: false,
    dryRun: false,
    json: false,
    checkSync: false,
    syncTemplates: false,
    install: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    const boolHandler = BOOLEAN_FLAG_HANDLERS.get(arg);
    if (boolHandler) {
      boolHandler(state);
      continue;
    }

    const valueHandler = VALUE_FLAG_HANDLERS.get(arg);
    if (valueHandler) {
      valueHandler(state, readFlagValue(argv, i, arg));
      i += 1;
      continue;
    }

    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    }
    if (!state.targetDir) {
      state.targetDir = arg;
      continue;
    }
    throw new Error(`Unexpected positional argument: ${arg}`);
  }

  return {
    help: state.help,
    version: state.version,
    dryRun: state.dryRun,
    json: state.json,
    checkSync: state.checkSync,
    syncTemplates: state.syncTemplates,
    install: state.install,
    ...(state.targetDir ? { targetDir: state.targetDir } : {}),
    options: {
      ...(state.appName ? { appName: state.appName } : {}),
      ...(state.framework ? { framework: state.framework } : {}),
      ...(state.bundler ? { bundler: state.bundler } : {}),
      ...(state.deploy ? { deploy: state.deploy } : {}),
      ...(state.governance ? { governance: state.governance } : {}),
      ...(state.agentic ? { agentic: state.agentic } : {}),
      ...(state.preset ? { preset: state.preset } : {}),
    },
  };
};
