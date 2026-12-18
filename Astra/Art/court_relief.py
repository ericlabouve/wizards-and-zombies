"""Joint-local relief for the drowned court.

Positions in the original bind frame: X across, Y up, +Z toward the player.
All inserts travel on an existing bone (including the returning anatomy).
Low-sided sweeps use transported frames, so a twisting fin keeps a thin edge.
"""
from math import sin, cos, tau
from mathutils import Vector as V
import numpy as np

BRASS = (.76,.35,.085)
GILT = (1,.69,.29)
SILVER = (.49,.74,.97)
BONE = (.77,.58,.37)
MINT = (.2,.94,.81)
PEARL = (.85,.97,1.)
SEAL = (.105,.028,.032)
OXIDE = (.029,.17,.19)
TORN = (.36,.035,.043)
NIGHT = (.028,.033,.065)
UP = V((0,1,0))
FRONT = V((0,0,1))


class Relief:
    def __init__(self, raw, risen):
        self.raw = raw
        self.dead = risen
        self.verts, self.colors, self.faces = [], [], []

    def nearest(self, target, kinds=None):
        p = self.raw
        if kinds:
            p = p[np.isin(p[:,5], kinds)]
        p = p[:,:3]
        return V(p[np.argmin(((p-target)**2).sum(axis=1))])

    def sweep(self, path, radii, palette, sides=5, aspect=1):
        pts = [V(v) for v in path]
        base = len(self.verts)
        axis = None
        for i,p in enumerate(pts):
            along = pts[min(i+1,len(pts)-1)] - pts[max(0,i-1)]
            if along.length < 1e-5:
                raise ValueError('Collapsed relief path')
            along.normalize()
            if axis is None or abs(axis.dot(along)) > .997:
                axis = FRONT if abs(along.z)<.92 else UP
            axis = (axis - along * axis.dot(along)).normalized()
            across = along.cross(axis)
            k = len(self.verts)
            radius = radii[i]
            for j in range(sides):
                a = tau*j/sides
                x,y,z = p + (axis*(aspect*cos(a)) + across*sin(a))*radius
                # Reversing Y and Z here also reverses triangle winding.
                self.verts.append((x,z,y))
                self.colors.append(tuple(c*(.83+.17*cos(a-.63)) for c in palette[i]))
                if i:
                    a0,a1 = k+j,k+(j+1)%sides
                    self.faces.extend(((a0-sides,a0,a1),(a1,a1-sides,a0-sides)))
        self.faces.extend([tuple(range(base,base+sides)),tuple(reversed(range(k,k+sides)))])

    def bead(self, p, r, color, long=UP):
        self.sweep([p-long*r,p,p+long*r], [.07*r,r,.07*r], [OXIDE,color,PEARL], 6)

    def ring(self, origin, radius, width, color, count=56):
        pts=[origin+V((sin(tau*i/count),cos(tau*i/count),0))*radius for i in range(count+1)]
        self.sweep(pts,[width]*len(pts),[color]*len(pts))

    def rag(self, root, length, dx, phase):
        # Streamers below a snapped edge. Do not bridge adjacent moving parts.
        path=[root+V((dx*t+.07*sin(t*8+phase)*t,-length*t,-.34*t*t)) for t in (0,.19,.39,.71,1)]
        self.sweep(path,[.029,.061,.036,.028,.002],
                   [SEAL,TORN,SEAL,TORN,SEAL] if self.dead else [BRASS,NIGHT,OXIDE,NIGHT,BRASS],4,.33)

    def prior(self):
        # Embossed flutes arch around the sloping bell. Chipped rays on the return.
        for i in range(16):
            angle = tau*i/16
            def rim(r,h):
                return V((-.065*(h-3.15)+sin(angle)*r,h,.18+cos(angle)*r))
            root = rim(.8,3.16)
            if self.dead and i%3==0:
                self.rag(root,.36+.08*cos(angle),.2*sin(angle),i)
                continue
            self.sweep([root,rim(.765,3.41),rim(.675,3.71),rim(.45,3.99),rim(.18,4.13)],
                       [.014,.038,.022,.03,.015],[GILT,BRASS,OXIDE,BRASS,GILT],6)
            self.bead(rim(.78,3.39),.067, MINT if self.dead else GILT)
            if i%2==0:
                self.sweep([rim(.61,3.77),rim(.64,3.88),rim(.77,4.09 if not self.dead else 3.96)],
                           [.079,.058,.003],[OXIDE,BONE if self.dead else BRASS,GILT],5)
        for i in range(9):
            p = self.nearest((1.35*cos(i*2.4),2.05+.32*sin(i*2.4),1.5))
            self.rag(p,1.1+.16*sin(i),p.x*.43,i)

    def wing(self, who, side):
        # Sirocco has tendrils, Sun has sharp vanes, Moon folds into a sickle.
        tip = {2:MINT,4:(1,.56,.12),7:SILVER}[who]
        if self.dead: tip = BONE
        for i in range(13):
            t = i/12
            p = self.nearest((side*(1.46+3.13*t),0,1.73-1.78*t*t),[2,3,11,14])
            span = .79+.43*sin(t*3.86+.7)
            if self.dead and i%3==1:
                self.rag(p,.54+.34*t,side*.2,i)
                continue
            if who==2:
                # Each curled filament ends in a nacreous lens.
                path = [p+V((side*u*(.43+.28*t),-.38*u-.53*sin(u*2.78)*span,
                             .29*sin(u*4)-u*u*.54)) for u in (0,.19,.37,.6,.8,1)]
                self.sweep(path,[.043,.073,.044,.025,.018,.009],
                           [OXIDE,tip,SILVER,OXIDE,tip,tip],5,.61)
                self.bead(path[-1],.04,tip)
            elif who==4:
                path=[p+V((side*u*(.29+.76*t),-u*span,.07*sin(u*4)-.31*u*u)) for u in (0,.21,.42,1)]
                self.sweep(path,[.037,.109,.076,.004],[SEAL,BRASS,tip,GILT],5,.5)
            else:
                path=[p+V((side*u*u*(.61+.58*t),-.87*sin(u*2.24)*span,.19*u)) for u in (0,.23,.54,.8,1)]
                self.sweep(path,[.041,.089,.098,.072,.003],[NIGHT,(.13,.2,.51),tip,SILVER,PEARL],5,.42)

    def hart(self):
        # Dew under the branching glass crown, leaving its negative spaces open.
        for side in (-1,1):
            for i in range(9):
                p = self.nearest((side*(1.2+i*.45),3.59+.44*sin(i*1.4),2.6),[2])
                length = .39+.42*(.5+.5*cos(i*2.43))
                if self.dead and i%2:
                    self.rag(p,length,.19*side,i)
                    continue
                path = [p+V((side*t*.14,-length*t,-t*t*.17)) for t in (0,.36,.67,1)]
                self.sweep(path,[.037,.018,.085,.003],[OXIDE,BRASS,BONE if self.dead else MINT,SILVER],5)
            for i in range(5):
                p = self.nearest((side*(.35+.16*i),4.65+.1*i,2.18),[2])
                self.sweep([p,p+UP*.24,p+UP*(.61-.068*i)+V((.25*side,0,.07))],
                           [.09,.072,.003],[OXIDE,BONE if self.dead else SILVER,MINT],5)

    def dial(self, keeper):
        c = V((0,3.365,-.699 if self.dead else -.185)) if keeper else V((0,3.46 if self.dead else 3.525,-.525))
        radius = 2.89 if keeper else 1.135
        metal = BONE if self.dead else GILT
        self.ring(c,radius,.022,BRASS,84)
        for i in range(60 if keeper else 36):
            a = tau*i/(60 if keeper else 36)
            direction = V((sin(a),cos(a),0))
            pos = c+direction*radius
            major = i%(5 if keeper else 3)==0
            if self.dead and i%7==2:
                self.rag(pos,.43,.1,i)
            elif major:
                length = (.39 if keeper else .23)*(.46 if self.dead and i%2 else 1)
                side = V((cos(a),-sin(a),0))
                for sign in (-1,1):
                    self.sweep([pos-direction*.13,pos+side*sign*.081,pos+direction*length],
                               [.027,.034,.009],[OXIDE,metal,BRASS],5)
                self.bead(pos+FRONT*.045,.076 if keeper else .054,MINT if keeper else GILT)
            else:
                self.sweep([pos-direction*.093,pos,pos+direction*.052],[.007,.021,.013],
                           [BRASS,metal,BRASS],4)

    def shell(self):
        # Trace gold seams on the actual enamel. Scallop the outer lip.
        for side in (-1,1):
            for i in range(5):
                p = self.nearest((side*(.48+.21*i),1.64+.18*i,1),[2])
                if self.dead and i%2:
                    self.rag(p,.56,side*.16,i)
                    continue
                self.sweep([p,p+V((side*.15,.13,.1)),p+V((side*.22,.37,.12))],
                           [.103,.071,.005],[NIGHT,BONE if self.dead else BRASS,GILT],6)
            for i in range(4):
                path=[]
                for k in range(10):
                    p = self.nearest((side*(.37+i*.26+.1*sin(k*1.75+i)),2.76-.17*k,.51),[2])
                    if not path or (path[-1]-p).length>.035:
                        if len(path)>1 and (path[-2]-p).length<.035: continue
                        path.append(p)
                if len(path)>1:
                    self.sweep(path,[.024]*len(path),[GILT if not self.dead else TORN]*len(path),4)
                self.bead(path[-1],.069,MINT if self.dead else GILT)

    def eyes(self):
        # A real iris in the side of the obsidian cup. The amber/teal ring
        # faces slightly forward to flash when the predator turns to bite.
        for side in (-1,1):
            normal = V((side,.08,.44)).normalized()
            axis = normal.cross(UP).normalized()
            field = self.raw[(self.raw[:,5]==5)&(self.raw[:,0]*side>0),:3]
            center = V(field.mean(axis=0)) + normal*.173
            iris = MINT if self.dead else (1,.47,.042)
            for j in range(16):
                def edge(t):
                    a = tau*t/16
                    return axis*cos(a)*.103 + UP*sin(a)*.116
                self.sweep([center+edge(j),center+edge(j+.5),center+edge(j+1)],
                           [.016,.021,.016],[BRASS,iris,iris],4)
            self.bead(center+UP*.049+axis*.037,.028,PEARL)

    def gill(self, side):
        # Fine coral secondary filaments riding the four fan bones.
        for i in range(7):
            p = self.nearest((side*(.51+.13*i),2.24,-.28-.26*i))
            d = V((side*(.27+.08*sin(i)),.27-.042*i,-.55+.06*cos(i)))
            if self.dead and i%2: d*=.45
            self.sweep([p,p+d*.32+UP*.049,p+d*.7+UP*.04,p+d],
                       [.041,.038,.029,.002],[SEAL,TORN,(1,.25,.17) if not self.dead else BONE,GILT],5,.5)

    def chart(self):
        # Each star is seated on the flank, with a mariner's rose at the eye.
        for side in (-1,1):
            for i in range(16):
                p = self.nearest((3.3*side,1.12+.64*sin(i*.66),i*.56-.94),[1])
                self.bead(p,.112 if i%3==1 else .064,GILT if i%3==1 else MINT)
                if i:
                    self.sweep([prev,p],[.024,.024],[MINT,SILVER],4)
                prev = p
            center = self.nearest((3.3*side,1.21,4.3),[1])
            for i in range(12):
                a=tau*i/12
                v=V((0,cos(a),sin(a)))
                end = self.nearest(center+v*(1.09 if i%3==0 else .69),[1])
                self.sweep([center,center.lerp(end,.42)+V((side*.08,0,0)),end],
                           [.061,.113,.02],[GILT,MINT,SILVER],5,.38)
            self.bead(center,.21,GILT)


def embellish(ident, risen, bone, lit, raw, vertices, faces, colors):
    if lit: return vertices, faces, colors
    sculpt=Relief(raw,risen)
    if ident==1 and bone==1: sculpt.prior()
    elif ident in (2,4,7) and bone in (1,2): sculpt.wing(ident, -1 if bone==1 else 1)
    elif ident==3 and bone==3: sculpt.hart()
    elif ident==5:
        if bone==3: sculpt.dial(False)
        if bone in (38,50,62,74,86,98):
            side=-1 if bone<74 else 1
            for i in range(5):
                # Prefer the knuckle over the tip of a loose thread.
                height = np.percentile(raw[:,1],88)
                p=sculpt.nearest((side*(2.51+.12*i),height,.87))
                sculpt.rag(p,.33+.19*cos(i*2.8),.13*side,i)
    elif ident==6:
        if bone==(43 if risen else 41): sculpt.dial(True)
        if bone==119:
            for i in range(8):
                p=sculpt.nearest((-2.35-.2*i,2.32,1.78-.26*i),[7])
                sculpt.sweep([p,p+UP*.14,p+V((-.19,.37-.02*i,-.24))],
                             [.081,.072,.005],[NIGHT,MINT,PEARL])
    elif ident==8 and bone==2: sculpt.shell()
    elif ident==9 and bone==0: sculpt.eyes()
    elif ident==9 and bone in (27,31,35,39): sculpt.gill(-1 if bone<35 else 1)
    elif ident==10 and bone==0: sculpt.chart()
    if not sculpt.verts: return vertices,faces,colors
    n=len(vertices)
    return (vertices+sculpt.verts,faces+[tuple(n+j for j in f) for f in sculpt.faces],
            np.vstack((colors,sculpt.colors)))
