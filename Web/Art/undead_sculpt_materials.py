"""Material islands for the sculpted undead, in unused borders of the two-view atlas."""
from pathlib import Path
import numpy as np
from PIL import Image
from functools import lru_cache
ART=Path(__file__).resolve().parent
# Rectangles have a four-texel inset, retained during mip filtering.
LEFT_HEAD=(400,8,96,96); RIGHT_HEAD=(8,24,96,96)
LEFT_BODY=(400,380,92,232); RIGHT_BODY=(8,1020,92,232)
IRON=(8,380,100,100); LEATHER=(8,484,92,92); SKIN=(8,580,86,92); CLOTH=(400,616,96,96); BONE=(108,8,55,56)

LIMB_ISLANDS=[(448,108),(8,124),(468,240),(232,504),(8,676),(444,716),(468,988),(392,1020)]
@lru_cache(maxsize=6)
def tile(name,size):
    with Image.open(ART/name) as img:
        return np.asarray(img.convert('RGB').resize(size,Image.Resampling.LANCZOS),dtype=np.float32)/255.

def smooth(v):
    t=np.clip(v,0,1);return t*t*(3-2*t)

# At each facial landmark the interval lies inside the photographed silhouette.
# Coordinates are expressed on the 960 × 640 side reference.
HEAD_PROFILE=[
    [(39,126,143),(65,83,179),(103,75,198),(116,78,198),(153,74,193),(209,73,167),(242,111,165)],
    [(40,421,445),(64,377,466),(95,361,481),(111,364,486),(150,356,474),(204,361,449),(234,398,453)],
    [(10,740,771),(37,687,808),(78,671,818),(96,675,823),(145,668,816),(210,683,783),(239,744,818)],
]
FLANK_PROFILE=[
    [(146,127,172),(209,109,167),(235,133,180),(261,146,201),(299,132,205),(370,124,211),(462,104,207),(570,89,208),(616,84,207)],
    [(141,425,461),(202,398,446),(230,427,463),(252,441,483),(298,434,509),(370,411,493),(458,402,490),(567,386,479),(615,384,471)],
    [(138,744,793),(208,739,806),(234,748,839),(259,750,876),(300,741,897),(364,713,843),(454,695,819),(549,688,809),(612,683,795)],
]
def project_profile(actor,head,t,u,relief):
    eye=1-([45.5,49,45][actor-4]-8)/624
    if head:
        q=np.array([1.003,.978,eye+.009,eye,eye-.031,eye-.061,.868])[::-1]
        chart=HEAD_PROFILE[actor-4][::-1]
    else:
        q=np.array([.932,.899,.866,.830,.784,.720,.641,.565,.465])[::-1]
        chart=FLANK_PROFILE[actor-4][::-1]
    chart=np.asarray(chart)
    y,x0,x1=[np.interp(t,q,chart[:,i]) for i in range(3)]
    ix=np.rint(x0+(x1-x0)*u).astype(int)
    iy=np.rint(y).astype(int)
    surface=tile('Source/undead-profiles.jpg',(960,640))
    rgb=surface[iy,ix]
    if relief:
        luma=surface@np.array([.213,.715,.072])
        dx=luma[iy,np.clip(ix+1,0,959)]-luma[iy,np.clip(ix-1,0,959)]
        dy=luma[np.clip(iy+1,0,639),ix]-luma[np.clip(iy-1,0,639),ix]
        return np.stack((.5-.67*dx,.5+.65*dy,np.clip(.17+rgb.mean(2)*.14,.13,.36)),axis=2)
    return rgb

def sculpt_islands(image,actor,profile,relief=False):
    src=np.asarray(image.convert('RGB').resize((512,1280)),dtype=np.float32)/255
    out=image.copy(); w,h=out.size
    def save(rect,values):
        x,y,iw,ih=rect
        patch=Image.fromarray(np.uint8(np.clip(values,0,1)*255+.5))
        patch=patch.resize((round(iw*w/512),round(ih*h/1280)),Image.Resampling.LANCZOS)
        out.paste(patch,(round(x*w/512),round(y*h/1280)))
    rows=np.asarray(profile['trunk'])
    for side,head,rect in [(-1,True,LEFT_HEAD),(1,True,RIGHT_HEAD),(-1,False,LEFT_BODY),(1,False,RIGHT_BODY)]:
        _,_,iw,ih=rect
        uy,ux=np.indices((ih,iw),dtype=np.float32)
        u=np.clip((ux-4)/(iw-9),0,1);v=np.clip((uy-4)/(ih-9),0,1)
        lo,hi=(.868,1.003) if head else (.405,.932)
        t=hi-(hi-lo)*v; yy=np.clip(np.rint(8+(1-t)*624).astype(int),0,639)
        a=.92+u*(np.pi-1.84)
        q=.5+side*.50*np.sin(a)
        # The shallow oblique views meet in profile. Use real, inboard
        # temple/underarm pixels, with a soft correspondence between views.
        q=.5+(q-.5)*(1-.23*(np.maximum(0,np.sin(np.pi*u))**.95))
        front=[np.interp(t,rows[:,0],rows[:,k]) for k in (1,2)]
        rear=[np.interp(t,rows[:,0],rows[:,k]) for k in (4,3)]
        fx=np.clip(np.rint(256+624*(front[0]*(1-q)+front[1]*q)).astype(int),0,511)
        bx=np.clip(np.rint(256+624*(rear[0]*(1-q)+rear[1]*q)).astype(int),0,511)
        factor=smooth((u-.18)/.65)[:,:,None]
        result=src[yy,fx]*(1-factor)+src[yy+640,bx]*factor
        detail=project_profile(actor,head,t,u,relief)
        # The side photograph carries the ears, temporal bones and the lateral
        # costume weave. Keep exact endpoint colors and the original crown.
        blend=smooth((u-.015)/.22)*smooth((.985-u)/.22)
        if head: blend*=smooth((1.001-t)/.014)
        else: blend*=smooth((t-.475)/.096)
        if not relief:
            # Match the photographic exposure, while retaining skin pores,
            # cloth fibres and the varied local hue inside each island.
            ratio=np.clip((.045+np.mean(result[3:-3,5:-5],axis=(0,1)))/(.045+np.mean(detail[3:-3,5:-5],axis=(0,1))),.70,1.22)
            detail=detail*ratio
        result=result*(1-blend[:,:,None])+detail*blend[:,:,None]
        save(rect,result)
    for slot,(x0,y0) in enumerate(LIMB_ISLANDS):
        part=['arm-1','arm1','leg-1','leg1'][slot//2];side=1 if slot%2 else -1
        iw,ih=36,128;yy,xx=np.indices((ih,iw),dtype=np.float32)
        u=np.clip((xx-4)/(iw-9),0,1);v=np.clip((yy-4)/(ih-9),0,1)
        rows=np.asarray(profile[part]);t=rows[-1,0]+(rows[0,0]-rows[-1,0])*v
        y=np.clip(np.rint(8+(1-t)*624).astype(int),0,639)
        q=.5+side*.5*np.sin(.92+u*(np.pi-1.84))
        front=[np.interp(t,rows[:,0],rows[:,k]) for k in (1,2)]
        rear=[np.interp(t,rows[:,0],rows[:,k]) for k in (4,3)]
        def read(r,percent,offset):
            ix=np.clip(np.rint(256+624*(r[0]*(1-percent)+r[1]*percent)).astype(int),0,511)
            return src[y+offset,ix]
        visibility=smooth((u-.015)/.26)*smooth((.985-u)/.26)
        rearward=smooth((u-.20)/.60)[:,:,None]
        edge=read(front,q,0)*(1-rearward)+read(rear,q,640)*rearward
        # Anatomical side detail comes from an interior strip of the photographed
        # limb, matching the original pose and equipment at shoulder and knee.
        material=read(front,.21+.58*(u if side>0 else 1-u),0)
        if part.startswith('arm') and not relief:
            ref=tile('Source/undead-profiles.jpg',(960,640))
            a,b,c=[(183,205,227),(477,490,506),(810,850,893)][actor-4]
            px=(a+(b-a)*v+(c-b)*(u-.45)).astype(int)
            py=(310+v*295).astype(int)
            muscle=ref[py,px]
            adjust=np.clip((.045+material.mean(axis=(0,1)))/(.045+muscle.mean(axis=(0,1))),.65,1.24)
            material=material*.24+muscle*adjust*.76
        save((x0,y0,iw,ih),edge*(1-visibility[:,:,None])+material*visibility[:,:,None])
    for label,rect in [('iron',IRON),('leather',LEATHER),('skin',SKIN),('cloth',CLOTH),('bone',BONE)]:
        _,_,iw,ih=rect;y,x=np.indices((ih,iw),dtype=np.float32)
        scan=tile('rusty-iron.jpg',(iw,ih));normal=tile('rusty-iron-normal.jpg',(iw,ih))
        rng=np.random.default_rng(718+actor)
        grain=rng.normal(0,1,(ih,iw)).astype('f')
        pitting=scan.mean(2);oxide=smooth((scan[:,:,0]-scan[:,:,2]-.038)/.29)
        if label=='iron':
            exposed=np.array([.46,.50,.49]);rust=np.array([.43,.23,.13])
            shade=.68+.61*pitting+.041*grain
            rgb=(exposed*(1-oxide[:,:,None])+rust*oxide[:,:,None])*shade[:,:,None]
            # The gouged gunmetal on the profile reference supplies the
            # large-scale wear; measured iron grain supplies the micro relief.
            reference=tile('Source/undead-profiles.jpg',(960,640))
            xx=(804+76*x/iw+13*np.cos(y/ih*2)).astype(int)
            yy=(249+43*y/ih-20*x/iw).astype(int)
            forged=reference[yy,xx]
            rgb=.20*rgb+.80*forged
            gloss=.67-.41*oxide+.06*(pitting-.5)
        elif label=='cloth':
            ink=[(.52,.13,.10),(.12,.24,.42),(.24,.33,.23)][actor-4]
            weave=.055*np.cos(x*np.pi*.8)*np.cos(y*np.pi*.52)
            shade=np.clip(.79+.33*pitting+weave+.021*grain,.34,1.22)
            rgb=np.array(ink)*shade[:,:,None];gloss=.12+.03*pitting
            if actor==5:
                reference=tile('Source/undead-profiles.jpg',(960,640))
                yy=(258+35*y/(ih-1)+11*np.sin(x/iw*2.2)).astype(int)
                xx=(451+66*x/(iw-1)).astype(int)
                rgb=rgb*.20+reference[yy,xx]*.82
                thread=np.exp(-((np.minimum(y,ih-y)-7)/.8)**2)*(.55+.45*np.cos(x*.60))
                rgb+=np.array([.24,.16,.06])*thread[:,:,None]
        elif label=='leather':
            # Puckered stitch channels, edge abrasion and the pores under wax.
            edge=np.minimum(y,ih-1-y);seam=np.exp(-((edge-7)/1.4)**2)
            pricks=seam*(.63+.37*np.cos(x*.85))
            shade=.71+.49*pitting+.032*grain-.35*pricks
            rgb=np.array([.42,.255,.16])*shade[:,:,None]
            gloss=.22+.19*pitting+.12*seam
        else:
            if label=='skin':
                tone=[(.48,.45,.34),(.52,.42,.37),(.46,.395,.385)][actor-4]
                shade=.68+.42*pitting+.025*grain
                rgb=np.array(tone)*shade[:,:,None]
                rgb[:,:,0]+=.045*oxide;gloss=.16+.16*pitting
                reference=tile('Source/undead-profiles.jpg',(960,640))
                qx,qy,wide,high=[(195,385,26,88),(478,361,25,82),(837,367,44,88)][actor-4]
                ix=(qx+wide*x/iw+4*np.sin(y/ih*2.5)).astype(int)
                iy=(qy+high*y/ih).astype(int)
                flesh=reference[iy,ix]
                rgb=.22*rgb+.78*flesh*.98
            else:
                shade=.74+.43*pitting+.023*grain
                rgb=np.array([.66,.625,.54])*shade[:,:,None];gloss=.25+.16*pitting
        if relief:
            packed=normal.copy();packed[:,:,:2]=.5+(packed[:,:,:2]-.5)*(.86 if label=='iron' else .46)
            packed[:,:,2]=gloss;save(rect,packed)
        else:save(rect,rgb)
    return out
