import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createDefaultHandoffPdfRenderer } from '../handoffPdfRenderer.ts';

describe('#650 handoffPdfRenderer', () => {
  it('fails cleanly when explicit script path is missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-pdf-render-'));
    try {
      const renderer = createDefaultHandoffPdfRenderer(path.join(dir, 'missing.py'));
      const res = renderer(path.join(dir, 'in.md'), path.join(dir, 'out.pdf'));
      assert.equal(res.ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
