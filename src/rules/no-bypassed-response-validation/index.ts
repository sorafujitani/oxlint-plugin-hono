import type { CreateOnceRule } from '@oxlint/plugins';
import { unwrapTypeAssertions } from '../../analysis/ast';
import {
  hasResponseSchema,
  isHandlerContext,
  propertyName,
  visitHandlerReturns,
} from '../../analysis/define-handler';

export const noBypassedResponseValidation: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow returning c.json() when defineHandler has a response schema',
    },
    schema: [],
    messages: {
      bypassedResponseValidation:
        'defineHandler skips schema validation for the Response returned by c.json(). Return the plain value to validate it.',
    },
  },

  createOnce(context) {
    return visitHandlerReturns(
      context,
      (_, options) => hasResponseSchema(context, options),
      (value, handler) => {
        if (value.type !== 'CallExpression') return;
        let callee = unwrapTypeAssertions(value.callee);
        if (callee.type === 'ChainExpression') callee = callee.expression;
        if (
          callee.type !== 'MemberExpression' ||
          propertyName(callee.property, callee.computed) !== 'json'
        )
          return;
        if (!isHandlerContext(context, handler, callee.object)) return;
        context.report({ node: value, messageId: 'bypassedResponseValidation' });
      },
    );
  },
};
