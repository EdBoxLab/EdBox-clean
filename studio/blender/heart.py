import bpy, math, os, random, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as w

LOOP, CELLS, BIG = 16, 32, 1.32
P = w.start()
vein = w.paint('vein', [(.34, '3f7fae'), (.68, 'a9d3ec'), (.5, '6fb1dd')], 2, bump=.12); artery = w.paint('artery', [(.34, 'cf3f28'), (.68, 'f7a48f'), (.5, 'e8674f')], 2, bump=.12)
old = w.paint('old', [(.3, '1d5f94'), (.7, '3a86b8')], 3, bump=.05); new = w.paint('new', [(.3, 'b3200d'), (.7, 'dc3f26')], 3, bump=.05)
glass = w.paint('glass', [(.34, 'd7ecf2'), (.68, 'ffffff'), (.5, 'eaf6f8')], 1, .1, .02, .11)
w.grass_block((5.0, 3.0), 0, -.85, P)
w.scatter(34, 2.3, 1.35, .04, P, lambda x, y: y < -.45 and abs(x) < 1.5)
for s in (-1, 1): w.tree(s * 1.72, .78, 0, 1.7, .72, P['bloom'], P['bark'], 5 + s)

heart = bpy.data.objects.new('heart', None); w.S.collection.objects.link(heart); heart.location = (0, -.16, 1.42)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1); body = bpy.context.object; body.parent = heart
seam = lambda z: -.02 + .1 * max(0, -z)
for v in body.data.vertices:
    c = v.co.copy(); low = max(0, -c.z); wide = 1 - .5 * low ** 1.7
    x = c.x * .62 * wide * (1 + .1 * max(0, c.z)) + .17 * low ** 1.4; y = c.y * .5 * wide; z = c.z * .78 - .15 * math.exp(-(c.x / .3) ** 2) * max(0, c.z)
    groove = 1 - .11 * math.exp(-((c.x - seam(c.z)) / .11) ** 2) * (1 - low ** 4); lump = 1 + .05 * noise.noise(c * 1.8 + Vector((4, 2, 7)))
    v.co = Vector((x * lump, y * groove * lump, z * lump))
    v.co.z += .0
body.data.materials.append(vein); body.data.materials.append(artery)
bpy.context.view_layer.update()
unit = {}
for f in body.data.polygons:
    f.use_smooth = True; c = f.center; low = max(0, -c.z / .78); f.material_index = 0 if c.x < -.01 + .22 * low ** 1.3 else 1
def lobe(at, size, material, seed, turn=0):
    o = w.blob(at, 1, material, seed, .1, heart); o.scale = size; o.rotation_euler = (0, turn, 0); return o
lobe((-.43, -.02, .4), (.23, .27, .22), vein, 9, .3); lobe((.43, .02, .42), (.23, .27, .21), artery, 12, -.3)
_, arch = w.curve_points([(.06, .05, .4), (.05, .05, .88), (.22, .1, 1.08), (.42, .14, .94), (.44, .18, .5)], 40); a = w.tube(arch, .115, artery); a.parent = heart
_, pipe = w.curve_points([(-.08, -.14, .4), (-.14, -.14, .8), (-.36, -.02, .94)], 24); a = w.tube(pipe, .1, vein); a.parent = heart

muscle = w.blob((0, -1.02, .24), 1, artery, 21, .05); muscle.scale = (.92, .27, .26)
for s in (-1, 1): w.rod((s * .78, -1.02, .24), (s * 1.16, -1.02, .24), .07, P['paper'])

path = [(0, -1.02, .24), (-.8, -1.02, .24), (-1.5, -1.0, .3), (-2.02, -.72, .62), (-1.85, -.42, 1.16), (-1.2, -.24, 1.46), (-.62, -.1, 1.5), (-.72, .16, 2.05), (-1.2, .55, 2.25), (-1.72, .78, 2.3), (-1.2, .62, 2.86), (0, .5, 3.12),
        (1.2, .62, 2.86), (1.72, .78, 2.3), (1.2, .55, 2.25), (.72, .16, 2.05), (.62, -.1, 1.5), (1.2, -.24, 1.46), (1.85, -.42, 1.16), (2.02, -.72, .62), (1.5, -1.0, .3), (.8, -1.02, .24)]
at, line = w.curve_points(path, 220, True)
w.tube(line, .1, glass, True).visible_shadow = False
turnover = min(range(1000), key=lambda i: (at(i / 1000) - Vector((1.72, .78, 2.3))).length) / 1000
cells = []
for i in range(CELLS):
    c = w.blob((0, 0, 0), .095, old if (i + .5) / CELLS < turnover else new, i, .08); cells.append(c)
w.floor(-.9); w.light(); w.camera((0, 0, 1.3), -84, 17, 6.3, 70)

def pose(f):
    t = (f % LOOP) / LOOP
    squeeze = math.sin(math.pi * min(1, t / .42)) if t < .42 else -.25 * math.sin(math.pi * (t - .42) / .58)
    heart.scale = (BIG * (1 - .1 * squeeze), BIG * (1 - .1 * squeeze), BIG * (1 - .06 * squeeze)); push = t + .16 * math.sin(math.tau * (t - .1)) + .16 * math.sin(math.tau * .1)
    for i, c in enumerate(cells): c.location = at((i + push) / CELLS)
bpy.app.handlers.frame_change_pre.append(lambda s, d=None: pose(s.frame_current))
w.render(int(os.environ.get('SIZE', 840)), int(os.environ.get('SAMPLES', 8)))
