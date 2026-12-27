const rule = 'src/rules/no-bypassed-response-validation/index.ts';
const analysis = 'src/analysis/define-handler.ts';

export default [
  [analysis, 'resolveConstant(context, arg)', 'unwrapTypeAssertions(arg)'],
  [analysis, 'visit(value.alternate, handler);', 'return;'],
  [rule, '(_, options) => hasResponseSchema(context, options)', '(_, options) => !!options'],
  [
    rule,
    "propertyName(callee.property, callee.computed) !== 'json'",
    "propertyName(callee.property, callee.computed) === 'text'",
  ],
  [rule, 'if (!isHandlerContext(context, handler, callee.object)) return;', ''],
  [analysis, 'call.arguments.at(-1)', 'call.arguments.at(0)'],
  [analysis, 'options.properties.length - 1; i >= 0; i--', '0; i < options.properties.length; i++'],
  [
    analysis,
    "const prop = options.properties[i];\n    if (prop.type === 'SpreadElement') return false;",
    "const prop = options.properties[i];\n    if (prop.type === 'SpreadElement') continue;",
  ],
  [
    'src/analysis/scope.ts',
    "while (value.type === 'Identifier')",
    "while (value.type === 'Identifier' && seen.size === 0)",
  ],
  [analysis, "while (result.type === 'AwaitExpression')", "if (result.type === 'AwaitExpression')"],
  [analysis, 'unwrapChain(value.callee)', 'value.callee'],
  [
    analysis,
    'if (owner && handlers.has(owner)) visit(node.argument, owner);',
    'if (owner) visit(node.argument, owner);',
  ],
];
