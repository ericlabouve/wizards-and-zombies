"""Bespoke Stormflight tack, embroidered saddle cloths and facial fittings.

Coordinates follow the Blender master (+Y forward, Z up). The ceremony on
the peak is the closest shot of both mares. Keep the extra face detail on
the poll and the flapping silk pinned to each rear saddle edge.
"""
from math import cos, sin, tau, pi
from mathutils import Vector

def embroider(Surface, pieces, offsets, dark, gold, iris, ice):
    skin=(.075,.026,.104) if dark else (.81,.831,.992)
    ash=(.009,.006,.015)
    seam=(.128,.029,.12) if dark else (.23,.331,.478)
    light=(.96,.386,.069) if dark else (.21,.683,.91)
    # The pupil is a horizontal lozenge. A narrow crescent of coloured
    # iris remains visible around it and catches a moving upper glint.
    gaze=pieces['Gaze']
    trim=pieces['Neck']
    for side in (-1,1):
        def eye(x,y,z):
            return (side*x,y,z)
        gaze.curve([eye(.165,1.167,1.979),eye(.171,1.175,1.979),
                    eye(.172,1.191,1.979),eye(.166,1.201,1.979)],
                   [.002,.007,.007,.0007],ash,7)
        for up in (-1,1):
            points=[]
            for j in range(9):
                t=j/8
                a=sin(t*pi)
                points.append(eye(.157+.008*a-.022*t,.132*t+1.106,1.977+.023*up*a+.003*t))
            trim.curve(points,[.0006+.0038*sin(pi*j/8) for j in range(9)],ash if up>0 else seam,5)
        # Sculpt the cheek and philtrum. The browband splits above the eye.
        trim.curve([eye(.119,.963,2.014),eye(.146,1.018,2.05),eye(.158,1.094,2.049),
                    eye(.147,1.161,2.037),eye(.117,1.219,2.011)],
                   [.003,.008,.013,.009,.001],skin,6)
        trim.curve([eye(.14,1.068,1.859),eye(.156,1.111,1.899),
                    eye(.133,1.17,1.925),eye(.115,1.223,1.944)],
                   [.002,.013,.013,.002],skin,6)
        trim.curve([eye(.071,1.36,1.659),eye(.064,1.387,1.601),
                    eye(.047,1.395,1.583),eye(.006,1.411,1.582)],
                   [.001,.004,.005,.002],ash,5)
        for j in range(8):
            u=j/7
            trim.curve([eye(.064+.018*u,1.402-.052*u,1.617-.006*u),
                        eye(.086+.014*u,1.411-.054*u,1.6-.009*u),
                        eye(.093+.013*u,1.419-.057*u,1.59-.011*u)],[.0016,.0012,.0003],seam,3)
        # Tiny griffin feathers and a pierced fastening over the cheek.
        for k in range(4):
            start=Vector(eye(.18,1.045,1.93))
            tip=Vector(eye(.173-.012*k,.931-.018*k,1.96+.036*k))
            mid=(start+tip)*.5+Vector((side*.007,0,.015))
            trim.curve([start,mid,tip],[.007,.017,.001],gold if k%2 else ice,6)
        # Inlaid chest chevrons. These belong to the barrel, so turning
        # the head never dislocates the armour or its hanging medallion.
        body=pieces['Body']
        for i in range(3):
            u=i*.023
            body.curve([eye(.18,.614,1.563-u),eye(.226,.814,1.441-u),
                        eye(.159,.935,1.256-u),eye(.069,.988,1.189-u)],
                       [.006,.012,.008,.002],gold if i!=1 else seam,5)
        for i in range(3):
            y=.897-.043*i
            x=.18+.041*i
            body.curve([eye(x,y,1.196+.044*i),eye(x+.031,y+.034,1.129+.062*i),
                        eye(x+.039,y+.033,1.04+.068*i)],[.011,.027,.002],ice if i%2 else gold,5)
    for j in range(8):
        a=tau*j/8
        body.curve([(sin(a)*r,1.032-.012*t,1.104+cos(a)*r)
                    for t,r in enumerate([.041,.073,.128 if j%2==0 else .098])],
                    [.007,.018,.0008],gold,5)
    pieces['Stones'].curve([(0,1.566,2.506),(0,1.581,2.523),(0,1.599,2.544)],[.006,.011,.0003],light,5)

    # Two independently animated, two-sided skirt panels. The arched top
    # binds to the saddle rather than the thigh, so the feet can bank.
    for side in (-1,1):
        name='Livery'+('L' if side<0 else 'R')
        panel=pieces[name]=Surface()
        offsets[name]=Vector((side*.347,-.373,1.323))
        blue=(.047,.007,.103) if dark else (.006,.054,.177)
        silk=(.259,.019,.137) if dark else (.093,.332,.582)
        def cloth(u,v,out=.0):
            depth=.349+.162*sin(pi*u)
            folds=.011*sin(u*tau*3.21+v*.98)
            return Vector((side*(.362+v*.034+folds+out),-.133-.48*u-.128*v*v,
                          1.326-.069*sin(pi*u)-v*depth))
        for j in range(8):
            v=j/7
            row=[]
            for i in range(14):
                u=i/13
                edge=abs(u-.5)*2
                tint=silk if i in (0,1,12,13) or j>5 else blue
                row.append(panel.add(cloth(u,v),tuple(a*(.72+.31*cos(u*16+v)+.13*v+.15*edge) for a in tint)))
            if j:
                for i in range(1,len(row)):
                    panel.f.append((prev[i-1],prev[i],row[i],row[i-1]))
            prev=row
        for v in (.05,.864,.99):
            panel.curve([cloth(i/13,v,.004) for i in range(14)],[.007]*14,gold if v!=.864 else ice,5)
        for u in (.02,.98):
            panel.curve([cloth(u,j/6,.003) for j in range(7)],[.007]*7,gold,4)
        # Each seal is a little astrolabe around a rhombus of glass.
        for radius in (.188,.279):
            panel.curve([cloth(.5+radius*cos(tau*i/20),.431+.9*radius*sin(tau*i/20),.012)
                         for i in range(21)],[.005]*21,gold,4)
        for i in range(8):
            a=tau*i/8
            panel.curve([cloth(.5+r*cos(a),.431+.91*r*sin(a),.014)
                         for r in (0,.16,.328 if i%2==0 else .26)],[.006,.019,.001],ice if i%2 else gold,4)
        panel.curve([cloth(.5,.36,.022),cloth(.5,.43,.03),cloth(.5,.51,.022)],[.001,.035,.001],iris,6)
        for i in range(7):
            start=cloth(.071+.144*i,.99,.007)
            panel.curve([start,start+Vector((0,-.007,-.024)),start+Vector((0,-.03,-.071))],
                        [.007,.012,.001],gold if i%2 else ice,4)
