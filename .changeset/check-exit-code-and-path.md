---
"docflow": patch
---

Fix `check` to exit with code 1 when a package cannot be checked, for example because it has no `tsconfig.json`. The other packages are still checked
Fix `check` to print the path of the file that declares a re-exported function (`src/split-bill.ts:splitBill`), not the path of the `index.ts` that re-exports it
