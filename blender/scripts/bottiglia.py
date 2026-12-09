"""Bottiglia di Coca-Cola da 1 litro (PET) con le misure vere (8 cm di diametro, 27 cm di altezza), presa dalle foto:
plastica trasparente con le scanalature sulla spalla e sotto l'etichetta, fondo a cinque piedi, cola dentro fino
alla spalla, fascia dell'etichetta e tappo rosso zigrinato con il logo sopra. Esce un GLB per il sito.

  blender -b -P blender/scripts/bottiglia.py -- <etichetta.png> <tappo.png> <uscita.glb> [anteprima.png]

L'etichetta (sito/scripts/etichetta-coca-bottiglia.mjs) copre la fascia; il centro (u = 0,5) guarda davanti
(+Z nel GLB), come per le lattine (lattina.py).
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ETICHETTA, TAPPO, USCITA = (os.path.abspath(a) for a in argv[:3])
ANTEPRIMA = os.path.abspath(argv[3]) if len(argv) > 3 else None

N = 120  # spicchi intorno (multiplo di 5 piedi, 8 scanalature e 60 righe del tappo)

# profilo esterno della plastica (raggio, quota) in metri, dal centro del fondo al collo
PET = [
    (0.0000, 0.0070), (0.0060, 0.0064), (0.0140, 0.0040), (0.0225, 0.0004), (0.0260, 0.0000),   # fondo
    (0.0320, 0.0025), (0.0368, 0.0080), (0.0392, 0.0160), (0.0400, 0.0280),
    (0.0400, 0.0400), (0.0386, 0.0460), (0.0400, 0.0530),
    (0.0400, 0.0960), (0.0386, 0.1030), (0.0400, 0.1080),
    (0.0400, 0.1720), (0.0388, 0.1760), (0.0400, 0.1810),                                       # sopra l'etichetta
    (0.0400, 0.1920), (0.0384, 0.2030), (0.0345, 0.2150), (0.0280, 0.2270), (0.0210, 0.2370),
    (0.0160, 0.2440), (0.0142, 0.2480), (0.0142, 0.2490),
    (0.0178, 0.2492), (0.0178, 0.2512), (0.0142, 0.2515), (0.0142, 0.2540),                     # anello sotto il tappo
]
ETI = (0.1100, 0.1700)          # fascia dell'etichetta
LIVELLO = 0.2000                # la cola arriva alla spalla
TAPPO_Z = (0.2525, 0.2710)
R_TAPPO = 0.0162


def svuota():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def materiale(nome, colore, metallo, ruvido, trama=None, coat=0.0, alfa=1.0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colore, 1)
    p.inputs["Metallic"].default_value = metallo
    p.inputs["Roughness"].default_value = ruvido
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.05
    if alfa < 1:
        p.inputs["Alpha"].default_value = alfa
        m.surface_render_method = "BLENDED"
        m.use_backface_culling = False
    if trama:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(trama)
        t.extension = "REPEAT"
        m.node_tree.links.new(t.outputs["Color"], p.inputs["Base Color"])
    return m


def liscia(a, b, z):
    """0 fuori da [a, b], 1 dentro, con i bordi morbidi."""
    if z <= a or z >= b:
        return 0.0
    t = min(1.0, (z - a) / 0.006, (b - z) / 0.006)
    return t * t * (3 - 2 * t)


def deforma(r, z, t):
    """scanalature (spalla: 8, sotto l'etichetta: 8) e fondo a cinque piedi."""
    s = 1.0
    sc = max(0.0, math.cos(8 * t)) ** 10
    s -= 0.055 * sc * liscia(0.193, 0.238, z)
    s -= 0.030 * sc * liscia(0.054, 0.096, z)
    dz = 0.0
    if z < 0.030:
        valle = (0.5 + 0.5 * math.cos(5 * t + math.pi)) ** 2      # tra un piede e l'altro
        s -= 0.30 * valle * (1 - z / 0.030) ** 1.6
        if z < 0.004 and r > 0.004:
            dz = 0.010 * valle * min(1.0, r / 0.02)                # le valli del fondo salgono
    return r * s, z + dz


def tornio(nome, profilo, mat, uv_fascia=None, chiudi_sopra=False, def_=True):
    me = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    anelli = []
    for r, z in profilo:
        if r == 0:
            anelli.append([bm.verts.new((0, 0, z))])
            continue
        giro = []
        for j in range(N):
            t = 2 * math.pi * j / N  # j = 0 dietro (+Y); j = N/2 davanti (-Y, che nel GLB è +Z)
            rr, zz = deforma(r, z, t) if def_ else (r, z)
            giro.append(bm.verts.new((-rr * math.sin(t), rr * math.cos(t), zz)))
        anelli.append(giro)
    if chiudi_sopra:
        anelli.append([bm.verts.new((0, 0, profilo[-1][1]))])
    uv = bm.loops.layers.uv.new("UVMap")
    for i in range(len(anelli) - 1):
        A, B = anelli[i], anelli[i + 1]
        for j in range(N):
            j2 = (j + 1) % N
            if len(A) == 1:
                f = bm.faces.new((A[0], B[j], B[j2]))
            elif len(B) == 1:
                f = bm.faces.new((A[j], A[j2], B[0]))
            else:
                f = bm.faces.new((A[j], A[j2], B[j2], B[j]))
            for l in f.loops:
                if uv_fascia and len(A) > 1 and len(B) > 1:
                    k = (A if l.vert in A else B).index(l.vert)
                    if k == 0 and j == N - 1:
                        k = N
                    l[uv].uv = (k / N, (l.vert.co.z - uv_fascia[0]) / (uv_fascia[1] - uv_fascia[0]))
                else:
                    l[uv].uv = (0.5, 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def lisce(ob, gradi=40):
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(gradi))
    ob.select_set(False)


def tappo(mat_lati, mat_sopra):
    """tappo zigrinato (60 righe) e disco di sopra con il logo (UV planare)."""
    z0, z1 = TAPPO_Z
    prof = [(R_TAPPO - 0.0004, z0), (R_TAPPO, z0 + 0.0008), (R_TAPPO, z0 + 0.0030), (R_TAPPO - 0.0003, z0 + 0.0036),
            (R_TAPPO, z0 + 0.0042), (R_TAPPO, z1 - 0.0010), (R_TAPPO - 0.0008, z1)]
    me = bpy.data.meshes.new("tappo")
    bm = bmesh.new()
    anelli = []
    for r, z in prof:
        giro = []
        for j in range(N):
            t = 2 * math.pi * j / N
            rr = r - (0.00035 if (j % 2 and z0 + 0.004 < z < z1 - 0.0005) else 0)   # zigrinatura
            giro.append(bm.verts.new((-rr * math.sin(t), rr * math.cos(t), z)))
        anelli.append(giro)
    for i in range(len(anelli) - 1):
        A, B = anelli[i], anelli[i + 1]
        for j in range(N):
            bm.faces.new((A[j], A[(j + 1) % N], B[(j + 1) % N], B[j])).material_index = 0
    centro = bm.verts.new((0, 0, z1))
    uv = bm.loops.layers.uv.new("UVMap")
    top = anelli[-1]
    for j in range(N):
        f = bm.faces.new((top[j], top[(j + 1) % N], centro))
        f.material_index = 1
    for f in bm.faces:
        for l in f.loops:
            x, y = l.vert.co.x, l.vert.co.y
            # sopra: il logo si legge guardando dall'alto con il davanti (-Y) in basso
            l[uv].uv = (0.5 + x / (2 * R_TAPPO), 0.5 + y / (2 * R_TAPPO)) if f.material_index == 1 else (0.5, 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("tappo", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat_lati)
    me.materials.append(mat_sopra)
    return ob


def anteprima(percorso):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 600, 900
    w = bpy.data.worlds.new("mondo")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.03, 0.025, 0.02, 1)
    sc.world = w
    for nome, pos, en in (("chiave", (-0.4, -0.5, 0.45), 14), ("contro", (0.45, 0.35, 0.4), 12), ("sopra", (0, -0.15, 0.7), 6)):
        l = bpy.data.lights.new(nome, "AREA")
        l.energy = en
        l.size = 0.4
        ob = bpy.data.objects.new(nome, l)
        ob.location = pos
        ob.rotation_euler = (Vector((0, 0, 0.13)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(ob)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 70
    cam.location = (0, -0.75, 0.42) if os.environ.get("ALTO") else (0, -0.80, 0.24)
    cam.rotation_euler = (Vector((0, 0, 0.135)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = percorso
    bpy.ops.render.render(write_still=True)


svuota()
plastica = materiale("plastica", (0.92, 0.96, 0.96), 0.0, 0.04, coat=0.5, alfa=0.08)
cola = materiale("cola", (0.028, 0.009, 0.004), 0.0, 0.08, coat=0.6)
stampa = materiale("etichetta", (1, 1, 1), 0.1, 0.32, trama=ETICHETTA, coat=0.8)
rosso = materiale("tappo", (0.66, 0.02, 0.03), 0.0, 0.38)
sopra = materiale("tappo-sopra", (1, 1, 1), 0.0, 0.38, trama=TAPPO)

pet = tornio("bottiglia", PET, plastica)
# la cola: la stessa forma un po' più stretta, fino al livello, chiusa sopra
dentro = [(r * 0.955, max(0.0035, z + 0.0012)) for r, z in PET if z < LIVELLO] + [(0.0400 * 0.955, LIVELLO)]
liq = tornio("cola", dentro, cola, chiudi_sopra=True)
fascia = tornio("etichetta", [(0.0404, ETI[0]), (0.0404, ETI[0] + 0.0006), (0.0404, ETI[1] - 0.0006), (0.0404, ETI[1])],
                stampa, uv_fascia=ETI, def_=False)
tp = tappo(rosso, sopra)
for ob in (pet, liq, fascia):
    lisce(ob)
lisce(tp, 20)

os.makedirs(os.path.dirname(USCITA), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=USCITA, export_format="GLB", export_yup=True, export_apply=True,
                          export_image_format="JPEG", export_jpeg_quality=92)
print("GLB:", USCITA)
if ANTEPRIMA:
    anteprima(ANTEPRIMA)
    print("Anteprima:", ANTEPRIMA)
