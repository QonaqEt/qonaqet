// @types/node allowlist-də deyil: generatorun istifadə etdiyi Node API-lərinin kiçik tipləri.
declare module 'node:fs' {
  export function readFileSync(path: string | URL, encoding: 'utf8'): string;
  export function writeFileSync(path: string, data: string, encoding: 'utf8'): void;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
  export function readdirSync(path: string): string[];
  export function rmSync(path: string, options?: { recursive?: boolean }): void;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
}
declare module 'node:test' {
  export function test(name: string, fn: () => void | Promise<void>): void;
}
declare module 'node:assert/strict' {
  interface Assert {
    deepEqual(actual: unknown, expected: unknown, message?: string): void;
    match(value: string, pattern: RegExp, message?: string): void;
    doesNotMatch(value: string, pattern: RegExp, message?: string): void;
    throws(fn: () => unknown, error?: RegExp, message?: string): void;
  }
  const assert: Assert;
  export default assert;
}
declare const process: { argv: string[]; exit(code?: number): never };
declare const console: { error(...args: unknown[]): void; log(...args: unknown[]): void };
interface ImportMeta {
  url: string;
}
