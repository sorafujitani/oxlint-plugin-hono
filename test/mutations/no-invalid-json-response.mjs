const file = 'src/rules/no-invalid-json-response/index.ts';

export default [
  [file, 'runtimeParams(def.node)', 'def.node.params'],
  [file, 'if (index === 0 && passesContext(context, call)) return true;', ''],
  [file, 'const arg = node.arguments[0];', 'const arg = node.arguments.at(-1);'],
  [file, "value.operator === 'void'", "value.operator === 'typeof'"],
  [file, "case 'ArrowFunctionExpression':", "case 'ArrowFunctionExpression': return false;"],
  [file, 'const value = unwrapChain(node);', 'const value = node;'],
  [file, 'reference.resolved.defs.every(isTypeOnly)', 'true'],
  [file, 'reference.resolved.defs.every(isTypeOnly)', 'reference.resolved.defs.length === 0'],
  [file, "if (method !== 'json') return;", ''],
  [
    file,
    "if (index === 1) return method === 'onError' && call.arguments[0] === arg;",
    'if (index === 1) return false;',
  ],
  [file, ' || isReassigned(variable, def.name)', ''],
  [file, ' || isReassigned(handler, handler.defs[0].name)', ''],
  [file, "if (call.arguments.length === 1 || method === 'query')", "if (method === 'query')"],
  [
    file,
    "case 'Identifier':\n      return isGlobal(context, value, 'undefined');",
    "case 'Identifier': return true;",
  ],
  [
    file,
    "case 'UnaryExpression':",
    "case 'ArrayExpression': return value.elements.some(e => e && isInvalidValue(context, e));\n    case 'UnaryExpression':",
  ],
];
