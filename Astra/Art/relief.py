"""Local occlusion and material wear in vertex paint. No runtime AO texture.

Calculated before bank export, in the same coordinate frame as the mesh.
Use a sphere of fixed directions for stable results across Blender launches.
"""
from math import sin,cos,sqrt
from mathutils import Vector,noise,geometry
from mathutils.bvhtree import BVHTree

def samples(n):
    for i in range(n):
        z=(2*i+1)/n-1
        r=sqrt(1-z*z)
        yield Vector((r*cos(2.399963*i),r*sin(2.399963*i),z))
dome=list(samples(23))

def relief(points,faces,colours,material,radius):
    verts=[Vector(p) for p in points]
    bvh=BVHTree.FromPolygons(verts,faces)
    # Weight by face, not area. A narrow carved bead needs the same
    # influence on its border as the broad panel directly behind it.
    sums=[Vector((0,0,0)) for p in verts]
    for face in faces:
        direction=geometry.normal([verts[i] for i in face])
        for i in face:sums[i]+=direction
    for k,(pos,n,colour) in enumerate(zip(verts,sums,colours)):
        n.normalize()
        start=pos+n*radius*.008
        samples=shade=0
        for ray in dome:
            w=n.dot(ray)
            if w<.04:continue
            samples+=w
            dist=bvh.ray_cast(start,ray,radius)[3]
            if dist is not None:shade+=w*(1-dist/radius)
        ao=min(1,shade/max(.01,samples))
        grain=Vector((pos.x,pos.y,pos.z*(.34 if material=='wood' else 1.37)))/radius
        grain=noise.noise(grain*1.46,noise_basis='PERLIN_NEW')+.55*noise.noise(grain*6.25,noise_basis='PERLIN_NEW')
        top=max(0,n.z)*(1-ao)
        colour=Vector(colour)
        # Bright edges warm up and deep recesses catch reflected blue.
        if material=='wood':
            tint=Vector((.039,.059,.013))*top
            if colour.y>colour.x*1.13: tint+=Vector((.027,.086,.003))*(.48+grain*.5)
        elif material=='basalt':
            tint=Vector((.108,.049,.021))*top
            tint+=Vector((.059,.013,.006))*max(0,grain+.11)*(.24+.8*ao)
        elif material=='bronze':
            tint=Vector((.17,.103,.027))*top
            tint+=Vector((.008,.094,.076))*ao
        elif material=='glacier':
            tint=Vector((.209,.32,.409))*top
        else:
            tint=Vector((.111,.107,.086))*top
        lift=1.04+.23*grain+.22*top
        color=(colour*lift+tint)*(1-.72*ao)+Vector((.007,.013,.024))*ao
        colours[k]=tuple(max(0,min(1,v)) for v in color)
