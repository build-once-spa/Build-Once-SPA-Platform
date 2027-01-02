interface MutableCliState {
  subcommand?: string;
  readonly roots: string[];
  readonly commands: string[];
  readonly distDirs: string[];
  pack: boolean;
  extended: boolean;
  before?: string;
  after?: string;
  jsonOut?: string;
  jsonStdout: boolean;
  mdOut?: string;
}

/** Parsed CLI arguments for `metrics <capture|diff>`. */
export interface ParsedMetricsCliArgs {
  readonly subcommand?: string;
  readonly roots: readonly string[];
  readonly commands: readonly string[];
  readonly distDirs: readonly string[];
  readonly pack: boolean;
  readonly extended: boolean;
  readonly before?: string;
  readonly after?: string;
  readonly jsonOut?: string;
  readonly jsonStdout: boolean;
  readonly mdOut?: string;
  readonly error?: string;
}

const VALUE_ONLY_FLAGS = new Set([
  '--root',
  '--repo',
  '--cmd',
  '--dist-dir',
  '--before',
  '--after',
]);

const applyValueFlag = (state: MutableCliState, tok: string, val: string): void => {
  if (tok === '--root' || tok === '--repo') state.roots.push(val);
  else if (tok === '--cmd') state.commands.push(val);
  else if (tok === '--dist-dir') state.distDirs.push(val);
  else if (tok === '--before') state.before = val;
  else if (tok === '--after') state.after = val;
};

/** Parses raw `metrics <capture|diff>` CLI arguments while preserving repeated `--repo` and `--cmd` flags. */
export const parseMetricsCliArgs = (rawArgs: readonly string[]): ParsedMetricsCliArgs => {
  const state: MutableCliState = {
    roots: [],
    commands: [],
    distDirs: [],
    pack: false,
    extended: false,
    jsonStdout: false,
  };

  for (let i = 0; i < rawArgs.length; i += 1) {
    const tok = rawArgs[i] ?? '';
    if (!tok.startsWith('--') && state.subcommand === undefined) {
      state.subcommand = tok;
      continue;
    }
    if (tok === '--pack') {
      state.pack = true;
      continue;
    }

    if (tok === '--extended') {
      state.extended = true;
      continue;
    }

    if (VALUE_ONLY_FLAGS.has(tok)) {
      const val = rawArgs[i + 1];
      if (!val || val.startsWith('--')) return { ...state, error: `Flag ${tok} requires a value.` };
      i += 1;
      applyValueFlag(state, tok, val);
      continue;
    }

    if (tok === '--json' || tok === '--md') {
      const next = rawArgs[i + 1];
      const hasVal = next !== undefined && !next.startsWith('--');
      if (hasVal) i += 1;
      if (tok === '--json') { if (hasVal) state.jsonOut = next; else state.jsonStdout = true; }
      else if (hasVal) state.mdOut = next;
      continue;
    }
    return { ...state, error: `Unknown flag or argument "${tok}".` };
  }

  return state;
};
