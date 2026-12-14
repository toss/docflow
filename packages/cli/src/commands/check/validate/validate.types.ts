type ValidationErrorType =
  | "missing_public"
  | "missing_param"
  | "unused_param"
  | "missing_property"
  | "unused_property"
  | "missing_returns"
  | "invalid_returns"
  | "missing_example";

export interface ValidationError {
  type: ValidationErrorType;
  target: string;
  message?: string;
}

export interface ValidationResult {
  errors: ValidationError[];
  isValid: boolean;
}
