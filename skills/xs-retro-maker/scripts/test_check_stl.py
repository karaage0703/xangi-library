import tempfile
import unittest
from pathlib import Path
from check_stl import FACET, inspect


class CheckSTL(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "sample.stl"
        self.faces = [(0, 2, 1), (0, 1, 3), (1, 2, 3), (2, 0, 3)]

    def write(self, faces):
        pts = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)]
        self.path.write_bytes(
            bytes(80)
            + len(faces).to_bytes(4, "little")
            + b"".join(
                FACET.pack(0, 0, 0, *pts[a], *pts[b], *pts[c], 0) for a, b, c in faces
            )
        )

    def test_tetrahedron(self):
        self.write(self.faces)
        result = inspect(self.path)
        self.assertEqual(result["shells"], 1)
        self.assertEqual(result["size_mm"], [1, 1, 1])
        self.assertAlmostEqual(result["volume_mm3"], 1 / 6)

    def test_invalid(self):
        for faces in (
            [],
            self.faces[:-1],
            self.faces * 2,
            [(0, 0, 1)],
            [(c, b, a) for a, b, c in self.faces],
        ):
            with self.subTest(faces=faces), self.assertRaises(ValueError):
                self.write(faces)
                inspect(self.path)
