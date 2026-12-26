const rule = 'src/rules/no-duplicate-routes/index.ts';
const guard = 'if (unsupportedRoutePathReason(path)) return;';

export default [
  [rule, guard, ''],
  [rule, guard, "if (unsupportedRoutePathReason(path) === 'protoParam') return;"],
  [rule, guard, "if (unsupportedRoutePathReason(path) === 'optionalAfterWildcard') return;"],
  [
    rule,
    guard,
    "if (unsupportedRoutePathReason(path) || (path.includes('*') && path.endsWith('?'))) return;",
  ],
  [rule, guard, 'if (unsupportedRoutePathReason(path)) { table.first.clear(); return; }'],
  [rule, 'expandOptionalParameter(path)', '[path]'],
  [rule, 'const key = matchKey(expanded);', 'const key = expanded;'],
  [rule, 'return covered && earliest < limit', 'return earliest < limit'],
  [rule, 'const all = table.first.get(METHOD_NAME_ALL);', 'const all = table.first.get(method);'],
  [rule, 'let specific = table.first.get(method);', "let specific = table.first.get('GET');"],
  [rule, 'const fullPath = mergePath(prefix, entry.path);', 'const fullPath = entry.path;'],
];
