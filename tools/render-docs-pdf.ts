import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { DEFAULT_PDF_LIMITS, resolveChromeCandidates } from './config/defaults.ts';

function findChromeBinary(candidates: ReadonlyArray<string>): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;

    if (candidate.startsWith('/') && fs.existsSync(candidate)) {
      return candidate;
    }

    const probe = spawnSync('which', [candidate], { encoding: 'utf8' });
    if (probe.status === 0 && probe.stdout.trim()) {
      return probe.stdout.trim();
    }
  }

  return null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMarkdownHtml(title: string, markdown: string): string {
  const escapedBody = escapeHtml(markdown);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: letter; margin: 0.6in; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; line-height: 1.5; font-size: 11px; }
    pre { white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
  </style>
</head>
<body><pre>${escapedBody}</pre></body>
</html>`;
}

function resolveInputFiles(rootDir: string, rawArgs: readonly string[]): string[] {
  const explicit = rawArgs.filter((arg) => !arg.startsWith('--'));
  if (explicit.length > 0) {
    return explicit.map((rel) => path.resolve(rootDir, rel)).filter((p) => fs.existsSync(p));
  }

  const defaults = ['README.md', 'DEMO.md', 'CODEBASE_TOUR.md'];
  return defaults.map((rel) => path.join(rootDir, rel)).filter((p) => fs.existsSync(p));
}

function runCli(argv: readonly string[]): number {
  const rootDir = process.cwd();
  const outDir = path.join(rootDir, 'dist-docs');
  const inputs = resolveInputFiles(rootDir, argv);

  if (inputs.length === 0) {
    console.log('[docs:pdf] No matching Markdown files found; skipped.');
    return 0;
  }

  const chrome = findChromeBinary(resolveChromeCandidates());
  if (!chrome) {
    console.log('[docs:pdf] Headless Chrome/Chromium unavailable; skipping optional PDF export.');
    return 0;
  }

  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclient-docs-pdf-'));

  try {
    for (const inputPath of inputs) {
      const stat = fs.statSync(inputPath);
      if (stat.size > DEFAULT_PDF_LIMITS.maxSourceBytes) {
        console.log(`[docs:pdf] Skipped ${path.basename(inputPath)} (${Math.round(stat.size / 1024)} KB exceeds cost/size guard).`);
        continue;
      }

      const startMs = Date.now();
      const baseName = path.basename(inputPath, path.extname(inputPath));
      const htmlPath = path.join(tmpDir, `${baseName}.html`);
      const pdfPath = path.join(outDir, `${baseName}.pdf`);
      const content = fs.readFileSync(inputPath, 'utf8');

      fs.writeFileSync(htmlPath, renderMarkdownHtml(baseName, content), 'utf8');
      const result = spawnSync(
        chrome,
        ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`],
        { timeout: DEFAULT_PDF_LIMITS.timeoutMs, encoding: 'utf8' },
      );

      if (result.status !== 0 || !fs.existsSync(pdfPath)) {
        console.error(`[docs:pdf] Failed rendering ${path.basename(inputPath)}: ${result.stderr}`);
        return 1;
      }

      const pdfKb = Math.round(fs.statSync(pdfPath).size / 1024);
      console.log(`[docs:pdf] ${path.relative(rootDir, pdfPath)} (${pdfKb} KB in ${Date.now() - startMs}ms)`);
    }

    return 0;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

process.exitCode = runCli(process.argv.slice(2));
