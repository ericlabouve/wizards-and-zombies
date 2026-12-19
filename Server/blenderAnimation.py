"""Nightward's trusted headless animator. Only numerical rig data crosses stdin."""
import json
import math
import sys

import bpy


def animate(data):
    if bpy.app.version < (4, 4, 0):
        raise RuntimeError("Blender 4.4 or newer required")
    # Units are the game's local XYZ offsets, degrees and uniform growth.
    # Map to whole millisecond frames so closely spaced authored keys survive.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    result = []
    for index, keys in data:
        joint = bpy.data.objects.new(f"Joint_{index}", None)
        bpy.context.scene.collection.objects.link(joint)
        for time, x, y, z, rx, ry, rz, scale in keys:
            joint.location = (x, y, z)
            joint.rotation_euler = tuple(map(math.radians, (rx, ry, rz)))
            joint.scale = (scale,) * 3
            for prop in ("location", "rotation_euler", "scale"):
                joint.keyframe_insert(data_path=prop, frame=round(time * 1000))
        action = joint.animation_data.action
        strip = action.layers[0].strips[0]
        curves = {}
        for curve in strip.channelbag(joint.animation_data.action_slot).fcurves:
            for point in curve.keyframe_points:
                point.interpolation = "BEZIER"
                point.handle_left_type = point.handle_right_type = "AUTO_CLAMPED"
            curve.update()
            curves[curve.data_path, curve.array_index] = curve
        def sample(ms):
            row = [ms / 1000]
            row.extend(curves["location", i].evaluate(ms) for i in range(3))
            row.extend(math.degrees(curves["rotation_euler", i].evaluate(ms)) for i in range(3))
            row.append(curves["scale", 0].evaluate(ms))
            return [round(n, 3) for n in row]
        baked = []
        for k, key in enumerate(keys):
            left = round(key[0] * 1000)
            baked.append(sample(left))
            if k + 1 == len(keys):
                continue
            right = round(keys[k + 1][0] * 1000)
            if right - left >= 80 and key[1:] != keys[k + 1][1:]:
                for i in (1, 2):
                    baked.append(sample(round(left + (right - left) * i / 3)))
        result.append([index, baked])
    return result


if __name__ == "__main__":
    tracks = animate(json.load(sys.stdin))
    print("NIGHTWARD_BAKE " + json.dumps(tracks, separators=(",", ":"), allow_nan=False), flush=True)
