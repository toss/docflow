---
"docflow": patch
---

Fix `check` to report a `@param` or `@property` name as unused only when it is certain that the type does not have it

- A name that one member of a union has (`Image | Color`) is no longer reported
- A name below a type that the caller decides (`T`, `T extends A ? B : C`, `Partial<T>`, `Record<string, X>`) or that nobody knows (`unknown`, `object`) is no longer reported
