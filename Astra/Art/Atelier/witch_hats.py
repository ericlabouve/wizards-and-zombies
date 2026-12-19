"""Six fabric silhouettes for Elara. Review only. Blender -b -P witch_hats.py -- 1 2 3 4 5 6"""
from pathlib import Path
import os,sys,random
from math import cos,sin,pi,tau,exp,radians,sqrt
import bpy
from mathutils import Vector as V
sys.path.insert(0,str(Path(__file__).resolve().parent))
from millinery import spline
from regent import gem,grid,tube,finish,circle
import elara as e
from elara import chart,line,crystal

# Spine in mm. Independent sections keep the cap broad at the skull and
# let the tip crumple down, reverse, or twist under its own weight.
spines=[
 [(0,8,1736,115),(0,12,1792,120),(13,17,1846,98),(44,18,1890,80),(85,17,1924,59),(119,19,1931,47),(132,20,1891,31),(150,26,1852,22),(181,35,1849,11),(216,37,1873,1)],
 [(0,8,1733,116),(-2,8,1794,118),(-15,6,1857,94),(-50,12,1908,72),(-96,13,1960,54),(-132,13,1969,38),(-149,11,1916,26),(-170,12,1873,17),(-205,4,1875,10),(-220,-7,1909,1)],
 [(0,8,1735,115),(-4,8,1805,114),(-27,12,1870,100),(-71,12,1928,75),(-121,10,1953,54),(-168,8,1938,41),(-198,4,1906,33),(-213,-3,1860,16),(-225,-8,1824,1)],
 [(0,8,1732,117),(3,9,1802,121),(23,17,1871,98),(56,20,1933,74),(104,17,1972,51),(155,11,1951,40),(191,4,1912,32),(213,-12,1874,24),(223,-18,1842,8),(222,-19,1827,1)],
 [(0,8,1734,116),(1,10,1790,120),(7,14,1841,97),(29,14,1907,73),(55,14,1950,54),(80,21,1964,36),(99,21,1922,23),(125,19,1895,16),(157,17,1913,9),(186,10,1892,1)],
 [(0,8,1732,118),(-1,7,1796,119),(-8,6,1859,93),(-24,8,1927,78),(-52,9,1994,44),(-74,10,1996,31),(-91,12,1943,24),(-113,17,1896,17),(-135,22,1873,10),(-174,27,1888,7),(-213,30,1855,1)]]
def sew(i):
    path=spines[i]
    rng=random.Random(i+25)
    family=i//2
    cloth=finish('Moon dyed felt',[(.045,.082,.181),(.046,.052,.132),(.007,.042,.093),(.018,.031,.097),(.036,.039,.072),(.019,.028,.06)][i],.83,.0,weave=True)
    leather=finish('Saddle leather',(.037,.016,.013) if family!=1 else (.006,.014,.03),.58,.04,weave=True)
    thread=finish('Antique thread',(.48,.276,.095),.56,.29)
    trim=finish('Faded edge',(.027,.021,.04),.92)
    metal=finish('Old gold',(.69,.37,.115),.30,.69)
    jewel=finish('Aquamarine',(.006,.37,.61),.17,.36,.27)
    # Fine dye flecks and broad irregular cloudy discolouration on the felt.
    tree=cloth.node_tree;bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Sheen Weight'].default_value=.055
    noise=tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=8
    noise.inputs['Detail'].default_value=5
    ramp=tree.nodes.new('ShaderNodeValToRGB')
    for k,amount in enumerate((.42,1.26)):
        pt=ramp.color_ramp.elements[k];pt.position=(.24,.76)[k]
        pt.color=(*[c*amount for c in cloth.diffuse_color[:3]],1)
    tree.links.new(noise.outputs[0],ramp.inputs[0]);tree.links.new(ramp.outputs[0],bs.inputs['Base Color'])
    width=[.389,.358,.392,.385,.37,.395][i]
    def peak(a,p,k):return exp(k*(cos(a-p)-1))
    nicks=[(rng.random()*tau,rng.uniform(.009,.05),rng.uniform(.007,.028))for _ in range(26)]
    def brim(u,v):
        a=u*tau
        front=cos(a)
        x=sin(a)
        sweep=[
          .066*sin(2*a+2.32)-.024*sin(3*a+.5)+.095*peak(a,1.42,10)-.031*peak(a,-1.42,12),
          .051*sin(2*a+.05)+.038*cos(3*a-.87)+.057*peak(a,-1.7,9),
          .099*x+.018*sin(2*a-.16)+.056*peak(a,1.43,7),
          -.092*x+.041*cos(2*a-.6)+.073*peak(a,-1.41,9),
          .037*sin(3*a+.24)+.029*cos(2*a-.22)-.036*peak(a,-1.6,15)+.019*sin(5*a+.6),
          -.056*sin(2*a-.53)+.032*sin(3*a+.87)+.014*cos(6*a+1.6)
        ][i]
        # Let the front settle just above the brow. At the sides the felt
        # curls at the edge, independently of the main bend.
        sweep-=[.043,.044,.013,.052,.062,.054][i]*peak(a,0,4)
        sweep+=[.038,.065,.016,.046,.031,.04][i]*peak(a,[-1.45,1.18,1.21,1.36,-1.06,1.26][i],9)
        if i==0:sweep+=.054*peak(a,.81,9)-.015*peak(a,-.16,7)
        if i==1:sweep+=.068*peak(a,-.71,9)-.010*peak(a,.1,9)
        fall=(.087-.069*front)
        sag=(sweep-fall)*v**1.62
        ridge=.013*sin(3*a+.7*i+.6*v)*sin(v*pi)+.0055*cos(6*a+v*2+i)*v**2
        z=1.746+.014*front+.008*x*(-1 if i%2 else 1)+sag+ridge
        if family==0:z+=.014*sin(5*a+1+i)*v**3+.009*sin(9*a-1)*v**4
        if family==2:z+=v**4*(.003*sin(34*a)+.003*sin(19*a+1))
        # Keep the outer edge from reaching quite as far where the fabric hangs.
        reach=width-.101+.014*sin(2*a+i)+.009*cos(3*a)
        r=.101+reach*v-.48*sag*sag/reach
        if family==2:
            for at,w,d in nicks:
                diff=abs((at-a+pi)%tau-pi)
                if diff<w:r-=d*(1-diff/w)*v**6
            r+=.003*sin(39*a)*v**4
        return V((r*x,.016-.91*r*front,z))
    grid('Swept felt brim',lambda v,u:brim(u+.5,v),42,480 if family==2 else 224,cloth,.0038)
    line(lambda u:brim(u,1),.0021,trim,560,True)
    if family!=2:
        line(lambda u:brim(u,.983),.00086,thread,264,True)
        if family==1:
            for sign in (-1,1):
                line(lambda u:brim(u,.926+.019*cos(24*tau*u)) + V((0,0,sign*.0025-.001)),.0012,thread,480,True)
            e.asterisms(brim,[(k/24,.936,.0057,0) for k in range(24)],metal,True)
            for k in range(24):
                def filigree(t):
                    u=(k+t)/24
                    return brim(u,.935-.105*sin(pi*t)**2)-V((0,0,.005))
                line(filigree,.0011,thread,30)
                for sign in (-1,1):
                    def leaf(t):
                        u=(k+.5+sign*(.23*t+.07*sin(pi*t)))/24
                        return brim(u,.832+.063*t+.021*sin(pi*t))-V((0,0,.005))
                    line(leaf,.0011,thread,19)
    else:
        for j in range(110):
            u=j/110
            if sin(u*39)<-.52:continue
            line(lambda t:brim(u+t*.005,.947+.008*t)+V((0,0,.0008)),.00082,thread,4)
    # Bias-cut folds converge at the concave side of each bend.
    folds=[(.28,.08,2,.5),(.385,.043,3,1.9),(.525,.09,2,4.8),(.687,.056,3,2.45),(.792,.054,2,.8)]
    def crown(u,v):
        c=spline(path,v)
        z=(spline(path,min(1,v+.0007))-spline(path,max(0,v-.0007))).to_3d().normalized()
        x=V((0,1,0)).cross(z).normalized()
        y=z.cross(x)
        a=tau*u
        crease=.014*cos(4*a+10*v)
        for loc,amp,count,phase in folds:
            d=v-loc-amp*sin(a*count+phase+i*.52)
            crease+=(.098*exp(-((d+.03)/.028)**2)-.149*exp(-(d/.016)**2))*peak(a,phase+i,.85)
        # Sharper diagonal pinch where a wool panel buckles against the band.
        for j in range(5):
            d=v-.23-.085*j+.087*sin(a+.6*j+i)
            pinch=peak(a,-1.3+.72*j+.32*sin(i+j),3.4)
            crease+=pinch*(.071*exp(-((d-.022)/.023)**2)-.175*exp(-(d/.012)**2))
        crease+=(.047*sin(6*a+v*8)+.031*sin(9*a+v*17))*sin(v*pi)
        return c.to_3d()+c.w*(1+crease)*(x*sin(a)-y*cos(a))
    grid('Gathered crown',crown,138,162,cloth,0)
    def belt(u,t):
        a=tau*u
        # Separate leather strap hugs the lower cone between creases.
        h=.014*cos(a)+.008*sin(a)*(-1 if i%2 else 1)
        z=1.759+h+.047*t+.004*sin(3*a+i)+[.003,-.002,.021,-.018,0,0][i]*sin(a)
        r=.127-.002*t+.002*sin(3*a+.2)
        return V((r*sin(a),.009-r*cos(a),z))
    grid('Leather hatband',belt,156,12,leather,.004)
    for t in (.045,.955):
        line(lambda u:belt(u,t),.00137,thread if family!=2 else trim,154,True)
    def face(u,t,thick=.004):
        return belt(u,t)+V((sin(u*tau),-cos(u*tau),0))*thick
    if family==0:
        for j in range(-4,5):
            u=j*.046+(.024 if i==0 else -.026)
            p=face(u,.48,.008)
            if j%2:
                chart(p,.018,6,metal,jewel,.95,.13)
            else:
                for n in range(6):
                    a=n*tau/6
                    gem(p+V((.013*sin(a),0,.013*cos(a))),(.0042,.004,.0092),metal,True,a)
                gem(p+V((0,-.004,0)),(.008,.006,.008),jewel,True)
        for j in range(31):
            u=j/31
            gem(face(u,.14),(.0018,)*3,metal)
    if family==1:
        for sign in (-1,1):
            line(lambda u:face(u,.5+sign*.31*cos(12*pi*u)),.0023,metal,264,True)
        for j in range(12):
            u=j/12+(.016 if i==2 else -.014)
            p=face(u,.5,.009)
            chart(p,.032,8,metal,e.silver,1.,0)
            crystal(p+V((0,-.012,0)),.013,.019,jewel,False)
        p=spline(path,1).to_3d()
        line(lambda t:p-V((0,0,.047*t)),.0011,metal,12)
        for j in range(4):gem(p-V((0,0,.012*j)),(.003,)*3,metal)
        chart(p-V((0,0,.058)),.023,8,metal,jewel)
        crystal(p-V((0,.003,.087)),.006,.016,jewel,False)
    if family==2:
        center=.052 if i==4 else -.04
        def buckle(t):
            a=t*tau
            def rounded(x):return (1 if x>=0 else -1)*abs(x)**.31
            return face(center+.053*rounded(sin(a)),.5+.55*rounded(cos(a)),.006)
        line(buckle,.0034,metal,100,True)
        line(lambda t:face(center+.047*t,.5,.009),.0025,metal,14)
        for j in [-1,1]:
            line(lambda t:face(center+j*.065,t),.004,leather,15)
        for j in range(16):
            u=center+.089+.048*j
            if u>center+.9:break
            gem(face(u,.5),(.0036,)*3,metal)
        chart(face(center-.079,.48,.009),.021,8,metal,e.sapphire)
    e.tag('head')

if __name__=='__main__':
    choices=[int(i)-1 for i in sys.argv[sys.argv.index('--')+1:]] or range(6)
    folder=Path(os.getenv('HAT_DIR','.web-build/atelier/witch')).resolve()
    folder.mkdir(exist_ok=True,parents=True)
    os.environ.update(PARTS='elara',SAVE='0',SKIP='1')
    e.hat=lambda:None
    sys.argv=['blender','--','study','regalia']
    import studio
    sc=studio.sc;cam=sc.camera
    # Keep the staff and the orrery out of the brim silhouettes.
    for obj in sc.objects:
        if obj.get('piece') in ('staff','tip','orb','rightHand','leftHand'):obj.hide_render=True
    original=set(sc.objects)
    for i in choices:
        sew(i)
        for key,angle in [('front',7),('side',-57 if i in (0,3,5) else 57)]:
            a=radians(angle)
            aim=V((0,.004,1.747))
            cam.location=aim+V((sin(a),-cos(a),.019))*2.38
            cam.data.lens=93
            cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
            sc.render.resolution_x=1380;sc.render.resolution_y=1280
            sc.render.filepath=str(folder/(str(i+1)+'-'+key+'.png'))
            bpy.ops.render.render(write_still=True)
        for ob in set(sc.objects)-original:bpy.data.objects.remove(ob,do_unlink=True)
