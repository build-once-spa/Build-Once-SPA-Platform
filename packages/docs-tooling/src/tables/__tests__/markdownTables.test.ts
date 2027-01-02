import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  csvToMarkdownTable,
  formatJsonRecordsAsMarkdownTable,
  parseCsvRows,
  renderMarkdownTable,
} from '@build-once-spa/docs-tooling/tables';

describe('@build-once-spa/docs-tooling/tables', () => {
  it('parses RFC-4180 CSV rows and renders aligned Markdown tables', () => {
    const rows = parseCsvRows('Package,Note\n"@build-once-spa/math","a, ""b"""\n\n@build-once-spa/docs-tooling,wave|0\n');
    assert.deepEqual(rows, [['Package', 'Note'], ['@build-once-spa/math', 'a, "b"'], ['@build-once-spa/docs-tooling', 'wave|0']]);
    assert.equal(csvToMarkdownTable('Name,Count\nalpha,10\n', { alignments: ['left', 'right'] }), '| Name | Count |\n| :--- | ---: |\n| alpha | 10 |');
    assert.equal(csvToMarkdownTable(''), '');
  });

  it('formats JSON records and handles empty headers or missing values', () => {
    const table = formatJsonRecordsAsMarkdownTable([{ pkg: 'math', wave: 0 }, {
      pkg: 'governance',
      wave: 1,
      notes: 'a|b',
    }], undefined, { emptyCell: '—' });
    assert.equal(table, '| pkg | wave | notes |\n| :--- | :--- | :--- |\n| math | 0 | — |\n| governance | 1 | a\\|b |');
    assert.equal(renderMarkdownTable([], []), '');
    assert.equal(formatJsonRecordsAsMarkdownTable([]), '');
  });
});
