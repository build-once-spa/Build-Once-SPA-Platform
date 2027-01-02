import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { PublishSafetyAuditOptions, PublishSafetyAuditReport, PublishSafetyFinding } from './types.ts';
import {
  FORBIDDEN_OUTREACH_FILENAMES,
  FORBIDDEN_PROMO_CONTENT_PATTERNS,
} from './publishSafetyPatterns.ts';
import { scanPublishSafetyContent } from './publishSafetyScanner.ts';

export { FORBIDDEN_OUTREACH_FILENAMES, FORBIDDEN_PROMO_CONTENT_PATTERNS };

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-docs',
  'dist-legacy',
  'coverage',
  'cdk.out',
  'build',
]);
const BINARY_EXT_RE = /\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|eot|pdf|zip|gz|mp4|webm|wasm)$/i;
const FORBIDDEN_FILE_RE = /(?:^|\/)(?:\.DS_Store|\.env(?:\.(?!example$|template$|sample$)[^/]+)?|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?|[^/]+\.(?:pem|key|p12|pfx))$/i;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.test\.[cm]?[jt]sx?$/i;

const FORBIDDEN_OUTREACH_FILENAME_SET = new Set(
  FORBIDDEN_OUTREACH_FILENAMES.map((name) => name.toLowerCase()),
);

const collectFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const git = spawnSync('git', ['ls-files', '-z'], { cwd: rootDir, encoding: 'utf8' });
  if (git.status === 0 && git.stdout) {
    return git.stdout.split('\0').map((s) => s.trim()).filter((s) => s.length > 0 && fs.existsSync(path.join(rootDir, s)));
  }

  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  };
  walk(rootDir);
  return files.sort();
};

/** Runs deterministic clean-room publish-safety audit (forbidden files, secret tokens, workstation paths, forbidden terms). */
export const runPublishSafetyAudit = (options: PublishSafetyAuditOptions): PublishSafetyAuditReport => {
  const rootDir = path.resolve(options.rootDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    throw new Error(`Publish safety audit root does not exist: ${rootDir}`);
  }

  const strict = Boolean(options.strict);
  const skipDirs = new Set([...DEFAULT_SKIP_DIRS, ...(options.skipDirs ?? [])]);
  const allowlist = new Set((options.allowlistFiles ?? []).map((f) => f.replace(/\\/g, '/')));
  const forbiddenTerms = (options.forbiddenTerms ?? []).map((t) => t.trim()).filter(Boolean);

  const files = collectFiles(rootDir, skipDirs);
  const findings: PublishSafetyFinding[] = [];
  let filesScanned = 0;

  for (const relPath of files) {
    if (allowlist.has(relPath)) continue;
    if (relPath.split('/').some((seg) => skipDirs.has(seg))) continue;
    filesScanned += 1;

    if (FORBIDDEN_FILE_RE.test(relPath)) {
      findings.push({
        file: relPath,
        category: 'forbidden-file',
        severity: 'error',
        message: `Forbidden tracked/sensitive file "${relPath}" must not be published.`,
      });
      continue;
    }

    const baseName = path.posix.basename(relPath.replace(/\\/g, '/')).toLowerCase();
    if (FORBIDDEN_OUTREACH_FILENAME_SET.has(baseName)) {
      findings.push({
        file: relPath,
        category: 'forbidden-file',
        severity: 'error',
        message: `Forbidden outreach/promotional file "${relPath}" must not be published.`,
      });
      continue;
    }

    if (!options.includeTests && TEST_FILE_RE.test(relPath)) continue;
    if (BINARY_EXT_RE.test(relPath)) continue;
    const buf = fs.readFileSync(path.join(rootDir, relPath));
    if (buf.includes(0)) continue;
    scanPublishSafetyContent(relPath, buf.toString('utf8'), forbiddenTerms, findings);
  }

  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const ok = strict ? findings.length === 0 : errorCount === 0;

  return {
    ok,
    strict,
    filesScanned,
    errorCount,
    warningCount,
    findings,
  };
};
