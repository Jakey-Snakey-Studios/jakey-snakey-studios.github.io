"""Arcade row render: one cabinet per game in a dark arcade, rendered with Cycles.
Writes row.png and hot.json (screen and cabinet boxes in image fractions)."""
import bpy, bmesh, math, json, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, '/home/claude/arcade')
from games import G

A = '/home/claude/arcade/'
APPS = '/home/claude/apps/'
TEX = '/home/claude/sdtex/Textures/'
W_PX, H_PX = int(sys.argv[-3]), int(sys.argv[-2])
SAMPLES = int(sys.argv[-1])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.render.resolution_x, sc.render.resolution_y = W_PX, H_PX
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.2

world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.003, 0.008, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 1


def hx(c, a=1):
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x ** 2.2 for x in v) + (a,)


def mat(name, col=(0.02, 0.02, 0.02, 1), rough=0.4, metal=0.0, emit=None, es=0.0, img=None, emit_img=None, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if emit_img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(emit_img)
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Emission Strength'].default_value = es
    elif emit:
        b.inputs['Emission Color'].default_value = emit
        b.inputs['Emission Strength'].default_value = es
    return m


def pbr(name, folder, scale=4.0, tint=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    def tex(suffix, non_color=False):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(f'{TEX}{folder}/{folder}_1K-JPG_{suffix}.jpg')
        if non_color: t.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    c = tex('Color'); r = tex('Roughness', True); n = tex('NormalGL', True)
    mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
    mix.inputs[2].default_value = (tint, tint, tint * 1.05, 1)
    nt.links.new(c.outputs['Color'], mix.inputs[1]); nt.links.new(mix.outputs[0], b.inputs['Base Color'])
    rm = nt.nodes.new('ShaderNodeMath'); rm.operation = 'MULTIPLY'; rm.inputs[1].default_value = 0.35
    nt.links.new(r.outputs['Color'], rm.inputs[0]); nt.links.new(rm.outputs[0], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.6
    nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


def obj_from_bm(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    o.data.materials.append(m); return o


def quad(name, pts, m, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs)
    lay = bm.loops.layers.uv.new()
    for l, u in zip(f.loops, uv): l[lay].uv = u
    return obj_from_bm(name, bm, m)


def box(name, c, s, m):
    bpy.ops.mesh.primitive_cube_add(location=c); o = bpy.context.object; o.name = name
    o.scale = (s[0] / 2, s[1] / 2, s[2] / 2); o.data.materials.append(m)
    bpy.ops.object.transform_apply(scale=True); return o


def cyl(name, c, r, h, m, rot=(0, 0, 0), v=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=c, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    bpy.ops.object.shade_smooth(); return o


# cabinet side profile (y = depth, front is -y; z = up), metres
PROF = [(0.0, 0.0), (0.0, 0.80), (-0.20, 0.86), (-0.20, 0.94), (0.08, 1.00), (0.16, 1.52),
        (0.06, 1.60), (0.04, 1.86), (0.76, 1.86), (0.76, 0.0)]
WID = 0.68
GAP = 0.98
BLACK = mat('black', (0.035, 0.035, 0.04, 1), 0.3, coat=0.5)
BEZEL = mat('bezel', (0.004, 0.004, 0.005, 1), 0.6)
GLASS = bpy.data.materials.new('glass'); GLASS.use_nodes = True
gb = GLASS.node_tree.nodes['Principled BSDF']
gb.inputs['Base Color'].default_value = (1, 1, 1, 1); gb.inputs['Roughness'].default_value = 0.02
gb.inputs['Transmission Weight'].default_value = 1.0; gb.inputs['IOR'].default_value = 1.45
CHROME = mat('chrome', (0.8, 0.8, 0.82, 1), 0.12, 1.0)
COIN = mat('coin', (0.05, 0.02, 0.0, 1), 0.4, emit=hx('#ff7a1a'), es=6)

hot = []
for gi, (slug, title, font, c1, c2, blurb) in enumerate(G):
    x0 = (gi - (len(G) - 1) / 2) * GAP
    # body: profile extruded across width, inset sides
    def body(name, xa, xb, m):
        bm = bmesh.new()
        L = [bm.verts.new((xa, y, z)) for y, z in PROF]
        R = [bm.verts.new((xb, y, z)) for y, z in PROF]
        bm.faces.new(L[::-1]); bm.faces.new(R)
        n = len(PROF)
        for i in range(n):
            j = (i + 1) % n; bm.faces.new((L[i], L[j], R[j], R[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return obj_from_bm(name, bm, m)
    body(f'{slug}-core', x0 - WID / 2 + 0.03, x0 + WID / 2 - 0.03, BLACK)
    trim = mat(f'{slug}-trim', hx(c1), 0.3, coat=0.5)
    side = mat(f'{slug}-side', (0.02, 0.02, 0.025, 1), 0.3, coat=0.6)
    for s in (-1, 1):
        xa = x0 + s * (WID / 2 - 0.03); xb = x0 + s * (WID / 2)
        body(f'{slug}-side{s}', min(xa, xb), max(xa, xb), side)
        # T-molding stripe along the front edge of each side panel
        for i in range(1, 8):
            (y1, z1), (y2, z2) = PROF[i - 1], PROF[i]
            mid = Vector((x0 + s * (WID / 2 - 0.015), (y1 + y2) / 2 - 0.004, (z1 + z2) / 2))
            ln = math.hypot(y2 - y1, z2 - z1); ang = math.atan2(z2 - z1, y2 - y1)
            bpy.ops.mesh.primitive_cube_add(location=mid, rotation=(ang, 0, 0))
            o = bpy.context.object; o.scale = (0.016, ln / 2 + 0.004, 0.012); o.data.materials.append(trim)
    # side art (game icon) on the left panel, facing -x
    art = mat(f'{slug}-art', img=f'{APPS}{slug}/icon-512.png', rough=0.35, coat=0.6)
    xs = x0 - WID / 2 - 0.001
    quad(f'{slug}-artq', [(xs, 0.62, 0.95), (xs, 0.22, 0.95), (xs, 0.22, 1.35), (xs, 0.62, 1.35)], art)
    # screen (emissive screenshot) set into the slanted face between PROF[4] and PROF[5]
    (ya, za), (yb, zb) = PROF[4], PROF[5]
    inset = 0.025
    def on(t, k):  # point along slanted face, pushed in by k
        y = ya + (yb - ya) * t; z = za + (zb - za) * t
        nrm = Vector((0, -(zb - za), (yb - ya))).normalized()
        return Vector((0, y, z)) - nrm * k
    hw = WID / 2 - 0.07
    p0, p1 = on(0.04, -0.002), on(0.96, -0.002)
    quad(f'{slug}-bezel', [(x0 - WID / 2 + 0.03, p0.y, p0.z), (x0 + WID / 2 - 0.03, p0.y, p0.z), (x0 + WID / 2 - 0.03, p1.y, p1.z), (x0 - WID / 2 + 0.03, p1.y, p1.z)], BEZEL)
    s0, s1 = on(0.1, -0.005), on(0.9, -0.005)
    scr = mat(f'{slug}-scr', emit_img=f'{A}tex/screen-{slug}.png', es=2.2, rough=0.3)
    sq = [(x0 - hw, s0.y, s0.z), (x0 + hw, s0.y, s0.z), (x0 + hw, s1.y, s1.z), (x0 - hw, s1.y, s1.z)]
    quad(f'{slug}-screen', sq, scr)
    g0, g1 = on(0.08, -0.012), on(0.92, -0.012)
    quad(f'{slug}-glass', [(x0 - hw - .02, g0.y, g0.z), (x0 + hw + .02, g0.y, g0.z), (x0 + hw + .02, g1.y, g1.z), (x0 - hw - .02, g1.y, g1.z)], GLASS)
    # marquee between PROF[6] and PROF[7]
    (ma, mza), (mb, mzb) = PROF[6], PROF[7]
    mq = mat(f'{slug}-mq', emit_img=f'{A}tex/marquee-{slug}.png', es=2.0)
    quad(f'{slug}-marquee', [(x0 - WID / 2 + 0.035, ma - 0.003, mza + 0.02), (x0 + WID / 2 - 0.035, ma - 0.003, mza + 0.02), (x0 + WID / 2 - 0.035, mb - 0.003, mzb - 0.02), (x0 - WID / 2 + 0.035, mb - 0.003, mzb - 0.02)], mq)
    # control panel: joystick + buttons on the sloped top PROF[3]->PROF[4]
    (pa, pza), (pb, pzb) = PROF[3], PROF[4]
    ang = math.atan2(pzb - pza, pb - pa)
    def cp(u, t, h=0):  # u across, t along slope
        y = pa + (pb - pa) * t; z = pza + (pzb - pza) * t
        nrm = Vector((0, -math.sin(ang), math.cos(ang)))
        return Vector((x0 + u, y, z)) + nrm * h
    btn = mat(f'{slug}-btn', hx(c1), 0.25, emit=hx(c1), es=0.6, coat=0.8)
    btn2 = mat(f'{slug}-btn2', hx(c2), 0.25, emit=hx(c2), es=0.4, coat=0.8)
    stick = mat(f'{slug}-ball', hx(c1), 0.15, coat=1.0)
    cyl(f'{slug}-shaft', cp(-0.16, 0.5, 0.05), 0.008, 0.1, CHROME, rot=(ang, 0, 0))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, location=cp(-0.16, 0.5, 0.11)); o = bpy.context.object
    o.data.materials.append(stick); bpy.ops.object.shade_smooth()
    for k, (u, t) in enumerate([(0.02, 0.62), (0.08, 0.66), (0.14, 0.7), (0.04, 0.32), (0.10, 0.36), (0.16, 0.4)]):
        cyl(f'{slug}-b{k}', cp(u, t, 0.008), 0.017, 0.016, btn if k < 3 else btn2, rot=(ang, 0, 0))
    # coin door
    quad(f'{slug}-door', [(x0 - 0.12, -0.001, 0.35), (x0 + 0.12, -0.001, 0.35), (x0 + 0.12, -0.001, 0.62), (x0 - 0.12, -0.001, 0.62)], mat(f'{slug}-dm', (0.06, 0.06, 0.065, 1), 0.3, 0.9))
    for u in (-0.05, 0.05):
        quad(f'{slug}-coin{u}', [(x0 + u - 0.02, -0.003, 0.52), (x0 + u + 0.02, -0.003, 0.52), (x0 + u + 0.02, -0.003, 0.58), (x0 + u - 0.02, -0.003, 0.58)], COIN)
    # light spill from the screen and marquee onto the floor
    bpy.ops.object.light_add(type='AREA', location=(x0, -0.45, 1.25)); L = bpy.context.object
    L.data.size = 0.5; L.data.energy = 18; L.data.color = hx(c1)[:3]; L.rotation_euler = (math.radians(-70), 0, 0)
    hot.append((slug, title, blurb, sq, [(x0 - WID / 2 - 0.04, -0.22, 0.0), (x0 + WID / 2 + 0.04, -0.22, 1.86)]))

# room: polished concrete floor, back wall, neon strip lights
floor = pbr('floor', 'Concrete036', 6, 0.10)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0)); f = bpy.context.object
f.scale = (24, 14, 1); f.data.materials.append(floor)
bpy.ops.object.transform_apply(scale=True)
# re-scale UVs so the texture tiles in metres
for l in f.data.uv_layers.active.data: l.uv = (l.uv[0] * 6, l.uv[1] * 3.5)
wall = pbr('wall', 'MetalPlates006', 3, 0.10)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 1.6, 2.0), rotation=(math.radians(90), 0, 0)); w = bpy.context.object
w.scale = (24, 4, 1); w.data.materials.append(wall); bpy.ops.object.transform_apply(scale=True)
for l in w.data.uv_layers.active.data: l.uv = (l.uv[0] * 8, l.uv[1] * 1.4)
NEON_A = mat('neonA', (0, 0, 0, 1), emit=hx('#b44dff'), es=14)
NEON_B = mat('neonB', (0, 0, 0, 1), emit=hx('#26d9ff'), es=12)
cyl('neon1', (0, 1.55, 2.55), 0.012, 20, NEON_A, rot=(0, math.radians(90), 0), v=12)
cyl('neon2', (0, 1.55, 0.06), 0.012, 20, NEON_B, rot=(0, math.radians(90), 0), v=12)
# soft overhead fill
bpy.ops.object.light_add(type='AREA', location=(0, -1.6, 3.4)); L = bpy.context.object
L.data.shape = 'RECTANGLE'; L.data.size = 10; L.data.size_y = 1.2; L.data.energy = 520; L.data.color = (0.75, 0.8, 1.0)
L.rotation_euler = (math.radians(-12), 0, 0)

# camera: long lens from far back keeps the row even, slightly above eye level
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
cam.lens = 85; cam.sensor_fit = 'HORIZONTAL'
span = (len(G) - 1) * GAP + WID + 0.5
co.location = (0, -10.5, 1.32)
co.rotation_euler = (math.radians(88.4), 0, 0)
cam.sensor_width = 36 * span / (10.5 * 36 / 85) / 1.0 * 0 + 36  # keep 36mm; fit via lens below
# pick lens so the row fills the frame width
cam.lens = 36 * 10.9 / span
cam.shift_y = 0.0398

sc.render.filepath = A + 'row.png'
bpy.ops.render.render(write_still=True)

out = []
for slug, title, blurb, sq, bb in hot:
    pts = [world_to_camera_view(sc, co, Vector(p)) for p in sq]
    b2 = [world_to_camera_view(sc, co, Vector(p)) for p in bb]
    out.append({'slug': slug, 'title': title, 'blurb': blurb,
                'screen': [[round(p.x, 4), round(1 - p.y, 4)] for p in pts],
                'box': [round(min(p.x for p in b2), 4), round(1 - max(p.y for p in b2), 4), round(max(p.x for p in b2), 4), round(1 - min(p.y for p in b2), 4)]})
json.dump(out, open(A + 'hot.json', 'w'), indent=1)
print('done')
