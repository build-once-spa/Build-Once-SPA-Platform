import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkClosedWorldEnums } from '../closedWorldEnumsCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-dispatch-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('checkClosedWorldEnums (Check 4: loose-string dispatch chain)', () => {
  it('flags if/else-if chains comparing the same identifier against >= 3 raw string literals', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/player' }),
        'src/playerCommands.ts': `
          export const handleCmd = (cmd: string): string => {
            if (cmd === 'play') return 'p';
            else if (cmd === 'pause') return 'x';
            else if (cmd === 'download') return 'd';
            return '';
          };
        `,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 1);
        assert.match(res.violations[0] ?? '', /Loose-string dispatch chain on "cmd" compares 3 distinct raw string literals/);
      },
    );
  });

  it('flags switch statements on property access (e.g. detail.command) with >= 3 raw string literals', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/player' }),
        'src/dispatch.ts': `
          export const run = (detail: { command: string }): number => {
            switch (detail.command) {
              case 'seek': return 1;
              case 'mute': return 2;
              case 'fullscreen': return 3;
              default: return 0;
            }
          };
        `,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 1);
        assert.match(res.violations[0] ?? '', /Loose-string switch on "detail\.command" compares 3 distinct raw string literals/);
      },
    );
  });

  it('ignores test files, typeof chains, and chains using frozen enum constants', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/player' }),
        'src/__tests__/commands.test.ts': `
          export const testDispatch = (cmd: string) => {
            if (cmd === 'play') return 1;
            else if (cmd === 'pause') return 2;
            else if (cmd === 'download') return 3;
            return 0;
          };
        `,
        'src/safe.ts': `
          export const CMD = Object.freeze({ PLAY: 'play', PAUSE: 'pause', STOP: 'stop' } as const);
          export const handle = (cmd: string, val: unknown): number => {
            if (typeof val === 'string') return 1;
            else if (typeof val === 'number') return 2;
            else if (typeof val === 'boolean') return 3;
            switch (cmd) {
              case CMD.PLAY: return 1;
              case CMD.PAUSE: return 2;
              case CMD.STOP: return 3;
              default: return 0;
            }
          };
        `,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 0);
      },
    );
  });
});
