"""Validate the exported native survival banks and their animation bindings.

Run with python3 Astra/Tests/survival_art.py. Does not require Unreal, Blender
or a graphics device. This checks baked data rather than rendering images.
"""
from math import isfinite
from pathlib import Path
import re
from struct import Struct

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "Content/AstraData"
SOURCE = ROOT / "Source/Astral"
HEADER, PAIR, FACE = Struct("<4I"), Struct("<2I"), Struct("<3I")
PLAIN, DYED, SEAM = Struct("<6f4B"), Struct("<6f4B6f"), Struct("<10fII")


def validate_indices(f, name, vertices, count):
    assert count > 0 and count % 3 == 0, name
    indices = f.read(count*4)
    assert len(indices) == count*4, name
    for a,b,c in FACE.iter_unpack(indices):
        assert max(a,b,c) < vertices and len({a,b,c}) == 3, (name,a,b,c)


def check_bank(stem, suffix="bank"):
    parts = {}
    with (DATA/f"{stem}.{suffix}").open("rb") as f:
        magic,count = PAIR.unpack(f.read(8))
        assert magic == 0x41535431 and count, stem
        for _ in range(count):
            n,kind,vertices,indices = HEADER.unpack(f.read(16))
            name = f.read(n).decode("ascii")
            assert name not in parts and 0 <= kind < 12, name
            rec = DYED if kind >= 5 else PLAIN
            raw = f.read(vertices*rec.size)
            assert len(raw) == vertices*rec.size, name
            dye = 0
            for p in rec.iter_unpack(raw):
                assert all(map(isfinite,p)), name
                if name=="EWBoil":
                    assert abs((p[0]*p[0]+p[1]*p[1])**.5-498)<.01
                    assert p[2]==0
                if name=="EWCascade":
                    # Every spillway is at the edge of the 70 m square.
                    assert max(abs(p[0]),abs(p[1]))>3360,p[:3]
                    assert 0<=p[10]<=1 and 0<=p[11]<=1
                if name=="SBankEWSett":
                    # Repeated four metre cells abut exactly at the edge.
                    assert max(abs(p[0]),abs(p[1]))<=200 and -.01<p[5]-1<.01
                    if max(abs(p[0]),abs(p[1]))==200:assert p[2]==0
                if name in ("EWGothic","EWGilt") and 0<p[2]<291:
                    # Leave the full walkable part of the five metre hole.
                    assert abs(p[1])>=250,(name,p[:3])
                if name in ("EWParapet","EWPall","EWSwag"):
                    # Painted ivy occupies the lower-right atlas quadrant.
                    assert .5<p[10]<1 and .5<p[11]<1,(name,p[10:12])
                if kind >= 5 and p[9]:
                    assert p[9] == 255 and max(abs(p[10]),abs(p[11])) < 100, name
                    dye += 1
            if kind >= 5: assert dye, name
            validate_indices(f,name,vertices,indices)
            parts[name] = (kind,vertices,indices//3,dye)
        assert not f.read(1), stem
    return parts


def check_rig(parts):
    src = (SOURCE/"SurvivalBind.inl").read_text()
    groups = re.findall(r'FSBJoint (SB[DK]\d)\[\]=\{(.*?)\};',src,re.S)
    assert len(groups) == 8
    for key,table in groups:
        entries = [s for s in table.splitlines() if s.strip()]
        assert len(entries) == (20 if key[2]=="D" else 13), key
        for index,line in enumerate(entries):
            parent = int(line.split("{",1)[1].split(",",1)[0])
            assert parent == -1 if index == 0 else 0 <= parent < index, line
            names = re.findall(r'"(\w+)"',line)
            assert names and all(n in parts for n in names), line
            if key[2] == "K": assert parts[names[0]][0] == 9, line
    with (DATA/"survivalboss.skin").open("rb") as f:
        assert f.read(4) == b"SBF1"
        for species in range(4):
            n,ni = PAIR.unpack(f.read(8))
            assert 0 < n <= 50000 and ni <= 250000
            joints = set()
            for v in SEAM.iter_unpack(f.read(n*48)):
                assert all(map(isfinite,v))
                assert 0 <= v[9] <= 1 and max(v[10:]) < 20
                joints.add(v[10])
            assert {9,15}.issubset(joints), species
            validate_indices(f,species,n,ni)
        assert not f.read(1)


def main():
    groups = [check_bank(stem) for stem in ("survival","survivalboss","pickups","portals","glade","vesper","pyre")]
    names = [k for group in groups for k in group]
    assert len(names) == len(set(names))
    check_rig(groups[1])
    distance = check_bank("survival","lod")
    for name,(_,_,far,_) in distance.items():
        assert 0 < far < groups[0][name][2],name
    # At 80 degrees the repeated walls dominate distant geometry. Keep
    # their aggregate below the unoptimized 112,000-triangle baseline,
    # including all six new gate arches, trim, and hanging ivy.
    stone=sum(distance[name][2]*count for name,count in
              (("SBankEWArcade",162),("SBankEWPier",70)))
    extras=sum(groups[5][name][2]*count for name,count in
               (("EWGothic",6),("EWGilt",6),("EWSwag",6),("EWParapet",58),("EWPall",4)))
    assert stone+extras<=112000,(stone,extras)
    for tree in ("EWYew0","EWYew1","EWSplitAsh"):
        kind,n,_,dye = groups[0][tree]
        assert kind == 9 and 0 < dye < n,tree
    # Preserve every scan panel and the per-vertex movement/UV masks.
    for name,triangles in {"EWIsland0":1549,"EWIsland1":1549,
                           "EWLeaves0":144,"EWLeaves1":138,"EWIvy":104}.items():
        kind,n,faces,paint=groups[4][name]
        assert kind==9 and paint==n and faces==triangles,(name,faces)
    # The same 4 m sett patch replaces the individual flagstones at the
    # same triangle cost. Extra ornament is reserved for the door spans.
    vesper = groups[5]
    assert vesper["SBankEWSett"][2] == groups[0]["SBankEWPaving"][2]
    assert sum(q[2] for q in vesper.values())<=3000
    for name in ("EWParapet","EWPall","EWSwag"):
        kind,n,faces,paint=vesper[name]
        assert kind==9 and paint==n and faces<=128,name
    assert groups[6]["EWCascade"][2]==5*16*12*2
    assert groups[6]["EWBoil"][2]==78
    # Bound the cost of the near cliff ring across all 18 placements. The
    # wall tablet is reused only in the western arm of the first chapter.
    winter=check_bank("solstice")
    assert set(winter)=={"SL"+name for name in
        ("Shelf0","Shelf1","Meridian","Crown","Dial","Dots","Tablet","Sparks")}
    assert sum(t*(9 if name.startswith("SLShelf") else 1) for name,(_,_,t,_) in winter.items()) < 43000
    for name in ("PyreRock","PyreRockN","PyreRoutes","PyreNoise",
                 "M_PyreLand","M_PyrePool","M_PyreFall","M_PyreSky","PyreVista","M_SolsticeSky","M_SolsticeStone",
                 "GladeOak","GladePine","GladeFern","M_GladeLeaves",
                 "AbbeyFlags","AbbeyFlagsN","AbbeyBrick","AbbeyBrickN","AbbeyCut","AbbeyCutN",
                 "AbbeyHorizon","M_AbbeyHorizon","M_AbbeyStone"):
        assert (ROOT/"Content/AstralArt"/(name+".uasset")).stat().st_size>1024,name
    for name in ("tree-bark","forest-floor","abbey-floor","forest-schist",
                 "woodland-bark-01","woodland-bark-02"):
        path = name+".jpg"
        assert (DATA/path).read_bytes() == (ROOT.parent/"Web/Art"/path).read_bytes(),path
    # During authoring inspect the lossless, linear control field too.
    # A clone of the packaged game only includes the imported Unreal data.
    atlas=ROOT.parent/".web-build/Pyre/PyreRoutes.tga"
    if atlas.exists():
        field=atlas.read_bytes()
        assert len(field)==2048*2048*3+18
        assert field[17]==32  # top left
        def sample(x,z,channel):
            col=int((x+40)*2048/80);row=int((z+40)*2048/80)
            return field[18+3*(row*2048+col)+channel]
        for x,z in [(0,23),(0,10),(0,-14),(-24,-14),(24,-14),(-12,4),
                    (-12,-8),(12,-2),(-12,17),(12,17),(-24,-2)]:
            assert max(sample(x+i*.2,z+j*.2,1) for i in range(-4,5) for j in range(-4,5))>180,(x,z)
        assert sample(0,-2,2)>248
    print(f"{len(names)} survival sections, 8 rigs, 4 skins, UV masks and distance meshes passed.")


if __name__ == "__main__":
    main()
