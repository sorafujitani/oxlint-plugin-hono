const paths = 'src/analysis/paths.ts';
const rule = 'src/rules/no-unsupported-route-path/index.ts';

export default [
  [rule, 'resolveConstant(context, node) ?? node', 'node'],
  [paths, String.raw`/\/:__proto__(?!\w)/`, String.raw`/\/:__proto__/`],
  [paths, String.raw`/\/:__proto__(?!\w)/`, String.raw`/\/:__proto__$/`],
  [paths, "if (!fullPath.endsWith('?') || !path.includes('*'))", "if (!path.includes('*'))"],
  [paths, "segment.endsWith('?') && segment.includes(':')", "segment.endsWith('?')"],
  [paths, "segment.endsWith(optional ? '*?' : '*')", "segment === '*'"],
  [paths, "segment.endsWith(optional ? '*?' : '*')", "segment.includes('*')"],
  [paths, "segment.endsWith(optional ? '*?' : '*')", "segment.endsWith('*')"],
  [
    paths,
    'if (!segment) continue;\n    const optional',
    'if (!segment) afterWildcard = false;\n    const optional',
  ],
  [paths, 'afterWildcard = segment.endsWith', 'afterWildcard ||= segment.endsWith'],
  [rule, "mergePath(info.prefix ?? '/', path)", 'path'],
  [rule, 'for (const item of items) check(call, item);', 'if (items[0]) check(call, items[0]);'],
];
