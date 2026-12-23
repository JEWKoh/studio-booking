// Test-only types for the few Node calls the contract and stylesheet tests make. @types/node is not a recorded
// package (DECISIONS.md D-01), so only what the tests use is declared here.
declare module 'node:fs' {
  export function readdirSync(path: string): string[];
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readFileSync(path: string): { subarray(start: number, end: number): { toString(encoding: 'hex'): string } };
  export function existsSync(path: string): boolean;
  export function statSync(path: string): { isDirectory(): boolean };
}
declare module 'node:path' {
  export function resolve(...parts: string[]): string;
  export function join(...parts: string[]): string;
}
declare module 'node:vm' {
  export function runInNewContext(code: string, context: object): unknown;
}
declare const process: { cwd(): string; env: Record<string, string | undefined> };
