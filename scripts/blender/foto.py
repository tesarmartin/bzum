import bpy, sys, os, time, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def scene(w, h, samples=48, transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); import hlina; hlina._mats.clear(); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03; s.cycles.max_bounces = 6; s.render.film_transparent = transparent; s.render.resolution_x, s.render.resolution_y = w, h; s.render.use_persistent_data = False
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = 0; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.32, .42, .55, 1); bg.inputs[1].default_value = .42
    return s
def area(loc, at, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = power; d.size = size; d.color = color; o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o); o.location = loc; v = np.array(at, float) - np.array(loc, float); from mathutils import Vector; o.rotation_euler = Vector(v).to_track_quat('-Z', 'Y').to_euler(); return o
def lights(z=1.2):
    area((-2.4, -3.6, z + 2.4), (0, 0, z), 1.8, 185, (1, .94, .86)); area((3.2, -2.6, z + .5), (0, 0, z), 2.6, 48, (.78, .88, 1)); area((2.0, 2.6, z + 1.7), (0, 0, z), 1.2, 150, (.72, .9, 1)); area((-2.2, 2.4, z + 1.2), (0, 0, z), 1.2, 95, (.85, .9, 1))
def camera(center, height, tilt=7.):
    c = bpy.data.cameras.new('c'); c.type = 'PERSP'; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(16); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); D = height / 2 / math.tan(math.radians(8)); t = math.radians(tilt); o.location = (center[0], -D * math.cos(t), center[1] + D * math.sin(t)); o.rotation_euler = (math.pi / 2 - t, 0, 0); bpy.context.scene.camera = o; return o
def render(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
