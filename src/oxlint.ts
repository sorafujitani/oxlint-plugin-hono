const withPrefix = <R extends Record<string, 'warn' | 'error'>>(rules: R) =>
  Object.fromEntries(Object.entries(rules).map(([id, level]) => [`hono/${id}`, level])) as {
    [K in keyof R as `hono/${Extract<K, string>}`]: R[K];
  };

const recommendedRules = {
  'param-name-mismatch': 'error',
  'no-duplicate-path-params': 'error',
  'no-duplicate-routes': 'error',
  'no-multiple-next': 'error',
  'no-unused-context-response': 'error',
  'prefer-http-exception': 'warn',
  'no-commented-out-route': 'warn',
  'max-path-name-length': 'warn',
} as const;

const allRules = {
  'route-grouping': 'warn',
  'prefer-http-exception': 'warn',
  'param-name-mismatch': 'error',
  'no-multiple-next': 'error',
  'no-unused-context-response': 'error',
  'no-process-env': 'warn',
  'global-middleware-placement': 'warn',
  'no-duplicate-path-params': 'error',
  'no-duplicate-routes': 'error',
  'no-commented-out-route': 'warn',
  'max-return': 'warn',
  'valid-route-path': 'warn',
  'max-path-name-length': 'warn',
  'basepath-variable-name': 'warn',
  'hono-instance-name': 'warn',
  'max-chain': 'warn',
  'max-lines-in-handler': 'warn',
} as const;

function preset<R extends Record<string, 'warn' | 'error'>>(rules: R) {
  return {
    jsPlugins: [{ name: 'hono', specifier: 'oxlint-plugin-hono' }],
    rules: withPrefix(rules),
  };
}

export const recommended = preset(recommendedRules);
export const all = preset(allRules);
