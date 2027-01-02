import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCliHelpResponse,
  buildCliRegistryOptions,
  getCliFlagString,
  parseCliFlags,
} from '../cliArgs.ts';
import { PUBLISH_CLI_RESPONSE_TYPE } from '../config/cliEnums.ts';
import { REGISTRY_ACCESS } from '../config/registryEnums.ts';

describe('npm-publisher cliArgs', () => {
  it('parses boolean and value flags while ignoring positional tokens', () => {
    const flags = parseCliFlags([
      'ignored',
      '--registry',
      'https://npm.pkg.github.com',
      '--dry-run',
      '--scope',
      '@openclient',
      '--no-provenance',
    ]);

    assert.equal(getCliFlagString(flags, 'registry'), 'https://npm.pkg.github.com');
    assert.equal(getCliFlagString(flags, 'scope'), '@openclient');
    assert.equal(getCliFlagString(flags, 'dry-run'), undefined);
    assert.equal(flags['dry-run'], true);
    assert.equal(flags['no-provenance'], true);
  });

  it('builds registry options with access and provenance overrides', () => {
    const opts = buildCliRegistryOptions({
      registry: 'https://registry.npmjs.org',
      scope: '@openclient',
      tag: 'next',
      'auth-token-env': 'NPM_TOKEN',
      access: 'restricted',
      'no-provenance': true,
    });

    assert.deepEqual(opts, {
      registryUrl: 'https://registry.npmjs.org',
      scope: '@openclient',
      tag: 'next',
      authTokenEnv: 'NPM_TOKEN',
      provenance: 'never',
      access: REGISTRY_ACCESS.RESTRICTED,
    });
  });

  it('builds help and unknown-command envelopes', () => {
    const helpRes = buildCliHelpResponse('help');
    assert.equal(helpRes.ok, true);
    assert.equal(helpRes.body.code, 200);
    assert.equal(helpRes.body.type, PUBLISH_CLI_RESPONSE_TYPE.CLI_HELP);

    const unknownRes = buildCliHelpResponse('unknown-subcommand');
    assert.equal(unknownRes.ok, false);
    assert.equal(unknownRes.body.code, 400);
    assert.equal(unknownRes.body.type, PUBLISH_CLI_RESPONSE_TYPE.UNKNOWN_COMMAND);
  });
});
