"""Small shared meshes for live hazards, dials, relics and spells."""
import sys, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshbank import Bank
from math import sin,cos,pi,tau
bank=Bank("light")
colors=[(.07,.72,1.),(1.,.29,.032),(.02,.91,.27),(.43,.095,1.),(1.,.056,.015),(1.,.64,.13),(.76,1.,1.),(.02,.26,.43)]
def mesh(name,fn,n,h,col,mat='glow',smooth=True):
    v=[];f=[];c=[]
    for i in range(h+1):
        for j in range(n):
            x,y,z,l=fn(j*tau/n,i/h)
            v.append((x,y,z));c.append([a*l for a in col])
            if i<h:
                k=n*i+j;q=n*i+(j+1)%n
                f.append((k,q,q+n,k+n))
    bank.add(name,v,f,c,mat,smooth)
def lathe(name,rings,col,material='metal',n=24):
    def point(a,t):
        r,z,l=rings[round(t*(len(rings)-1))]
        return cos(a)*r,sin(a)*r,z,l*(1-.13*(int(round(a*n/tau))%2))
    mesh(name,point,n,len(rings)-1,col,material,False)
for i,c in enumerate(colors):
    mesh('LR'+str(i),lambda a,t:((1+.016*cos(t*tau))*cos(a),(1+.016*cos(t*tau))*sin(a),sin(t*tau)*.026,1),48,4,c)
    lathe('LD'+str(i),[(.002,-1,.4),(.77,-.06,.85),(.66,.36,1),(.002,1,.56)],c,'glow',6)
    lathe('LB'+str(i),[(.025,-.5,.8),(.025,.5,.92)],c,'glow',6)
lathe('LPearl',[(.15*cos(a),.15*sin(a),.7+.28*cos(1.2*a)) for a in [-1.56+i*3.12/14 for i in range(15)]],(.72,.94,1.),'ice')
gold=(.81,.49,.185)
lathe('LPlate',[(1.72,-.23,.35),(2.08,-.16,.53),(2.1,.024,.78),(1.96,.041,1),(1.89,.043,.3),(1.79,.03,1),(1.73,.015,.14),(.8,.015,.11),(.71,.027,.85),(.64,.032,.38),(.01,.037,.14)],gold,n=64)
lathe('LFont',[(.5,0,.7),(.48,.09,.84),(.32,.22,.33),(.29,.55,.8),(.48,.69,.85),(.55,.86,.41),(.52,.91,1.),(.41,.92,.73),(.01,.75,.22)],gold)
lathe('LChest',[(.65,0,.4),(.73,.1,.7),(.71,.18,.45),(.65,.23,.16),(.68,.55,.18),(.72,.61,.75),(.72,.68,.98),(.7,.72,.16),(.68,.75,.62),(.63,.88,.4),(.5,1.,.68),(.07,1.02,.45)],gold,n=8)
# Wind-cut mantles and hanging veils on the seven witnesses.
def mantle(a,t):
    fold=.068*cos(13*a+t*1.6)+.038*sin(28*a+3*t)+.089*sin(5*a)
    r=.27+.43*(1-t)**2+.13*sin(t*pi)+.22*t**8+fold*(1.17-.65*t)
    return (.89*r*cos(a),.83*r*sin(a)-.22*(1-t)**3,
        1.53*t+(.12*sin(5*a)+.06*cos(14*a))*(1-t)**5, (.61+.24*t+2.2*fold))
mesh('LVeil',mantle,96,13,(.037,.046,.085),'matte')
def hood(a,t):
    r=.43*(1-t*t)**.5*(1+.067*cos(8*a))
    return (r*cos(a),r*sin(a)+.08-.17*t,t*.6+1.47,.63+.26*cos(a*7))
mesh('LHood',hood,48,21,(.05,.066,.115),'matte')
mesh('LHollow',lambda a,t:(.224*cos(a)*sin(pi*t),.466+.055*sin(a)*sin(pi*t),1.67-.294*cos(pi*t),.92),32,18,(.002,.003,.007),'matte')
lathe('LStaff',[(.025,-1,.6),(.021,.86,.7),(.082,.91,1),(.031,.97,1)],gold,n=9)
lathe('LCollar',[(.41,1.26,.59),(.55,1.42,1),(.54,1.46,.77),(.33,1.58,.32)],gold,n=16)
bank.save()
