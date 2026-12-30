export interface Segment { text: string; /** ひらがなの読み。漢字のない部分にはない */ ruby?: string; /** 0〜1。confidence: true のときだけ */ confidence?: number }
export interface RubyOptions { /** 自信度も返す */ confidence?: boolean; /** これより自信度が低い読みは付けない */ minConfidence?: number }
export class Sourubi { private constructor(); ruby(text: string, options?: RubyOptions): Segment[] }
export type ModelBytes = ArrayBuffer | SharedArrayBuffer | ArrayBufferView;
/** モデルの URL か、fetch の応答か、Blob か、モデルの中身。gzip のままでもよい */
export type ModelSource = string | { readonly href: string; readonly searchParams: unknown } | { readonly ok?: boolean; readonly status?: number; arrayBuffer(): Promise<ArrayBuffer> } | ModelBytes;
export function load(source: ModelSource | PromiseLike<ModelSource>): Promise<Sourubi>;
export function loadSync(bytes: ModelBytes): Sourubi;
