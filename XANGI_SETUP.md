# セットアップ

Node.js 22.2以降で npm run check と npm test を実行します。追加パッケージやAPIキーは不要です。
このディレクトリでホスト指定のCLIから xangi extension link "$PWD/xangi-extension.json" を実行し、停止中なら xangi extension start xangi-library を実行します。xangi extension doctor xangi-library と /health の ready を確認してください。
利用するワークスペースで同名のスキルを確認し、skills/xs-library をコピーします。ホストの拡張画面から「科学玩具」を検索してください。

横断検索時は検索語が国立国会図書館、大阪市立図書館、Open Libraryに送られます。青空文庫の目録は初回取得から24時間プロセス内に保持します。表紙・図版は拡張から配信元へアクセスします。本棚はブラウザの同一オリジンで共有されるため機密情報は扱わないでください。削除する前に必要な本棚をJSONLで保存してください。

## 工作を復元する場合

利用先の skills に同名のスキルがないことを確認し、skills/xs-retro-maker ディレクトリ一式もコピーしてください。新しいセッションで「昔の工作を3Dプリンタ用に復元して」と依頼できます。CADを生成する環境と動作確認手順は [スキルのREADME](skills/xs-retro-maker/README.md) にあります。
