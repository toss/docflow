import { describe, it, expect } from "vitest";
import { assert } from "es-toolkit";
import { FunctionValidator } from "../../../commands/check/validate/validator/function-validator.js";
import { createTSSourceFile } from "../../utils/create-ts-source-file.js";
import { parseJSDocFromNode } from "../../utils/parse-jsdoc-from-node.js";

describe("FunctionValidator", () => {
  describe("param validation", () => {
    it("should return valid when all params are documented", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param a - First number
         * @param b - Second number
         * @returns The sum
         */
        export function add(a: number, b: number): number {
          return a + b;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect missing param documentation", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param a - First number
         * @returns The sum
         */
        export function add(a: number, b: number): number {
          return a + b;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "b" });
    });

    it("should detect unused param documentation", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param a - First number
         * @param removed - No longer exists
         * @returns The result
         */
        export function calc(a: number): number {
          return a;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "unused_param", target: "removed" });
    });

    it("should detect both missing and unused params simultaneously", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param removed - No longer exists
         * @returns The result
         */
        export function calc(a: number, b: number): number {
          return a + b;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "a" });
      expect(result.errors).toContainEqual({ type: "missing_param", target: "b" });
      expect(result.errors).toContainEqual({ type: "unused_param", target: "removed" });
    });

    it("should return valid for zero-param function", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @returns The greeting
         */
        export function greet(): string {
          return "hello";
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("nested param validation", () => {
    it("should detect missing nested param for inline type literal", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param options - The options
         * @returns The result
         */
        export function connect(options: { host: string; port: number }): string {
          return options.host;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.host" });
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.port" });
    });

    it("should detect missing nested param for interface reference", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          host: string;
          port: number;
        }

        /**
         * @public
         * @param options - The options
         * @returns The result
         */
        export function connect(options: Options): string {
          return options.host;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.host" });
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.port" });
    });

    it("should detect missing nested param for type alias reference", () => {
      const sourceFile = createTSSourceFile(`
        type Options = {
          host: string;
          port: number;
        };

        /**
         * @public
         * @param options - The options
         * @returns The result
         */
        export function connect(options: Options): string {
          return options.host;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.host" });
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.port" });
    });

    it("should return valid when all nested params are documented", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param options - The options
         * @param options.host - The host
         * @param options.port - The port
         * @returns The result
         */
        export function connect(options: { host: string; port: number }): string {
          return options.host;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect unused nested param documentation", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param options - The options
         * @param options.host - The host
         * @param options.removed - No longer exists
         * @returns The result
         */
        export function connect(options: { host: string }): string {
          return options.host;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "unused_param", target: "options.removed" });
    });

    it("should validate 3-level nested params", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param config - Config
         * @param config.db - DB config
         * @param config.db.host - The host
         * @returns void
         */
        export function init(config: { db: { host: string } }): void {}
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("destructured param validation", () => {
    it("should return valid when destructured params are documented with virtual root name", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          baseUrl: string;
        }

        /**
         * @public
         * @param path - The path
         * @param options - The options
         * @param options.baseUrl - The base URL
         * @returns The result
         */
        export function fetch(path: string, { baseUrl }: Options): string {
          return baseUrl;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect missing nested param for destructured parameter", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          baseUrl: string;
          timeout: number;
        }

        /**
         * @public
         * @param path - The path
         * @param options - The options
         * @param options.baseUrl - The base URL
         * @returns The result
         */
        export function fetch(path: string, { baseUrl }: Options): string {
          return baseUrl;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.timeout" });
    });

    it("should detect unused param for destructured parameter", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          baseUrl: string;
        }

        /**
         * @public
         * @param path - The path
         * @param options - The options
         * @param options.baseUrl - The base URL
         * @param options.removed - No longer exists
         * @returns The result
         */
        export function fetch(path: string, { baseUrl }: Options): string {
          return baseUrl;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "unused_param", target: "options.removed" });
    });

    it("should return valid for destructured param with default value", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          baseUrl: string;
        }

        /**
         * @public
         * @param path - The path
         * @param options - The options
         * @param options.baseUrl - The base URL
         * @returns The result
         */
        export function fetch(path: string, { baseUrl }: Options = { baseUrl: "" }): string {
          return baseUrl;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should return valid for destructured param with type alias", () => {
      const sourceFile = createTSSourceFile(`
        type Options = {
          host: string;
          port: number;
        };

        /**
         * @public
         * @param options - The options
         * @param options.host - The host
         * @param options.port - The port
         * @returns The result
         */
        export function connect({ host, port }: Options): string {
          return host;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("returns validation", () => {
    it("should detect missing returns", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         */
        export function greet(): string {
          return "hello";
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_returns", target: "returns" });
    });

    it("should accept returns without type", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @returns The greeting
         */
        export function greet(): string {
          return "hello";
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect invalid returns type mismatch", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @returns {string} The result
         */
        export function getCount(): number {
          return 42;
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual(expect.objectContaining({ type: "invalid_returns", target: "returns" }));
    });

    it("should treat void and undefined as equivalent", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @returns {void} Nothing
         */
        export function doNothing(): undefined {}
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("arrow function and function expression", () => {
    it("should validate arrow function params", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param a - First number
         * @param b - Second number
         * @returns The sum
         */
        export const add = (a: number, b: number): number => a + b;
      `);

      const varDecl = sourceFile.getVariableDeclarations()[0];
      assert(varDecl != null, "Expected variable declaration");

      const validator = new FunctionValidator(varDecl, parseJSDocFromNode(varDecl));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should validate function expression params", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param a - First number
         * @param b - Second number
         * @returns The sum
         */
        export const add = function(a: number, b: number): number {
          return a + b;
        };
      `);

      const varDecl = sourceFile.getVariableDeclarations()[0];
      assert(varDecl != null, "Expected variable declaration");

      const validator = new FunctionValidator(varDecl, parseJSDocFromNode(varDecl));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect missing nested params in arrow function", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param options - The options
         * @returns The result
         */
        export const connect = (options: { host: string; port: number }): string => options.host;
      `);

      const varDecl = sourceFile.getVariableDeclarations()[0];
      assert(varDecl != null, "Expected variable declaration");

      const validator = new FunctionValidator(varDecl, parseJSDocFromNode(varDecl));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.host" });
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.port" });
    });

    it("should validate optional param with interface reference", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          host: string;
          port: number;
        }

        /**
         * @public
         * @param options - The options
         * @param options.host - The host
         * @param options.port - The port
         * @returns The result
         */
        export function connect(options?: Options): string {
          return options?.host ?? "";
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect missing nested params for optional param with interface reference", () => {
      const sourceFile = createTSSourceFile(`
        interface Options {
          host: string;
          port: number;
        }

        /**
         * @public
         * @param options - The options
         * @returns The result
         */
        export function connect(options?: Options): string {
          return options?.host ?? "";
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.host" });
      expect(result.errors).toContainEqual({ type: "missing_param", target: "options.port" });
    });

    it("should validate optional param with type alias reference", () => {
      const sourceFile = createTSSourceFile(`
        type Options = {
          host: string;
          port: number;
        };

        /**
         * @public
         * @param options - The options
         * @param options.host - The host
         * @param options.port - The port
         * @returns The result
         */
        export function connect(options?: Options): string {
          return options?.host ?? "";
        }
      `);

      const fn = sourceFile.getFunctions()[0];
      assert(fn != null, "Expected function");

      const validator = new FunctionValidator(fn, parseJSDocFromNode(fn));
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should detect missing params in arrow function", () => {
      const sourceFile = createTSSourceFile(`
        /**
         * @public
         * @param a - First number
         * @returns The sum
         */
        export const add = (a: number, b: number): number => a + b;
      `);

      const varDecl = sourceFile.getVariableDeclarations()[0];
      assert(varDecl != null, "Expected variable declaration");

      const validator = new FunctionValidator(varDecl, parseJSDocFromNode(varDecl));
      const result = validator.validate();

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual({ type: "missing_param", target: "b" });
    });
  });

  describe("function that returns nothing", () => {
    function validateFunction(code: string, name = "run") {
      const fn = createTSSourceFile(code).getFunctionOrThrow(name);

      return new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();
    }

    it("should not require @returns when the function returns void", () => {
      const result = validateFunction(`
        /**
         * @public
         */
        export function run(): void {}
      `);

      expect(result.errors).toEqual([]);
    });

    it("should not require @returns when an async function returns nothing", () => {
      const result = validateFunction(`
        /**
         * @public
         */
        export async function run(): Promise<void> {}
      `);

      expect(result.errors).toEqual([]);
    });

    it("should still require @returns when the function returns a value", () => {
      const result = validateFunction(`
        /**
         * @public
         */
        export function run(): number {
          return 1;
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_returns", target: "returns" }]);
    });

    it("should require @returns when one of the overloads returns a value", () => {
      const firstOverload = createTSSourceFile(`
        /**
         * @public
         * @param value - The value
         */
        export function run(): void;
        export function run(value: number): number;
        export function run(value?: number): number | void {
          return value;
        }
      `)
        .getFunctionOrThrow("run")
        .getOverloads()[0];
      assert(firstOverload != null, "Expected an overload");

      const result = new FunctionValidator(firstOverload, parseJSDocFromNode(firstOverload)).validate();

      expect(result.errors).toEqual([{ type: "missing_returns", target: "returns" }]);
    });
  });

  describe("return type that TypeScript cannot read", () => {
    function validateFunction(code: string) {
      const fn = createTSSourceFile(code).getFunctions()[0];
      assert(fn != null, "Expected function");

      return new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();
    }

    it("should not compare when the code type is any", () => {
      const result = validateFunction(`
        declare const render: any;

        /**
         * @public
         * @returns {JSX.Element} The element
         */
        export function Page() {
          return render();
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should not compare when a part of the code type is any", () => {
      const result = validateFunction(`
        declare const fetchServer: any;

        /**
         * @public
         * @returns {Promise<Server>} The server
         */
        export async function createServer() {
          return fetchServer();
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should still compare when the code type is known", () => {
      const result = validateFunction(`
        /**
         * @public
         * @returns {string} The count
         */
        export function count(): number {
          return 1;
        }
      `);

      expect(result.errors).toEqual([
        { type: "invalid_returns", target: "returns", message: "Expected string, got number" },
      ]);
    });
  });

  describe("param with a type from outside the project", () => {
    function validateFunction(code: string) {
      const fn = createTSSourceFile(code).getFunctions()[0];
      assert(fn != null, "Expected function");

      return new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();
    }

    it("should not ask for the properties of a browser type", () => {
      const result = validateFunction(`
        /**
         * @public
         * @param response - The response to parse
         * @returns The body
         */
        export function parseResponse(response: Response): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should not ask for the properties of an array", () => {
      const result = validateFunction(`
        interface Options {
          ignoreErrors: Array<string>;
        }

        /**
         * @public
         * @param options - The options
         * @param options.ignoreErrors - The errors to ignore
         * @returns The config
         */
        export function buildConfig(options: Options): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should still ask for the properties of a type that the project declares", () => {
      const result = validateFunction(`
        interface Options {
          host: string;
        }

        /**
         * @public
         * @param options - The options
         * @returns The URL
         */
        export function connect(options: Options): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_param", target: "options.host" }]);
    });
  });

  describe("param whose type gets properties from another type", () => {
    function validateFunction(code: string) {
      const fn = createTSSourceFile(code).getFunctions()[0];
      assert(fn != null, "Expected function");

      return new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();
    }

    it("should accept a description of an inherited property", () => {
      const result = validateFunction(`
        interface BaseOptions {
          domain: string;
        }
        interface ConfigOptions extends BaseOptions {}

        /**
         * @public
         * @param options - The options
         * @param options.domain - The domain
         * @returns The config
         */
        export function createConfig(options: ConfigOptions): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should accept a description of a property of an intersection type", () => {
      const result = validateFunction(`
        interface Options {
          timeout: number;
        }

        /**
         * @public
         * @param options - The options
         * @param options.timeout - The timeout
         * @param options.suspense - To suspend or not
         * @returns The user
         */
        export function useUser(options: Options & { suspense?: boolean }): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should accept a description of a property of a utility type", () => {
      const result = validateFunction(`
        interface FetchOptions {
          baseUrl: string;
          timeout: number;
        }

        /**
         * @public
         * @param options - The options
         * @param options.baseUrl - The base URL
         * @returns The storage
         */
        export function useStorage(options: Omit<FetchOptions, "timeout">): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should still report a name that the type does not have", () => {
      const result = validateFunction(`
        interface BaseOptions {
          domain: string;
        }
        interface ConfigOptions extends BaseOptions {}

        /**
         * @public
         * @param options - The options
         * @param options.port - The port
         * @returns The config
         */
        export function createConfig(options: ConfigOptions): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([{ type: "unused_param", target: "options.port" }]);
    });

    it("should not report a name as unused when the type is any", () => {
      const result = validateFunction(`
        /**
         * @public
         * @param options - The options
         * @param options.icon - The icon
         * @returns Nothing
         */
        export function showToast(options: any): void {}
      `);

      expect(result.errors).toEqual([]);
    });
  });

  describe("destructured param described one by one", () => {
    function validateFunction(code: string) {
      const fn = createTSSourceFile(code).getFunctions()[0];
      assert(fn != null, "Expected function");

      return new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();
    }

    it("should accept a JSDoc that names each destructured property", () => {
      const result = validateFunction(`
        interface ImageProps {
          src: string;
          loader?: (src: string) => string;
          priority?: boolean;
        }

        /**
         * @public
         * @param props - The other image attributes
         * @param src - The image address
         * @param loader - The loader
         * @param priority - The priority
         * @returns The image
         */
        export function Image({ loader, priority, ...props }: ImageProps): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should report every destructured property when the JSDoc describes none of them", () => {
      const result = validateFunction(`
        interface Props {
          id: string;
          className?: string;
        }

        /**
         * @public
         * @returns The heading
         */
        export function HiddenHeading({ id, className }: Props): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([
        { type: "missing_param", target: "id" },
        { type: "missing_param", target: "className" },
      ]);
    });

    it("should report the properties of a second destructured parameter that has no name in the JSDoc", () => {
      const result = validateFunction(`
        interface Options {
          baseUrl: string;
        }
        interface Extra {
          retry: number;
        }

        /**
         * @public
         * @param options - The options
         * @param options.baseUrl - The base URL
         * @returns The result
         */
        export function fetch({ baseUrl }: Options, { retry }: Extra): string {
          return baseUrl;
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_param", target: "retry" }]);
    });

    it("should require the properties that go into the rest element, as the type shows them", () => {
      const result = validateFunction(`
        interface ImageProps {
          src: string;
          alt: string;
          loader?: (src: string) => string;
        }

        /**
         * @public
         * @param loader - The loader
         * @returns The image
         */
        export function Image({ loader, ...props }: ImageProps): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([
        { type: "missing_param", target: "src" },
        { type: "missing_param", target: "alt" },
      ]);
    });

    it("should not require a description of the rest element when its properties are described", () => {
      const result = validateFunction(`
        interface ImageProps {
          src: string;
          loader?: (src: string) => string;
        }

        /**
         * @public
         * @param loader - The loader
         * @param src - The image address
         * @returns The image
         */
        export function Image({ loader, ...props }: ImageProps): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should require a description of the rest element when the type does not show its properties", () => {
      const result = validateFunction(`
        /**
         * @public
         * @param method - The HTTP method
         * @returns The response
         */
        export function send({ method, ...init }: RequestInit): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_param", target: "init" }]);
    });

    it("should accept a description of the rest element when the type does not show its properties", () => {
      const result = validateFunction(`
        /**
         * @public
         * @param method - The HTTP method
         * @param init - The other request options
         * @returns The response
         */
        export function send({ method, ...init }: RequestInit): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should report a destructured property that has no description", () => {
      const result = validateFunction(`
        interface ImageProps {
          loader?: (src: string) => string;
          priority?: boolean;
        }

        /**
         * @public
         * @param loader - The loader
         * @returns The image
         */
        export function Image({ loader, priority }: ImageProps): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_param", target: "priority" }]);
    });

    it("should read the paths below a destructured property", () => {
      const result = validateFunction(`
        interface Props {
          options: {
            styles: string;
            allowUserSelect?: boolean;
          };
        }

        /**
         * @public
         * @param options - The options
         * @param options.styles - The styles
         * @returns The head
         */
        export function CommonHead({ options }: Props): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_param", target: "options.allowUserSelect" }]);
    });

    it("should use the property name when the property gets a local name", () => {
      const result = validateFunction(`
        interface Options {
          baseUrl: string;
        }

        /**
         * @public
         * @param baseUrl - The base URL
         * @returns The URL
         */
        export function fetch({ baseUrl: url }: Options): string {
          return url;
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should report a name that is not a destructured property", () => {
      const result = validateFunction(`
        interface Options {
          baseUrl: string;
        }

        /**
         * @public
         * @param baseUrl - The base URL
         * @param timeout - The timeout
         * @returns The URL
         */
        export function fetch({ baseUrl }: Options): string {
          return baseUrl;
        }
      `);

      expect(result.errors).toEqual([{ type: "unused_param", target: "timeout" }]);
    });

    it("should read the name as one object when it is also the name of a property", () => {
      const result = validateFunction(`
        interface DebounceClickProps {
          wait: number;
          capture?: string;
          options?: unknown;
        }

        /**
         * @public
         * @param options - The props
         * @param options.wait - The time to wait
         * @param options.capture - The event to capture
         * @param options.options - The debounce options
         * @returns The element
         */
        export function DebounceClick({ capture, wait, options }: DebounceClickProps): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should read the name as one object when it is also the name of the rest element", () => {
      const result = validateFunction(`
        interface Props {
          topBackgroundColor?: string;
          children: string;
        }

        /**
         * @public
         * @param props - The props
         * @param props.topBackgroundColor - The background color of the top area
         * @param props.children - The content
         * @returns The element
         */
        export function SafeAreaSpacing({ topBackgroundColor, children, ...props }: Props): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });
  });

  describe("param whose type refers to itself", () => {
    it("should not open the type again below itself", () => {
      const sourceFile = createTSSourceFile(`
        interface TreeNode {
          name: string;
          parent?: TreeNode;
        }

        /**
         * @public
         * @param node - The node
         * @returns The name
         */
        export function nameOf(node: TreeNode): string {
          return node.name;
        }
      `);

      const fn = sourceFile.getFunctionOrThrow("nameOf");
      const result = new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();

      expect(result.errors).toEqual([
        { type: "missing_param", target: "node.name" },
        { type: "missing_param", target: "node.parent" },
      ]);
    });

    it("should stop when two types refer to each other", () => {
      const sourceFile = createTSSourceFile(`
        interface Parent {
          child?: Child;
        }

        interface Child {
          parent?: Parent;
        }

        /**
         * @public
         * @param parent - The parent
         * @returns Nothing
         */
        export function visit(parent: Parent): void {}
      `);

      const fn = sourceFile.getFunctionOrThrow("visit");
      const result = new FunctionValidator(fn, parseJSDocFromNode(fn)).validate();

      expect(result.errors).toEqual([
        { type: "missing_param", target: "parent.child" },
        { type: "missing_param", target: "parent.child.parent" },
      ]);
    });
  });

  describe("overloaded function", () => {
    function validateFirstOverload(code: string) {
      const firstOverload = createTSSourceFile(code).getFunctionOrThrow("flex").getOverloads()[0];
      assert(firstOverload != null, "Expected an overload");

      return new FunctionValidator(firstOverload, parseJSDocFromNode(firstOverload)).validate();
    }

    it("should accept a JSDoc that describes the implementation signature", () => {
      const result = validateFirstOverload(`
        /**
         * @public
         * @param alignOrOptions - The alignment or the options
         * @param justify - The justification
         * @returns The style
         */
        export function flex(options: { align: string }): string;
        export function flex(align: string, justify?: string): string;
        export function flex(alignOrOptions: string | { align: string }, justify = "start"): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should require the parameters of the implementation when the JSDoc describes only a shorter overload", () => {
      const result = validateFirstOverload(`
        /**
         * @public
         * @returns The style
         */
        export function flex(): string;
        export function flex(justify: string): string;
        export function flex(justify?: string): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([{ type: "missing_param", target: "justify" }]);
    });

    it("should use the declaration that has the JSDoc when there is no implementation", () => {
      const result = validateFirstOverload(`
        /**
         * @public
         * @param align - The alignment
         * @returns The style
         */
        export declare function flex(align: string): string;
        export declare function flex(align: string, justify: string): string;
      `);

      expect(result.errors).toEqual([]);
    });

    it("should accept a return type that one signature has, when the parameters follow another signature", () => {
      const result = validateFirstOverload(`
        /**
         * @public
         * @param alignOrOptions - The alignment or the options
         * @returns {string} The style
         */
        export function flex(options: { align: string }): string;
        export function flex(alignOrOptions: string | { align: string }): unknown {
          return "";
        }
      `);

      expect(result.errors).toEqual([]);
    });

    it("should compare the parameters with the implementation, not with the closest overload", () => {
      const result = validateFirstOverload(`
        /**
         * @public
         * @param align - The alignment
         * @returns The style
         */
        export function flex(options: { align: string }): string;
        export function flex(align: string, justify?: string): string;
        export function flex(alignOrOptions: string | { align: string }, justify = "start"): string {
          return "";
        }
      `);

      expect(result.errors).toEqual([
        { type: "missing_param", target: "alignOrOptions" },
        { type: "missing_param", target: "justify" },
        { type: "unused_param", target: "align" },
      ]);
    });
  });
});
