import bpy, math, sys
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="/home/claude/blend/out/venue.blend")
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.cycles.device = "CPU"; sc.render.resolution_x = 800; sc.render.resolution_y = 450
sc.cycles.max_bounces = 3
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[1].default_value = 0.0
def light(kind, loc, energy, color=(1, .9, .8), size=1.0, target=None, spot=None):
    d = bpy.data.lights.new("L", kind); d.energy = energy; d.color = color
    if kind == "AREA": d.size = size
    if kind == "SPOT": d.spot_size = spot or 0.8; d.spot_blend = 0.5
    o = bpy.data.objects.new("L", d); sc.collection.objects.link(o); o.location = loc
    if target:
        dirn = Vector(target) - Vector(loc); o.rotation_euler = dirn.to_track_quat("-Z", "Y").to_euler()
    return o
light("AREA", (0, -6, 10.5), 9000, size=14)
light("SPOT", (0, -2, 9.5), 30000, target=(0, 7.6, 1.5), spot=1.2)
light("AREA", (-21, -7.5, 7.0), 3000, size=6)
light("POINT", (0, -15, 5), 3000)
cam = bpy.data.cameras.new("C"); cam.lens = 24
co = bpy.data.objects.new("C", cam); sc.collection.objects.link(co); sc.camera = co
views = {
 "house": ((0, -9, 3.2), (0, 6, 3.0)),
 "panel": ((5, -3, 2.0), (0, 2, 0.6)),
 "rig": ((-0.9, -5.4, 2.0), (0, -4.0, 1.5)),
 "gallery": ((-11.5, -7.5, 3.3), (-28, -7.5, 2.8)),
 "doors": ((0, -5, 3.5), (0, -16, 3.2)),
}
for k in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else views):
    p, t = views[k]; co.location = p
    co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = f"/home/claude/blend/out/prev_{k}.jpg"; sc.render.image_settings.file_format = "JPEG"
    bpy.ops.render.render(write_still=True); print("RENDERED", k)
