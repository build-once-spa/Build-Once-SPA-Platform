import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  checkOpenCodeSingleLoad,
  evaluateHarnessLoadMatrix,
} from '../harnessLoadMatrix.ts';
import { DEFAULT_HARNESS_LOAD_MATRIX } from '../harnessLoadCatalog.ts';

describe('harnessLoadMatrix', () => {
  it('validates canonical bytes, budgets, optional ~/.claude, workspace-only dispositions, and OpenCode single-load', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-matrix-'));
    const homeDir = path.join(base, 'home');
    const workspaceDir = path.join(base, 'ws');
    try {
      const globalBody = '<!-- generated -->\n# Global Adapter\n';
      const cursorBody = '---\nalwaysApply: true\n---\n# Cursor\n';
      const copilotBody = '# Copilot\n';

      for (const rel of ['.config/opencode/AGENTS.md', '.codex/AGENTS.md', '.gemini/GEMINI.md']) {
        fs.mkdirSync(path.dirname(path.join(homeDir, rel)), { recursive: true });
        fs.writeFileSync(path.join(homeDir, rel), globalBody, 'utf8');
      }
      fs.mkdirSync(path.join(workspaceDir, '.cursor/rules'), { recursive: true });
      fs.mkdirSync(path.join(workspaceDir, '.github'), { recursive: true });
      fs.writeFileSync(path.join(workspaceDir, '.cursor/rules/core.mdc'), cursorBody, 'utf8');
      fs.writeFileSync(path.join(workspaceDir, '.github/copilot-instructions.md'), copilotBody, 'utf8');

      assert.equal(DEFAULT_HARNESS_LOAD_MATRIX.length, 6);
      const clean = evaluateHarnessLoadMatrix({
        homeDir,
        workspaceDir,
        canonicalGlobalBytes: globalBody,
        canonicalWorkspaceBytesByHarness: { cursor: cursorBody, copilot: copilotBody },
      });
      assert.equal(clean.ok, true);

      // Duplicate workspace opencode.json bridge fails single-load check
      fs.writeFileSync(path.join(workspaceDir, 'opencode.json'), JSON.stringify({ instructions: ['AGENTS.md'] }), 'utf8');
      const dupCheck = checkOpenCodeSingleLoad(workspaceDir, path.join(homeDir, '.config/opencode/AGENTS.md'));
      assert.equal(dupCheck.ok, false);
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
});
