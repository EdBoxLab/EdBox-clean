import bpy, math, random, sys
from mathutils import Vector, noise
out, first, last, step, w, h = sys.argv[sys.argv.index('--')+1:]
first, last, step, w, h = map(int, (first, last, step, w, h))
random.seed(7); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; END=120
def col(hexa):
    v=[int(hexa[i:i+2],16)/255 for i in (0,2,4)]; return [((c+.055)/1.055)**2.4 if c>.04045 else c/12.92 for c in v]+[1]
def mat(name, stops, scale=2.2, rough=.95, bump=.25):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; p.inputs['Roughness'].default_value=rough
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=3; t.inputs['Distortion'].default_value=.15
    c=n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'],t.inputs['Vector']); r=n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='EASE'
    for i,(pos,hx) in enumerate(stops):
        e=r.color_ramp.elements[i] if i<2 else r.color_ramp.elements.new(pos); e.position=pos; e.color=col(hx)
    l.new(t.outputs['Fac'],r.inputs['Fac']); l.new(r.outputs['Color'],p.inputs['Base Color'])
    b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; l.new(t.outputs['Fac'],b.inputs['Height']); l.new(b.outputs['Normal'],p.inputs['Normal']); return m
grass=mat('grass',[(.35,'86b98a'),(.66,'dfe7a6'),(.5,'b4d191')],1.1,bump=.08); soil=mat('soil',[(.3,'d99c86'),(.7,'f7d9c4'),(.5,'ebbba3')],1.4,bump=.12)
leaf=mat('leaf',[(.36,'2f7f73'),(.66,'9fd0a0'),(.5,'5ba88a')],1.5,bump=.18); bloom=mat('bloom',[(.36,'f08672'),(.66,'ffe0cf'),(.5,'fab4a0')],1.5,bump=.18); bark=mat('bark',[(.3,'5d3f3a'),(.7,'a87762')],6); paper=mat('paper',[(.3,'fff6ea'),(.7,'ffffff')],3); roof=mat('roof',[(.3,'d9482a'),(.7,'f08a5d')],5)
def link(o,m): o.data.materials.append(m); [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
def grow(o, start, dur=22, s=1.0):
    for f,k in ((start,.001),(start+dur*.7,s*1.08),(start+dur,s)): o.scale=(k,k,k); o.keyframe_insert('scale',frame=f)
bpy.ops.mesh.primitive_cube_add(size=2); B=bpy.context.object
for ax in range(1): B.scale=(2,2,1.05); bpy.ops.object.transform_apply(scale=True)
sub=B.modifiers.new('s','SUBSURF'); sub.subdivision_type='SIMPLE'; sub.levels=sub.render_levels=6; bpy.ops.object.modifier_apply(modifier='s')
B.data.materials.append(soil); B.data.materials.append(grass)
def ground(x,y): return 1.05+.22*noise.noise(Vector((x*.7,y*.7,3)))+.35*math.exp(-((x-.5)**2+(y-.5)**2)*.6)
for v in B.data.vertices:
    c=v.co; r=.09*noise.noise(c*2.3)+.05*noise.noise(c*6)
    if c.z>1.04: c.z=ground(c.x,c.y); 
    else:
        k=1-(1.05-c.z)*.05; c.x=c.x*k+r*(1 if c.x>0 else -1)*(abs(c.x)>1.98); c.y=c.y*k+r*(1 if c.y>0 else -1)*(abs(c.y)>1.98)
for p in B.data.polygons: p.use_smooth=True; p.material_index=1 if (p.center.z>.86+.1*noise.noise(p.center*3)) else 0
def blob(loc,r,m,start,seed,parent=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4 if r>.2 else 2,radius=1); o=bpy.context.object; o.location=loc; of=Vector((seed*3.1,seed*1.7,0))
    for v in o.data.vertices: v.co*=1+.2*noise.noise(v.co*1.5+of)+.035*noise.noise(v.co*4+of)
    link(o,m); o.parent=parent; grow(o,start,24,r); return o
def tree(x,y,h,r,m,start,seed):
    E=bpy.data.objects.new('tree',None); S.collection.objects.link(E); E.location=(x,y,ground(x,y)-.05); E.rotation_euler=(random.uniform(-.06,.06),random.uniform(-.06,.06),0); grow(E,start,34)
    bpy.ops.mesh.primitive_cone_add(vertices=14,radius1=.09*h,radius2=.045*h,depth=h,location=(0,0,0)); t=bpy.context.object
    for v in t.data.vertices: v.co.z+=h/2
    link(t,bark); t.parent=E
    for i in range(5):
        a=i*2.4+seed; q=0 if i==0 else .55*r; k=r*(1 if i==0 else random.uniform(.55,.78))
        blob((q*math.cos(a),q*math.sin(a),h+(.35*r if i==0 else random.uniform(-.2,.25)*r)),k,m,start-14+i*7,seed+i,E)
tree(.55,.55,1.75,.95,leaf,26,1); tree(-1.15,.95,1.0,.55,leaf,40,5); tree(1.35,-.75,.75,.42,bloom,52,9); tree(-1.4,-.35,.6,.36,bloom,60,14)
for i in range(46):
    x,y=random.uniform(-1.85,1.85),random.uniform(-1.85,1.85)
    if (x-.0)**2+(y+.95)**2<.34: continue
    blob((x,y,ground(x,y)+.02),random.uniform(.05,.14),random.choice([grass,leaf,leaf,bloom]),int(6+random.random()*60),i+30)
g=ground(-.05,-.95)-.03; bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,0)); H=bpy.context.object
for v in H.data.vertices: v.co=Vector((v.co.x*.62,v.co.y*.52,(v.co.z+.5)*.46))
H.location=(-.05,-.95,g); link(H,paper); [setattr(p,'use_smooth',False) for p in H.data.polygons]; grow(H,76)
me=bpy.data.meshes.new('roof'); a,b,zz,t=.4,.35,.44,.3; me.from_pydata([(-a,-b,zz),(a,-b,zz),(a,b,zz),(-a,b,zz),(-a,0,zz+t),(a,0,zz+t)],[],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5),(0,3,2,1)]); R=bpy.data.objects.new('roof',me); S.collection.objects.link(R); R.location=H.location; me.materials.append(roof); grow(R,82)
for dx in (-.15,.15):
    bpy.ops.mesh.primitive_plane_add(size=.13); W=bpy.context.object; W.rotation_euler=(math.pi/2,0,0); W.location=(-.05+dx,-.95-.265,g+.25); wm=bpy.data.materials.new('win'); wm.use_nodes=True; p=wm.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value=col('ffb84d'); p.inputs['Emission Strength'].default_value=5; W.data.materials.append(wm); grow(W,94,8)
bpy.ops.mesh.primitive_plane_add(size=2400,location=(0,0,-.42)); sea=bpy.context.object; sm=bpy.data.materials.new('sea'); sm.use_nodes=True; n=sm.node_tree.nodes; l=sm.node_tree.links; p=n['Principled BSDF']; p.inputs['Roughness'].default_value=.24; p.inputs['Base Color'].default_value=col('a9d6cd')
tx=n.new('ShaderNodeTexNoise'); tx.noise_dimensions='4D'; tx.inputs['Scale'].default_value=.9; tx.inputs['Detail'].default_value=3; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,2.6,1); l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],tx.inputs['Vector']); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.05; l.new(tx.outputs['Fac'],bp.inputs['Height']); l.new(bp.outputs[0],p.inputs['Normal'])
for f,v in ((1,0),(END,2.2)): tx.inputs['W'].default_value=v; tx.inputs['W'].keyframe_insert('default_value',frame=f)
sea.data.materials.append(sm)
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; n=wd.node_tree.nodes; l=wd.node_tree.links; bg=n['Background']; bg.inputs['Strength'].default_value=.85; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); rp=n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Generated'],sx.inputs[0]); l.new(sx.outputs['Z'],rp.inputs[0]); l.new(rp.outputs[0],bg.inputs['Color']); e=rp.color_ramp.elements; e[0].position=0; e[0].color=col('ffe3cd'); e[1].position=.55; e[1].color=col('9fcfd0'); q=e.new(.16); q.color=col('f6ece0')
L=bpy.data.lights.new('sun','SUN'); L.energy=3.6; L.angle=.3; L.color=col('ffe2bd')[:3]; o=bpy.data.objects.new('sun',L); o.rotation_euler=(math.radians(56),math.radians(8),math.radians(-48)); S.collection.objects.link(o)
C=bpy.data.cameras.new('cam'); C.lens=58; cam=bpy.data.objects.new('cam',C); S.collection.objects.link(cam); S.camera=cam; T=bpy.data.objects.new('t',None); T.location=(0,0,1.75); S.collection.objects.link(T); k=cam.constraints.new('TRACK_TO'); k.target=T
C.shift_x=-.2
for f,a,d,z in ((1,-118,23,5.6),(END,-62,22,7.4)):
    r=math.radians(a); cam.location=(d*math.cos(r),d*math.sin(r),z); cam.keyframe_insert('location',frame=f)
S.render.engine='BLENDER_EEVEE' if 'BLENDER_EEVEE' in [i.identifier for i in S.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
S.eevee.taa_render_samples=20; S.render.resolution_x=w; S.render.resolution_y=h; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
S.render.image_settings.file_format='JPEG'; S.render.image_settings.quality=90; S.frame_start=1; S.frame_end=END
for i,f in enumerate(range(first,last+1,step)): S.frame_set(f); S.render.filepath=f'{out}/{f:03d}.jpg'; bpy.ops.render.render(write_still=True); print('RENDERED',f,flush=True)
