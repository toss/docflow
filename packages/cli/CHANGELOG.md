# docflow

## 0.1.2

### Patch Changes

- 5b781f8: Fix `check` to report a `@param` or `@property` name as unused only when it is certain that the type does not have it
  - A name that one member of a union has (`Image | Color`) is no longer reported
  - A name below a type that the caller decides (`T`, `T extends A ? B : C`, `Partial<T>`, `Record<string, X>`) or that nobody knows (`unknown`, `object`) is no longer reported

- d8a125b: Fix `check` to see every property of an exported object, not only `name: value`
  - A shorthand property (`{ timer }`), a method, a getter, a quoted name, and a property that is spread from another object are no longer reported as unused
  - A missing `@property` for a shorthand property, a method, or a getter is now reported
  - An object with `as const` or `satisfies` is now checked

## 0.1.1

### Patch Changes

- c840cac: Fix `check` to exit with code 1 when a package cannot be checked, for example because it has no `tsconfig.json`. The other packages are still checked
  Fix `check` to print the path of the file that declares a re-exported function (`src/split-bill.ts:splitBill`), not the path of the `index.ts` that re-exports it

## 0.1.0

### Minor Changes

- cb0fbb7: ### Features
  - `check`: add `commands.check.rules` to set the level of each rule (`"off" | "warn" | "error"`). A warning is printed, but it does not change the exit code
  - `check`: add the `example` rule. It reports a `@public` function that has no `@example` (default: `"warn"`)
  - `check`: accept a JSDoc block on a member of an interface or an object type in place of a `@property` tag. `build` already shows that comment in the signature
  - `check`: accept a destructured parameter that is described property by property (`@param baseUrl`), as well as one named object (`@param options.baseUrl`)
  - Read `@return` as `@returns`

  ### Bug Fixes
  - `check`: check an overloaded function as one function. It was reported one time for each declaration, and a JSDoc on the implementation was not found
  - `check`: do not require the properties of a type from a library or from TypeScript itself (for example `Response`, `AbortSignal`, an array)
  - `check`: do not report a described name as unused when the real type has it (an inherited property, or a property of an intersection or utility type)
  - `check`: report a destructured parameter that has no description at all. Before, it passed
  - `check`: read the type to find the properties that go into a rest element (`{ loader, ...props }`)
  - `check`: stop at a type that refers to itself (`interface TreeNode { parent?: TreeNode }`). It was read until the stack overflowed, and the whole package failed

  ### Behavior Changes
  - `check`: does not compare the `@returns` type with the return type in the code any more. The types were compared as text, so the same type written another way was reported as different
  - `check`: a function that returns nothing (`void`, `undefined`, `never`, `Promise<void>`) does not need a `@returns` tag
  - `check`: a method of an object type (`type A = { run(): void }`) needs a `@property` tag, as a method of an interface does
  - `check`: the parameters of an overloaded function are compared with the implementation, which has the parameters of every overload
  - `check`: the properties of a type that an entry point exports are required at the type only, not again at each function or type that uses it

### Patch Changes

- 1bd6859: Lower the minimum Node version to 22, and stop asking for Yarn 4 to install the package. Nothing needed Node 22.15.1 in particular, and the package works with any package manager

## 0.0.6

### Patch Changes

- 5bb22eb: fix: group barrel re-exports by declaration source file to prevent same-named symbols from being incorrectly merged

## 0.0.5

### Patch Changes

- 7740dee: resolve absolute import paths in extracted type signatures

## 0.0.4

### Patch Changes

- 3e5d873: Fix resolve optional and type-reference property paths in JSDoc validator
  Fix match JSDoc params with destructured parameters

## 0.0.3

### Patch Changes

- 6dfd8b9: export PropertyData type

## 0.0.2

### Patch Changes

- db6fd69: ### Features
  - Support `@property` tag for JSDoc parsing (#21)
  - Add `@param`, `@property`, `@returns` validation to `check` command (#20)
  - Support running commands from subdirectories in monorepo (#15)
  - Improve `extractSignature` to include JSDoc comments (#22)
  - Improve config usability (#9)

  ### Bug Fixes
  - Escape `<`, `>` inside backtick content (#25)
  - Fix barrel re-export with multiple file names (#24)
  - Fix JSDoc tag name and description merging (#23)
  - Fix JSDoc parameter parsing for deeply nested parameters (#16)
  - Remove root tsconfig fallback and add error handling for package tsconfig resolution (#14)
  - Fix tag value trim
  - Add shebang to CLI entry point (#8)
