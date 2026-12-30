import kuromoji from 'kuromoji';
import { fileURLToPath } from 'node:url';
const dicPath = fileURLToPath(new URL('../../node_modules/kuromoji/dict', import.meta.url));
export async function tokenizeAll(texts) {
  const t = await new Promise((ok, ng) =>
    kuromoji.builder({ dicPath }).build((e, v) => (e ? ng(e) : ok(v))));
  return texts.map((s) => t.tokenize(s).map((w) => [w.surface_form, w.reading && w.reading !== '*' ? w.reading : null]));
}
