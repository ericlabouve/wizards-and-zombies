"""Isolated packaged-client checks. No server, saved games, or account required."""
import os,json,sys,csv,statistics,subprocess,re,time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('ASTRA_OUTPUT',root/'.web-build/Astra'))
exe=out/'Astral.app/Contents/MacOS/Astral'
profiles={'native':'r.ScreenPercentage 100','fast':'r.ScreenPercentage 80,r.SSR.Quality 0,r.Shadow.MaxResolution 768,r.Shadow.CSM.MaxCascades 2,r.AmbientOcclusionLevels 1,r.BloomQuality 3',
          'cinema':'r.ScreenPercentage 100,r.DynamicGlobalIlluminationMethod 1,r.ReflectionMethod 1,r.AntiAliasingMethod 4,r.Shadow.MaxResolution 2048'}
profiles.update(abbey=profiles['native'],plainabbey=profiles['native'],sea=profiles['native'],seafast=profiles['fast'],salt=profiles['native'],saltfast=profiles['fast'],hourfull=profiles['native'],hourfast=profiles['fast'])
for key in sys.argv[1:] or ['title','beach','native','returned','dawn']:
    # A/B compare the identical trial camera and graphics settings.
    label=key
    frames=3600 if key.endswith('-long') else 480
    spectate=key.endswith('-spectate')
    key=key.removesuffix('-spectate')
    painted=key.endswith('-painted')
    key=key.removesuffix('-painted')
    shared=key.endswith('-duo')
    key=key.removesuffix('-near').removesuffix('-long').removesuffix('-duo')
    stage={'plainpyre':111,'abbey':110,'plainabbey':110,'brook':113,'lantern':113,'mountup':120,'draught':117,'crown':117,'bestiary':117,'title':0,'beach':1,'returned':16,'dawn':8,'turn':9,'tour':90,'charge_camera':95,'sea':2,'seafast':2,'hour':31,'hourfull':31,'hourfast':31,'salt':32,'saltfast':32}.get(key,int(key) if key.isdigit() else 6)
    draw_scenes={'college':(130,'College',2.3),'visions':(131,'Bloom',1.55),
                 'gloves':(130,'Gloves',3.15),'escape':(139,'Escape',1.35)}
    hall=re.fullmatch('hall([125])',key)
    if hall:stage=117
    if key in draw_scenes:stage=draw_scenes[key][0]
    menu=key in ('title','choose','join','quad','room','duo','duorun','duocave','padprobe','settings','book','hands','request','navigation','adventure','shards','shardsloot','shards4','shardspyre','pause','fieldbook','pause_settings')
    spell = re.fullmatch(r'(book|hands)([0-9]|[1-3][0-9])', key)
    device=re.fullmatch(r'controls([012])',key)
    menu = menu or device or spell or key in ('weave','camera')
    if key.startswith(('chapterpause','vault')):menu=True
    if menu:stage=0
    log=out/(label+'.log')
    shot=out/(label+'.png')
    profile=key in profiles
    charge=40<=stage<=47
    # Record the moving track before contact and after its first beat,
    # then capture a first-person finisher and a guardian two-shot.
    shot_at={100:57,101:88,102:103,103:168,106:144}.get(stage,205 if charge else 69)
    if key=='mountup':shot_at=165
    if stage==136:shot_at=31
    if stage in (159,161):shot_at=39
    commands=[profiles.get(key,'r.ScreenPercentage 100'),'r.VSync 0','t.MaxFPS '+('0' if profile else '60'),
              'DEFER '*shot_at+'Shot showui filename='+str(shot)+' -nosuffix']
    if key not in ('tour','weave','charge_camera'):commands.append('DEFER ' * (182 if key=='mountup' else 370 if charge else 225 if stage in (104,105) else 265 if 100<=stage<=103 or stage==106 else 165 if stage==99 else 100)+(f'csvprofile frames={frames}' if profile else 'Quit'))
    args=[str(exe),'-windowed','-ForceRes','-ResX=1560','-ResY=900','-nosplash','-unattended','-stdout','-FullStdOutLogOutput','-Trial='+str(stage),'-ExecCmds='+','.join(commands)]
    if key in ('brook','lantern'):args.append('-'+key.title()+'Review')
    if key=='plainpyre':args.append('-PlainPyre')
    if key=='plainabbey':args.append('-PlainAbbey')
    if hall:args.append('-HallReview='+hall.group(1))
    if painted:args.append('-InkHands')
    if key in draw_scenes:
        _,sequence,at=draw_scenes[key]
        args+=['-DrawScene='+sequence,'-DrawAt='+str(at)]
    if key=='draught':args.append('-DraughtReview')
    if key=='crown':args.append('-CrownReview')
    if key=='bestiary':args.append('-Bestiary')
    if spectate:args+=['-FlightReviewSeats=4','-FlightReviewSpectator']
    if shared:args+=['-DrawReviewSeats=2','-FlightReviewSeats=2']
    if label.endswith('-near'):args.append('-FullMeshes')
    if key in ('wheel','wheel_god'):args+=['-WheelTrial']
    if key=='wheel_god':args+=['-GodPick']
    if device:args+=['-MenuTrial=controls','-Sample='+device[1]]
    elif spell:args+=['-MenuTrial='+spell[1],'-Sample='+spell[2]]
    elif menu:args+=['-MenuTrial='+key]
    if profile:args+=['-ExitAfterCsvProfiling','-Crowd']
    start=time.time()
    with log.open('w') as f:
        subprocess.run(args,stdout=f,stderr=subprocess.STDOUT,timeout=200,check=True)
    lines=log.read_text(errors='replace')
    if 70<=stage<=79:
        assert 'ASTRA LOCAL cast slot ' in lines and 'ASTRA LOCAL spells loaded ' in lines,key
    if key in ('wheel','wheel_god'):assert 'ASTRA WHEEL sectors' in lines
    if key=='vaultreview':assert 'ASTRA STUDIO isolated edit preview passed' in lines,key
    if key=='vaultvoice':assert 'ASTRA VOICE full-body pose and aurora passed' in lines,key
    if key in ('vault','vault1','vaultfirst'):assert 'ASTRA VAULT cast tier '+('0' if key=='vault1' else '9')+' mana' in lines,key
    if key=='navigation':assert 'ASTRA FRONT navigation passed with 40 spells' in lines
    if 'ASTRA score | 149 clips' not in lines:raise RuntimeError('Missing or outdated audio bank')
    if key=='padprobe':assert 'ASTRA COUCH controls passed' in lines
    if key=='weave':assert 'ASTRA WEAVE 80 casts passed' in lines
    if stage==106:assert "ASTRA HALF COUNTER passed" in lines
    if 100<=stage<=103:assert "ASTRA COUNTER passed" in lines
    if stage in (99,104):assert 'ASTRA soul arrived hero=3 party=3 hp=89.0' in lines
    if stage==105:assert 'ASTRA soul arrived hero=2 party=3 hp=42.0' in lines
    if key=='charge_camera':assert 'ASTRA charge camera passed' in lines
    if key=='tour':assert 'ASTRA TOUR victory after 12 guardians' in lines
    assert shot.exists() and shot.stat().st_mtime>=start and 'ASTRA READY' in lines,key
    for term in ('Error:','Fatal error','Ensure condition','Unknown mesh','Missing bank'):
        errors=[l[:200] for l in lines.splitlines() if term in l]
        if errors: raise RuntimeError(errors[:4])
    if profile:
        src=Path(lines.split('Writing CSV to file : ')[-1].splitlines()[0].strip())
        with src.open() as stream:
            rows=[r for r in csv.DictReader(stream) if r['FrameTime'] and r['FrameTime']!='FrameTime']
            times=sorted(float(r['FrameTime']) for r in rows)
        assert len(times)==frames
        report=dict(gpuMs=round(statistics.mean(float(r['GPUTime']) for r in rows),2),gameMs=round(statistics.mean(float(r['GameThreadTime']) for r in rows),2),frames=len(times),withinBudget=round(sum(t<=1000/60 for t in times)*100/frames,1),fps=round(1000/statistics.mean(times),2),medianMs=round(statistics.median(times),2),p95Ms=round(times[frames*95//100-1],2),p99Ms=round(times[frames*99//100-1],2),samples=re.findall('ASTRA BENCH ([^\n]+)',lines))
        (out/(label+'.json')).write_text(json.dumps(report,indent=2)+'\n')
        print(report,flush=True)
    print(label,round(time.time()-start,1),flush=True)
