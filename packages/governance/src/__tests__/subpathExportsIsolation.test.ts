import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '../..');
const SRC_ROOT = path.join(PKG_ROOT, 'src');

const LIGHTWEIGHT_SUBPATHS = ['config', 'context', 'handoff', 'parallel', 'tracker'] as const;
const ALL_SUBPATHS = [...LIGHTWEIGHT_SUBPATHS, 'lint', 'changeset', 'validators'] as const;

function resolveLocalTarget(fromFile: string, specifier: string): string | null {
  if (specifier.startsWith('#')) {
    const slash = specifier.indexOf('/');
    if (slash === -1) return null;
    const candidate = path.join(SRC_ROOT, specifier.slice(1, slash), specifier.slice(slash + 1));
    return fs.existsSync(candidate) ? candidate : null;
  }
  if (!specifier.startsWith('.')) return null;
  const candidate = path.resolve(path.dirname(fromFile), specifier);
  return fs.existsSync(candidate) ? candidate : null;
}

function collectRuntimeSpecifiers(filePath: string): string[] {
  const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
  const out: string[] = [];

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const clause = stmt.importClause;
      if (clause?.isTypeOnly) continue;
      if (clause && !clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        if (clause.namedBindings.elements.every((el) => el.isTypeOnly)) continue;
      }
      out.push(stmt.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(stmt) && !stmt.isTypeOnly && stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
      if (stmt.exportClause && ts.isNamedExports(stmt.exportClause) && stmt.exportClause.elements.every((el) => el.isTypeOnly)) {
        continue;
      }
      out.push(stmt.moduleSpecifier.text);
    }
  }
  return out;
}

function collectRuntimeClosure(entryFile: string): { files: string[]; externalPackages: string[] } {
  const visited = new Set<string>();
  const external = new Set<string>();
  const queue = [entryFile];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur || visited.has(cur)) continue;
    visited.add(cur);

    for (const spec of collectRuntimeSpecifiers(cur)) {
      const resolved = resolveLocalTarget(cur, spec);
      if (resolved) queue.push(resolved);
      else external.add(spec);
    }
  }

  return {
    files: [...visited].map((f) => path.relative(SRC_ROOT, f).replace(/\\/g, '/')),
    externalPackages: [...external].sort(),
  };
}

function measureSubprocessLoad(specifier: string): {
  extraModules: readonly string[];
  hasTsPackage: boolean;
} {
  const script = [
    "import { createRequire } from 'node:module';",
    'const baseline = new Set(process.moduleLoadList);',
    `await import(${JSON.stringify(specifier)});`,
    'const extra = process.moduleLoadList.filter((m) => !baseline.has(m));',
    'const req = createRequire(import.meta.url);',
    "const hasTsPackage = Object.keys(req.cache).some((k) => k.includes('/typescript/')) || extra.some((m) => m.includes('node_modules/typescript'));",
    'console.log(JSON.stringify({ extraModules: extra, hasTsPackage }));',
  ].join('\n');

  const stdout = execFileSync(
    process.execPath,
    ['--conditions=@openclient/source', '--input-type=module', '-e', script],
    { cwd: PKG_ROOT, encoding: 'utf8' },
  );
  const parsed: unknown = JSON.parse(stdout.trim());
  const extraRaw = typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'extraModules') : undefined;
  const hasTsRaw = typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'hasTsPackage') : undefined;

  return {
    extraModules: Array.isArray(extraRaw) ? extraRaw.filter((x): x is string => typeof x === 'string') : [],
    hasTsPackage: hasTsRaw === true,
  };
}

describe('subpath exports & AST linter decoupling (#445)', () => {
  it('exposes all 8 granular subpath exports in package.json', () => {
    const raw: unknown = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
    const exportsMap = typeof raw === 'object' && raw !== null ? Reflect.get(raw, 'exports') : undefined;
    assert.ok(typeof exportsMap === 'object' && exportsMap !== null);

    for (const sub of ALL_SUBPATHS) {
      const entry = Reflect.get(exportsMap, `./${sub}`);
      assert.ok(typeof entry === 'object' && entry !== null, `Missing export ./${sub}`);
      assert.equal(Reflect.get(entry, '@openclient/source'), `./src/${sub}/index.ts`);
      assert.equal(Reflect.get(entry, 'import'), `./dist/${sub}/index.js`);
      assert.equal(Reflect.get(entry, 'types'), `./dist/${sub}/index.d.ts`);
    }
  });

  it('keeps lightweight subpaths free of runtime typescript and lint/rfcLint imports', () => {
    for (const sub of LIGHTWEIGHT_SUBPATHS) {
      const closure = collectRuntimeClosure(path.join(SRC_ROOT, sub, 'index.ts'));
      assert.equal(
        closure.externalPackages.includes('typescript'),
        false,
        `${sub} must not import typescript at runtime`,
      );
      assert.equal(
        closure.files.some((f) => f.startsWith('lint/')),
        false,
        `${sub} must not pull in lint/*: ${closure.files.filter((f) => f.startsWith('lint/')).join(', ')}`,
      );
    }
  });

  it('loads strictly fewer runtime modules on /config and /parallel than root without typescript', () => {
    const rootLoad = measureSubprocessLoad('@build-once-spa/governance');
    const configLoad = measureSubprocessLoad('@build-once-spa/governance/config');
    const parallelLoad = measureSubprocessLoad('@build-once-spa/governance/parallel');

    assert.equal(configLoad.hasTsPackage, false);
    assert.equal(parallelLoad.hasTsPackage, false);
    assert.ok(
      configLoad.extraModules.length < rootLoad.extraModules.length,
      `Expected /config (${configLoad.extraModules.length}) < root (${rootLoad.extraModules.length})`,
    );
    assert.ok(
      parallelLoad.extraModules.length < rootLoad.extraModules.length,
      `Expected /parallel (${parallelLoad.extraModules.length}) < root (${rootLoad.extraModules.length})`,
    );
    assert.equal(configLoad.extraModules.some((m) => m.includes('crypto')), false);
    assert.equal(configLoad.extraModules.some((m) => m.includes('child_process')), false);
  });
});
