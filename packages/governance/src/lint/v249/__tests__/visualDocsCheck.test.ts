import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkLivingVisualDocs, type VisualManifestEntry } from '../visualDocsCheck.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-docs-check-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('checkLivingVisualDocs (RFC-005-LIVING-VISUAL-DOCS)', () => {
  it('passes existing relative images, valid manifest entries, and ignores fenced blocks', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'docs', 'assets'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'docs', 'assets', 'hero.png'), 'png');
      fs.writeFileSync(
        path.join(dir, 'README.md'),
        [
          '# App',
          '![Hero](docs/assets/hero.png)',
          '```md',
          '![Fenced](docs/assets/missing.png)',
          '```',
        ].join('\n'),
      );

      const entry: VisualManifestEntry = {
        asset: 'docs/assets/hero.png',
        surface: 'landing-hero',
        route: '/',
        viewport: '1440x900',
        owner: 'ui-team',
        capturedAt: '2026-12-27T08:00:00Z',
        sourceCommit: 'abc1234',
      };
      fs.writeFileSync(path.join(dir, 'docs', 'visual-manifest.json'), JSON.stringify([entry], null, 2));

      const hits = checkLivingVisualDocs(dir);
      assert.deepEqual(hits, []);
    });
  });

  it('resolves manifest assets stored under public/ alongside public/previews/visual-manifest.json', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'public', 'previews'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'public', 'og-preview.jpg'), 'jpg');
      fs.writeFileSync(path.join(dir, 'public', 'previews', 'card.jpg'), 'jpg');
      fs.writeFileSync(
        path.join(dir, 'public', 'previews', 'visual-manifest.json'),
        JSON.stringify({
          entries: [
            {
              asset: 'og-preview.jpg',
              surface: 'og',
              route: '/',
              viewport: '1200x630',
              owner: 'portfolio',
              capturedAt: '2026-12-27T08:00:00Z',
              sourceCommit: 'abc1234',
            },
            {
              asset: 'previews/card.jpg',
              surface: 'card',
              route: '/systems',
              viewport: '1280x720',
              owner: 'portfolio',
              capturedAt: '2026-12-27T08:00:00Z',
              sourceCommit: 'abc1234',
            },
          ],
        }),
      );

      assert.deepEqual(checkLivingVisualDocs(dir), []);
    });
  });

  it('flags broken relative image references outside fenced blocks', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'DEMO.md'), '![Missing screenshot](docs/assets/not-there.png)\n');

      const hits = checkLivingVisualDocs(dir);
      assert.equal(hits.length, 1);
      assert.match(hits[0] ?? '', /^DEMO\.md:1:.*\(RFC-005-LIVING-VISUAL-DOCS\)$/);
    });
  });

  it('flags invalid or missing manifest fields and missing asset files on disk', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'docs', 'visual-manifest.json'),
        JSON.stringify([
          {
            asset: 'docs/assets/missing.png',
            surface: 'player',
            route: '',
            viewport: '1280x720',
            owner: 'core',
            capturedAt: 'not-a-date',
            sourceCommit: 'def5678',
          },
        ]),
      );

      const hits = checkLivingVisualDocs(dir);
      assert.ok(hits.some((h) => h.includes('missing required non-empty field "route"') && h.includes('(RFC-005-LIVING-VISUAL-DOCS)')));
      assert.ok(hits.some((h) => h.includes('does not exist on disk') && h.includes('(RFC-005-LIVING-VISUAL-DOCS)')));
      assert.ok(hits.some((h) => h.includes('not a valid ISO date') && h.includes('(RFC-005-LIVING-VISUAL-DOCS)')));
    });
  });
});
