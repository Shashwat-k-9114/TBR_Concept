"""
The Believing Room — venue built in Blender (bpy 4.5).
Z-up here; the glTF exporter converts to Y-up (three.js z = -blender y).
Layout (metres): stage toward +Y, audience toward -Y, Hall of Fame through the left wall, five doors on the back wall.
Run: bvenv/bin/python build_venue.py [--render] [--bake]
"""
import bpy, bmesh, math, os, sys, json
from mathutils import Vector, Matrix

A = "/home/claude/assets-src/ph"
TEX = f"{A}/tex"
OUT = "/home/claude/blend/out"
os.makedirs(OUT + "/gltf", exist_ok=True)
DO_RENDER = "--render" in sys.argv
DO_BAKE = "--bake" in sys.argv

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col_static = bpy.data.collections.new("Static"); scene.collection.children.link(col_static)
col_props = bpy.data.collections.new("Props"); scene.collection.children.link(col_props)
col_render_only = bpy.data.collections.new("RenderOnly"); scene.collection.children.link(col_render_only)

# ------------------------------------------------------------------ materials
_imgs = {}
def img(path, non_color=False):
    if path in _imgs: return _imgs[path]
    im = bpy.data.images.load(path); im.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    _imgs[path] = im; return im

def pbr(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, tex=None, tint=None, emit=None, emit_strength=0.0, normal_strength=1.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = emit_strength
    if tex:
        uv = nt.nodes.new("ShaderNodeUVMap"); uv.uv_map = "UVMap"
        d = nt.nodes.new("ShaderNodeTexImage"); d.image = img(f"{TEX}/{tex}_Diffuse.jpg")
        nt.links.new(uv.outputs[0], d.inputs[0])
        if tint:
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
            mix.inputs[0].default_value = 1.0
            nt.links.new(d.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = (*tint, 1)
            nt.links.new(mix.outputs[2], b.inputs["Base Color"])
        else:
            nt.links.new(d.outputs[0], b.inputs["Base Color"])
        if os.path.exists(f"{TEX}/{tex}_Rough.jpg"):
            r = nt.nodes.new("ShaderNodeTexImage"); r.image = img(f"{TEX}/{tex}_Rough.jpg", True)
            nt.links.new(uv.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Roughness"])
        if os.path.exists(f"{TEX}/{tex}_nor_gl.jpg"):
            n = nt.nodes.new("ShaderNodeTexImage"); n.image = img(f"{TEX}/{tex}_nor_gl.jpg", True)
            nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs[0].default_value = normal_strength
            nt.links.new(uv.outputs[0], n.inputs[0]); nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs["Normal"])
    return m

M = {
    "carpet": pbr("Carpet", tex="velour_velvet", tint=(0.33, 0.12, 0.46), rough=0.9),
    "velvet": pbr("Velvet", tex="velour_velvet", tint=(0.42, 0.13, 0.58), rough=0.85),
    "seatvelvet": pbr("SeatVelvet", tex="velour_velvet", tint=(0.48, 0.14, 0.62), rough=0.8),
    "jacquard": pbr("WallJacquard", tex="quatrefoil_jacquard_fabric", tint=(0.55, 0.3, 0.72), rough=0.7),
    "plaster": pbr("Plaster", tex="painted_plaster_wall", tint=(0.93, 0.86, 0.76), rough=0.85),
    "plum": pbr("PlumPaint", color=(0.12, 0.04, 0.18), rough=0.6),
    "stage": pbr("StageFloor", tex="dark_wooden_planks", rough=0.45),
    "walnut": pbr("Walnut", tex="black_walnut_veneer_01", rough=0.35),
    "marble": pbr("Marble", tex="marble_01", rough=0.15),
    "gold": pbr("Gold", color=(0.86, 0.63, 0.25), rough=0.22, metal=1.0),
    "brass": pbr("Brass", color=(0.75, 0.55, 0.28), rough=0.3, metal=1.0),
    "black": pbr("BlackVelvet", color=(0.012, 0.01, 0.014), rough=0.95),
    "metal_dark": pbr("DarkMetal", color=(0.05, 0.05, 0.06), rough=0.35, metal=1.0),
    "rubber": pbr("Rubber", color=(0.02, 0.02, 0.02), rough=0.7),
    "camera_body": pbr("CameraBody", color=(0.035, 0.035, 0.04), rough=0.45, metal=0.3),
    "glass": pbr("LensGlass", color=(0.02, 0.03, 0.05), rough=0.05, metal=0.0),
    "screen": pbr("LEDScreen", color=(0.02, 0.01, 0.03), rough=0.3, emit=(0.6, 0.35, 0.9), emit_strength=1.0),
    "monitor": pbr("CamMonitor", color=(0.02, 0.02, 0.02), rough=0.3, emit=(0.9, 0.8, 0.6), emit_strength=0.8),
    "tally": pbr("Tally", color=(0.4, 0.02, 0.02), rough=0.3, emit=(1, 0.05, 0.02), emit_strength=6),
    "lamp": pbr("BeliefLamp", color=(0.9, 0.7, 0.3), rough=0.2, emit=(1, 0.7, 0.3), emit_strength=0.0),
    "doorglow": pbr("DoorGlow", color=(1, 0.85, 0.6), emit=(1, 0.82, 0.55), emit_strength=3),
    "sign": pbr("SignPlate", color=(0.08, 0.03, 0.12), rough=0.4),
    "paper": pbr("Paper", color=(0.95, 0.92, 0.86), rough=0.9),
}

# ------------------------------------------------------------------ helpers
def link(obj, col=None):
    for c in obj.users_collection: c.objects.unlink(obj)
    (col or col_static).objects.link(obj); return obj

def world_uv(obj, tile=1.0):
    """Box-project UVs in world metres (so textures tile at a real scale)."""
    me = obj.data; bm = bmesh.new(); bm.from_mesh(me)
    uvl = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    mw = obj.matrix_world
    for f in bm.faces:
        n = (mw.to_3x3() @ f.normal); ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = mw @ l.vert.co
            u, v = [(p.y, p.z), (p.x, p.z), (p.x, p.y)][ax]
            l[uvl].uv = (u / tile, v / tile)
    bm.to_mesh(me); bm.free()

def box(name, x0, x1, y0, y1, z0, z1, mat, tile=1.0, col=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    o.scale = (x1 - x0, y1 - y0, z1 - z0); o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.context.view_layer.update()
    apply_tf(o); world_uv(o, tile); o.data.materials.append(mat); return link(o, col)

def apply_tf(o):
    me = o.data; me.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)

def cyl(name, r, h, loc, mat, rot=(0, 0, 0), verts=32, r2=None, col=None, cap=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot, end_fill_type="NGON" if cap else "NOTHING")
    o = bpy.context.object; o.name = name; o.data.materials.append(mat); return link(o, col)

def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); o = bpy.context.object; o.name = name; return o

def smooth(o, angle=40):
    for p in o.data.polygons: p.use_smooth = True
    try:
        mod = o.modifiers.new("ws", "WEIGHTED_NORMAL")
    except Exception: pass

_gl_cache = {}
def _copy_tree(o, parent, made):
    c = o.copy()  # linked: shares mesh data so the exporter writes it once
    scene.collection.objects.link(c); c.parent = parent
    if parent is not None: c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
    made.append(c)
    for ch in o.children: _copy_tree(ch, c, made)
    return c

def import_gltf(path, name, loc, rot_z=0.0, scale=1.0, col=None):
    root = bpy.data.objects.new(name, None); scene.collection.objects.link(root)
    if path not in _gl_cache:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            if o.parent is None: o.parent = root
        _gl_cache[path] = root
        made = new
    else:
        tpl = _gl_cache[path]; made = []
        for ch in tpl.children: _copy_tree(ch, root, made)
    root.location = loc; root.rotation_euler = (0, 0, rot_z); root.scale = (scale, scale, scale)
    for o in [root] + made: link(o, col or col_props)
    return root, made

# ------------------------------------------------------------------ the house
W2 = 12.0           # half width
FRONT = 4.0         # stage front edge (y)
BACK = -16.0        # back wall (y)
H = 11.0            # ceiling height

box("HouseFloor", -W2, W2, BACK, FRONT + 0.6, -0.1, 0.0, M["carpet"], tile=1.2)
# raked rows
rows = []
for r in range(10):
    y1 = -1.4 - r * 1.05; y0 = y1 - 1.05; z = 0.18 * r
    if r > 0: rows.append(box(f"Riser{r}", -W2, W2, y0, y1, 0, z, M["carpet"], tile=1.2))
box("RiserBack", -W2, W2, BACK, -1.4 - 10 * 1.05, 0, 0.18 * 10, M["carpet"], tile=1.2)

# walls: plaster with jacquard panels between gold pilasters
box("WallL_a", -W2 - 0.4, -W2, BACK, -11.5, 0, H, M["plaster"], tile=2.5)
box("WallL_b", -W2 - 0.4, -W2, -3.5, FRONT + 1, 0, H, M["plaster"], tile=2.5)
box("WallL_c", -W2 - 0.4, -W2, -11.5, -3.5, 5.7, H, M["plaster"], tile=2.5)
box("WallR", W2, W2 + 0.4, BACK, FRONT + 1, 0, H, M["plaster"], tile=2.5)
box("WallBack", -W2, W2, BACK - 0.4, BACK, 0, H, M["plaster"], tile=2.5)
box("Ceiling", -W2 - 0.4, W2 + 0.4, BACK - 0.4, FRONT + 1, H, H + 0.3, M["plum"], tile=3)
for side in (-1, 1):
    xw = side * (W2 - 0.02)
    for i, (ya, yb) in enumerate([(-14.5, -10.5), (-9.5, -5.5), (-4.5, -0.5), (0.5, 3.5)]):
        if side == -1 and i == 1:  # the Hall of Fame opening
            continue
        box(f"Panel{side}_{i}", xw - 0.06 * side - 0.03, xw - 0.06 * side + 0.03, ya, yb, 1.2, 7.6, M["jacquard"], tile=1.6)
    for yp in (-15, -10, -5, 0, 4):
        if side == -1 and yp in (-10, -5): continue
        box(f"Pilaster{side}_{yp}", xw - 0.18 if side > 0 else xw, xw if side > 0 else xw + 0.18, yp - 0.22, yp + 0.22, 0, 9.2, M["gold"])
    for ya, yb in ([(BACK, FRONT)] if side > 0 else [(BACK, -11.5), (-3.5, FRONT)]):
        box(f"Dado{side}_{ya}", xw - 0.08 if side > 0 else xw, xw if side > 0 else xw + 0.08, ya, yb, 1.0, 1.12, M["gold"])
    box(f"Cornice{side}", xw - 0.25 if side > 0 else xw, xw if side > 0 else xw + 0.25, BACK, FRONT + 1, 9.2, 9.55, M["gold"])

# ------------------------------------------------------------------ the stage
SZ = 1.1
box("StageDeck", -9, 9, FRONT, 15, 0, SZ, M["stage"], tile=2.0)
box("StageSkirt", -9, 9, FRONT - 0.04, FRONT, 0, SZ - 0.06, M["velvet"], tile=1.0)
box("StageLip", -9.05, 9.05, FRONT - 0.08, FRONT + 0.12, SZ - 0.06, SZ + 0.02, M["gold"])
for x in (-9.6, 9.6):  # steps down to the house
    for s in range(4):
        box(f"Step{x}_{s}", x - 0.6, x + 0.6, FRONT - 1.2 + s * 0.3, FRONT + 0.4, 0, SZ * (s + 1) / 4, M["stage"], tile=1.5)
# proscenium
PY = FRONT + 0.6
box("ProscL", -W2, -8, PY, PY + 0.8, 0, H, M["plum"], tile=3)
box("ProscR", 8, W2, PY, PY + 0.8, 0, H, M["plum"], tile=3)
box("ProscTop", -8, 8, PY, PY + 0.8, 9, H, M["plum"], tile=3)
for x in (-8.15, 8.0):
    box(f"ProscGold{x}", x, x + 0.15, PY - 0.12, PY + 0.8, SZ, 9.1, M["gold"])
box("ProscGoldTop", -8.15, 8.15, PY - 0.12, PY + 0.8, 8.95, 9.15, M["gold"])
box("ProscCrest", -1.6, 1.6, PY - 0.1, PY, 9.25, 10.6, M["plum"])  # the emblem plinth (logo added live)
# valance: a swagged pelmet above the opening
bpy.ops.mesh.primitive_grid_add(x_subdivisions=180, y_subdivisions=8, size=1)
val = bpy.context.object; val.name = "Valance"
for v in val.data.vertices:
    u, t = v.co.x + 0.5, v.co.y + 0.5
    v.co = Vector(((u - 0.5) * 16.2, PY - 0.25 - 0.12 * math.sin(u * math.pi * 18) * (1 - t * 0.5), 9.0 - (1 - t) * (1.1 + 0.35 * abs(math.sin(u * math.pi * 4)))))
val.data.materials.append(M["velvet"]); world_uv(val, 1.0); smooth(val); link(val)
box("ValanceFringe", -8.1, 8.1, PY - 0.42, PY - 0.3, 7.82, 7.9, M["gold"])
# masking legs and back wall
for x in (-8.6, 8.6):
    for yy in (8, 11.5):
        box(f"Leg{x}_{yy}", x - 0.8, x + 0.8, yy, yy + 0.08, SZ, 9.5, M["black"])
box("StageBackWall", -9, 9, 14.9, 15.2, SZ, H, M["black"])
box("LEDScreen", -5.2, 5.2, 14.82, 14.9, 3.0, 8.4, M["screen"])
box("LEDFrame", -5.35, 5.35, 14.86, 14.92, 2.85, 8.55, M["metal_dark"])
# lighting truss + fixtures (props)
for yy in (6.2, 10.5):
    box(f"Truss{yy}", -8, 8, yy - 0.12, yy + 0.12, 9.4, 9.64, M["metal_dark"], col=col_props)

# ------------------------------------------------------------------ the microphone (on stage)
MIC = Vector((0, 7.6, SZ))
cyl("MicBase", 0.16, 0.03, MIC + Vector((0, 0, 0.015)), M["metal_dark"], col=col_props)
cyl("MicPole", 0.012, 1.42, MIC + Vector((0, 0, 0.74)), M["metal_dark"], col=col_props)
cyl("MicClutch", 0.02, 0.07, MIC + Vector((0, 0, 1.2)), M["gold"], col=col_props)
# head added live in three.js (gold, interactive)

# ------------------------------------------------------------------ the panel desk (house floor, facing the stage)
DY = 1.9
box("DeskTop", -3.8, 3.8, DY - 0.5, DY + 0.5, 0.74, 0.79, M["walnut"], tile=1.4)
box("DeskFront", -3.8, 3.8, DY + 0.44, DY + 0.5, 0.0, 0.74, M["walnut"], tile=1.4)
box("DeskSideL", -3.8, -3.72, DY - 0.5, DY + 0.5, 0, 0.74, M["walnut"], tile=1.4)
box("DeskSideR", 3.72, 3.8, DY - 0.5, DY + 0.5, 0, 0.74, M["walnut"], tile=1.4)
box("DeskGoldBand", -3.82, 3.82, DY + 0.5, DY + 0.53, 0.66, 0.7, M["gold"])
box("DeskGoldBand2", -3.82, 3.82, DY + 0.5, DY + 0.53, 0.06, 0.1, M["gold"])
seats_x = [-2.7, -0.9, 0.9, 2.7]
for i, x in enumerate(seats_x):
    box(f"Nameplate{i}", x - 0.32, x + 0.32, DY + 0.22, DY + 0.26, 0.79, 0.93, M["sign"], col=col_props)
    lamp = cyl(f"BeliefLamp{i}", 0.09, 0.05, (x + 0.55, DY + 0.1, 0.815), M["lamp"], col=col_props)
    cyl(f"BeliefLampBase{i}", 0.11, 0.025, (x + 0.55, DY + 0.1, 0.8), M["brass"], col=col_props)
# armchairs (Poly Haven, scanned), turned to face the stage
chair_path = "/home/claude/assets-src/chairgl/chair.json"
for i, x in enumerate(seats_x):
    import_gltf(chair_path, f"PanelChair{i}", (x, DY - 0.95, 0), rot_z=math.pi, scale=1.05)

# ------------------------------------------------------------------ audience seats (joined)
def make_seat():
    parts = []
    parts.append(box("s_cush", -0.26, 0.26, -0.24, 0.24, 0.40, 0.52, M["seatvelvet"], tile=0.6))
    parts.append(box("s_back", -0.27, 0.27, -0.32, -0.2, 0.42, 1.05, M["seatvelvet"], tile=0.6))
    parts.append(box("s_armL", -0.31, -0.27, -0.3, 0.2, 0.0, 0.66, M["walnut"], tile=0.6))
    parts.append(box("s_armR", 0.27, 0.31, -0.3, 0.2, 0.0, 0.66, M["walnut"], tile=0.6))
    parts.append(box("s_armTopL", -0.33, -0.25, -0.32, 0.24, 0.64, 0.68, M["gold"]))
    parts.append(box("s_armTopR", 0.25, 0.33, -0.32, 0.24, 0.64, 0.68, M["gold"]))
    s = join(parts, "SeatProto"); return s
proto = make_seat()
seat_objs = []
for r in range(10):
    yc = -1.4 - r * 1.05 - 0.5; z = 0.18 * r
    for side in (-1, 1):
        for k in range(14):
            x = side * (1.0 + 0.62 * k + 0.31)
            if abs(x) > W2 - 0.8: continue
            o = proto.copy(); o.data = proto.data.copy(); o.location = (x, yc, z)
            scene.collection.objects.link(o); link(o); seat_objs.append(o)
bpy.data.objects.remove(proto, do_unlink=True)
bpy.context.view_layer.update()
for o in seat_objs: apply_tf(o)
seats = join(seat_objs, "AudienceSeats"); world_uv(seats, 0.6); smooth(seats)

# ------------------------------------------------------------------ cinema camera rig (centre aisle)
def bevel(o, w=0.006, seg=3):
    m = o.modifiers.new("bv", "BEVEL"); m.width = w; m.segments = seg; m.limit_method = "ANGLE"
    for p in o.data.polygons: p.use_smooth = True
    try: o.data.set_sharp_from_angle(angle=math.radians(35))
    except Exception: pass
    return o
def bbox(name, cx, cy, cz, sx, sy, sz, mat, w=0.006):
    return bevel(box(name, cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, mat, col=col_props), w)
def ycyl(name, r, l, x, y0, z, mat, verts=40):  # a cylinder along +Y starting at y0
    o = cyl(name, r, l, (x, y0 + l / 2, z), mat, rot=(math.pi / 2, 0, 0), verts=verts, col=col_props)
    return bevel(o, min(0.004, r * 0.2), 2)
M["anod"] = pbr("Anodised", color=(0.03, 0.03, 0.035), rough=0.42, metal=0.6)
M["anod2"] = pbr("AnodisedGrey", color=(0.12, 0.12, 0.13), rough=0.38, metal=0.8)
M["knurl"] = pbr("Knurl", color=(0.02, 0.02, 0.02), rough=0.8)
M["cf"] = pbr("CarbonLeg", color=(0.04, 0.04, 0.045), rough=0.3, metal=0.2)
M["red"] = pbr("RecRed", color=(0.6, 0.03, 0.03), rough=0.35)
CR = Vector((0.0, -4.2, 0.0))
H0 = 1.30  # head height
# tripod: two-stage legs, mid-level spreader, rubber feet
for k, a in enumerate((math.pi / 2 + 0.0, math.pi / 2 + 2.094, math.pi / 2 + 4.189)):
    d = Vector((math.cos(a), math.sin(a), 0))
    top = CR + Vector((0, 0, H0 - 0.08)) + d * 0.09; foot = CR + d * 0.62
    v = top - foot; L = v.length; mid = foot + v * 0.5
    for name, r, frac0, frac1, mat in (("Upper", 0.024, 0.45, 1.0, M["cf"]), ("Lower", 0.016, 0.0, 0.5, M["anod2"])):
        p0 = foot + v * frac0; p1 = foot + v * frac1; c = (p0 + p1) / 2
        o = cyl(f"Leg{name}{k}", r, (p1 - p0).length, c, mat, verts=20, col=col_props)
        o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(v.normalized())
    lock = cyl(f"LegLock{k}", 0.03, 0.06, foot + v * 0.47, M["anod"], verts=20, col=col_props)
    lock.rotation_mode = "QUATERNION"; lock.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(v.normalized())
    cyl(f"Foot{k}", 0.03, 0.035, foot + Vector((0, 0, 0.017)), M["rubber"], verts=20, col=col_props)
    sp0 = CR + Vector((0, 0, 0.5)); sp1 = foot + v * 0.36
    sv = sp1 - sp0
    sp = cyl(f"Spreader{k}", 0.009, sv.length, (sp0 + sp1) / 2, M["anod2"], verts=12, col=col_props)
    sp.rotation_mode = "QUATERNION"; sp.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(sv.normalized())
cyl("SpreaderHub", 0.04, 0.05, CR + Vector((0, 0, 0.5)), M["anod"], col=col_props)
bevel(cyl("TripodCrown", 0.11, 0.07, CR + Vector((0, 0, H0 - 0.06)), M["anod"], col=col_props))
bevel(cyl("Bowl", 0.075, 0.06, CR + Vector((0, 0, H0)), M["anod2"], col=col_props))
bevel(cyl("FluidHead", 0.085, 0.11, CR + Vector((0, 0, H0 + 0.085)), M["anod"], col=col_props), 0.01)
bbox("HeadTilt", 0, CR.y, H0 + 0.16, 0.16, 0.14, 0.05, M["anod"], 0.008)
cyl("HeadKnobL", 0.028, 0.03, (-0.1, CR.y, H0 + 0.09), M["knurl"], rot=(0, math.pi / 2, 0), col=col_props)
cyl("HeadKnobR", 0.028, 0.03, (0.1, CR.y, H0 + 0.09), M["knurl"], rot=(0, math.pi / 2, 0), col=col_props)
# pan bar sweeping back to the operator
pb0 = Vector((0.07, CR.y - 0.05, H0 + 0.14)); pb1 = Vector((0.32, CR.y - 0.62, H0 - 0.05))
pv = pb1 - pb0
o = cyl("PanBar", 0.012, pv.length, (pb0 + pb1) / 2, M["anod2"], verts=16, col=col_props)
o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(pv.normalized())
g0 = pb0 + pv * 0.65; o = cyl("PanGrip", 0.017, pv.length * 0.35, g0 + pv * 0.175, M["rubber"], verts=16, col=col_props)
o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(pv.normalized())
# baseplate, rods
Z0 = H0 + 0.2
bbox("Baseplate", 0, CR.y + 0.02, Z0, 0.13, 0.32, 0.025, M["anod2"], 0.004)
for x in (-0.03, 0.03):
    ycyl(f"Rod{x}", 0.0075, 0.46, x, CR.y + 0.02, Z0 - 0.02, M["anod2"], 16)
# body
BZ = Z0 + 0.125
body = bbox("CamBody", 0, CR.y + 0.0, BZ, 0.15, 0.27, 0.21, M["anod"], 0.012)
bbox("CamSidePanel", -0.077, CR.y - 0.01, BZ, 0.006, 0.2, 0.15, M["anod2"], 0.002)
for i in range(6):
    bbox(f"Vent{i}", 0.077, CR.y - 0.08 + i * 0.018, BZ + 0.02, 0.004, 0.008, 0.1, M["knurl"], 0.001)
for i, (yy, zz) in enumerate([(-0.06, -0.05), (-0.03, -0.05), (0.0, -0.05), (0.03, -0.05)]):
    cyl(f"Btn{i}", 0.007, 0.006, (-0.082, CR.y + yy, BZ + zz), M["anod2"], rot=(0, math.pi / 2, 0), verts=12, col=col_props)
cyl("RecButton", 0.009, 0.006, (-0.082, CR.y + 0.07, BZ + 0.06), M["red"], rot=(0, math.pi / 2, 0), verts=16, col=col_props)
# top handle
bbox("HandlePostF", 0, CR.y + 0.09, BZ + 0.13, 0.03, 0.025, 0.05, M["anod"], 0.004)
bbox("HandlePostB", 0, CR.y - 0.09, BZ + 0.13, 0.03, 0.025, 0.05, M["anod"], 0.004)
ycyl("HandleBar", 0.016, 0.26, 0, CR.y - 0.13, BZ + 0.165, M["rubber"], 20)
cyl("TallyLight", 0.008, 0.012, (0, CR.y + 0.132, BZ + 0.165), M["tally"], rot=(math.pi / 2, 0, 0), verts=12, col=col_props)
# V-mount battery
bbox("Battery", 0, CR.y - 0.17, BZ - 0.01, 0.12, 0.06, 0.15, M["anod2"], 0.01)
bbox("BatteryPlate", 0, CR.y - 0.142, BZ - 0.01, 0.13, 0.012, 0.17, M["anod"], 0.003)
bbox("BatteryGold", 0, CR.y - 0.2, BZ + 0.03, 0.05, 0.003, 0.01, M["gold"], 0.001)
# EVF with eyecup, on the operator's side
ycyl("EVFArm", 0.01, 0.1, 0.05, CR.y - 0.08, BZ + 0.11, M["anod2"], 12)
bbox("EVF", 0.06, CR.y - 0.16, BZ + 0.11, 0.06, 0.12, 0.06, M["anod"], 0.008)
ycyl("Eyecup", 0.028, 0.05, 0.06, CR.y - 0.27, BZ + 0.11, M["rubber"], 24)
# lens: PL mount, rings with knurl, gold TBR ring, front element
ly = CR.y + 0.135
for i, (r, l, mat) in enumerate([(0.05, 0.02, M["anod2"]), (0.058, 0.05, M["anod"]), (0.062, 0.035, M["knurl"]), (0.056, 0.04, M["anod"]), (0.064, 0.035, M["knurl"]), (0.06, 0.03, M["anod"]), (0.068, 0.012, M["gold"]), (0.072, 0.03, M["anod"])]):
    ycyl(f"Lens{i}", r, l, 0, ly, BZ, mat, 48); ly += l
cyl("LensFront", 0.058, 0.004, (0, ly - 0.004, BZ), M["glass"], rot=(math.pi / 2, 0, 0), verts=48, col=col_props)
# follow focus
bbox("FollowFocus", 0.075, CR.y + 0.24, BZ - 0.055, 0.05, 0.05, 0.06, M["anod"], 0.006)
cyl("FFKnob", 0.03, 0.015, (0.107, CR.y + 0.24, BZ - 0.055), M["anod2"], rot=(0, math.pi / 2, 0), verts=32, col=col_props)
# matte box with flags
my = ly + 0.02
bbox("MatteBox", 0, my + 0.05, BZ, 0.2, 0.1, 0.15, M["anod"], 0.006)
bbox("FlagTop", 0, my + 0.12, BZ + 0.08, 0.2, 0.14, 0.004, M["anod"], 0.002)
bbox("FlagL", -0.105, my + 0.12, BZ, 0.004, 0.14, 0.15, M["anod"], 0.002)
bbox("FlagR", 0.105, my + 0.12, BZ, 0.004, 0.14, 0.15, M["anod"], 0.002)
# side monitor with sun hood, on an arm, facing the operator
MX, MY, MZ = -0.27, CR.y - 0.06, BZ + 0.11
bbox("MonitorArm", -0.15, CR.y - 0.02, BZ + 0.09, 0.16, 0.015, 0.015, M["anod2"], 0.003)
bbox("MonitorBody", MX, MY, MZ, 0.2, 0.028, 0.13, M["anod"], 0.008)
bbox("HoodT", MX, MY - 0.05, MZ + 0.066, 0.2, 0.08, 0.004, M["anod"], 0.001)
bbox("HoodL", MX - 0.1, MY - 0.05, MZ, 0.004, 0.08, 0.13, M["anod"], 0.001)
bbox("HoodR", MX + 0.1, MY - 0.05, MZ, 0.004, 0.08, 0.13, M["anod"], 0.001)
box("CamMonitor", MX - 0.088, MX + 0.088, MY - 0.0155, MY - 0.014, MZ - 0.052, MZ + 0.052, M["monitor"], col=col_props)

# ------------------------------------------------------------------ Hall of Fame (through the left wall)
GX0, GX1, GY0, GY1, GH = -30.0, -W2 - 0.4, -11.5, -3.5, 7.2
GF = 1.1  # gallery floor level
box("GalleryFloor", GX0, GX1 + 0.4, GY0, GY1, GF - 0.2, GF, M["marble"], tile=2.2)
box("GalleryBase", GX0, GX1 + 0.4, GY0, GY1, 0, GF - 0.2, M["plum"], tile=3)
box("GalleryCeil", GX0, GX1 + 0.4, GY0, GY1, GH, GH + 0.3, M["plaster"], tile=3)
box("GalleryWallN", GX0, GX1, GY1, GY1 + 0.3, GF, GH, M["jacquard"], tile=1.6)
box("GalleryWallS", GX0, GX1, GY0 - 0.3, GY0, GF, GH, M["jacquard"], tile=1.6)
box("GalleryWallEnd", GX0 - 0.3, GX0, GY0, GY1, GF, GH, M["jacquard"], tile=1.6)
for y0, y1 in ((GY1 - 0.06, GY1), (GY0, GY0 + 0.06)):
    box(f"GalleryWain{y0}", GX0, GX1, y0, y1, GF, GF + 1.0, M["walnut"], tile=1.4)
    box(f"GalleryRail{y0}", GX0, GX1, y0 - 0.02 if y0 > -8 else y0, y1 + 0.02 if y0 < -8 else y1, GF + 1.0, GF + 1.06, M["gold"])
    box(f"GalleryCornice{y0}", GX0, GX1, y0 - 0.12 if y0 > -8 else y0, y1 + 0.12 if y0 < -8 else y1, GH - 0.35, GH, M["gold"])
for y in (GY0, GY1 - 0.22):
    box(f"GalleryArchGold{y}", -W2 - 0.5, -W2 + 0.08, y, y + 0.22, 0, 5.8, M["gold"])
box("GalleryArchGoldTop", -W2 - 0.5, -W2 + 0.08, GY0, GY1, 5.6, 5.85, M["gold"])
box("Balustrade", -W2 - 0.35, -W2 - 0.05, GY0 + 0.2, GY1 - 0.2, 0, GF + 0.95, M["walnut"], tile=1.2)
box("BalustradeRail", -W2 - 0.4, -W2, GY0 + 0.2, GY1 - 0.2, GF + 0.95, GF + 1.02, M["gold"])
box("GalleryRunner", GX0 + 1, GX1, GY0 + 2.6, GY1 - 2.6, GF, GF + 0.01, M["carpet"], tile=1.2)
frame_path = f"{A}/fancy_picture_frame_01/fancy_picture_frame_01.gltf"
frames = []
xs = [-14.8, -18.0, -21.2, -24.4, -27.6]
for i, x in enumerate(xs):
    frames.append(("N", i, (x, GY1 - 0.01, GF + 2.3), 0.0))
    frames.append(("S", i, (x, GY0 + 0.01, GF + 2.3), math.pi))
frames.append(("E", 0, (GX0 + 0.01, (GY0 + GY1) / 2, GF + 2.5), math.pi / 2))
for side, i, loc, rz in frames:
    import_gltf(frame_path, f"Frame_{side}{i}", loc, rot_z=rz, scale=3.0)
# plinths for the documents (offer letter, certificates, feedback), filled live
for i, x in enumerate([-16.4, -19.6, -22.8, -26.0]):
    yc = (GY0 + GY1) / 2
    box(f"Plinth{i}", x - 0.38, x + 0.38, yc - 0.38, yc + 0.38, GF, GF + 1.0, M["marble"], tile=0.8, col=col_props)
    box(f"PlinthCap{i}", x - 0.44, x + 0.44, yc - 0.44, yc + 0.44, GF + 1.0, GF + 1.05, M["gold"], col=col_props)
plant_path = f"{A}/potted_plant_02/potted_plant_02.gltf"
for loc in [(-13.4, GY1 - 0.6, GF), (-13.4, GY0 + 0.6, GF), (-29.2, GY1 - 0.6, GF), (-29.2, GY0 + 0.6, GF), (-8.6, FRONT - 1.6, 0), (8.6, FRONT - 1.6, 0)]:
    import_gltf(plant_path, "Plant", loc, scale=1.6)

# ------------------------------------------------------------------ discipline podiums on stage
for i, x in enumerate([-4.8, -1.6, 1.6, 4.8]):
    box(f"Podium{i}", x - 0.42, x + 0.42, 10.2, 10.84, SZ, SZ + 1.05, M["walnut"], tile=1.0, col=col_props)
    box(f"PodiumTop{i}", x - 0.48, x + 0.48, 10.14, 10.9, SZ + 1.05, SZ + 1.1, M["marble"], tile=0.8, col=col_props)
    box(f"PodiumSign{i}", x - 0.36, x + 0.36, 10.13, 10.15, SZ + 0.35, SZ + 0.9, M["sign"], col=col_props)

# ------------------------------------------------------------------ chandeliers
ch_path = f"{A}/Chandelier_01/Chandelier_01.gltf"
for i, y in enumerate([-12.0, -6.0, 0.0]):
    import_gltf(ch_path, f"Chandelier{i}", (0, y, H - 0.02), scale=2.2)
for i, x in enumerate([-18.0, -24.4]):
    import_gltf(ch_path, f"GalleryChandelier{i}", (x, (GY0 + GY1) / 2, GH - 0.02), scale=1.5)

# ------------------------------------------------------------------ five doors on the back wall
doors = ["candidate", "audience", "recruiter", "college", "sponsor"]
for i, key in enumerate(doors):
    x = 7.6 - i * 3.8
    zb = 0.18 * 10  # top of the rake
    box(f"DoorFrameL_{key}", x - 0.95, x - 0.8, BACK + 0.0, BACK + 0.25, zb, zb + 3.4, M["gold"])
    box(f"DoorFrameR_{key}", x + 0.8, x + 0.95, BACK + 0.0, BACK + 0.25, zb, zb + 3.4, M["gold"])
    box(f"DoorFrameT_{key}", x - 0.95, x + 0.95, BACK + 0.0, BACK + 0.25, zb + 3.25, zb + 3.45, M["gold"])
    box(f"DoorVoid_{key}", x - 0.8, x + 0.8, BACK - 0.02, BACK + 0.01, zb, zb + 3.25, M["doorglow"])
    # the leaf, with its origin on the hinge so three.js can swing it
    leaf = box(f"Door_{key}", x - 0.8, x + 0.8, BACK + 0.05, BACK + 0.13, zb, zb + 3.25, M["walnut"], tile=1.2, col=col_props)
    for zz in (zb + 0.3, zb + 1.8):
        box(f"DoorInlay_{key}_{zz:.1f}", x - 0.62, x + 0.62, BACK + 0.13, BACK + 0.15, zz, zz + 1.2, M["walnut"], tile=1.2, col=col_props)
    cyl(f"DoorHandle_{key}", 0.025, 0.36, (x + 0.6, BACK + 0.2, zb + 1.5), M["brass"], col=col_props)
    box(f"DoorSign_{key}", x - 0.7, x + 0.7, BACK + 0.26, BACK + 0.29, zb + 3.6, zb + 4.1, M["sign"], col=col_props)


# ------------------------------------------------------------------ ceiling coffers
for x in (-8, -4, 0, 4, 8):
    box(f"CofferX{x}", x - 0.18, x + 0.18, BACK, FRONT + 1, H - 0.45, H, M["plum"], tile=3)
for y in (-12, -8, -4, 0, 4):
    box(f"CofferY{y}", -W2, W2, y - 0.18, y + 0.18, H - 0.45, H, M["plum"], tile=3)
for x in (-8, -4, 0, 4, 8):
    box(f"CofferGoldX{x}", x - 0.2, x + 0.2, BACK, FRONT + 1, H - 0.47, H - 0.44, M["gold"])
for y in (-12, -8, -4, 0, 4):
    box(f"CofferGoldY{y}", -W2, W2, y - 0.2, y + 0.2, H - 0.47, H - 0.44, M["gold"])
# ------------------------------------------------------------------ wall sconces on the pilasters
M["sconce"] = pbr("SconceGlow", color=(1, 0.8, 0.55), emit=(1, 0.72, 0.42), emit_strength=6)
for side in (-1, 1):
    xw = side * (W2 - 0.2)
    for yp in (-15, -10, -5, 0, 4):
        if side == -1 and yp in (-10, -5): continue
        bevel(cyl(f"SconceCup{side}_{yp}", 0.09, 0.14, (xw, yp, 5.6), M["gold"], r2=0.05, col=col_props))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085, location=(xw, yp, 5.76)); o = bpy.context.object
        o.name = f"Sconce{side}_{yp}"; o.data.materials.append(M["sconce"]); link(o, col_props)
# ------------------------------------------------------------------ aisle lights on every row end
M["aisle"] = pbr("AisleGlow", color=(1, 0.75, 0.45), emit=(1, 0.66, 0.32), emit_strength=4)
for r in range(10):
    yc = -1.4 - r * 1.05 - 0.5; z = 0.18 * r
    for x in (-0.98, 0.98):
        box(f"AisleLight{r}_{x}", x - 0.03, x + 0.03, yc + 0.18, yc + 0.22, z + 0.18, z + 0.24, M["aisle"], col=col_props)
# ------------------------------------------------------------------ follow-spot ledge above the doors, with the lamp
box("SpotLedge", -2.2, 2.2, BACK, BACK + 1.2, 7.6, 7.8, M["plum"], tile=2)
box("SpotLedgeRail", -2.2, 2.2, BACK + 1.15, BACK + 1.2, 7.8, 8.6, M["gold"])
root, objs = import_gltf(f"{A}/portable_searchlight/portable_searchlight_1k.gltf", "FollowSpot", (0, BACK + 0.6, 8.25), rot_z=0.0, scale=5.0)
root.rotation_euler = (-0.12, 0, math.pi)
# ------------------------------------------------------------------ PAR cans on the trusses
for yy in (6.2, 10.5):
    for i, x in enumerate([-6, -3.6, -1.2, 1.2, 3.6, 6]):
        bevel(cyl(f"Par{yy}_{i}", 0.13, 0.36, (x, yy, 9.08), M["anod"], col=col_props), 0.01)
        cyl(f"ParLens{yy}_{i}", 0.11, 0.01, (x, yy, 8.895), M["glass"], col=col_props)
        bbox(f"ParYoke{yy}_{i}", x, yy, 9.32, 0.3, 0.03, 0.03, M["anod"], 0.004)
# ------------------------------------------------------------------ export
for o in col_static.objects:
    if o.type == "MESH":
        o.data.uv_layers.active = o.data.uv_layers.get("UVMap") or o.data.uv_layers[0]

meta = {"stageZ": SZ, "mic": list(MIC), "desk": DY, "back": BACK, "front": FRONT, "gallery": [GX0, GX1, GY0, GY1, GH, GF], "doors": doors}
json.dump(meta, open(f"{OUT}/venue_meta.json", "w"))

bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/venue.blend")
bpy.ops.object.select_all(action="DESELECT")
for o in list(col_static.objects) + list(col_props.objects): o.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=f"{OUT}/gltf/venue.gltf", export_format="GLTF_SEPARATE", export_texture_dir="tex", use_selection=True,
    export_image_format="JPEG", export_jpeg_quality=82, export_texcoords=True, export_normals=True,
    export_apply=True, export_yup=True, export_cameras=False, export_lights=False,
)
print("EXPORTED", os.path.getsize(f"{OUT}/gltf/venue.bin") // 1024, "KB bin")
