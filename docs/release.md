# 新しい版の出し方

`package.json` の `version` を上げた変更が `main` に入ると、[publish.yml](../.github/workflows/publish.yml) が試験を通し、npm に公開して、GitHub のリリースを作ります。版を上げない変更では何も公開しません。

版は次のコマンドで上げ、変わった2つのファイルをプルリクエストに含めます。

```bash
npm version patch --no-git-tag-version
```

npm の鍵は GitHub に置いていません。npm の Trusted publishing で、このリポジトリの `publish.yml` からの公開だけを認めています。

Hugging Face のファイルは自動では変わりません。`huggingface/assemble.sh <利用者名>` で作ったものをアップロードします。

デモのページは `site/` にあります。GitHub Pages には、変更が `main` に入ると [pages.yml](../.github/workflows/pages.yml) が自動で置きます。リポジトリの Settings > Pages で、Source を GitHub Actions にしておきます。

## 最初に一度だけ行う設定

npm の決まりで、最初の版は手で公開します。そのあとで、自動の公開を認めます。

```bash
npm publish
```

```bash
npx "npm@^11.15.0" trust github sourubi-lite --file publish.yml --repo theMistletoe/sourubi-lite --allow-publish
```
