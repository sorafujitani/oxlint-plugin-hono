const rule = 'src/rules/no-unsafe-handler-html/index.ts';
const analysis = 'src/analysis/define-handler.ts';

export default [
  [analysis, 'ref.from.variableScope !== scope.variableScope', 'false'],
  [
    analysis,
    'resolveConstant(context, node, unwrapAwaited)',
    'resolveConstant(context, node, unwrapTypeAssertions)',
  ],
  [rule, "['query', 'param', 'header']", "['query', 'param']"],
  [rule, 'if (!getStaticString(name)) return;', 'if (getStaticString(name) === null) return;'],
  [rule, 'if (!isHandlerContext(context, handler, req.object)) return;', ''],
  [analysis, 'uses.every((use)', 'uses.some((use)'],
  [analysis, 'uses.length > 0 &&', ''],
  [analysis, 'options.properties.every(', 'options.properties.some('],
  [analysis, "value.name === 'undefined'", "value.name === 'null'"],
  [analysis, 'call.arguments.at(-1)', 'call.arguments.at(0)'],
  [analysis, "stmt.source.value !== 'hono/handler' ||", ''],
  ['src/analysis/ast.ts', 'unwrapTypeAssertions(value.expression)', 'value.expression'],
  [analysis, "while (result.type === 'AwaitExpression')", "if (result.type === 'AwaitExpression')"],
  [analysis, 'let target = withTypeWrappers(prop)', 'let target = prop'],
  [analysis, "name.parent?.type !== 'TSTypeQuery'", "ref.identifier.parent.type !== 'TSTypeQuery'"],
  [analysis, 'withChain(current)', 'withTypeWrappers(current)'],
  [analysis, 'unwrapChain(value.callee)', 'value.callee'],
];
