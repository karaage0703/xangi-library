# 首を振る犬の引き車

藤五代策『子供の面白がる科学玩具の作り方』（1922年）の[第43図と本文](https://dl.ndl.go.jp/pid/925190/74)、[続き](https://dl.ndl.go.jp/pid/925190/75)をもとに、曲げた針金の代わりに前輪の偏心ピンで首を動かす構造にしました。寸法はこの作例用に設計しました。

## 生成方法

CadQuery の入った Python 環境で実行します。次はリポジトリのルートから uv で実行する例です。出力先にはまだ存在しないディレクトリを指定してください。

```bash
uv run --with cadquery python skills/xs-retro-maker/examples/dog/build.py output/dog
```

cad-coworker の環境が用意済みなら、どのディレクトリからでも実行できます。

```bash
uv run --project "$CAD_COWORKER" --no-sync python "$DOG_EXAMPLE/build.py" "$OUT"
```

ここで `CAD_COWORKER` は cad-coworker のプロジェクト、`DOG_EXAMPLE` はこの README のある場所、`OUT` は新規出力先のパスです。

先に test_fit.stl で、軸に丸板を通してCクリップを横からはめます。丸板が軽く回り、外れないかを確認します。標準の入口は3.4 mm。硬ければ clip_3.6.stl、緩ければ clip_3.2.stl で試してください。

- 旧版から更新する場合は、穴の中心間が47 mmの `rod.stl` だけを印刷して交換できます。
- print_all.stl は組立用18点と予備クリップ2個を含む20点です。ネジ・ナット・接着剤は不要です。
- 個別印刷の必要数と組立順は出力先の「組み立て.txt」、組立位置は assembled.step を参照してください。
- nodding_dog.py の ROD_PITCH（連結棒の穴間距離）、BORE（穴径）、MOUTH（クリップ入口）、ECC（偏心量）、RADIUS（車輪半径）を変更したら別の出力先で再検査してください。

## 検証範囲

CADの形状と印刷配置の間隔を検査し、前輪1回転で連結棒の長さを3,600点、樹脂軸とクリップを含む部品の干渉を180姿勢で調べます。

試作機では胴を押すと頭が上下し、手を離しても自立しました。保持力や耐久性は未評価です。
