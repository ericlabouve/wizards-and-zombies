"""Elara's wardrobe studies. Run in Blender with -P millinery.py -- 1 2 3 4 5 6.
Each object is modelled in the same rest pose and scale as the playable Elara.
This review script never writes a game bank.
"""
from pathlib import Path
from math import sin,cos,pi,tau,exp,radians
from mathutils import Vector as V
import bpy,os,sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import elara as e
from regent import grid,gem,tube,finish
from elara import line,chart,crystal
names=['Nightfall','Meridian','North wind','Kingfisher','Wayfarer','Winter moon']

def spline(path,v):
    t=v*(len(path)-1);i=min(int(t),len(path)-2);t-=i
    a,b,c,d=[V(path[k]) for k in (max(0,i-1),i,i+1,min(i+2,len(path)-1))]
    return (b+(c-b)*t*t*(3-2*t)+.5*t*(1-t)*((1-t)*(c-a)-t*(d-b)))*.001

def plume(start,tip,col,accent,span,phase):
    p,q=V(start),V(tip)
    side=V((0,0,1))
    def spine(t):
        return p.lerp(q,t)+V((.041*sin(t*pi),-.04*sin(t*pi),.061*sin(t*pi)))
    line(spine,.00158,accent,60)
    for sign in (-1,1):
        def vane(u,v):
            r=sin(u*pi)**.73
            slits=sum(.72*exp(-((u-a)/.007)**2) for a in (.24,.32,.56,.68,.84))
            along=spine(u)+.057*v*r*(q-p).normalized()
            return along+sign*(span*r*v*(1-slits*v**4))*(side+V((.06,.39*sin(phase+u*4),0)))
        grid('Flight feather',vane,107,7,col,.00075)
        for j in range(1,40):
            line(lambda t:vane(j/40,t),.00034,accent if j%8==0 else col,5)

def design(i):
    base=e.ink if i in (1,4,5) else e.blue
    gold=e.silver if i in (1,6) else e.gold
    silk=finish('Pearl velvet',(.655,.64,.774),.48,.11,weave=True)
    sky=finish('Kingfisher silk',(.024,.209,.439),.37,.25,weave=True)
    bronze=finish('Dusk velvet',(.013,.011,.052),.62,.01,weave=True)
    if i==6:base=silk
    outer=[0,.328,.213,.137,.292,.165,.31][i]
    def rim(u,v):
        a=u*tau
        r=.102+v*(outer-.102)
        if i==1:
            z=.018*cos(a)-v*v*(.085-.052*cos(a))+.025*v*sin(a-.43)+.016*sin(3*a+.12)*v
        if i==2:z=.011*cos(a)+.052*v**2-.018*sin(v*pi)
        if i==3:z=.005*cos(a)+.019*v**1.4-.019*v*sin(a)
        if i==4:
            lift=exp(-3.25*(1+sin(a-.21)))
            z=.023*sin(a)+v*v*(.167*lift-.066+.031*cos(a))+.016*cos(a)
            r-=.073*lift*v*v
        if i==5:z=.005*cos(a)+.041*v*v+.011*sin(a*2+.8)*v
        if i==6:z=.012*cos(a)-.019*v+.053*sin(2*a-.4)*v**1.3+.025*v*v
        return V((r*sin(a),.012-.926*r*cos(a),1.757+z))
    grid('Brim',lambda r,u:rim(u,r),28,160,base,.0048)
    for amount,width in ((1,.0034),(.927,.00112)):
        line(lambda u:rim(u,amount),width,gold,187,True)
    if i not in (3,5):
        for j in range(40):
            u=(j+.5)/40
            gem(rim(u,.964),(.0021,)*3,gold,True)
        e.sprinkle(lambda u,t:rim(u,t)-V((0,0,.005)),68,89,.25,.89)
    profiles={
      1:[(0,8,1746,116),(0,10,1810,119),(0,13,1862,97),(-27,14,1930,77),(-60,16,1979,56),(-100,16,2005,34),(-149,21,1995,18),(-173,40,1947,3)],
      2:[(0,8,1753,114),(0,8,1825,110),(0,9,1897,72),(0,11,1983,34),(0,13,2044,3)],
      3:[(0,8,1746,114),(0,12,1794,122),(18,27,1820,153),(35,25,1864,139),(35,20,1892,76),(27,21,1898,2)],
      4:[(0,9,1741,114),(0,10,1803,126),(11,10,1861,115),(20,19,1905,94),(23,23,1913,41),(24,23,1912,1)],
      5:[(0,9,1748,118),(0,20,1822,127),(17,34,1879,108),(59,69,1895,74),(121,88,1869,56),(168,109,1802,42),(190,128,1710,34),(201,146,1625,23),(215,155,1563,3)],
      6:[(0,11,1748,113),(0,12,1810,119),(8,15,1863,101),(27,21,1932,72),(48,41,1984,46),(42,58,2020,29),(9,73,2054,13),(-25,77,2068,1)]}
    path=profiles[i]
    def cloth(u,v):
        p=spline(path,v)
        z=(spline(path,min(1,v+.0004))-spline(path,max(0,v-.0004))).to_3d().normalized()
        x=V((0,1,0)).cross(z).normalized()
        y=z.cross(x)
        a=tau*u
        crease=.019*sin(3*a+4*v)
        if i==2:crease=.016*cos(8*a)
        if i==3:crease+=.057*sin(16*a+.8*v)*sin(v*pi)
        if i in (1,5,6):
            crease+=(.064*sin(v*31+2*sin(a))+.025*sin(v*54+3*sin(a*2+1)))*sin(pi*v)
        if i==4:crease+=.024*cos(6*a+1.4*v)
        return p.to_3d()+p.w*(1+crease)*(x*sin(a)-y*cos(a))
    grid('Crown',cloth,138,112,base,0)
    if i in (1,5,6):e.sprinkle(cloth,97,81,.205,.89,.0012,.0082)
    if i in (2,6):
        n=8 if i==2 else 5
        for j in range(n):
            line(lambda t:cloth((j+(0 if i==2 else 1.15*t))/n,.09+.902*t),.0024,gold,121)
    if i==2:
        for j in range(8):
            for sign in (-1,1):
                line(lambda t:cloth((j+sign*t*.5)/8,.165+.374*t),.0015,gold,50)
            gem(cloth(j/8,.354),(.009,.01,.017),e.sapphire,True)
        for v in (.607,.63,.931):
            line(lambda u:cloth(u,v),.0024,gold,102,True)
        crystal(V((0,.013,2.063)),.014,.024,e.sapphire,loop=False)
    def sash(u,t):
        a=u*tau
        v=.045+t*(.14 if i in (1,5) else .17)
        p=cloth(u,v)
        p.z+=.012*cos(a)-.012*sin(a+.7)
        return p+V((.006*sin(a),-.006*cos(a),.004))
    if i==5:
        def sash(u,t):
            a=u*tau
            return V((.144*sin(a),.018-.133*cos(a),1.757+t*.064+.013*cos(a)+.012*sin(a+t)))
    grid('Ribbon',sash,152,8,sky if i in (4,5) else bronze,.003)
    for t in (0.,.115,.904,1.):
        line(lambda u:sash(u,t),.00124 if 0<t<1 else .00246,gold,192,True)
    if i in (1,3,5,6):
        for j in range(38):
            u=j/38
            gem(sash(u,.5),(.0026,)*3,gold)
    clip=sash([0,.041,0,-.142,-.159,.055,0][i],.5)+V((0,-.009,0))
    if i in (3,4):
        for k in range(3):
            end=V((-.24-.03*k,.201+.083*k,1.889+.03*k))
            plume(clip,end,[sky,silk,e.blue][k],gold,.044-.008*k,k)
    if i==5:
        p=spline(path,1).to_3d();gem(p,(.009,)*3,gold)
        crystal(p+V((0,0,-.049)),.02,.038)
    if i==6:
        for s in (-1,1):
            for j in range(6):
                line(lambda t:sash(s*(.013+.196*t),.51)+V((s*.043*t,-.014,.016+.074*t*sin(pi*(j+1)/13))),.0022,gold,45)
    chart(clip,.045 if i!=6 else .058,8,gold,e.glow,.9)
    gem(clip+V((0,-.014,0)),(.012,.009,.016),e.sapphire,True)
    e.tag('head')

if __name__=='__main__':
    choices=[int(i) for i in sys.argv[sys.argv.index('--')+1:]] or list(range(1,7))
    folder=Path(os.getenv('HAT_DIR','.web-build/atelier/hats')).resolve()
    folder.mkdir(exist_ok=True,parents=True)
    os.environ.update(PARTS='elara',SAVE='0',SKIP='1')
    e.hat=lambda:None
    sys.argv=['blender','--','study','regalia']
    import studio
    sc=studio.sc;cam=sc.camera
    original=set(sc.objects)
    for i in choices:
        design(i)
        for key,angle in (('front',14),('side',65)):
            a=radians(angle)
            aim=V((0,.006,1.704)) if key=='front' else V((0,.052,1.704))
            cam.location=aim+V((sin(a),-cos(a),.097))*2.22
            cam.data.lens=86 if key=='front' else 78
            cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
            sc.render.resolution_x=1140;sc.render.resolution_y=1270
            sc.render.filepath=str(folder/(str(i)+'-'+key+'.png'))
            bpy.ops.render.render(write_still=True)
        for o in set(sc.objects)-original:bpy.data.objects.remove(o,do_unlink=True)
