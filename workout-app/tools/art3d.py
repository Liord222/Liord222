import bpy, math, sys
OUT=sys.argv[-1]
def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,col,metal=0,rough=.3,emit=None,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value=coat
    return m
def hexc(h):
    h=h.lstrip('#'); f=lambda v: ((v/255+.055)/1.055)**2.4 if v/255>.04045 else v/255/12.92
    return tuple(f(int(h[i:i+2],16)) for i in (0,2,4))
def light(loc,e,size,col=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=size; l.color=col
    o=bpy.data.objects.new('l',l); o.location=loc; bpy.context.collection.objects.link(o)
    c=o.constraints.new('TRACK_TO'); c.target=tgt; c.track_axis='TRACK_NEGATIVE_Z'; c.up_axis='UP_Y'
def setup(w,h,cam,look,lens,ortho=None):
    global tgt
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=96; s.cycles.use_denoising=True
    s.render.film_transparent=True; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'
    tgt=bpy.data.objects.new('t',None); tgt.location=look; bpy.context.collection.objects.link(tgt)
    c=bpy.data.cameras.new('c'); c.lens=lens
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    o=bpy.data.objects.new('c',c); o.location=cam; bpy.context.collection.objects.link(o); s.camera=o
    k=o.constraints.new('TRACK_TO'); k.target=tgt; k.track_axis='TRACK_NEGATIVE_Z'; k.up_axis='UP_Y'
    wd=bpy.data.worlds.new('w'); s.world=wd; wd.use_nodes=True
    bg=next(n for n in wd.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.86,.82,1,1); bg.inputs[1].default_value=.55
def render(n):
    bpy.context.scene.render.filepath=OUT+'/'+n; bpy.ops.render.render(write_still=True)
def bevel(o,w,seg=4,sub=0):
    b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    for p in o.data.polygons: p.use_smooth=True
def star(R,r,d,m,loc=(0,0,0),puff=.0,bev=.12):
    vs=[(0,-d,0),(0,d,0)]; 
    for k in range(10):
        a=math.radians(90+k*36); v=r if k%2 else R; vs.append((math.cos(a)*v,0,math.sin(a)*v))
    fs=[]
    for k in range(10):
        a=2+k; b=2+(k+1)%10; fs.append((0,b,a)); fs.append((1,a,b))
    me=bpy.data.meshes.new('s'); me.from_pydata(vs,[],fs); me.update(); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); o.location=loc
    me.materials.append(m)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=5; b.limit_method='ANGLE'; b.angle_limit=math.radians(8)
    return o
which=sys.argv[sys.argv.index('--')+1]
clean()
if which=='star':
    setup(256,256,(0,-9,1.2),(0,0,-.02),50,2.36)
    g=mat('g',hexc('#FFC40A'),0,.28,coat=.7); o=star(1.14,.57,.36,g,bev=.13); o.rotation_euler=(0,math.radians(6),math.radians(-10))
    light((-3,-6,5),620,4); light((4,-6,0),260,4,(1,.9,.6)); light((0,4,4),300,3); render('star.png')
if which=='podium':
    setup(900,400,(0,-11,3.3),(0,0,.28),50,7.2)
    w=mat('w',hexc('#FFFFFF'),0,.28,coat=.5); v=mat('v',hexc('#6D3FE0'),0,.25,coat=.8); g=mat('g',hexc('#FFC42E'),.75,.2)
    def cyl(r,h,z,m,b=.09):
        bpy.ops.mesh.primitive_cylinder_add(vertices=160,radius=r,depth=h,location=(0,0,z)); o=bpy.context.object; o.data.materials.append(m); bevel(o,b,6); return o
    cyl(3.05,.5,-.15,v); cyl(2.45,.46,.36,w); 
    bpy.ops.mesh.primitive_torus_add(major_radius=2.46,minor_radius=.055,major_segments=160,location=(0,0,.2)); bpy.context.object.data.materials.append(g)
    bpy.ops.mesh.primitive_torus_add(major_radius=3.06,minor_radius=.045,major_segments=160,location=(0,0,-.36)); bpy.context.object.data.materials.append(g)
    for p in bpy.context.object.data.polygons: p.use_smooth=True
    s=star(.2,.1,.08,g,(0,-2.98,-.13),bev=.02)
    light((-4,-6,7),900,4); light((5,-4,3),260,4,(.8,.7,1)); light((0,5,6),500,4); render('podium.png')
if which=='cup':
    setup(400,400,(0,-10,1.7),(0,0,.0),50,3.7)
    g=mat('g',hexc('#FFC21A'),.3,.2,coat=.6); v=mat('v',hexc('#6D3FE0'),0,.25,coat=.8); w=mat('w',(1,1,1),0,.3)
    prof=[(0,-.55),(.2,-.52),(.22,-.35),(.34,-.22),(.72,.1),(.92,.55),(.98,1.25),(1.05,1.36),(.98,1.42),(.86,1.36),(.8,.6),(.5,.15),(0,.05)]
    n=96; vs=[]; fs=[]
    for k in range(n):
        a=2*math.pi*k/n
        for r,z in prof: vs.append((math.cos(a)*r,math.sin(a)*r,z))
    L=len(prof)
    for k in range(n):
        for j in range(L-1): a=k*L+j; b=((k+1)%n)*L+j; fs.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new('c'); me.from_pydata(vs,[],fs); me.update(); o=bpy.data.objects.new('c',me); bpy.context.collection.objects.link(o); me.materials.append(g)
    for p in me.polygons: p.use_smooth=True
    s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2
    for sx in (-1,1):
        cu=bpy.data.curves.new('h','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.1; cu.bevel_resolution=6; sp=cu.splines.new('BEZIER'); pts=[(.95,1.1),(1.55,.95),(1.35,.3),(.72,.12)]; sp.bezier_points.add(3)
        for p,(x,z) in zip(sp.bezier_points,pts): p.co=(x*sx,0,z); p.handle_left_type=p.handle_right_type='AUTO'
        h=bpy.data.objects.new('h',cu); bpy.context.collection.objects.link(h); cu.materials.append(g)
    def cyl(r,h,z,m,b=.06):
        bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=h,location=(0,0,z)); o=bpy.context.object; o.data.materials.append(m); bevel(o,b,5)
    cyl(.42,.16,-.62,g); cyl(.75,.5,-1.0,v); cyl(.95,.2,-1.36,v)
    star(.42,.21,.12,w,(0,-.93,.75),bev=.03)
    light((-4,-6,5),760,3); light((4,-5,1),300,3,(1,.88,.6)); light((0,4,5),400,3); render('cup.png')

if which=='badge':
    setup(420,420,(0,-10,.5),(0,0,0),50,3.3)
    g=mat('g',hexc('#FFC21A'),.3,.2,coat=.6); v=mat('v',hexc('#7C4CF0'),0,.25,coat=.8); d=mat('d',hexc('#5A2FCC'),0,.3,coat=.5)
    def hexa(r,h,y,m,b):
        bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=r,depth=h,location=(0,y,0),rotation=(math.radians(90),0,0)); o=bpy.context.object; o.data.materials.append(m)
        bpy.ops.object.transform_apply(rotation=True); o.rotation_euler=(0,math.radians(30),0)
        x=o.modifiers.new('v','BEVEL'); x.width=b[0]; x.segments=10; x.limit_method='ANGLE'; x.angle_limit=math.radians(50)
        for p in o.data.polygons: p.use_smooth=False
    hexa(1.5,.5,0,g,(.16,)); hexa(1.2,.2,-.22,d,(.06,)); hexa(1.1,.2,-.28,v,(.08,))
    light((-4,-7,5),800,4); light((4,-6,0),260,4,(1,.9,.7)); light((0,4,5),300,3); render('badge.png')
