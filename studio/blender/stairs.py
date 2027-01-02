import bpy, math, os, random, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as w

PEOPLE, BEAT, FEAST = 10, 5, os.environ.get('FEAST')
P = w.start()
skins = [w.paint(f'skin{i}', [(.3, a), (.7, b)], 3, bump=.03) for i, (a, b) in enumerate([('6b432c', '8f6142'), ('57351f', '7a4e33'), ('8a5c3b', 'b07f58')])]
tomato = w.paint('tomato', [(.34, 'c9321c'), (.68, 'f4785c'), (.5, 'e04e35')], 3, .5, .06)
cloths = ['sky', 'plum', 'sun', 'green', 'roof', 'sky', 'leaf', 'plum', 'sun', 'green']
W = .5; X0 = W * (PEOPLE - 1) / 2
def height(i, rich=0): return (.3 + (PEOPLE - 1 - i) * .215) * (1 + .5 * rich)
w.grass_block((5.9, 2.5), 0, -.75, P)
w.scatter(30, 2.75, 1.1, .03, P, lambda x, y: abs(y) < .5)
steps, folk, bowls = [], [], []
for i in range(PEOPLE):
    x = -X0 + i * W
    o = w.block((W * .97, .95), 1, 0, P['soil'], None, .03, None, 4); o.data.materials.append(P['grass'])
    for p in o.data.polygons: p.material_index = 1 if p.center.z > .97 else 0
    o.location = (x, 0, 0); steps.append(o)
    e = w.person(x, -.05, 0, P[cloths[i]], skins[i % 3], P[cloths[(i + 3) % 10]] if i % 3 != 1 else None, 1.24, None, random.uniform(-.3, .3)); folk.append(e)
    b = bpy.data.objects.new('bowl', None); w.S.collection.objects.link(b)
    ring, rows = 20, [(0, .07), (.05, .13), (.1, .16), (.1, .145), (.06, .11)]
    verts = [(r * math.cos(k / ring * math.tau), r * math.sin(k / ring * math.tau), h) for h, r in rows for k in range(ring)]
    faces = [(q * ring + k, q * ring + (k + 1) % ring, (q + 1) * ring + (k + 1) % ring, (q + 1) * ring + k) for q in range(len(rows) - 1) for k in range(ring)]
    w.mesh('dish', verts, faces, P['paper'], True).parent = b
    for k, (tx, ty, tz) in enumerate([(-.06, -.05, .11), (.06, -.05, .11), (0, .06, .11), (0, -.01, .19)]): w.blob((tx, ty, tz), .068, tomato, k + i, .06, b)
    bowls.append(b)
gate = bpy.data.objects.new('gate', None); w.S.collection.objects.link(gate)
for y in (-.62, .62): w.rod((0, y, -.02), (0, y, .92), .035, P['roof'], gate); w.blob((0, y, .96), .07, P['roof'], 3, .03, gate)
_, rope = w.curve_points([(0, -.62, .8), (0, -.3, .66), (0, 0, .62), (0, .3, .66), (0, .62, .8)], 30); w.tube(rope, .03, P['roof']).parent = gate
w.floor(-.8); w.light(3.6, -40); w.camera((0, 0, 1.02), -72, 17, 7.0, 64 if not FEAST else 58)
ease = lambda t: t * t * (3 - 2 * t)

def pose(f):
    if FEAST: rich, left, t = ease(min(1, (f - 1) / 13)), 4, 0
    else: rich, left, t = 0, PEOPLE - (f - 1) // BEAT, ((f - 1) % BEAT) / BEAT
    for i in range(PEOPLE):
        h = height(i, rich); steps[i].scale.z = h; x = -X0 + i * W; folk[i].location = (x, -.05, h)
        has = i < left; going = i == left - 1 and t > 0; out = ease(t) if going else 0
        bowls[i].location = (x, -.05, h + .88 + out * 1.5); k = 1 - out ** 3 if has else 0; bowls[i].scale = (k, k, k)
    edge = lambda n: (-X0 + (n - .5) * W, height(n, rich) if n < PEOPLE else 0)
    (x0, z0), (x1, z1) = edge(left), edge(max(1, left - 1)); gate.location = (x0 + (x1 - x0) * ease(t), 0, z0 + (z1 - z0) * ease(t))
bpy.app.handlers.frame_change_pre.append(lambda s, d=None: pose(s.frame_current))
w.render(int(os.environ.get('SIZE', 840)), int(os.environ.get('SAMPLES', 8)))
