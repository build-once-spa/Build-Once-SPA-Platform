import fs from 'node:fs';
import path from 'node:path';
import { findChromeExecutable, renderMarkdownToPdf } from '@build-once-spa/docs-tooling/pdf';
import { DEFAULT_PDF_LIMITS, resolveChromeCandidates } from './config/defaults.ts';

const resolveInputFiles = (rootDir: string, rawArgs: readonly string[]): string[] => {
  const explicit = rawArgs.filter((arg) => !arg.startsWith('--'));
  if (explicit.length > 0) {
    return explicit.map((rel) => path.resolve(rootDir, rel)).filter((p) => fs.existsSync(p));
  }

  return ['README.md', 'DEMO.md', 'CODEBASE_TOUR.md']
    .map((rel) => path.join(rootDir, rel))
    .filter((p) => fs.existsSync(p));
};

const runCli = (argv: readonly string[]): number => {
  const rootDir = process.cwd();
  const outDir = path.join(rootDir, 'dist-docs');
  const inputs = resolveInputFiles(rootDir, argv);

  if (inputs.length === 0) {
    console.log('[docs:pdf] No matching Markdown files found; skipped.');
    return 0;
  }

  const chromePath = findChromeExecutable(resolveChromeCandidates());
  if (!chromePath) {
    console.log('[docs:pdf] Headless Chrome/Chromium unavailable; skipping optional PDF export.');
    return 0;
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const inputPath of inputs) {
    const stat = fs.statSync(inputPath);
    if (stat.size > DEFAULT_PDF_LIMITS.maxSourceBytes) {
      console.log(`[docs:pdf] Skipped ${path.basename(inputPath)} (${Math.round(stat.size / 1024)} KB exceeds cost/size guard).`);
      continue;
    }

    const baseName = path.basename(inputPath, path.extname(inputPath));
    const pdfPath = path.join(outDir, `${baseName}.pdf`);
    try {
      const res = renderMarkdownToPdf(inputPath, pdfPath, {
        chromePath,
        timeoutMs: DEFAULT_PDF_LIMITS.timeoutMs,
        maxSourceBytes: DEFAULT_PDF_LIMITS.maxSourceBytes,
      });
      console.log(`[docs:pdf] ${path.relative(rootDir, res.outputPath)} (${Math.round(res.bytes / 1024)} KB in ${res.durationMs}ms)`);
    } catch (err) {
      console.error(`[docs:pdf] Failed rendering ${path.basename(inputPath)}: ${err instanceof Error ? err.message : String(err)}`);
      return 1;
    }
  }

  return 0;
};

process.exitCode = runCli(process.argv.slice(2));
