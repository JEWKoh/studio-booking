// Test-only types for the few Node calls the contract tests make. @types/node is not a recorded package
// (DECISIONS.md D-01), so only what the tests use is declared here.
declare module 'node:fs' {
  export function readdirSync(path: string): string[];
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
declare module 'node:path' {
  export function resolve(...parts: string[]): string;
}
declare const process: { cwd(): string };
