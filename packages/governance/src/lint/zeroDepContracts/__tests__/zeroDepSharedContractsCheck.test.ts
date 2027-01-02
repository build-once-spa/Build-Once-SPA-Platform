import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkZeroDepSharedContracts } from '../zeroDepSharedContractsCheck.ts';

const withTempWorkspace = async (fn: (rootDir: string) => Promise<void> | void): Promise<void> => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-zero-dep-contracts-'));
  try {
    await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const writeContractPkg = (
  rootDir: string,
  pkgDirName: string,
  pkgJson: Readonly<Record<string, unknown>>,
  files: Readonly<Record<string, string>>,
): void => {
  const pkgRoot = path.join(rootDir, 'packages', pkgDirName);
  fs.mkdirSync(pkgRoot, { recursive: true });
  fs.writeFileSync(path.join(pkgRoot, 'package.json'), JSON.stringify(pkgJson, null, 2));
  for (const [relFile, content] of Object.entries(files)) {
    const full = path.join(pkgRoot, relFile);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
};

const VALID_PKG_JSON = {
  name: '@openclient/contracts',
  sideEffects: false,
  keywords: ['contracts'],
  exports: { '.': './src/index.ts', './tokens': './src/tokens.ts' },
  dependencies: {},
};

describe('checkZeroDepSharedContracts', () => {
  it('passes a valid Wave-0 pure-type and as-const package', async () => {
    await withTempWorkspace((rootDir) => {
      writeContractPkg(rootDir, 'contracts', VALID_PKG_JSON, {
        'src/tokens.ts': `export const TOKEN_KINDS = ['alpha', 'beta'] as const;\nexport type TokenKind = (typeof TOKEN_KINDS)[number];\n`,
        'src/index.ts': `import type { IncomingMessage } from 'node:http';\nimport { TOKEN_KINDS, type TokenKind } from './tokens.ts';\nexport interface ContractEnvelope { readonly kind: TokenKind; readonly msg?: IncomingMessage; }\nexport { TOKEN_KINDS };\n`,
        'src/__tests__/tokens.test.ts': `import assert from 'node:assert/strict';\nclass TestHelper {}\nassert.ok(TestHelper);\n`,
      });

      const res = checkZeroDepSharedContracts(ts, rootDir, { mode: 'enforce', contractPackages: [] });
      assert.equal(res.packagesChecked, 1);
      assert.deepEqual(res.violations, []);
      assert.deepEqual(res.warnings, []);
    });
  });

  it('flags non-empty dependencies, missing/true sideEffects, and wildcard "./*" exports', async () => {
    await withTempWorkspace((rootDir) => {
      writeContractPkg(
        rootDir,
        'bad-manifest',
        {
          name: '@openclient/bad-manifest',
          sideEffects: true,
          keywords: ['data-types'],
          exports: { './*': './src/*.ts' },
          dependencies: { lodash: '^4.17.21' },
        },
        { 'src/index.ts': 'export type Id = string;\n' },
      );

      const res = checkZeroDepSharedContracts(ts, rootDir, {
        mode: 'enforce',
        contractPackages: ['@openclient/bad-manifest'],
      });
      assert.equal(res.packagesChecked, 1);
      assert.ok(res.violations.some((v) => v.includes('zero runtime dependencies')));
      assert.ok(res.violations.some((v) => v.includes('"sideEffects": false')));
      assert.ok(res.violations.some((v) => v.includes('wildcard exports (./*)')));
    });
  });

  it('flags node:* imports, external runtime imports, DOM globals, runtime classes, and top-level calls', async () => {
    await withTempWorkspace((rootDir) => {
      writeContractPkg(rootDir, 'bad-ast', VALID_PKG_JSON, {
        'src/index.ts': [
          `import fs from 'node:fs';`,
          `import { S3Client } from '@aws-sdk/client-s3';`,
          `export class BadContract {}`,
          `export const el = document.createElement('div');`,
          `export type Win = typeof window;`,
          `export type DomRef = HTMLElement | CustomElementRegistry;`,
          `export const nav = navigator;`,
          `export const client = new S3Client({});`,
          `export const exists = fs.existsSync('.');`,
        ].join('\n'),
      });

      const res = checkZeroDepSharedContracts(ts, rootDir, { mode: 'enforce', contractPackages: [] });
      assert.ok(res.violations.some((v) => v.includes('non-type import "node:fs"')));
      assert.ok(res.violations.some((v) => v.includes('non-type import "@aws-sdk/client-s3"')));
      assert.ok(res.violations.some((v) => v.includes('runtime class declaration')));
      assert.ok(res.violations.some((v) => v.includes('DOM/WebIDL global "document"')));
      assert.ok(res.violations.some((v) => v.includes('DOM/WebIDL global "window"')));
      assert.ok(res.violations.some((v) => v.includes('DOM/WebIDL global "HTMLElement"')));
      assert.ok(res.violations.some((v) => v.includes('DOM/WebIDL global "CustomElementRegistry"')));
      assert.ok(res.violations.some((v) => v.includes('DOM/WebIDL global "navigator"')));
      assert.ok(res.violations.some((v) => v.includes('top-level call/constructor')));
    });
  });

  it('supports mode off, warn (default in runRfcLint), and enforce with contractPackages globs', async () => {
    await withTempWorkspace(async (rootDir) => {
      writeContractPkg(
        rootDir,
        'wave0-types',
        {
          name: '@openclient/wave0-types',
          sideEffects: false,
          exports: { '.': './src/index.ts' },
          dependencies: {},
        },
        { 'src/index.ts': `import path from 'node:path';\nexport const p = path;\n` },
      );

      const offRes = checkZeroDepSharedContracts(ts, rootDir, { mode: 'off', contractPackages: ['@openclient/*'] });
      assert.equal(offRes.packagesChecked, 0);
      assert.deepEqual(offRes.warnings, []);
      assert.deepEqual(offRes.violations, []);

      const warnRes = await runRfcLint({
        rootDir,
        zeroDepSharedContracts: { mode: 'warn', contractPackages: ['@openclient/*'] },
      });
      assert.equal(warnRes.ok, true);
      assert.ok((warnRes.warnings ?? []).some((w) => w.includes('non-type import "node:path"')));

      const enforceRes = await runRfcLint({
        rootDir,
        zeroDepSharedContracts: { mode: 'enforce', contractPackages: ['@openclient/*'] },
      });
      assert.equal(enforceRes.ok, false);
      assert.ok(enforceRes.violations.some((v) => v.includes('non-type import "node:path"')));
    });
  });
});
