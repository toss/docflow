import { isEmpty } from "es-toolkit/compat";
import { Node } from "ts-morph";
import { ParsedJSDoc } from "../../../../core/types/parser.types.js";
import { ValidationError, ValidationResult } from "../validate.types.js";
import { IsCheckedOnItsOwn, NOTHING_IS_CHECKED_ON_ITS_OWN } from "./utils/collect-property-signature-paths.js";

export abstract class Validator<TSNode extends Node> {
  constructor(
    readonly node: TSNode,
    protected readonly parsedJSDoc: ParsedJSDoc,
    protected readonly isCheckedOnItsOwn: IsCheckedOnItsOwn = NOTHING_IS_CHECKED_ON_ITS_OWN
  ) {}

  validate(): ValidationResult {
    const errors = this.collectErrors();
    return { errors, isValid: isEmpty(errors) };
  }

  protected abstract collectErrors(): ValidationError[];
}
