"""Burial cabinets, bell mechanism and vaulted bays of the Drowned Reliquary.

The floor is playable underneath every suspended piece. Each bay is fitted to
the collision width in C++. Local +Y faces into the room for the wall relief.
"""
from math import sin,cos,tau,pi
from random import Random
from reliquary_landscape import Mesh,tone,mix
from mathutils import Vector as V

gold=(.624,.325,.083)
moss=(.067,.191,.117)
tin=(.289,.347,.391)
dark=(.009,.013,.027)
basalt=(.064,.092,.129)
bone=(.721,.53,.302)
brass=(.289,.139,.044)
copper=(.18,.108,.059)

def link(m,position,axis,height=.093):
    p=V(position)
    v=V(axis).normalized()
    for j in range(10):
        def point(k):
            a=tau*k/10
            return p+v*(.64*height*cos(a))+V((0,0,height*sin(a)))
        m.line(point(j),point(j+1),height*.136,brass,n=4)

def vault():
    rng=Random(617)
    r=rng.uniform
    # One 24 m shell. The ribs follow the exact brick profile and meet at
    # gilded bosses. Width follows the corresponding collision bay.
    m=Mesh()
    def pt(a,y,depth=0):return ((7.24+depth)*cos(a),y,5.56+(3.77+depth)*sin(a))
    for j in range(14):
        a=pi*j/14;b=pi*(j+1)/14
        for k in range(8):
            y=3*k-12
            n=len(m.v)
            for z in (y,y+2.99):
                for q in (a,b):
                    m.point(pt(q,z),tone(basalt,r(.61,1.21)))
            m.f.extend([(n,n+1,n+3,n+2),(n+2,n+3,n+1,n)])
        for index in range(5):
            y=(index-2)*4.63
            m.line(pt(a,y,-.109),pt(b,y,-.109),.226,tone(tin,.69+.13*(j%2)),n=7)
            for side in (-1,1):
                m.line(pt(a,y+.219*side,-.108),pt(b,y+.219*side,-.108),.052,gold,n=5)
            if j in (1,4,7,10,13):
                m.line(pt(a-.036,y,-.104),pt(a+.036,y,-.104),.259,tone(brass,1.36),n=7)
    for side in (-1,1):
        m.box((side*7.09,0,5.59),(.43,24,.219),tin)
        m.box((side*7.132,0,5.38),(.54,24,.042),gold)
    for a in (pi*.224,pi*.5,pi*.776):
        m.line(pt(a,-12,-.062),pt(a,12,-.062),.069,brass,n=6)
    m.save("Ribs")
    # Long and short chain variants share the same origin at the ceiling.
    # Movement is a slight pendulum about the highest link.
    m=Mesh()
    for i in range(15):link(m,(0,0,-i*.144),(1,0,0) if i%2 else (0,1,0))
    m.turn((0,0,-3),[(.17,.515,.81),(.28,.472,.53),(.34,.346,.92),(.69,.356,.84),(.77,.431,1),(.856,.242,.71),(.939,.101,1)],copper,12)
    for h,d in [(-2.717,.467),(-2.26,.43),(-2.18,.319)]:m.hoop((0,0,h),d,.034,gold,12)
    # Open the lamp's front and back, leaving four turned ogee brackets.
    for k in range(6):
        a=k*tau/6
        def arm(d,z):return (d*cos(a),d*sin(a),z)
        m.line(arm(.37,-2.72),arm(.55,-3.08),.041,brass,n=5)
        m.line(arm(.55,-3.08),arm(.19,-3.74),.045,gold,.023,5)
        m.line(arm(.19,-3.74),arm(0,-3.89),.034,brass,n=4)
    m.turn((0,0,-3.82),[(0,.064,.9),(.13,.29,1),(.224,.261,.64)],brass,10)
    m.hoop((0,0,-3.621),.27,.026,gold,12)
    m.save("Lamp")
    # Sunken arch behind a two-tier memorial shelf, occupied by thirteen
    # different weathered skulls. The other bays instance this cabinet.
    m=Mesh()
    m.box((0,0,2.16),(2.59,.151,4.34),dark)
    for j in range(13):
        a=j*pi/13;b=(j+1)*pi/13
        def pt0(u):return (1.27*cos(u),.103,3.53+1.31*sin(u))
        m.line(pt0(a),pt0(b),.144,tone(tin,r(.57,.87)),n=7)
    for h in (.39,1.83,3.37):
        m.box((0,.161,h),(2.56,.551,.17),tin)
        m.box((0,.458,h-.017),(2.52,.029,.037),brass)
    for side in (-1,1):
        m.box((side*1.224,.214,1.977),(.164,.423,3.89),basalt)
        for h in (.41,1.81,3.43):m.box((side*1.224,.223,h),(.215,.463,.277),brass)
    for k in range(13):
        h=.67+1.44*(k//5)
        x=(k%5-(2 if k<10 else 1))*.439
        c=tone(bone,r(.72,1.07));offset=r(-.027,.027)
        m.orb((x,.247,h+.126),(.169,.157,.216),c,8,5,.049)
        m.turn((x,.309,h-.161),[(0,.091,.76),(.037,.139,.98),(.14,.141,.79),(.201,.126,.57)],c,7)
        for side in (-1,1):
            m.orb((x+.071*side+offset,.366,h+.084),(.053,.052,.067),dark,7,4)
            m.orb((x+.119*side,.334,h+.004),(.043,.035,.072),c,5,3)
        m.line((x+offset,.398,h+.03),(x+offset,.397,h-.041),.016,dark,.038,4)
        for t in (-1,0,1):
            m.line((x+.047*t,.436,h-.062),(x+.047*t,.431,h-.123),.007,dark,n=4)
    m.save("Shrine")
    m=Mesh()
    # Aster’s mother bell. Its origin is the trunnion, so the clapper is free
    # to lag the shell's swing. Bell mouth has an actual turned inner face.
    m.box((0,0,0),(2.42,.33,.317),copper)
    bottom=len(m.f)
    m.turn((0,0,-2.74),[(0,1.214,.41),(.074,1.267,1.11),(.165,1.152,.81),
          (.308,.977,.69),(.517,.862,.93),(1.4,.726,.76),(1.93,.685,.88),
          (2.11,.507,.63),(2.146,.281,.86),(2.22,.115,.61),(2.61,.141,.69)],brass,32)
    # Remove the bottom face cap for the dark recess.
    del m.f[bottom]
    for h,d in [(-2.65,1.257),(-2.323,.928),(-2.219,.869),(-1.014,.721),(-.878,.706),(-.581,.412)]:
        m.hoop((0,0,h),d,.025,gold,32)
    for k in range(15):
        a=k*tau/15
        def point(offset,z,d):return (d*cos(a+offset),d*sin(a+offset),z)
        for s in (-1,1):
            m.line(point(0,-1.09,.731),point(.091*s,-1.66,.805),.017,gold,n=4)
            m.line(point(.091*s,-1.66,.805),point(0,-2.14,.864),.022,gold,n=4)
        m.orb(point(0,-1.67,.81),(.056,.056,.092),moss)
    for side in (-1,1):
        m.line((side*.13,0,-.411),(side*.431,0,-.601),.065,brass)
        m.line((side*.431,0,-.601),(side*.55,0,-.014),.059,gold)
    m.save("Toll","metal")
    m=Mesh()
    m.line((0,0,-.2),(0,0,-3.35),.056,copper)
    m.orb((0,0,-2.87),(.251,.251,.362),brass,14,6)
    m.save("Hammer","metal")
    m=Mesh()
    for side in (-1,1):
        for k in range(17):link(m,(side*1.11,0,k*.177),(1,0,0) if k%2 else (.5,1,0),.114)
    m.save("Chains","metal")
    # Court of twelve seats. Flush medallions and a fractured radial motif
    # replace staircases, avoiding obstacles on the circular duel floor.
    m=Mesh()
    for radius,w in ((2.72,.014),(3.14,.022),(4.9,.027),(5.26,.038),(6.4,.039)):
        m.hoop((0,0,.006),radius,w,brass if radius<3 else gold,96)
    for j in range(24):
        a=j*tau/24
        def pt1(rad,da=0):return (rad*cos(a+da),rad*sin(a+da),.008)
        for sign in (-1,1):
            m.line(pt1(4.06 if j%2 else 3.26),pt1(4.79,.087*sign),.018,gold,.042)
            m.line(pt1(5.34,.072*sign),pt1(6.29),.032,moss,.023)
        m.orb(pt1(5.797),(.069,.069,.022),brass,5,3)
    m.save("Tribunal","metal")
