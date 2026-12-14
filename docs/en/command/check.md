# docflow check

Finds and reports exported functions, classes, interfaces, and types that are missing `@public` JSDoc tags or have incomplete `@param`/`@property`/`@returns` documentation.

## Examples

### Basic Usage

Checks for missing JSDoc on exports in all packages in the current workspace.

```bash
docflow check
```

### Check Specific Entry Points Only

Field used when entry points to check are specified in the configuration file.

```javascript
export default {
  commands: {
    check: {
      entryPoints: ["packages/core/src/index.ts"],
    },
  },
};
```

## Internal Operation

Documenting all APIs at once is difficult. This command is used to check for missed parts while progressively documenting.

The `check` command examines exported declarations in each package and reports:

- Declarations missing `@public` tags
- Functions with missing or extraneous `@param` tags
- Interfaces, type aliases, and object literals with missing or extraneous `@property` tags
- Functions with missing `@returns` tags or mismatched return types

### Validation Targets

The following declaration types are validated:

- **Function declarations** (`function`, arrow functions, function expressions): Validates `@param` and `@returns` tags.
- **Interfaces** (`interface`): Validates `@property` tags for properties and methods.
- **Type aliases** (`type`): Validates `@property` tags for properties in object type literals.
- **Object literals** (`const obj = { ... }`): Validates `@property` tags for properties.

Functions are read in these ways:

- **Overloaded functions**: Checked as one function. The JSDoc can be on any of the declarations. The parameters are compared with the implementation, which has the parameters of every overload. The return type is correct when it is the return type of one of the declarations.
- **Destructured parameters**: Describe each property by its name (`@param baseUrl`), or give the object a name and describe it as one object (`@param options`, `@param options.baseUrl`). With no description at all, each property is reported as missing. For a rest element (`{ baseUrl, ...rest }`), `check` reads the type to see which properties go into it and asks for those. When the type does not show them, for example a type from a package, it asks for a description of the rest element itself (`@param rest`).
- **Types from outside the project**: `check` asks for the properties of a parameter only when the project declares its type. It does not ask for the properties of a library type or a built-in type such as `Response`, `AbortSignal`, or an array.
- **Types that are checked on their own**: When a parameter or a property has a type that the package also exports from an entry point, `check` does not ask for the properties of that type again. They are described at the type, and `check` reports them there when they are missing. For a type that is not exported, the properties are asked for where the type is used.
- **Unused names**: A described name is unused only when the real type does not have it. A description of an inherited property (`extends`) or of a property from an intersection or utility type (`A & B`, `Omit<A, "x">`) is accepted. When the type resolves to `any`, the name is accepted too.
- **Functions that return nothing**: A function whose return type is `void`, `undefined`, `never`, or `Promise<void>` does not need a `@returns` tag. Every other function needs it, a component included.
- **Return types**: The `@returns` type is not compared when the return type in the code has `any`. `check` does not read the types of dependencies, so a type from a package shows as `any`.

A member needs no `@property` tag when its own comment already appears in the generated document:

- **Interfaces and type aliases**: A member that has a JSDoc block of its own. `build` prints it in the signature. This does not apply when the declaration has a `@signature` tag, because that tag replaces the signature from the code.

### Internal Process

The internal procedure when the `docflow check` command is executed is as follows:

1. **Load Configuration File**: Read project settings from the `docflow.config.js` file.
2. **Explore Workspace Packages**: Find target packages according to configured include/exclude patterns.
3. **Process Each Package**:
   - Load TypeScript configuration and parse source files
   - Filter only entry point files (default is main, module, exports fields in package.json)
   - Extract only exported declarations, excluding barrel re-exports
   - Find and report declarations without `@public` JSDoc tags
   - For declarations with `@public` tags, validate `@param`/`@property` and `@returns` tags

### Output Example

Shows check results in the following format:

```bash
npx docflow check
📝 core processing...
❌ core has missing JSDoc:
  - packages/core/index.ts:fetchData - missing @public
  - packages/core/utils.ts:processData - missing @param for 'input'
  - packages/core/utils.ts:processData - missing @returns
  - packages/core/types.ts:Config - missing @property for 'host'

📝 math processing...
✅ math has JSDoc for all exports
```

- ✅ When all exports have `@public` tags and pass `@param`/`@property`/`@returns` validation
- ❌ When there are issues, shows file path, symbol name, and error message
- ⚠️ When a rule with the level `"warn"` finds an issue. The exit code does not change. See the [`rules`](#rules) option.

```bash
⚠️ core has JSDoc warnings:
  - packages/core/utils.ts:processData - missing @example
```

### Error Types

| Error                            | Description                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `missing @public`                | The `@public` tag is missing. A declaration with `@deprecated` needs it too.                                 |
| `missing @param for '<name>'`    | A `@param` tag is missing for a function parameter that exists in code.                                      |
| `unused @param '<name>'`         | A `@param` tag exists for a function parameter that does not exist in code.                                  |
| `missing @property for '<name>'` | A `@property` tag is missing for a property that exists in code.                                             |
| `unused @property '<name>'`      | A `@property` tag exists for a property that does not exist in code.                                         |
| `missing @returns`               | The function is missing a `@returns` tag. `@return` is read the same way.                                    |
| `Expected <type>, got <type>`    | The `@returns` tag type does not match the actual return type.                                               |
| `missing @example`               | A `@public` function is missing an `@example` tag. A code block in the description does not replace the tag. |

## Configuration Options

### entryPoints

- **Type**: `string[]`
- **Default**: Auto-detected from main, module, exports in package.json
- **Description**: Entry point files to check. If not specified, automatically finds them from package.json.

### rules

- **Type**: `{ [rule]: "off" | "warn" | "error" }`
- **Description**: The level of each rule. Use it to adopt `check` step by step.
  - `"off"`: Does not report.
  - `"warn"`: Reports with ⚠️. The exit code does not change.
  - `"error"`: Reports with ❌. The command exits with code 1.

| Rule          | Default   | Reports                                       |
| ------------- | --------- | --------------------------------------------- |
| `public`      | `"error"` | `missing @public`                             |
| `param`       | `"error"` | `missing @param`, `unused @param`             |
| `property`    | `"error"` | `missing @property`, `unused @property`       |
| `returns`     | `"error"` | `missing @returns`                            |
| `returnsType` | `"warn"`  | `Expected <type>, got <type>`                 |
| `example`     | `"warn"`  | `missing @example` (functions with `@public`) |

```javascript
export default {
  commands: {
    check: {
      rules: {
        public: "warn",
        returnsType: "off",
        example: "error",
      },
    },
  },
};
```
