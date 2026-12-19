"""Check Adventure geometry and the joint/texture contract without Unreal."""
import re
from math import dist
from survival_art import check_bank, SOURCE, ROOT, DATA


def verify_rig(parts):
    binding = (SOURCE / 'AdventureBind.inl').read_text()
    for species, count, material in [('Aster',18,11),('Hound',17,10),('Sentinel',12,10)]:
        match = re.search(r'Bone '+species+r'Bind\[\] = \{(.*?)\};',binding,re.S)
        assert match, species
        bones = re.findall(r'\{"(\w*)", (-?\d+), FVector\(([^)]+)\)\}',match[1])
        assert len(bones)==count, species
        for j,(name,parent,point) in enumerate(bones):
            parent=int(parent)
            assert parent==-1 if not j else 0<=parent<j
            if name:
                assert name=='R'+species+str(j) and parts[name][0]==material,name
            if parent>=0:
                distance=dist(map(float,point.split(',')),map(float,bones[parent][2].split(',')))
                assert .01<distance<1.2,(name,parent,distance)
    for filename in ('aster.jpg','adventure-creatures.jpg'):
        assert (DATA/filename).read_bytes()==(ROOT.parent/'Content/Data'/filename).read_bytes(),filename


def main():
    groups=[check_bank(label) for label in ('reliquary','mounts','skycourse','stormcell')]
    parts={key:part for chunk in groups for key,part in chunk.items()}
    assert len(parts)==sum(map(len,groups))
    verify_rig(parts)
    for house in ('Star','Coal','Thorn','Veil'):
        for name in ('Cuff','Grip','FistR','FistL'):
            assert parts['R'+house+name][0]==0,(house,name)
    assert parts['RRivalGrip'][0]==0
    for prefix in ('MWH','MDA'):
        for name in ('Gaze','LiveryR','LiveryL','FanR','FanL','Wrist','Hock','Neck','Front','Hind','Body'):
            assert prefix+name in parts,prefix+name
    assert {k[3:]for k in groups[1] if k.startswith('MWH')}=={k[3:]for k in groups[1] if k.startswith('MDA')}
    refs=set()
    for filename in ('AdventureWorld','ReliquaryWater','ReliquaryHalls','Mounts','SkyBackdrop','StormCauseway','StormScenes','StormGate',
                     'LastDraw','SmokeTunnel','SmokeSorcery','StarlingCollege'):
        src=(SOURCE/(filename+'.inl')).read_text()
        refs.update(re.findall(r'(?<!TEXT\()"(R[A-Z]|MW|MD|SK|SBankSK|SFloorSK|Tempest)(\w+)"',src))
    missing={prefix+name for prefix,name in refs}-parts.keys()
    assert not missing,missing
    print(f"{len(parts)} Adventure sections, three creature rigs, both unicorns, two atlases and mesh references passed.")


if __name__=='__main__':
    main()
