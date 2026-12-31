// package.json の版が npm にまだないかを調べ、GitHub Actions の出力の形で書き出す。
import { readFileSync } from 'node:fs';
const { name, version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url)));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`版の形が違います: ${version}`);
const r = await fetch(`${process.env.NPM_REGISTRY ?? 'https://registry.npmjs.org'}/${name}`);
if (!r.ok && r.status !== 404) throw new Error(`npm の応答: ${r.status}`);
// 最初の版は npm の決まりで手で公開する。それまでは何もしない。
const versions = r.ok ? Object.keys((await r.json()).versions ?? {}) : null, publish = !!versions && !versions.includes(version);
console.error(!versions ? `${name} は npm にまだありません。最初の版は手で公開してください（docs/release.md）。` : publish ? `${version} を公開します。` : `${version} は公開済みです。`);
console.log(`version=${version}\npublish=${publish}`);
