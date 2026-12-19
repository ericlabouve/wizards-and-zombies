"""The crossing bell and split clockship. Run with Blender -b -P passage.py."""
from math import sin,cos,tau,pi
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshbank import Bank
bank=Bank('passage')
brass=(.7,.34,.095)
gold=(.98,.64,.21)
hull=(.067,.095,.155)
light=(1,.61,.19)
patina=(.12,.29,.27)
vert=[]; faces=[]; colors=[]
def flush(name,kind='metal'):
    obj=bank.add(name,vert,faces,colors,kind,False)
    if 'Clock' in name:obj.location.z=-12
    vert.clear();faces.clear();colors.clear()
def surface(profile,n=96,lo=0,span=tau,offset=(0,0,0),flute=0):
    base=len(vert)
    for k,(r,z,c) in enumerate(profile):
        for j in range(n+1):
            a=lo+span*j/n
            d=r*(1+flute*(.5+.5*cos(24*a)))
            vert.append((offset[1]+d*sin(a),offset[0]+d*cos(a),offset[2]+z))
            colors.append([v*(.86+.12*sin(67*a+2.35*k)) for v in c])
            if j and k:
                t=len(vert)-1
                faces.append((t-n-2,t-1,t,t-n-1))
def band(r,z,w,h,c,**kw):
    surface([(r-w,z-h,c),(r-w,z+h,c),(r+w,z+h,c),(r+w,z-h,c),(r-w,z-h,c)],**kw)
surface([(0,0,hull),(3.05,0,patina),(3.18,-.15,gold),(3.12,-.38,brass),(3.14,-.95,hull),
         (3.48,-2.55,patina),(3.92,-3,brass),(4.46,-3.4,gold),(4.49,-3.59,brass),
         (4.18,-3.7,patina),(3.8,-3.51,hull),(2.82,-1,hull),(0,-.8,hull)],flute=.019)
for z,r in [(0,3.06),(-.45,3.14),(-.83,3.17),(-2.49,3.53),(-2.64,3.63),(-3.34,4.46),(.01,2.54),(.01,1.01)]:
    band(r,z,.056,.047,gold)
for i in range(24):
    a=tau*i/24
    surface([(3.17,-.85,brass),(3.35,-1.37,gold),(3.53,-2.49,brass),(3.26,-2.48,hull),(3.10,-.84,hull)],4,a,.032)
    band(1.77,.014,.73,.015,brass,n=3,lo=a,span=.021)
surface([(.55,.01,brass),(.54,.26,gold),(.25,.45,brass),(.25,.89,hull),(.02,1.2,gold)],32)
flush('VBell')
for i in range(24):
    a=tau*(i+.5)/24
    band(3.36,-1.55,.02,.31,light,n=3,lo=a-.013,span=.026)
flush('VChime','glow')
# One semicircle per mesh. The cinematic separates them at the meridian.
surface([(0,0,hull),(8,0,patina),(9.4,.37,gold),(10,.32,brass),(10,-.18,hull),(9.6,-.36,brass),
         (8.32,-1.23,patina),(7.67,-1.46,hull),(6.17,-2.3,hull),(4.24,-3.35,brass),
         (3.63,-4.29,hull),(2.24,-5.3,gold),(0,-5.48,hull)],96,0,pi,flute=.018)
for r,z in [(9.96,0),(9.77,-.29),(8.48,-1.24),(6.23,-2.26),(4.46,-3.43),(3.8,-4.16),(2.25,-5.31)]:
    band(r,z,.144,.09,gold,span=pi)
for i in range(24):
    a=pi*(i+.5)/24
    band(9.92,.12,.51,.28,brass,n=4,lo=a-.033,span=.066)
    h=1.42+1.2*cos(a*12)+.31*sin(5*a)
    surface([(.01,.1,hull),(.54,.1,hull),(.43,.45,patina),(.35,h,brass),(.3,h+.08,gold),(.02,h+.96,hull)],12,offset=(8.63*cos(a),8.63*sin(a),0))
    surface([(9.68,-.36,brass),(8.5,-1.49,gold),(4.49,-3.49,brass),(2.42,-5.17,hull)],5,a,.034)
flush('VClock')
for i in range(48):
    a=pi*(i+.5)/48
    band(9.84,-.46,.086,.06,light,n=4,lo=a-.018,span=.036)
    band(6.88,-2,.12,.15,(.07,.77,1),n=4,lo=a-.009,span=.018)
band(3.23,-4.85,.31,.26,light,span=pi)
flush('VClockFire','glow')
bank.save()
