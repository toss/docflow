import { Type } from "ts-morph";

// An async function that gives nothing back has the type Promise<void>.
const TYPES_THAT_RETURN_NOTHING = ["void", "undefined", "never", "Promise<void>", "Promise<undefined>"];

export function returnsNothing(returnType: Type | undefined): boolean {
  return TYPES_THAT_RETURN_NOTHING.includes(returnType?.getText() ?? "");
}
