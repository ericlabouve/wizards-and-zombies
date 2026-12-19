"""Bake the distant belt of cinder cones. North in the game is UE +X.
Encode depth, light and glowing fissures rather than a fixed sky colour.
Run with Blender's Python, independently of the near terrain bake.
"""
from pathlib import Path
import numpy as np
from pyre_fields import write


def bake(out):
    out.mkdir(parents=True,exist_ok=True)
    width,depth,rows=4096,192,512
    angle=np.arange(width,dtype=np.float32)*(2*np.pi/width)
    radial=np.linspace(0,1,depth,dtype=np.float32)[:,None]
    grid=np.arange(width)
    rng=np.random.default_rng(4639)
    def noise(x,y,nx,ny):
        h=rng.random((ny,nx),dtype=np.float32)-.5
        u=x*nx;v=y*ny
        ix=np.floor(u).astype(int);iy=np.floor(v).astype(int)
        u-=ix;v-=iy
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        i,j=ix%nx,iy%ny
        m,n=(i+1)%nx,(j+1)%ny
        return ((1-u)*h[j,i]+u*h[j,m])*(1-v)+((1-u)*h[n,i]+u*h[n,m])*v
    # Bake at twice the vertical resolution. A zero depth sample denotes sky.
    atlas=np.zeros((rows*2,width,3),dtype=np.float32)
    valley=1-.73*np.maximum(0,np.cos(angle+.36))**29
    for layer in range(3):
        x=angle/(2*np.pi)
        bend=noise(x,radial,29,4)+.47*noise(x,radial,85,11)
        warped=x+.005*bend
        amplitude=.25
        ridge=np.zeros((depth,width),dtype=np.float32)
        for k in range(8):
            grain=noise(warped,radial,15<<k,2<<k)
            ridge+=amplitude*(.23-np.abs(grain))
            amplitude*=.54
        # Each layer's cones cover different angles. Relieve the skyline at
        # the sun and preserve the intense light behind the central vent.
        cone=np.zeros_like(angle)
        crease=angle+.029*noise(x,0.,24,1)+.021*noise(x,0.,49,1)+.009*noise(x,0.,85,1)
        for a in np.arange(0,6.26,.41):
            edge=np.abs(np.sin((crease-a-rng.uniform(0,.33))*.5))*2
            span=rng.uniform(.18,.63)
            profile=np.minimum(rng.uniform(.81,1.),np.maximum(0,1.-edge/span)**rng.uniform(.83,1.7))
            cone=np.maximum(cone,rng.uniform(.083,.27)*profile)
        z=(.139+cone+ridge-.52*np.abs(radial-.43-.13*bend))*(1-.24*layer)*valley
        z-=.022*layer+.11*(1-radial)**4
        z=np.clip(z,-.21,.51)
        slope=(np.roll(z,1,axis=1)-np.roll(z,-1,axis=1))*width/(4*np.pi)
        bank=-np.gradient(z,axis=0)*depth
        face=(.26+bank*.71-slope*np.sin(angle+.36)*.83)/np.sqrt(1+slope*slope+bank*bank)
        crest=(np.maximum.accumulate(z[::-1],axis=0)[::-1]-z)
        key=(.14+.34*(face+.43)+.43*np.maximum(0,face)**3)*np.exp(-crest*29)
        key+=.06+.12*np.clip((z-.044)*4,0,1)
        # Glowing seams are sparse. Follow the steepest continuous descent
        # from an exposed crown instead of repeating a single crack decal.
        heat=np.zeros_like(z)
        for a in rng.integers(0,width,size=8):
            l=np.arange(a-134,a+134)%width
            r,c=np.unravel_index(np.argmax(z[:,l]),(depth,len(l)))
            col=l[c]
            for j in range(r,-1,-1):
                if z[j,col]<-.03:break
                for offset,gain in [(0,.87),(-1,.21),(1,.21)]:
                    heat[j,(col+offset)%width]=gain*rng.uniform(.44,1.)
                cols=(col+np.arange(-2,3))%width
                col=cols[np.argmin(z[max(0,j-1),cols]+rng.uniform(0,.0034,len(cols)))]
        px=np.rint((.54-z)*(2*rows)/.66).astype(int)
        for j in range(depth-1,-1,-1):
            top,bottom=px[j],px[max(0,j-1)]
            for dy in range(max(1,int(np.max(bottom-top)))):
                use=(top+dy<2*rows)&(dy<np.maximum(1,bottom-top))
                idx=(top[use]+dy,grid[use])
                atlas[idx+(0,)]=.33+.24*layer-.19*float(radial[j,0])
                atlas[idx+(1,)]=key[j,use]
                atlas[idx+(2,)]=heat[j,use]
    image=(atlas[::2]+atlas[1::2])*.5
    assert np.all(image[0]==0) and np.max(image[1:,:,0])>.72
    assert np.mean(np.abs(image[:,0]-image[:,-1]))<.08
    write(out,'PyreVista',image)


if __name__=='__main__':
    bake(Path(__file__).resolve().parents[2]/'.web-build'/'Pyre')
