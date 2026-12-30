"""Renders the public site's 3D artwork with Blender (pip install bpy==5.3.1, Python 3.13).

  python render.py --out DIR --theme day|night [--only loop,phone] [--samples 64] [--size 1100]

Every hero layer is rendered from one camera on a transparent background, so the browser can
stack them and animate each with CSS transforms. scene.json holds each layer's box and the
path the ball follows, both as fractions of the frame.
"""
import argparse, json, math, os, sys
import bpy
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--theme", default="day")
ap.add_argument("--only", default="")
ap.add_argument("--samples", type=int, default=64)
ap.add_argument("--size", type=int, default=1100)
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
NIGHT = A.theme == "night"

PAL = dict(blue="#0F73DC", ink="#1B2130", white="#F6F7FA", sky="#A9D3FF", mint="#A6EBD0",
           lilac="#CDBDFB", butter="#FFD05E", coral="#FF8D7A", screen="#EAF3FF")
if NIGHT:
    PAL.update(white="#C9D3E6", sky="#1D3F73", mint="#17574F", lilac="#3A2F73", butter="#FFB52E",
               coral="#FF6F59", ink="#0B0F1A", screen="#7DB8FF")


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
_m = {}


def mat(name, rough=None, coat=None):
    key = (name, rough, coat)
    if key in _m:
        return _m[key]
    m = bpy.data.materials.new(str(key))
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(PAL[name])
    b.inputs["Roughness"].default_value = rough if rough is not None else (.22 if NIGHT else .42)
    b.inputs["Coat Weight"].default_value = coat if coat is not None else (.8 if NIGHT else .25)
    b.inputs["Coat Roughness"].default_value = .12 if NIGHT else .3
    if NIGHT and name == "screen":
        b.inputs["Emission Color"].default_value = lin(PAL[name])
        b.inputs["Emission Strength"].default_value = 1.2
    _m[key] = m
    return m


def finish(o, material, smooth=True):
    o.data.materials.append(mat(material) if isinstance(material, str) else material)
    if smooth and o.type == "MESH":
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def bevel(o, w, seg=8):
    m = o.modifiers.new("b", "BEVEL"); m.width = w; m.segments = seg; m.limit_method = "ANGLE"
    o.modifiers.new("n", "WEIGHTED_NORMAL")
    return o


def box(size, loc, material, r=.18, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(bevel(o, r), material)


def cyl(r, h, loc, material, b=.16, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=128, location=loc, rotation=rot)
    return finish(bevel(bpy.context.object, b), material)


def ball(r, loc, material):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=64, ring_count=32, location=loc)
    return finish(bpy.context.object, material)


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new("grp", None); S.collection.objects.link(e)
    for o in objs:
        o.parent = e
    e.location, e.rotation_euler, e.scale = loc, rot, (scale,) * 3
    return objs


# --- camera -----------------------------------------------------------------
AZ, EL = math.radians(45), math.radians(27)
cam_dir = Vector((math.cos(EL) * math.cos(-AZ), math.cos(EL) * math.sin(-AZ), math.sin(EL)))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam)
cam.data.type = "ORTHO"
S.camera = cam
FACE = (math.pi / 2 - EL, 0, math.pi / 2 - AZ)  # an object's +Z turned to the camera, +Y up


def aim(target, scale):
    cam.location = Vector(target) + cam_dir * 30
    cam.rotation_euler = FACE
    cam.data.ortho_scale = scale
    bpy.context.view_layer.update()


# --- pieces -----------------------------------------------------------------
# The connected "co" of the logo, traced from the artwork (pixels, y down).
LOGO = [(247, 404), (208, 380), (165, 374), (112, 388), (72, 430), (58, 490), (74, 552), (117, 594),
        (172, 607), (228, 594), (270, 556), (306, 500), (342, 432), (388, 388), (445, 373), (505, 388),
        (548, 430), (565, 490), (548, 552), (505, 594), (447, 607), (392, 596), (352, 568)]


def loop_points():
    s = 1 / 100
    return [Vector(((x - 311) * s, (490 - y) * s, 0)) for x, y in LOGO]


def make_loop():
    c = bpy.data.curves.new("co", "CURVE"); c.dimensions = "3D"; c.resolution_u = 24; c.use_fill_caps = True
    sp = c.splines.new("NURBS"); pts = loop_points(); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    sp.use_endpoint_u = True; sp.order_u = 4
    c.bevel_depth = .33; c.bevel_resolution = 16
    o = bpy.data.objects.new("co", c); S.collection.objects.link(o)
    finish(o, "blue")
    ends = [ball(.33, pts[0], "blue"), ball(.33, pts[-1], "blue")]
    return [o] + ends


def curve_samples(n=60):
    """Even arc-length samples of the loop centre line."""
    tmp = make_loop(); deps = bpy.context.evaluated_depsgraph_get()
    crv = tmp[0].data.copy(); crv.bevel_depth = 0; t = bpy.data.objects.new("t", crv); S.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = t.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    vs = [v.co.copy() for v in me.vertices]
    for o in tmp + [t]:
        bpy.data.objects.remove(o)
    d = [0]
    for a, b in zip(vs, vs[1:]):
        d.append(d[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n + 1):
        w = d[-1] * i / n
        while j < len(d) - 2 and d[j + 1] < w:
            j += 1
        f = 0 if d[j + 1] == d[j] else (w - d[j]) / (d[j + 1] - d[j])
        out.append(vs[j].lerp(vs[j + 1], max(0, min(1, f))))
    return out


def make_phone():
    o = [box((1.5, 3, .26), (0, 0, 0), "ink", .13)]
    o[0].modifiers["b"].width = .12
    o.append(box((1.32, 2.8, .06), (0, 0, .13), "screen", .03))
    o.append(box((.42, .09, .05), (0, 1.24, .18), "ink", .02))
    o.append(box((1.08, .82, .12), (0, .66, .2), "blue", .05))
    for x, c in ((-.29, "butter"), (.29, "mint")):
        o.append(box((.5, .5, .12), (x, -.14, .2), c, .05))
    o.append(box((1.08, .3, .12), (0, -.68, .2), "white", .05))
    o.append(box((1.08, .3, .12), (0, -1.08, .2), "coral", .05))
    return o


def make_window():
    o = [box((3.2, 2.3, .26), (0, 0, 0), "white", .12), box((3.2, .46, .1), (0, .92, .13), "lilac", .045)]
    for i, c in enumerate(("coral", "butter", "mint")):
        o.append(ball(.09, (-1.32 + i * .26, .92, .2), c))
    for y, x, w, c in ((.38, -.75, 1.1, "blue"), (.38, .3, .7, "sky"), (0, -.45, 1.1, "coral"), (0, .75, .8, "lilac"),
                       (-.38, -.45, .7, "mint"), (-.38, .5, .9, "sky"), (-.76, -.85, .9, "blue")):
        o.append(box((w, .2, .12), (x, y, .17), c, .055))
    return o


def make_gear(r=1, teeth=9, material="butter", h=.42):
    bpy.ops.object.select_all(action="DESELECT")
    prof = []
    for i in range(teeth):
        a0 = 2 * math.pi * i / teeth; st = 2 * math.pi / teeth
        for f, rr in ((-.27, .78), (-.19, 1), (.19, 1), (.27, .78)):
            prof.append((r * rr * math.cos(a0 + f * st), r * rr * math.sin(a0 + f * st)))
    n = len(prof)
    me = bpy.data.meshes.new("g")
    me.from_pydata([(x, y, -h / 2) for x, y in prof] + [(x, y, h / 2) for x, y in prof], [],
                   [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    g = bpy.data.objects.new("g", me); S.collection.objects.link(g)
    bpy.ops.mesh.primitive_cylinder_add(radius=r * .34, depth=3, vertices=64)
    cut = bpy.context.object; cut.hide_render = True; cut["cutter"] = 1
    b = g.modifiers.new("h", "BOOLEAN"); b.object = cut; b.operation = "DIFFERENCE"
    bevel(g, .07 * r, 5); finish(g, material)
    return [g, cut]


def make_cloud(material="white"):
    mb = bpy.data.metaballs.new("cl"); mb.resolution = mb.render_resolution = .05; mb.threshold = .25
    for x, y, r in ((-1.05, -.2, .85), (-.4, .32, 1.1), (.5, .12, .95), (1.12, -.24, .75), (0, -.28, .95)):
        e = mb.elements.new(); e.co = (x, y, 0); e.radius = r
    o = bpy.data.objects.new("cl", mb); S.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    m = bpy.data.objects.new("cloud", me); S.collection.objects.link(m)
    me.materials.clear()
    return [finish(m, material)]


def make_blob(material="butter"):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=220, ring_count=140)
    o = bpy.context.object
    for v in o.data.vertices:
        p = v.co.normalized(); tw = math.atan2(p.y, p.x) + p.z * 1.5
        f = 1 + .1 * math.sin(tw * 4) * (1 - p.z * p.z) + .12 * noise.noise(p * 1.3)
        v.co = Vector((p.x * f, p.y * f, p.z * .98))
    return [finish(o, material)]


def make_cubes():
    o = []
    for x, y, z, c in ((0, 0, 0, "mint"), (1.04, 0, 0, "blue"), (0, -1.04, 0, "lilac"), (0, 0, 1.04, "butter"), (1.04, -1.04, 0, "white")):
        o.append(box((1, 1, 1), (x, y, z), c, .13))
    return o


# --- light ------------------------------------------------------------------
def area(loc, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new("a", l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()


w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]
if NIGHT:
    bg.inputs[0].default_value = (.10, .16, .34, 1); bg.inputs[1].default_value = .55
    area((-7, -9, 11), 5, 1500, (.85, .92, 1)); area((10, 8, 5), 5, 2200, (.25, .5, 1)); area((-9, 8, 4), 4, 1100, (.65, .4, 1))
else:
    bg.inputs[0].default_value = (.93, .96, 1, 1); bg.inputs[1].default_value = .62
    area((-5, -9, 12), 7, 1500, (1, .97, .93)); area((11, -3, 6), 8, 380, (.86, .93, 1))

S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = A.samples
S.cycles.use_denoising = True; S.cycles.max_bounces = 6
S.render.film_transparent = True
S.view_settings.view_transform = "Standard"
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"
S.render.resolution_x = S.render.resolution_y = A.size


def shoot(path):
    S.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("rendered", os.path.basename(path), flush=True)


def fade_edges(path, m=.16):
    """The floor shadow must dissolve before it reaches the frame, or the frame shows."""
    import numpy as np
    im = bpy.data.images.load(path); W, H = im.size
    px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    ax = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * m), 0, 1)
    k = np.outer(ax(H), ax(W)); k = k * k * (3 - 2 * k)
    a = px[..., 3]; floor_only = a < .97
    a[floor_only] = np.clip(a[floor_only] - .03, 0, 1) * k[floor_only] * .8
    im.pixels.foreach_set(px.ravel()); im.filepath_raw = path; im.file_format = "PNG"; im.save()


ONLY = set(filter(None, A.only.split(",")))
want = lambda n: not ONLY or n in ONLY

# --- hero scene ---------------------------------------------------------------
base = [cyl(1.6, .9, (0, 0, .45), "sky", .18),
        box((2.0, 2.0, 1.75), (-2.55, -.15, .875), "lilac", .26),
        box((1.7, 1.7, .8), (-.55, -2.75, .4), "mint", .22),
        cyl(1.05, 1.5, (1.1, 2.65, .75), "butter", .2),
        box((1.35, 1.35, 1.1), (2.55, -.35, .55), "white", .2)]
LOOP_AT, LOOP_ROT = Vector((0, 0, 5.05)), (FACE[0] - .28, .0, FACE[2] - .22)
layers = {
    "cloud": group(make_cloud("sky" if NIGHT else "white"), (1.3, 2.85, 2.95), FACE, .8),
    "blob": group(make_blob("coral" if NIGHT else "butter"), (-2.55, -.15, 2.85), (0, 0, 0), 1.0),
    "phone": group(make_phone(), (.1, -.1, 2.2), (FACE[0] - .02, .0, FACE[2] - .3), .84),
    "gear": group(make_gear(material="coral" if not NIGHT else "blue"), (2.55, -.35, 1.98), FACE, .86),
    "loop": group(make_loop(), LOOP_AT, LOOP_ROT, 1.12),
}
bpy.context.view_layer.update()
TARGET, SCALE = (0, 0, 2.62), 9.7
aim(TARGET, SCALE)

L = layers["loop"][0].matrix_world.copy()
samples = curve_samples(72)
aim(TARGET, SCALE)
R = .3
path = []
for p in samples:
    q = world_to_camera_view(S, cam, L @ (p + Vector((0, 0, .33 + R * .8))))
    path.append([round(q.x, 4), round(1 - q.y, 4)])
start = L @ (samples[0] + Vector((0, 0, .33 + R * .8)))
layers["ball"] = [ball(R * 1.12, start, "ink" if not NIGHT else "butter")]

bpy.ops.mesh.primitive_plane_add(size=60)
floor = bpy.context.object; floor.is_shadow_catcher = True
everything = base + [o for v in layers.values() for o in v]

hero = [n for n in ["base", *layers] if want(n)]
for n in hero:
    vis = base if n == "base" else layers[n]
    for o in everything:
        if o.get("cutter"):
            continue
        on = o in vis
        if n == "base":
            o.hide_render = False; o.visible_camera = on
            o.visible_diffuse = o.visible_glossy = on
        else:
            o.hide_render = not on; o.visible_camera = o.visible_diffuse = o.visible_glossy = True
    floor.hide_render = n != "base"
    shoot(f"{A.out}/{n}.png")
    if n == "base":
        fade_edges(f"{A.out}/{n}.png")
json.dump({"path": path}, open(f"{A.out}/path.json", "w"))

# --- one picture per service ----------------------------------------------------
icons = {
    "s-window": lambda: group(make_window(), (0, 0, 0), (FACE[0] - .12, .0, FACE[2] - .5), 1),
    "s-ai": lambda: group(make_blob(), (0, 0, 0), (0, 0, 0), 1.25) + [ball(.27, (1.2, -1.05, 1.15), "blue"), ball(.16, (-1.1, -1.35, -.45), "coral")],
    "s-gears": lambda: group(make_gear(1.15, 10, "blue"), (-.5, -.5, .35), FACE) + group(make_gear(.74, 7, "coral"), (.76, .76, -.75), FACE),
    "s-cubes": lambda: group(make_cubes(), (-.5, .5, -.7), (0, 0, 0), 1.05),
    "s-cloud": lambda: group(make_cloud("sky" if not NIGHT else "white"), (0, 0, 0), (FACE[0], 0, FACE[2] - .3), 1.12),
    "s-phone": lambda: group(make_phone(), (0, 0, 0), (FACE[0] - .1, .0, FACE[2] + .5), 1.02),
}
for c in ("sky", "lilac", "mint", "butter", "coral", "white"):
    icons[f"p-{c}"] = lambda c=c: [cyl(1.7, .62, (0, 0, 0), c, .2)]
todo = [n for n in icons if want(n)]
if todo:
    for o in everything:
        o.hide_render = True
    floor.hide_render = True
    aim((0, 0, 0), 4.4)
    S.render.resolution_x = S.render.resolution_y = int(A.size * .5)
    for n in todo:
        obs = icons[n](); shoot(f"{A.out}/{n}.png")
        for o in obs:
            o.hide_render = True
