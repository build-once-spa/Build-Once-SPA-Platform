import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import type { CliContext, SpaFramework } from '#create-app/types';

const INTERACTIVE_FRAMEWORKS = new Set<SpaFramework>(['react', 'vue', 'zero-dep']);

const isFramework = (value: string): value is SpaFramework => {
  return [...INTERACTIVE_FRAMEWORKS].some((entry) => entry === value);
};

/** Prompts for `--framework` only when running interactively in a TTY. */
export const promptFrameworkIfTty = async (context: CliContext): Promise<SpaFramework | undefined> => {
  const tty = context.isTty ?? Boolean(process.stdin.isTTY);
  if (!tty) return undefined;

  if (context.promptAnswer) {
    const answer = (await context.promptAnswer('Framework (react | vue | zero-dep): ')).trim();
    return isFramework(answer) ? answer : undefined;
  }

  const rl = readline.createInterface({ input, output });
  try {
    const answer = (await rl.question('Framework (react | vue | zero-dep): ')).trim();
    return isFramework(answer) ? answer : undefined;
  } finally {
    rl.close();
  }
};

/** Returns human-readable CLI usage text. */
export const formatHelpText = (): string => {
  return [
    'Usage: create-build-once-spa <dir> [options]',
    '',
    'Options:',
    '  --framework <react|vue|zero-dep>   Target SPA framework',
    '  --bundler <vite|webpack|tsc-esm>   Bundler mode',
    '  --deploy <firebase|github-pages|cloudflare|aws-cdk|none>',
    '  --governance <minimal|strict>      Governance strictness (default: strict)',
    '  --agentic <none|base>              Opt-in agentic context config',
    '  --preset <id>                      Living template preset id',
    '  --name <pkgName>                   Override package.json name',
    '  --dry-run                          Preview planned files without writing',
    '  --check-sync                       Verify target directory matches deterministic output',
    '  --sync-templates                   Sync all 3 living templates under <dir>',
    '  --install                          Run npm install after scaffolding',
    '  --json                             Emit structured JSON output',
    '  -h, --help                         Show help',
    '  -v, --version                      Show package version',
  ].join('\n');
};
