"""Offline refinement of the back of the hand, in metres."""
import numpy as np


def refine_hand(rest, wrist, indices):
    # Subdivide only the hand and knuckles, leaving the distal nail beds alone.
    # Split adjacent faces at the same edges, including across UV seams.
    edges = {}
    faces = []
    near = np.linalg.norm(rest - wrist, axis=1) < .103
    for tri in indices:
        for a, b in zip(tri, np.roll(tri, -1)):
            if near[a] and near[b]:
                edges.setdefault(tuple(sorted((a, b))), len(rest) + len(edges))
    for a, b, c in indices:
        for _ in range(3):
            i = edges.get(tuple(sorted((a, b))))
            j = edges.get(tuple(sorted((b, c))))
            k = edges.get(tuple(sorted((c, a))))
            if i is None and j is None and k is None:
                faces.append((a, b, c))
            elif i and j and k:
                faces.extend(((a, i, k), (b, j, i), (c, k, j), (i, j, k)))
            elif i and k is None:
                faces.append((a, i, c))
                faces.extend(((i, b, j), (i, j, c)) if j else ((i, b, c),))
            else:
                a, b, c = b, c, a
                continue
            break
    return np.array(list(edges)), np.asarray(faces)


def interpolate(data, edges):
    return np.concatenate((data, data[edges].mean(axis=1)))


def sculpt(surface, normals, edges, dorsal, wrist, knuckles):
    p = interpolate(surface, edges)
    n = interpolate(normals, edges)
    n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
    # Round the silhouette by projecting each midpoint towards the two
    # endpoint tangent planes. Limit curvature near creases.
    a, b = edges.T
    curvature = ((surface[b] - surface[a]) * (normals[b] - normals[a])).sum(axis=1)
    p[len(surface):] += n[len(surface):] * np.clip(curvature[:, None] * .115, 0., .0012)
    # Extensor tendons fan outward from the wrist and flatten at the knuckles.
    weight = np.clip((n @ dorsal - .32) * 2, 0., 1.)
    gradient = np.zeros_like(n)
    height = np.zeros(len(n))
    for i, end in enumerate(knuckles):
        start = wrist + (i - 1.5) * .008 * (knuckles[-1] - knuckles[0]) / .06
        axis = end - start
        side = np.cross(axis, dorsal)
        side /= np.linalg.norm(side)
        t = (p - start) @ axis / (axis @ axis)
        x = (p - start) @ side
        width = .0034
        relief = .0018 * np.exp(-.5 * (x / width)**2) * weight
        relief *= np.sin(np.pi * np.clip(t, 0., 1.))**.85
        height += relief
        gradient += np.outer(relief * x / width**2, side)
    p += n * height[:, None]
    n += gradient
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return p, n
