import { uniq } from "es-toolkit";
import { isEmpty } from "es-toolkit/compat";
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

/**
 * Returns every declaration of a function: the overload signatures, then the implementation.
 * A function that has no overloads gives only itself.
 *
 * @example
 * // function flex(options: FlexOptions): string;
 * // function flex(align: string, justify?: string): string;
 * // function flex(alignOrOptions: string | FlexOptions, justify = "start"): string { ... }
 * getOverloadSignatures(anyOfTheThree) // => [the first overload, the second overload, the implementation]
 */
export function getOverloadSignatures(node: FunctionDeclaration): FunctionDeclaration[] {
  const implementation = node.getImplementation();
  const overloads = (implementation ?? node).getOverloads();
  const signatures = implementation != null ? [...overloads, implementation] : overloads;

  return isEmpty(signatures) ? [node] : signatures;
}

/**
 * Returns the declaration whose parameters the JSDoc must describe.
 *
 * An overloaded function has one JSDoc for several signatures.
 * TypeScript makes the implementation accept every overload, so its parameters are the parameters of all of them.
 * A JSDoc that describes the implementation describes every way to call the function.
 */
export function getSignatureWithEveryParameter(node: FunctionLikeNode): FunctionLikeNode {
  if (!Node.isFunctionDeclaration(node)) {
    return node;
  }

  return node.getImplementation() ?? node;
}

/** Returns the function itself, then its other declarations. Each one can have a different return type. */
export function getEverySignature(node: FunctionLikeNode): FunctionLikeNode[] {
  return Node.isFunctionDeclaration(node) ? uniq([node, ...getOverloadSignatures(node)]) : [node];
}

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
