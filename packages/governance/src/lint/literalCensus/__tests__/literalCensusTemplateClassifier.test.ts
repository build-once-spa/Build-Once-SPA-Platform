import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectFileLiterals } from '../literalCensusClassifier.ts';
import { TEMPLATE_CENSUS_CLASS } from '../literalCensusEnums.ts';
import { classifyTemplateExpression, extractTemplateSkeleton } from '../literalCensusTemplateClassifier.ts';

const classifyTemplates = (code: string) => {
  const sf = ts.createSourceFile('template-sample.ts', code, ts.ScriptTarget.Latest, true);
  return collectFileLiterals(ts, sf, 'template-sample.ts');
};

describe('literalCensusTemplateClassifier', () => {
  it('classifies structured template candidates vs simple-glue/prose/markup with 100% accounting', () => {
    const res = classifyTemplates(`
      const auth = \`Bearer \${token}\`;
      const url = \`https://api.example.com/v1/items/\${id}\`;
      const hostUrl = \`https://\${host}\`;
      const gql = \`\${base}/graphql\`;
      const ruleComment = \`<!-- rule:\${ruleId}\`;
      const sel = \`[data-row-id="\${rowId}"]\`;
      const pk = \`PROFILE#\${userId}\`;
      const route = \`/api/v1/users/\${userId}/profile\`;
      const cacheKey = \`cache:\${ns}:\${key}\`;

      const prose = \`Hello \${userName}, welcome back!\`;
      const glueSpace = \`\${firstName} \${lastName}\`;
      const glueSlash = \`\${a}/\${b}\`;
      const glueColon = \`\${a}:\${b}\`;
      const glueNewline = \`\${a}\n\${b}\`;
      const glueDot = \`\${a}.\${b}\`;
      const glueTrailSlash = \`\${a}/\`;
      const glueLeadSlash = \`/\${a}\`;
      const multiline = \`<div>
        <span>\${label}</span>
      </div>\`;
      const inlineMarkup = \`<span class="tag">\${label}</span>\`;
    `);

    const bySkel = new Map(res.templateRecords.map((r) => [r.skeleton, r.templateClass]));
    for (const structured of [
      'Bearer ${...}',
      'https://api.example.com/v1/items/${...}',
      'https://${...}',
      '${...}/graphql',
      '<!-- rule:${...}',
      '[data-row-id="${...}"]',
      'PROFILE#${...}',
      '/api/v1/users/${...}/profile',
      'cache:${...}:${...}',
    ]) {
      assert.equal(bySkel.get(structured), TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE, `Expected structured: ${structured}`);
    }

    for (const proseOrGlue of [
      'Hello ${...}, welcome back!',
      '${...} ${...}',
      '${...}/${...}',
      '${...}:${...}',
      '${...}\n${...}',
      '${...}.${...}',
      '${...}/',
      '/${...}',
      '<span class="tag">${...}</span>',
    ]) {
      assert.equal(bySkel.get(proseOrGlue), TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE, `Expected prose/glue: ${proseOrGlue}`);
    }

    assert.equal(res.templateExpressionCount, 19);
    assert.equal(res.structuredTemplateCount, 9);
    assert.equal(res.templateProseOrGlueCount, 10);
    assert.equal(res.structuredTemplateCount + res.templateProseOrGlueCount, res.templateExpressionCount);
  });

  it('extracts canonical skeleton and headPrefix directly from TemplateExpression AST nodes', () => {
    const sf = ts.createSourceFile('skel.ts', 'const x = `X-Trace-${a}:${b}`;', ts.ScriptTarget.Latest, true);
    let found: ts.TemplateExpression | undefined;
    const walk = (n: ts.Node): void => {
      if (ts.isTemplateExpression(n)) found = n;
      ts.forEachChild(n, walk);
    };
    walk(sf);
    assert.ok(found);
    assert.deepEqual(extractTemplateSkeleton(found), {
      skeleton: 'X-Trace-${...}:${...}',
      headPrefix: 'X-Trace-',
    });
    assert.equal(classifyTemplateExpression(found), TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE);
  });
});
