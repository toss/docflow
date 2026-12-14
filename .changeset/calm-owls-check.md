---
"docflow": patch
---

### Features

- `check`: add `commands.check.rules` to set the level of each rule (`"off" | "warn" | "error"`). A warning is printed, but it does not change the exit code
- `check`: add the `example` rule. It reports a `@public` function that has no `@example` (default: `"warn"`)
- `check`: accept a JSDoc block on a member of an interface or an object type in place of a `@property` tag. `build` already shows that comment in the signature
- `check`: accept a destructured parameter that is described property by property (`@param baseUrl`), as well as one named object (`@param options.baseUrl`)
- Read `@return` as `@returns`

### Bug Fixes

- `check`: check an overloaded function as one function. It was reported one time for each declaration, and a JSDoc on the implementation was not found
- `check`: do not require the properties of a type from a library or from TypeScript itself (for example `Response`, `AbortSignal`, an array)
- `check`: do not report a described name as unused when the real type has it (an inherited property, or a property of an intersection or utility type)
- `check`: do not compare a `@returns` type with a code type that has `any`. Such a type could not be read
- `check`: report a destructured parameter that has no description at all. Before, it passed
- `check`: read the type to find the properties that go into a rest element (`{ loader, ...props }`)
- `check`: stop at a type that refers to itself (`interface TreeNode { parent?: TreeNode }`). It was read until the stack overflowed, and the whole package failed

### Behavior Changes

- `check`: a `@returns` type that differs from the code is now a warning, because `rules.returnsType` defaults to `"warn"`. Set it to `"error"` to make `check` fail as before
- `check`: a function that returns nothing (`void`, `undefined`, `never`, `Promise<void>`) does not need a `@returns` tag
- `check`: a method of an object type (`type A = { run(): void }`) needs a `@property` tag, as a method of an interface does
- `check`: the parameters of an overloaded function are compared with the implementation, which has the parameters of every overload
- `check`: the properties of a type that an entry point exports are required at the type only, not again at each function or type that uses it
