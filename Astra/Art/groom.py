"""Sculpt and tint secondary strands from the imported ribbon centre lines.

Each lock has a different profile, and travels with the parent head / dappled
wind material. Number of sides below refers to the source artist's individual
ring sweeps (including the seam for Sable). Dimensions are metres.
"""
from math import sin,cos,pi,tau,floor
from mathutils import Vector as V

def groups(mesh,n):
    g=list(range(n))
    def root(a):
        while g[a]!=a:g[a]=g[g[a]];a=g[a]
        return a
    for tri in mesh[1]:
        if max(tri)>=n:continue
        k=root(tri[0])
        for i in tri[1:]:g[root(i)]=k
    result={}
    for i in range(n):result.setdefault(root(i),[]).append(i)
    return result.values()

def clamp(t):return min(1,max(0,t))

def sweep(a,b,t):
    t=clamp((t-a)/(b-a))
    return t*t*(3-2*t)

def groom(mesh,model,uv):
    v,f,c=mesh
    # size: (radial samples, radius multiplier, highlight count)
    profiles=({126:(6,.91,4),174:(6,.90,4),87:(3,.74,0)},
              {207:(9,.98,3),105:(5,.67,0),208:(8,.82,5),110:(5,.66,0),
               78:(6,.88,2),64:(4,.68,0),80:(5,.76,1),70:(7,.98,2),28:(4,.8,0)},
              {205:(5,.92,1)},
              {173:(6,.95,4),115:(4,.67,0),125:(6,.94,4),83:(4,.64,0)})[model]
    shadow=V(((.092,.081,.131),(.146,.095,.064),(.032,.013,.011),(.087,.052,.12))[model])
    shine=V(((.965,.874,.681),(.914,.764,.612),(.145,.076,.052),(.583,.461,.718))[model])
    count=0
    for section in groups(mesh,len(uv)):
        size=len(section)
        if size not in profiles or uv[section[0],0]>=0:continue
        sides,radius,details=profiles[size]
        repeat=int(model==3)
        radii=sides-repeat
        rows=(size+repeat)//sides
        assert rows*sides==size+repeat
        fringe=model==1 and size in (208,110,78,64,80)
        beard=model==1 and size in (70,28)
        if beard and v[section[0]][2]>.13:continue # crown jewel
        count+=1
        phase=count*2.39996
        base,profile=[],[]
        for i in range(rows):
            ring=section[i*sides:(i+1)*sides]
            axis=sum((V(v[k])for k in ring[:radii]),V())/radii
            t=i/(rows-1)
            dx=V()
            # Draw the storm-curls out over the raised collar instead
            # of through it. Lower, darker beard under the old man's chin.
            if fringe:
                nape=sweep(.80,.38,abs(axis.x)/.22)*sweep(.028,-.025,axis.y)
                dx.y-=nape*(.133+.018*sin(phase))*sweep(.19,.068,axis.z)
                dx.z-=nape*.080*sweep(.146,.006,axis.z)
                dx.x+=nape*.026*sin(phase+5*t)*t
            if beard:
                dx.z-=(.015+.006*sin(phase))*t*t*sweep(.092,.022,axis.z)
                dx.y+=.008*t*t
            base.append(axis+dx);polygon=[]
            for j,k in enumerate(ring):
                offset=V(v[k])-axis
                offset*=radius*(1+.051*sin(phase+2.35*(j%radii)+3*t))
                polygon.append(offset)
                v[k]=tuple(base[-1]+offset)
                value=.78-.19*cos(t*tau)+.18*sin((j%radii)*2.73+phase+4*t)
                if not details:value*=.74
                if not model==2:
                    col=V(c[k])
                    value*=.76 if beard else 1
                    hue=shadow.lerp(shine,clamp((col.x+col.z)*.42))
                    c[k]=tuple(col.lerp(hue,.39)*value)
            profile.append(polygon[:radii])
        for strand in range(details):
            last=None
            for i,(p,ring) in enumerate(zip(base,profile)):
                t=i/(rows-1)
                a=(phase+strand*2.393+.57*sin(t*4+phase)+.17*sin(strand+t*14+phase))*radii/tau
                j=floor(a)
                u=ring[j%radii];w=ring[(j+1)%radii]
                normal=u.lerp(w,a-j)
                edge=(w-u).normalized()
                width=min((.0011 if beard else .0018),.21*normal.length)*(.02+.98*sin(pi*t)**.52)
                spread=.92+.23*sin(pi*t)**.25+.19*cos(t*8+phase+strand)
                if strand==1 and not beard:
                    spread+=.35*sin(2*pi*t+phase)*t**.65
                q=p+normal*spread
                sheen=.59+.20*cos(phase+strand*2.6)+.18*sin(5*phase+9*t)
                lit=shine*max(.15,sheen)
                if strand%2:lit=lit.lerp(shadow,.63)
                row=[]
                for s,dye in ((-1,lit), (1,lit.lerp(shadow,.71))):
                    row.append(len(v));v.append(tuple(q+edge*(s*width)));c.append(tuple(dye))
                if last:f.append((last[0],last[1],row[1],row[0]))
                last=row
    assert count==(36,110,18,40)[model], (model,count)
