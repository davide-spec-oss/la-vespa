"""Lattina "slim" da 33 cl con le misure vere (5,8 cm di diametro, 14,6 cm di altezza) e l'etichetta
vera srotolata dalle foto (img/3d/*.jpg, fatta con sito/scripts/lattina-foto.mjs). Esce un GLB per il sito.

  blender -b -P blender/scripts/lattina.py -- <etichetta.jpg> <uscita.glb> [anteprima.png]
  (spalla non rossa: SPALLA="0.80,0.18,0.006" nell'ambiente, colore lineare)

Tutto è un solido di rotazione (profilo qui sotto, in metri) + linguetta, rivetto e incisione dell'apertura.
L'etichetta copre il corpo dritto; il centro della foto (u = 0,5) guarda davanti (+Z nel GLB).
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ETICHETTA = os.path.abspath(argv[0])
USCITA = os.path.abspath(argv[1])
ANTEPRIMA = os.path.abspath(argv[2]) if len(argv) > 2 else None

N = 128  # spicchi intorno

# profilo (raggio, quota) dal centro del fondo al centro del coperchio; il terzo valore è la parte:
# "a" alluminio nudo, "e" etichetta (corpo stampato), "r" rosso stampato senza etichetta (spalla), "c" coperchio (satinato)
PROFILO = [
    (0.0000, 0.0090, "a"),   # centro della cupola del fondo (rientra)
    (0.0080, 0.0083, "a"),
    (0.0150, 0.0062, "a"),
    (0.0195, 0.0030, "a"),
    (0.0212, 0.0006, "a"),   # anello d'appoggio
    (0.0224, 0.0000, "a"),
    (0.0238, 0.0007, "a"),
    (0.0262, 0.0032, "a"),   # smusso del fondo
    (0.0280, 0.0068, "a"),
    (0.0290, 0.0105, "e"),   # inizio della stampa
    (0.0290, 0.0110, "e"),   # anelli vicini ai bordi: le normali dell'etichetta restano orizzontali (cilindro vero)
    (0.0290, 0.1305, "e"),
    (0.0290, 0.1310, "r"),   # fine della stampa
    (0.0288, 0.1330, "r"),   # spalla
    (0.0281, 0.1352, "r"),
    (0.0272, 0.1375, "a"),
    (0.0264, 0.1400, "a"),   # collo
    (0.0262, 0.1424, "a"),
    (0.0268, 0.1440, "a"),   # bordo arrotolato
    (0.0270, 0.1452, "a"),
    (0.0265, 0.1460, "a"),
    (0.0256, 0.1458, "a"),
    (0.0252, 0.1446, "c"),   # parete interna del bordo
    (0.0250, 0.1400, "c"),
    (0.0246, 0.1388, "c"),   # gola
    (0.0240, 0.1392, "c"),
    (0.0236, 0.1405, "c"),
    (0.0232, 0.1412, "c"),   # coperchio
    (0.0190, 0.1414, "c"),
    (0.0182, 0.1418, "c"),   # anello in rilievo
    (0.0172, 0.1414, "c"),
    (0.0000, 0.1416, "c"),
]
Z_STAMPA = (0.0105, 0.1310)
QUOTA_COPERCHIO = 0.1414


def svuota():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def materiale(nome, colore, metallo, ruvido, trama=None, coat=0.0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colore, 1)
    p.inputs["Metallic"].default_value = metallo
    p.inputs["Roughness"].default_value = ruvido
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.06
    if trama:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(trama)
        t.extension = "REPEAT"
        m.node_tree.links.new(t.outputs["Color"], p.inputs["Base Color"])
    return m


def corpo(mat_all, mat_et, mat_rosso, mat_cop):
    me = bpy.data.meshes.new("lattina")
    bm = bmesh.new()
    anelli = []
    for r, z, _ in PROFILO:
        if r == 0:
            anelli.append([bm.verts.new((0, 0, z))])
            continue
        giro = []
        for j in range(N):
            t = 2 * math.pi * j / N  # j = 0 dietro (+Y); j = N/2 davanti (-Y, che nel GLB è +Z)
            giro.append(bm.verts.new((-r * math.sin(t), r * math.cos(t), z)))
        anelli.append(giro)
    uv = bm.loops.layers.uv.new("UVMap")
    parti = {"a": 0, "e": 1, "r": 2, "c": 3}
    for i in range(len(PROFILO) - 1):
        A, B = anelli[i], anelli[i + 1]
        parte = PROFILO[i][2]
        for j in range(N):
            j2 = (j + 1) % N
            if len(A) == 1:
                f = bm.faces.new((A[0], B[j], B[j2]))
            elif len(B) == 1:
                f = bm.faces.new((A[j], A[j2], B[0]))
            else:
                f = bm.faces.new((A[j], A[j2], B[j2], B[j]))
            f.material_index = parti[parte]
            if parte == "e":
                for l in f.loops:
                    k = anelli[i].index(l.vert) if l.vert in anelli[i] else anelli[i + 1].index(l.vert)
                    if k == 0 and j == N - 1:
                        k = N  # chiude il giro senza tornare indietro
                    u = (k / N + 0.0) % 1.0 if k != N else 1.0
                    v = (l.vert.co.z - Z_STAMPA[0]) / (Z_STAMPA[1] - Z_STAMPA[0])
                    l[uv].uv = (u, v)
            else:
                for l in f.loops:
                    l[uv].uv = (0.5, 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("lattina", me)
    bpy.context.collection.objects.link(ob)
    for m in (mat_all, mat_et, mat_rosso, mat_cop):
        me.materials.append(m)
    return ob


def lisce(ob, gradi=32):
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(gradi))
    ob.select_set(False)


def forma2d(nome, anelli, spessore, mat):
    """Solido piatto da contorni chiusi (il primo esterno, gli altri buchi)."""
    cu = bpy.data.curves.new(nome, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = spessore / 2
    for punti in anelli:
        s = cu.splines.new("POLY")
        s.points.add(len(punti) - 1)
        for p, (x, y) in zip(s.points, punti):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    ob = bpy.data.objects.new(nome, cu)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.active_object
    ob.data.materials.append(mat)
    ob.select_set(False)
    return ob


def rettangolo_tondo(cx, cy, w, h, r, passi=8):
    punti = []
    for (ax, ay, a0) in ((cx + w / 2 - r, cy + h / 2 - r, 0), (cx - w / 2 + r, cy + h / 2 - r, 90),
                         (cx - w / 2 + r, cy - h / 2 + r, 180), (cx + w / 2 - r, cy - h / 2 + r, 270)):
        for k in range(passi + 1):
            a = math.radians(a0 + 90 * k / passi)
            punti.append((ax + r * math.cos(a), ay + r * math.sin(a)))
    return punti


def ovale(cx, cy, rx, ry, passi=40):
    return [(cx + rx * math.cos(2 * math.pi * k / passi), cy + ry * math.sin(2 * math.pi * k / passi)) for k in range(passi)]


def coperchio(mat_all):
    z = QUOTA_COPERCHIO
    # linguetta: lunga 2 cm verso il dietro, con il buco per il dito; l'apertura sta davanti (-Y)
    lingua = forma2d("linguetta", [rettangolo_tondo(0, 0.0045, 0.0118, 0.0205, 0.0045),
                                   ovale(0, 0.0092, 0.0036, 0.0030),
                                   ovale(0, -0.0005, 0.0012, 0.0021)], 0.0005, mat_all)
    lingua.location = (0, 0, z + 0.0010)
    lingua.rotation_euler = (math.radians(-3), 0, 0)
    # rivetto al centro
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.0016, depth=0.0008, location=(0, 0, z + 0.0004))
    rivetto = bpy.context.active_object
    rivetto.data.materials.append(mat_all)
    # incisione dell'apertura (goccia davanti), un filo in rilievo
    goccia = []
    for k in range(48):
        a = 2 * math.pi * k / 48
        rx = 0.0068 + 0.0016 * math.cos(a)
        goccia.append((rx * math.sin(a) * 0.95, -0.0118 + 0.0082 * math.cos(a)))
    cu = bpy.data.curves.new("incisione", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.00018
    cu.bevel_resolution = 1
    s = cu.splines.new("POLY")
    s.points.add(len(goccia) - 1)
    for p, (x, y) in zip(s.points, goccia):
        p.co = (x, y, z + 0.00005, 1)
    s.use_cyclic_u = True
    inc = bpy.data.objects.new("incisione", cu)
    bpy.context.collection.objects.link(inc)
    bpy.context.view_layer.objects.active = inc
    inc.select_set(True)
    bpy.ops.object.convert(target="MESH")
    inc = bpy.context.active_object
    inc.data.materials.append(mat_all)
    inc.select_set(False)
    return [lingua, rivetto, inc]


def anteprima(percorso):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 600, 900
    sc.render.film_transparent = False
    w = bpy.data.worlds.new("mondo")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.03, 0.025, 0.02, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 1
    sc.world = w
    for nome, pos, en in (("chiave", (-0.25, -0.3, 0.3), 6), ("contro", (0.3, 0.2, 0.25), 5), ("sopra", (0, -0.1, 0.4), 3)):
        l = bpy.data.lights.new(nome, "AREA")
        l.energy = en
        l.size = 0.25
        ob = bpy.data.objects.new(nome, l)
        ob.location = pos
        ob.rotation_euler = (Vector((0, 0, 0.07)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(ob)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 70
    cam.location = (0, -0.36, 0.30) if os.environ.get("ALTO") else (0, -0.42, 0.16)
    cam.rotation_euler = (Vector((0, 0, 0.072)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = percorso
    bpy.ops.render.render(write_still=True)


svuota()
alluminio = materiale("alluminio", (0.86, 0.87, 0.88), 1.0, 0.28)
stampa = materiale("etichetta", (1, 1, 1), 0.55, 0.3, trama=ETICHETTA, coat=1.0)
# colore della spalla stampata (lineare); SPALLA="r,g,b" nell'ambiente per le lattine non rosse (es. Fanta)
SPALLA = tuple(float(x) for x in os.environ["SPALLA"].split(",")) if os.environ.get("SPALLA") else (0.62, 0.02, 0.03)
rosso = materiale("rosso", SPALLA, 0.55, 0.3, coat=1.0)
satinato = materiale("coperchio", (0.80, 0.81, 0.82), 1.0, 0.42)   # il coperchio non è a specchio: riflette morbido
lat = corpo(alluminio, stampa, rosso, satinato)
lisce(lat)
for pezzo in coperchio(satinato):
    lisce(pezzo, 40)

os.makedirs(os.path.dirname(USCITA), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=USCITA, export_format="GLB", export_yup=True, export_apply=True,
                          export_image_format="JPEG", export_jpeg_quality=92)
print("GLB:", USCITA)
if ANTEPRIMA:
    anteprima(ANTEPRIMA)
    print("Anteprima:", ANTEPRIMA)
