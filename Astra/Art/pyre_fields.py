"""Bake the two-component route and temperature field for Mount Pyre.
World-space origins and pass splines match Web/mountPyre.js. The arrays
are linear simulation coordinates, so no sRGB transform belongs in them.
"""
from math import sin,cos,tau
from pathlib import Path
import struct
from random import Random
import numpy as np

def write(folder,name,rgb):
    height,width,_=rgb.shape
    data=np.rint(np.clip(rgb,0,1)*255).astype(np.uint8)
    header=struct.pack('<3BHHBHHHHBB',0,0,2,0,0,0,0,0,width,height,24,32)
    (folder/(name+'.tga')).write_bytes(header+data[:,:,::-1].tobytes())

def bake(folder):
    folder.mkdir(parents=True,exist_ok=True)
    rand=Random(873391).random
    n=256
    value=np.zeros((n,n),dtype='f4')
    k=4
    strength=.54
    # Periodic all the way to the finest octave, for continuous animated
    # distortion in the molten pool and the five falls.
    while k<=n:
        f=np.array([rand()-.5 for _ in range(k*k)]).reshape((k,k))
        x=np.arange(n)*k/n
        i=x.astype(int)
        a=x-i
        a=a*a*(3-2*a)
        def smooth(z):
            return z[:,i]*(1-a)+z[:,(i+1)%k]*a
        value+=strength*smooth(smooth(f).T).T
        k*=2
        strength*=.63
    write(folder,'PyreNoise',np.stack([value+.5,np.roll(value,37,axis=1)+.5,value.T+.5],axis=2))

    side=2048
    atlas=np.zeros((side,side,3),dtype='f4')
    def stroke(x,z,u,v,r,channel):
        size=side/80
        x=(x+40)*size;u=(u+40)*size
        z=(z+40)*size;v=(v+40)*size
        r*=size
        pad=r*(3.52 if channel==0 else 1.29)
        l=max(0,int(min(x,u)-pad));h=min(side,int(max(x,u)+pad)+1)
        b=max(0,int(min(z,v)-pad));t=min(side,int(max(z,v)+pad)+1)
        if t<=b or h<=l:return
        yy,xx=np.ogrid[b:t,l:h]
        xx=xx-x+.5;yy=yy-z+.5
        dx=u-x;dz=v-z
        a=np.clip((xx*dx+yy*dz)/max(.000001,dx*dx+dz*dz),0,1)
        d=np.sqrt((xx-a*dx)**2+(yy-a*dz)**2)/r
        if channel==0:
            val=np.interp(d,[0,.19,.37,.5,.585,.8,1.25,2,3.5],[1,1,.88,.74,.41,.27,.17,.094,0])
        else:
            val=np.interp(d,[0,.5,.7,.85,.975,1.1,1.25],[1,1,.798,.58,.337,.17,0])
        region=atlas[b:t,l:h,channel]
        np.maximum(region,val,out=region)
    def crack(x,z,angle,length,width,depth,drift=0):
        d=0
        while d<length:
            step=.25+rand()*.54
            a=angle+drift*d/length+(rand()-.5)*1.48
            u=x+sin(a)*step
            v=z+cos(a)*step
            stroke(x,z,u,v,width,0)
            x,z=u,v
            d+=step
            if depth and rand()<.16:
                crack(x,z,a+(.89 if rand()>.5 else -.92),min(length*.35,5),width*(.19+rand()*.32),depth-1)
    for j in range(13):
        a=(j+rand()*.66)*tau/13
        crack(0,-2,a,7+rand()*12,.24+rand()*.65,2,(rand()-.5)*.96)
    for j in range(8):
        a=j*tau/8
        r=6.2+rand()
        crack(r*sin(a),-2+r*cos(a),a+1.57,5.3,.19+rand()*.37,1,.86)
    for s in (-1,1):
        crack(s*6,38,tau/2,16,.35,2)
        crack(s*25,37,tau/2,31,.58,2,-s*.22)
        crack(s*18,-39,.14*s,30,.73,2,-.33*s)
        crack(s*39,-9,-s*1.57,27,.62,2)
        crack(s*39,18,-s*1.2,21,.36,2)

    def route(x,z,*segments):
        for x1,z1,x2,z2,x3,z3 in segments:
            x0,z0=x,z
            for j in range(1,24):
                a=j/23
                b=1-a
                u=b*b*b*x0+3*a*b*b*x1+3*a*a*b*x2+a*a*a*x3
                v=b*b*b*z0+3*a*b*b*z1+3*a*a*b*z2+a*a*a*z3
                stroke(x,z,u,v,2,1)
                x,z=u,v
    route(-1,37,(3,31,-2.8,29,0,23),(2,19,-2,15,0,10),(0,9,0,7,0,6))
    route(0,17,(-8,15,-16,19,-22,17),(-27,15,-24,7,-24,-2),(-24,-10,-27,-23,-18,-25),
          (-9,-27,-2,-27,5,-25),(16,-21,23,-27,24,-14),(24,-3,23,-1,27,6),(34,22,10,15,0,17))
    for x,z,p,q in [(-24,4,-8,4),(-24,-8,-8,-8),(24,-2,8,-2),(0,-26,0,-10)]:
        route(x,z,(x*.66+p*.34+1,z*.66+q*.34-1,x*.34+p*.66-1,z*.34+q*.66+1,p,q))
    for x,z in [(0,23),(0,10),(0,-14),(-24,-14),(24,-14),(-12,4),(-12,-8),(12,-2),(-12,17),(12,17),(-24,-2)]:
        j,i=int((z+40)*side/80),int((x+40)*side/80)
        assert atlas[j-25:j+25,i-25:i+25,1].max()>.35,(x,z)
    write(folder,'PyreRoutes',atlas)
