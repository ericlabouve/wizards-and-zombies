"""Wizard costume details for the animated elbow and ankle pivots.

Metres in the same bind space as actors.py. Negative U bypasses the portrait
atlas. V values 2..3 store the cloth influence down a free hanging panel.
"""
from math import cos,sin,pi,tau
import numpy as np

def shade(c,k):
    return tuple(min(1,max(0,x*k))for x in c)

def sleeve(m,hero,part,portrait,cloth,school,gold):
    """Sew two independently weighted embroidered tails into the elbow cuff."""
    base,uv,tint=portrait
    verts,faces,paint=m
    add_uv=[(-1.,0.)]*(len(verts)-len(uv))
    at=len(uv)
    side=1 if part==3 else -1
    silk=(.29,.49,.76) if hero==0 else (.56,.071,.021) if hero==1 else (.057,.36,.143) if hero==2 else (.287,.078,.46)
    lining=tuple(.44*a+.56*b for a,b in zip(silk,cloth))
    for panel in range(2):
        outer=panel==0
        length=(.248,.172,.258,.301)[hero]*(1 if outer else .72)
        span=(.054,.052,.056,.041)[hero]*(1 if outer else .87)
        last=None
        for j in range(11):
            t=j*.1
            wave=t*t*(3-2*t)
            # Elara's comet, Orren's split pennant, Ivara's long willow
            # leaf and the pale incised crescent of Sable's shroud.
            w=(.34+.81*sin(t*pi)**.63,.44+.37*sin(t*2.5),
               .16+.92*sin(t*pi)**.81,.33+.37*sin(t*5.3)**2)[hero]
            row=[]
            for i,u in enumerate((-1.,-.82,-.12,.12,.82,1.)):
                width=u*span*w
                x=side*((.036 if outer else .013)+(.095 if outer else .067)*t+.013*sin(2*pi*t)*wave)
                x+=width*.47*side
                y=-.018-length*t
                z=-.023-.062*t+.037*sin(t*3.6)*wave+width*.85
                if not outer:z-=.066*t
                # Fluted silk with a stitched edge and spine.
                y+=.009*sin(u*pi*1.7-.7*t)*wave
                z+=.009*cos(6*u+5*t)*wave
                if j>=8:
                    end=(j-8)/2
                    if hero==0:y-=.038*end*(1-abs(u))
                    if hero==1:y-=.05*end*abs(u)
                    if hero==2:y-=.034*end*(1-abs(u))
                    if hero==3:y+=.047*end*cos(u*1.7+.7)
                colour=gold if abs(u)>.9 else school if abs(u)<.2 and j>=7 else silk if (j==8 or abs(u)<.2) else lining
                weight=wave*(1. if outer else .78)
                row.append(len(verts));verts.append((x,y,z))
                paint.append(shade(colour,(.53+.44*t)*(.91+.09*cos(3*u+t*6))))
                add_uv.append((-1.,2.+weight))
            if last is not None:
                for i in range(5):
                    q=(last[i],last[i+1],row[i+1],row[i])
                    faces.append(q if side>0 else q[::-1])
            last=row
    return (base,np.concatenate((uv,np.asarray(add_uv))),np.concatenate((tint,np.asarray(paint[at:]))))

def tailor_boot(m,portrait,part,knee,cloth,gold,patch,ball):
    """Divide the original single rigid shin at an overlapping leather collar.
    Cut only the cylindrical section of each boot, leaving all toe and heel
    geometry, the original skin UVs and the sole plane intact."""
    v,f,c=m
    hero,uv,tint=portrait
    length=round(knee,6)-.116
    coords=np.asarray(v)
    coords[:,2]+=length
    sole_depth=-min(coords[:,2])
    assert .10 < sole_depth < .12
    # Reject triangles above the ankle cuff. Keep a row inside the greave
    # so an ankle rotated away from the shin still has a joined silhouette.
    keep=np.array([q for q in f if min(coords[k,2]for k in q)<.055])
    ids,remap=np.unique(keep,return_inverse=True)
    points=coords[ids].tolist()
    boot=(points,remap.reshape((-1,3)).tolist(),np.asarray(c)[ids].tolist())
    assert max(p[2]for p in points)<.124
    # The socket remains inside the overlapping lower leg.
    leather=tuple(.47*x+.53*y for x,y in zip(cloth,(.078,.041,.035)))
    ball(boot,(0,0,.019),(.053,.056,.075),leather,12,8)
    boot_uv=(hero,uv[ids],tint[ids])
    # The knee ball is added later by the common limb rig.
    shin=([],[],[])
    for j,(z0,z1,r0,r1,colour) in enumerate([
        (-length+.018,-length+.104,.057,.062,leather),
        (-length+.104,-.153,.062,.073,leather),
        (-.153,-.058,.073,.061,cloth),
        (-.059,.013,.062,.047,cloth),
        (-length+.048,-length+.063,.063,.064,shade(gold,.57)),
        (-.161,-.146,.075,.075,shade(gold,.63)),
        (-.187,-.172,.074,.074,shade(gold,.35))]):
        def segment(u,t):
            a=u*tau
            radius=r0+(r1-r0)*t
            return cos(a)*radius,sin(a)*radius,z0+(z1-z0)*t
        patch(shin,12,1,segment,lambda u,t:shade(colour,.72+.18*t+.12*sin(tau*u)))
    return shin,boot,boot_uv,length
