"""Bake the atelier maquettes to Nightward's animated mesh sections.
Run Blender from the repository root, after actors.py and distance.py.
Use -- 3 for just the Veilbinder. The source art remains fully editable.
"""
import os,sys,struct,math
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector as V

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
project=here.parents[1]
out=Path(os.getenv('RIG_OUT',project/'Content/AstraData')).resolve()
src=project/'Source/Astral'
targets=[int(i) for i in sys.argv[sys.argv.index('--')+1:]] if '--' in sys.argv else [0,2,3]
assert all(i in (0,2,3) for i in targets)
base=project/'Content/AstraData'
tag='ATELIER'
mat_cache={}
import expression
import face as anatomy
original_cap=anatomy.cap


def sampling(name,s,fn,r,segments,rows,mat):
    if name in ('Eye','Cornea'):segments,rows=40,10
    if name in ('Horizon','Fire-opal iris'):segments,rows=68,17
    return original_cap(name,s,fn,r,segments,rows,mat)


anatomy.cap=sampling


def source(school):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_cache.clear()
    mods={0:['elara'],2:['ivara'],3:['face','locks','couture','regent']}[school]
    anchors={}
    for name in mods:
        mod=__import__(name)
        objects=set(bpy.context.scene.objects)
        mod.build()
        anchors.update(getattr(mod,'JOINTS',{}))
        for ob in set(bpy.context.scene.objects)-objects:
            if name in ('locks','face'):
                ob['piece']='head';ob['hair']=name=='locks'
            elif name=='regent':
                if 'piece' not in ob:ob['piece']='body'
    if school==3:anchors['tip']=(-.485,-.225,2.067)
    joints={k:np.array(v,dtype='f') for k,v in anchors.items()}
    for side in ('right','left'):
        heel=joints[side+'Boot'];knee=joints[side+'Shin']
        # Footing uses a common height, immediately above the sculpted sole.
        heel[:]=[knee[0],knee[1],.116]
        joints.setdefault(side+'Thigh',np.array([.72*knee[0],0,joints['body'][2]-.04],dtype='f'))
    return joints

def color(mat):
    if not mat:return np.array([.16,.09,.24])
    if mat.name in mat_cache:return mat_cache[mat.name]
    c=np.array(mat.diffuse_color[:3])
    if mat.use_nodes:
        bs=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if bs:
            core=bs.inputs['Base Color']
            if not core.is_linked:c=np.array(core.default_value[:3])
            m=bs.inputs['Metallic'].default_value
            if m>.4:c=np.sqrt(c)*.86
            if bs.inputs['Emission Strength'].default_value>.1:
                c=np.maximum(c,np.array(bs.inputs['Emission Color'].default_value[:3])*1.48)
    mat_cache[mat.name]=c
    return c

def geometry(obj,graph,school):
    evaluated=obj.evaluated_get(graph)
    m=evaluated.to_mesh()
    try:
        if not m or not m.polygons:return
        verts=np.empty((len(m.vertices),3),'f')
        m.vertices.foreach_get('co',verts.ravel())
        xform=np.array(evaluated.matrix_world,dtype='f')
        verts=verts@xform[:3,:3].T+xform[:3,3]
        m.calc_loop_triangles()
        t=np.empty((len(m.loop_triangles),3),np.int32)
        m.loop_triangles.foreach_get('vertices',t.ravel())
        if np.linalg.det(xform[:3,:3])<0:t=t[:,::-1]
        material=m.materials[0] if m.materials else None
        col=np.empty((len(verts),4),'f')
        attr=next((a for a in m.color_attributes if a.domain=='POINT'),None)
        if attr:attr.data.foreach_get('color',col.ravel())
        else:col[:,:3]=color(material)
        col[:,3]=float(obj.get('hair',False))
        # Coordinated movement for the velvet, its edging and jewellery.
        # The circlet stays fixed. The unsupported tip has the most travel.
        if obj.get('felt'):
            if obj['felt']=='brim':
                w=np.clip((np.hypot(verts[:,0],(verts[:,1]-.009)/.891)-.128)/.136,0,1)
                col[:,3]=2.+.127*w*w
            else:
                w=np.clip((-verts[:,0]-.078)/.124,0,1)
                col[:,3]=2.+.48*w*w*(3.-2.*w)
                if obj['felt']=='pendant':
                    col[:,3]+=.19*np.clip((1.798-verts[:,2])/.055,0,1)
        if obj.get('focus'):
            anchor=np.array(__import__('elara').JOINTS['staff'])
            tip=np.array(__import__('elara').JOINTS['tip'])
            unit=(tip-anchor)/np.linalg.norm(tip-anchor)
            axial=(verts-anchor)@unit
            # Faceted crystal has two axial poles and a symmetric girdle.
            assert np.linalg.norm(verts[axial.argmax()]-tip)<1e-5
            assert np.linalg.norm(np.cross(verts[axial.argmin()]-anchor,unit))<1e-5
            print(tag,'centred sapphire verified',flush=True)
        key=obj.get('piece')
        if not key:raise RuntimeError('Untagged '+obj.name)
        if 'Breeches' in obj.name or 'Thigh' in obj.name:key=('right' if verts[:,0].mean()<0 else 'left')+'Thigh'
        if key=='rightHand':key='rightFore'
        if key=='leftHand':key='leftFore'
        if material and 'Weft' in material.name:
            col[:,:3]*=1.22
        if key=='staff':key='wand'
        return key,verts,col,t
    finally:evaluated.to_mesh_clear()

def simplify(name,p,colors,faces,budget):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(p.tolist(),[],faces.tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    att=mesh.color_attributes.new(name='Ink',type='FLOAT_COLOR',domain='POINT')
    att.data.foreach_set('color',colors.ravel())
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod=obj.modifiers.new('Silhouette','DECIMATE')
    mod.use_collapse_triangulate=True
    for limit in budget:
        mod.ratio=min(1.,limit/len(faces))
        bpy.context.view_layer.update()
        go=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        dec=go.data
        n=len(dec.vertices)
        pos=np.empty((n,3),'f');norm=np.empty_like(pos);ink=np.empty((n,4),'f')
        dec.vertices.foreach_get('co',pos.ravel())
        dec.vertices.foreach_get('normal',norm.ravel())
        dec.color_attributes['Ink'].data.foreach_get('color',ink.ravel())
        dec.calc_loop_triangles()
        tri=np.empty((len(dec.loop_triangles),3),dtype='<i4')
        dec.loop_triangles.foreach_get('vertices',tri.ravel())
        assert len(tri)>0 and np.isfinite(pos).all() and np.isfinite(norm).all() and np.isfinite(ink).all()
        yield pos,norm,ink,tri

def combine(a,b):
    p,n,c,t=a
    q,m,d,u=b
    return tuple(np.concatenate(pair)for pair in ((p,q),(n,m),(c,d),(t,u+len(p))))


def untouched(p,c,t,origin):
    p=p-origin
    n=np.zeros_like(p)
    f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in range(3):np.add.at(n,t[:,i],f)
    n/=np.maximum(1.e-15,np.linalg.norm(n,axis=1)[:,None])
    return p,n,c,t


def bankrecord(model,name,p,n,c,t):
    flag=name.endswith(('_0','_1','_3','_5')) and not name.startswith('AShoe')
    slot=5+model if flag else 0
    buf=np.zeros((len(p),13 if flag else 7),dtype='<f4')
    buf[:,:3]=p[:,[1,0,2]]*[-100,-100,100]
    buf[:,3:6]=n[:,[1,0,2]]*[-1,-1,1]
    ink=buf[:,6:7].view('u1')
    ink[:,:3]=np.round(np.clip(c[:,:3],0,1)*255)
    ink[:,3]=0 if flag else 255
    if flag:
        # Negative U flags loose hair; other untextured vertices remain rigid.
        buf[:,7]=-c[:,3];buf[:,12]=1
    key=name.encode('ascii')
    return struct.pack('<4I',len(key),slot,len(p),t.size)+key+buf.tobytes()+t.tobytes()

order=['body','head','rightUpper','rightFore','leftUpper','leftFore','rightThigh','rightShin','leftThigh','leftShin','rightBoot','leftBoot']
near=[56000,68000,4600,17500,4600,13400,1200,3600,1200,3600,2600,2600]
far=[6200,4300,660,2400,660,1580,340,520,340,520,420,420]

def make(model):
    piv=source(model)
    graph=bpy.context.evaluated_depsgraph_get()
    groups={};details=[];skin=[];eyes=[];face_mesh=None
    for ob in list(bpy.context.scene.objects):
        if ob.type not in ('MESH','CURVE','SURFACE','FONT') or ob.hide_render:continue
        # Individual submillimetre flyaways are for Cycles. The game
        # retains the sculpted locks with their baked comb highlights.
        if ob.name.startswith('Rake • '):continue
        data=geometry(ob,graph,model)
        if not data:continue
        key,pts,colors,tris=data
        assert key in order+['orb','wand'],key
        if key=='head':
            if expression.face_surface(model,ob.name):skin.append((pts,colors,tris))
            if model==0 and ob.name=='Elara Aurora':
                face_mesh=(pts-piv['head'],colors,tris)
                continue
            if expression.preserve(ob.name):
                if 'Fire-opal iris' in ob.name or 'Horizon' in ob.name:
                    eyes.append((pts,colors,tris))
                details.append(untouched(pts,colors,tris,piv['head']))
                continue
        groups.setdefault(key,[]).append((pts,colors,tris))
    print(tag,model,{key:len(v)for key,v in groups.items()},flush=True)
    export=[{},{}]
    piv['wand']=piv['staff']
    if model==3:
        sheen=expression.reflection(eyes)
        if sheen:
            sheen[0][:]-=piv['head']
            details.append(sheen)
    origins=[]
    for part,geo in zip(('Blink','PartedLip'),expression.inserts(model,skin)):
        key='A'+part+str(model)
        geo[0][:]-=piv['head']
        top=geo[0][:,2].max()
        origins.append('%.8ff'%top)
        geo[0][:,2]-=top
        export[0][key]=bankrecord(model,key,*geo)
    blinks[model+1]='    {'+', '.join(origins)+'},'
    for i,key in enumerate(order+['orb','wand']):
        group=groups.get(key)
        if not group:raise RuntimeError('No geometry for '+key)
        off=0;indices=[]
        for pts,_,tri in group:
            indices.append(tri+off);off+=len(pts)
        pts=np.concatenate([v[0]for v in group])-piv[key]
        col=np.concatenate([v[1]for v in group])
        faces=np.concatenate(indices)
        name=f'A{model}_{i}' if i<10 else f'AShoe{model}_{i-10}' if i<12 else f'AOrbit{model}' if i==12 else f'AWisp{model}'
        budgets=(near[i],far[i]) if i<12 else (7800,740) if i==12 else (11000,1460)
        if model==0 and key=='head':budgets=(49500,4300)
        counts=[]
        for q,geo in enumerate(simplify(name,pts,col,faces,budgets)):
            if key=='head':
                if model==0:
                    # Allocate the skin independently of thousands of stars
                    # on the cap, so the whole neck survives at distance.
                    assert face_mesh is not None
                    surface=next(simplify('Aurora',*face_mesh,[1180 if q else 18500]))
                    geo=combine(geo,surface)
                # Treat iris paint as its own surface even at distance. A
                # single decimator spends the whole budget on the hair.
                assert details and skin
                optics=details[0]
                for detail in details[1:]:optics=combine(optics,detail)
                if q:
                    points,_,dye,triangles=optics
                    optics=next(simplify(name+' optics',points,dye,triangles,[636]))
                geo=combine(geo,optics)
            export[q][name]=bankrecord(model,name,*geo)
            counts.append(len(geo[3]))
        print(tag,name,len(faces),counts,flush=True)
    binds=[piv[k] for k in order[:10]+['staff','orb']]
    row='  {'+', '.join('FVector(%.6f,%.6f,%.6f)'%(-y,-x,z)for x,y,z in binds)+'}'
    off=piv['tip']-piv['staff']
    return export,row,'FVector(%.6f,%.6f,%.6f)'%(-off[1],-off[0],off[2])

def splice(file,records):
    b=(base/file).read_bytes();magic,total=struct.unpack_from('<II',b,0);o=8
    payload={}
    for i in range(total):
        size,kind,n,nt=struct.unpack_from('<4I',b,o)
        key=b[o+16:o+16+size].decode()
        end=o+16+size+n*(52 if kind>=5 else 28)+4*nt
        payload[key]=b[o:end];o=end
    assert o==len(b) and magic==0x41535431
    if file=='actors.bank':assert records.keys()<=payload.keys()
    payload.update(records)
    tmp=(out/(file+'.tmp'))
    tmp.write_bytes(struct.pack('<II',magic,len(payload))+b''.join(payload.values()))
    tmp.replace(out/file)

rows=(src/'ActorBind.inl').read_text().splitlines()
blinks=(src/'BlinkBind.inl').read_text().splitlines()
sets=[{},{}]
aim=src/'AtelierBind.inl'
tips=aim.read_text().splitlines() if aim.exists() else ['FVector::ZeroVector,']*4
for model in targets:
    models,line,tip=make(model)
    tips[model]=tip+','
    rows[model+1]=line+','
    for bucket,part in zip(sets,models):bucket.update(part)
for file,payload in zip(('actors.bank','distance.lod'),sets):splice(file,payload)
((src if out==base.resolve() else out)/'ActorBind.inl').write_text('\n'.join(rows)+'\n')
((src if out==base.resolve() else out)/'AtelierBind.inl').write_text('\n'.join(tips)+'\n')
((src if out==base.resolve() else out)/'BlinkBind.inl').write_text('\n'.join(blinks)+'\n')
print('ATELIER BANK READY',targets)
