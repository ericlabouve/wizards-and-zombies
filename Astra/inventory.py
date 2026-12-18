"""Count shipped content by representation, without counting a mesh twice for its source."""
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "Content/AstraData"


def sections(path):
    data = path.read_bytes()
    magic, count = struct.unpack_from("<II", data)
    assert magic == 0x41535431, path
    pos = 8
    for _ in range(count):
        size, kind, vertices, indices = struct.unpack_from("<4I", data, pos)
        pos += 16
        name = data[pos:pos+size].decode("ascii")
        assert kind < 12 and vertices and indices % 3 == 0, name
        pos += size + vertices * (52 if kind >= 5 else 28) + 4*indices
        yield name, kind, indices//3
    assert pos == len(data), path


def report():
    names = set()
    for bank in sorted(DATA.glob("*.bank")):
        assert (ROOT / "Art" / (bank.stem + ".blend")).is_file()
        parts = list(sections(bank))
        for name, kind, _ in parts:
            assert name.lower() not in names, name
            names.add(name.lower())
            if kind >= 5:
                for suffix in ("", "_normal"):
                    assert (ROOT / "Content/AstralArt" / f"actor{kind-5}{suffix}.uasset").is_file()
        print(f"{bank.stem:10} {len(parts):4} sections   {sum(p[2] for p in parts):9,} triangles   "
              f"{sum(p[1]>=5 for p in parts):2} with character UVs")
    print(len(names), "banked mesh sections across all variants")
    print(len(list((ROOT / "Art").glob("*.blend"))), "Blender masters")
    packages = list((ROOT / "Content").rglob("*.uasset"))
    print(len(packages), "Unreal asset packages, including",
          sum(p.name.startswith("M_") for p in packages), "materials")
    with (DATA / "Tide.pcm").open("rb") as audio:
        signature, _, count = struct.unpack("<4sII", audio.read(12))
        assert signature == b"AUD1"
        print(count, "audio clips")


if __name__ == "__main__":
    report()
