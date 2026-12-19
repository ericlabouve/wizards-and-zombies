"""Northlight • a six second, 24 fps acting study for Elara.

Render the saved studio sculpt without altering it, for instance:
  blender -b Elara.blend -t 2 -P aurora.py -- path/to/frames 1 32 61 94 133
Omit frame numbers to render all 144 PNGs. SAVE=1 keeps an animated blend
beside them. SIZE=40 SAMPLES=3 gives a light framing check.
"""
from pathlib import Path
from math import sin,cos,pi,tau,exp,sqrt,radians
from mathutils import Vector as V,Matrix
import bpy,os,sys

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from elara import JOINTS,Z,smooth,gem,finish,tube
sc=bpy.context.scene
FPS=24
LENGTH=144

def motion(p,f,**values):
    for channel,value in values.items():
        setattr(p,channel,value)
        p.keyframe_insert(data_path=channel,frame=f)

def place(label,position,parent=None,data=None):
    ob=bpy.data.objects.new(label,data)
    bpy.context.collection.objects.link(ob)
    if data is None:
        ob.empty_display_type='SPHERE'
        ob.empty_display_size=.036
    ob.location=position
    if parent:attach(ob,parent)
    return ob

def attach(ob,parent):
    ob.parent=parent
    ob.matrix_parent_inverse=Matrix.Translation(-V(parent.location))

def illuminate(label,position,power,tint,size,parent=None):
    src=bpy.data.lights.new(label,'POINT')
    src.energy=power;src.color=tint;src.shadow_soft_size=size
    src.use_shadow=False
    return place(label,position,parent,src)

def expression():
    """Upper lids roll downward and lower lids gather against the globe.
    The eyelash tips rotate downwards just as the eyes close."""
    def lid(e,s):
        base=-.31+.166*e-.45*exp(-((e+13)/3.8)**2)
        t=max(0,min(1,.5+e/34.8))
        w=sin(t*pi)**.783
        return base+w*(6.8-.105*e-.334*s),base-w*(5.4+.119*e-.12*s)
    def sphere(e,z):
        return 71.3+15.2*sqrt(max(0,1-(e/20.2)**2-(z/17.55)**2))-.217*e
    def blend(ob,name,path,action):
        if ob.data.shape_keys is None:ob.shape_key_add(name='Basis',from_mix=False)
        key=ob.shape_key_add(name=name,from_mix=False)
        for p in key.data:
            x,y,z=p.co;z=z*1000-Z*1000
            if abs(z)>19 or y>-.041:continue
            s=1 if x>0 else -1
            target=path(abs(x)*1000-31.04,-y*1000,z,s)
            if target:
                e,d,v=target
                p.co=((31.04+e)*s*.001,-d*.001,Z+.001*v)
        for f,w in action:motion(key,f,value=w)
    def close(e,d,z,s):
        if abs(e)>=17.4:return
        top,low=lid(e,s)
        w=smooth(top+10,top,z)*smooth(low-7,low,z)
        if w<=0:return
        seam=low+.245*(top-low)
        t=z+.983*w*(seam-max(low,min(top,z)))
        depth=d+(sphere(e,t)-sphere(e,z))*smooth(14,10,abs(z))
        q=smooth(1.36,-.74,max(low-z,z-top))
        return e,depth+q*(sphere(e,t)+1.34-depth),t
    def close_lash(e,d,z,s):
        u=min(17.4,max(-17.4,e))
        top,low=lid(u,s)
        seam=low+.245*(top-low)
        origin=low if water else top
        dep=d-sphere(u,origin)
        return e,sphere(u,seam)+dep+.29,seam+z-origin-(0 if water else 1.57*max(0,dep-1.49))
    def glance(e,d,z,s):
        x=e+1.98*s
        v=z-.62
        return x,sphere(x,v)+d-sphere(e,z),v
    blink=[(1,0)]
    for n in (26,87):
        blink.extend(((n-3,0),(n-2,.2),(n-1,.82),(n,1),(n+1,.77),(n+2,.37),(n+4,.04),(n+5,0)))
    blink.append((145,0))
    for ob in tuple(sc.objects):
        name=ob.name.split('.')[0]
        if name=='Elara Aurora':blend(ob,'Night falls',close,blink)
        elif name in ('Elara Mauve','Elara Eyeliner','Elara Lash'):
            water=name=='Elara Mauve'
            blend(ob,'Night falls',close_lash,blink)
        elif name=='Elara Horizon':
            blend(ob,'Gaze',glance,[(1,0),(22,0),(26,.94),(42,.95),(67,.55),(83,.26),(86,0),(145,0)])

def gust(label,parent,pivot,dims,accept):
    """Animate one continuous cage across each assembly. Embroidery, seams,
    gilding and the fabric beneath them follow exactly the same field."""
    lat=bpy.data.lattices.new(label)
    lat.points_u=6;lat.points_v=5;lat.points_w=11
    lat.interpolation_type_u='KEY_BSPLINE';lat.interpolation_type_v='KEY_BSPLINE';lat.interpolation_type_w='KEY_BSPLINE'
    cage=place(label,pivot,parent,lat)
    pts=[p.co for p in lat.points]
    ext=V([max(p[i] for p in pts)-min(p[i] for p in pts) for i in range(3)])
    cage.scale=V([a/b for a,b in zip(dims,ext)])
    cage.hide_render=True
    for ob in tuple(sc.objects):
        if ob.type in ('MESH','CURVE') and accept(ob):
            ob.modifiers.new(label,'LATTICE').object=cage
    cage.shape_key_add(name='Rest')
    hair=label=='Tide'
    for i in range(3):
        target=cage.shape_key_add(name=['Crosswind','Echo','Lift'][i],from_mix=False)
        for a,pt in zip(target.data,pts):
            x,y,z=V(pivot)+pt*cage.scale
            w=smooth(1.688,1.195,z) if hair else smooth(1.054,.24,z)
            turn=(1.76-z)*8.5+4.3*x if hair else (1.04-z)*4.1+2.62*x
            theta=turn+i*pi*.5
            d=V((cos(theta),.57*sin(theta+1.1),.25*cos(theta+.73)))*w*(.041 if hair else .024)
            if i==2:
                d=V((-.075-.026*cos(turn),.046,.084+.036*sin(turn)))*w if hair else V((-.057,.055,.084+.038*cos(turn)))*w
            if label=='Felt':
                # The band holds the crown to the skull. A wave crosses
                # the bent tip and travels on to the hanging jewel.
                drop=smooth(-.074,-.213,x)
                w=drop*(.72+.28*smooth(1.84,1.74,z))
                d=V((.008,.021,.005))*w if i==0 else V((.004,-.004,-.013))*w
                if i==2:d=V((.009,.037,.019))*w
            a.co=pt+V([a/b for a,b in zip(d,cage.scale)])
        target.slider_min=-1
        for f in range(1,146,3):
            wind=power(f-(5 if hair else 7))
            t=(f-1)/144
            factor=cos(tau*(3 if hair else 2)*t+pi*i/2)
            val=factor*(.41+.54*wind) if i<2 else wind
            motion(target,f,value=val)

def power(f):
    return smooth(19,67,f)*(1-smooth(86,126,f))

def body():
    parts={}
    root=place('Levitate',(0,0,0))
    for name in ('body','head','leftUpper','leftFore','leftHand','rightUpper','rightFore','rightHand','staff','orb'):
        parent='body'
        if name=='body':parent=None
        if name.endswith('Fore'):parent=name[:-4]+'Upper'
        if name.endswith('Hand'):parent=name[:-4]+'Fore'
        if name=='staff':parent='rightHand'
        if name=='orb':parent='leftHand'
        parts[name]=place('Lift • '+name,JOINTS[name],parts.get(parent,root))
    for ob in tuple(sc.objects):
        key=ob.get('piece')
        if key:attach(ob,parts.get(key,root))
    # Keep the neckline stationary at the choker while the jaw follows the
    # head turn. A soft hook avoids exposing the moving edge of the throat.
    throat=sc.objects['Elara Aurora']
    attach(throat,parts['body'])
    weights=throat.vertex_groups.new(name='Neck blend')
    by_height={}
    for vert in throat.data.vertices:
        w=round(100*smooth(1.498,1.571,vert.co.z))
        if w:by_height.setdefault(w,[]).append(vert.index)
    for w,idx in by_height.items():weights.add(idx,w/100,'REPLACE')
    mod=throat.modifiers.new('Turn','HOOK')
    mod.object=parts['head']
    mod.matrix_inverse=Matrix.Translation(-V(JOINTS['head']))
    mod.vertex_group=weights.name
    mod.falloff_type='NONE'
    gust('Tide',parts['head'],(0,.02,1.467),(.62,.57,.897),lambda ob:ob.get('hair',False))
    gust('Felt',parts['head'],(-.061,0,1.85),(.43,.42,.366),
         lambda ob:ob.get('felt') in ('crown','pendant'))
    gust('Silk',parts['body'],(0,0,.818),(.87,.79,1.596),lambda ob:ob.get('piece')=='body' and 'Breeches' not in ob.name)
    # The rolling orrery gathers a cloud of faint guide stars before release.
    spark=finish('Ice light',(.333,.757,1),.26,.02,3.4)
    stars=[]
    for i in range(34):
        ob=gem(JOINTS['orb'],(.001,)*3,spark,True)
        attach(ob,parts['orb'])
        stars.append(ob)
    w=illuminate('Starbeam',V(JOINTS['tip'])+V((-.002,-.012,-.05)),0,(.24,.59,1),.109,parts['staff'])
    o=illuminate('Glacial fill',V(JOINTS['orb'])+V((0,.055,.051)),0,(.28,.571,1),.134,parts['orb'])
    for f in range(1,LENGTH+2,2):
        phase=(f-1)/LENGTH
        t=tau*phase
        wind=power(f); breath=sin(t*2)
        draw=smooth(17,54,f)*(1-smooth(73,93,f))
        raise_wand=smooth(31,66,f)*(1-smooth(87,123,f))
        pulse=exp(-((f-85)/9.5)**2)
        toss=smooth(45,75,f)*(1-smooth(89,116,f))
        swing=smooth(75,87,f)*(1-smooth(92,127,f))
        anticipation=smooth(1,18,f)*(1-smooth(19,38,f))
        curl=sin(t*3)*wind
        def ang(k,x,y,z):
            motion(parts[k],f,rotation_euler=(radians(x),radians(y),radians(z)))
        motion(root,f,location=(0,0,.087*wind+.005*(.5-.5*cos(2*t))))
        ang('body',.43*breath+2.5*draw,-2.7*draw,2.4*sin(t)+4.3*draw-5.3*swing)
        ang('head',1.21*sin(t+.07)+3.8*draw-4.3*toss,-1+2.83*draw-2*swing,4.37*sin(t)+10*draw-4.61*swing)
        ang('leftUpper',-3*breath-14*draw+3.2*swing,-4.7*wind-3*curl,3.73*draw+4.3*sin(t))
        ang('leftFore',-4*sin(t)-9*draw+7.73*swing,-4.3*draw,-9.2*draw+4.2*swing)
        ang('leftHand',2*sin(2*t)+14*draw-9*swing,8*draw,3*curl)
        ang('rightUpper',3.1*sin(2*t)-17*raise_wand,3.77*anticipation+5*swing,-1.5+10*raise_wand-9*swing)
        ang('rightFore',-2*breath-8.5*raise_wand+19*swing,7*draw-8*swing,13.3*draw-4*swing)
        ang('rightHand',1.23*sin(t)+7*draw+3*swing,-11*anticipation+15*draw-5*swing,4.61*sin(2*t)+6.4*draw)
        ang('staff',9*draw-19*swing,7*draw-6*swing,-2*sin(t))
        p=V(JOINTS['orb'])+V((-.061*toss,-.041*toss,.036+.011*cos(t*2)+.146*toss))
        motion(parts['orb'],f,location=p,rotation_euler=(.38*sin(t),t+.44*sin(t),t*2-.72*sin(t)))
        for i,star in enumerate(stars):
            az=tau*(i*.61803)+t
            h=(i+.5)/17-1
            width=sqrt(1-h*h)
            r=.137+.039*(i%4)/3+.293*smooth(80,99,f)
            brightness=(.7+.3*cos(i+11*t))*smooth(31,69,f)*(1-smooth(85,102,f))
            offset=V((width*cos(az),width*sin(az),h))*r
            motion(star,f,location=V(JOINTS['orb'])+offset,scale=V((.003,.003,.005))*max(.00005,brightness))
        motion(o.data,f,energy=.87+3.4*wind+3.1*pulse)
        motion(w.data,f,energy=.64+3.7*draw+10.4*pulse)
    return parts

def camera():
    # Cut on the upward motion of the armillary, then match back as it drops.
    for k in (1,40,108):
        data=bpy.data.cameras.new('Northlight')
        ob=place('Northlight',(0,0,0),data=data)
        sc.timeline_markers.new('Stage '+str(k),frame=k).camera=ob
        if k==1:sc.camera=ob
        for f in range(1,146,3):
            a=tau*(f-1)/144
            wind=power(f)
            if k==40:
                q=smooth(36,116,f)
                angle=radians(18-36*q)
                pos=V((-.016,-.084,1.526+.1*wind+.012*sin(a)))
                dist=2.917+.071*cos(2*a)
                data.lens=74.
                pitch=.031
            else:
                angle=radians(14+22*sin(a))
                dist=4.672+.086*cos(a)
                pos=V((0,0,1.04+.094*wind))
                data.lens=70.
                pitch=.037+cos(a)*.019
            p=pos+dist*V((sin(angle),-cos(angle),pitch))
            motion(ob,f,location=p,rotation_euler=(pos-p).to_track_quat('-Z','Y').to_euler())

def main():
    params=sys.argv[sys.argv.index('--')+1:]
    out=Path(params[0]).resolve()
    out.mkdir(exist_ok=True,parents=True)
    assert any(o.name=='Elara Aurora' for o in sc.objects),'Open the Elara studio scene first.'
    sc.render.resolution_x=800;sc.render.resolution_y=960
    sc.render.resolution_percentage=int(os.getenv('SIZE','100'))
    sc.render.use_persistent_data=True
    sc.render.fps=FPS;sc.frame_start=1;sc.frame_end=LENGTH
    sc.cycles.max_bounces=3;sc.cycles.glossy_bounces=2;sc.cycles.diffuse_bounces=1
    sc.cycles.samples=int(os.getenv('SAMPLES','5'))
    sc.cycles.use_denoising=True
    sc.cycles.adaptive_threshold=.057
    sc.cycles.use_animated_seed=False
    expression()
    body()
    camera()
    sc.frame_set(1)
    sc.render.filepath='//Star'
    if os.getenv('SAVE')=='1':
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northlight.blend'))
    if os.getenv('SKIP')=='1':return
    frames=[int(i)for i in params[1:]]
    if not frames:
        bpy.ops.render.render(animation=True)
    else:
        for f in frames:
            sc.frame_set(f)
            sc.render.filepath=str(out/('Star%04d.png'%f))
            bpy.ops.render.render(write_still=True)

if __name__=='__main__':main()
