import type { CreateOnceRule } from '@oxlint/plugins';
import { getStaticString, unwrapTypeAssertions } from '../../analysis/ast';
import {
  hasDefaultResponse,
  isHandlerContext,
  onlyCustomResponses,
  propertyName,
  unwrapAwaited,
  unwrapChain,
  visitHandlerReturns,
} from '../../analysis/define-handler';
import { getConstInitializer, getSingleDefinition } from '../../analysis/scope';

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
    return visitHandlerReturns(
      context,
      (call, options) =>
        hasDefaultResponse(context, options) && !onlyCustomResponses(context, call),
      (value, handler) => {
        if (value.type !== 'CallExpression') return;
        const callee = unwrapChain(value.callee);
        if (callee.type !== 'MemberExpression') return;
        const method = propertyName(callee.property, callee.computed);
        if (!method || !requestMethods.has(method)) return;
        const req = unwrapAwaited(callee.object);
        if (req.type !== 'MemberExpression' || propertyName(req.property, req.computed) !== 'req')
          return;
        if (!isHandlerContext(context, handler, req.object)) return;

        const arg = value.arguments[0];
        if (!arg) return;
        const key = unwrapTypeAssertions(arg);
        const name =
          key.type === 'Identifier' ? getConstInitializer(getSingleDefinition(context, key)) : key;
        if (!getStaticString(name)) return;
        context.report({ node: value, messageId: 'unsafeHandlerHtml' });
      },
    );
  },
};
