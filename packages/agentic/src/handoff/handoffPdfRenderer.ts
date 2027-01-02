import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import type { HandoffPdfRenderer } from './types/ledger.ts';

const resolveMdToPdfScript = (explicitPath?: string): string | null => {
  const home = os.homedir();
  const candidates = [
    ...(explicitPath ? [explicitPath] : []),
    path.join(home, '.gemini', 'config', 'skills', 'markdown-to-pdf-docs', 'scripts', 'md_to_pdf.py'),
    path.join(home, '.config', 'agents', 'skills', 'markdown-to-pdf-docs', 'scripts', 'md_to_pdf.py'),
    fileURLToPath(new URL('../../../docs-tooling/skills/markdown-to-pdf-docs/scripts/md_to_pdf.py', import.meta.url)),
  ];

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
};

/** Creates a PDF renderer invoking `python3 -B md_to_pdf.py <md> <pdf>`. */
export const createDefaultHandoffPdfRenderer = (explicitScript?: string): HandoffPdfRenderer => {
  return (markdownPath, pdfPath) => {
    const script = resolveMdToPdfScript(explicitScript);
    if (!script) {
      return { ok: false, error: 'md_to_pdf.py not found (pass --no-pdf or --pdf-script).' };
    }

    try {
      execFileSync('python3', ['-B', script, markdownPath, pdfPath], {
        encoding: 'utf8',
        stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
      });
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  };
};
