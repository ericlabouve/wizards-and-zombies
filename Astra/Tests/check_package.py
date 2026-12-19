"""Audit a packaged Astra Mac client against this checkout. Requires UE on the build Mac."""
import argparse
import filecmp
import fnmatch
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "Astra"))
import inventory


def check_queue():
    inventory.report()
    # Keep the historical Orrery review order stable. The other grounds have
    # their own Blender masters. Validate each bank independently so names
    # coinciding with an Orrery wildcard cannot silently mask a missing asset.
    new_banks = {
        "pyre": ("EW*", 3),
        "vesper": ("EW* SBankEW*", 6),
        "glade": ("EW*", 5),
        "mounts": ("MDA* MWH*", 36),
        "pickups": ("PK*", 18),
        "portals": ("PA*", 14),
        "reliquary": ("R*", 151),
        "solstice": ("SL*", 8),
        "skycourse": ("SK* SBankSK* SFloorSK*", 28),
        "stormcell": ("Tempest*", 2),
        "survival": ("EW* SFloorEW* SBankEW*", 70),
        "survivalboss": ("SB*", 267),
    }
    for stem, (patterns, count) in new_banks.items():
        meshes = {n for n, _, _ in inventory.sections(inventory.DATA / (stem + ".bank"))}
        extra = {n for n in meshes if not any(fnmatch.fnmatchcase(n, p) for p in patterns.split())}
        if len(meshes) != count or extra:
            sys.exit(f"{stem} has {len(meshes)} sections, expected {count}. Unexpected names: {extra}")
    names = {n for bank in inventory.DATA.glob("*.bank") if bank.stem not in new_banks
             for n, _, _ in inventory.sections(bank)}
    rows, covered = [], set()
    for line in (ROOT / "Docs/Orrery/AssetQueue.md").read_text().splitlines():
        if not re.match(r"\| \d+ \|", line):
            continue
        _, number, _, patterns, count, *_ = line.split("|")
        rows.append(int(number))
        matched = {n for p in patterns.strip(" `").split() for n in fnmatch.filter(names, p)}
        if len(matched) != int(count) or covered & matched:
            sys.exit(f"Queue row {number} has {len(matched)} sections, expected {count}. Overlap: {covered & matched}")
        covered.update(matched)
    if rows != list(range(1, 68)) or covered != names:
        sys.exit(f"Expected 66 active rows and one retired row. Missing sections: {names - covered}")
    print(f"All bank sections accounted for in the Orrery queue and {len(new_banks)} additional world banks.")


def files(directory, pattern="*"):
    return {p.relative_to(directory) for p in directory.rglob(pattern) if p.is_file() and not p.name.startswith(".")}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", type=Path, default=ROOT / ".web-build/Astra/Astral.app")
    parser.add_argument("--ue", type=Path, default=os.environ.get("UE_ROOT", "/Users/Shared/Epic Games/UE_5.7"))
    args = parser.parse_args()
    app = args.app.resolve()
    pak = args.ue / "Engine/Binaries/Mac/UnrealPak"
    content = app / "Contents"
    paks = content / "UE/Astral/Content/Paks"
    check_queue()
    for name in ("Astral-Mac.pak", "Astral-Mac.utoc", "Astral-Mac.ucas", "global.utoc", "global.ucas"):
        path = paks / name
        if not path.is_file() or not path.stat().st_size:
            sys.exit(f"Missing or empty {path}")
    subprocess.run(["codesign", "--verify", "--strict", app], check=True)
    subprocess.run(["lipo", "-verify_arch", "arm64", content / "MacOS/Astral"], check=True)
    if not filecmp.cmp(ROOT / "Play Nightward.html", content / "Resources/Nightward.html", shallow=False):
        sys.exit("Bundled Nightward.html differs from Play Nightward.html")

    with tempfile.TemporaryDirectory() as tmp:
        def run(name, *options):
            cmd = [pak, paks / name, *options, "-stdout", f"-abslog={tmp}/check.log"]
            result = subprocess.run(cmd, capture_output=True, text=True)
            if result.returncode:
                sys.exit(f"UnrealPak failed on {name}: {(result.stdout + result.stderr)[-1600:]}")
            return result.stdout

        # Unreal can reuse the casing of M_glow across directories. Match full paths.
        listing = run("Astral-Mac.utoc", "-List").casefold()
        cooked = files(inventory.ROOT / "Content", "*.uasset")
        missing = sorted(str(p) for p in cooked if f'Astral/Content/{p}"'.casefold() not in listing)
        if missing:
            sys.exit(f"Missing cooked packages: {missing}")
        print(f"{len(cooked)} cooked asset paths found in IoStore.")
        run("Astral-Mac.pak", "-Extract", tmp, "-Filter=Astral/Content/AstraData/*")
        extracted = Path(tmp) / "Astral/Content/AstraData"
        source, shipped = files(inventory.DATA), files(extracted)
        mismatches = source ^ shipped
        mismatches.update(p for p in source & shipped if not filecmp.cmp(inventory.DATA / p, extracted / p, shallow=False))
        if mismatches:
            sys.exit(f"Missing, extra or stale AstraData: {sorted(map(str, mismatches))}")
        print(f"{len(source)} AstraData files byte-identical. Signed arm64 bundle and browser fallback verified.")


if __name__ == "__main__":
    main()
