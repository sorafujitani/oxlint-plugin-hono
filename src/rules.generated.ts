// Generated from src/registry.ts by pnpm generate.
import { paramNameMismatch } from './rules/param-name-mismatch';
import { noDuplicatePathParams } from './rules/no-duplicate-path-params';
import { noUnsupportedRoutePath } from './rules/no-unsupported-route-path';
import { noDuplicateRoutes } from './rules/no-duplicate-routes';
import { noMultipleNext } from './rules/no-multiple-next';
import { noUnusedContextResponse } from './rules/no-unused-context-response';
import { noInvalidJsonResponse } from './rules/no-invalid-json-response';
import { preferHttpException } from './rules/prefer-http-exception';
import { noCommentedOutRoute } from './rules/no-commented-out-route';
import { maxPathNameLength } from './rules/max-path-name-length';
import { routeGrouping } from './rules/route-grouping';
import { noProcessEnv } from './rules/no-process-env';
import { globalMiddlewarePlacement } from './rules/global-middleware-placement';
import { maxReturn } from './rules/max-return';
import { validRoutePath } from './rules/valid-route-path';
import { basepathVariableName } from './rules/basepath-variable-name';
import { honoInstanceName } from './rules/hono-instance-name';
import { maxChain } from './rules/max-chain';
import { maxLinesInHandler } from './rules/max-lines-in-handler';
import { noUnsafeHandlerHtml } from './rules/no-unsafe-handler-html';
import { noBypassedResponseValidation } from './rules/no-bypassed-response-validation';

export const rules = {
  'param-name-mismatch': paramNameMismatch,
  'no-duplicate-path-params': noDuplicatePathParams,
  'no-unsupported-route-path': noUnsupportedRoutePath,
  'no-duplicate-routes': noDuplicateRoutes,
  'no-multiple-next': noMultipleNext,
  'no-unused-context-response': noUnusedContextResponse,
  'no-invalid-json-response': noInvalidJsonResponse,
  'prefer-http-exception': preferHttpException,
  'no-commented-out-route': noCommentedOutRoute,
  'max-path-name-length': maxPathNameLength,
  'route-grouping': routeGrouping,
  'no-process-env': noProcessEnv,
  'global-middleware-placement': globalMiddlewarePlacement,
  'max-return': maxReturn,
  'valid-route-path': validRoutePath,
  'basepath-variable-name': basepathVariableName,
  'hono-instance-name': honoInstanceName,
  'max-chain': maxChain,
  'max-lines-in-handler': maxLinesInHandler,
  'no-unsafe-handler-html': noUnsafeHandlerHtml,
  'no-bypassed-response-validation': noBypassedResponseValidation,
};
