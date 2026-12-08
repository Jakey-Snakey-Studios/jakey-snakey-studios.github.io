"""Exports one generic arcade cabinet as cabinet.glb (origin at floor centre, front facing -Y in Blender = +Z in glTF).
Material names are hooks the page swaps per game: trim, screen, marquee, art, btnA, btnB, ball."""
import bpy, bmesh, math
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
PROF = [(0.0, 0.0), (0.0, 0.80), (-0.20, 0.86), (-0.20, 0.94), (0.08, 1.00), (0.16, 1.52),
        (0.06, 1.60), (0.04, 1.86), (0.76, 1.86), (0.76, 0.0)]
WID = 0.68
D0 = 0.38  # shift so the cabinet's footprint is centred on the origin


def mat(name, col, rough=0.4, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m


M = {k: mat(k, c, r, mt) for k, c, r, mt in [
    ('body', (0.035, 0.035, 0.04, 1), 0.3, 0), ('side', (0.02, 0.02, 0.025, 1), 0.25, 0), ('trim', (1, 0.2, 0.1, 1), 0.3, 0),
    ('screen', (0, 0, 0, 1), 0.2, 0), ('marquee', (0, 0, 0, 1), 0.5, 0), ('art', (1, 1, 1, 1), 0.35, 0), ('bezel', (0.004, 0.004, 0.005, 1), 0.6, 0),
    ('btnA', (1, 0.2, 0.1, 1), 0.25, 0), ('btnB', (1, 0.8, 0.2, 1), 0.25, 0), ('ball', (1, 0.2, 0.1, 1), 0.15, 0), ('chrome', (0.8, 0.8, 0.82, 1), 0.12, 1),
    ('coin', (1, 0.45, 0.1, 1), 0.4, 0), ('door', (0.06, 0.06, 0.065, 1), 0.3, 0.9), ('panel', (0.05, 0.05, 0.055, 1), 0.35, 0)]}

parts = []


def add(o):
    parts.append(o); return o


def from_bm(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.data.materials.append(m); return add(o)


def quad(name, pts, m, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs)
    lay = bm.loops.layers.uv.new('UVMap')
    for l, u in zip(f.loops, uv): l[lay].uv = u
    return from_bm(name, bm, m)


def body(name, xa, xb, m):
    bm = bmesh.new()
    L = [bm.verts.new((xa, y - D0, z)) for y, z in PROF]; R = [bm.verts.new((xb, y - D0, z)) for y, z in PROF]
    bm.loops.layers.uv.new('UVMap')
    bm.faces.new(L[::-1]); bm.faces.new(R); n = len(PROF)
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((L[i], L[j], R[j], R[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, m)


body('core', -WID / 2 + 0.03, WID / 2 - 0.03, M['body'])
for s in (-1, 1):
    xa, xb = s * (WID / 2 - 0.03), s * (WID / 2)
    body(f'side{s}', min(xa, xb), max(xa, xb), M['side'])
    for i in range(1, 8):
        (y1, z1), (y2, z2) = PROF[i - 1], PROF[i]
        ln = math.hypot(y2 - y1, z2 - z1); ang = math.atan2(z2 - z1, y2 - y1)
        bpy.ops.mesh.primitive_cube_add(location=(s * (WID / 2 - 0.015), (y1 + y2) / 2 - 0.004 - D0, (z1 + z2) / 2), rotation=(ang, 0, 0))
        o = bpy.context.object; o.scale = (0.016, ln / 2 + 0.004, 0.012); o.data.materials.append(M['trim']); add(o)
    xs = s * (WID / 2 + 0.001)
    pts = [(xs, 0.62 - D0, 0.95), (xs, 0.22 - D0, 0.95), (xs, 0.22 - D0, 1.35), (xs, 0.62 - D0, 1.35)]
    quad(f'art{s}', pts if s < 0 else [pts[1], pts[0], pts[3], pts[2]], M['art'], ((0, 0), (1, 0), (1, 1), (0, 1)) if s < 0 else ((1, 0), (0, 0), (0, 1), (1, 1)))

(ya, za), (yb, zb) = PROF[4], PROF[5]
nrm = Vector((0, -(zb - za), (yb - ya))).normalized()
def on(t, k):
    return Vector((0, ya + (yb - ya) * t - D0, za + (zb - za) * t)) - nrm * k
p0, p1 = on(0.04, -0.002), on(0.96, -0.002)
quad('bezel', [(-WID / 2 + 0.03, p0.y, p0.z), (WID / 2 - 0.03, p0.y, p0.z), (WID / 2 - 0.03, p1.y, p1.z), (-WID / 2 + 0.03, p1.y, p1.z)], M['bezel'])
hw = WID / 2 - 0.07; s0, s1 = on(0.1, -0.005), on(0.9, -0.005)
quad('screen', [(-hw, s0.y, s0.z), (hw, s0.y, s0.z), (hw, s1.y, s1.z), (-hw, s1.y, s1.z)], M['screen'])
(ma, mza), (mb, mzb) = PROF[6], PROF[7]
quad('marquee', [(-WID / 2 + 0.035, ma - 0.003 - D0, mza + 0.02), (WID / 2 - 0.035, ma - 0.003 - D0, mza + 0.02), (WID / 2 - 0.035, mb - 0.003 - D0, mzb - 0.02), (-WID / 2 + 0.035, mb - 0.003 - D0, mzb - 0.02)], M['marquee'])
(pa, pza), (pb, pzb) = PROF[3], PROF[4]
ang = math.atan2(pzb - pza, pb - pa); pn = Vector((0, -math.sin(ang), math.cos(ang)))
def cp(u, t, h=0):
    return Vector((u, pa + (pb - pa) * t - D0, pza + (pzb - pza) * t)) + pn * h
def cyl(name, c, r, h, m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r, depth=h, location=c, rotation=(ang, 0, 0))
    o = bpy.context.object; o.name = name; o.data.materials.append(m); bpy.ops.object.shade_smooth(); add(o)
cyl('shaft', cp(-0.16, 0.5, 0.05), 0.008, 0.1, M['chrome'])
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.03, location=cp(-0.16, 0.5, 0.11)); o = bpy.context.object
o.data.materials.append(M['ball']); bpy.ops.object.shade_smooth(); add(o)
for k, (u, t) in enumerate([(0.02, 0.62), (0.08, 0.66), (0.14, 0.7), (0.04, 0.32), (0.10, 0.36), (0.16, 0.4)]):
    cyl(f'b{k}', cp(u, t, 0.008), 0.017, 0.016, M['btnA'] if k < 3 else M['btnB'])
quad('door', [(-0.12, -0.001 - D0, 0.35), (0.12, -0.001 - D0, 0.35), (0.12, -0.001 - D0, 0.62), (-0.12, -0.001 - D0, 0.62)], M['door'])
for u in (-0.05, 0.05):
    quad(f'coin{u}', [(u - 0.02, -0.003 - D0, 0.52), (u + 0.02, -0.003 - D0, 0.52), (u + 0.02, -0.003 - D0, 0.58), (u - 0.02, -0.003 - D0, 0.58)], M['coin'])

bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath='/home/claude/apps/arcade/cabinet.glb', export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
print('exported')
