# xangi-library

古い本や絵はがき、地図を横断検索して、自分の本棚に保存できる [xangi](https://github.com/karaage0703/xangi) 拡張です。

<p>
  <img src="docs/images/xangi-library-cover.png" width="640" alt="大阪城の絵が載った本を読む青いロボット">
</p>

国立国会図書館の次世代デジタルライブラリー、大阪市立図書館デジタルアーカイブ、青空文庫、Open Libraryに対応しています。各提供元とは提携していない非公式ツールです。

## 使い方

[セットアップ](XANGI_SETUP.md)後、拡張画面でキーワードを入力して検索します。検索先を選ぶと、特定の図書館に絞れます。

- [xs-library](skills/xs-library/README.md) で「昭和初期の本だけで未来のロボットを予想して」と依頼できます。
- [xs-retro-maker](skills/xs-retro-maker/README.md) で昔の工作を復元できます。標準はネジ・ナット・接着剤がいらない3Dプリント設計です。

[使い方・利用条件](docs/usage.md) · [構成・API・データ管理](docs/design.md)

## ライセンス

本リポジトリのコードと付属文書（スキル、作例のCADスクリプトを含む）は [MIT License](LICENSE) で提供します。複製物や重要な部分を再配布する際は、著作権表示と許諾文を含めてください。

外部サービスから取得する書誌、本文、OCR、図版、表紙や、利用者が持ち込む資料には、本リポジトリのMITライセンスは適用されません。

各資料の利用条件については、[資料の利用と再配布](docs/usage.md#資料の利用と再配布)をご確認ください。
