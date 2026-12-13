"""Bake regional hand color and relief without changing the animated hand meshes.

Inputs in the directory argument:
  * MakeHuman CC0 base.obj, rig.json, weights.json, and its 2048px young
    female and middleage male diffuse textures from makehuman_system_assets.
  * grasp-base.png from prepare-solid-grips.py --base-texture.
  * Vitruvian CC0 Skin_Height.1003.exr and Light_Skin_Color.1003.exr,
    converted to a 16-bit grayscale PNG and RGB JPEG as
    vitruvian-hand-height.png and vitruvian-hand-color.jpg.
    Upstream: Upliner/CharMorph-Vitruvian, c252d1fc7f00ba59d87b66b3d32fa3471fc6ee44,
    textures/4K/. Sean Buckley and Olaf Delgado-Friedrichs, CC0 in config.yaml.
"""
from pathlib import Path
import base64
import json
import sys

import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
size = (1024, 896)
hand_atlas = root / 'Web/Art'
grip = json.loads((hand_atlas / 'grasp.json').read_text())
rig = json.loads((src / 'rig.json').read_text())
weights = json.loads((src / 'weights.json').read_text())['weights']
points, texcoords, faces = [], [], []
group = ''
for line in (src / 'base.obj').open():
    p = line.split()
    if not p:
        continue
    if p[0] == 'g':
        group = p[1]
    elif p[0] == 'v':
        points.append([.1 * float(x) for x in p[1:4]])
    elif p[0] == 'vt':
        texcoords.append([float(x) for x in p[1:3]])
    elif p[0] == 'f' and group == 'body':
        faces.append([tuple(int(x) - 1 for x in v.split('/')[:2]) for v in p[1:]])
points = np.array(points)
texcoords = np.array(texcoords)


def unit(a):
    return a / np.maximum(1.e-9, np.linalg.norm(a, axis=-1, keepdims=True))


def ends(name):
    links = rig['bones'][name + '.R']
    return [points[rig['joints'][links[key]]].mean(0) for key in ('head', 'tail')]


wrist = ends('wrist')[0]
towards_elbow = unit(ends('lowerarm02')[0] - wrist)
valid = set()
for name, links in weights.items():
    if name.endswith('.R') and name.startswith(('finger', 'wrist', 'metacarpal', 'lowerarm')):
        valid.update(int(i) for i, weight in links if weight > .001 and (points[int(i)] - wrist) @ towards_elbow < .080)
faces = [f for f in faces if all(i in valid for i, j in f)]
pairs = list(dict.fromkeys(pair for f in faces for pair in f))
xyz = points[[p[0] for p in pairs]]
original_uv = texcoords[[p[1] for p in pairs]]
uv = np.frombuffer(base64.b64decode(grip['uv']), '<u2').reshape(-1, 2) / 65535
if len(uv) != len(pairs):
    raise ValueError('Skin source topology does not match the grip mesh')
tris = np.frombuffer(base64.b64decode(grip['indices']), '<u2').reshape(-1, 3)
pixel = uv * [size[0], -size[1]] + [0, size[1]]
source_uv = original_uv * [1, -1] + [0, 1]
# Smooth in rest space across UV seams. Flat triangle normals can assign two
# different regions of a scan to opposite sides of a single triangle edge.
used_indices = np.asarray([v for v, u in pairs])
triangle_norm = np.cross(xyz[tris[:,1]]-xyz[tris[:,0]],xyz[tris[:,2]]-xyz[tris[:,0]])
rest_normal = np.zeros_like(points)
for v in range(3):
    np.add.at(rest_normal,used_indices[tris[:,v]],triangle_norm)
vertex_norm = unit(rest_normal[used_indices])
locations = np.zeros((size[1], size[0], 3), dtype=np.float32)
source_pixels = np.zeros_like(locations[..., :2])
normals = np.zeros_like(locations)
mask = np.zeros(locations.shape[:2], dtype=bool)

# Rasterize rest-space anatomical coordinates on the exact grip UV islands.
# This keeps nail beds, joints, finger pads and wrist on the same spots in
# either posed hand. The scan sampling below never sees the animated pose.
for tri in tris:
    a, b, c = pixel[tri]
    x0, y0 = np.maximum(0, np.floor(np.minimum(np.minimum(a, b), c)) - 1).astype(int)
    x1, y1 = np.minimum(size, np.ceil(np.maximum(np.maximum(a, b), c)) + 2).astype(int)
    edge = np.column_stack((b-a,c-a))
    if abs(np.linalg.det(edge)) < .01 or x0 >= x1 or y0 >= y1:
        continue
    grid = np.mgrid[y0:y1, x0:x1][::-1].transpose(1,2,0) + .5
    bc = (grid-a) @ np.linalg.inv(edge).T
    at = np.dstack((1-bc.sum(2),bc))
    inside = at.min(2) > -.022
    location = np.s_[y0:y1,x0:x1]
    locations[location][inside] = at[inside] @ xyz[tri]
    source_pixels[location][inside] = at[inside] @ source_uv[tri]
    normals[location][inside] = unit(at[inside] @ vertex_norm[tri])
    mask[location][inside] = True

def texture_sample(image, xy):
    x,y = np.clip(xy[...,0],0,image.shape[1]-1.001),np.clip(xy[...,1],0,image.shape[0]-1.001)
    xx,yy = x.astype(int),y.astype(int)
    u,v = x-xx,y-yy
    if image.ndim == 3:
        u,v = u[...,None],v[...,None]
    return (image[yy,xx]*(1-u)+image[yy,xx+1]*u)*(1-v)+(image[yy+1,xx]*(1-u)+image[yy+1,xx+1]*u)*v


def blur(a,radius):
    # PIL's float GaussianBlur backend accepts multichannel 8-bit images.
    lo,hi = np.min(a),np.max(a)
    tmp = Image.fromarray(np.uint8(np.clip((a-lo)/max(.0001,hi-lo),0,1)*255))
    return np.asarray(tmp.filter(ImageFilter.GaussianBlur(radius)), np.float32)*(hi-lo)/255+lo


def ease(a, start, end):
    t = np.clip((a-start)/(end-start),0,1)
    return t*t*(3-2*t)


pos = locations[mask]
n = normals[mask]
chains = np.array([[ends(f'finger{i}-{j}')[0] for j in (1,2,3)] + [ends(f'finger{i}-3')[1]] for i in range(1,6)])
knuckles = chains[1:,0]
across = unit(knuckles[0]-knuckles[-1])
forward = unit(knuckles.mean(0)-wrist)
out = unit(np.cross(forward,across))
lateral = unit(np.cross(out,forward))
# Use the signed distance to the skeleton plane as well as the surface normal.
# The softer blend on the sides prevents creases changing abruptly at a seam.
dorsum = ease((pos-wrist)@out/.019 + .62*(n@out),-.65,.72)
l = (pos-wrist)@forward
w = (pos-wrist)@lateral
wrist_length = np.linalg.norm(knuckles.mean(0)-wrist)
scan_y = np.clip(215-l/wrist_length*63,143,311)
scan_x = 75-w*1070 + 3.1*np.sin(l*22)
back = np.column_stack((scan_x,scan_y))
palm = np.column_stack((149+w*600,scan_y-2))
# UV landmarks are in 512-wide preview coordinates of 4K source tile 1003.
# Curvature and flexion lines at MCP/PIP/DIP follow the measured joint chain.
back_paths=np.array([
 [[44,171],[23,176],[10,170],[3,166]],
 [[52,157],[30,134],[14,122],[4,118]],
 [[67,151],[54,121],[41,105],[35,96]],
 [[83,149],[81,117],[77,100],[73,87]],
 [[103,150],[110,129],[110,116],[110,106]]],dtype=float)
palm_paths=np.array([
 [[174,169],[190,172],[197,177],[204,180]],
 [[173,149],[189,138],[201,132],[210,129]],
 [[162,146],[168,133],[177,117],[183,108]],
 [[146,144],[150,130],[155,111],[158,101]],
 [[132,146],[127,132],[125,121],[125,113]]],dtype=float)
nearest = np.full(len(pos),np.inf)
hand_back,hand_palm = back.copy(),palm.copy()
flush = np.zeros(len(pos))
for chain in chains:
    for j,joint in enumerate(chain[:-1]):
        # Diffuse redness is concentrated in the small vessels at flexion sites.
        offset = pos-joint
        distance_across = offset@unit(chain[j+1]-joint)
        cross = np.linalg.norm(offset-distance_across[:,None]*unit(chain[j+1]-joint),axis=1)
        flush = np.maximum(flush,np.exp(-(distance_across/.0045)**2-(cross/.017)**2))
# Fine tendons taper in towards the wrist and attach to their own knuckle.
tendons=np.zeros(len(pos))
for joint,kw in zip(knuckles,[.0030,.0027,.0025,.0023]):
    end=(joint-wrist)@lateral
    start=end*.33+.003
    f=np.clip(l/wrist_length,0,1)
    path=start+(end-start)*(f**1.16) + .0017*np.sin(f*np.pi)
    ridge=np.exp(-((w-path)/(kw*(.85+.30*f)))**2)
    tendons+=ridge*ease(l,.002,.017)*(1-ease(f,.79,.98))*dorsum

for digit,chain in enumerate(chains):
    for j in range(3):
        a,b = chain[j:j+2]
        direction = b-a
        t = np.clip(((pos-a)@direction)/(direction@direction),0,1)
        delta = pos-a-t[:,None]*direction
        distance = np.linalg.norm(delta,axis=1)
        influence = (1-ease(distance,.0098,.019)) * ease((pos-chain[0])@unit(chain[1]-chain[0]),-.011,.007)
        use = (distance < nearest) & (influence>0)
        if not use.any():continue
        breadth = delta @ unit(np.cross(direction,out))
        for coords,base_coords,path in ((back,hand_back,back_paths[digit]),(palm,hand_palm,palm_paths[digit])):
            xy = path[j]+t[use,None]*(path[j+1]-path[j])
            side = unit(np.array([-(path[j+1]-path[j])[1],(path[j+1]-path[j])[0]]))
            xy += (breadth[use]*590)[:,None]*side
            f = influence[use,None]
            coords[use] = base_coords[use]*(1-f)+xy*f
        nearest[use]=distance[use]

height_src=np.asarray(Image.open(src/'vitruvian-hand-height.png'),np.float32)
if height_src.max()<1000:raise ValueError('Expected a 16-bit scan height field')
# Log compression removes the capture's broad displacement baseline. Its true
# finger folds remain recognizable when the light moves, even on darker skin.
h=np.log1p(height_src)
detail=h-blur(h,26)
longitudinal=h-blur(h,60)
h=np.clip(2.25*detail+.85*longitudinal,-1.15,1.15)
real_color=np.asarray(Image.open(src/'vitruvian-hand-color.jpg').convert('RGB'),np.float32)
real_luma=(.24*real_color[...,0]+.65*real_color[...,1]+.11*real_color[...,2])/255
mottle=real_luma-blur(real_luma,33)
scale=np.array([height_src.shape[1]/512,height_src.shape[0]/512])
rel=texture_sample(h,palm*scale)*(1-dorsum)+texture_sample(h,back*scale)*dorsum
freckle=texture_sample(mottle,palm*scale)*(1-dorsum)+texture_sample(mottle,back*scale)*dorsum
relief=np.zeros(mask.shape, np.float32)
relief[mask]=rel+.90*tendons
shade=np.zeros_like(relief)
shade[mask]=freckle

base=np.array(Image.open(src/'grasp-base.png').convert('RGB').resize(size,Image.Resampling.BICUBIC),np.float32)
adult=np.asarray(Image.open(src/'middleage_lightskinned_male_diffuse.png').convert('RGB'),np.float32)
adult_at=texture_sample(adult,source_pixels[mask]*[adult.shape[1],adult.shape[0]])
adult_rgb=base.copy()
adult_rgb[mask]=adult_at
# Keep the youth of the cast, adding measured blood circulation and age detail
# only at moderate strength. No hue is fixed to a particular player skin tone.
pigment=base.copy()
pigment[mask]=.48*base[mask]+.52*adult_at
fine=pigment-blur(pigment,4)
medium=pigment-blur(pigment,19)
pigment+=.72*fine+.31*medium
pigment*=1+(.74*shade+.092*relief)[...,None]
# Preserve the character tint in the renderer while retaining capillary colour
# and hints of blue-green below the skin, around the extensor structures.
pigment[mask]*=1+flush[:,None]*np.array([.022,-.032,-.027])
pigment[mask]*=1+tendons[:,None]*np.array([-.015,.003,.006])
# Grow the sampled colors into the existing islands' gutters for lower mipmaps.
expanded=mask.copy()
for i in range(6):
    near=np.zeros_like(relief); count=np.zeros_like(relief); rgb=np.zeros_like(pigment)
    for dy,dx in [(-1,0),(1,0),(0,-1),(0,1)]:
        occupied=np.roll(expanded,(dy,dx),(0,1))
        count+=occupied;near+=occupied*np.roll(relief,(dy,dx),(0,1))
        rgb+=occupied[...,None]*np.roll(pigment,(dy,dx),(0,1))
    grow=(~expanded)&(count>0)
    relief[grow]=near[grow]/count[grow];pigment[grow]=rgb[grow]/count[grow,None]
    expanded|=grow
lum=(.24*pigment[...,0]+.65*pigment[...,1]+.11*pigment[...,2])/255
dy,dx=np.gradient(relief*2.9 + (lum-blur(lum,3.7))*.82)
tangent=np.dstack((-dx,dy,np.ones_like(relief)))
tangent=unit(tangent)
Image.fromarray(np.uint8(np.clip(.5+.5*tangent,0,1)*255)).save(hand_atlas/'grasp-relief.jpg',quality=90,subsampling=0,optimize=True)
Image.fromarray(np.uint8(np.clip(pigment,0,255))).save(hand_atlas/'grasp-skin.jpg',quality=94,subsampling=0,optimize=True)
print('Hand texels',int(mask.sum()),'normal x/y rms',round(float(np.sqrt((tangent[mask,:2]**2).mean())),3))
