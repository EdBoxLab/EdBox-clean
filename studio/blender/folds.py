import bpy, math, os, random, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as w

LAST, BEAT, TALL = 42, 3, 2.5
P = w.start(5)
skin = w.paint('skin', [(.3, '6b432c'), (.7, '8f6142')], 3, bump=.03)
rock = w.paint('rock', [(.34, '7f96a3'), (.68, 'd5dfe0'), (.5, 'a9bcc4')], 1.6, bump=.25); glassy = w.paint('tower', [(.34, '5f9cc4'), (.68, 'cfe6f2'), (.5, '93c1de')], 2, bump=.05)
moonlit = w.paint('moon', [(.34, 'd9c98f'), (.68, 'fff6d6'), (.5, 'f3e6b4')], 1.4, bump=.3)
sheet = w.paint('sheet', [(.3, 'fdf1dc'), (.7, 'ffffff')], 3, bump=.03)
n, l = sheet.node_tree.nodes, sheet.node_tree.links; wave = n.new('ShaderNodeTexWave'); wave.bands_direction = 'Z'; wave.inputs['Scale'].default_value = 3.2; wave.inputs['Distortion'].default_value = .5; tc = n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'], wave.inputs['Vector'])
mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['Factor'].default_value = 1; ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .0; ramp.color_ramp.elements[0].color = w.col('d9b48f'); ramp.color_ramp.elements[1].position = .22; ramp.color_ramp.elements[1].color = w.col('fff8ea'); l.new(wave.outputs['Fac'], ramp.inputs['Fac']); l.new(ramp.outputs['Color'], n['Principled BSDF'].inputs['Base Color'])

land = w.block((5.2, 3.0), 0, -.7, P['soil'], P['grass'], hill=lambda x, y: .03 * noise.noise(Vector((x, y, 3))))
bushes = [o for o in []]
for i in range(22):
    x, y = random.uniform(-2.1, 2.1), random.uniform(-1.3, 1.3)
    if abs(x) > .6: bushes.append(w.blob((x, y, .02), random.uniform(.04, .1), P[random.choice(['grass', 'leaf', 'bloom'])], i, .25))
globe = w.blob((0, 0, 0), 1, P['leaf'], 3, .03)

def thing(name, height, x, y, build):
    before = set(bpy.data.objects); build(); e = bpy.data.objects.new(name, None); w.S.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}:
        if not o.parent: o.parent = e
    e['height'] = height; e['x'] = x; e['y'] = y; return e

def cup():
    ring, rows = 32, [(0, .3), (.06, .36), (.4, .44), (1, .5), (1, .45), (.84, .43)]
    w.mesh('cup', [(r * math.cos(k / ring * math.tau), r * math.sin(k / ring * math.tau), h) for h, r in rows for k in range(ring)], [(q * ring + k, q * ring + (k + 1) % ring, (q + 1) * ring + (k + 1) % ring, (q + 1) * ring + k) for q in range(5) for k in range(ring)] + [tuple(5 * ring + k for k in range(ring))], P['roof'], True)
    _, line = w.curve_points([(-.4, 0, .82), (-.78, 0, .8), (-.84, 0, .5), (-.38, 0, .3)], 24); w.tube(line, .07, P['roof'])
def you(): w.person(0, 0, 0, P['sky'], skin, P['sun'], 1.42)
def palm():
    _, line = w.curve_points([(0, 0, 0), (.03, 0, .3), (.01, 0, .6), (-.05, 0, .84)], 20); w.tube(line, .035, P['bark'])
    for i in range(9):
        a = i / 9 * math.tau; c, s = math.cos(a), math.sin(a); verts, faces = [], []
        for k in range(8): t = k / 7; r = .44 * t; z = .84 + .17 * math.sin(t * 2.5) - .2 * t * t; wd = .075 * math.sin(math.pi * min(1, t * .9 + .1)) ** .7; verts += [(-.05 + c * r - s * wd, s * r + c * wd, z - .02), (-.05 + c * r, s * r, z + .012), (-.05 + c * r + s * wd, s * r - c * wd, z - .02)]
        for k in range(7): faces += [(k * 3, k * 3 + 1, k * 3 + 4, k * 3 + 3), (k * 3 + 1, k * 3 + 2, k * 3 + 5, k * 3 + 4)]
        w.mesh('frond', verts, faces, P['green' if i % 2 else 'leaf'], True)
    for i in range(3): w.blob((-.05 + .05 * math.cos(i * 2.1), .05 * math.sin(i * 2.1), .8), .035, P['bark'], i, .05)
def tower():
    w.box((0, 0, .46), (.3, .3, .92), glassy, .012); w.box((0, 0, .95), (.2, .2, .07), P['paper'], .01); w.rod((0, 0, .97), (0, 0, 1), .01, P['roof'])
    for k in range(11): w.box((0, 0, .07 + k * .078), (.312, .312, .016), P['paper'], .003)
def everest():
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=.72, radius2=.0, depth=1, end_fill_type='NOTHING'); o = bpy.context.object
    m = o.modifiers.new('s', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.levels = 4; bpy.ops.object.modifier_apply(modifier='s')
    for v in o.data.vertices:
        c = v.co; up = c.z + .5; k = 1 + (1 - up) * .35 * noise.noise(Vector((c.x * 3, c.y * 3, 1))) ; c.x *= k; c.y *= k; c.z = up - .1 * (1 - up) * abs(noise.noise(Vector((c.x * 6, c.y * 6, 4)))) - .16 * up * (1 - up)
    o.data.materials.append(rock); o.data.materials.append(P['paper'])
    for p in o.data.polygons: p.use_smooth = False; p.material_index = 1 if p.center.z > .6 + .13 * noise.noise(p.center * 7) else 0
things = [thing('cup', .09, -1.25, -.25, cup), thing('you', 1.7, 1.15, -.35, you), thing('palm', 15, -1.25, -.2, palm), thing('tower', 160, 1.25, -.1, tower), thing('everest', 8849, -1.45, .3, everest)]
moon = w.blob((0, 0, 0), .42, moonlit, 8, .03)
stack = w.box((0, 0, .5), (.62, .5, 1), sheet, .006); stack.location.z = 0
for v in stack.data.vertices: v.co.z += .5
stars = [w.blob((random.uniform(-5, 5), 6, random.uniform(-1.5, 5)), random.uniform(.015, .035), P['paper'], i, 0) for i in range(60)]
w.floor(-.75); w.light(3.6, -44); w.camera((0, 0, 1.16), -84, 17, 7.0, 74)
ground = bpy.data.materials['floor'].node_tree.nodes['Principled BSDF'].inputs['Base Color']; day, night = w.col('a9d6cd'), w.col('5d5f97')
smooth = lambda t: max(0, min(1, t)) ** 2 * (3 - 2 * max(0, min(1, t)))

def pose(f):
    done, step = divmod(f, BEAT); fold = done + (0, .92, 1)[step]; camera = max(10.4, done + (0, .12, .62)[step]); scale = TALL / (1e-4 * 2 ** camera); high = 1e-4 * 2 ** fold * scale
    stack.scale.z = max(.006, high)
    for e in things:
        size = e['height'] * scale; shown = smooth((size - .03) / .05) * (1 - smooth((size - 5.5) / 3)); k = size * max(shown, .0001) if shown else .0001
        e.scale = (k,) * 3; away = max(0, size - 2.2) * .62; e.location = (e['x'] + math.copysign(away, e['x']), e['y'] + away * .5, .01)
    far = smooth((camera - 31) / 4); radius = max(.55, min(60, 6.371e6 * scale)); land.scale = (1 - far,) * 3 if far < 1 else (.0001,) * 3
    for b in bushes: k = 1 if fold < 13 else max(.0001, 1 - (fold - 13) / 3); b.scale = (k,) * 3
    g = max(.0001, far) * min(radius, 1.5); globe.scale = (g,) * 3; globe.location = (0, 0, -g + .02)
    sky = smooth((camera - 25) / 6); ground.default_value = [a + (b - a) * sky for a, b in zip(day, night)]
    for s in stars: s.scale = (max(.0001, sky),) * 3
    up = 384.4e6 * scale; near = smooth((camera - 38.6) / 1.2); moon.scale = (max(.0001, near),) * 3; moon.location = (1.15, 0, min(up, 6))
bpy.app.handlers.frame_change_pre.append(lambda s, d=None: pose(s.frame_current))
w.render(int(os.environ.get('SIZE', 840)), int(os.environ.get('SAMPLES', 8)))
