import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffMembers, diffParameters } from '../diffMatchers.ts';

describe('diffMatchers', () => {
  it('classifies added required vs optional parameters and widened/removed parameters', () => {
    const changes = diffParameters(
      'fn',
      [{
        name: 'a',
        optional: false,
        rest: false,
        type: 'string',
      }],
      [
        {
          name: 'a',
          optional: true,
          rest: false,
          type: 'string',
        },
        {
          name: 'b',
          optional: true,
          rest: false,
          type: 'number',
        },
      ],
    );
    assert.equal(changes.every((c) => !c.breaking && c.bump === 'minor'), true);

    const breaking = diffParameters(
      'fn',
      [{
        name: 'a',
        optional: false,
        rest: false,
        type: 'string',
      }],
      [],
    );
    assert.equal(breaking[0]?.kind, 'parameter-removed');
    assert.equal(breaking[0]?.breaking, true);
  });

  it('classifies member additions, removals, optionality, and readonly changes', () => {
    const changes = diffMembers(
      'Opts',
      [{
        name: 'id',
        optional: false,
        readonly: true,
        type: 'string',
      }],
      [
        {
          name: 'id',
          optional: true,
          readonly: false,
          type: 'string',
        },
        {
          name: 'tag',
          optional: true,
          readonly: false,
          type: 'string',
        },
      ],
    );
    assert.ok(changes.some((c) => c.kind === 'readonly-changed' && c.breaking));
    assert.ok(changes.some((c) => c.kind === 'member-type-changed' && !c.breaking));
    assert.ok(changes.some((c) => c.kind === 'member-added' && !c.breaking));
  });
});
