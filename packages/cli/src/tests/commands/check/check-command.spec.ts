import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CheckCommand } from "#commands/check/index";
import { createTestWorkspace, TestWorkspace } from "../../utils/create-test-workspace.js";

const DOCUMENTED_FUNCTION = `
  /**
   * @public
   * @returns One
   * @example
   * one();
   */
  export function one(): number { return 1; }
`;
const FUNCTION_WITHOUT_EXAMPLE = `
  /**
   * @public
   * @returns One
   */
  export function splitBill(): number { return 1; }
`;

describe("CheckCommand", () => {
  const originalCwd = process.cwd();
  let workspace: TestWorkspace;

  beforeEach(async () => {
    workspace = await createTestWorkspace();
    await workspace.write("package.json", {
      name: "test-workspace",
      private: true,
      workspaces: ["packages/*"],
      packageManager: "yarn@4.9.1",
    });
    await workspace.write("yarn.lock", "");
    await workspace.write("docflow.config.json", {
      project: { root: ".", packageManager: "yarn", workspace: { include: ["packages/*"], exclude: [] } },
      commands: {
        build: {
          outputDir: "docs",
          manifest: { enabled: false, prefix: "", path: "docs/manifest.json" },
          generator: { name: "vitepress", signatureLanguage: "typescript" },
        },
        check: {},
      },
    });

    process.chdir(workspace.root);
    vi.stubEnv("INIT_CWD", workspace.root);
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await workspace.cleanup();
  });

  async function writePackage(
    name: string,
    { packageJson, files }: { packageJson: Record<string, unknown>; files: Record<string, string> }
  ): Promise<void> {
    await workspace.write(`packages/${name}/package.json`, { name, version: "1.0.0", ...packageJson });
    await workspace.write(`packages/${name}/tsconfig.json`, { include: ["src"] });

    for (const [filePath, content] of Object.entries(files)) {
      await workspace.write(`packages/${name}/${filePath}`, content);
    }
  }

  async function runCheck(): Promise<{ exitCode: number; output: string }> {
    const lines: string[] = [];
    const collectLine = (line: string) => {
      lines.push(line);
    };
    vi.spyOn(console, "log").mockImplementation(collectLine);
    vi.spyOn(console, "error").mockImplementation(collectLine);

    const exitCode = await new CheckCommand().execute();

    return { exitCode, output: lines.join("\n") };
  }

  it("should exit with 0 when every export is documented", async () => {
    await writePackage("ok", {
      packageJson: { exports: { ".": "./src/index.ts" } },
      files: { "src/index.ts": DOCUMENTED_FUNCTION },
    });

    const { exitCode, output } = await runCheck();

    expect(output).toContain("✅ ok has JSDoc for all exports");
    expect(exitCode).toBe(0);
  });

  it("should exit with 1 when a package cannot be checked, and still check the other packages", async () => {
    await workspace.write("packages/broken/package.json", { name: "broken", main: "./src/index.ts" });
    await writePackage("ok", {
      packageJson: { main: "./src/index.ts" },
      files: { "src/index.ts": DOCUMENTED_FUNCTION },
    });

    const { exitCode, output } = await runCheck();

    expect(output).toContain("Failed to check broken: tsconfig.json not found in packages/broken");
    expect(output).toContain("✅ ok has JSDoc for all exports");
    expect(exitCode).toBe(1);
  });

  it("should print the file that declares a re-exported function", async () => {
    await writePackage("barrel", {
      packageJson: { main: "./src/index.ts" },
      files: {
        "src/index.ts": `export { splitBill } from "./split-bill";`,
        "src/split-bill.ts": FUNCTION_WITHOUT_EXAMPLE,
      },
    });

    const { output } = await runCheck();

    expect(output).toContain("- packages/barrel/src/split-bill.ts:splitBill - missing @example");
  });

  it("should print the file that re-exports a function from node_modules", async () => {
    await writePackage("barrel", {
      packageJson: { main: "./src/index.ts" },
      files: {
        "src/index.ts": `export { splitBill } from "lib";`,
        "node_modules/lib/package.json": JSON.stringify({ name: "lib", types: "./index.d.ts" }),
        "node_modules/lib/index.d.ts": `export declare function splitBill(total: number): number;`,
      },
    });

    const { output } = await runCheck();

    expect(output).toContain("- packages/barrel/src/index.ts:splitBill - missing @public");
  });
});
