import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const PACKAGES_DIR = path.join(REPO_ROOT, 'packages');

function readPackageImports(pkgDir: string): Record<string, unknown> {
  const pkgPath = path.join(PACKAGES_DIR, pkgDir, 'package.json');
  const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
  const rawImports = Reflect.get(parsed, 'imports');
  if (typeof rawImports !== 'object' || rawImports === null || Array.isArray(rawImports)) return {};
  return { ...rawImports };
}

describe('Published Package #imports Types Boundary (#365)', () => {
  it('maps every package.json #imports types condition to ./dist/*.d.ts instead of ./src/*.ts', () => {
    const dirs = fs.readdirSync(PACKAGES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    for (const dir of dirs) {
      const importsMap = readPackageImports(dir);
      for (const [subpath, target] of Object.entries(importsMap)) {
        if (typeof target !== 'object' || target === null || Array.isArray(target)) continue;
        const typesTarget = Reflect.get(target, 'types');
        if (typeof typesTarget !== 'string') continue;
        assert.match(typesTarget, /^\.\/dist\/.*\.d\.ts$/, `packages/${dir} ${subpath} types must target ./dist/*.d.ts, got ${typesTarget}`);
      }
    }
  });

  it('typechecks a clean external consumer with esModuleInterop: false and skipLibCheck: true', () => {
    const consumerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-consumer-types-'));
    try {
      const scopeDir = path.join(consumerDir, 'node_modules', '@build-once-spa');
      fs.mkdirSync(scopeDir, { recursive: true });
      fs.symlinkSync(path.join(REPO_ROOT, 'node_modules', 'typescript'), path.join(consumerDir, 'node_modules', 'typescript'));

      for (const dir of fs.readdirSync(PACKAGES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
        const rawPkg: unknown = JSON.parse(fs.readFileSync(path.join(PACKAGES_DIR, dir, 'package.json'), 'utf8'));
        const pkgName = typeof rawPkg === 'object' && rawPkg !== null ? Reflect.get(rawPkg, 'name') : null;
        if (typeof pkgName !== 'string' || !pkgName.startsWith('@build-once-spa/')) continue;
        fs.symlinkSync(path.join(PACKAGES_DIR, dir), path.join(scopeDir, pkgName.slice('@build-once-spa/'.length)));
      }

      fs.writeFileSync(path.join(consumerDir, 'package.json'), JSON.stringify({
        name: 'consumer-smoke',
        private: true,
        type: 'module',
      }));
      fs.writeFileSync(path.join(consumerDir, 'tsconfig.json'), JSON.stringify({
        compilerOptions: {
          target: 'ES2024',
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          strict: true,
          esModuleInterop: false,
          skipLibCheck: true,
          noEmit: true,
        },
        include: ['consumer.ts'],
      }));
      fs.writeFileSync(path.join(consumerDir, 'consumer.ts'), [
        "import type { EnvTier } from '@build-once-spa/contracts/env';",
        "import type { EventBus } from '@build-once-spa/contracts/events';",
        "import type { LoggerLike } from '@build-once-spa/contracts/logging';",
        "import type { PluginRegistry } from '@build-once-spa/contracts/plugins';",
        "import type { ReactiveStore, Signal } from '@build-once-spa/contracts/state';",
        "import type { TelemetryEnvelope } from '@build-once-spa/contracts/telemetry';",
        "import { clamp } from '@build-once-spa/math/scalar';",
        "import { directionalDistance } from '@build-once-spa/math/geometry';",
        "import { computeVirtualWindowRange } from '@build-once-spa/math/scroll';",
        "import { ucb1Score } from '@build-once-spa/math/stats';",
        "import { createContinuousQuantizer } from '@build-once-spa/math/quantize';",
        "import { defineGovernanceConfig } from '@build-once-spa/governance';",
        "import { checkContext, defineAgenticConfig } from '@build-once-spa/agentic';",
        "import { buildDeployPlan } from '@build-once-spa/deploy-cli';",
        "import { buildPublishPlan } from '@build-once-spa/npm-publisher';",
        "import { resolveBasePath } from '@build-once-spa/runtime-base-path';",
        "import { createViteRuntimeBootstrapScript } from '@build-once-spa/vite';",
        'export type ContractChecks = [EnvTier, EventBus, LoggerLike, PluginRegistry, ReactiveStore<unknown>, Signal<string>, TelemetryEnvelope];',
        'export const check = [',
        '  clamp,',
        '  directionalDistance,',
        '  computeVirtualWindowRange,',
        '  ucb1Score,',
        '  createContinuousQuantizer,',
        '  defineGovernanceConfig,',
        '  checkContext,',
        '  defineAgenticConfig,',
        '  buildDeployPlan,',
        '  buildPublishPlan,',
        '  resolveBasePath,',
        '  createViteRuntimeBootstrapScript,',
        '];',
        '',
      ].join('\n'));

      const tscBin = path.join(REPO_ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
      execFileSync(process.execPath, [tscBin, '-p', path.join(consumerDir, 'tsconfig.json')], { stdio: 'pipe' });
    } finally {
      fs.rmSync(consumerDir, { recursive: true, force: true });
    }
  });
});
