// TypeScript resolves this generic fallback while Metro selects database.native.ts
// or database.web.ts for the target platform.
export * from './database.native';
