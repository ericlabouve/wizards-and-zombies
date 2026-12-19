"""Hero-specific facial planes and neckline in joint-local metres.
Only reshape the atlas head scan. The crown, locks, hood and jewelry are
independent meshes sharing the head pivot, not portions of the face.
"""
from math import cos,sin,exp
from mathutils import Vector as V
from groom import groups,sweep

def bell(x,y,w,h):
    return exp(-(x/w)**2-(y/h)**2)

# Face centre relative to the head pivot for Elara, Orren, Ivara and Sable.
centre=(-.010,-.015,-.0015,-.009)
neck=(.53,.97,.50,.54)

def carve(m,model,uv,atlas,eyes):
    v,_,_=m
    cx,cy=eyes
    ox=centre[model]
    main=max(groups(m,len(uv)),key=len)
    for i in main:
        p=V(v[i])
        px,py,pz=p
        x=atlas[i].x-cx
        y=atlas[i].y-cy
        side=abs(x)
        outside=abs(px-ox)
        # Nose, cheek and socket. Dissimilar contours survive at profile.
        tip=(.0012,.0102,.0002,.0041)[model]
        arch=bell(side-11.7,y-1,6,5)
        cheek=bell(side-14,y-8,5.4,4.7)
        wing=bell(side-3.9,y-12,2.3,1.7)
        bridge=bell(x,y-5.3,2.7,7.3)
        p.y+=tip*bell(x,y-11.7,2.58,2.1)+bridge*(-.0014,.0058,-.0048,.0044)[model]
        p.y+=wing*(.0012,.004,.0051,.0001)[model]
        p.y+=cheek*(.0022,.004,.0036,.0037)[model]-.00128*arch
        if model==1:
            p.y+=.007*bell(side-9,y+4.7,9.35,2.8)
            p.z-=.0019*arch
            p.x=ox+(p.x-ox)*(1+.038*bell(side-14,y-18,9,9))
            p.y+=.004*bell(side-14,y-22,8,8)
            p.z-=.0012*bell(x,y-11,3,5)
            v[i]=tuple(p)
            continue
        # Short heart-shaped face, rounded malar eminence and long oval.
        fall=(29.7,0,28.6,30.65)[model]
        slope=(.45,0,.33,.56)[model]
        corner=sweep(.012,.066,outside)
        edge=y+slope*max(0,side-5.9)*corner
        under=sweep(fall,fall+8.68,edge)
        atJaw=sweep(7,23,edge)*sweep(fall+8,fall-1,edge)
        width=(.084,0,.04,.083)[model]
        jaw=(.115,0,.087,.17)[model]
        front=sweep(.014,.075,py)*sweep(.127,.065,outside)
        # Below the chin the scan separates into an outer cowl and a long,
        # narrow neck. Pull folds away from the jaw to reveal its contour.
        sideWeight=sweep(.034,.085,outside)
        lower=sweep(.179,.046,pz)
        col=neck[model]
        p.x=ox+(px-ox)*(1-front*(width*corner+jaw*atJaw*corner))
        # Long, sloped mandible. Leave the cowl flared behind each ear.
        ywing=sweep(.065,.132,outside)*sweep(.17,.05,pz)*sweep(.003,.075,py)
        p.y-=.026*ywing
        p.x+=(px-p.x)*under
        p.x=ox+(p.x-ox)*(1-(1-col)*under*front)
        p.y*=(1-(.386*front)*under)
        p.y-=(.022*sideWeight*lower*front)*(.68+.32*under)
        p.z+=.004*corner*atJaw
        p.z+=.003*sweep(14,29,y)*sweep(38,32,y)
        # Raise the outer canthus and broaden the eyes very slightly.
        p.z+=arch*(.0025,0,.0015,.0038)[model]*(side-10)/6
        p.z+=(.0049,0,.0025,-.0008)[model]*bell(x,y-12,4.5,3)
        p.z+=(.001,0,.0018,-.0016)[model]*bell(x,y-20.5,10.9,4.3)
        p.y+=(.0038,0,.0002,.0037)[model]*bell(x,y-fall+1,6.7,2.2)
        p.x=ox+(p.x-ox)*(1+(.034,0,.038,-.031)[model]*bell(x,y-21,12,4.3))
        # Roll the chin and under-lip gently into the jaw. At eye
        # height the bridge reads as a narrow, rounded continuous arc.
        p.y+=.0024*bell(x,y-23,6.1,2.6)
        p.y+=.00182*bell(x,y-9,2.43,3.33)-.0015*bell(side-5,y-13,2,2)
        p.y+=.0038*bell(x,y-28.4,8,3.4)
        p.z+=.0043*bell(x,y-30,7.6,3.23)
        p.z+=.0028*bell(side-7.2,y-20.3,4.8,3.61)*(1 if model==0 else .35)
        p.x-=.00173*bell(side-9,y-13.5,6.3,7.1)*(1 if x>0 else -1)
        v[i]=tuple(p)
    for island in groups(m,len(uv)):
        if uv[island[0],0]<0:continue
        if len(island) in (173,32):
            for i in island:
                p=V(v[i])
                outer=sweep(.076,.11,abs(p.x-ox))
                p.x=ox+(p.x-ox)*(1+.129*outer)
                p.y+=.005*outer
                p.z+=.008*outer
                v[i]=tuple(p)
        if len(island) not in (18,62):continue
        for i in island:
            p=V(v[i])
            outer=abs(p.x-ox)/.057
            if model==1:
                p.z+=.0067*(outer-.8)-.0021
                p.y+=.0028
            else:
                arch=exp(-((outer-.78)/.29)**2)
                p.z+=arch*(.0018,0,.0031,.0026)[model]+(-.003,0,.0001,.0038)[model]*(outer-.41)
                p.z+=.0014*(outer<.26)
            v[i]=tuple(p)

def neckline(m,w,head,portrait):
    if head and w==1: close_crown(m,w)
    if w==1:return
    verts,_,_=m
    if head:
        # The simple ball closing the joint sits behind the narrower neck.
        for i in range(len(portrait[1]),len(verts)):
            x,y,z=verts[i]
            verts[i]=(x*.67,y*.66,z*.74)
        if w==2:close_crown(m,w)
        return
    centreZ=(.70794,.75445,.73365,.69)[w]
    for i,(x,y,z) in enumerate(verts[:len(portrait[2])]):
        t=sweep(-.073,-.001,z-centreZ)*sweep(-.019,.084,y)*sweep(.113,.057,abs(x))
        if not t:continue
        verts[i]=(x*(1-(1-neck[w])*t),y-.049*t,z)

def close_crown(m,w):
    # The former portrait scan ends in an open loop under the circlet
    # and around the top of the green hood, exposed by looking down.
    # Carry a continuous scalp beneath Orren's part and shape a folded
    # crown for Ivara. These share the normal skinned head draw call.
    from math import tau
    v,f,c=m
    count=40
    cap=w==2
    center=len(v)
    v.append((0,0,.242) if cap else (-.014,0,.227))
    c.append((.027,.17,.084) if cap else (.147,.066,.034))
    for k in range(1,9):
        row=len(v)
        t=k/8
        for i in range(count):
            a=tau*i/count
            if cap:
                vein=(.5+.5*cos(11*a+.76*t))**2
                r=.070*t
                p=(r*cos(a)-.002,r*sin(a),.242-.018*t*t-.02*t**6+.0023*vein*sin(t*3.14))
                tone=V((.029,.145,.076))*(.8+.28*vein+.21*cos(a)*t)
            else:
                p=(-.014+.096*t*cos(a),.111*t*sin(a),.227-.066*t**3)
                grey=.42+.17*sin(16*a+2*t)+.15*sin(12*a)
                tone=V((.168,.085,.044)).lerp(V((.46,.29,.154)),sweep(.198,.17,p[2]))
                tone=V((.25,.197,.152))*grey if p[1]<.054 else tone
            v.append(p);c.append(tuple(tone))
            this=row+i;other=row+(i+1)%count
            f.append((center,this,other) if k==1 else (this-count,this,other,other-count))


def polish(m,atlas,eyes,model):
    # Diffuse fine creases over the scanned skin only. Repeated ring
    # averaging follows the curved surface. Preserve the silhouette, lip
    # relief and bridge with an anchor to the sculpt at every pass.
    import numpy as np
    v,f,c=m
    cx,cy=eyes
    main=max(groups(m,len(atlas)),key=len)
    mask=np.zeros(len(v),dtype=np.bool_)
    mask[main]=True
    tri=np.asarray(f,dtype=np.int32)
    tri=tri[mask[tri[:,0]]]
    row=tri.ravel()
    col=np.roll(tri,1,axis=1).ravel()
    count=np.bincount(row,minlength=len(v)).clip(min=1)
    original=np.asarray(v,dtype=np.float64)
    points=original.copy()
    for step in range(18):
        avg=np.stack([np.bincount(row,weights=a[col],minlength=len(v))/count for a in points.T],axis=1)
        points=.70*avg+.26*points+.04*original
    for i in main:
        x,y=atlas[i].x-cx,atlas[i].y-cy
        if abs(x)>31 or y< -22 or y>39 or count[i]<4:continue
        lock=bell(x,y-11,5.5,3.6)+bell(x,y-21,10,3.8)
        t=sweep(-21,-12,y)*sweep(39,31,y)*sweep(30,19,abs(x))
        t*=.91-.46*lock-.17*(model==1)
        v[i]=tuple(original[i]*(1-t)+points[i]*t)
