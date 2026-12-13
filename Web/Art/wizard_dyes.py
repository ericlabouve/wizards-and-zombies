"""Costume dyes and embroidery finishes baked into Nightward's two-view wizard sheets."""
import numpy as np
from PIL import Image, ImageFilter


def smooth(low, high, value):
    t = np.clip((value-low)/(high-low), 0., 1.)
    return t*t*(3-2*t)


def garment_masks(wizard, image):
    # Sample pigment over neighbouring threads. Individual bright stitches keep
    # their original relief and don't flicker between two materials in the mip chain.
    sample = np.asarray(image.filter(ImageFilter.GaussianBlur(.8)), dtype=np.float32)/255
    r, g, b = sample.transpose(2, 0, 1)
    light = .23*r+.65*g+.12*b
    value = np.maximum.reduce([r, g, b])+.035
    x = np.arange(image.width, dtype=np.float32)[None, :]
    y = np.arange(image.height, dtype=np.float32)[:, None]
    back = y >= 640
    v = y % 640
    eye = [82,50,73.5,53.5][wizard]
    face = (1-smooth(.7,1.26,((x-255)/40)**2+((v-eye-8)/46)**2))*(~back)
    hands = smooth(94,116,abs(x-256))*smooth(273,299,v)*(1-smooth(349,378,v))
    protected = np.maximum(face, hands)
    garment = (1-protected)*(1-smooth(548,584,v))
    blue = (b-r)/value
    warm = (r-b)/value
    green = (g-r)/value
    gold = smooth(.12,.29,warm)*smooth(.025,.115,(g-b)/value)*smooth(.21,.53,light)

    if wizard == 0:
        cloth = smooth(.04,.27,blue)
        # Pale threads of Elara's compass rose and cold-blue front embroidery.
        rose = (1-smooth(.78,1.12,((x-256)/54)**2+((v-238)/58)**2))*back
        embroidery = np.maximum(rose*smooth(.23,.51,light), gold*.85)
    elif wizard == 1:
        # The back is oxblood broadcloth in shade. Keep the sun and both
        # leather pauldrons separate from the red woven face fabric.
        plum = smooth(.035,.19,(r-g)/value)*(1-smooth(.015,.13,(g-b)/value))
        red = smooth(.13,.39,(r-g)/value)*(1-smooth(.072,.20,(g-b)/value))
        cloth = np.maximum(red, plum*np.where(back,.92,.57))
        embroidery = gold
    elif wizard == 2:
        # Olive cloth has almost the same chroma as ash at the bottom of a
        # fold. Separation of green from both red and blue preserves the hides.
        cloth = smooth(-.19,-.008,green)*smooth(-.035,.11,(g-b)/value)
        embroidery = gold
    else:
        cloth = smooth(.035,.21,(b-g)/value)*smooth(-.22,.075,blue)
        crescent = (1-smooth(.70,1.16,((x-254)/34)**2+((v-148)/32)**2))*back
        # Silver brocade winds down the two long panels of the coat.
        embroidery = np.maximum(crescent*smooth(.34,.64,light),
                                smooth(.28,.51,light)*(1-smooth(.14,.34,(b-g)/value))*.76)
    embroidery *= garment
    cloth *= garment*(1-embroidery*.94)
    # More burnish on warm leather belts and boots, with a soft transition to cloth.
    belt = 1-smooth(19,44,abs(v-[258,242,248,236][wizard]))
    boots = smooth(538,583,v)
    leather = smooth(.02,.22,warm)*np.maximum(belt,boots)*(1-protected)*(1-embroidery)
    return cloth, embroidery, leather, face


def cloth_dye(wizard, value, back=None):
    """Reflectance of the same dye on the full-body fabric and first-person cuffs."""
    dye = np.array([[.69,.92,1.61], [1.79,.66,.53], [.51,1.24,.77],
                    [1.30,.70,1.76]][wizard], dtype=np.float32)
    if wizard == 0:
        # Sapphire dyes still scatter some neutral/lavender light in shadow.
        # This preserves fold detail under the forest's cool moonlight.
        shade = 1-smooth(.12,.39,value)
        dye = dye + shade[...,None]*np.array([.11,.018,-.055], dtype=np.float32)
    elif wizard == 1 and back is not None:
        dye = np.where(back[...,None],
                       np.array([1.53,.76,.88], dtype=np.float32), dye)
    return dye


def star_felt():
    """A periodic length of sapphire felt with subtle silver star-stitching.

    Counts are texels around a full turn of Elara's crown and across its height.
    The strip sits in the free margin outside both body silhouettes.
    """
    y, x = np.indices((384, 96), dtype=np.float32)
    rng = np.random.default_rng(10417)
    fleck = rng.uniform(-1, 1, x.shape).astype(np.float32)
    nap = (fleck + np.roll(fleck, 1, 0) + np.roll(fleck, -1, 1))/3
    diagonal = np.sin(2*np.pi*(x*.37+y*.24))*.5
    cloud = np.cos(2*np.pi*(3*y/384+x/131)) + .48*np.sin(2*np.pi*(8*y/384-x/54))
    value = 1 + .105*cloud + .18*nap + .066*diagonal
    # A small uneven constellation sits low on the crown. Its moving
    # highlight comes from the stitched height and gloss in the paired map.
    stars = np.zeros_like(x)
    for centre, lane, size in [(27,13,2.1),(65,31,1.1),(124,19,1.5),(168,39,1.0),
                               (205,23,1.8),(248,14,1.1),(288,29,1.45),(349,18,1.8)]:
        dy = (y-centre+192)%384-192; dx = x-lane
        star = np.minimum(np.abs(dx)*3.7+np.abs(dy), np.abs(dy)*3.7+np.abs(dx))/size
        stars = np.maximum(stars,np.clip(1.9-star,0,1))
    pigment = value[...,None]*np.array([42,53,89])
    pigment += stars[...,None]*np.array([56,53,46])
    dy, dx = np.gradient(.27*nap+.13*diagonal+.58*stars)
    norm = np.sqrt(1+dx*dx+dy*dy)
    # UV U runs across the crown and V runs down this strip in the game.
    surface = np.stack([.5-.5*dx/norm,.5+.5*dy/norm,.16+.44*stars],axis=2)
    return Image.fromarray(np.rint(np.clip(pigment,0,255)).astype(np.uint8)), surface


def nape_hair(wizard):
    """Directional hair fibers for the sculpted nape and temples."""
    y, x = np.indices((352,96), dtype=np.float32)
    t = y/352
    drift = (2.4*np.sin(6.28*(t+1.3*x/96)) + 1.1*np.sin(19*t+3.1*x/96))
    canal = x+drift
    roots = np.clip(t*3,0,1)
    lock = .50+.5*np.cos(.54*canal+2.1*t)
    strand = .5+.5*np.cos(2.31*canal+np.sin(t*11+x*.21))
    glint = np.maximum(0, strand-.32)**1.6
    body = .45+.21*roots+.31*lock+.15*glint
    base = np.array([110,111,121] if wizard==0 else [118,110,105])
    rgb = body[...,None]*base + (lock*glint*roots)[...,None]*np.array([55,51,44])
    dy,dx=np.gradient(.16*lock+.088*strand)
    length = np.sqrt(1+dx*dx+dy*dy)
    surface=np.stack([.5-.5*dx/length,.5+.5*dy/length,.35+.22*glint],axis=2)
    return Image.fromarray(np.rint(rgb).astype(np.uint8)), surface


def dye_costume(wizard, image):
    rgb = np.asarray(image, dtype=np.float32)/255
    value = rgb @ np.array([.23,.65,.12], dtype=np.float32)
    broad = np.asarray(image.convert('L').filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)/255
    weave = np.clip(value-broad,-.10,.14)
    cloth, trim, leather, face = garment_masks(wizard,image)
    # Retain a portion of the original coloration at every texel so individual
    # threads, fold shadows and stained edges survive the over-dye.
    back = (np.arange(image.height)>=640)[:,None]
    dye = cloth_dye(wizard, value, back)
    lift = .22*value*(1-value)+.11*weave
    dyed = (value+lift)[...,None]*dye
    rgb += (dyed-rgb)*(.81*cloth)[...,None]
    # Brass and silver take a brighter edge at the raised side of a stitch.
    # Their narrow material highlights also live in the packed gloss texture.
    finish = np.array([[1.18,1.06,.89],[1.27,1.04,.72],[1.18,1.10,.70],
                       [1.03,1.06,1.17]][wizard], dtype=np.float32)
    if wizard == 0:
        cool_thread = (np.arange(image.height)>=640)[:,None] & (rgb[:,:,2]>rgb[:,:,0])
        finish = np.where(cool_thread[:,:,None],np.array([.87,1.11,1.28]),finish)
    stitched = (value*(1.22-.10*value)+.35*weave)[...,None]*finish
    rgb += (stitched-rgb)*trim[...,None]
    rgb += leather[...,None]*(.16*weave+.045*value)[...,None]*np.array([1.2,.88,.48])
    # Keep birthmarks, undertones and facial shadow detail from the original source.
    rgb += face[...,None]*(.12*weave+.016*value)[...,None]
    out = Image.fromarray(np.rint(np.clip(rgb,0,1)*255).astype(np.uint8))
    # This neutral swatch carries vertex pigments for the wand and focus.
    out.paste('white',(0,0,18,18))
    if wizard == 0:
        out.paste(star_felt()[0], (8,112))
    if wizard in (0,1):
        out.paste(nape_hair(wizard)[0], (8,738))
    return out
