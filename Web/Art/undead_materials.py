"""Dyes and patina for the three original, two-view undead costumes.

The plate boundaries follow the front and rear portraits. Pigments combine
with the source's wear, staining and illumination before the atlas is packed.
"""
import base64

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WIDTH, CELL = 512, 640
LUMA = np.array([.24, .64, .12], dtype=np.float32)


def regions(actor):
    def plate(front, back=None, feather=3):
        panels = []
        for polygon in (front, back if back is not None else front):
            image = Image.new('L', (WIDTH, CELL))
            ImageDraw.Draw(image).polygon(polygon, fill=255)
            panels.append(np.asarray(image.filter(ImageFilter.GaussianBlur(feather)), dtype=np.float32)/255)
        return np.concatenate(panels)

    y, x = np.indices((CELL*2, WIDTH), dtype=np.float32)
    head = np.exp(-((x-(249 if actor==6 else 257))/36)**4-(((y%CELL)-49)/48)**4)
    eyes = np.zeros_like(x)
    for e in {4:[248.5,270], 5:[244.5,266], 6:[236,259]}[actor]:
        eyes = np.maximum(eyes, np.exp(-((x-e)/5)**4-((y-(49 if actor==5 else 45))/4)**4))
    if actor == 4:
        body = plate([(183,113),(218,80),(240,143),(254,165),(283,112),(295,84),(327,113),(311,245),(323,293),(283,308),(250,282),(201,308),(210,237)])
        bone = plate([(222,93),(245,108),(266,107),(293,93),(281,136),(259,165),(245,151)],[(243,78),(274,78),(281,103),(239,103)],3)
        linen = plate([(167,282),(349,282),(334,425),(170,423)],feather=6)
        straps = plate([(185,233),(307,235),(325,268),(334,327),(306,335),(287,268),(226,257),(206,294),(187,287)])
        brass = np.zeros_like(x)
        for cx, cy, sx, sy in [(254,208,16,7),(257,246,15,8),(301,258,5,8),(228,254,6,6)]:
            brass = np.maximum(brass,np.exp(-((x-cx)/sx)**4-((y-cy)/sy)**4))
        return dict(head=head, eyes=eyes, vest=body, linen=linen, leather=straps, brass=brass, bone=bone)
    if actor == 5:
        tabard = plate([(268,104),(305,82),(334,97),(351,155),(336,205),(325,239),(314,224),(281,231),(272,188)],
                       [(210,89),(244,95),(247,134),(241,213),(219,242),(195,216),(173,229),(171,174),(181,123)])
        panels = plate([(195,283),(227,267),(235,313),(214,386),(198,409),(182,393)],
                       [(279,280),(300,263),(314,282),(329,388),(308,409),(286,375)],4)
        linen = plate([(175,277),(325,272),(329,431),(175,428)],feather=6)
        sash = np.maximum(plate([(191,160),(272,99),(278,114),(200,172)],[(245,97),(309,145),(319,166),(247,118)]),
                          plate([(189,203),(270,165),(274,182),(188,218)],[(241,167),(307,185),(310,210),(241,181)]))
        belt = plate([(192,240),(305,238),(305,267),(199,299),(190,287),(249,257),(193,262)],[(202,234),(305,241),(315,271),(204,262)])
        return dict(head=head,eyes=eyes,tabard=tabard,panels=panels,linen=linen,sash=sash,leather=belt)
    plate_front = [(288,99),(309,77),(343,73),(382,96),(415,130),(430,202),(405,206),(357,186),(342,162),(312,151)]
    plate_back = [(80,155),(94,126),(125,94),(174,72),(205,83),(226,109),(194,152),(167,164),(150,194),(91,201)]
    thigh = [(149,309),(191,315),(212,351),(214,423),(186,450),(124,453),(133,400)]
    shin = [(137,447),(185,445),(179,505),(167,564),(155,595),(116,597),(138,556)]
    iron = np.maximum.reduce([plate(plate_front,plate_back,2.3),plate(thigh,thigh,3),plate(shin,shin,2.5)])
    drape = plate([(281,111),(302,106),(313,151),(342,184),(357,292),(363,395),(346,440),(308,407),(294,366),(278,304)],
                  [(182,112),(210,111),(221,258),(220,308),(195,399),(176,429),(156,398),(160,310)],5)
    skirt = plate([(181,270),(313,266),(340,424),(305,487),(282,412),(259,465),(230,408),(218,427),(211,369)],feather=5)
    belt = np.maximum(plate([(164,234),(296,231),(298,274),(255,280),(175,269)],[(197,229),(347,232),(343,268),(212,267)]),
                      plate([(288,98),(306,111),(197,238),(166,238),(185,205)],[(211,108),(227,91),(336,224),(318,239)]))
    brass = np.zeros_like(x)
    for cx,cy,sx,sy in [(246,258,16,14),(218,183,10,13),(270,130,10,10),(253,248+640,17,13),(217,124+640,9,11)]:
        radius=((x-cx)/sx)**2+((y-cy)/sy)**2
        brass = np.maximum(brass,np.exp(-((radius-.84)/.53)**2))
    return dict(head=head,eyes=eyes,iron=iron,leather=belt,mantle=drape,linen=skirt,brass=brass)


def pigment(image, actor):
    source = np.asarray(image,dtype=np.float32)/255
    red, green, blue = np.moveaxis(source,2,0)
    light = source@LUMA
    m = regions(actor)
    pigment_ratio = source / np.maximum(.035,light)[...,None]
    result = source.copy()

    def dye(mask, tint, strength, exposure=1., stain=.42):
        # Underlying dirt, broken fibres and variegated dyes remain in the
        # source chroma. Relative colour keeps painted shadows and highlights.
        tint=np.asarray(tint,dtype=np.float32)
        tint/=tint@LUMA
        local=tint* (1+stain*(pigment_ratio-1))
        value = light[...,None]*exposure*local
        result[:] += np.clip(mask*strength,0,1)[...,None]*(value-result)

    skin = 1-m['eyes']
    for key, mask in m.items():
        if key not in ('eyes','bone','head'): skin *= 1-mask
    # Warm abrasions stay red against a cool mottled pallor. Very dark
    # recesses and the cores of the eyes keep their original black level.
    abrasion = np.clip((red-.54*green-.46*blue-.052)*5.9,0,.87)
    abrasion *= np.clip((.69-light)*2.3,.12,1)
    dye(skin*(1-abrasion),[(.91,1.065,.91),(.99,1.03,.83),(.92,1.05,1.09)][actor-4],.74,1.10,.65)
    dye(skin*abrasion,(1.26,.88,.86),.48,1.03,.91)
    if actor==4:
        dye(m['vest'],(1.35,.75,.83),.92,1.13,.78)
        dye(m['linen'],(.77,1.13,1.03),.76,1.13,.64)
        dye(m['bone'],(1.13,1.05,.80),.82,1.22,.73)
    elif actor==5:
        embroidery=np.clip((red-blue-.065)*6.3,0,.97)*np.clip((light-.24)*5,0,1)
        dye(m['linen'],(1.20,1.02,.79),.70,1.13,.68)
        dye(np.maximum(m['panels'],m['tabard'])*(1-embroidery),(.64,.91,1.42),.91,1.24,.63)
        dye(m['tabard']*embroidery,(1.40,1.13,.53),.93,1.22,.51)
        dye(m['sash'],(1.43,.71,.70),.70,1.11,.78)
    else:
        # The same plate contains dark blue steel, bright worn edges and
        # rough iron oxide. Follow the original rust pixel by pixel.
        rust=np.clip((red-.67*green-.33*blue-.023)*9.8,0,1)
        dye(m['iron']*(1-rust),(.80,1.01,1.21),.89,1.27,.55)
        dye(m['iron']*rust,(1.46,.92,.61),.92,1.19,.77)
        dye(m['linen'],(.99,1.14,.75),.73,1.12,.76)
        dye(m['mantle'],(.75,1.13,.98),.80,1.20,.70)
    dye(m['leather'],(1.27,.90,.71),.86,1.12,.76)
    if 'brass' in m: dye(m['brass'],(1.35,1.13,.64),.92,1.28,.60)
    result = result*(1-m['eyes'][...,None])+source*m['eyes'][...,None]
    return Image.fromarray(np.rint(255*np.clip(result,0,1)).astype(np.uint8))


def finish_gloss(gloss, actor, red, green, blue, detail):
    m = regions(actor)
    def layer(mask, surface):
        nonlocal gloss
        gloss = gloss + mask*(surface-gloss)
    relief=np.clip(detail*2.3+.54,0,1)
    for fabric in ('linen','tabard','vest','panels','mantle'):
        if fabric in m: layer(m[fabric],.095+.14*relief)
    layer(m['leather'],.24+.28*relief)
    if actor==6:
        rust=np.clip((red-.67*green-.33*blue-.045)*6,0,1)
        layer(m['iron'],(.53+.37*relief)*(1-rust)+(.14+.17*relief)*rust)
    if 'brass' in m: layer(m['brass'],.51+.39*relief)
    return gloss


def cohort_masks(data_dir):
    """A 16-pixel grid identifies dyeable cloth and skin on each costume.

    The mesh samples this two-channel mask only once, while its wardrobe
    buffers are created. The renderer needs no additional texture or shader.
    """
    grids = []
    for actor in (4,5,6):
        m = regions(actor)
        fabric = np.zeros_like(m['head'])
        for key in ('linen','vest','panels','tabard','mantle'):
            if key in m: fabric=np.maximum(fabric,m[key])
        protected = np.ones_like(fabric)
        for key in ('brass','iron','leather','bone','sash','head'):
            if key in m: protected*=1-m[key]
        if actor==5:
            albedo = np.asarray(Image.open(data_dir/'actor5.jpg'),dtype=np.float32)/255
            gold = np.clip((albedo[:,:,0]-albedo[:,:,2]-.07)*8,0,1)
            protected *= 1-gold*m['tabard']
        # The lower leg is wrapped linen or leather rather than exposed skin.
        y = np.indices(fabric.shape)[0] % CELL
        skin = protected*(1-fabric)*np.clip((490-y)/115,0,1)
        def pack(values):
            layer=Image.fromarray(np.rint(255*values).astype(np.uint8))
            return (np.asarray(layer.resize((32,80),Image.Resampling.BOX),dtype=np.uint16)*15//255).astype(np.uint8)
        packed=(pack(fabric*protected)<<4) | pack(skin)
        grids.append(base64.b64encode(packed.tobytes()).decode('ascii'))
    return grids
