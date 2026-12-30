// npm に入れるファイルが、決めた一覧と同じことを確かめる。作業中のファイルを誤って公開しないため。
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
test('npm に入るファイル', () => {
  const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), a = JSON.parse(out), p = Array.isArray(a) ? a[0] : Object.values(a)[0];
  assert.deepEqual(p.files.map((x) => x.path).sort(), ['LICENSE', 'NOTICE.md', 'README.md', 'licenses/Apache-2.0.txt', 'licenses/IPADIC-COPYING.txt', 'licenses/SudachiDict-LEGAL.txt', 'licenses/UniDic-BSD.txt', 'model/sourubi-lite.bin', 'package.json', 'src/counters.js', 'src/index.d.ts', 'src/index.js', 'src/model.bin.d.ts']);
});
