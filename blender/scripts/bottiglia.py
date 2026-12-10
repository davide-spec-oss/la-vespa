"""Bottiglia di Coca-Cola da 1 litro (PET), con la sagoma misurata riga per riga sulla foto di fronte dell'utente
(8 cm di diametro; le altre misure in proporzione): fondo petaloide a cinque piedi, rigonfiamento basso con le righe
verticali, vita sotto l'etichetta, fascia dritta dell'etichetta, cupola della spalla con otto costole, collo con
l'anello e tappo rosso zigrinato con il logo sopra. Dentro, la cola fino alla spalla: quasi nera, ma ambrata nei
piedi dove è sottile, con il velo di schiuma chiara sul bordo in alto (colori nei vertici). Esce un GLB per il sito.

  blender -b -P blender/scripts/bottiglia.py -- <etichetta.png> <tappo.png> <uscita.glb> [anteprima.png]

L'etichetta (sito/scripts/etichetta-coca-bottiglia.mjs) copre la fascia; il centro (u = 0,5) guarda davanti
(+Z nel GLB), come per le lattine (lattina.py).
Materiali per il sito (sito/src/scripts/bere3d/scena.ts li riconosce dal nome):
  "plastica" quasi nera e quasi trasparente: nel sito si vede solo dove riflette (riflessi pieni, bordi lucidi);
  "cola" con i colori nei vertici: nel sito prende un bordo ambrato di controluce.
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

N = 120         # spicchi intorno alla plastica (multiplo dei 5 piedi e delle 8 costole)
N_COLA = 80     # la cola si vede attraverso la plastica e sotto l'etichetta: basta meno
N_TAPPO = 120   # 60 righe della zigrinatura

# Profilo esterno della plastica (raggio, quota) in metri, misurato sulla foto di fronte (1 px = 0,324 mm):
# "|" separa i tratti; dentro ogni tratto i punti sono raccordati con una curva morbida.
PET = [
    [(0.0000, 0.0078), (0.0060, 0.0073), (0.0140, 0.0048), (0.0212, 0.0008), (0.0250, 0.0000)],     # fondo
    [(0.0250, 0.0000), (0.0318, 0.0024), (0.0360, 0.0072), (0.0382, 0.0140), (0.0390, 0.0220),       # piedi e
     (0.0392, 0.0330), (0.0389, 0.0420), (0.0378, 0.0490), (0.0360, 0.0548), (0.0350, 0.0610),       # rigonfiamento,
     (0.0353, 0.0670), (0.0366, 0.0750), (0.0383, 0.0850), (0.0396, 0.0920), (0.0399, 0.0950)],      # vita
    [(0.0399, 0.0950), (0.0399, 0.1535)],                                                             # etichetta
    [(0.0399, 0.1535), (0.0403, 0.1600), (0.0404, 0.1660), (0.0397, 0.1715), (0.0384, 0.1765),       # spalla
     (0.0366, 0.1815), (0.0343, 0.1866), (0.0314, 0.1918), (0.0280, 0.1970), (0.0242, 0.2022),
     (0.0211, 0.2074), (0.0186, 0.2125), (0.0166, 0.2177), (0.0152, 0.2225), (0.0145, 0.2270),
     (0.0144, 0.2290)],
    [(0.0144, 0.2290), (0.0184, 0.2293), (0.0186, 0.2302), (0.0184, 0.2311), (0.0144, 0.2314),       # anello del collo
     (0.0142, 0.2345)],
]
ETI = (0.0945, 0.1545)          # fascia dell'etichetta (6 cm, come la trama 2048 × 484)
LIVELLO = 0.1900                # la cola arriva dentro la cupola della spalla
TAPPO_Z = (0.2338, 0.2545)
R_TAPPO = 0.0168

# colori della cola (lineari): quasi nera dove è spessa, ambra dove è sottile, schiuma chiara sul bordo
COLA_SCURA = (0.030, 0.010, 0.0045)
COLA_AMBRA = (0.30, 0.070, 0.010)
SCHIUMA = (0.33, 0.20, 0.11)


def svuota():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def curva(tratti, passo=0.0016):
    """raccorda i punti di ogni tratto (Catmull-Rom) con un punto circa ogni 'passo' metri."""
    fuori = []
    for t in tratti:
        if len(t) == 2 or fuori and len(t) <= 6 and t is tratti[-1]:
            pts = list(t)                                   # tratti dritti e anello: spigoli netti
        else:
            pts = [t[0]]
            for i in range(len(t) - 1):
                p0, p1, p2, p3 = t[max(0, i - 1)], t[i], t[i + 1], t[min(len(t) - 1, i + 2)]
                lungo = math.dist(p1, p2)
                k = max(1, round(lungo / passo))
                for s in range(1, k + 1):
                    u = s / k
                    pts.append(tuple(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u * u
                                            + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * u ** 3) for c in (0, 1)))
        if fuori and math.dist(fuori[-1], pts[0]) < 1e-7:
            pts = pts[1:]
        fuori += pts
    return fuori


def materiale(nome, colore, metallo, ruvido, trama=None, coat=0.0, alfa=1.0, colori_vertici=False):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colore, 1)
    p.inputs["Metallic"].default_value = metallo
    p.inputs["Roughness"].default_value = ruvido
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.03
    if alfa < 1:
        p.inputs["Alpha"].default_value = alfa
        m.surface_render_method = "BLENDED"
        m.use_backface_culling = False
    if trama:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(trama)
        t.extension = "REPEAT"
        m.node_tree.links.new(t.outputs["Color"], p.inputs["Base Color"])
    if colori_vertici:
        v = m.node_tree.nodes.new("ShaderNodeVertexColor")
        v.layer_name = "Col"
        m.node_tree.links.new(v.outputs["Color"], p.inputs["Base Color"])
    return m


def liscia(a, b, z, bordo=0.006):
    """0 fuori da [a, b], 1 dentro, con i bordi morbidi."""
    if z <= a or z >= b:
        return 0.0
    t = min(1.0, (z - a) / bordo, (b - z) / bordo)
    return t * t * (3 - 2 * t)


def valle_piedi(t):
    return (0.5 + 0.5 * math.cos(5 * t + math.pi)) ** 2          # 1 tra un piede e l'altro, 0 sul piede


def deforma(r, z, t):
    """costole della spalla (8), righe verticali del rigonfiamento basso (8, sfalsate) e fondo a cinque piedi."""
    s = 1.0
    s -= 0.045 * max(0.0, math.cos(8 * t)) ** 14 * liscia(0.166, 0.226, z, 0.012)
    s -= 0.022 * max(0.0, math.cos(8 * t + math.pi / 8)) ** 18 * liscia(0.024, 0.092, z, 0.010)
    dz = 0.0
    if z < 0.034:
        v = valle_piedi(t)
        s -= 0.34 * v * (1 - z / 0.034) ** 1.5
        if r > 0.004:                                              # le valli del fondo salgono, con una rampa
            f = max(0.0, 1 - z / 0.009)                            # morbida (senza gradini fra un anello e l'altro)
            dz = 0.0135 * v * min(1.0, r / 0.02) * f * f * (3 - 2 * f)
    return r * s, z + dz


RIDUCI, ALZA = 0.975, 0.0009   # la cola sta un poco dentro la plastica: più stretta e più in alto


def deforma_cola(r, z, t):
    """la cola segue la plastica punto per punto (stessa deformazione), poi si stringe e si alza un poco."""
    r0, z0 = deforma(r / RIDUCI, z - ALZA, t)
    return r0 * RIDUCI, z0 + ALZA


def tornio(nome, profilo, mat, uv_fascia=None, chiudi_sopra=None, def_=True, colore=None, n=N):
    """solido di rotazione. chiudi_sopra = quota del disco che chiude in alto; colore(r, z, t) → colori nei vertici."""
    me = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    anelli = []
    for r, z in profilo:
        if r == 0:
            anelli.append([bm.verts.new((0, 0, z))])
            continue
        giro = []
        for j in range(n):
            t = 2 * math.pi * j / n  # j = 0 dietro (+Y); j = N/2 davanti (-Y, che nel GLB è +Z)
            rr, zz = (def_ if callable(def_) else deforma)(r, z, t) if def_ else (r, z)
            giro.append(bm.verts.new((-rr * math.sin(t), rr * math.cos(t), zz)))
        anelli.append(giro)
    if chiudi_sopra is not None:
        # disco piatto staccato dalla parete (vertici propri): niente normali mediate con il menisco, niente stella
        anelli.append([bm.verts.new((v.co.x, v.co.y, chiudi_sopra)) for v in anelli[-1]])
        anelli.append([bm.verts.new((0, 0, chiudi_sopra))])
        stacco = len(anelli) - 3                                  # fra questi due anelli non si fanno facce
    else:
        stacco = -1
    uv = bm.loops.layers.uv.new("UVMap")
    col = bm.loops.layers.color.new("Col") if colore else None
    tinte = {}                                                     # un colore per vertice, uguale in tutte le facce
    for i in range(len(anelli) - 1):
        if i == stacco:
            continue
        A, B = anelli[i], anelli[i + 1]
        for j in range(n):
            j2 = (j + 1) % n
            if len(A) == 1:
                f = bm.faces.new((A[0], B[j], B[j2]))
            elif len(B) == 1:
                f = bm.faces.new((A[j], A[j2], B[0]))
            else:
                f = bm.faces.new((A[j], A[j2], B[j2], B[j]))
            for l in f.loops:
                if uv_fascia and len(A) > 1 and len(B) > 1:
                    k = (A if l.vert in A else B).index(l.vert)
                    if k == 0 and j == n - 1:
                        k = n
                    l[uv].uv = (k / n, (l.vert.co.z - uv_fascia[0]) / (uv_fascia[1] - uv_fascia[0]))
                else:
                    l[uv].uv = (0.5, 0.5)
                if col:
                    if l.vert not in tinte:
                        x, y, z = l.vert.co
                        tinte[l.vert] = colore(math.hypot(x, y), z, math.atan2(-x, y))
                    l[col] = (*tinte[l.vert], 1.0)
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
    """tappo zigrinato (60 righe) con l'anello di garanzia staccato da un taglio, e disco di sopra con il logo."""
    z0, z1 = TAPPO_Z
    R = R_TAPPO
    prof = [(R - 0.0005, z0), (R, z0 + 0.0006), (R, z0 + 0.0026), (R - 0.0007, z0 + 0.0029), (R - 0.0007, z0 + 0.0034),
            (R, z0 + 0.0037), (R, z1 - 0.0012), (R - 0.0004, z1 - 0.0003), (R - 0.0012, z1)]
    me = bpy.data.meshes.new("tappo")
    bm = bmesh.new()
    anelli = []
    for r, z in prof:
        giro = []
        for j in range(N_TAPPO):
            t = 2 * math.pi * j / N_TAPPO
            rr = r - (0.00032 if (j % 2 and z0 + 0.0040 < z < z1 - 0.0010) else 0)   # zigrinatura
            giro.append(bm.verts.new((-rr * math.sin(t), rr * math.cos(t), z)))
        anelli.append(giro)
    for i in range(len(anelli) - 1):
        A, B = anelli[i], anelli[i + 1]
        for j in range(N_TAPPO):
            bm.faces.new((A[j], A[(j + 1) % N_TAPPO], B[(j + 1) % N_TAPPO], B[j])).material_index = 0
    centro = bm.verts.new((0, 0, z1 + 0.0002))
    uv = bm.loops.layers.uv.new("UVMap")
    top = anelli[-1]
    for j in range(N_TAPPO):
        f = bm.faces.new((top[j], top[(j + 1) % N_TAPPO], centro))
        f.material_index = 1
    for f in bm.faces:
        for l in f.loops:
            x, y = l.vert.co.x, l.vert.co.y
            # sopra: il logo si legge guardando dall'alto con il davanti (-Y) in basso
            l[uv].uv = (0.5 + x / (2 * R), 0.5 + y / (2 * R)) if f.material_index == 1 else (0.5, 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("tappo", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat_lati)
    me.materials.append(mat_sopra)
    return ob


def colore_cola(r, z, t):
    """ambra nei piedi (la cola è sottile), schiuma chiara in un velo sul bordo in alto, scura altrove."""
    k = 0.0
    if z < 0.040:
        k = max(k, (0.35 + 0.65 * valle_piedi(t)) * (1 - z / 0.040) ** 1.2)
    if z < 0.012:
        k = max(k, 0.55 * min(1.0, r / 0.03))                      # i piedi stessi, visti da sotto
    c = [COLA_SCURA[i] + (COLA_AMBRA[i] - COLA_SCURA[i]) * min(1.0, k) for i in range(3)]
    if z > LIVELLO - 0.004 and r > 0.94 * R_LIV:                  # il velo di schiuma sta solo contro la parete
        sch = min(1.0, (z - (LIVELLO - 0.004)) / 0.004) * (0.6 + 0.4 * (0.5 + 0.5 * math.sin(37 * t + 2 * math.sin(11 * t))))
        c = [c[i] + (SCHIUMA[i] - c[i]) * sch for i in range(3)]
    return c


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
    cam.location = (0, -0.75, 0.40) if os.environ.get("ALTO") else (0, -0.80, 0.13)
    cam.rotation_euler = (Vector((0, 0, 0.128)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = percorso
    bpy.ops.render.render(write_still=True)


svuota()
plastica = materiale("plastica", (0.02, 0.022, 0.022), 0.0, 0.03, coat=0.6, alfa=0.10)
cola = materiale("cola", (1, 1, 1), 0.0, 0.10, coat=0.5, colori_vertici=True)
stampa = materiale("etichetta", (1, 1, 1), 0.1, 0.32, trama=ETICHETTA, coat=0.8)
rosso = materiale("tappo", (0.66, 0.02, 0.03), 0.0, 0.36)
sopra = materiale("tappo-sopra", (1, 1, 1), 0.0, 0.36, trama=TAPPO)

profilo = curva(PET, 0.0038)
R_LIV = next(r for r, z in profilo if z >= LIVELLO) * RIDUCI
pet = tornio("bottiglia", profilo, plastica)
# la cola: la stessa forma un po' più stretta fino al livello, poi un menisco che sale un poco sul bordo e il disco
dentro = [(r * RIDUCI, z + ALZA) for r, z in curva(PET, 0.0050) if z + ALZA < LIVELLO - 0.0012]
dentro += [(R_LIV, LIVELLO), (R_LIV * 0.93, LIVELLO - 0.0006)]
liq = tornio("cola", dentro, cola, chiudi_sopra=LIVELLO - 0.0006, colore=colore_cola, n=N_COLA, def_=deforma_cola)
fascia = tornio("etichetta", [(0.0403, ETI[0]), (0.0403, ETI[0] + 0.0006), (0.0403, ETI[1] - 0.0006), (0.0403, ETI[1])],
                stampa, uv_fascia=ETI, def_=False, n=120)
tp = tappo(rosso, sopra)
for ob in (pet, liq, fascia):
    lisce(ob)
lisce(tp, 20)
print("anelli del profilo:", len(profilo), "- della cola:", len(dentro))

os.makedirs(os.path.dirname(USCITA), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=USCITA, export_format="GLB", export_yup=True, export_apply=True,
                          export_image_format="JPEG", export_jpeg_quality=92)
print("GLB:", USCITA)
if ANTEPRIMA:
    anteprima(ANTEPRIMA)
    print("Anteprima:", ANTEPRIMA)
