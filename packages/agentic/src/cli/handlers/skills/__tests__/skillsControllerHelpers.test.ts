import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSkillsReply,
  formatExposeReport,
  getSkillFlag,
  parseSkillsCsv,
} from '../skillsControllerHelpers.ts';

describe('skillsControllerHelpers', () => {
  it('parses CSV flags and builds standardized CLI responses', () => {
    assert.equal(getSkillFlag({ scope: ' project ' }, 'scope'), 'project');
    assert.deepEqual(parseSkillsCsv('a, b ,'), ['a', 'b']);

    const reply = buildSkillsReply(false, true, 200, 0, 'OK', 'done', { count: 1 }, 'raw');
    assert.equal(reply.rawText, 'raw');
    assert.equal(
      formatExposeReport(
        {
          ok: true,
          dryRun: true,
          check: false,
          targets: [],
        },
        true,
      ),
      '',
    );
  });
});
