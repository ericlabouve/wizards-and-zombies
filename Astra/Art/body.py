"""School-specific tailoring in the rest pose. Units in metres.

Change the cut of the underlayer, trim and overcoat together. The hand,
head and boot assemblies, foot contacts and wand sockets stay independent.
"""
import numpy as np

# Height relative to the hip pivot, breadth, depth. The profiles follow
# each belt and shoulder seam, rather than scaling an entire character.
fits = (
    # Elara: fitted high waist, long A-line star silk.
    ((-.86,.98,.97),(-.64,.93,.91),(-.36,.81,.81),(-.13,.79,.77),
     (.04,.75,.70),(.14,.625,.60),(.20,.63,.61),(.29,.69,.64),
     (.395,.76,.72),(.49,.80,.70),(.59,.81,.69),(.675,.80,.76),(.72,1,1)),
    # Orren: broad mantle over a square, worn leather jerkin.
    ((-.71,.99,.99),(-.32,.93,.93),(-.06,.94,.90),(.13,.90,.80),
     (.21,.90,.82),(.44,.98,.96),(.59,1.015,.99),(.71,1,1)),
    # Ivara: archer's shoulders and a pleated, vine-wrapped waist.
    ((-.8,.93,.95),(-.56,.84,.85),(-.33,.76,.77),(-.09,.78,.75),
     (.05,.73,.69),(.13,.65,.59),(.18,.635,.59),(.31,.74,.69),
     (.44,.81,.70),(.53,.85,.69),(.605,.9,.72),(.68,.92,.84),(.735,1,1)),
    # Sable: compact shoulders, double low sash, narrow split overskirt.
    ((-.76,.91,.91),(-.56,.79,.78),(-.39,.73,.75),(-.18,.74,.76),
     (-.04,.76,.74),(.06,.71,.67),(.13,.635,.585),(.19,.62,.58),
     (.32,.68,.68),(.405,.72,.71),(.49,.71,.68),(.57,.755,.73),(.68,1,1))
)

def smooth(lo,hi,x):
    t=np.clip((x-lo)/(hi-lo),0.,1.)
    return t*t*(3.-2.*t)

def fit_costume(mesh,school,part,pivots):
    if part not in (0,2,4):return
    points=mesh[0]
    xyz=np.array(points,dtype=np.float64)
    x,y,z=xyz.T
    if part:
        # A sleeve narrows about its own arm, never about the body centre.
        # Preserve both hinge caps where the forearm joins the sleeve.
        elbow=np.array(pivots[part+1]-pivots[part])
        t=np.clip(z/elbow[2],0.,1.)
        cuff=1-smooth(.58,1,t)
        width=1-(.17,.04,.14,.21)[school]*cuff
        x[:]=elbow[0]*t+(x-elbow[0]*t)*width
        y[:]*=width
    else:
        heights,sides,depths=map(np.asarray,zip(*fits[school]))
        # Blend linear interpolation with Hermite easing at the belt and
        # shoulders so baked normals continue smoothly through the folds.
        idx=np.clip(np.searchsorted(heights,z,side='right'),1,len(heights)-1)
        lo,hi=heights[idx-1],heights[idx]
        t=np.clip((z-lo)/(hi-lo),0.,1.)
        t=t*.57+.43*t*t*(3.-2.*t)
        def sample(a):return a[idx-1]+(a[idx]-a[idx-1])*t
        # Neck and raised collars match the articulated head. Leave room
        # at the shoulder pivots when the wizard lifts a wand overhead.
        neck=smooth(.545,.637,z)*(1-smooth(.073,.195,np.hypot(x,y)))
        width=sample(sides)
        depth=sample(depths)
        # Keep the posterior mantle readable, with its own layered folds.
        rear=smooth(.13,.295,-y)
        width+=rear*(1-width)*(.28,.32,.38,.26)[school]
        depth+=rear*(1-depth)*.43
        x[:]*=width+(1-width)*neck
        y[:]*=depth+(1-depth)*neck
        if school!=1:
            # A trailing fold of silk, a bias-cut leaf, a swept hem.
            train=(1-smooth(-.66,-.095,z))*smooth(.085,.33,np.hypot(x,y))
            weight=(.018,0,-.047,.074)[school]
            x[:]+=weight*train
            z[:]+=np.sign(x)*train*(.01,0,-.042,.055)[school]
    points[:]=xyz.tolist()
