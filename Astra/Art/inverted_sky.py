"""The Inverted Sea. A dark tide hanging above the air of the crossing."""
from math import cos, exp, pi, sin, tau


def firmament(Mesh, pat, mix, color, R):
    sky, glow = Mesh(), Mesh()

    def bearing(u):
        # Concentrate vertices in the notch above the northern path.
        a = tau * (u - .5)
        return a - .57 * sin(a)

    def air(u, v):
        a = bearing(u)
        phi = -.44 + 1.04 * v
        x, y, z = sin(a) * cos(phi), cos(a) * cos(phi), sin(phi)
        # Shafts fan outward from the split in the sea. Only the outer
        # vault picks up the extra moving layer of mist in M_Squall.
        d = x*x + (y - .965)**2 + (z - .263)**2
        cloud = pat(x, y + z, 7) + .47 * pat(x, y - z, 18)
        shaft = a + .34 * sin(a) * z + .09 * z
        ray = (.5 + .5 * sin(39 * shaft + 1.63 * sin(13 * shaft))) ** 4
        ray += .51 * (.5 + .5 * cos(97 * shaft + .5)) ** 5
        c = mix('56858b', '112337', min(1, max(0, (z + .045)*2.87 + .48*cloud)))
        c = mix(c, '66beb7', (.036 + .16 * ray) * exp(-24*(z - .29)**2))
        c = mix(c, 'accac7', (.12 + .13*cloud) * exp(-27*d))
        c = mix(c, 'fff3d2', (.51 + .23*cloud) * exp(-133*d))
        return (260*x, 260*y, 260*z), c

    sky.grid(164, 38, air, closed=True)

    # The underside sweeps in from a turned lip 145 metres offshore.
    # Raise its northern edge above the eclipse even from the south quay.
    lip = ((147, 3.1), (146, .94), (145, .12), (144.6, 0),
           (144, .16), (143.4, .65), (142, 1.1), (140, 1.7))

    def tide(a, row):
        if row < len(lip):
            r, h = lip[row]
        else:
            f = (row - 7) / 43
            r, h = 140 * (1 - f**1.42), 1.7 + 9 * f
        s, t = sin(a), cos(a)
        q = r / 145
        swell = sin(5*a + .077*r) + .52*sin(12*a - .146*r + 1.6)
        chop = pat(s, t + .011*r, 10) + .48*pat(s, t - .016*r, 25)
        cleft = exp(57 * (t - 1))
        z = 39 + h + q*(25*cleft + 4.2*swell + 1.48*chop)
        return (r*s, r*t, z), chop, swell, q, cleft

    def canopy(u, v):
        a, row = bearing(u), round(49*v)
        p, chop, swell, q, cleft = tide(a, row)
        # Dark troughs separated by thin, fractured lines of surface light.
        fold = sin(.92*p[1] + .41*p[0] + 2.7*chop + 1.2*swell)
        water = min(1, max(0, .32 + .66*chop + .18*swell + .12*fold))
        c = mix('061526', '156364', water*water)
        c = mix(c, '88e1cd', (.045 + .19*water) * max(0, fold)**9)
        c = mix(c, '84c5b8', cleft * (.13 + .23*water))
        if row < len(lip):
            froth = (.018, .11, .54, .84, .32, .11, .04, 0)[row]
            c = mix(c, 'ccfff2', froth*(.08 + .85*water + .18*cleft))
        return p, mix('103744', c, min(1, 4*q))

    sky.grid(196, 49, canopy, closed=True)
    # Close the pole in a fan so the mesh has no zero-area faces.
    pole = sky.pt((0, 0, 49.7), '103744')
    for i in range(196):
        sky.f.append((pole-196+i, pole-196+(i+1)%196, pole))

    # Broken curls of spindrift. These sit just below the solid surface.
    for i in range(123):
        a0 = bearing((i*.61803398875) % 1)
        length = .045 + .18 * (.5 + .5*sin(i*3.31))
        row = (3, 9, 13, 18, 23)[i % 5]

        def crest(u, v):
            a = a0 + length*u
            (x, y, z), chop, swell, q, cleft = tide(a, row)
            width = (.34 + .36*sin(9*u+i)**2) * (.03 + sin(pi*u)**.7)
            fall = 1.1 + .42*sin(13*u + 2*i) + v*width
            light = max(.08, .49 + .34*sin(16*u + i) + .32*chop)
            c = mix('269c9d', 'dafff1', light*(1-v))
            return (x, y, z-fall), color(c, .16 + .49*light + .16*cleft)
        sky.grid(10, 1, crest, rev=True)

    # Reuse the three old star draws per droplet. Keep the rest of the
    # shore's random stream, including all later crossings, unchanged.
    for _ in range(480):
        a, depth, size = bearing(R()), R()**2, R()**3
        (x, y, z), *_ = tide(a, 3)
        z -= .44 + depth*(3 + 6*sin(13*a)**4)
        w, h = .064 + .21*size, .16 + .52*size + 1.5*size*(1-depth)**3
        c = mix('448387', 'bafbea', .64*size*(1-depth))
        sky.f.append(tuple(sky.pt((x + b*cos(a), y - b*sin(a), z + k), c)
                           for b, k in ((-w, 0), (0, -h), (w, 0), (0, h))))

    # Ivory crescent and a cold submerged limb around an opaque face.
    n = 112
    center = sky.pt((0, 192, 52), '081728')
    for i in range(n):
        sky.f.append((center, center+1+i, center+1+(i+1)%n))

    def rim(u, v):
        t = tau*u
        heat = (.5 + .5*cos(t - 2.51))**3
        foam = .5 + .34*sin(11*t) + .16*sin(31*t)
        width = .51 + .84*heat + .33*foam
        k = round(v*8)
        r = (6, 10, 11.43, 11.88, 12, 12.29, 12.4 + .24*width,
             12.6 + .68*width, 12.71 + 1.28*width)[k]
        light = (.001, .009, .033, .128, .67, .95, .68, .39, .21)[k]
        c = mix('081728', mix('8ae4ea', 'fff0ca', heat), light*(.37 + .63*heat))
        return (r*cos(t), 192, 52 + r*sin(t)), c

    def crescent(u, v):
        t = tau*u
        heat = (.5 + .5*cos(t - 2.51))**3
        r = 11.96 + v*(.19 + .35*heat + .093*sin(12*t)**6)
        c = mix('66cbc9', 'fff4c9', heat)
        return (r*cos(t), 191.94, 52 + r*sin(t)), color(c, .5 + .5*heat)

    sky.grid(n, 8, rim, rev=True, closed=True)
    glow.grid(n, 1, crescent, rev=True, closed=True)
    sky.shell('Vault1', 'sky')
    glow.shell('Corona1', 'glow')
