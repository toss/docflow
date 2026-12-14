import { Command } from "clipanion";
import { isEmpty } from "es-toolkit/compat";
import path from "path";
import { loadConfig } from "../../config/load-config.js";
import { getPackageEntryPoints } from "../../core/entry-point.js";
import { getTsConfigPath } from "../../core/get-ts-config-path.js";
import { getTsProject } from "../../core/get-ts-project.js";
import { ExportDeclaration } from "../../core/types/parser.types.js";
import { excludeBarrelReExports } from "../../core/parser/source/exclude-barrel-re-exports.js";
import { getExportedDeclarationsBySourceFile } from "../../core/parser/source/get-exported-declarations-by-sourcefile.js";
import { isExportSourceFile } from "../../core/parser/source/is-export-source-file.js";
import { createPackageManager } from "../../package-manager/create-package-manager.js";
import { isTargetPackage } from "../../package-manager/utils/is-target-package.js";
import { getWorkingDirectory } from "../../utils/get-working-directory.js";
import { pickIssuesByLevel } from "./pick-issues-by-level.js";
import { ValidationIssue, validateExports } from "./validate/validate-exports.js";
import { ValidationError } from "./validate/validate.types.js";

export class CheckCommand extends Command {
  static paths = [[`check`]];

  async execute(): Promise<number> {
    const { checkConfig, projectConfig, projectRoot, targetPackages } = await loadContext();

    if (isEmpty(targetPackages)) {
      printNoPackagesFound(projectConfig.workspace.include, projectConfig.root, projectConfig.packageManager);
      return 1;
    }

    let hasErrors = false;
    for (const pkg of targetPackages) {
      console.log(`📝 ${pkg.name} processing...`);

      try {
        const exportDeclarations = findEntryPointExports(projectRoot, pkg.location, checkConfig.entryPoints);
        const { issues } = validateExports(exportDeclarations, projectConfig.root);
        const errors = pickIssuesByLevel(issues, checkConfig.rules, "error");
        const warnings = pickIssuesByLevel(issues, checkConfig.rules, "warn");

        printResult(pkg.name, { errors, warnings });
        hasErrors ||= !isEmpty(errors);
      } catch (error) {
        console.error(`Failed to check ${pkg.name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return hasErrors ? 1 : 0;
  }
}

async function loadContext() {
  const root = getWorkingDirectory();
  const config = await loadConfig(root);
  const projectRoot = path.resolve(root, config.project.root);
  const projectConfig = config.project;
  const checkConfig = config.commands.check;
  const packageManager = createPackageManager(projectConfig.packageManager, projectRoot);
  const packages = packageManager.getPackages();

  const targetPackages = packages.filter(pkg =>
    isTargetPackage(pkg, {
      include: projectConfig.workspace.include,
      exclude: projectConfig.workspace.exclude,
    })
  );

  return {
    checkConfig,
    projectConfig,
    projectRoot,
    targetPackages,
  };
}

function findEntryPointExports(
  projectRoot: string,
  packageLocation: string,
  entryPointsInConfig: string[] | undefined
): ExportDeclaration[] {
  const project = getTsProject(getTsConfigPath(projectRoot, packageLocation));
  const packagePath = path.resolve(projectRoot, packageLocation);
  const entryPoints = entryPointsInConfig ?? getPackageEntryPoints(packagePath);

  const entryPointFiles = project
    .getSourceFiles()
    .filter(file => entryPoints.some(entryPoint => file.getFilePath().includes(entryPoint)));
  const exportsOfEachFile = entryPointFiles.filter(isExportSourceFile).flatMap(getExportedDeclarationsBySourceFile);

  return excludeBarrelReExports(exportsOfEachFile);
}

function printResult(
  packageName: string,
  { errors, warnings }: { errors: ValidationIssue[]; warnings: ValidationIssue[] }
): void {
  if (isEmpty(errors) && isEmpty(warnings)) {
    console.log(`✅ ${packageName} has JSDoc for all exports`);
    return;
  }

  if (!isEmpty(errors)) {
    printIssues(`❌ ${packageName} has missing JSDoc:`, errors);
  }

  if (!isEmpty(warnings)) {
    printIssues(`⚠️ ${packageName} has JSDoc warnings:`, warnings);
  }
}

function printNoPackagesFound(include: string[], root: string, packageManager: string) {
  console.error("❌ not found packages");
  console.error("check your config:");
  console.error(`  - workspace.include: ${JSON.stringify(include)}`);
  console.error(`  - project root: ${root}`);
  console.error(`  - package manager: ${packageManager}`);
}

function printIssues(title: string, issues: ValidationIssue[]): void {
  console.log(title);

  issues.forEach(issue => {
    issue.errors.forEach(error => {
      const message = formatErrorMessage(error);
      console.log(`  - ${issue.relativePath}:${issue.exportDeclaration.symbolName} - ${message}`);
    });
  });
}

function formatErrorMessage(error: ValidationError): string {
  switch (error.type) {
    case "missing_public":
      return "missing @public";
    case "missing_param":
      return `missing @param for '${error.target}'`;
    case "unused_param":
      return `unused @param '${error.target}'`;
    case "missing_property":
      return `missing @property for '${error.target}'`;
    case "unused_property":
      return `unused @property '${error.target}'`;
    case "missing_returns":
      return "missing @returns";
    case "invalid_returns":
      return error.message ?? "invalid @returns";
    case "missing_example":
      return "missing @example";
  }
}
