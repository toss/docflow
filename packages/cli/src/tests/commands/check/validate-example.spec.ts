import { describe, it, expect } from "vitest";
import { isMissingExample } from "../../../commands/check/validate/validate-example.js";
import { createTSSourceFile } from "../../utils/create-ts-source-file.js";

describe("isMissingExample", () => {
  it("should return true when a function has no @example", () => {
    const sourceFile = createTSSourceFile(`
      /** @public */
      export function foo() {}
    `);

    expect(isMissingExample(sourceFile.getFunctions()[0]!)).toBe(true);
  });

  it("should return true when an arrow function has no @example", () => {
    const sourceFile = createTSSourceFile(`
      /** @public */
      export const foo = () => {};
    `);

    expect(isMissingExample(sourceFile.getVariableDeclarations()[0]!)).toBe(true);
  });

  it("should return false when a function has @example", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @example
       * foo();
       */
      export function foo() {}
    `);

    expect(isMissingExample(sourceFile.getFunctions()[0]!)).toBe(false);
  });

  it("should return false when the declaration is not a function", () => {
    const sourceFile = createTSSourceFile(`
      /** @public */
      export interface User {
        name: string;
      }
    `);

    expect(isMissingExample(sourceFile.getInterfaces()[0]!)).toBe(false);
  });
});
