# xs-retro-maker

古い工作本の仕掛けを3Dプリンタで試すためのスキルです。標準はネジ・ナット・接着剤不要で、印刷した部品だけで組み立てます。例として「この図の玩具を樹脂で作りたい。ベッドは180 mm角、追加部材なし」と伝えます。原図を直接渡すか、[xs-library](../xs-library/README.md) と xangi-library で資料を探せます。

## 参考作例「犬の首振り」

[1922年の第四十三図](https://dl.ndl.go.jp/pid/925190/74) をもとに、車輪から首に動きを伝えるリンクを設計した例です。[作例の説明](examples/dog/README.md)も参照してください。

機構や寸法は題材に合わせて決めてください。以下はワークスペースに [cad-coworker](https://github.com/karaage0703/cad-coworker) と本スキルを配置し、CadQuery 環境を準備した場合の例です。出力先には未作成のディレクトリを指定します。印刷や資料検索をせずに試せます。

```bash
S=skills/xs-retro-maker
uv run --project skills/cad-coworker --no-sync python "$S/examples/dog/build.py" .build/dog
uv run python "$S/scripts/check_stl.py" .build/dog/print_all.stl --shells 20 --bed 180 180 180
uv run python "$S/scripts/check_stl.py" .build/dog/test_fit.stl --shells 3
```

最初に test_fit.stl で軸とクリップを試せます。個別のSTLは各部品を必要数だけ印刷するためのデータです。print_all.stlには全数が入っています。両方を同時に印刷すると重複します。

## 他の作品の検査

検査だけならPython標準ライブラリで動きます。バイナリSTLのパスを指定し、必要に応じて期待する殻の数と造形可能範囲（XYZの順、mm）を渡します。失敗時は終了コードが0以外になります。

```bash
uv run python skills/xs-retro-maker/scripts/check_stl.py .build/dog/head.stl --shells 1
uv run python -m unittest discover -s skills/xs-retro-maker/scripts
```

## 注意点

- 閉じた辺、面の向き、独立した殻の数、外形寸法を調べます。頂点座標を完全一致で比較するため、微小な隙間でもエラーになります。内側の空洞を逆向きの殻で表したモデルは別途CADで確認してください。
- 各部品が単一の閉じた殻で構成される場合に殻数と部品数が一致します。自己交差、最小肉厚、サポート、ブリム、実機の公差は別に確認してください。
- OCRで図や寸法を追えないときは原本画像の前後を確認してください。資料の公開範囲と再利用条件は提供元ごとに異なります。
