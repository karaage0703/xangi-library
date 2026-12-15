# xangi-libraryの構成とデータ管理

[README](../README.md) · [使い方・利用条件](usage.md)

## 構成と認証

xangiは [xangi-extension.json](../xangi-extension.json) の指定に従って `scripts/xangi-extension` を起動します。`src/main.mjs` がループバックアドレスの空きポートでHTTPサーバーを起動し、接続先をホストに通知します。

- `src/server.mjs` はホストから渡された `XANGI_EXTENSION_AUTH_TOKEN` でBearer認証を行います。トークンがなければ起動せず、認証に失敗したリクエストには401を返します。
- `ui/index.html` は検索画面と本棚を実装します。画面はホストのプロキシを通じて拡張にアクセスします。
- `src/ndl.mjs` は国立国会図書館の書籍・図版・OCRを、`src/foreign.mjs` は青空文庫、Open Library、大阪市立図書館を扱います。
- `src/images.mjs` は許可した配信元とパスに一致する縮小画像を中継します。リダイレクトは追わず、JPEGのみ最大2 MiBまで受け付けます。

## 検索API

管理HTTPの `library.search` はGETのみを受け付けます。呼び出し方は [xs-libraryの使用例](../skills/xs-library/SKILL.md) を参照してください。

| パス | 用途とパラメーター |
| --- | --- |
| `/health` | 起動確認用に `{"ready":true}` を返します。 |
| `/ui` | 起動時に読み込んだ検索画面を返します。 |
| `/search` | `q` で検索します。`source` は `all`（既定）、`ndl`、`illustrations`、`aozora`、`openlibrary`、`osaka` のいずれかです。`ndl` のみ `year` に4桁の出版年を指定できます。 |
| `/pages` | 国立国会図書館の資料ID `pid` と検索語 `q` で本の中を検索します。 |
| `/page` | `pid` と1始まりのコマ番号 `page` でOCRと原本・画像リンクを返します。コマ番号と印刷されたページ番号は異なる場合があります。 |
| `/thumbnail` | `url` に検索結果の縮小画像URLを指定します。 |

`/search` と `/pages` の `q` は1〜120文字、`limit` は1〜20件（既定6件）です。横断検索では検索先ごとに上限を適用します。各検索先の制約は[資料を探す](usage.md#資料を探す)を参照してください。

`source=all` では図版以外の4つの検索先に並行して問い合わせます。`/search` の応答では、成功した検索先の `items` と失敗した検索先の `errors` を両方確認してください。全検索先が失敗した場合は502を返します。

たとえば `/search?source=osaka&q=中之島&limit=3` は大阪市立図書館の公開キーワード検索の先頭ページから最大3件を返します。検索結果の形式を認識できない場合は `errors` に報告します。

## キャッシュと保存先

青空文庫の目録は初回検索時に取得し、プロセス内で24時間保持します。期限切れや再起動後は次の検索で再取得します。取得に失敗した場合も次の検索で再試行します。

本棚はブラウザの `localStorage` に保存します。キーは `xangi-library:shelf:v1:` と末尾のスラッシュを除いた画面パスを連結したものです。資料は検索先と資料IDの組で識別します。同じブラウザプロファイルで同じオリジン・画面パスを使うと本棚を共有します。ブラウザのデータを消去する前に[本棚を書き出してください](usage.md#本棚に保存する)。

## 検証

リポジトリ直下で `npm run check` を実行して構文を確認し、`npm test` で `tests/` の検索・認証・画面配信テストを実行します。
