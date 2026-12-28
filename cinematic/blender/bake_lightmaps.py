"""
Bake the venue's lighting into the model, so the browser no longer works light out live.

Each light cue of the show (house, stage wash, follow spot, specials, gallery, doors, footlights) is baked on its own,
with bounce light, into the vertices of the architecture (walls, floors, seats, stage, desk). The page mixes the cues
with the intensities its scroll script already drives. Ambient light is a baked occlusion pass. Large faces are cut
into a fine grid first, so light pools and falloff have enough points to land on.
Small, detailed props (plants, chandeliers, the camera rig, frames) keep live lighting: they cover few pixels.

Input:  the shipped venue (public/venue/venue.gltf), decoded to a plain .glb by blender/lightmap-prep.mjs
Run:    python bake_lightmaps.py --prep
        python bake_lightmaps.py --bake all [--samples 96]
        python bake_lightmaps.py --export
Coordinates: three.js (x, y, z) is Blender (x, -z, y).
"""
import bpy, bmesh, math, os, sys, time, json
import numpy as np
from mathutils import Vector

WORK = os.environ.get("LM_WORK", "/tmp/bake")
SRC = f"{WORK}/venue-src.glb"
BLEND = f"{WORK}/venue-lm.blend"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
def opt(name, default=None):
    return args[args.index(name) + 1] if name in args else default
SAMPLES = int(opt("--samples", "96"))

def T(x, y, z):  # three.js -> Blender
    return Vector((x, -z, y))

MOVING = ("Door_", "DoorHandle_", "DoorInlay_")
# surfaces that get baked light: the architecture
BAKE_MATS = {"Carpet", "Velvet", "SeatVelvet", "WallJacquard", "Plaster", "PlumPaint", "BlackVelvet", "SignPlate",
             "Walnut", "StageFloor", "Marble", "Gold", "Brass"}
SLIM = [("potted_plant_02_dirt", 0.03), ("potted_plant_02_pot", 0.45), ("potted_plant_02_leaves", 0.5),
        ("Chandelier_01", 0.45), ("portable_searchlight", 0.35), ("modern_arm_chair_01", 0.5)]
# cue -> (attribute, channel). Channel order is what experience.js reads.
CHANNELS = {"house": ("_LM0", 0), "wash": ("_LM0", 1), "followMic": ("_LM0", 2), "followEmb": ("_LM0", 3),
            "ao": ("_LM1", 0), "gal": ("_LM1", 1), "door": ("_LM1", 2), "foot": ("_LM1", 3),
            "spec": ("_LM2", None)}  # spec is coloured: rgb

def srgb(h):
    c = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)

def is_baked(o):
    if o.type != "MESH" or o.name.startswith(MOVING) or not o.data.polygons: return False
    names = {m.name.split(".")[0] for m in o.data.materials if m}
    return bool(names) and names <= BAKE_MATS

def baked_objects():
    return [o for o in bpy.data.objects if is_baked(o)]

# ------------------------------------------------------------------ prep
def densify(o, edge):
    """Cut long edges until none is longer than `edge` metres (world scale), then triangulate."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    s = max(o.matrix_world.to_scale())
    for _ in range(9):
        long = [e for e in bm.edges if e.calc_length() * s > edge]
        if not long: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True, smooth=0.0)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(o.data); bm.free(); o.data.update()

def prep():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.make_single_user(object=True, obdata=True, material=False)
    for o in [o for o in bpy.data.objects if o.type == "MESH"]:
        ratio = next((r for p, r in SLIM if o.name.startswith(p)), None)
        if ratio is None: continue
        mod = o.modifiers.new("slim", "DECIMATE"); mod.ratio = ratio; mod.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)
    objs = baked_objects()
    v0 = sum(len(o.data.vertices) for o in objs)
    t0 = time.time()
    for o in objs:
        c = o.matrix_world @ (sum((Vector(b) for b in o.bound_box), Vector()) / 8)
        # the stage (Blender y between 3 and 17 from the stage lip to the back wall) gets a finer grid: spot pools land there
        stage = 3.0 < c.y < 17.0 and abs(c.x) < 10
        densify(o, 0.3 if stage else 0.6)
        for name in ("_LM0", "_LM1", "_LM2", "BAKE"):
            if name not in o.data.color_attributes: o.data.color_attributes.new(name, "FLOAT_COLOR", "POINT")
    v1 = sum(len(o.data.vertices) for o in objs)
    print(f"baked surfaces: {len(objs)} objects, vertices {v0} -> {v1} in {time.time() - t0:.1f}s")
    print("live-lit:", sorted({o.name.split('.')[0] for o in bpy.data.objects if o.type == 'MESH' and not is_baked(o)}))
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)

# ------------------------------------------------------------------ lights (mirror experience.js)
def add_point(name, pos, radius=0.35):
    d = bpy.data.lights.new(name, "POINT"); d.shadow_soft_size = radius; d.energy = 1000
    o = bpy.data.objects.new(name, d); o.location = pos; bpy.context.scene.collection.objects.link(o); return o

def add_spot(name, frm, to, angle, penumbra, radius=0.25, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "SPOT"); d.spot_size = min(math.pi, 2 * angle); d.spot_blend = penumbra
    d.shadow_soft_size = radius; d.energy = 1000; d.color = color
    o = bpy.data.objects.new(name, d); o.location = frm
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (to - frm).to_track_quat("-Z", "Y")
    bpy.context.scene.collection.objects.link(o); return o

def build_lights():
    G = {}
    G["house"] = [add_point("house0", T(0, 9.3, 10)), add_point("house1", T(0, 9.3, 1.5))]
    G["wash"] = [add_spot("wash", T(0, 9.6, 5.5), T(0, 1.1, -8.5), 0.62, 0.7, 0.4)]
    G["followMic"] = [add_spot("followMic", T(0, 8.6, 15.6), T(0, 2.15, -7.6), 0.085, 0.35, 0.05)]
    G["followEmb"] = [add_spot("followEmb", T(0, 8.6, 15.6), T(0, 5.5, -5.3), 0.085, 0.35, 0.05)]
    G["spec"] = [add_spot(f"spec{i}", T(x * 0.8, 9.45, -10.6), T(x, 1.1, -10.5), 0.22, 0.45, 0.15, srgb(c))
                 for i, (x, c) in enumerate([(-4.8, 0x8e6bff), (-1.6, 0xffb43c), (1.6, 0xff7a64), (4.8, 0xd35bff)])]
    G["gal"] = [add_point("gal0", T(-17, 6.3, 7.5)), add_point("gal1", T(-24.4, 6.3, 7.5))]
    G["door"] = [add_point("door", T(0, 7.2, 12.5))]
    G["foot"] = [add_spot("foot", T(0, 1.2, -3.6), T(0, 6.2, -5.7), 1.25, 1.0, 0.6)]
    return G

def setup_cycles():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    sc.cycles.samples = SAMPLES; sc.cycles.use_adaptive_sampling = False
    sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 0
    sc.cycles.transmission_bounces = 0; sc.cycles.transparent_max_bounces = 2
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.render.bake.target = "VERTEX_COLORS"
    if not sc.world: sc.world = bpy.data.worlds.new("World")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    for m in bpy.data.materials:  # glow is drawn on the page, not cast
        if not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED": n.inputs["Emission Strength"].default_value = 0.0
            if n.type == "EMISSION": n.inputs["Strength"].default_value = 0.0

def read_attr(o, name):
    a = o.data.color_attributes[name]; buf = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get("color", buf); return buf.reshape(-1, 4)

def write_attr(o, name, arr):
    o.data.color_attributes[name].data.foreach_set("color", np.ascontiguousarray(arr, np.float32).ravel())

def bake(groups):
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    setup_cycles()
    G = build_lights()
    # the follow spot's light sits inside the searchlight model: its housing must not swallow the beam
    for o in bpy.data.objects:
        if o.name.startswith("portable_searchlight"): o.hide_render = True
    objs = baked_objects()
    for o in objs:
        o.data.color_attributes.active_color = o.data.color_attributes["BAKE"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    raw = {}
    for g in groups:
        for k, ls in G.items():
            for l in ls: l.hide_render = (k != g)
        t0 = time.time()
        if g == "ao":
            bpy.context.scene.world.light_settings.distance = 1.6
            bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        else:
            bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
        raw[g] = {o.name: read_attr(o, "BAKE")[:, :3].copy() for o in objs}
        print(f"baked {g}: {SAMPLES} samples in {time.time() - t0:.0f}s", flush=True)
    # encode: sqrt(value / scale), so dim values keep precision after 8-bit quantisation in the browser file
    meta = json.load(open(f"{WORK}/lm-meta.json")) if os.path.exists(f"{WORK}/lm-meta.json") else {}
    for g, per in raw.items():
        allv = np.concatenate([v for v in per.values()])
        lum = allv.max(axis=1) if g == "spec" else allv @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        scale = float(np.percentile(lum[lum > 0], 99.7)) if (lum > 0).any() else 1.0
        meta[g] = {"scale": scale}
        attr, ch = CHANNELS[g]
        for o in objs:
            cur = read_attr(o, attr)
            v = per[o.name]
            if g == "spec": cur[:, :3] = np.sqrt(np.clip(v / scale, 0, 1))
            else:
                l = v @ np.array([0.2126, 0.7152, 0.0722], np.float32) if g != "ao" else v[:, 0]
                cur[:, ch] = np.sqrt(np.clip(l / scale, 0, 1))
            write_attr(o, attr, cur)
    json.dump(meta, open(f"{WORK}/lm-meta.json", "w"), indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    print("scales", json.dumps(meta))

def export(path):
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    for o in bpy.data.objects:
        if o.type == "MESH" and "BAKE" in o.data.color_attributes:
            o.data.color_attributes.remove(o.data.color_attributes["BAKE"])
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_image_format="AUTO",
                              export_texcoords=True, export_normals=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False, export_attributes=True,
                              export_vertex_color="NONE")
    print("exported", path, os.path.getsize(path) // 1024, "KB")

if "--prep" in args: prep()
if "--bake" in args:
    g = opt("--bake")
    bake(list(CHANNELS) if g == "all" else g.split(","))
if "--export" in args: export(opt("--out", f"{WORK}/venue-lm.glb"))
