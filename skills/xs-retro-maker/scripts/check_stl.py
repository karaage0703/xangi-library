"""Check binary STL topology and axis-aligned print envelope in millimetres."""

import argparse
import json
import math
from pathlib import Path
import struct

FACET = struct.Struct("<12fH")


def inspect(path):
    size = path.stat().st_size
    with path.open("rb") as stream:
        header = stream.read(84)
        count = int.from_bytes(header[80:84], "little")
        if not count or size != 84 + count * FACET.size:
            raise ValueError("バイナリSTLの面数とファイル長を確認してください")
        edges = {}
        parents = list(range(count))
        volumes = []
        lo, hi = [math.inf] * 3, [-math.inf] * 3

        def root(i):
            while parents[i] != i:
                parents[i] = parents[parents[i]]
                i = parents[i]
            return i

        for i in range(count):
            f = FACET.unpack(stream.read(FACET.size))
            a, b, c = (f[j : j + 3] for j in (3, 6, 9))
            for point in (a, b, c):
                for j, v in enumerate(point):
                    if not math.isfinite(v):
                        raise ValueError("座標が不正です")
                    lo[j], hi[j] = min(lo[j], v), max(hi[j], v)
            x, y, z = (b[j] - a[j] for j in range(3))
            u, v, w = (c[j] - a[j] for j in range(3))
            normal = (y * w - z * v, z * u - x * w, x * v - y * u)
            if not any(normal):
                raise ValueError(f"面 {i} の面積が0です")
            volumes.append(sum(a[j] * normal[j] for j in range(3)) / 6)
            for p, q in ((a, b), (b, c), (c, a)):
                if (p, q) in edges:
                    raise ValueError(f"面 {i} に重複辺または向きの不整合があります")
                edges[p, q] = i
                if (q, p) in edges:
                    parents[root(i)] = root(edges[q, p])
        if any((q, p) not in edges for p, q in edges):
            raise ValueError("閉じていない辺があります")
        shells = {}
        for i, vol in enumerate(volumes):
            k = root(i)
            shells[k] = shells.get(k, 0) + vol
        if min(shells.values()) <= 0:
            raise ValueError(
                "内向きの殻または体積ゼロ。中空構造はCADで別途確認してください"
            )
        return dict(
            file=path.name,
            triangles=count,
            shells=len(shells),
            size_mm=[b - a for a, b in zip(lo, hi)],
            volume_mm3=sum(shells.values()),
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stl", type=Path)
    parser.add_argument("--shells", type=int)
    parser.add_argument("--bed", nargs=3, type=float, metavar=("X", "Y", "Z"))
    args = parser.parse_args()
    try:
        info = inspect(args.stl)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(info, ensure_ascii=False))
    if args.shells is not None and info["shells"] != args.shells:
        parser.error("独立した殻の数が指定と異なります")
    if args.bed and any(
        not math.isfinite(maximum) or size > maximum + 1e-5
        for size, maximum in zip(info["size_mm"], args.bed)
    ):
        parser.error("指定した造形寸法を超えています")


if __name__ == "__main__":
    main()
