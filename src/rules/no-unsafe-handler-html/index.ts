import type { CreateOnceRule } from '@oxlint/plugins';
import { propertyName } from '../../analysis/ast';
import {
  hasDefaultResponse,
  isHandlerContext,
  onlyCustomResponses,
  visitReturnedMethods,
} from '../../analysis/define-handler';
import { resolveString } from '../../analysis/scope';

const requestMethods = new Set(['query', 'param', 'header']);

export const noUnsafeHandlerHtml: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow returning request strings as unescaped HTML from defineHandler',
    },
    schema: [],
    messages: {
      unsafeHandlerHtml:
        'defineHandler sends this request value as unescaped HTML. Use c.text() to return plain text.',
    },
  },

  createOnce(context) {
    return visitReturnedMethods(
      context,
      (call, options) =>
        hasDefaultResponse(context, options) && !onlyCustomResponses(context, call),
      (value, callee, handler) => {
        const method = propertyName(callee.property, callee.computed);
        if (!method || !requestMethods.has(method)) return;
        if (!isHandlerContext(context, handler, callee.object, 'req')) return;
        if (!resolveString(context, value.arguments[0])) return;
        context.report({ node: value, messageId: 'unsafeHandlerHtml' });
      },
    );
  },
};
