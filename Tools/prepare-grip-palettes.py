"""Match the four photographed first-person sleeves to their full-body costumes.

The original palette is retained in a compressed PNG text chunk. Repeated runs
keep every index, edge alpha and source pigment and do not accumulate grading.
"""
import base64
import sys
from pathlib import Path
import numpy as np
from PIL import Image, PngImagePlugin

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from Web.Art.wizard_dyes import cloth_dye, smooth

DATA = ROOT / 'Content/Data'


def tint_grip(wizard):
    path=DATA/f'grip{wizard}.png'
    image=Image.open(path)
    # Full-color reference masters already contain their authored sleeve colors.
    if image.mode != 'P':
        return
    original=image.info.get('Nightward base palette')
    base=base64.b64decode(original) if original else bytes(image.getpalette())
    rgb=np.frombuffer(base,np.uint8).reshape((-1,3)).astype(np.float32)/255.
    rows,cols=np.indices((image.height,image.width),dtype=np.float32)
    x=cols/image.width
    y=rows/image.height
    # Each wizard's cuff enters from a different height, especially Ivara's
    # heavier draped sleeves. Use the original index occurrences so a brown
    # shared by skin and leather stays close to the photographed skin tone.
    cuff=np.where(x<.5,
                  y>[.80,.76,.86,.78][wizard]+x*.47,
                  y>[.76,.74,.84,.76][wizard]+(1-x)*.45)
    skin=((x>.16)&(x<.30)&(y>.46)&(y<.69)) | ((x>.72)&(x<.85)&(y>.48)&(y<.68))
    indices=np.asarray(image)
    area=np.bincount(indices.ravel(),minlength=256).clip(1)
    def share(mask):
        return np.bincount(indices[mask],minlength=256)/area
    cuff_share=smooth(.08,.63,share(cuff))
    prop_share=smooth(.045,.47,share(y<.46))
    protect=1-smooth(.018,.24,share(skin))
    r,g,b=rgb.T.copy()
    light=rgb @ np.array([.23,.65,.12],dtype=np.float32)
    val=rgb.max(axis=1)+.035
    blue=(b-r)/val
    if wizard==0:
        cloth=smooth(.014,.22,blue)
    elif wizard==1:
        cloth=smooth(.11,.35,(r-g)/val)*(1-smooth(.04,.20,(g-b)/val))
    elif wizard==2:
        cloth=smooth(-.17,.018,(g-r)/val)*smooth(-.035,.12,(g-b)/val)
    else:
        cloth=smooth(.025,.22,(b-g)/val)*smooth(-.20,.045,blue)
    dye=cloth_dye(wizard,light)
    rgb+=((light*(1.22-.22*light))[:,None]*dye-rgb)*(.83*cloth*cuff_share*protect)[:,None]
    # Raise engraved fittings and embroidered edges, retaining patina and dark recesses.
    gold=smooth(.02,.24,(r-b)/val)*smooth(.01,.11,(g-b)/val)
    silver=1-smooth(.04,.20,(np.max(rgb,axis=1)-np.min(rgb,axis=1))/val)
    finish=(gold if wizard in (1,2) else np.maximum(gold,silver))*smooth(.19,.59,light)
    rgb+=(rgb*.17+.016)*((np.maximum(prop_share,.65*cuff_share))*finish*protect)[:,None]
    image.putpalette(np.rint(np.clip(rgb,0,1)*255).astype(np.uint8).ravel().tolist())
    info=PngImagePlugin.PngInfo()
    info.add_text('Nightward base palette',base64.b64encode(base).decode('ascii'),zip=True)
    image.save(path,pnginfo=info,dpi=image.info.get('dpi',(72,72)),
               transparency=image.info['transparency'],optimize=True)


if __name__=='__main__':
    for i in range(4):
        tint_grip(i)
