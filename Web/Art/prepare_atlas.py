"""Prepare normalized front/back albedo and silhouette cross-sections for the game rigs."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from wizard_dyes import dye_costume
from undead_sculpt_materials import sculpt_islands
from undead_materials import cohort_masks, pigment

ROOT = Path(__file__).resolve().parent
CELL_W, CELL_H, HEIGHT = 512, 640, 624
STATURE = [2.07, 1.91, 2.01, 1.84, 1.76, 1.70, 1.88]
ARM_END = [.438,.46,.442,.441,.448,.448,.411]
SHOULDER = [.766,.805,.77,.79,.815,.814,.85]
HEM = [.107,.122,.075,.119,.43,.44,.406]
EYE = [.883,.936,.906,.916,.941,.936,.939]

def scaled_view(tile):
    data=np.asarray(tile.convert('RGB')).astype(np.int16)
    r,g,b=data.transpose(2,0,1)
    mask=~((r>g+43)&(b>g+43)&(r+b>235))
    yy,xx=np.where(mask)
    bottom,top=int(yy.max()),int(yy.min())
    high=bottom-top
    cx=tile.width*.5
    width=high*CELL_W/HEIGHT
    bounds=(round(cx-width/2),round(top-8*high/HEIGHT),round(cx+width/2),round(bottom+8*high/HEIGHT))
    # Dilation along a scanline fills texture seams, finger gaps and hutches
    # with nearest garment colours, removing chroma fringing at grazing views.
    valid=np.asarray(Image.fromarray(mask.astype(np.uint8)*255).filter(ImageFilter.MinFilter(5)))>0
    py,px=np.indices(valid.shape,dtype=np.int32)
    limit=4*(tile.width+tile.height)
    ny=np.where(valid,py,limit);nx=np.where(valid,px,limit)
    dist=(ny-py)**2+(nx-px)**2
    # Propagate nearest foreground pixels in both dimensions. This removes
    # chroma-key bleed through texture minification around fabric and hair.
    off=2**int(np.ceil(np.log2(max(tile.size))))
    while off:
        for dy,dx in [(0,-1),(0,1),(-1,0),(1,0),(-1,-1),(-1,1),(1,-1),(1,1)]:
            sy=np.clip(py+dy*off,0,tile.height-1);sx=np.clip(px+dx*off,0,tile.width-1)
            cy=ny[sy,sx];cx2=nx[sy,sx]
            d=(cy-py)**2+(cx2-px)**2; use=d<dist
            ny=np.where(use,cy,ny);nx=np.where(use,cx2,nx);dist=np.minimum(dist,d)
        off//=2
    clean=data[np.clip(ny,0,tile.height-1),np.clip(nx,0,tile.width-1)]
    def crop(picture):
        return picture.crop(bounds).resize((CELL_W,CELL_H),Image.Resampling.LANCZOS)
    image=crop(Image.fromarray(clean.astype(np.uint8)))
    bitmap=np.asarray(crop(Image.fromarray(mask.astype(np.uint8)*255)))>150
    return image,bitmap

def section(bitmap,t,part,s,id):
    row=int(np.clip(round(8+(1-t)*HEIGHT),0,CELL_H-1))
    x=np.flatnonzero(bitmap[row])
    if not len(x):
        return (0.,0.)
    x=(x-CELL_W*.5)/HEIGHT
    if part=='leg':
        x=x[x*s>.005]
        if len(x):
            clusters=np.split(x,np.flatnonzero(np.diff(x)>.012)+1)
            expected=(.082 if id<4 else .132 if id==6 else .096)*s
            x=min(clusters,key=lambda g:abs(g.mean()-expected)-.15*(g.max()-g.min()))
            if id>=4 and t>.28:
                x=x[np.abs(x)<(.232 if id==6 else .145)]
        if len(x):
            # Upper leg muslin continues underneath the wizard's robe.
            if id<4 and t>HEM[id]-.023:
                return tuple(sorted((.046*s,.098*s)))
    elif part=='arm':
        x=x[x*s>0]
        if t<ARM_END[id]+.042:
            upper=int(np.clip(round(8+(1-ARM_END[id]-.044)*HEIGHT),0,CELL_H-1))
            ux=(np.flatnonzero(bitmap[upper])-CELL_W*.5)/HEIGHT
            ux=ux[ux*s>0]
            if len(ux):x=x[x*s>=max(ux*s)-(.079 if id==6 else .039)]
        if len(x):
            extent=max(x*s)
            girth=np.interp(t,[ARM_END[id],ARM_END[id]+.038,.57,.66,SHOULDER[id]-.043,SHOULDER[id]],[.010,.032,.037,.049,.068,.048])
            if id==6:girth*=1.6
            edge=extent-girth
            x=x[x*s>=edge]
            # Separate fingers from hanging coat when the fingers have a clear gap.
            sx=np.sort(x*s); breaks=np.flatnonzero(np.diff(sx)>.013)
            if len(breaks) and sx[-1]-sx[breaks[-1]+1]>.009:x=x[x*s>=sx[breaks[-1]+1]]
    elif part=='trunk':
        if .31<t<SHOULDER[id]:
            clusters=np.split(x,np.flatnonzero(np.diff(x)>.010)+1)
            x=min(clusters,key=lambda g:abs(g.mean())-.18*(g.max()-g.min()))
        if id==0 and .78<t<.925:
            lim=np.interp(t,[.78,.835,.89,.925],[.073,.067,.058,.062])
            x=x[np.abs(x)<lim]
        if ARM_END[id]-.008<=t<SHOULDER[id]:
            for side in [-1,1]:
                lo,hi=section(bitmap,t,'arm',side,id)
                cut=min(abs(lo),abs(hi))+.009
                if cut>.045:x=x[x*side<=cut]
        if id==2 and t>.935:x=x[np.abs(x)<(.05-(t-.935)*.55)]
        if id==6 and t>.894:x=x[np.abs(x+.013)<.071]
    if not len(x):return (0.,0.)
    return float(x.min()),float(x.max())

def shape(front,back,id,part,s,tmin,tmax,count):
    rows=[]
    for t in np.linspace(tmin,tmax,count):
        l,r=section(front,t,part,s,id)
        bl,br=section(back,t,part,-s,id)
        rows.append([float(a) for a in [t,l,r,bl,br]])
    for begin in [1,3]:
        good=[i for i,row in enumerate(rows) if row[begin+1]-row[begin]>.0025]
        if not good:raise ValueError(f'Empty limb {id} {part}{s}')
        # A fingertip or boot may terminate at different heights on the two views.
        # Collapse to its immediate neighbour, retaining the correct lateral position.
        for i,row in enumerate(rows):
            if i in good:continue
            other=rows[min(good,key=lambda j:abs(j-i))]
            center=.5*(other[begin]+other[begin+1])
            row[begin]=center-.0015;row[begin+1]=center+.0015
    if len(rows)>6:
        arr=np.asarray(rows)
        for i in range(1,5):
            arr[:,i]=np.convolve(np.pad(arr[:,i],(2,2),mode="edge"),[.09,.18,.46,.18,.09],mode="valid")
        rows=np.round(arr,5).tolist()
    return rows

def main():
    scans=[Image.open(ROOT/'Source'/name) for name in ['wizards.jpg','undead.jpg']]
    profiles=[]
    data_dir=ROOT.parents[1]/'Content'/'Data'
    data_dir.mkdir(parents=True,exist_ok=True)
    for id in range(7):
        cols=4 if id<4 else 3; k=id if id<4 else id-4
        source=scans[id>=4]; w,h=source.size
        views=[]
        for y in [0,1]:
            tile=source.crop((round(k*w/cols),round(y*h/2),round((k+1)*w/cols),round((y+1)*h/2)))
            views.append(scaled_view(tile))
        atlas=Image.new('RGB',(CELL_W,CELL_H*2))
        for row,(image,_) in enumerate(views):atlas.paste(image,(0,CELL_H*row))
        if 4 <= id <= 6:
            atlas=pigment(atlas,id)
        atlas.paste('white',(0,0,18,18))
        if id < 4:
            atlas = dye_costume(id, atlas)

        front,back=views[0][1],views[1][1]
        record={'h':STATURE[id],'hem':HEM[id],'shoulder':SHOULDER[id],'eye':EYE[id]}
        top=.951 if id==2 else .998
        record['trunk']=shape(front,back,id,'trunk',1,HEM[id],top,95 if id<4 else 62)
        for s in [-1,1]:
            record['arm'+str(s)]=shape(front,back,id,'arm',s,ARM_END[id],SHOULDER[id],34)
            record['leg'+str(s)]=shape(front,back,id,'leg',s,.004,HEM[id]+.054,26)
        if id>=4: atlas=sculpt_islands(atlas,id,record)
        atlas.save(data_dir/f'actor{id}.jpg',quality=92,subsampling=0,optimize=True)
        profiles.append(record)
    (ROOT/'undead-dyes.json').write_text(json.dumps(cohort_masks(data_dir),separators=(',',':')))
    (ROOT/'profiles.json').write_text(json.dumps(profiles,separators=(',',':')))
if __name__=='__main__':
    main()
