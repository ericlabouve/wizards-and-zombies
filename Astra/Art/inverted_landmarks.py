"""The Inverted Sea's offshore skeleton, turning surf and wild rays."""
from math import cos, sin, tau, pi


def ray(Mesh, mix):
    # +Y swims forward. The mantle overlaps the two .24 m wing hinges.
    m = Mesh()
    back, flank, throat = '102438', '236175', '8fbeb6'
    sections = [(-3.56, .39, -.36, .006, .006), (-2.74, .18, -.12, .026, .022),
                (-1.94, -.04, -.14, .047, .035), (-1.19, 0, -.07, .066, .056),
                (-.83, 0, -.014, .22, .11), (-.56, 0, 0, .351, .19),
                (.09, 0, .025, .45, .305), (.57, 0, .012, .425, .248),
                (.842, 0, .014, .329, .15), (.946, 0, .002, .293, .038),
                (.952, 0, .002, .004, .004)]

    def mantle(u, v):
        y, x, z, w, h = sections[round(v * (len(sections)-1))]
        t = tau*u
        c = mix(back, flank, .47 + .39*cos(4*t))
        c = mix(c, throat, max(0, sin(t))**2 * v)
        return (x + w*cos(t), y, z - h*sin(t)), c

    m.grid(10, len(sections)-1, mantle, closed=True)
    for side in (-1, 1):
        # Curled cephalic lobes, with a narrow inner lip.
        def horn(u, v):
            x = .28 + .16*sin(2.4*v)
            w = .125*(1-v)**.79 + .007
            return (side*(x + w*cos(tau*u)), .628 + .705*v,
                    .096*v**3 - .83*w*sin(tau*u)), mix(flank, throat, v**4)
        m.grid(6, 5, horn, rev=side < 0, closed=True)
        m.bulb(side*.37, .652, .049, .047, .036, '9ae2cf', 5)
    m.shell('Ray', 'ice')

    # A cambered foil returns along the underside. Keep the wild rays
    # unadorned, with a pale rim and short, radiating gill pleats.
    for side, name in ((-1, 'RayL'), (1, 'RayR')):
        wing = Mesh()

        def foil(u, v):
            t = tau*u
            q = .5 - .5*cos(t)
            chord = 1.47*(1 - v**1.54)**.79 + .009
            y = .72 + .263*sin(pi*v) - 1.16*v**2 - chord*q
            x = 2.39*v + .073*sin(pi*v)*q
            z = .46*v**2 - .088*sin(tau*v) + .091*chord*sin(pi*q)*v
            z += (.109*chord + .003)*sin(t)
            shade = .41 + .24*sin(7*v + 6*q) + .22*cos(13*v - 7*q)
            c = mix(back, flank, shade)
            if u > .5:
                c = mix(c, throat, (.43 + .29*cos(10*pi*v))*sin(pi*q)*(1-v))
            edge = max(.64*v**6, .46*abs(cos(t))**14)
            return (side*x, y, z), mix(c, '6ec0bf', edge)

        wing.grid(12, 14, foil, rev=side < 0, closed=True)
        wing.shell(name, 'ice')


def bastion(m, mix):
    # Four banks of ribs recede towards the poles. Leave a north window
    # between the smallest bones, and enough clearance for the outer rays.
    for pole in (0, pi):
        for side in (-1, 1):
            offset = .042*sin(pole*2.5 + side)
            for i, height in enumerate((9, 12, 17, 22, 25, 19, 13)):
                angle = pole + side*(.414 + i*.159 + offset)
                reach = height*(1 + .115*sin(i + pole + side))
                radius = 49.5 + 2.8*cos(.82*i + pole)

                def place(x, y, z):
                    return (y*sin(angle) + side*x*cos(angle),
                            y*cos(angle) - side*x*sin(angle), z)

                def rib(u, v):
                    # Broad heels taper to scythe tips. The glancing edge
                    # picks up the nacre of the plates along the shore.
                    t = tau*u
                    q = 1.52*v
                    w = (.098*reach + 1.03)*(1-v)**.65 + .068
                    sweep = reach*(.148*sin(pi*v) - .31*v**3)
                    x = sweep + w*cos(t)*cos(q)
                    y = radius + .88*w*sin(t) + 2.29*sin(pi*v) - 1.51*v
                    z = -3.5 + (reach + 3.5)*sin(q) + w*cos(t)*sin(q)
                    ridge = (.5 + .5*cos(3*t))**3
                    vein = .11 + .16*sin(17*v + i + t)**4
                    c = mix('11242d', '597375', vein + .69*ridge)
                    c = mix(c, 'b4c9b4', (.26 + .56*v)*max(0, -sin(t))**10)
                    return place(x, y, z), c
                m.grid(9, 13, rib, closed=True, rev=side < 0)

                if i != 4:
                    continue
                # Long alternating iron links rise from the outer arch.
                # Adjacent loops overlap along their major axes.
                for k in range(9):
                    phase = .26 + k*pi/2

                    def link(u, v):
                        a, b = tau*u, tau*v
                        dx = (1.02 + .231*cos(b))*cos(a)
                        dy = .231*sin(b)
                        dz = (1.84 + .231*cos(b))*sin(a)
                        z = reach - 3.2 + k*3.13 + dz
                        x = -1.9 + .14*(z - reach) + dx*cos(phase) - dy*sin(phase)
                        y = radius + .34*(z - reach) + dx*sin(phase) + dy*cos(phase)
                        return place(x, y, z), mix('111e29', '658382', .38 + .34*cos(a + b))
                    m.grid(12, 5, link, closed=True, rev=side > 0)


def torus(Mesh, mix):
    # Broken spiral crests, carried round by the existing slow rotation.
    # Only the lifted edges catch light, leaving broad gaps into the sky.
    m = Mesh()
    for i in range(7):
        for j in range(5):
            phase = tau*j/5 + 1.81*i
            span = .77 + .24*sin(7*i + 2*j)
            base = 12 + 11.4*i + 2.6*sin(3*j + i)
            for offset, width in ((0, 1.36), (2.12, .52)):
                def ripple(u, v):
                    t = phase + span*u + offset*.067
                    wave = sin(6*t + .12*base) + .32*sin(18*t - i)
                    foam = (.5 + .5*sin(31*t + 4*wave))**2
                    taper = sin(pi*u)**.76
                    w = .018 + width*taper*(.78 + .47*foam)
                    r = base + 6.5*(u-.5) + 2.2*wave + offset + w*v
                    z = 40.8 - .058*r + .83*wave - .48*w*sin(pi*v)
                    c = mix('103f4c', '389090', .29 + .27*wave)
                    c = mix(c, '9bdfce', (.12 + .46*foam)*taper*sin(pi*v))
                    return (r*cos(t), r*sin(t), z), c
                m.grid(19, 2, ripple)
    m.shell('Torus', 'sky')
