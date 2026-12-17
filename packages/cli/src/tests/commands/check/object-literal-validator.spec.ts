import { describe, it, expect } from "vitest";
import { assert } from "es-toolkit";
import { validate } from "#commands/check/validate/validate-jsdoc";
import { ObjectLiteralValidator } from "#commands/check/validate/validator/object-literal-validator";
import { createTSSourceFile } from "../../utils/create-ts-source-file.js";
import { parseJSDocFromNode } from "../../utils/parse-jsdoc-from-node.js";

describe("ObjectLiteralValidator", () => {
  it("should return valid when all properties are documented", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @property host - The host
       * @property port - The port
       * @returns void
       */
      export const config = {
        host: "localhost",
        port: 3000,
      };
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should detect missing property documentation", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @property host - The host
       * @returns void
       */
      export const config = {
        host: "localhost",
        port: 3000,
      };
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({ type: "missing_property", target: "port" });
  });

  it("should detect unused property documentation", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @property host - The host
       * @property removed - No longer exists
       * @returns void
       */
      export const config = {
        host: "localhost",
      };
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({ type: "unused_property", target: "removed" });
  });

  it("should validate nested object properties", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @property db - Database config
       * @property db.host - The host
       * @property db.port - The port
       * @returns void
       */
      export const config = {
        db: {
          host: "localhost",
          port: 5432,
        },
      };
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should detect missing nested property documentation", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @property db - Database config
       * @returns void
       */
      export const config = {
        db: {
          host: "localhost",
          port: 5432,
        },
      };
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({ type: "missing_property", target: "db.host" });
    expect(result.errors).toContainEqual({ type: "missing_property", target: "db.port" });
  });

  it("should detect both missing and unused simultaneously", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @property removed - No longer exists
       * @returns void
       */
      export const config = {
        host: "localhost",
        port: 3000,
      };
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(false);
    expect(result.errors).toContainEqual({ type: "missing_property", target: "host" });
    expect(result.errors).toContainEqual({ type: "missing_property", target: "port" });
    expect(result.errors).toContainEqual({ type: "unused_property", target: "removed" });
  });

  it("should return no errors for non-object initializer", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @returns void
       */
      export const value = 42;
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should return valid for empty object literal", () => {
    const sourceFile = createTSSourceFile(`
      /**
       * @public
       * @returns void
       */
      export const config = {};
    `);

    const varDecl = sourceFile.getVariableDeclarations()[0];
    assert(varDecl != null, "Expected variable declaration");

    const validator = new ObjectLiteralValidator(varDecl, parseJSDocFromNode(varDecl));
    const result = validator.validate();

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});

// JavaScript has several ways to write the property `Timer` of an object.
// `check` must see all of them, so each test below uses the same JSDoc for every way.

const WAYS_TO_WRITE_TIMER = [
  "{ Menu: menu, Timer: timer }",
  "{ Menu: menu, Timer }",
  "{ Menu, Timer }",
  "{ Menu: menu, Timer() {} }",
  "{ Menu: menu, get Timer() { return timer; } }",
  '{ Menu: menu, "Timer": timer }',
  "{ Menu: menu, Timer: timer } as const",
  "{ Menu: menu, Timer } satisfies object",
  "({ Menu: menu, Timer })",
];

describe("@property Timer of an object", () => {
  it.each(WAYS_TO_WRITE_TIMER)("is accepted: const DevTool = %s", object => {
    const errors = findErrors(`
      /**
       * @property Menu - The menu
       * @property Timer - The timer
       */
      const DevTool = ${object};
    `);

    expect(errors).toEqual([]);
  });

  it.each(WAYS_TO_WRITE_TIMER)("is asked for when the JSDoc does not have it: const DevTool = %s", object => {
    const errors = findErrors(`
      /**
       * @property Menu - The menu
       */
      const DevTool = ${object};
    `);

    expect(errors).toEqual(["missing_property Timer"]);
  });

  it.each(WAYS_TO_WRITE_TIMER)("is asked for when the JSDoc misspells it: const DevTool = %s", object => {
    const errors = findErrors(`
      /**
       * @property Menu - The menu
       * @property Tiemr - The timer
       */
      const DevTool = ${object};
    `);

    expect(errors).toEqual(["missing_property Timer", "unused_property Tiemr"]);
  });
});

describe("properties of an object that need a closer look", () => {
  it("accepts a property that comes from another object, but does not ask for it", () => {
    const withDescription = findErrors(`
      /**
       * @property Menu - The menu
       * @property version - This comes from \`shared\`
       */
      const DevTool = { Menu, ...shared };
    `);
    const withoutDescription = findErrors(`
      /**
       * @property Menu - The menu
       */
      const DevTool = { Menu, ...shared };
    `);

    expect(withDescription).toEqual([]);
    expect(withoutDescription).toEqual([]);
  });

  it("does not ask for a name that the code computes", () => {
    const errors = findErrors(`
      /**
       * @property Menu - The menu
       */
      const DevTool = { Menu, [String(timer)]: timer };
    `);

    expect(errors).toEqual([]);
  });

  it("asks one time for a property that has a getter and a setter", () => {
    const errors = findErrors(`
      /**
       * @property Menu - The menu
       */
      const DevTool = { Menu, get Timer() { return timer; }, set Timer(value) {} };
    `);

    expect(errors).toEqual(["missing_property Timer"]);
  });

  it("asks for the properties of an object inside the object, but not of a variable", () => {
    const errors = findErrors(`
      /**
       * @property panel - The panel
       * @property shared - The shared values
       */
      const DevTool = { panel: { Menu, Timer: timer } as const, shared };
    `);

    expect(errors).toEqual(["missing_property panel.Menu", "missing_property panel.Timer"]);
  });

  it("accepts the description of a property below a variable", () => {
    const errors = findErrors(`
      /**
       * @property shared - The shared values
       * @property shared.version - The version
       * @property shared.vresion - No such property
       */
      const DevTool = { shared };
    `);

    expect(errors).toEqual(["unused_property shared.vresion"]);
  });
});

/** Runs `check` on `DevTool`, and returns each error as "type name". */
function findErrors(code: string): string[] {
  const sourceFile = createTSSourceFile(`
    const menu = "menu";
    const timer = 0;
    const Menu = menu;
    const Timer = timer;
    const shared = { version: 1 };
    ${code}
  `);

  return validate(sourceFile.getVariableDeclarationOrThrow("DevTool")).errors.map(
    ({ type, target }) => `${type} ${target}`
  );
}
