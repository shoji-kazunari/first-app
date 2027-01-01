"""配信部屋の背景を作る。 使い方: python render-room.py <出力先> [倍率] [サンプル数]   （要: pip install bpy==5.1.2）
back = 壁・棚・ネオン・椅子 / front = 机・マイク・キーボード・モニター（透過）。キャラはこの2枚の間に描く。"""
import bpy, math, random, sys
from mathutils import Vector
out = sys.argv[1]; scale = float(sys.argv[2]) if len(sys.argv) > 2 else 1; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 32
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; random.seed(4)
BACK, FRONT = [], []; cur = BACK

def mat(name, color, rough=.5, emit=0, metal=0, sheen=0, bump=0, bscale=40):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emit
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bscale; n.inputs['Detail'].default_value = 6
        u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .01
        nt.links.new(n.outputs['Fac'], u.inputs['Height']); nt.links.new(u.outputs['Normal'], b.inputs['Normal'])
    return m
def done(o, m):
    o.data.materials.append(m); cur.append(o)
    for p in getattr(o.data, 'polygons', []): p.use_smooth = True
    return o
def box(x, y, z, sx, sy, sz, m, bev=.01, rot=(0, 0, 0), seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg
    return done(o, m)
def ball(x, y, z, r, m, s=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=r, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = s; return done(o, m)
def cyl(x, y, z, r, h, m, rot=(0, 0, 0), bev=.003):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=h, location=(x, y, z), rotation=rot); o = bpy.context.object
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; b.limit_method = 'ANGLE'; return done(o, m)
def tube(pts, r, m, cyclic=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = cyclic; s.use_endpoint_u = not cyclic; s.order_u = 3; o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); return done(o, m)
def light(kind, loc, power, color, size=.5, target=None, sy=None):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = color
    if kind == 'AREA':
        l.size = size
        if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); o.location = loc; sc.collection.objects.link(o)
    if target: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

wall = mat('wall', (.62, .5, .55), .9, bump=.25, bscale=90); white = mat('white', (.85, .82, .84), .4); wood = mat('wood', (.42, .24, .15), .5, bump=.3, bscale=14)
pink = mat('pink', (.86, .25, .42), .42, bump=.15, bscale=160); cream = mat('cream', (.9, .82, .84), .45, bump=.15, bscale=160); black = mat('black', (.015, .013, .02), .4); metal = mat('metal', (.7, .7, .74), .25, metal=1)
fur = mat('fur', (.95, .88, .9), .95, sheen=1, bump=.9, bscale=70); furp = mat('furp', (.45, .85, .8), .95, sheen=1, bump=.9, bscale=70)
neon = lambda n, c, e: mat(n, c, .3, e)
# 壁と床
box(0, 2.3, 1.3, 6, .05, 3.4, wall, 0); box(-2.5, 1, 1.3, .05, 4, 3.4, wall, 0)
# 右の棚（本・箱・ぬいぐるみ・フィギュア）
for z in (.62, 1.0, 1.44): box(.98, 2.05, z, 1.5, .34, .03, white, .004)
for x in (.25, .74, 1.23, 1.72): box(x, 2.05, .8, .025, .34, .4, white, .004)
colors = [(.75, .2, .35), (.2, .35, .6), (.9, .75, .5), (.3, .2, .45), (.85, .85, .9), (.15, .5, .5)]
bm = [mat(f'book{i}', c, .6) for i, c in enumerate(colors)]
x = .31
while x < .7: w = random.uniform(.025, .05); h = random.uniform(.2, .28); box(x, 2, .64 + h / 2, w, .2, h, random.choice(bm), .003); x += w + .002
box(.97, 2.0, .76, .36, .26, .24, wood, .01); box(.97, 1.865, .78, .1, .01, .03, metal, .004); box(1.48, 2.0, .74, .3, .26, .2, bm[3], .01)
def plush(x, y, z, k, m, ears):
    ball(x, y, z + .08 * k, .085 * k, m, (1, .9, 1)); ball(x, y - .02, z + .21 * k, .075 * k, m)
    for d in (-1, 1):
        ball(x + d * .03 * k, y - .088 * k, z + .22 * k, .009 * k, black); ball(x + d * .075 * k, y - .05 * k, z + .09 * k, .03 * k, m, (1, 1, 1.5)); ball(x + d * .05 * k, y - .07 * k, z + .02 * k, .035 * k, m)
        ball(x + d * .035 * k, y, z + (.33 if ears else .28) * k, (.028 if ears else .03) * k, m, (.8, .6, 2.6 if ears else 1), (0, d * .2, 0))
plush(.48, 1.98, 1.015, 1.0, fur, True); plush(1.38, 1.98, 1.015, 1.15, furp, False)
for i, c in enumerate(((.9, .7, .3), (.8, .3, .5))): cyl(.78 + i * .13, 2, 1.03, .04, .03, black); cyl(.78 + i * .13, 2, 1.11, .022, .14, bm[i * 2]); ball(.78 + i * .13, 2, 1.21, .032, mat(f'f{i}', c, .4))
x = .4
while x < 1.0: w = random.uniform(.03, .05); h = random.uniform(.18, .25); box(x, 2, 1.457 + h / 2, w, .18, h, random.choice(bm), .003); x += w + .003
# ネオン（オリジナルの図柄: 角の生えたハート、三日月、星）
def heart(cx, cz, k): return [(cx + k * 16 * math.sin(t) ** 3 / 16, 2.24, cz + k * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in [i * math.tau / 40 for i in range(40)]]
nx, nz = -.72, 1.5; np_ = neon('n1', (1, .06, .3), 16); nc = neon('n2', (.05, .7, 1), 13); ny = neon('n3', (1, .5, .05), 14)
tube(heart(nx, nz, .17), .011, np_, True)
for d in (-1, 1): tube([(nx + d * .07, 2.24, nz + .15), (nx + d * .13, 2.24, nz + .2), (nx + d * .15, 2.24, nz + .28), (nx + d * .17, 2.24, nz + .17), (nx + d * .14, 2.24, nz + .12)], .009, nc)
mo = [(-1.16 + .13 * math.cos(a), 2.24, 1.42 + .13 * math.sin(a)) for a in [math.radians(40 + i * 20) for i in range(15)]]; mi = [(-1.10 + .1 * math.cos(a), 2.24, 1.42 + .1 * math.sin(a)) for a in [math.radians(305 - i * 20) for i in range(13)]]; tube(mo + mi, .01, ny, True)
st = [(1.25 + (.1 if i % 2 == 0 else .045) * math.sin(i * math.pi / 5), 2.05, 1.6 + (.1 if i % 2 == 0 else .045) * math.cos(i * math.pi / 5)) for i in range(10)]; tube([p for p in st for _ in (0, 1)], .009, ny, True)
# 間接照明とイルミネーション
tube([(.24, 2.2, .99), (1.0, 2.2, .99), (1.72, 2.2, .99)], .006, neon('led', (.5, .12, 1), 22))
for i in range(26): t = i / 25; ball(-1.7 + t * 1.95, 2.2, 1.86 - .13 * math.sin(t * math.pi * 3) ** 2, .011, neon('bulb', (1, .55, .2), 30) if i == 0 else bpy.data.materials['bulb'])
# 左の飾り棚と観葉植物
box(-1.3, 2.1, 1.0, .95, .26, .03, white, .004); cyl(-1.55, 2.08, 1.07, .06, .11, white)
leaf = mat('leaf', (.08, .3, .14), .5)
for i in range(16): a = i * 2.4; ball(-1.55 + .09 * math.cos(a), 2.08 + .06 * math.sin(a), 1.19 + i * .009, .055, leaf, (.35, .15, 1.4), (.5 * math.sin(a), .7 * math.cos(a), a))
plush(-1.05, 2.02, 1.015, .95, bm[0] if False else mat('plum', (.45, .2, .55), .95, sheen=1, bump=.9, bscale=70), False)
# ゲーミングチェア
def pad(x, y, z, sx, sy, sz, m, rot=(0, 0, 0)):
    o = box(x, y, z, sx, sy, sz, m, min(sx, sz, sy) * .42, rot, 8); return o
T = .0; chair0 = len(BACK)
pad(T, .27, 1.02, .42, .12, .82, pink); pad(T, .235, 1.0, .25, .12, .72, cream)
for d in (-1, 1):
    pad(T + d * .235, .235, 1.12, .12, .17, .5, pink, (0, d * .16, d * -.35)); pad(T + d * .225, .24, .78, .13, .2, .34, pink, (0, d * -.1, d * -.35)); pad(T + d * .115, .29, 1.42, .1, .1, .14, black)
pad(T, .28, 1.46, .36, .11, .15, pink); pad(T, .2, 1.36, .25, .1, .13, cream)
for d in (-1, 1): box(T + d * .125, .172, 1.0, .004, .01, .6, black, 0)

for o in BACK[chair0:]: k = .84; o.scale = [v * k for v in o.scale]; p = o.location; o.location = (p.x * k, p.y * k + .24, .92 + (p.z - .92) * k - .03)

cur = FRONT
desk = mat('desk', (.8, .74, .78), .35, bump=.05, bscale=30)
box(0, -.36, .925, 3, .5, .035, desk, .006)
box(.0, -.36, .944, 1.0, .36, .004, mat('mat', (.28, .12, .3), .8), .002)
# キーボード（七色に光る）
box(.0, -.3, .956, .4, .14, .018, white, .006, (math.radians(4), 0, 0))
keys = [mat(f'k{i}', c, .4, .5) for i, c in enumerate([(1, .45, .6), (.95, .8, .9), (.6, .5, 1), (.95, .9, .95)])]
for r in range(4):
    for c in range(14): box(-.182 + c * .028, -.35 + r * .03, .972 + r * .0022, .023, .024, .012, keys[(r + c // 3) % 4], .004, (math.radians(4), 0, 0), 2)
ball(.33, -.34, .962, .035, white, (.9, 1.5, .55)); cyl(-.36, -.36, .99, .035, .09, cream); tube([(-.395, -.36, 1.015), (-.43, -.36, 1.01), (-.43, -.36, .975), (-.393, -.36, .965)], .006, cream)
# マイクとアーム
tube([(-.75, -.2, .94), (-.72, -.2, 1.16), (-.69, -.2, 1.3)], .011, black); tube([(-.69, -.2, 1.3), (-.5, -.28, 1.2), (-.3, -.34, 1.09)], .009, black); ball(-.69, -.2, 1.3, .02, metal)
mr = (0, math.radians(62), math.radians(20)); md = Vector((math.cos(math.radians(20)) * .9, math.sin(math.radians(20)) * .9, .45)).normalized(); mp = Vector((-.262, -.33, 1.082))
def along(k): return mp + md * k
q = md.to_track_quat('Z', 'Y').to_euler(); a = along(0); cyl(*a, .027, .1, black, q, .006); a = along(.075); cyl(*a, .03, .06, mat('mesh', (.35, .35, .38), .35, metal=1, bump=1, bscale=600), q, .014); a = along(.046); cyl(*a, .0315, .006, neon('ring', (1, .1, .4), 5), q, .001)
# 斜めに置いたモニターの背中
mrot = (0, 0, math.radians(-38)); box(.7, -.3, 1.17, .5, .025, .3, black, .01, mrot); box(.655, -.325, 1.17, .2, .03, .16, mat('mback', (.05, .045, .06), .5), .02, mrot); box(.66, -.28, .98, .05, .03, .12, metal, .006, mrot); box(.66, -.28, .946, .2, .15, .008, metal, .004, mrot)
c = math.radians(-38); tube([(.655 + .11 * math.cos(c + math.pi * i / 10 * 2) * math.cos(c), -.348 - .11 * math.cos(c + math.pi * i / 10 * 2) * math.sin(-c), 1.17 + .07 * math.sin(c + math.pi * i / 10 * 2)) for i in range(10)], .003, nc, True)

light('AREA', (-.9, 1.9, 2.3), 26, (1, .2, .55), 1.2, (-.7, 2.3, 1.2)); light('AREA', (1.3, 1.7, 2.2), 30, (.45, .16, 1), 1, (1, 2.3, 1))
light('AREA', (0, -1.5, 1.9), 13, (1, .84, .8), 1.1, (0, .1, 1.1)); light('AREA', (1.1, .6, 1.6), 13, (.45, .2, 1), .5, (0, .2, 1.1)); light('AREA', (-1.2, .7, 1.7), 13, (1, .25, .5), .5, (0, .2, 1.1))
light('AREA', (.45, -.15, 1.17), 1.5, (.5, .8, 1), .35, (0, 0, 1.1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .03, .07, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0, -1.35, 1.27); co.rotation_euler = (math.radians(84.5), 0, 0); cam.lens = 34; cam.dof.use_dof = True; cam.dof.focus_distance = 1.3; cam.dof.aperture_fstop = .95
sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .12
sc.render.resolution_x = int(1440 * scale); sc.render.resolution_y = int(580 * scale); sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
for name, show, hide in (('back', BACK, FRONT), ('front', FRONT, BACK)):
    for o in show: o.visible_camera = True
    for o in hide: o.visible_camera = False
    sc.render.film_transparent = name == 'front'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if name == 'front' else 'RGB'
    sc.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
