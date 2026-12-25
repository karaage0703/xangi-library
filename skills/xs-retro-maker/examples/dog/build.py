"""Export and verify the print plate and moving parts of the nodding dog."""

import argparse
import math
from pathlib import Path

import cadquery as cq
import nodding_dog as dog


def pose(a):
    # Intersect the rod's reach circle with the rocker about (23, 53).
    x, y = dog.ECC * math.cos(a), dog.ECC * math.sin(a)
    dx, dy = x - 23, y - 53
    length = math.hypot(23, 10)
    d = math.hypot(dx, dy)
    phi = (
        math.atan2(dy, dx)
        - math.acos((d * d + length**2 - dog.ROD_PITCH**2) / (2 * length * d))
        - math.atan2(-10, -23)
    )
    u = 23 - 23 * math.cos(phi) + 10 * math.sin(phi)
    v = 53 - 23 * math.sin(phi) - 10 * math.cos(phi)
    if abs(math.hypot(u - x, v - y) - dog.ROD_PITCH) > 1e-6:
        raise ValueError("Rod length mismatch")
    return x, y, u, v, phi


def assembly(angle):
    x, y, u, v, phi = pose(math.radians(angle))
    h = dog.head.rotate((23, 53, 0), (23, 53, 1), math.degrees(phi))
    w = dog.drive.rotate((0, 0, 0), (0, 0, 1), angle)
    link = dog.rod.rotate((0, 0, 0), (0, 0, 1), math.degrees(math.atan2(x - u, v - y)))

    def put(p, x, y, z):
        return p.val().translate((x, y, z))

    return [
        dog.body.val(),
        put(h, 0, 0, 13),
        put(w, 0, 0, 13),
        put(dog.wheel, 74, 0, 13),
        put(dog.wheel, 0, 0, -13),
        put(dog.wheel, 74, 0, -13),
        put(link, x, y, 22),
        *(put(dog.spacer, i, 0, z) for i in (0, 74) for z in (-9, 4)),
        *(put(dog.axle.rotate((0, 0, 0), (1, 0, 0), 180), i, 0, 19.4) for i in (0, 74)),
        *(
            put(dog.clip, i, j, z)
            for i, j, z in [
                (0, 0, -15.6),
                (74, 0, -15.6),
                (23, 53, 17.6),
                (x, y, 26.6),
                (u, v, 26.6),
            ]
        ),
    ]


def check_motion():
    # At maximum separation the two links are closest to full extension.
    margin = math.hypot(23, 10) + dog.ROD_PITCH - math.hypot(23, 53) - dog.ECC
    if margin <= 0:
        raise ValueError("Linkage reaches full extension or cannot complete a turn")
    print(f"Minimum extension margin: {margin:.2f} mm")
    angles = [math.degrees(pose(math.radians(i / 10))[-1]) for i in range(3600)]
    print(f"Rocker range {min(angles):.2f} to {max(angles):.2f} degrees")
    poses = range(0, 360, 2)
    for angle in poses:
        group = assembly(angle)
        boxes = [s.BoundingBox() for s in group]
        for j, s in enumerate(group):
            for k, t in enumerate(group[:j]):
                # Fixed pairs need checking only at the initial pose.
                if angle and j not in (1, 2, 6, 16, 17) and k not in (1, 2, 6, 16, 17):
                    continue
                b, c = boxes[j], boxes[k]
                if b.zmin >= c.zmax or c.zmin >= b.zmax:
                    continue
                # Face contact at spacers is intended.
                if s.intersect(t).Volume() > 1e-6:
                    raise ValueError(f"Parts {k}, {j} overlap at {angle} degrees")
    print(f"{len(poses)} poses checked (printed parts only)")


def build(out):
    if out.exists():
        raise FileExistsError(f"Choose a new output directory: {out}")
    models = {name: part.val() for name, part in dog.parts.items()}
    models["print_all"] = dog.plate
    models["test_fit"] = dog.combine(
        [
            (dog.disk(0, 0, 6, 2).union(dog.shaft(4).translate((0, 0, 2))), 6, 6),
            (dog.drill(dog.disk(0, 0, 6), [(0, 0)]), 21, 6),
            (dog.clip, 34, 6),
        ]
    )
    for mouth in (3.2, 3.6):
        models[f"clip_{mouth}"] = dog.lock(mouth).val()
    for name, model in models.items():
        count = {"print_all": 20, "test_fit": 3}.get(name, 1)
        if not model.isValid() or len(model.Solids()) != count or model.Volume() <= 0:
            raise ValueError(f"Invalid model: {name}")
    for i, (s, x, y) in enumerate(dog.layout):
        for t, u, v in dog.layout[:i]:
            if (
                s.val().translate((x, y, 0)).distance(t.val().translate((u, v, 0)))
                <= 1.5
            ):
                raise ValueError("Insufficient plate spacing")
    check_motion()
    box = dog.plate.BoundingBox()
    template = Path(__file__).with_name("組み立て.txt").read_text(encoding="utf-8")
    instructions = template.format(
        width=box.xlen,
        depth=box.ylen,
        bore=dog.BORE,
        mouth=dog.MOUTH,
        ecc=dog.ECC,
        pitch=dog.ROD_PITCH,
        diameter=2 * dog.RADIUS,
        travel=math.tau * dog.RADIUS / 10,
    )
    out.mkdir(parents=True)
    for name, model in models.items():
        cq.exporters.export(
            model, str(out / (name + ".stl")), tolerance=0.03, angularTolerance=0.08
        )
    cq.exporters.export(
        cq.Compound.makeCompound(assembly(0)), str(out / "assembled.step")
    )
    (out / "組み立て.txt").write_text(instructions, encoding="utf-8")
    print(f"{len(models)} STL files, assembled.step and instructions in {out}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output", type=Path, help="A new directory for the generated kit"
    )
    build(parser.parse_args().output)
