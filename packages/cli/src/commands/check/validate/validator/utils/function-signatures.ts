import {
  ArrowFunction,
  FunctionDeclaration,
  FunctionExpression,
  Node,
  ParameterDeclaration,
  Type,
  VariableDeclaration,
} from "ts-morph";

/** A function declaration, or a variable that holds an arrow function or a function expression. */
export type FunctionLikeNode = FunctionDeclaration | VariableDeclaration;

export function getParameters(signature: FunctionLikeNode): ParameterDeclaration[] {
  if (Node.isFunctionDeclaration(signature)) {
    return signature.getParameters();
  }

  return getFunctionInitializer(signature)?.getParameters() ?? [];
}

export function getReturnType(signature: FunctionLikeNode): Type | undefined {
  if (Node.isFunctionDeclaration(signature)) {
    return signature.getReturnType();
  }

  return getFunctionInitializer(signature)?.getReturnType();
}

function getFunctionInitializer(variable: VariableDeclaration): ArrowFunction | FunctionExpression | undefined {
  const initializer = variable.getInitializer();
  const isFunction = Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer);

  return isFunction ? initializer : undefined;
}
