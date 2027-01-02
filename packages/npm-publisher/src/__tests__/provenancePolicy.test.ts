import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseProvenanceMode,
  resolveEntryProvenance,
  resolveRegistryProvenance,
  shouldEmitProvenanceForEntry,
} from '../provenancePolicy.ts';
import { createRegistryConfig } from '../registryConfig.ts';

describe('npm-publisher provenancePolicy', () => {
  it('requires public npmjs host, public access, and OIDC credentials for auto provenance', () => {
    assert.equal(
      resolveRegistryProvenance({
        mode: 'auto',
        registryUrl: 'https://registry.npmjs.org/',
        access: 'public',
        env: {},
      }),
      false,
    );
    assert.equal(
      resolveRegistryProvenance({
        mode: 'auto',
        registryUrl: 'https://registry.npmjs.com/',
        access: 'public',
        env: { NPM_ID_TOKEN: 'oidc-jwt' },
      }),
      true,
    );
    assert.equal(
      resolveRegistryProvenance({
        mode: 'auto',
        registryUrl: 'http://127.0.0.1:4873/',
        access: 'public',
        env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example' },
      }),
      false,
    );
  });

  it('normalizes provenance modes and resolves auto mode for public OIDC vs private/dry-run', () => {
    assert.equal(parseProvenanceMode(undefined), 'auto');
    assert.equal(parseProvenanceMode(true), 'always');
    assert.equal(parseProvenanceMode(false), 'never');
    assert.equal(parseProvenanceMode('auto'), 'auto');
    assert.equal(parseProvenanceMode('always'), 'always');
    assert.equal(parseProvenanceMode('never'), 'never');

    assert.equal(
      resolveRegistryProvenance({
        mode: 'auto',
        registryUrl: 'https://registry.npmjs.org/',
        access: 'public',
        env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example' },
      }),
      true,
    );
    assert.equal(
      resolveRegistryProvenance({
        mode: 'auto',
        registryUrl: 'https://npm.pkg.github.com/',
        access: 'public',
        env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example' },
      }),
      false,
    );
    assert.equal(
      resolveRegistryProvenance({
        mode: 'auto',
        registryUrl: 'https://registry.npmjs.org/',
        access: 'restricted',
        env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example' },
      }),
      false,
    );
  });

  it('honors CLI mode, dry-run suppression in auto mode, and per-package publishConfig.provenance overrides', () => {
    const autoOidc = createRegistryConfig({
      registryUrl: 'https://registry.npmjs.org/',
      access: 'public',
      env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example' },
    });
    assert.equal(autoOidc.provenanceMode, 'auto');
    assert.equal(autoOidc.provenance, true);
    assert.equal(resolveEntryProvenance({ registry: autoOidc, dryRun: false }), true);
    assert.equal(resolveEntryProvenance({ registry: autoOidc, dryRun: true }), false);
    assert.equal(
      resolveEntryProvenance({
        registry: autoOidc,
        manifest: { publishConfig: { provenance: false } },
        dryRun: false,
      }),
      false,
    );

    const autoPrivate = createRegistryConfig({
      registryUrl: 'http://127.0.0.1:4873/',
      env: {},
    });
    assert.equal(resolveEntryProvenance({ registry: autoPrivate, dryRun: false }), false);
    assert.equal(
      resolveEntryProvenance({
        registry: autoPrivate,
        manifest: { publishConfig: { provenance: true } },
        dryRun: false,
      }),
      true,
    );

    const forcedNever = createRegistryConfig({
      registryUrl: 'https://registry.npmjs.org/',
      provenance: false,
      env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example' },
    });
    assert.equal(forcedNever.provenanceMode, 'never');
    assert.equal(
      resolveEntryProvenance({
        registry: forcedNever,
        manifest: { publishConfig: { provenance: true } },
        dryRun: false,
      }),
      false,
    );

    const forcedAlways = createRegistryConfig({
      registryUrl: 'https://registry.internal.example/npm',
      provenance: true,
    });
    assert.equal(resolveEntryProvenance({ registry: forcedAlways, dryRun: true }), true);
    assert.equal(
      resolveEntryProvenance({
        registry: forcedAlways,
        manifest: { publishConfig: { provenance: false } },
        dryRun: false,
      }),
      false,
    );
    assert.equal(shouldEmitProvenanceForEntry(autoOidc, true, true), false);
    assert.equal(shouldEmitProvenanceForEntry(autoOidc, true, false), true);
    assert.equal(shouldEmitProvenanceForEntry(forcedAlways, true, true), true);
    assert.equal(shouldEmitProvenanceForEntry(forcedNever, true, false), false);
  });
});
