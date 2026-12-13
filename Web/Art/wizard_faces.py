"""Facial relief landmarks in the 512 x 1280 wizard scans.

The front view supplies a two-dimensional height field in source-pixel units.
The rest of the costume and the entire rear scan keep their original bake.
"""
import numpy as np

# Each pair is measured on its own scan. Coordinates run down from the top.
# Entries are eye centres, nose tip, mouth centre, chin and face half-width.
LANDMARKS = [
    ((247.0, 82.6), (270.5, 82.1), (258.3, 94.2), (258.2, 104.1), (258.2, 115.6), 21.3),
    ((243.0, 51.4), (266.3, 51.6), (255.2, 63.7), (254.5, 75.5), (254.6, 88.1), 22.0),
    ((244.0, 73.4), (267.3, 73.1), (254.3, 84.8), (253.7, 94.5), (254.0, 107.0), 22.9),
    ((245.0, 54.0), (268.2, 53.7), (256.9, 66.3), (256.0, 76.3), (255.5, 87.1), 21.2),
    ((244.2, 45.6), (266.5, 45.5), (255.7, 59.2), (255.5, 69.5), (255.1, 83.8), 22.1),
]


def finish_face(actor, x, y, base_height, gloss, patina, fine_detail):
    left, right, nose, mouth, chin, width = LANDMARKS[actor]
    eye_y = (left[1] + right[1]) / 2
    cx = (left[0] + right[0]) / 2
    bounds = np.s_[int(eye_y-25):int(chin[1]+22), int(cx-width-23):int(cx+width+23)]
    x, y, patina, fine_detail = x[bounds], y[bounds], patina[bounds], fine_detail[bounds]
    local_gloss = gloss[bounds]

    def bump(px, py, rx, ry):
        return np.exp(-((x-px)/rx)**2 - ((y-py)/ry)**2)

    relief = 1.7*bump(nose[0], nose[1]-6.1, 4.8, 10)
    relief += 1.65*bump(*nose, 4.15, 3.1)
    relief += .85*bump(*chin, 9.8, 4.6)
    # Paired cupid's bow, lip line and lower lip retain a distinct profile.
    relief += .65*bump(mouth[0], mouth[1]+1.9, 7, 1.55)
    relief -= .43*bump(*mouth, 8, .90)
    for side, (ex, ey) in ((-1, left), (1, right)):
        relief += .80*bump(nose[0]+side*3.3, nose[1]+1.3, 2.25, 1.6)
        relief -= .60*bump(nose[0]+side*3.4, nose[1]+2.0, 1.37, .90)
        relief += .35*bump(mouth[0]+side*2.0, mouth[1]-1.1, 2.3, 1.1)
        relief += 1.2*bump(ex+side*2.4, ey+9.4, 7.4, 4.4)
        if actor == 3 and side < 0:
            # Sable's engraved lunar plate covers the whole left orbit.
            plate = bump(ex, ey+1.5, 10.3, 10)
            local_gloss = local_gloss*(1-plate) + plate*(.55+.30*patina)
            relief += plate*(.65+3.0*fine_detail)
            continue
        slope = side*(x-ex)
        arch = ey-4.0 + .015*(slope-2.2)**2 - .033*slope
        relief += 1.12*bump(ex, arch, 8.4, 2.4)
        relief -= 1.35*bump(ex, ey+.75, 7.6, 3.85)
        relief += 1.18*bump(ex, ey, 4.5, 2.35)
        relief += .34*bump(ex, ey+2.0-.035*slope, 5.4, .88)

    oil = .46*bump(*nose, 4.4, 4.8) + .37*bump(nose[0], nose[1]-7, 3.1, 8)
    lip = bump(mouth[0], mouth[1]+1.5, 8.4, 2.35)
    gloss[bounds] = np.clip(local_gloss + .32*oil + .10*lip, 0, 1)
    # Preserve the photo's freckles, facial hair and natural age lines.
    base_height[bounds] += relief
    return base_height, gloss
