"""Fitted facial inserts for the three studio sculpts. Coordinates in millimetres."""
from math import sin, pi, cos, exp, sqrt
import numpy as np
from mathutils.bvhtree import BVHTree


def preserve(name):
    return any(label in name for label in (
        'Veil Fire-opal iris', 'Veil Eye', 'Elara Horizon', 'Elara Cornea',
        'Nettle • cornea', 'Pearled gleam', 'Quiet mouth', 'Glints'))


def face_surface(model, name):
    return ('Aurora', '', 'Cedar • portrait', 'Veil Skin')[model] in name or preserve(name)


def mesh_grid(surfaces):
    # A shared index per sample ensures continuous normal interpolation.
    pos=[];col=[];tri=[]
    for w,h,fn in surfaces:
        start=len(pos)
        for j in range(h+1):
            for i in range(w+1):
                xyz,c=fn(i/w,j/h)
                pos.append(xyz);col.append((*c,0.))
                if i and j:
                    o=start+j*(w+1)+i
                    tri.extend(((o-w-2,o-w-1,o),(o-w-2,o,o-1)))
    p=np.array(pos,'f')*.001
    t=np.array(tri,'<i4')
    n=np.zeros_like(p)
    f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    flip=f[:,1]>0
    t[flip]=t[flip,::-1];f[flip]*=-1
    for j in range(3):np.add.at(n,t[:,j],f)
    n/=np.maximum(1.e-12,np.linalg.norm(n,axis=1)[:,None])
    return p,n,np.asarray(col,'f'),t


def inserts(model,skin):
    import face
    x0,z0,width,lip,sz,tone=(
        (31.04,1693.,17.4,1628.35,22.,(.47,.18,.123)),
        None,
        (33.6,1774.27,17.05,1711.6,25.7,(.24,.063,.026)),
        (32.5,1785.,17.5,1714.,25.,(.26,.105,.056))
    )[model]
    trees=[BVHTree.FromPolygons(p*1000.,t,all_triangles=True) for p,_,t in skin]
    def at(x,z):
        hits=[tree.ray_cast((x,-155,z),(0,1,0),115)[0] for tree in trees]
        return min((v.y for v in hits if v is not None),default=-60.)
    def lid(s):
        def surface(u,v):
            b=max(.00001,sin(pi*u))
            e=width*(2*u-1)
            if model==3:high,low=face.aperture(e,s)
            elif model==0:
                y=-.31+.166*e-.45*exp(-((e+13)/3.8)**2)
                high=y+b**.783*(6.8-.105*e-.334*s)
                low=y-b**.783*(5.4+.119*e-.12*s)
            else:
                high=3.33*(u-.5)+7.43*b**.728
                low=3.33*(u-.5)-5.54*b**.728
            z=z0+low-.65+(high-low+1.55)*v
            x=s*(x0+e)
            y=at(x,z)-.53-.39*b
            shade=(.68+.32*b)*(.57+.46*sin(v*pi)) if v>.115 else .078
            return (x,y,z),np.array(tone)*shade
        return surface
    def mouth(u,v):
        x=(2*u-1)*sz
        seam=lip
        if model==3:seam=1785+face.seam(abs(x))+3.05*exp(-((x-23)/14.)**2)
        elif model==2:seam-=.83*sin(pi*2*u)**2
        else:seam+=2.1*(x/sz)**2
        z=seam-5.8*max(0,sin(pi*u))**.73*v
        y=at(x,z)-.92
        c=(.044,.005,.007) if v<.84 else (.165,.029,.024)
        return (x,y,z),c
    return (mesh_grid([(36,12,lid(s)) for s in (-1,1)]),mesh_grid([(36,7,mouth)]))


def reflection(iris):
    # A pair of tiny highlights following the curvature of each iris.
    surfaces=[]
    for points,col,t in iris:
        if not (5 < np.ptp(points[:,0])*1000 < 18):continue
        x,y,z=points[0]*1000.
        tree=BVHTree.FromPolygons(points*1000.,t,all_triangles=True)
        for ox,oz,r in ((-2.1,2.29,1.17),(2.67,-.93,.56)):
            def spot(u,v,ox=ox,oz=oz,r=r,x=x,z=z,tree=tree):
                a=2*pi*u;v=max(.03,v);dx=x+ox+r*v*cos(a);dz=z+oz+r*v*sin(a)
                p=tree.ray_cast((dx,-150,dz),(0,1,0))[0]
                return (dx,p.y-.31,dz),(.98,.96,1.)
            surfaces.append((12,2,spot))
    return mesh_grid(surfaces) if surfaces else None
