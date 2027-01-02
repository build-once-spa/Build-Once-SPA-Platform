import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { PUBLISH_CLI_COMMAND, PUBLISH_CLI_RESPONSE_TYPE } from './config/cliEnums.ts';
import { REGISTRY_ACCESS } from './config/registryEnums.ts';
import { parseProvenanceMode } from './provenancePolicy.ts';
import type { CreateRegistryConfigOptions } from './types.ts';

/** Parses `--key [value]` CLI flags into a flat dictionary. */
export const parseCliFlags = (argv: ReadonlyArray<string>): Record<string, string | boolean> => {
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }
  return flags;
};

/** Returns a string CLI flag value when present, otherwise `undefined`. */
export const getCliFlagString = (
  flags: Record<string, string | boolean>,
  key: string,
): string | undefined => (typeof flags[key] === 'string' ? flags[key] : undefined);

/** Builds registry configuration options from parsed CLI flags. */
export const buildCliRegistryOptions = (
  flags: Record<string, string | boolean>,
): CreateRegistryConfigOptions => {
  const registryUrl = getCliFlagString(flags, 'registry');
  const scope = getCliFlagString(flags, 'scope');
  const tag = getCliFlagString(flags, 'tag');
  const authTokenEnv = getCliFlagString(flags, 'auth-token-env');

  const provenanceRaw = flags['no-provenance'] ? false : flags['provenance'];
  const provenance = provenanceRaw !== undefined ? parseProvenanceMode(provenanceRaw) : undefined;

  return {
    ...(registryUrl !== undefined ? { registryUrl } : {}),
    ...(scope !== undefined ? { scope } : {}),
    ...(tag !== undefined ? { tag } : {}),
    ...(authTokenEnv !== undefined ? { authTokenEnv } : {}),
    ...(provenance !== undefined ? { provenance } : {}),
    access:
      getCliFlagString(flags, 'access') === REGISTRY_ACCESS.RESTRICTED
        ? REGISTRY_ACCESS.RESTRICTED
        : REGISTRY_ACCESS.PUBLIC,
  };
};

/** Builds the CLI usage or unknown-command response envelope. */
export const buildCliHelpResponse = (command: string): {
  readonly ok: boolean;
  readonly rawText: string;
  readonly body: {
    readonly code: number;
    readonly type: typeof PUBLISH_CLI_RESPONSE_TYPE.CLI_HELP | typeof PUBLISH_CLI_RESPONSE_TYPE.UNKNOWN_COMMAND;
    readonly message: string;
  };
} => {
  const isHelp = command === PUBLISH_CLI_COMMAND.HELP || command === PUBLISH_CLI_COMMAND.HELP_FLAG;
  const helpText = [
    'Usage: build-once-spa-publish <plan|publish|boundary-lint|render-npmrc|api-diff|check-semver> [options]',
    'Options: --packages-dir <dir> --registry <url> --scope <@scope> --tag <tag> --profile <release|prerelease> --channel <dev|stg|prd> --prerelease-id <id> --force-latest --require-signature --access <public|restricted> --auth-token-env <ENV> --provenance [auto|true|false] --no-provenance --dry-run --skip-registry-check --boundary-lint --cache <dir> --before <dts> --after <dts> --base-version <semver> --proposed-version <semver> --waiver <reason> --fail-on-breaking',
  ].join('\n');

  return {
    ok: isHelp,
    rawText: helpText,
    body: {
      code: isHelp ? HTTP_STATUS.OK : HTTP_STATUS.BAD_REQUEST,
      type: isHelp ? PUBLISH_CLI_RESPONSE_TYPE.CLI_HELP : PUBLISH_CLI_RESPONSE_TYPE.UNKNOWN_COMMAND,
      message: isHelp ? 'CLI usage' : `Unknown command: ${command}`,
    },
  };
};
