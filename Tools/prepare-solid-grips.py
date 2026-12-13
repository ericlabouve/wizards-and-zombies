"""Pose a continuous CC0 MakeHuman hand around Nightward's two grip diameters.

Pass a directory containing base.obj, rig.json (default.mhskel), weights.json
(default_weights.mhw), and young_lightskinned_female_diffuse.png. The game
uses only the posed hand, part of its forearm, and the matching UV islands.
"""
import base64
import json
import sys
import io
import zipfile
from pathlib import Path

import numpy as np
from grip_detail import refine_hand, interpolate, sculpt
from focus_grip_pose import turn_focus_grip, fit_focus_grip
from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
rig = json.loads((src/'rig.json').read_text())
weights = json.loads((src/'weights.json').read_text())['weights']
points, texcoords, faces = [], [], []
group = ''
for row in (src/'base.obj').read_text().splitlines():
    pieces = row.split()
    if not pieces:
        continue
    if pieces[0] == 'g': group = pieces[1]
    elif pieces[0] == 'v': points.append([float(x)*.1 for x in pieces[1:4]])
    elif pieces[0] == 'vt': texcoords.append([float(x) for x in pieces[1:3]])
    elif pieces[0] == 'f' and group == 'body':
        faces.append([tuple(int(x)-1 for x in part.split('/')[:2]) for part in pieces[1:]])
points = np.asarray(points)
# Shape the neutral hand before articulation so the knuckle crests, thumb
# mound, and ulnar pad travel with the underlying bones.
with zipfile.ZipFile(src/'hands01.zip') as shapes:
    for stem,amount in [('jujube_knobby_knuckles',.78),('mindfront_hand_fingers_correction',.9),
                        ('mindfront_hand_thenar_eminence',.95),('mindfront_hand_hypothenar',.70)]:
        deltas=np.loadtxt(io.BytesIO(shapes.read('targets/hands/'+stem+'.target')))
        points[deltas[:,0].astype(int)]+=deltas[:,1:]*.1*amount
uv = np.asarray(texcoords)

def ends(bone):
    return [points[rig['joints'][rig['bones'][bone+'.R'][key]]].mean(0) for key in ('head','tail')]

def unit(v):
    return v/max(1e-9,np.linalg.norm(v))

def basis(axis, side):
    a=unit(axis)
    b=unit(side-a*np.dot(side,a))
    return np.column_stack((a,b,np.cross(a,b)))

def fit(src_pts, dst_pts):
    a,b=np.asarray(src_pts),np.asarray(dst_pts)
    u,_,vt=np.linalg.svd((a-a.mean(0)).T@(b-b.mean(0)))
    reflect=np.eye(3);reflect[2,2]=np.linalg.det(vt.T@u.T)
    orient=vt.T@reflect@u.T
    return orient,b.mean(0)-orient@a.mean(0)

wrist=ends('wrist')[0]
knuckles=[ends(f'finger{f}-1')[0] for f in range(2,6)]
across=knuckles[0]-knuckles[-1]
dorsum=unit(np.cross(np.mean(knuckles,0)-wrist,across))
joint_names=[name for name in weights if name.endswith('.R') and name.startswith(('finger','wrist','metacarpal','lowerarm'))]
# Keep only the hand and the first part of the forearm, hidden underneath the cuff.
towards_elbow=unit(ends('lowerarm02')[0]-wrist)
included=set()
for name in joint_names:
    included.update(int(i) for i,w in weights[name] if w>.001 and (points[int(i)]-wrist)@towards_elbow<.080)
faces=[f for f in faces if all(i in included for i,j in f)]
pairs=list(dict.fromkeys(pair for f in faces for pair in f))
pair_index={pair:i for i,pair in enumerate(pairs)}
triangles=np.asarray([[pair_index[f[0]],pair_index[f[k]],pair_index[f[k+1]]] for f in faces for k in range(1,len(f)-1)])
used=np.asarray([i for i,j in pairs]);coords=uv[[j for i,j in pairs]]
tex=Image.open(src/'young_lightskinned_female_diffuse.png').convert('RGB')
pixel=coords*np.array([tex.width,-tex.height])+np.array([0,tex.height])
# The hand and forearm occupy two distant islands in the source image. Pack
# both at native resolution with independent gutters to retain nail detail.
chip=Image.new('RGB',(512,448),(165,115,95))
scaled=np.zeros_like(pixel)
for hand_region,left,top in [(True,4,4),(False,413,4)]:
    subset=(coords[:,0]>.15)==hand_region
    pp=pixel[subset]
    lo=np.floor(pp.min(0)).astype(int)-3
    hi=np.ceil(pp.max(0)).astype(int)+4
    tile=tex.crop((*lo,*hi))
    mask=Image.new('L',tile.size);draw=ImageDraw.Draw(mask)
    for f in triangles[subset[triangles[:,0]]]:
        draw.polygon([tuple(pixel[k]-lo) for k in f],fill=255)
    chip.paste(tile,(left,top),mask.filter(ImageFilter.MaxFilter(7)))
    scaled[subset]=(pp-lo+[left,top])/np.array(chip.size)
sample=np.asarray(tex)[pixel[:,1].astype(int),pixel[:,0].astype(int)]
scaled[:,1]=1-scaled[:,1]
chip=chip.filter(ImageFilter.UnsharpMask(radius=1.5,percent=85,threshold=2))
# The separate surface preparation pass can be rerun independently of the pose.
if '--base-texture' in sys.argv:
    chip.save(src/'grasp-base.png')
def encode(data,dtype):return base64.b64encode(np.asarray(data,dtype=dtype).tobytes()).decode()
edges,refined=refine_hand(points[used],wrist,triangles)
output={'uv':encode(np.rint(interpolate(scaled,edges)*65535),'<u2'),
        'indices':encode(refined,'<u2'),'pigment':encode(interpolate(sample,edges),'u1'),'hands':[]}
def swing(previous,desired):
    a=unit(previous);b=unit(desired)
    axis=np.cross(a,b)
    c=np.clip(a@b,-1,1)
    if c<-.99999:return basis(b,[1.,0.,0.])@basis(a,[1.,0.,0.]).T
    x,y,z=axis
    k=np.array([[0,-z,y],[z,0,-x],[-y,x,0]])
    return np.eye(3)+k+k@k/(1+c)

def quaternion(mat):
    # Unit quaternion, scalar first. Use the dominant diagonal for near-pi
    # bends, common around a closed distal finger.
    values=np.array([1+np.trace(mat),1+2*mat[0,0]-np.trace(mat),1+2*mat[1,1]-np.trace(mat),1+2*mat[2,2]-np.trace(mat)])
    k=values.argmax()
    if k==0:q=[values[0],mat[2,1]-mat[1,2],mat[0,2]-mat[2,0],mat[1,0]-mat[0,1]]
    elif k==1:q=[mat[2,1]-mat[1,2],values[1],mat[0,1]+mat[1,0],mat[0,2]+mat[2,0]]
    elif k==2:q=[mat[0,2]-mat[2,0],mat[0,1]+mat[1,0],values[2],mat[1,2]+mat[2,1]]
    else:q=[mat[1,0]-mat[0,1],mat[0,2]+mat[2,0],mat[1,2]+mat[2,1],values[3]]
    return unit(np.array(q))

def qproduct(a,b):
    scalar=a[...,0]*b[...,0]-(a[...,1:]*b[...,1:]).sum(-1)
    vector=a[...,1:]*b[...,:1]+b[...,1:]*a[...,:1]+np.cross(a[...,1:],b[...,1:])
    return np.concatenate((scalar[...,None],vector),axis=-1)

def skin_pose(poses):
    # Rigid dual-quaternion interpolation preserves the volume of the flexed
    # thumb web and wrist where two adjacent bones roll in different directions.
    qr=np.zeros((len(points),4));qd=qr.copy();ref=qr.copy();strongest=np.zeros(len(points))
    for name,(r,t) in poses.items():
        rows=np.array(weights[name]);idx=rows[:,0].astype(int);w=rows[:,1]
        choose=w>strongest[idx]
        ref[idx[choose]]=quaternion(r);strongest[idx[choose]]=w[choose]
    for name,(r,t) in poses.items():
        rows=np.array(weights[name]);idx=rows[:,0].astype(int);w=rows[:,1]
        q=quaternion(r);d=qproduct(np.r_[0,t],q)*.5
        signed=(np.where(ref[idx]@q>=0,1.,-1.)*w)[:,None]
        qr[idx]+=signed*q;qd[idx]+=signed*d
    mag=np.maximum(np.linalg.norm(qr,axis=1,keepdims=True),1e-12)
    qr/=mag;qd/=mag
    conj=qr*np.array([1,-1,-1,-1])
    xyz=points+2*np.cross(qr[:,1:],np.cross(qr[:,1:],points)+qr[:,:1]*points)
    return xyz+2*qproduct(qd,conj)[:,1:]

def contact_shadow(surface, normals, tris):
    faces=surface[tris]
    mid=faces.mean(axis=1)
    cross=np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0])
    area=np.linalg.norm(cross,axis=1)*.5
    face_norm=cross/np.maximum(area[:,None]*2,1e-12)
    shade=np.ones(len(surface))
    for start in range(0,len(surface),48):
        stop=min(start+48,len(surface))
        direction=mid[None,:,:]-surface[start:stop,None,:]
        dsq=np.einsum('ijk,ijk->ij',direction,direction)
        r=np.sqrt(dsq)
        hemi=np.maximum(0,np.einsum('ijk,ik->ij',direction,normals[start:stop]))
        patch=np.maximum(0,-np.einsum('ijk,jk->ij',direction,face_norm))
        occ=area*hemi*patch/np.maximum(dsq*dsq,1e-12)
        weight=np.clip((.045-r)/.027,0,1)*(r>.0006)
        shade[start:stop]=np.exp(-1.35*(np.minimum(occ,.32)*weight).sum(1)/np.pi)
    # The physical handle occludes the inward-facing pads around the grip.
    axis_point=np.column_stack((np.zeros(len(surface)),np.clip(surface[:,1],-.06,.065),np.zeros(len(surface))))
    toward=axis_point-surface;distance=np.linalg.norm(toward,axis=1)
    inward=np.maximum(0,(toward*normals).sum(1)/np.maximum(distance,.001))
    shade*=1-.44*inward*np.clip((.034-distance)/.018,0,1)
    return np.clip(shade,.30,1)

# Form each nail bed directly on its finger. Ray intersections with the
# original skin triangle provide barycentric coordinates in each posed hand.
def nail_samples():
    rest=points[used][triangles]
    edge1=rest[:,1]-rest[:,0];edge2=rest[:,2]-rest[:,0]
    samples=[]
    for finger in range(1,6):
        start,tip=ends(f'finger{finger}-3')
        along=unit(tip-start)
        up=dorsum.copy()
        if finger==1:up=unit(dorsum*.7+unit(across)*.72)
        up=unit(up-along*up.dot(along))
        across_nail=unit(np.cross(along,up))
        width=[.0053,.0042,.0046,.0041,.0035][finger-1]
        ray=-up
        h=np.cross(np.broadcast_to(ray,edge2.shape),edge2)
        det=(h*edge1).sum(1)
        inv=np.divide(1,det,out=np.zeros_like(det),where=abs(det)>1e-12)
        for j in range(13):
            t=j/12
            for i in range(15):
                u=i/7-1
                length=(.28+.58*t+.10*u*u*(1-2*t))
                point=start+(tip-start)*length+across_nail*(u*width*(.77+.23*np.sin(np.pi*t)))
                origin=point+.023*up
                delta=origin-rest[:,0]
                a=inv*(delta*h).sum(1);q=np.cross(delta,edge1)
                b=inv*(q*ray).sum(1);dist=inv*(edge2*q).sum(1)
                ok=(abs(det)>1e-12)&(a>=0)&(b>=0)&(a+b<=1)&(dist>0)&(dist<.033)
                if not ok.any(): samples.append(None);continue
                face=np.argmin(np.where(ok,dist,np.inf))
                samples.append((triangles[face],[1-a[face]-b[face],a[face],b[face]],t,u))
    return samples

nail_data=nail_samples()
for broad in (False,True):
    extra=.0005 if broad else 0
    # Place the metacarpus as one rigid unit. Its ulnar/radial span runs along
    # the shaft while the fingers curl around its circumference on the palm side.
    rest_long=unit(np.mean(knuckles,0)-wrist)
    rest_wide=unit(across-rest_long*np.dot(rest_long,across))
    new_long=unit(np.array([-.16 if broad else -.24,.625 if broad else .44,-.91]))
    new_wide=unit(np.array([0,1.,0])-new_long*new_long[1])
    start_palm=np.column_stack((new_long,new_wide,np.cross(new_long,new_wide)))@np.column_stack((rest_long,rest_wide,dorsum)).T
    mid=np.mean(knuckles,0)
    base=np.array([.023+extra,.000,-.013 if broad else -.014])
    shift=base-start_palm@mid
    rest_mcp=np.array([start_palm@pt+shift for pt in knuckles])
    swivel=np.radians(-71 if not broad else 90)
    orient=np.array([[np.cos(swivel),0,np.sin(swivel)],[0,1,0],[-np.sin(swivel),0,np.cos(swivel)]])
    palm=orient@start_palm
    shift=orient@shift
    wrist_at=palm@wrist+shift
    poses={name:(palm,shift) for name in joint_names}
    grip=np.array([-.271,-.126,-.424]) if broad else np.array([.304,-.112,-.417])
    axis=unit(np.array([-.005,.977,-.175]) if broad else np.array([-.516,.786,-.37]))
    right=unit(np.cross(axis,[0,0,1]))
    basis_local=np.column_stack((-right if broad else right,axis,np.cross(right,axis)))
    elbow=(np.array([-.429,-.309,-.202] if broad else [.308,-.356,-.115])-grip)@basis_local
    arm_rotation=basis(elbow-wrist_at,palm@dorsum)@basis(towards_elbow,dorsum).T
    for bone in ('lowerarm01.R','lowerarm02.R'):poses[bone]=(arm_rotation,wrist_at-arm_rotation@wrist)
    # Height offsets (m) at the three finger joints relative to the knuckle.
    focus_lift=([.006,.003,-.002],[.004,.001,-.004],[.003,.001,-.004],[.004,.003,.001])
    for f in range(1,6):
        previous_rotation=palm
        if f==1:
            # The opposed thumb crosses the camera-facing side of the shaft to
            # meet the upper phalanx of the index rather than crossing the palm.
            start=palm@ends('finger1-1')[0]+shift
            guides=np.array([[.040,.013,-.014],[.027,.039,.002],[.015,.036,.026]]) if broad else np.array([[-.043,.009,.022],[-.024,.026,-.001],[-.007,.035,-.020]])
            # Solve the three thumb bones backward from the contact point and
            # forward from their carpometacarpal anchor. A curved starting
            # chain retains the opposed bend without stretching any bone.
            chain=np.vstack((start,guides))
            anchor=start.copy();pad=guides[-1].copy()
            lengths=[np.linalg.norm(np.diff(ends(f'finger1-{j}'),axis=0)) for j in range(1,4)]
            for _ in range(16):
                chain[-1]=pad
                for k in range(2,-1,-1):chain[k]=chain[k+1]+unit(chain[k]-chain[k+1])*lengths[k]
                chain[0]=anchor
                for k in range(3):chain[k+1]=chain[k]+unit(chain[k+1]-chain[k])*lengths[k]
            thumb_path=chain[1:]
        else:
            meta=f'metacarpal{f-1}'
            ma,mb=ends(meta)
            root_meta=start_palm@ma+orient.T@shift
            target=rest_mcp[f-2].copy()
            target[1]*=.85 if broad else .86
            if broad:
                # Stagger the four base joints around the grip. The shorter
                # little finger must begin curling sooner to meet the heel.
                turn=np.radians([48,22,24,48][f-2])
                c,s=np.cos(turn),np.sin(turn)
                target[[0,2]]=[[c,s],[-s,c]]@target[[0,2]]
            target=root_meta+unit(target-root_meta)*np.linalg.norm(mb-ma)
            start=orient@target
            meta_dir=unit(target-root_meta)
            metar=swing(palm@(mb-ma),orient@meta_dir)@palm
            poses[meta+'.R']=(metar,orient@root_meta-metar@ma)
            x,y,z=target
            angle=np.arctan2(z,x)
            radius=np.hypot(x,z)
        for j in range(1,4):
            name=f'finger{f}-{j}';a,b=ends(name);length=np.linalg.norm(b-a)
            if f==1:
                goal=thumb_path[j-1]
                direction=unit(goal-start);goal=start+length*direction
                radial=unit((-grip)@basis_local + np.array([0,.24,0]))
            else:
                # The fingers rise over the far side of the focus, then
                # descend diagonally as the pads close over the leather.
                if broad:
                    lift=focus_lift[f-2]
                    dy=lift[j-1]-(lift[j-2] if j>1 else 0.)
                else:
                    dy=[-.003,-.001,.001,.001][f-2]/3
                planar_sq=length**2-dy**2
                next_r=(.0225 if j==1 else .0200)+extra+([-.003,-.0004,-.0009,-.0026][f-2] if broad else 0.)
                if broad and f>=3:next_r-=.00085
                angle-=np.arccos(np.clip((radius**2+next_r**2-planar_sq)/(2*radius*next_r),-1,1))
                y+=dy
                goal=orient@np.array([next_r*np.cos(angle),y,next_r*np.sin(angle)])
                direction=unit(goal-start);radius=next_r
                mid=(goal+start)*.5
                radial=np.cross(direction,np.array([0,1.,0]))
            source_up=unit(dorsum*.7+unit(across)*.72) if f==1 else dorsum
            rotated=swing(previous_rotation@(b-a),direction)@previous_rotation if f==1 else basis(direction,radial)@basis(b-a,source_up).T
            previous_rotation=rotated
            poses[name+'.R']=(rotated,start-rotated@a)
            start=goal
    if broad:
        wrist_at=turn_focus_grip(poses,wrist_at,wrist,elbow,palm,dorsum,towards_elbow,basis)
    skinned=skin_pose(poses)
    surface=skinned[used]
    # Restore pad volume lost at the closed joints. Move the skin outward
    # across each bone, blending through the existing joint weights.
    for f in range(1 if not broad else 2,6):
        for j in range(1,4):
            bone=f'finger{f}-{j}'
            r,t=poses[bone+'.R']
            a,b=(r@v+t for v in ends(bone))
            axis=unit(b-a)
            offset=skinned[used]-a
            transverse=offset-np.outer(offset@axis,axis)
            influence=dict(weights[bone+'.R'])
            strength=np.array([influence.get(int(k),0.) for k in used])
            surface+=transverse*strength[:,None]*(.21 if f==1 else .16)
    if broad:
        surface=fit_focus_grip(surface,used,weights,poses,ends,elbow)
    # Compress flesh against the solid grip. Shared seam vertices use the
    # same displacement; a pad in contact flattens over the cylindrical wood.
    radial=surface[:,[0,2]]
    distance=np.linalg.norm(radial,axis=1)
    limit=.0144-.003*np.clip((.051-np.abs(surface[:,1]))/.013,0,1) if broad else .0150
    pressure=np.maximum(0,limit-distance)
    inside=(surface[:,1]>-.050)&(surface[:,1]<.053)
    if broad:
        inside=np.clip((.065-np.abs(surface[:,1]))/.014,0.,1.)
    surface[:,[0,2]]+=radial/np.maximum(.001,distance[:,None])*(pressure*inside)[:,None]
    # Area-weighted normals join pairs that split the same skin vertex at a UV seam.
    normals=np.zeros_like(points)
    verts=surface[triangles];perface=np.cross(verts[:,1]-verts[:,0],verts[:,2]-verts[:,0])
    for j in range(3):np.add.at(normals,used[triangles[:,j]],perface)
    normals=normals[used];normals/=np.maximum(np.linalg.norm(normals,axis=1)[:,None],1e-10)
    shade=contact_shadow(surface,normals,triangles)
    if broad:
        # Soft contact beneath the rim of the rolled cuff.
        rise=(surface-wrist_at)@unit(wrist_at-elbow)
        shade*=.66+.34*np.clip((rise-.020)/.018,0.,1.)
    nails=[];nail_norm=[];nail_colors=[];nail_uv=[];nail_idx=[]
    for i,hit in enumerate(nail_data):
        if hit is None:
            nails.append([0,0,0]);nail_norm.append([0,1,0]);nail_colors.append([0,0,0]);nail_uv.append([0,0]);continue
        tri,weights_at,t,u=hit
        n=unit(np.asarray(weights_at)@normals[tri])
        lift=.00012+.00023*(1-u*u)*np.sin(t*np.pi)
        nails.append(np.asarray(weights_at)@surface[tri]+n*lift);nail_norm.append(n)
        edge=.52*np.clip((t-.91)/.09,0,1)
        lunula=.16*np.exp(-((t-.12)/.10)**2)*(1-u*u)
        edge=max(edge,lunula)
        # The underlying skin and nail share the same registered pigment.
        # Keratin adds a restrained translucent edge and a different finish.
        occlusion=np.asarray(weights_at).dot(shade[tri])
        nail_colors.append((np.array([.99,.965,.955])*(1-edge)+np.array([1.,1.,.99])*edge)*(.82+.18*occlusion))
        nail_uv.append(np.asarray(weights_at)@scaled[tri])
        if i%15 and i%195>=15:
            for face in [(i-16,i,i-1),(i-16,i-15,i)]:
                if all(nail_data[k] is not None for k in face):nail_idx.extend(face)
    manicure={'uv':encode(np.rint(np.array(nail_uv)*65535),'<u2'),'position':encode(np.rint(np.array(nails)*100000),'<i2'),'normal':encode(np.rint(np.array(nail_norm)*127),'i1'),'colors':encode(np.rint(np.array(nail_colors)*255),'u1'),'indices':encode(nail_idx,'<u2')}
    knuckle_centers=[]
    for finger in range(2,6):
        name=f'finger{finger}-1'
        r,t=poses[name+'.R']
        knuckle_centers.append(r@ends(name)[0]+t)
    surface,normals=sculpt(surface,normals,edges,poses['wrist.R'][0]@dorsum,wrist_at,knuckle_centers)
    shade=interpolate(shade,edges)
    output['hands'].append({'nails':manicure,'shade':encode(np.rint(shade*255),'u1'),'wrist':wrist_at.round(6).tolist(),'position':encode(np.rint(surface*100000),'<i2'),'normal':encode(np.rint(normals*127),'i1')})
    print('focus' if broad else 'wand',len(surface),len(refined),surface.min(0),surface.max(0),chip.size)
(root/'Web/Art/grasp.json').write_text(json.dumps(output,separators=(',',':')))
