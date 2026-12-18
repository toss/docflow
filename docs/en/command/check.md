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
- Functions with missing `@returns` tags

### Validation Targets

The following declaration types are validated:

- **Function declarations** (`function`, arrow functions, function expressions): Validates `@param` and `@returns` tags.
- **Interfaces** (`interface`): Validates `@property` tags for properties and methods.
- **Type aliases** (`type`): Validates `@property` tags for properties and methods in object type literals.
- **Object literals** (`const obj = { ... }`): Validates `@property` tags for properties and methods.

#### How to write the JSDoc

- **Destructured parameters**: Describe each property by its name, or give the object a name.

  ```ts
  // One by one
  /**
   * @public
   * @param baseUrl - The base URL
   */
  export function request({ baseUrl }: Options) {}

  // As one object
  /**
   * @public
   * @param options - The options
   * @param options.baseUrl - The base URL
   */
  export function request({ baseUrl }: Options) {}
  ```

  For a rest element (`{ baseUrl, ...rest }`), describe the properties that go into it. When its type does not show them, for example a type from a package, describe the rest element itself (`@param rest`).

- **Types with unknown names**: A name is reported as `unused` only when it is certain that the type does not have it.

  ```ts
  interface User {
    id: string;
  }

  // Reported: `User` has no `nickname`
  /**
   * @public
   * @param user - The user to greet
   * @param user.id - The id of the user
   * @param user.nickname - The nickname
   */
  export function greetUser(user: User): void {}

  // Not reported: the caller can pass a value that has a `nickname`
  /**
   * @public
   * @param user - The user to greet
   * @param user.id - The id of the user
   * @param user.nickname - The nickname
   */
  export function greetAnyone<T extends User>(user: T): void {}
  ```

  Only the first function gives `unused @param 'user.nickname'`. A type that takes any name, such as `Record<string, string>`, and a type that shows no properties, such as `unknown`, are not reported either.

- **Overloaded functions**: Write one JSDoc on any of the declarations. Describe the parameters by the names of the implementation, the last declaration that has a body. It accepts every overload, so it has the parameters of all of them.

  ```ts
  /**
   * @public
   * @param dateOrTimestamp - The date, or the time in milliseconds
   * @returns The formatted date
   */
  export function formatDate(date: Date): string;
  export function formatDate(timestamp: number): string;
  export function formatDate(dateOrTimestamp: Date | number): string {
    // ...
  }
  ```

  With the name of the first overload (`date`), `check` reports `missing @param for 'dateOrTimestamp'` and `unused @param 'date'`.

- **Members with their own comment**: A member of an interface or an object type that has its own JSDoc block needs no `@property` tag. The generated document shows that comment in the signature.

  ```ts
  /**
   * @public
   */
  export interface FetchOptions {
    /** The address to send the request to. */
    url: string;
    /** The longest time to wait, in milliseconds. */
    timeoutMs?: number;
  }
  ```

  With `@signature`, the document shows the signature that you wrote instead of the code, so the member comments are not shown and `@property` tags are needed.

- **Functions that return nothing**: A function whose return type is `void`, `undefined`, `never`, or `Promise<void>` needs no `@returns` tag.

  ```ts
  /**
   * @public
   * @param message - The message to log
   */
  export function log(message: string): void {}
  ```

#### What is not reported

- A missing description of a property that is spread from another object (`{ ...shared }`), or that has a computed name (`{ [key]: value }`).
- The properties of a library or built-in type, such as `Response`, `AbortSignal`, or an array.
- The properties of a type that an entry point also exports. They are reported at that type.
- A description of a property that the real type has but the code does not write, for example an inherited one.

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

| Rule       | Default   | Reports                                       |
| ---------- | --------- | --------------------------------------------- |
| `public`   | `"error"` | `missing @public`                             |
| `param`    | `"error"` | `missing @param`, `unused @param`             |
| `property` | `"error"` | `missing @property`, `unused @property`       |
| `returns`  | `"error"` | `missing @returns`                            |
| `example`  | `"warn"`  | `missing @example` (functions with `@public`) |

The other rules check only declarations with `@public`. With `public: "off"`, a declaration without `@public` is not checked at all.

```javascript
// Adopting check step by step: report a missing @public as a warning first
export default {
  commands: {
    check: {
      rules: {
        public: "warn",
      },
    },
  },
};
```
