import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'oxfmt';
import pkg from '../package.json' with { type: 'json' };
import { allRules, recommendedRules } from '../src/registry.ts';

function update(path, content) {
  if (process.argv.includes('--check')) {
    assert.equal(readFileSync(path, 'utf8'), content, `${path} is stale. Run pnpm generate.`);
  } else {
    writeFileSync(path, content);
  }
}

const [repository] = pkg.homepage.split('#');
const imports = [];
const rules = [];
const rows = [];
for (const [id, level] of Object.entries(allRules)) {
  const name = id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
  imports.push(`import { ${name} } from './rules/${id}';`);
  rules.push(`  '${id}': ${name},`);
  const recommended = Object.hasOwn(recommendedRules, id) ? 'Yes' : 'No';
  rows.push(
    `| [${id}](${repository}/blob/main/src/rules/${id}/README.md) | ${level} | ${recommended} |`,
  );
}

const source = `// Generated from src/registry.ts by pnpm generate.
${imports.join('\n')}

export const rules = {
${rules.join('\n')}
};
`;
const table = `<!-- rules:start -->

The \`all\` preset enables ${rows.length} rules. The \`recommended\` preset enables ${Object.keys(recommendedRules).length} of these rules at the same severity levels.

Select a rule name for instructions, settings and examples. Each guide shows an entry for the \`rules\` object in your Oxlint configuration.

| Rule | Severity | In \`recommended\` |
| --- | --- | --- |
${rows.join('\n')}

<!-- rules:end -->`;

const readme = readFileSync('README.md', 'utf8');
const section = /<!-- rules:start -->[\s\S]*?<!-- rules:end -->/;
assert.match(readme, section, 'Missing rule table markers in README.md');
const { code, errors } = await format('README.md', table);
assert.deepEqual(errors, []);
update('README.md', readme.replace(section, code.trimEnd()));
update('src/rules.generated.ts', source);
