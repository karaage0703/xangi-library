"""1922 scientific toy, no.43. XY is the side elevation, millimetres."""

import cadquery as cq

BORE = 5.5  # 回転穴径 [mm] @min=5.4 @max=5.7 @step=0.1
ROD_PITCH = 47.0  # 連結棒の穴間距離 [mm] @min=46 @max=48 @step=0.5
ECC = 8.8  # 偏心量 [mm] @min=8.6 @max=9 @step=0.2
RADIUS = 19.0  # 車輪半径 [mm] @min=18 @max=19 @step=0.5
MOUTH = 3.4  # クリップ入口 [mm] @min=3.2 @max=3.6 @step=0.1


def disk(x, y, r, h=4):
    return cq.Workplane("XY").center(x, y).circle(r).extrude(h)


def profile(points, r):
    return cq.Workplane("XY").polyline(points).close().extrude(4).edges("|Z").fillet(r)


def drill(s, pts):
    for x, y in pts:
        s = s.cut(disk(x, y, BORE / 2))
    return s


def badge(s, x, y, r):
    return s.union(disk(x, y, r, 0.8).translate((0, 0, 4)))


base = profile([(-28, -7), (86, -7), (86, 8), (-28, 8)], 3)
dog = profile(
    [
        (10, 5),
        (17, 55),
        (24, 61),
        (35, 57),
        (46, 48),
        (56, 35),
        (65, 16),
        (76, 18),
        (89, 30),
        (94, 29),
        (91, 20),
        (80, 10),
        (62, 6),
        (51, 5),
        (30, 6),
        (25, 32),
        (19, 6),
    ],
    2,
)
body = drill(base.union(dog), [(0, 0), (74, 0)])
body = badge(body, 49, 21, 10)
body = badge(body, 42, 37, 4)
head = profile(
    [
        (-36, 65),
        (-22, 68),
        (-17, 79),
        (-6, 84),
        (7, 82),
        (16, 73),
        (20, 63),
        (30, 57),
        (30, 49),
        (9, 38),
        (-3, 37),
        (-9, 53),
        (-27, 52),
        (-33, 56),
    ],
    3,
)
ear = (
    profile([(3, 76), (9, 74), (16, 57), (11, 52), (4, 55), (0, 71)], 2)
    .translate((0, 0, 4))
    .intersect(cq.Workplane("XY").box(100, 200, 1.2).translate((0, 0, 4.6)))
)
head = drill(badge(badge(head, -12, 71, 2.6), -31, 62, 3.3).union(ear), [(23, 53)])
wheel = drill(disk(0, 0, RADIUS), [(0, 0)])

rod = drill(
    profile([(-5, -5), (5, -5), (5, ROD_PITCH + 5), (-5, ROD_PITCH + 5)], 4.9),
    [(0, 0), (0, ROD_PITCH)],
)


def shaft(length):
    a = length + 0.4
    return (
        cq.Workplane("XZ")
        .polyline(
            [
                (0, 0),
                (2.5, 0),
                (2.5, a),
                (1.9, a),
                (1.9, a + 2.4),
                (2.5, a + 3),
                (2.5, a + 4),
                (2.1, a + 4.4),
                (0, a + 4.4),
            ]
        )
        .close()
        .revolve()
    )


def pivot(s, x, y, rise):
    return s.union(disk(x, y, 4.2, rise).translate((0, 0, 4))).union(
        shaft(4).translate((x, y, 4 + rise))
    )


body = pivot(body, 23, 53, 9)
head = pivot(head, 0, 43, 5)
drive = pivot(wheel, ECC, 0, 5)
axle = disk(0, 0, 4, 2.4).union(shaft(30).translate((0, 0, 2.4)))
spacer = disk(0, 0, 4.8, 9).cut(disk(0, 0, BORE / 2, 9))


def lock(m):
    a = m / 2
    slit = (
        cq.Workplane("XY")
        .polyline([(0, -a), (2.3, -a), (5, -a - 1.85), (5, a + 1.85), (2.3, a), (0, a)])
        .close()
        .extrude(2)
    )
    return disk(0, 0, 4, 2).cut(disk(0, 0, 2.15, 2)).cut(slit).edges("|Z").fillet(0.32)


clip = lock(MOUTH)
parts = {
    "body": body,
    "head": head,
    "drive": drive,
    "wheel": wheel,
    "rod": rod,
    "spacer": spacer,
    "axle": axle,
    "clip": clip,
}
layout = [(body, 30, 9), (head, 40, 42), (rod, 143, 8), (drive, 20, 148)]
layout += [(wheel, 20 + i * 42, 148) for i in range(1, 4)]
layout += [(spacer, 84 + i * 14, 102) for i in range(4)]
layout += [(axle, 145 + i * 14, 100) for i in range(2)]
layout += [(clip, 84 + i * 12, 116) for i in range(7)]


def combine(rows):
    return cq.Compound.makeCompound([s.val().translate((x, y, 0)) for s, x, y in rows])


plate = combine(layout)
if "show_object" in globals():
    globals()["show_object"](plate)
