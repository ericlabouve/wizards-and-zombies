"""Bake tangent relief and gloss for the two-view costume and undead portraits.

R/G store tangent X/Y and B stores gloss. Both renderers unpack the
surface with a single linear sample. Heights below are in
source-image pixels. Soft masks keep eyes, skin, cloth and metal distinct.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from Web.Art.undead_sculpt_materials import sculpt_islands
PROFILES = json.loads((ROOT / 'Web/Art/profiles.json').read_text())
Y, X = np.indices((1280, 512), dtype=np.float32)
FRONT = Y < 640
V = Y % 640
EYES = [(248.5, 271.5, 82), (243, 265.5, 50), (243, 266, 73.5),
        (244, 267, 53.5), (248.5, 270, 45.5), (244.5, 266, 49), (236, 259, 45), (245, 263, 46)]
# Jewellery, clasps, pauldrons and weathered plate, measured on the front view.
HARDWARE = [
    [(213,159,14,14),(299,159,14,14),(260,198,16,15),(253,237,31,8),(297,281,11,19),(296,318,21,24)],
    [(225,139,13,13),(292,139,13,13),(258,230,20,9),(171,147,38,35),(338,151,41,33),(252,47,39,11)],
    [(251,171,24,10),(257,251,23,10),(213,159,18,15),(288,163,14,18)],
    [(254,144,23,9),(313,143,30,24),(210,147,32,17),(255,213,22,10),(245,59,12,17)],
    [(241,218,13,11),(268,217,13,11),(259,250,18,12)],
    [(262,259,23,10),(257,272,20,9)],
    [(348,142,52,45),(201,335,37,54),(207,467,31,64),(183,101,30,29),(260,249,25,10)],
    [(226,125,11,11),(289,127,12,12),(202,139,36,21),(319,141,30,21),(259,229,15,12),(260,174,9,11)]
]


def saturate(value):
    return np.clip(value, 0, 1)


def ellipse(x, y, rx, ry):
    return np.exp(-((X-x)/rx)**2-((Y-y)/ry)**2)


def silhouette(profile):
    occupied = np.zeros(X.shape, dtype=bool)
    for part in ('trunk', 'arm-1', 'arm1', 'leg-1', 'leg1'):
        rows = np.array(profile[part])
        t = 1-(V[:, 0]-8)/624
        for face, i in [(True, 1), (False, 3)]:
            lo = 256+624*np.interp(t, rows[:, 0], rows[:, i])
            hi = 256+624*np.interp(t, rows[:, 0], rows[:, i+1])
            active = (t >= rows[0, 0]) & (t <= rows[-1, 0])
            occupied |= (FRONT == face) & active[:, None] & (X >= lo[:, None]) & (X <= hi[:, None])
    return occupied


def bake(actor, profile, asset=None):
    asset = asset or f'actor{actor}'
    image = np.asarray(Image.open(ROOT / f'Content/Data/{asset}.jpg'), dtype=np.float32)/255
    red, green, blue = np.moveaxis(image, 2, 0)
    lum = .25*red + .60*green + .15*blue
    left, right, eye_y = EYES[actor]
    center = (left+right)/2
    undead = 4 <= actor <= 6
    face = ellipse(center, eye_y+9, 24, 34)
    eye = np.maximum(ellipse(left,eye_y,5,3),ellipse(right,eye_y,5,3))
    metal = np.maximum.reduce([ellipse(*area) for area in HARDWARE[actor]])
    # A measured plate still contains cracks and recesses. Exposed raised edges
    # pick up narrow highlights while the darker valleys stay dry.
    detail = lum-ndimage.gaussian_filter(lum, 4)
    patina = saturate(.56+1.45*detail+.45*(lum-.35))
    trim = saturate(5*(red-blue)-.30)*saturate(4*(lum-.18))*saturate(5*(green-blue)+.13)
    if undead:
        trim *= .11
    leather = np.exp(-((V-(247 if not undead else 261))/33)**2)*saturate(.45+3*(red-blue))
    gloss = .12+.11*leather + (.49 if undead else .65)*metal*patina + .24*trim
    if undead:
        # Smooth exposed bone takes a softer highlight than polished armour.
        bone = saturate(2.5*(lum-.24))*saturate(1-4*np.abs(red-green))*FRONT
        gloss += .16*bone
    gloss = gloss*(1-face) + (.26+.09*patina)*face
    gloss += .48*(ellipse(right,eye_y,5,3) if actor == 3 else eye)
    if undead:
        from Web.Art.undead_materials import finish_gloss
        gloss = finish_gloss(gloss,actor,red,green,blue,detail)
    if actor < 4:
        from Web.Art.wizard_dyes import garment_masks
        cloth,thread,hide,_ = garment_masks(actor,Image.open(ROOT / f'Content/Data/{asset}.jpg'))
        # Velvet has a broad response, leather a softer burnish, metallic thread a
        # fine highlight. Keep recesses in the embroidery as dark as the cloth.
        gloss *= 1-.24*cloth
        gloss += (.24+.34*patina)*thread + .19*hide*patina

    # The two frequency bands follow weave/engraving and broader folds. Baked
    # light and pigmentation change more slowly and must not become steep slopes.
    base = ndimage.gaussian_filter(lum, .65)
    fine = base-ndimage.gaussian_filter(base, 1.8)
    folds = ndimage.gaussian_filter(lum, 2.3)-ndimage.gaussian_filter(lum, 7.2)
    height = (fine*(4.2+2.4*metal) + folds*(5.5+2.2*metal))*(1-.78*face)
    # Painted facial features share sculpted planes in both renderers. Preserve
    # smooth corneas and cheeks even where ink or pupils darken the painting.
    if actor < 4 or actor == 7:
        from Web.Art.wizard_faces import finish_face
        height, gloss = finish_face(4 if actor == 7 else actor, X, Y, height, gloss, patina, fine)
    else:
        height += 2.9*ellipse(center, eye_y+7.2, 4.1, 9.8)
        height += 1.6*ellipse(center, eye_y+13.5, 5.5, 4)
        height += .90*ellipse(center, eye_y+23, 7.8, 2.6)
        height += 1.0*ellipse(center, eye_y+29, 9, 4.8)
        for eye_x in (left, right):
            outward = 1 if eye_x>center else -1
            height += 1.5*ellipse(eye_x,eye_y-4,8.5,3.3)
            height -= (2.25 if undead else 1.15)*ellipse(eye_x,eye_y+1,7.2,3.7)
            height += (1.75 if undead else 1.05)*ellipse(eye_x+outward*2.8, eye_y+10,7.1,5.5)
            height += .55*ellipse(eye_x,eye_y,3,2)
    dy, dx = np.gradient(height)
    nx, ny = -dx, dy
    normal_length = np.sqrt(1+nx*nx+ny*ny)
    packed = np.stack([.5+.5*nx/normal_length, .5+.5*ny/normal_length, saturate(gloss)],axis=2)
    inside = silhouette(profile)
    # Pad from valid pixels across atlas silhouette edges before mip generation.
    distance, source = ndimage.distance_transform_edt(~inside, return_indices=True)
    packed = packed[tuple(source)]
    packed[distance>14] = [.5,.5,.12]
    packed[:20,:21] = [.5,.5,.58]  # wand, focus, circlet and cape piping use this swatch
    if actor < 4:
        packed[:6,:5] = [.5,.5,.24]  # bare ear cartilage and hair, UV .006/.998
    if actor == 0:
        from Web.Art.wizard_dyes import star_felt
        packed[112:496,8:104] = star_felt()[1]
    if actor in (0,1):
        from Web.Art.wizard_dyes import nape_hair
        packed[738:1090,8:104] = nape_hair(actor)[1]
    output = Image.fromarray(np.rint(saturate(packed)*255).astype(np.uint8))
    if 4 <= actor <= 6: output=sculpt_islands(output,actor,profile,relief=True)
    output.resize((384,960),Image.Resampling.LANCZOS).save(
        ROOT / f'Content/Data/{asset}_normal.jpg', quality=90,subsampling=0,optimize=True)


for i, rig in enumerate(PROFILES):
    bake(i, rig)

# Aster wears his own chasuble on the same rig and layout as Orren.
bake(7, PROFILES[1], 'aster')
