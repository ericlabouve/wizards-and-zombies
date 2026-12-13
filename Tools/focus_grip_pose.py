"""Bake the focus hand's opposed grip around its cylindrical handle (metres)."""
import numpy as np


def turn_focus_grip(poses, wrist_at, wrist, elbow, palm, dorsum, towards_elbow, basis):
    # Present the back of the opposed thumb and the ends of the curled fingers.
    # Roll the whole fist as one piece. Re-aim the forearm from its new wrist.
    angle = np.radians(109.)
    c, s = np.cos(angle), np.sin(angle)
    turn = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    for bone, (r, t) in poses.items():
        poses[bone] = (turn @ r, turn @ t)
    wrist_at = turn @ wrist_at
    arm = basis(elbow - wrist_at, turn @ palm @ dorsum) @ basis(towards_elbow, dorsum).T
    for bone in ('lowerarm01.R', 'lowerarm02.R'):
        poses[bone] = (arm, wrist_at - arm @ wrist)
    return wrist_at


def fit_focus_grip(surface, used, weights, poses, ends, elbow):
    # Fade palm pressure into the wrist, where the sleeve and forearm meet.
    r, t = poses['wrist.R']
    wrist = r @ ends('wrist')[0] + t
    distance = np.linalg.norm(surface[:, (0, 2)], axis=1)
    near_handle = np.clip((.082 - distance) / .048, 0, 1)
    near_handle *= near_handle * (3 - 2 * near_handle)
    distal = np.clip(np.linalg.norm(surface - wrist, axis=1) / .046, 0, 1)
    distal *= distal * (3 - 2 * distal)
    cup = near_handle * distal

    # Seating the thumb mound closes the gap between the shaft and the
    # thenar pad. Give the distal thumb its fleshy width over the index.
    positions = surface.copy()
    thickness = np.zeros_like(surface)
    amount = np.zeros(len(surface))
    for j, fullness in enumerate((-.22, .055, .075), start=1):
        name = f'finger1-{j}'
        r, t = poses[name + '.R']
        a, b = (r @ v + t for v in ends(name))
        axis = b - a
        along = np.clip(((surface - a) @ axis) / (axis @ axis), 0., 1.)
        offset = surface - (a + along[:, None] * axis)
        skin_weights = dict(weights[name + '.R'])
        weight = np.array([skin_weights.get(int(index), 0.) for index in used])
        # Roll the dorsal thumb surface into view as it closes. The nail and
        # pad share the same mesh deformation and retain their attachment.
        twist = np.radians((-4., -11., -19.)[j - 1])
        tangent = axis / np.linalg.norm(axis)
        rotated = (offset * np.cos(twist) + np.cross(tangent, offset) * np.sin(twist)
                   + np.outer(offset @ tangent, tangent) * (1 - np.cos(twist)))
        thickness += weight[:, None] * ((1 + fullness) * rotated - offset)
        amount += weight
    positions += thickness
    # Fold the palm pad around the shaft under the crossing thumb.
    # Blend out before the nail, wrist seam and the fingers on the far side.
    pad = np.exp(-((positions[:,1] + .008) / .029)**2
                 -((positions[:,2] - .042) / .024)**2
                 -((positions[:,0] - .007) / .024)**2)
    positions[:, 0] -= .007 * pad
    positions[:, 2] -= .005 * pad
    # Let the pad settle onto the index instead of standing above it.
    positions[:, 1] -= .0018 * amount
    radial = positions[:, (0, 2)]
    radius = np.linalg.norm(radial, axis=1)
    seat = np.clip((radius - .0155) / .024, 0, 1) * cup
    # Close around the slimmer leather waist while preserving pad thickness.
    taper = np.clip((.051 - np.abs(positions[:, 1])) / .013, 0, 1)
    inset = .006 * seat + .003 * taper * cup
    radial *= (1 - inset / np.maximum(radius, .001))[:, None]
    positions[:, (0, 2)] = radial
    # Sweep the curled fingertips further around the leather, keeping
    # their distance to the shaft and blending the roll into the knuckles.
    curl = np.zeros(len(positions))
    for f in range(2, 6):
        for j in range(1, 4):
            influence = dict(weights[f'finger{f}-{j}.R'])
            curl += np.array([influence.get(int(k), 0.) for k in used]) * (0.3, 0.8, 1.)[j-1]
    roll = np.radians(11.) * curl
    x, z = positions[:, (0, 2)].T
    positions[:, 0] = x * np.cos(roll) + z * np.sin(roll)
    positions[:, 2] = z * np.cos(roll) - x * np.sin(roll)
    # Round the outer thumb mound towards the shaft, with a shallow
    # hollow proximal to the thumb joint. Leave the gripping pads seated.
    mound = np.exp(-((positions[:, 1] + .020) / .024)**2
                   -((positions[:, 2] - .054) / .021)**2
                   -((positions[:, 0] - .022) / .023)**2)
    positions[:, 0] -= .007 * mound
    positions[:, 2] -= .006 * mound
    # Expose the web behind the thumb. Carry the edge of the index
    # knuckle into the hollow at the base of the thumb.
    web = np.exp(-((positions[:, 1] - .014) / .022)**2
                 -((positions[:, 2] - .010) / .024)**2
                 -((positions[:, 0] - .022) / .016)**2)
    positions[:, 0] += .006 * web
    positions[:, 1] += .004 * web
    # A soft crease where the thumb pad meets the palm.
    fold = np.exp(-((positions[:, 1] + .009) / .024)**2
                  -((positions[:, 2] - .035 + .34 * positions[:, 1]) / .007)**2
                  -((positions[:, 0] + .003) / .016)**2)
    positions[:, 0] += .004 * fold
    # Round the heel below the little finger into the palm. Otherwise
    # the ulnar edge juts out across the front of the leather grip.
    heel = np.exp(-((positions[:, 1] + .044) / .016)**2
                  -((positions[:, 2] - .012) / .022)**2
                  -((positions[:, 0] + .005) / .020)**2)
    positions[:, 0] += .008 * heel
    positions[:, 1] -= .003 * heel
    # The imported forearm extends under the garment. Tuck its hidden
    # end inside the cuff along the same axis as the sleeve.
    axis = elbow - wrist
    axis /= np.linalg.norm(axis)
    along = (positions - wrist) @ axis
    tuck = np.clip((along + .012) / .03, 0., 1.)
    tuck = tuck * tuck * (3 - 2 * tuck)
    positions -= .42 * tuck[:, None] * (positions - wrist - np.outer(along, axis))
    return positions
