"""Collect the Unreal camera plates for the crossings, entrances and every spell."""
import os, re, subprocess, sys, time
from pathlib import Path
output=Path(os.environ.get('ASTRA_OUTPUT','.web-build/Astra')).resolve()
exe=output/'Astral.app/Contents/MacOS/Astral'
for key in sys.argv[1:] or ['scene','cast']:
    args,n,success={'horde':(['-Trial=94'],504,'ASTRA HORDE three styles passed'),
                    'duel':(['-Trial=93'],360,'ASTRA DUELS four schools passed'),
                    'expression':(['-Trial=92','-PortraitReview','-ExpressionReview'],12,'ASTRA PORTRAIT 12 views passed'),
                    'portrait':(['-Trial=92','-PortraitReview'],12,'ASTRA PORTRAIT 12 views passed'),
                    'groom':(['-Trial=92','-GroomReview'],480,'ASTRA TRAVEL four wizards passed'),
                    'bound':(['-Trial=92','-GroomReview','-BaselineHair'],480,'ASTRA TRAVEL four wizards passed'),
                    'turn':(['-Trial=92','-TurnReview'],480,'ASTRA TRAVEL four wizards passed'),
                    'stride':(['-Trial=92'],480,'ASTRA TRAVEL four wizards passed'),
                    'scene':(['-Trial=91'],26,'ASTRA REVIEW 26 shots'),
                    'cast':(['-MenuTrial=weave'],80,'ASTRA WEAVE 80 casts passed')}[key]
    start=time.time()
    log=output/(key+'-review.log')
    with log.open('w') as f:
        subprocess.run([str(exe),'-windowed','-ForceRes','-ResX=1344','-ResY=776','-nosplash',
                        '-unattended','-stdout','-FullStdOutLogOutput','-NoSound','-Plates='+str(output),
                        '-ExecCmds=r.VSync 0,t.MaxFPS 60,t.IdleWhenNotForeground 0',*args],
                       stdout=f,stderr=subprocess.STDOUT,timeout=300,check=True)
    result=log.read_text(errors='replace')
    assert success in result,log
    if key=='groom':
        masks=re.findall(r'ASTRA SCULPT hero=(\d+) moving=(\d+) vertices=(\d+)',result)
        assert {int(hero) for hero,_,_ in masks}=={0,2,3},log
        for hero,moving,total in masks:
            assert 100<int(moving)<int(total), (hero,moving,total,log)
    if key in ('turn','bound','groom'):
        for hero in range(4):
            for frame in (24,119):
                assert f'ASTRA FABRIC hero={hero} frame={frame} lag=' in result,log
    for line in result.splitlines():
        assert not any(x in line for x in ['Error:','Fatal error','Unknown mesh','Ensure condition']),line[:300]
    for i in range(n):
        photo=output/f'{key}{i:02}.png'
        assert photo.is_file() and photo.stat().st_mtime>=start,photo
    print(f'{key}: {n} views, {time.time()-start:.1f}s',flush=True)
