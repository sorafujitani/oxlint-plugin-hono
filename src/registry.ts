export const recommendedRules = {
  'param-name-mismatch': 'error',
  'no-duplicate-path-params': 'error',
  'no-unsupported-route-path': 'error',
  'no-duplicate-routes': 'error',
  'no-multiple-next': 'error',
  'no-unused-context-response': 'error',
  'no-invalid-json-response': 'error',
  'prefer-http-exception': 'warn',
  'no-commented-out-route': 'warn',
  'max-path-name-length': 'warn',
} as const;

export const allRules = {
  ...recommendedRules,
  'route-grouping': 'warn',
  'no-process-env': 'warn',
  'global-middleware-placement': 'warn',
  'max-return': 'warn',
  'valid-route-path': 'warn',
  'basepath-variable-name': 'warn',
  'hono-instance-name': 'warn',
  'max-chain': 'warn',
  'max-lines-in-handler': 'warn',
  'no-unsafe-handler-html': 'warn',
  'no-bypassed-response-validation': 'warn',
} as const;
