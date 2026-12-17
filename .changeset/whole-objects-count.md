---
"docflow": patch
---

Fix `check` to see every property of an exported object, not only `name: value`

- A shorthand property (`{ timer }`), a method, a getter, a quoted name, and a property that is spread from another object are no longer reported as unused
- A missing `@property` for a shorthand property, a method, or a getter is now reported
- An object with `as const` or `satisfies` is now checked
