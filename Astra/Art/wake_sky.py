"""The Salt Wake's north light and the seven offshore watch fires."""
from math import cos, exp, pi, sin, tau


def firmament(Mesh, pat, mix, color, R):
    sky = Mesh()
    glow = Mesh()

    def cloudbank(u, v):
        # More samples across the north saddle. The outer sphere takes
        # M_Squall's drifting detail, the nearer disc and stars stay clear.
        angle = (u - .5) * tau
        angle -= .63 * sin(angle)
        phi = -.44 + 2.007 * v ** 1.45
        x, y, z = sin(angle) * cos(phi), cos(angle) * cos(phi), sin(phi)
        X, Y = x / (.26 + abs(z)), y / (.26 + abs(z))
        bank = pat(X, Y, 2) + .45 * pat(X, Y, 6) + .21 * pat(X, Y, 14)
        folds = bank + .12 * sin(51 * z + 9 * X + 4 * bank)
        density = max(0, min(1, .47 + 1.68 * folds))
        dusk = max(0, min(1, (z + .01) * 2.91 + .21 * bank))
        c = mix('585563', '111c2b', dusk)
        c = mix(c, '141e29', .77 * density)
        # Ember light trapped under the storm. Pick out the edges between
        # cloud layers and let the red horizon thin away from the eclipse.
        r2 = x*x + (y - .974)**2 + (z - .228)**2
        edge = exp(-36 * (folds + .112)**2)
        flare = exp(-38 * r2) * (.21 + .32 * edge + .16 * (1 - density))
        haze = exp(-174 * (z - .036)**2) * (.037 + .19 * exp(-8 * r2))
        c = mix(c, 'ff8247', flare + haze)
        c = mix(c, 'ffddac', .36 * exp(-126 * r2) * (1 - .55 * density))
        return (260 * x, 260 * y, 260 * z), c

    sky.grid(208, 80, cloudbank, closed=True)
    # Consume the original three draws per star to leave shore scatter and
    # all subsequent depths unchanged. Stars fade behind the low cloud.
    for _ in range(480):
        t, f, intensity = R() * tau, .08 + R() * 1.39, R() ** 4
        if f < .37 or intensity < .042:
            continue
        x, y, z = 215 * cos(t) * cos(f), 215 * sin(t) * cos(f), 215 * sin(f)
        w = .064 + .196 * intensity
        c = mix('728ca1', 'ffedcf', intensity)
        sky.f.append(tuple(sky.pt((x + a*cos(t), y - a*sin(t), z + b), c)
                           for a, b in ((-w, 0), (0, -w), (w, 0), (0, w))))

    # An opaque lunar face, sunset penumbra and a ragged chromosphere.
    # Fit the entire corona to one plane to avoid a sliding halo as the
    # camera crosses the strand. +Z here is the vertical in the north view.
    def polar(t, r):
        return (r * cos(t), 192, 45 + r * sin(t))

    n = 144
    core = sky.pt(polar(0, 0), '191b23')
    for i in range(n):
        sky.f.append((core, core + 1 + i, core + 1 + (i + 1) % n))

    def rim(u, v):
        t = tau * u
        x, z = cos(t), sin(t)
        heat = (.5 + .5 * cos(t - 2.14)) ** 2
        grain = pat(x, z, 6) + .54 * pat(x, z, 18)
        mist = max(0, min(1, .5 + grain))
        width = .52 + .69 * heat + .5 * mist
        radii = (6, 9.8, 11.43, 11.91, 12, 12.29, 12.31 + .26 * width,
                 12.42 + .83 * width, 12.59 + 1.73 * width)
        i = round(v * (len(radii) - 1))
        if i < 5:
            c = mix('191b23', 'f17943', (.003, .009, .027, .093, .31)[i]
                    * (.31 + .96 * heat + .19 * grain))
        else:
            c = mix(('ff8d4c', 'fa692f', 'ce542d', 'a95b3f')[i - 5],
                    'ffdb98', (.84, .42, .16, .065)[i - 5] * (.21 + .51 * heat + .36 * mist))
        return polar(t, radii[i]), c

    sky.grid(n, 8, rim, rev=True, closed=True)

    # The single hot limb thickens into several bright beads. The glow
    # material blooms in Unreal, so keep its radial coverage very small.
    def limb(u, v):
        t = tau * u
        heat = (.5 + .5 * cos(t - 2.14)) ** 3
        beads = sum(exp(246 * (cos(t - p) - 1)) for p in (.32, 1.75, 2.9, 4.17, 5.36))
        width = .19 + .19 * heat + .18 * beads + .07 * sin(21 * t) ** 4
        r = 11.97 + v * width
        c = mix('ff752f', 'fff1bf', (.37 + .49 * heat + .13 * beads) * (1 - .68 * v))
        return (r * cos(t), 191.94, 45 + r * sin(t)), c

    glow.grid(n, 1, limb, rev=True, closed=True)
    # Fine arcs of escaping plasma, anchored at both ends.
    for start, span, height in ((.26, .19, .78), (1.61, .27, 1.26),
                                (2.8, .23, .94), (4.04, .25, .71), (5.31, .13, .55)):
        def loop(u, v):
            t = start + u * span
            r = 12.16 + height * sin(pi*u)**.67 + v * (.114 - .048 * sin(pi*u))
            return (r * cos(t), 191.87, 45 + r * sin(t)), color('fa7937', 1 - .54 * sin(pi*u))
        glow.grid(10, 1, loop, rev=True)
    sky.shell('Vault0', 'sky')
    glow.shell('Corona0', 'glow')


def belfry(Mesh, turn, mix):
    """Shared offshore model, instanced at the seven existing bearings."""
    stone, lamp = Mesh(), Mesh()
    gold, bronze, salt = 'd49051', '71452d', 'ffdb92'
    slate, night = '35424e', '142033'
    # The low ledges hide the foot. Step the basalt out into a broad plinth
    # and carry the vertical flutes almost to the lantern gallery.
    turn(stone, [(3.95, -5, night), (3.65, 2.6, slate), (3.08, 3.35, night),
                 (2.83, 3.48, gold), (2.68, 3.82, bronze), (2.57, 3.96, night),
                 (1.55, 13.37, slate), (1.61, 13.59, bronze),
                 (2.34, 14.05, gold), (2.39, 14.23, salt), (1.21, 14.38, night)],
         16, flute=.14)
    # A Fresnel lantern with warm horizontal bands and a pinched copper roof.
    turn(lamp, [(1.17, 14.29, 'da5316'), (1.28, 14.83, 'ffab3d'),
                (1.24, 15.26, 'ffe795'), (1.14, 16.17, 'f58824')], 10)
    turn(stone, [(1.57, 16.13, bronze), (1.61, 16.25, salt),
                 (.95, 16.57, gold), (.3, 17.06, night), (.055, 17.35, gold)], 12)
    for i in range(8):
        t = i * tau / 8
        x, y = cos(t), sin(t)
        stone.branch((x*1.32, y*1.32, 14.32), (x*1.24, y*1.24, 16.2), .111, .091, bronze, 4)
        stone.branch((x*2.64, y*2.64, 3.89), (x*1.62, y*1.62, 13.65), .31, .14,
                     bronze if i % 2 else night, 4)
        if i % 2:
            continue
        # Hooked brass fins cradle the lantern. Four broad blades keep the
        # silhouette visible from oblique bearings without thin wirework.
        def hook(u, v):
            r = 1.86 + .63 * sin(3.31 * v) + (.23 * (1-v) + .016) * cos(tau*u)
            w = (.19 * (1-v) + .014) * sin(tau*u)
            return (x*r - y*w, y*r + x*w, 14.14 + 3.49*v), mix(bronze, salt, .39 + .54*v)
        stone.grid(4, 6, hook, closed=True)

    def flame(u, v):
        r = .53 * (1-v)**.79 + .013
        return (.83*v*v + .28*sin(7*v) + r*cos(tau*u), r*sin(tau*u), 17.05 + 1.91*v), mix('80ffe1', '087e87', v)
    lamp.grid(6, 5, flame, closed=True)
    stone.shell('Belfry', 'metal')
    lamp.shell('Lamp', 'glow')
