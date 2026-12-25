import type { ESLint, Linter } from 'eslint';
import { recommended, all } from './oxlint';
import { version } from '../package.json';
import { routeGrouping } from './rules/route-grouping';
import { preferHttpException } from './rules/prefer-http-exception';
import { paramNameMismatch } from './rules/param-name-mismatch';
import { noMultipleNext } from './rules/no-multiple-next';
import { noUnusedContextResponse } from './rules/no-unused-context-response';
import { noProcessEnv } from './rules/no-process-env';
import { globalMiddlewarePlacement } from './rules/global-middleware-placement';
import { noDuplicatePathParams } from './rules/no-duplicate-path-params';
import { noDuplicateRoutes } from './rules/no-duplicate-routes';
import { noCommentedOutRoute } from './rules/no-commented-out-route';
import { maxReturn } from './rules/max-return';
import { validRoutePath } from './rules/valid-route-path';
import { maxPathNameLength } from './rules/max-path-name-length';
import { basepathVariableName } from './rules/basepath-variable-name';
import { honoInstanceName } from './rules/hono-instance-name';
import { maxChain } from './rules/max-chain';
import { maxLinesInHandler } from './rules/max-lines-in-handler';

const rules = {
  'route-grouping': routeGrouping,
  'prefer-http-exception': preferHttpException,
  'param-name-mismatch': paramNameMismatch,
  'no-multiple-next': noMultipleNext,
  'no-unused-context-response': noUnusedContextResponse,
  'no-process-env': noProcessEnv,
  'global-middleware-placement': globalMiddlewarePlacement,
  'no-duplicate-path-params': noDuplicatePathParams,
  'no-duplicate-routes': noDuplicateRoutes,
  'no-commented-out-route': noCommentedOutRoute,
  'max-return': maxReturn,
  'valid-route-path': validRoutePath,
  'max-path-name-length': maxPathNameLength,
  'basepath-variable-name': basepathVariableName,
  'hono-instance-name': honoInstanceName,
  'max-chain': maxChain,
  'max-lines-in-handler': maxLinesInHandler,
};

const plugin = {
  meta: {
    name: 'oxlint-plugin-hono',
    version,
  },
  rules,
  configs: {} as {
    recommended: Linter.Config;
    all: Linter.Config;
  },
};

// SAFETY: create accepts ESTree and TS nodes.
const eslintPlugin = plugin as unknown as ESLint.Plugin;

Object.assign(plugin.configs, {
  recommended: {
    name: 'hono/recommended',
    plugins: {
      get hono() {
        return eslintPlugin;
      },
    },
    rules: recommended.rules,
  },
  all: {
    name: 'hono/all',
    plugins: {
      get hono() {
        return eslintPlugin;
      },
    },
    rules: all.rules,
  },
});

export default plugin;
