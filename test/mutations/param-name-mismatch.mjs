const rule = 'src/rules/param-name-mismatch/index.ts';
const handlers = 'src/analysis/handlers.ts';
const helpers = 'src/analysis/handler-helpers.ts';

export default [
  [rule, 'for (const route of routes)', 'for (const route of routes.slice(0, 1))'],
  [rule, 'if (!paths.length) continue;', 'if (!paths.length) return;'],
  [rule, 'paths.flatMap(pathParameters)', 'pathParameters(paths[0])'],
  [rule, 'if (path === null) return [];', 'if (path === null) continue;'],
  [rule, 'mergePath(prefix, path)', 'path'],
  [rule, 'const entries = reads.get(handler) ?? [];', 'const entries = [];'],
  [rule, 'of reads.get(handler) ?? []', 'of [...reads.values()].flat()'],
  [rule, "routePath: paths.join(', ')", 'routePath: paths[0]'],
  [handlers, '&& passesContext(context, value)', ''],
  [
    handlers,
    'of value.arguments) pending.add(child)',
    'of value.arguments.slice(-1)) pending.add(child)',
  ],
  [helpers, "=== 'defineHandler';", "=== 'composeHandlers';"],
  [helpers, "name === 'defineHandler' || name === 'composeHandlers'", "name === 'composeHandlers'"],
];
