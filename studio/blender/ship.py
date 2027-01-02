import bpy, math, os, random, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as w

BOXES, BEAT, SINK, SEA, KEEL = 10, 5, 18, 1.0, 1.28
LUMP = os.environ.get('LUMP')
P = w.start()
block = w.block((5.2, 3.4), -.95, -1.75, P['soil'], P['sand'], hill=lambda x, y: .1 * noise.noise(Vector((x * .9, y * .9, 2))) + .1)
sea = w.block((5.12, 3.32), SEA, -.98, P['water'], ragged=0, hill=lambda x, y: .035 * noise.noise(Vector((x * 1.3, y * 2.1, 5))), cuts=6)
sea.visible_shadow = False
for i in range(26):
    x, y = random.uniform(-2.4, 2.4), random.uniform(-1.5, 1.5)
    w.blob((x, y, -.82), random.uniform(.06, .17), P[random.choice(['leaf', 'bloom', 'bloom', 'sand', 'plum'])], i, .3)
for i in range(7):
    x, y = random.choice([-2.1, -1.9, 2.0, 2.2, 1.7, -1.6]) + random.uniform(-.1, .1), random.uniform(-1.4, -.5)
    for k in range(3): w.rod((x + k * .07, y, -.9), (x + k * .07 + random.uniform(-.08, .08), y, -.45 + random.random() * .25), .022, P['leaf'])

ship = bpy.data.objects.new('ship', None); w.S.collection.objects.link(ship)
def hull(z0, z1, material, rows=5):
    ring = 44; verts, faces = [], []
    def outline(t, z):
        a = t * math.tau; c, s = math.cos(a), math.sin(a); full = min(1, .6 + .4 * (z / KEEL) ** .5)
        x = math.copysign(abs(c) ** .62, c) * 1.72 * (.84 + .16 * z / KEEL); y = math.copysign(abs(s) ** .6, s) * .56 * full
        if x > .7: y *= max(.04, 1 - ((x - .7) / (1.02 + .2 * z / KEEL)) ** 1.9); x += .26 * ((x - .7) / 1.02) * (z / KEEL)
        return (x, y, z + (.13 * max(0, (x - 1) / .8) ** 1.6 if z > KEEL - .02 else 0))
    for r in range(rows + 1):
        for i in range(ring): verts.append(outline(i / ring, z0 + (z1 - z0) * r / rows))
    for r in range(rows):
        for i in range(ring): j = (i + 1) % ring; faces.append((r * ring + i, r * ring + j, (r + 1) * ring + j, (r + 1) * ring + i))
    faces.append(tuple(range(ring))[::-1]); faces.append(tuple(rows * ring + i for i in range(ring)))
    o = w.mesh('hull', verts, faces, material, True); o.parent = ship
    o.data.polygons[-1].use_smooth = o.data.polygons[-2].use_smooth = False
    e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(50); return o
hull(0, .62, P['roof']); hull(.62, .7, P['paper'], 1); hull(.7, KEEL, P['green'])
w.box((-1.26, 0, KEEL + .3), (.5, .78, .6), P['paper'], .05, ship); w.box((-1.2, 0, KEEL + .7), (.42, .96, .2), P['paper'], .05, ship)
w.rod((-1.36, 0, KEEL + .7), (-1.36, 0, KEEL + 1.12), .12, P['sun'], ship, 24); w.rod((-1.36, 0, KEEL + .96), (-1.36, 0, KEEL + 1.03), .125, P['green'], ship, 24)
for y in (-.3, -.1, .1, .3): w.box((-.985, y, KEEL + .7), (.02, .12, .1), P['sky'], .01, ship)
for x in (-1.4, -1.26, -1.12): w.box((x, -.395, KEEL + .34), (.09, .02, .1), P['sky'], .01, ship)

GAP = .64
spots = [(-.56 + c * GAP, r, k) for k in range(2) for c in range(3) for r in (-1, 1)][:BOXES]
colours = ['roof', 'sun', 'sky', 'bloom', 'plum', 'leaf', 'sun', 'sky', 'roof', 'plum']
def drop(n): return .34 + n * .088
def rest(n): return SEA - drop(n) - .0
END = BOXES * BEAT
w.key(ship, 'location', 1, (0, 0, rest(0)))
for n in range(BOXES):
    f = 1 + n * BEAT
    w.key(ship, 'location', f + 3, (0, 0, rest(n))); w.key(ship, 'location', f + 4, (0, 0, rest(n + 1) - .05)); w.key(ship, 'location', f + 5, (0, 0, rest(n + 1)))
top = 3.15
for n, (x, r, k) in enumerate(spots):
    bx = w.box((0, 0, 0), (.58, .44, .36), P[colours[n]], .025)
    for i in range(5): w.box((-.2 + i * .1, -.222, 0), (.03, .012, .28), P[colours[n]], .004, bx)
    f = 1 + n * BEAT; y = r * .235; z = KEEL + .19 + k * .37; hang = top - .75
    bx.scale = (0, 0, 0) if n else (1, 1, 1); bx.keyframe_insert('scale', frame=max(0, f - 1)); bx.scale = (1, 1, 1); bx.keyframe_insert('scale', frame=f)
    w.key(bx, 'location', f, (x, y, hang)); w.key(bx, 'location', f + 3, (x, y, rest(n) + z))
    bx.location = (x, y, rest(n + 1) + z - .05); bx.keyframe_insert('location', frame=f + 4)
    for later in range(n + 1, BOXES):
        g = 1 + later * BEAT
        for at, zed in ((g, rest(later)), (g + 3, rest(later)), (g + 4, rest(later + 1) - .05)): bx.location = (x, y, zed + z); bx.keyframe_insert('location', frame=at)
    bx.location = (x, y, rest(BOXES) + z); bx.keyframe_insert('location', frame=1 + END)
    bx['local'] = (x, y, z)
    rope = w.rod((x, y, hang + .18), (x, y, top + 4), .014, P['green'])
    for at, size in ((max(0, f - 1), 0 if n else 1), (f, 1), (f + 1, 0)): rope.scale = (size, size, size); rope.keyframe_insert('scale', frame=at)
w.floor(-1.8); w.light(); w.camera((.05, 0, .68), -66, 17, 6.6, 76)

if LUMP:
    for o in [o for o in bpy.data.objects if o.parent == ship or 'local' in o or (o.parent and 'local' in o.parent)]: bpy.data.objects.remove(o)
    for o in list(bpy.data.objects):
        if o.name.startswith('Cylinder') and o.location.z > 4: bpy.data.objects.remove(o)
    iron = w.paint('iron', [(.34, '2f474f'), (.68, '7d979f'), (.5, '4f6a73')], 2.4, .5, bump=.25)
    lump = w.blob((0, 0, 0), .42, iron, 4, .34)
    string = w.rod((0, 0, .3), (0, 0, 9), .014, P['green'])
    for f, z in ((1, 2.15), (4, 1.25), (20, -.66), (21, -.6), (22, -.64)): w.key(lump, 'location', f, (0, -.1, z)); w.key(lump, 'rotation_euler', f, (0, (f - 1) * .05, 0))
    string.location.z += 2.15; string.keyframe_insert('scale', frame=1); string.scale = (0, 0, 0); string.keyframe_insert('scale', frame=2)
    for i in range(9):
        b = w.blob((0, 0, 0), .035 + i % 3 * .018, P['paper'], i, 0)
        for f in range(1, 27): t = (f - 6 - i * 1.6) / 7; s = 1 if 0 < t < 1 else 0; b.scale = (s, s, s); b.keyframe_insert('scale', frame=f); b.location = (math.sin(i * 2.4) * .22, -.1 + math.cos(i * 1.7) * .18, -.3 + t * 1.25 - i * .06); b.keyframe_insert('location', frame=f)

def settle(f):
    t = f - (1 + END)
    if t <= 0 or LUMP: return
    k = min(1, t / SINK); ease = k * k * (3 - 2 * k); tilt = math.radians(-13) * math.sin(math.pi * min(1, k * 1.1)) - math.radians(5) * ease
    ship.animation_data_clear(); ship.location = (.1 * ease, 0, rest(BOXES) + (-.86 - rest(BOXES)) * ease); ship.rotation_euler = (math.radians(9) * ease, tilt, 0)
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if 'local' in o: o.animation_data_clear(); o.location = ship.matrix_world @ Vector(o['local']); o.rotation_euler = ship.rotation_euler
bpy.app.handlers.frame_change_post.append(lambda s, d=None: settle(s.frame_current))
w.render(int(os.environ.get('SIZE', 840)), int(os.environ.get('SAMPLES', 12)))
