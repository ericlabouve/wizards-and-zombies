"""Baked human faces for the shared Unreal portrait and drape materials.
The browser layers wizardSkin and wizardEyes onto the atlas at render time.
Use the same landmarks and complexion in Blender. No new UE texture samples
or components. Dimensions in the 512 by 1280 portrait coordinate system.
"""
from math import sin,cos,exp,pi,atan2,hypot
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
import numpy as np
from groom import groom
from identity import carve,polish

# Left eye, right eye, nose, mouth, complexion, iris and lip pigments.
schools=(
    ((247,82.6),(270.5,82.1),(258.3,94.2),(258.2,104.1),0xe19a76,0x7bbaf7,0xb2484e),
    ((243,51.4),(266.3,51.6),(255.2,63.7),(254.5,75.5),0xae6c52,0xbb7231,0x763333),
    ((244,73.4),(267.3,73.1),(254.3,84.8),(253.7,94.5),0x90543c,0x849858,0x803837),
    ((245,54),(268.2,53.7),(256.9,66.3),(256,76.3),0xe1a898,0xb376cd,0x9f374f))

def pigment(hexvalue):
    return V(tuple((( ((hexvalue>>bit)&255)/255+.055)/1.055)**2.4 for bit in (16,8,0)))

def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)

def spot(x,y,rx,ry):
    return exp(-((x/rx)**2+(y/ry)**2))

def visage(m,portrait):
    model,uv,dye=portrait
    v,f,c=m
    a,b,nose,lips,*paints=schools[model]
    skin,iris,rouge=[pigment(h)for h in paints]
    cx,cy=(a[0]+b[0])*.5,(a[1]+b[1])*.5
    age=int(model==1)
    canonical=[V((s*512,(1-t)*1280,p[1])) for (s,t),p in zip(uv,v)]
    carve(m,model,uv,canonical,(cx,cy))
    face_indices=[tri for tri in f if all(abs(canonical[i].x-cx)<30 and abs(canonical[i].y-cy)<42 for i in tri)]
    tree=BVHTree.FromPolygons(canonical,face_indices,all_triangles=True)
    # Project into the curved, nonuniform face scan. This retains the
    # proportions and nose depth sculpted for each individual in the game.
    def project(x,y,lift=0):
        p,_,index,_=tree.ray_cast(V((x,y,.5)),V((0,0,-1)))
        if index is None:raise ValueError((model,x,y))
        tri=face_indices[index]
        q=barycentric_transform(p,*(canonical[k]for k in tri),*(V(m[0][k])for k in tri))
        q.y+=lift
        return q

    # Vertex paint the original dense skin. The old diffuse eye marks and
    # face shadow from Sable's removed mask are deliberately left behind.
    for i,(u,t,z) in enumerate(canonical):
        x=u-cx;y=t-cy;temple=abs(x)
        if temple>28 or not -24<y<40:continue
        living=(1-smooth(18,26,temple+9*smooth(15,36,y)))*smooth(-23,-11,y)*(1-smooth(29,37,y))
        if not living:continue
        mark=b if x>0 else a
        ex,ey=u-mark[0],t-mark[1]
        nx,ny=u-nose[0],t-nose[1]
        mx,my=u-lips[0],t-lips[1]
        freckles=sin(u*47+t*111)*sin(u*13+t*6)
        blush=spot(temple-13,y-10,8,6)
        shade=1-.32*smooth(12,25,temple)-.29*smooth(9,22,-y)-.26*smooth(26,37,y)
        shade*=1-.14*spot(temple-16,y-18,5,6)-(.10+.24*age)*spot(abs(mx)-6-.56*(ny-2),ny-6,1.52,6.1)
        shade*=1-.35*spot(abs(nx)-4.4,ny+5,2.9,6.7)-.23*spot(abs(nx)-5.9,ny-.57,.68,1.76)
        shade*=1-.21*spot(mx,my+4.6,.95,2.38)-.32*spot(mx,my-4.31,6.4,1.18)
        shade*=1-.46*spot(nx,ny-2.25,5.65,1.5)
        shade*=1-.4*spot(ex,ey+5.95-.037*(abs(ex)-2)**2-age,7,1.7)
        shade*=1-(.44+.21*age)*spot(ex,ey+.8,7.9,4.8)-.19*spot(ex,ey-3,5.3,1.65)
        shade*=1-.45*spot(ex,ey+2.4+.074*ex*ex,4.7,.47)
        shade*=1+.042*freckles-.27*blush*smooth(.71,1,freckles)
        if age:
            shade*=1-.31*spot(temple-4,y+4,2.6,4.2)-.25*spot(temple-16,y-13,4.2,4.5)
            shade*=1-.34*spot(temple-1.54+.28*(y+6),y+4.8,.58,2.81)
            shade*=1-.21*spot(temple,y+9.35-.008*x*x+.27*cos(x*.5),12,.46)
            shade*=1-.32*spot(temple-18,ey-.33*(temple-16),2.6,.49)
            shade*=1-.27*spot(ex,ey-5.2+.072*ex*ex,4.5,.36)
            shade*=1+.25*spot(ex,ey-5.9+.072*ex*ex,4.5,.64)
        if model==0:
            shade*=1-.32*smooth(.63,.94,freckles)*spot(temple-10,y-9,7,3.4)
        elif model==3:
            shade*=1-.46*spot(ex,ey+1.2+.16*abs(ex),5.1,2.24)
            shade*=1-.89*spot(x-14.7,y-5.4,.55,.57)
        elif age:
            shade*=1-.21*spot(temple,y+11.27-.01*x*x,11.4,.38)
            shade*=1-.44*spot(temple-1.1-.16*abs(y+6),y+6.4,.42,2.8)
            shade*=1-.46*spot(temple-18,ey+.20*(temple-17),2.2,.33)
            shade*=1-.43*spot(temple-18,ey-.57*(temple-17),2.3,.31)
            shade*=1-.28*spot(temple-15,y-9.3+.34*(temple-14),4.6,.51)
        # Broad, quiet transitions from peach or umber through the
        # shadow. Retain the cut of the lips, lashes and nostrils.
        contrast=.71 if age else .57
        complexion=skin*(.854*(1-contrast)+shade*contrast)
        warmth=1.03*blush+.55*spot(nx,ny,5.5,3.8)
        complexion+=V((.055,-.008,-.006))*warmth
        complexion+=V((.023,.014,.009))*(spot(temple-13,y-7.3+.43*(temple-14),5.45,2.1)+spot(nx,ny+.25,1.98,.97))
        wing=abs(nx)-(3.21,4.34,4.11,3.15)[model]
        complexion=complexion.lerp(V((.026,.006,.005)),smooth(.025,.85,spot(wing,ny-1.85+.23*wing,1.18,.62)))
        if age:
            shadow=smooth(23,30,y+.71*temple)
            complexion=complexion.lerp(V((.118,.086,.059))*(1+.42*freckles),shadow*.78)
        span=abs(mx)/(9.21,9.34,10.45,8.48)[model]
        seam=my-.38*exp(-.25*mx*mx)+.38+(.45,-.53,.15,-.42)[model]*mx*mx/81
        width=max(.01,1-span*span)*(1.14,.82,1.27,1.11)[model]
        top=(2.04+.85*exp(-.28*(abs(mx)-2.35)**2))*width
        lip=(1-smooth(-.41,.41,max(-top-seam,seam-3.22*width)))*(1-smooth(.86,1.12,span))
        pigment_lip=rouge*(.68+.38*smooth(-.5,1.2,seam)+.019*sin(mx*11+seam*.45+sin(mx*4)))
        pigment_lip+=V((.087,.049,.034))*spot(mx,seam-1.65,4,.49)
        complexion=complexion.lerp(pigment_lip,lip*.90)
        complexion*=1-.76*spot(span,seam,1.21,.39)*(1-smooth(.87,1.08,span))
        complexion*=1-.26*spot(abs(mx)-9,my,1.1,1.3)
        # Plane changes across the cheeks, under the jaw and at the
        # philtrum. These sit below the orbital scan, clear of the lids.
        q=V(v[i])
        taper=smooth(9,24,y)*smooth(34,28,y)*smooth(.05,.095,q.y)
        q.x*=1-.027*taper*smooth(.009,.052,abs(q.x))
        q.z+=.0014*taper*smooth(.031,.061,abs(q.x))
        q.y+=living*(-.0037*spot(nx,ny+.57,3.1,2.6)+.0014*lip-.0014*spot(span,seam,.87,.52))
        v[i]=tuple(q)
        # Preserve a warm band beneath the lower lip rather than
        # exposing the cool blue-gray atlas from the robe below.
        warmth=smooth(26,32,y)*smooth(38,33,y)*smooth(15,7,temple)*smooth(.045,.079,q.y)
        base=V(c[i]).lerp(complexion,living)
        c[i]=tuple(base.lerp(skin*.674,warmth))

    polish(m,canonical,(cx,cy),model)

    def add(p,rgb):
        v.append(tuple(p));c.append(tuple(rgb));return len(v)-1
    def patch(cols,rows,skin_row,reverse=False,pin_corners=False):
        last=None
        for j in range(rows+1):
            row=[last[k] if last and pin_corners and k in (0,cols)
                 else add(*skin_row(k/cols,j/rows)) for k in range(cols+1)]
            if last:
                for i in range(cols):
                    quad=(last[i],last[i+1],row[i+1],row[i])
                    panel=tuple(dict.fromkeys(quad))
                    f.append(panel[::-1] if reverse else panel)
            last=row

    lids_mesh=([],[],[])
    mouth_mesh=([],[],[])
    for side,(ex,ey) in ((-1,a),(1,b)):
        def lids(u):
            a=2*u-1
            curve=.46*(1-a*a)**.5+.54*(1-a*a)
            tilt=(.30*age-.177-.264*(model==3)-.102*(model==2))*a+.22*smooth(.54,1,-a)
            high=tilt-curve*(1.57-.27*age-.07*(model==3)-.32*a-.15*(model==2)*a)
            low=tilt+curve*(1.53-.15*age-.11*(model==2)+.16*a)
            scale=(1.48,1.019,1.35,1.26)[model]
            return ex+side*(6.36,5.33,6.01,6.06)[model]*a,ey+high*scale,ey+low*scale
        def corona(u,t):
            x,hi,lo=lids(u);y=hi+(lo-hi)*t
            px=x-ex+.33*side;py=y-ey+.14
            r=hypot(px,py)*(.807,.87,.819,.855)[model];angle=atan2(py,px)
            white=V((.63,.598,.54)).lerp(V((.105,.059,.044)),smooth(.36,1.03,abs(2*u-1)))
            white=white.lerp(V((.235,.062,.043)),1-smooth(.04,.14,u))
            glint=1-smooth(.32,.73,hypot(px+.77,py+.69))+.53*spot(px-.86,py-.68,.31,.27)
            rings=spot(r-1.44-.11*sin(13*angle),0,.16,1)
            stroma=iris.lerp(V((.51,.28,.07)),.38*rings)
            stroma*=max(.12,.61+.31*py+.16*sin(25*angle+.77*r)+.27*rings)*(.73+.14*age)
            stroma=stroma.lerp(iris*.043+V((.006,.006,.012)),smooth(1.71,2.15,r))
            stroma=stroma.lerp(V((.002,.002,.005)),1-smooth(.97,1.27,r))
            wet=white.lerp(stroma,1-smooth(2.1,2.37,r))*(.25+.75*smooth(0,.84,t))
            wet+=V((.85,.94,1.0))*glint
            return project(x,y,.00058),wet
        patch(38,16,corona,side>0,True)
        for upper in (True,False):
            def liner(u,t):
                x,hi,lo=lids(u)
                edge=hi if upper else lo
                amount=(.45+.68*u if upper else .31)*(.85 if age else 1)*(.3+.7*sin(pi*u)**.7)
                y=edge+(t-.21)*amount*(-1 if upper else 1)
                return project(x,y,.00086+.00021*sin(t*pi)),V((.011,.006,.008))*(1+.85*age) if upper else skin*.19
            patch(23,2,liner,(side>0)^upper)
        if not age:
            for i in range(12):
                u=.45+.044*i
                x,hi,_=lids(u)
                q=project(x,hi,.0009)
                tip=q+V((side*(.0011+.0033*u),.00186,.00196+.00216*sin(i*2.3)**2))
                root=V((.00072,0,0))
                lash=(.008,.004,.006)
                f.append((add(q+root,lash),add(q-root,lash),add(tip,lash)))

        # Separate eyelid strips share the upper edge as a pivot. Bake the
        # maximum corneal depth across the blink so the lowered lid covers
        # the entire eyeball. A dark, fine lower edge carries the lash line.
        v,f,c=lids_mesh
        def fold(u,t):
            x,hi,lo=lids(u)
            x+=side*(2*u-1)*.45
            q=project(x,hi+(lo-hi)*t)
            qu=[project(x,h) for h in (hi-1,hi,(hi+lo)*.5,lo)]
            q.y=max(p.y for p in qu)+.00116+.00038*sin(t*pi)
            q.z=qu[1].z+.00146+(qu[3].z-qu[1].z-.00261)*t
            base=.22+.29*sin(t*pi)+.053*cos(pi*(u-.5))
            tone=skin*base if t<.82 else V((.012,.007,.012))*(1+.86*age)
            if t>.82:
                q.y+=.00093
                q.z-=.0006*sin(pi*u)
            return q,tone
        patch(25,8,fold,side>0)
        if not age:
            # Add a fine swept lash edge to the moving lid. At fractional
            # closure the original upper outline reads as the crease.
            for j in range(11):
                u=.44+j*.048
                root,lash=fold(u,.91)
                sidebase=V((.00064,0,0))
                tip=root+V((side*.0027,.0027,-.00187-.00148*sin(j*3.5)**2))
                f.append((add(root+sidebase,lash),add(root-sidebase,lash),add(tip,lash)))
        v,f,c=m

    # Front of the parted lips follows the same Cupid's bow as the
    # closed-mouth relief. Ease the upper teeth out before the lower lip.
    v,f,c=mouth_mesh
    def jaw(u,t):
        xx,yy=lips
        x=2*u-1
        width=(7.3,6.8,8,7.6)[model]
        taper=.018+.982*(1-x*x)**.67
        sy=yy+.35*exp(-7*x*x)-.31
        top=project(xx+width*x,sy)
        q=project(xx+width*x,sy+3*taper*t)
        q.z=top.z+.00056-.0134*t*taper
        q.y=max(top.y,q.y)+.002+.0017*spot(t-.87,0,.18,1)*taper
        inside=V((.019,.003,.006))
        if t<.17 and abs(x)<.71:inside=inside.lerp(V((.322,.212,.166)),.70*taper)
        if t>.65:inside+=V((.067,.009,.012))*taper
        lip=rouge*(.64+.45*taper)
        return q,lip if t>.81 else inside
    patch(21,9,jaw,True)
    v,f,c=m

    # Under-jaw shadow matches the top row of the separate torso.
    for i,(x,y,z) in enumerate(v[:len(uv)]):
        if y>.04 and z<.033 and uv[i][0]>.05 and not age:
            mix=smooth(.031,.008,z)*smooth(.047,.085,y)*smooth(.069,.029,abs(x))
            c[i]=tuple(V(c[i]).lerp(skin*.46,mix))
    # The source mesh partitions the neck along alternating triangles.
    # Once the head rotates independently, small gaps open on the diagonal
    # cut. Carry a matte underlap behind that entire rim so the back of the
    # jaw and the cowl stay continuous through both nods and turns.
    rx=(.060,.075,.061,.061)[model]
    ry=(.055,.086,.053,.05)[model]
    def throat(u,t):
        theta=2*pi*u
        z=-.036+t*.076
        roll=.80+.2*sin(pi*t)
        x=cos(theta)*rx*roll
        y=sin(theta)*ry*roll
        shade=.34+.12*sin(theta)**2
        rear=V(((.063,.058,.107),(.098,.027,.018),(.018,.082,.046),(.072,.018,.099))[model])
        dye=rear.lerp(skin*shade,smooth(.018,.057,y))
        return V((x,y,z)),dye
    patch(36,2,throat)
    groom(m,model,uv)
    # The normal map of the old painted atlas is intentionally omitted
    # here. This keeps both the new socket pigment and relief in register.
    features=(('Blink',lids_mesh),('PartedLip',mouth_mesh))
    return (model,np.full((len(v),2),-1,dtype=np.float32),np.asarray(c)),features
