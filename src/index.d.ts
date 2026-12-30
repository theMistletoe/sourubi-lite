export interface Segment { text: string; /** ひらがなの読み。漢字のない部分にはない */ ruby?: string; /** 0〜1。confidence: true のときだけ */ confidence?: number }
export interface RubyOptions { /** 自信度も返す */ confidence?: boolean; /** これより自信度が低い読みは付けない */ minConfidence?: number }
export class Sourubi { private constructor(); ruby(text: string, options?: RubyOptions): Segment[] }
export function load(source: string | URL | ArrayBuffer | ArrayBufferView | Response): Promise<Sourubi>;
export function loadSync(bytes: ArrayBuffer | ArrayBufferView): Sourubi;
