import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { auditSpecVsReferenceBudgets, formatSpecBudgetReport } from '../specBudgetAudit.ts';

describe('specBudgetAudit', () => {
  it('passes when modules and skills are within byte and line budgets', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-budget-ok-'));
    try {
      fs.mkdirSync(path.join(tmp, 'modules'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'skills', 'demo-skill'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'modules', 'core-mod.md'), '# Core\n\nShort spec.\n');
      fs.writeFileSync(path.join(tmp, 'skills', 'demo-skill', 'SKILL.md'), '# Demo\n\nChecklist.\n');

      const report = auditSpecVsReferenceBudgets({ rootDir: tmp });
      assert.equal(report.ok, true);
      assert.equal(report.checkedCount, 2);
      assert.ok(formatSpecBudgetReport(report).includes('0 violation(s)'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('flags oversized SKILL.md or module files', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-budget-fail-'));
    try {
      fs.mkdirSync(path.join(tmp, 'skills', 'big-skill'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'skills', 'big-skill', 'SKILL.md'), 'x'.repeat(200));

      const report = auditSpecVsReferenceBudgets({ rootDir: tmp, maxBytes: 100, maxLines: 150 });
      assert.equal(report.ok, false);
      assert.equal(report.violations.length, 1);
      assert.ok(formatSpecBudgetReport(report).includes('OVER'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
