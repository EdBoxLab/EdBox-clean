import bpy, math, os, random, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as w

LOOP, TURN, SEA = 20, 1, .62
P = w.start(11)
rubber = w.paint('rubber', [(.3, '17403c'), (.7, '2f6a62')], 4, .5, .05)
w.block((6.0, 3.3), -.9, -1.55, P['soil'], P['sand'], hill=lambda x, y: .1 * noise.noise(Vector((x * .9, y * .9, 2))) + .06)
sea = w.block((5.92, 3.22), SEA, -.93, P['water'], ragged=0, hill=lambda x, y: .03 * noise.noise(Vector((x * 1.3, y * 2.1, 5)))); sea.visible_shadow = False
def land(x, seed, roof):
    b = w.grass_block((1.35, 2.7), .86, -.95, P, seed, .06); b.location.x = x
    w.tree(x - .12, .85, .86, .5, .34, P['leaf'], P['bark'], seed); w.tree(x + .22, .3, .86, .34, .22, P['bloom'], P['bark'], seed + 3)
    w.box((x - .05, -.42, 1.06), (.44, .4, .4), P['paper'], .03); w.mesh('roof', [(x - .33, -.68, 1.26), (x + .23, -.68, 1.26), (x + .23, -.16, 1.26), (x - .33, -.16, 1.26), (x - .33, -.42, 1.52), (x + .23, -.42, 1.52)], [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)], roof)
    for s in (-1, 1): w.rod((x + s * .12, -1.0, .86), (x, -1.0, 2.0), .024, P['green']); w.rod((x, -1.0 + s * .12, .86), (x, -1.0, 2.0), .024, P['green'])
    w.blob((x, -1.0, 2.03), .075, P['roof'], 3, .05)
land(-2.25, 4, P['roof']); land(2.25, 8, P['sky'])
for i in range(20): w.blob((random.uniform(-1.4, 1.4), random.uniform(-1.45, 1.45), -.82), random.uniform(.05, .14), P[random.choice(['leaf', 'bloom', 'plum', 'sand'])], i, .3)
routes = []
for y, dip in ((-1.05, -.62), (0, -.66), (1.05, -.6)):
    routes.append(w.curve_points([(-1.72, y * .8, .92), (-1.46, y * .9, .6), (-1.1, y, dip + .25), (-.5, y, dip), (.5, y, dip), (1.1, y, dip + .25), (1.46, y * .9, .6), (1.72, y * .8, .92)], 90))
parts = []
for at, pts in routes:
    whole = w.tube(pts, .052, rubber); left = [p.copy() for p in pts[:41]]; right = [p.copy() for p in pts[50:]]
    for k, p in enumerate(left[-9:]): p.z += .016 * k ** 1.6; p.y -= .012 * k
    for k, p in enumerate(right[:9][::-1]): p.z += .016 * k ** 1.6; p.y += .012 * k
    parts.append((whole, w.tube(left, .052, rubber), w.tube(right, .052, rubber)))
COL = ['sun', 'roof', 'leaf', 'plum', 'bloom', 'sky', 'sun', 'roof', 'leaf', 'plum', 'bloom', 'sky']
cubes = [w.box((0, 0, 0), (.3, .3, .3), P[c], .05) for c in COL]
w.floor(-1.6); w.light(3.6, -44); w.camera((0, 0, .18), -80, 17, 7.0, 76)
ORDER = [1, 2, 0]

def pose(f):
    state, t = f // LOOP, (f % LOOP) / LOOP
    cut = ORDER[:state]; alive = [r for r in range(3) if r not in cut]
    for r, (whole, left, right) in enumerate(parts): whole.hide_render = r in cut; left.hide_render = right.hide_render = r not in cut
    each = len(cubes) // len(alive) if alive else 0
    for i, c in enumerate(cubes):
        if alive:
            share = (i // len(alive) + t) / each; spot = routes[alive[i % len(alive)]][0](share); c.location = (spot.x, spot.y, spot.z + .2); c.rotation_euler = (0, 0, .25 * math.sin(i)); k = min(1, share * 9, (1 - share) * 9); c.scale = (max(.001, k),) * 3
        else: c.location = (-1.82 + i % 2 * .22, -.9 + (i // 2 % 3) * .5 + .1 * (i % 2), .99 + i // 6 * .2); c.scale = (1, 1, 1); c.rotation_euler = (0, 0, i * .4)
bpy.app.handlers.frame_change_pre.append(lambda s, d=None: pose(s.frame_current))
w.render(int(os.environ.get('SIZE', 840)), int(os.environ.get('SAMPLES', 8)))
