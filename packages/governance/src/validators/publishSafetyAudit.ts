import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { PublishSafetyAuditOptions, PublishSafetyAuditReport, PublishSafetyFinding } from './types.ts';
import {
  FORBIDDEN_OUTREACH_FILENAMES,
  FORBIDDEN_PROMO_CONTENT_PATTERNS,
} from './publishSafetyPatterns.ts';

export { FORBIDDEN_OUTREACH_FILENAMES, FORBIDDEN_PROMO_CONTENT_PATTERNS };

const DEFAULT_SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-docs', 'dist-legacy', 'coverage', 'cdk.out', 'build']);
const BINARY_EXT_RE = /\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|eot|pdf|zip|gz|mp4|webm|wasm)$/i;
const FORBIDDEN_FILE_RE = /(?:^|\/)(?:\.DS_Store|\.env(?:\.(?!example$|template$|sample$)[^/]+)?|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?|[^/]+\.(?:pem|key|p12|pfx))$/i;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.test\.[cm]?[jt]sx?$/i;

const SECRET_PATTERNS: ReadonlyArray<{ readonly label: string; readonly re: RegExp }> = [
  { label: 'GitHub classic token', re: new RegExp(`${['gh', '[pousr]_'].join('')}[A-Za-z0-9_]{20,}`) },
  { label: 'GitHub fine-grained PAT', re: new RegExp(`${['github', '_pat_'].join('')}[A-Za-z0-9_]{20,}`) },
  { label: 'AWS access key ID', re: new RegExp(`${['AK', 'IA'].join('')}[0-9A-Z]{16}`) },
  { label: 'Private key material', re: new RegExp(`-----${['BEGIN', '(?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY'].join(' ')}-----`) },
  { label: 'Slack token', re: new RegExp(`${['xo', 'x[baprs]-'].join('')}[A-Za-z0-9-]{10,}`) },
];

const WORKSTATION_PATH_RE = new RegExp(`(?:^|[\\s"'=(\`,])(?:${['/Us', 'ers/'].join('')}[A-Za-z0-9._-]+/|${['C:\\\\Us', 'ers\\\\'].join('')}[A-Za-z0-9._-]+\\\\|${['/ho', 'me/'].join('')}[A-Za-z0-9._-]+/)`);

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

const scanFileContent = (
  relPath: string,
  text: string,
  forbiddenTerms: readonly string[],
  findings: PublishSafetyFinding[],
): void => {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (line.includes('publish-safety-allow') || line.includes('rfc-allow')) continue;

    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(line)) {
        findings.push({ file: relPath, line: i + 1, category: 'secret-pattern', severity: 'error', message: `Potential ${pat.label} detected.` });
      }
    }

    if (WORKSTATION_PATH_RE.test(line)) {
      findings.push({ file: relPath, line: i + 1, category: 'workstation-path', severity: 'error', message: 'Hardcoded local workstation path detected.' });
    }

    const lower = line.toLowerCase();
    for (const pattern of FORBIDDEN_PROMO_CONTENT_PATTERNS) {
      if (lower.includes(pattern.toLowerCase())) {
        findings.push({
          file: relPath,
          line: i + 1,
          category: 'forbidden-term',
          severity: 'error',
          message: `Forbidden promotional/outreach content "${pattern}" detected.`,
        });
      }
    }

    for (const term of forbiddenTerms) {
      if (term && lower.includes(term.toLowerCase())) {
        findings.push({ file: relPath, line: i + 1, category: 'forbidden-term', severity: 'error', message: `Configured forbidden term "${term}" detected.` });
      }
    }
  }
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
      findings.push({ file: relPath, category: 'forbidden-file', severity: 'error', message: `Forbidden tracked/sensitive file "${relPath}" must not be published.` });
      continue;
    }

    const baseName = path.posix.basename(relPath.replace(/\\/g, '/')).toLowerCase();
    if (FORBIDDEN_OUTREACH_FILENAME_SET.has(baseName)) {
      findings.push({ file: relPath, category: 'forbidden-file', severity: 'error', message: `Forbidden outreach/promotional file "${relPath}" must not be published.` });
      continue;
    }

    if (!options.includeTests && TEST_FILE_RE.test(relPath)) continue;
    if (BINARY_EXT_RE.test(relPath)) continue;
    const buf = fs.readFileSync(path.join(rootDir, relPath));
    if (buf.includes(0)) continue;
    scanFileContent(relPath, buf.toString('utf8'), forbiddenTerms, findings);
  }

  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const ok = strict ? findings.length === 0 : errorCount === 0;

  return { ok, strict, filesScanned, errorCount, warningCount, findings };
};
