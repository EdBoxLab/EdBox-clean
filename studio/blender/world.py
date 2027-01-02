import bpy, math, os, random, sys, time
from mathutils import Vector, noise

S = None

def col(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in v] + [1]

def paint(name, stops, scale=2.2, rough=.95, bump=.25, alpha=1):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; p.inputs['Roughness'].default_value = rough
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 3; t.inputs['Distortion'].default_value = .15
    c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'], t.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'EASE'
    for i, (pos, hx) in enumerate(stops):
        e = r.color_ramp.elements[i] if i < 2 else r.color_ramp.elements.new(pos); e.position = pos; e.color = col(hx)
    l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], p.inputs['Base Color'])
    b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; l.new(t.outputs['Fac'], b.inputs['Height']); l.new(b.outputs['Normal'], p.inputs['Normal'])
    if alpha < 1: p.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'; m.use_transparency_overlap = False
    return m

def palette():
    return dict(
        grass=paint('grass', [(.35, '86b98a'), (.66, 'dfe7a6'), (.5, 'b4d191')], 1.1, bump=.08),
        soil=paint('soil', [(.3, 'd99c86'), (.7, 'f7d9c4'), (.5, 'ebbba3')], 1.4, bump=.12),
        sand=paint('sand', [(.3, 'e6b98e'), (.7, 'fbe8cc'), (.5, 'f2d2ac')], 1.6, bump=.1),
        leaf=paint('leaf', [(.36, '2f7f73'), (.66, '9fd0a0'), (.5, '5ba88a')], 1.5, bump=.18),
        bloom=paint('bloom', [(.36, 'f08672'), (.66, 'ffe0cf'), (.5, 'fab4a0')], 1.5, bump=.18),
        bark=paint('bark', [(.3, '5d3f3a'), (.7, 'a87762')], 6),
        paper=paint('paper', [(.3, 'fff6ea'), (.7, 'ffffff')], 3),
        roof=paint('roof', [(.3, 'd9482a'), (.7, 'f08a5d')], 5, bump=.1),
        green=paint('green', [(.34, '1f6259'), (.68, '57a58f'), (.5, '2f7f73')], 2, bump=.1),
        sun=paint('sun', [(.34, 'f2a93b'), (.68, 'ffe08a'), (.5, 'ffc93d')], 3, bump=.1),
        sky=paint('sky', [(.34, '4f93bf'), (.68, 'b5d9ee'), (.5, '7fb9dc')], 3, bump=.1),
        plum=paint('plum', [(.34, '7e66ad'), (.68, 'cfc1ea'), (.5, 'a58fca')], 3, bump=.1),
        steel=paint('steel', [(.34, '64808a'), (.68, 'c3d2d6'), (.5, '93aab2')], 2.4, .6, bump=.2),
        water=paint('water', [(.34, '4b9fc0'), (.68, '9fd6dc'), (.5, '72bccf')], .9, .2, .04, .42),
    )

def add(obj, material, smooth=True):
    obj.data.materials.append(material)
    for p in obj.data.polygons: p.use_smooth = smooth
    return obj

def mesh(name, verts, faces, material, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    return add(o, material, smooth)

def soft(obj, width=.03, segments=3):
    b = obj.modifiers.new('b', 'BEVEL'); b.width = width; b.segments = segments; b.limit_method = 'ANGLE'
    return obj

def box(loc, size, material, width=.03, parent=None, turn=0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object
    for v in o.data.vertices: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o.location = loc; o.rotation_euler[2] = turn; o.parent = parent
    return soft(add(o, material), width)

def blob(loc, r, material, seed=1, rough=.2, parent=None, flat=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4 if r > .2 else 3, radius=1); o = bpy.context.object
    of = Vector((seed * 3.1, seed * 1.7, 0))
    for v in o.data.vertices: v.co *= r * (1 + rough * noise.noise(v.co * 1.5 + of) + rough * .18 * noise.noise(v.co * 4 + of)); v.co.z *= flat
    o.location = loc; o.parent = parent
    return add(o, material)

def rod(a, b, r, material, parent=None, vertices=14):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=r, depth=d.length); o = bpy.context.object
    o.location = (a + b) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); o.parent = parent
    return add(o, material)

def block(size, top, bottom, material, surface=None, ragged=.09, hill=None, cuts=6):
    bpy.ops.mesh.primitive_cube_add(size=2); o = bpy.context.object
    hx, hy, mid, hz = size[0] / 2, size[1] / 2, (top + bottom) / 2, (top - bottom) / 2
    for v in o.data.vertices: v.co = Vector((v.co.x * hx, v.co.y * hy, mid + v.co.z * hz))
    m = o.modifiers.new('s', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.levels = m.render_levels = cuts
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    o.data.materials.append(material)
    if surface: o.data.materials.append(surface)
    for v in o.data.vertices:
        c = v.co; r = ragged * noise.noise(c * 2.3) + ragged * .55 * noise.noise(c * 6)
        if c.z > top - .01: c.z = top + (hill(c.x, c.y) if hill else 0)
        elif c.z > bottom + .01 or ragged:
            if abs(c.x) > hx - .02: c.x += r * (1 if c.x > 0 else -1)
            if abs(c.y) > hy - .02: c.y += r * (1 if c.y > 0 else -1)
    for p in o.data.polygons:
        p.use_smooth = True
        if surface: p.material_index = 1 if p.center.z > top - .2 + .1 * noise.noise(p.center * 3) else 0
    return o

def start(seed=7):
    global S
    random.seed(seed); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    return palette()

def floor(z, colour='a9d6cd'):
    bpy.ops.mesh.primitive_plane_add(size=2400, location=(0, 0, z)); o = bpy.context.object
    m = bpy.data.materials.new('floor'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = .6; p.inputs['Base Color'].default_value = col(colour); o.data.materials.append(m)

def light(strength=3.6, angle=-48, tilt=56):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links
    bg = n['Background']; bg.inputs['Strength'].default_value = .85
    tc = n.new('ShaderNodeTexCoord'); sx = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB')
    l.new(tc.outputs['Generated'], sx.inputs[0]); l.new(sx.outputs['Z'], rp.inputs[0]); l.new(rp.outputs[0], bg.inputs['Color'])
    e = rp.color_ramp.elements; e[0].position = 0; e[0].color = col('ffe3cd'); e[1].position = .55; e[1].color = col('9fcfd0'); q = e.new(.16); q.color = col('f6ece0')
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = strength; L.angle = .3; L.color = col('ffe2bd')[:3]
    o = bpy.data.objects.new('sun', L); o.rotation_euler = (math.radians(tilt), math.radians(8), math.radians(angle)); S.collection.objects.link(o)

def camera(at, angle, distance, height, lens=58):
    c = bpy.data.cameras.new('cam'); c.lens = lens; cam = bpy.data.objects.new('cam', c); S.collection.objects.link(cam); S.camera = cam
    t = bpy.data.objects.new('t', None); t.location = at; S.collection.objects.link(t); k = cam.constraints.new('TRACK_TO'); k.target = t
    r = math.radians(angle); cam.location = (distance * math.cos(r), distance * math.sin(r), height)
    return cam

def key(obj, path, frame, value, index=-1):
    if index >= 0: getattr(obj, path)[index] = value
    else: setattr(obj, path, value)
    obj.keyframe_insert(path, frame=frame, index=index)

def render(size=1100, samples=20):
    out, frames = sys.argv[sys.argv.index('--') + 1:][:2]; out = os.path.abspath(out); began = time.time(); print('BUILT', flush=True)
    S.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [i.identifier for i in S.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    S.eevee.taa_render_samples = samples; S.render.resolution_x = S.render.resolution_y = size
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .35
    S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 92
    for part in frames.split(','):
        a, _, b = part.partition('-')
        for f in range(int(a), int(b or a) + 1):
            S.frame_set(f); S.render.filepath = f'{out}/{f:03d}.jpg'; bpy.ops.render.render(write_still=True); print('RENDERED', f, round(time.time() - began, 1), flush=True)

def grass_block(size, top, bottom, P, seed=3, height=.12):
    return block(size, top, bottom, P['soil'], P['grass'], hill=lambda x, y: height * noise.noise(Vector((x * .8, y * .8, seed))))

def tree(x, y, z, h, r, leaf, bark, seed=1):
    rod((x, y, z - .05), (x, y, z + h), .06 * h + .02, bark)
    for i in range(5):
        a = i * 2.4 + seed; q = 0 if i == 0 else .55 * r; k = r * (1 if i == 0 else random.uniform(.55, .78))
        blob((x + q * math.cos(a), y + q * math.sin(a), z + h + (.35 * r if i == 0 else random.uniform(-.2, .25) * r)), k, leaf, seed + i)

def scatter(count, sx, sy, z, P, clear=lambda x, y: False, names=('grass', 'leaf', 'leaf', 'bloom')):
    for i in range(count):
        x, y = random.uniform(-sx, sx), random.uniform(-sy, sy)
        if not clear(x, y): blob((x, y, z), random.uniform(.05, .12), P[random.choice(names)], i + 30)

def person(x, y, z, cloth, skin, wrap=None, size=1, parent=None, turn=0):
    e = bpy.data.objects.new('person', None); S.collection.objects.link(e); e.location = (x, y, z); e.scale = (size,) * 3; e.rotation_euler[2] = turn; e.parent = parent
    ring, rows = 20, [(.0, .13), (.05, .15), (.22, .125), (.34, .115), (.42, .1), (.47, .05), (.49, .0)]
    verts = [(r * 1.05 * math.cos(i / ring * math.tau), r * .8 * math.sin(i / ring * math.tau), h) for h, r in rows for i in range(ring)]
    faces = [(k * ring + i, k * ring + (i + 1) % ring, (k + 1) * ring + (i + 1) % ring, (k + 1) * ring + i) for k in range(len(rows) - 1) for i in range(ring)]
    mesh('body', verts, faces, cloth, True).parent = e
    rod((0, 0, .44), (0, 0, .54), .032, skin, e); blob((0, 0, .6), .082, skin, 2, .04, e)
    if wrap: blob((0, .012, .655), .088, wrap, 5, .22, e, .62)
    return e

def curve_points(points, count, closed=False):
    pts = [Vector(p) for p in points]; n = len(pts); out = []
    spans = n if closed else n - 1
    for s in range(spans):
        g = lambda k: pts[(s + k) % n] if closed else pts[max(0, min(n - 1, s + k))]
        a, b, c, d = g(-1), g(0), g(1), g(2)
        for i in range(24):
            t = i / 24; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(out[0].copy() if closed else pts[-1]); lengths = [0]
    for p, q in zip(out, out[1:]): lengths.append(lengths[-1] + (q - p).length)
    def at(share):
        goal = (share % 1 if closed else max(0, min(1, share))) * lengths[-1]; i = next((k for k in range(1, len(lengths)) if lengths[k] >= goal), len(lengths) - 1)
        span = lengths[i] - lengths[i - 1] or 1; return out[i - 1].lerp(out[i], (goal - lengths[i - 1]) / span)
    return at, [at(i / count) for i in range(count + (0 if closed else 1))]

def tube(points, r, material, closed=False, name='tube'):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = closed; o = bpy.data.objects.new(name, c); S.collection.objects.link(o); c.materials.append(material); return o
