// TypeScript 6.0's TS2882 ("side-effect import of a module with no type
// declarations") flags plain `import './globals.css'` — Next 15.5's internal
// typecheck suppression list predates that diagnostic. This ambient
// declaration is the standard fix, independent of Next's own handling.
declare module '*.css'
