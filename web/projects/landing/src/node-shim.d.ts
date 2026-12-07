// Node.js API-lərinin SSR serverində istifadə olunan kiçik hissəsi (@types/node asılılığı yoxdur — dependency policy).
declare const process: { env: Record<string, string | undefined> };

declare class Buffer extends Uint8Array {
  static from(data: ArrayBuffer | string): Buffer;
}

interface ImportMeta {
  readonly dirname: string;
  readonly url: string;
}

declare module 'node:events' {
  export class EventEmitter {
    on(event: string, listener: (...args: unknown[]) => void): this;
  }
}

declare module 'node:stream' {
  import { EventEmitter } from 'node:events';
  export class Readable extends EventEmitter {
    pipe<T>(destination: T): T;
  }
  export class Writable extends EventEmitter {
    end(chunk?: string | Uint8Array): this;
  }
}

declare module 'node:http' {
  import { Readable, Writable } from 'node:stream';
  export type IncomingHttpHeaders = Record<string, string | string[] | undefined>;
  export class IncomingMessage extends Readable {
    url?: string;
    method?: string;
    headers: IncomingHttpHeaders;
    statusCode?: number;
    socket: { remoteAddress?: string };
  }
  export class ServerResponse extends Writable {
    headersSent: boolean;
    statusCode: number;
    setHeader(name: string, value: string): this;
    writeHead(status: number, headers?: Record<string, string | string[] | number | undefined>): this;
  }
  export class ClientRequest extends Writable {}
  export interface Server {
    listen(port: number, callback?: () => void): Server;
  }
  export function createServer(handler: (req: IncomingMessage, res: ServerResponse) => void): Server;
  export function request(
    url: URL,
    options: { method?: string; headers?: IncomingHttpHeaders },
    callback: (res: IncomingMessage) => void,
  ): ClientRequest;
}

declare module 'node:https' {
  export { request } from 'node:http';
}

declare module 'node:fs' {
  import { Readable } from 'node:stream';
  export function existsSync(path: string): boolean;
  export function statSync(path: string): { isFile(): boolean; isDirectory(): boolean };
  export function createReadStream(path: string): Readable;
  export function readFileSync(path: string): Buffer;
}

declare module 'node:zlib' {
  export const constants: { BROTLI_PARAM_QUALITY: number; BROTLI_PARAM_SIZE_HINT: number };
  export function brotliCompressSync(data: Uint8Array, options?: { params?: Record<number, number> }): Buffer;
  export function gzipSync(data: Uint8Array, options?: { level?: number }): Buffer;
}

declare module 'node:path' {
  export const sep: string;
  export function extname(path: string): string;
  export function join(...paths: string[]): string;
  export function normalize(path: string): string;
  export function resolve(...paths: string[]): string;
}
