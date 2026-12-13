"""Bottiglie di birra per l'arco "Bibite e birre" (otto birre, uno script): vetro con spessore, birra fino al livello,
tappo a corona zigrinato (o a vite, per la San Miguel da un litro) ed etichette appena staccate dal vetro che ne
seguono il profilo. Le misure vengono dalla sagoma di fronte (sito/scripts/birre-sagome.mjs → blender/out/birre-dati/
<id>.json: profilo, tappo, livello, quote delle etichette), le trame da sito/scripts/etichette-birre.mjs
(blender/out/birre-trame/<id>.png + .json: dove sta ogni pezzo e quanto è lungo sulla bottiglia).

  blender -b -P blender/scripts/birra.py -- <id> <uscita.glb> [anteprima.png]

Come per le lattine e la Coca: il davanti guarda -Y (nel GLB +Z), il centro dell'etichetta frontale sta lì.
Materiali per il sito (sito/src/scripts/bere3d/scena.ts li riconosce dal nome):
  "vetro"      colorato e trasparente (BLEND): nel sito sale di opacità dove riflette;
  "birra"      opaca con i colori nei vertici (un filo più chiaro in alto): nel sito prende un bordo di controluce;
  "tappo"      metallo;
  "etichetta"  carta o stampa con il canale alfa ritagliato (MASK): fuori dalla sagoma si vede il vetro.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ID = argv[0]
USCITA = os.path.abspath(argv[1])
ANTEPRIMA = os.path.abspath(argv[2]) if len(argv) > 2 else None
QUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(QUI, "..", "out"))

with open(os.path.join(OUT, "birre-dati", ID + ".json"), encoding="utf-8") as f:
    S = json.load(f)
with open(os.path.join(OUT, "birre-trame", ID + ".json"), encoding="utf-8") as f:
    T = json.load(f)
TRAMA = os.path.join(OUT, "birre-trame", ID + ".png")

N = 64          # spicchi del vetro
N_BIRRA = 48    # la birra si vede attraverso il vetro colorato: basta meno
GIRO_ETI = 96   # spicchi per giro delle etichette (solo sulla parte coperta)
STACCO = 0.00025

# colori lineari; alfa del vetro: quanto copre (il resto lascia vedere la birra o il fondo)
MARRONE = dict(vetro=(0.050, 0.018, 0.004), alfa=0.52, tappo=(0.62, 0.62, 0.60), metallo=1.0, ruvido_tappo=0.32)
COLORI = {
    "zotler-gold": dict(MARRONE, birra=(0.30, 0.11, 0.013)),
    "zotler-pils": dict(MARRONE, birra=(0.36, 0.15, 0.018)),
    "zotler-korbinian-dunkel": dict(MARRONE, birra=(0.075, 0.020, 0.004)),
    "zotler-hefeweizen-hell": dict(MARRONE, birra=(0.34, 0.15, 0.024)),
    "zotler-festbier": dict(MARRONE, birra=(0.28, 0.095, 0.010)),
    # vetro verde chiaro e trasparente (foto vere: la birra dentro si vede giallo-verde); tappo verde scuro
    "heineken-33cl": dict(vetro=(0.012, 0.17, 0.030), alfa=0.55, birra=(0.10, 0.17, 0.015), tappo=(0.020, 0.075, 0.025),
                          metallo=0.7, ruvido_tappo=0.30),
    # vetro ambrato; tappo a vite dorato e chiaro
    "san-miguel-1-litro": dict(vetro=(0.060, 0.022, 0.005), alfa=0.58, birra=(0.24, 0.080, 0.009), tappo=(0.80, 0.60, 0.33),
                               metallo=1.0, ruvido_tappo=0.28),
    # vetro trasparente: si vede la birra, paglierino. I colori nei vertici si salvano come sRGB (Blender li converte), e nel
    # sito il tono ACES e il bordo di controluce spingono i gialli verso l'arancio: qui un dorato chiaro, poco saturo
    "corona-cero-33cl": dict(vetro=(0.030, 0.036, 0.034), alfa=0.16, birra=(0.86, 0.66, 0.21), tappo=(0.30, 0.38, 0.48),
                             metallo=1.0, ruvido_tappo=0.30),
}
COLORI["heineken-15cl"] = COLORI["heineken-33cl"]   # la bottiglia piccola: stesso vetro, birra e tappo
C = COLORI[ID]
A_VITE = ID == "san-miguel-1-litro"


# ---------- profilo ----------
def semplifica(pts, eps):
    """Ramer-Douglas-Peucker: tiene i punti che si scostano più di eps dalla corda."""
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    L = math.hypot(x1 - x0, y1 - y0) or 1e-9
    d = [abs((y1 - y0) * x - (x1 - x0) * y + x1 * y0 - y1 * x0) / L for x, y in pts[1:-1]]
    i = max(range(len(d)), key=d.__getitem__)
    if d[i] <= eps:
        return [pts[0], pts[-1]]
    return semplifica(pts[:i + 2], eps)[:-1] + semplifica(pts[i + 1:], eps)


def raggio(prof, z):
    """raggio del profilo (denso) alla quota z."""
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return prof[0][0] if z < prof[0][1] else prof[-1][0]


grezzo = [tuple(p) for p in S["profilo"]]
# lisciatura gaussiana del raggio (la sagoma ha il rumore dei pixel: sul vetro lucido diventerebbe a onde); più
# stretta vicino alla bocca, dove c'è l'anello sotto il tappo, e niente sullo spigolo del fondo
liscio = []
for i, (r, z) in enumerate(grezzo):
    if z < 0.004:
        liscio.append((r, z))
        continue
    sig = 1.5 if z > S["tappo"]["basso"] - 0.008 else 4.5
    k = int(3 * sig)
    pesi = [(math.exp(-0.5 * (j / sig) ** 2), grezzo[i + j][0]) for j in range(-k, k + 1) if 0 <= i + j < len(grezzo)]
    liscio.append((sum(w * v for w, v in pesi) / sum(w for w, v in pesi), z))
Z_TAPPO, Z_CIMA, R_TAPPO = S["tappo"]["basso"], S["tappo"]["alto"], S["tappo"]["raggio"]
Z_BOCCA = Z_TAPPO + 0.0028                  # il vetro finisce dentro il tappo
LIVELLO = S["livello"]
denso = [(r, z) for r, z in liscio if z < Z_BOCCA] + [(raggio(liscio, Z_BOCCA), Z_BOCCA)]
R_BOCCA = min(denso[-1][0], R_TAPPO - 0.0012)
denso[-1] = (R_BOCCA, Z_BOCCA)
esterno = semplifica(denso, 0.00007)
R_MAX = max(r for r, z in denso)


def spessore(r):
    return 0.0028 if r > 0.022 else 0.0022


# ---------- mesh di rotazione ----------
def rivoluzione(nome, anelli_rz, n, mat, arco=None, uv=None, colore=None, stacchi=(), liscia_gradi=35):
    """anelli_rz: [(r, z)], r = 0 è un polo. arco = (t0, t1) per una superficie aperta (etichette), altrimenti giro intero.
    uv(k, i) → (u, v) per il vertice k dell'anello i; colore(r, z, t) → colore nei vertici; stacchi: indici i fra
    l'anello i e i+1 senza facce (spigolo vivo con vertici propri)."""
    me = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    aperto = arco is not None
    t0, t1 = arco if aperto else (0.0, 2 * math.pi)
    m = n + 1 if aperto else n
    anelli = []
    for r, z in anelli_rz:
        if r == 0:
            anelli.append([bm.verts.new((0, 0, z))])
            continue
        giro = []
        for k in range(m):
            t = t0 + (t1 - t0) * k / n        # t = 0 dietro (+Y); t = π davanti (-Y, che nel GLB è +Z)
            giro.append(bm.verts.new((-r * math.sin(t), r * math.cos(t), z)))
        anelli.append(giro)
    luv = bm.loops.layers.uv.new("UVMap") if uv else None
    col = bm.loops.layers.color.new("Col") if colore else None
    for i in range(len(anelli) - 1):
        if i in stacchi:
            continue
        A, B = anelli[i], anelli[i + 1]
        for k in range(n):
            k2 = k + 1 if aperto else (k + 1) % n
            if len(A) == 1:
                vs, ks = (A[0], B[k], B[k2]), ((0, i), (k, i + 1), (k + 1, i + 1))
            elif len(B) == 1:
                vs, ks = (A[k], A[k2], B[0]), ((k, i), (k + 1, i), (0, i + 1))
            else:
                vs, ks = (A[k], A[k2], B[k2], B[k]), ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))
            f = bm.faces.new(vs)
            for l, (kk, ii) in zip(f.loops, ks):
                if luv:
                    l[luv].uv = uv(kk, ii)
                if col:
                    x, y, z = l.vert.co
                    l[col] = (*colore(math.hypot(x, y), z, math.atan2(-x, y)), 1.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    COLL.objects.link(ob)
    me.materials.append(mat)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(liscia_gradi))
    ob.select_set(False)
    return ob


# ---------- materiali ----------
def materiale(nome, colore, metallo=0.0, ruvido=0.5, alfa=1.0, trama=None, maschera=False, vertici=False, coat=0.0,
              due_facce=False):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colore, 1)
    p.inputs["Metallic"].default_value = metallo
    p.inputs["Roughness"].default_value = ruvido
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.04
    if alfa < 1:
        p.inputs["Alpha"].default_value = alfa
        m.surface_render_method = "BLENDED"
    m.use_backface_culling = not due_facce
    if trama:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(trama)
        t.extension = "CLIP"
        nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
        if maschera:                                   # alfa ritagliato a 0,5: nel glTF diventa MASK
            r = nt.nodes.new("ShaderNodeMath")
            r.operation = "ROUND"
            nt.links.new(t.outputs["Alpha"], r.inputs[0])
            nt.links.new(r.outputs[0], p.inputs["Alpha"])
    if vertici:
        v = nt.nodes.new("ShaderNodeVertexColor")
        v.layer_name = "Col"
        nt.links.new(v.outputs["Color"], p.inputs["Base Color"])
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
COLL = bpy.data.collections.new("birra")
bpy.context.scene.collection.children.link(COLL)

vetro = materiale("vetro", C["vetro"], 0.0, 0.05, alfa=C["alfa"], coat=0.4, due_facce=True)
birra = materiale("birra", (1, 1, 1), 0.0, 0.12, vertici=True)
tappo_m = materiale("tappo", C["tappo"], C["metallo"], C["ruvido_tappo"])
corona_stampa = ID == "corona-cero-33cl"
etichetta = materiale("etichetta", (1, 1, 1), 0.0, 0.18 if corona_stampa else 0.42, trama=TRAMA, maschera=True,
                      coat=0.3 if corona_stampa else 0.0)

# ---------- vetro: fuori dal fondo alla bocca, il labbro, dentro giù per il collo fin sotto il livello ----------
fondo = [(0.0, 0.0034), (esterno[0][0] * 0.55, 0.0016)]
dentro = []
for r, z in reversed(esterno):
    if z < LIVELLO - 0.012:
        break
    dentro.append((r - spessore(r), z))
dentro[0] = (R_BOCCA - spessore(R_BOCCA), Z_BOCCA)
anelli_vetro = fondo + esterno + dentro
ob_vetro = rivoluzione("vetro", anelli_vetro, N, vetro, liscia_gradi=50)

# ---------- birra: dentro il vetro fino al livello, menisco e disco ----------
FONDO_B = 0.0052
pb = [(0.0, FONDO_B + 0.0022), (max(0.002, raggio(denso, FONDO_B) - 0.006), FONDO_B)]
pb += [(r - spessore(r) - 0.0003, z) for r, z in esterno if FONDO_B < z < LIVELLO - 0.0012]
R_LIV = raggio(denso, LIVELLO) - spessore(raggio(denso, LIVELLO)) - 0.0003
pb += [(R_LIV, LIVELLO), (R_LIV * 0.92, LIVELLO - 0.0006), (R_LIV * 0.92, LIVELLO - 0.0006), (0.0, LIVELLO - 0.0006)]
cb, chiaro = C["birra"], [min(1.0, c * 1.9 + 0.10) for c in C["birra"]]


def colore_birra(r, z, t):
    """la birra, più chiara nel filo in alto contro il vetro (il menisco prende luce) e appena più scura sul fondo."""
    k = 0.0
    if z > LIVELLO - 0.0035:
        k = min(1.0, (z - (LIVELLO - 0.0035)) / 0.0035) * (0.55 if r < R_LIV * 0.95 else 0.9)
    s = 1.0 - 0.25 * max(0.0, 1 - z / 0.03)
    return [cb[i] * s + (chiaro[i] - cb[i] * s) * k for i in range(3)]


ob_birra = rivoluzione("birra", pb, N_BIRRA, birra, colore=colore_birra, stacchi=(len(pb) - 3,), liscia_gradi=40)


# ---------- etichette ----------
def lunghezze(prof):
    s = [0.0]
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        s.append(s[-1] + math.hypot(r1 - r0, z1 - z0))
    return s


def etichetta_su(nome, centro):
    pz = T["pezzi"].get(nome)
    q = S["etichette"].get(nome)
    if not pz or not q:
        return None
    za, zb = q
    anelli = [(raggio(denso, za), za)] + [(r, z) for r, z in esterno if za < z < zb] + [(raggio(denso, zb), zb)]
    # nei tratti curvi (spalla, collo) servono anelli più fitti di quelli del vetro semplificato
    fitti = [anelli[0]]
    for (r0, z0), (r1, z1) in zip(anelli, anelli[1:]):
        k = max(1, round((z1 - z0) / 0.004)) if abs(r1 - r0) > 0.0004 else 1
        for s in range(1, k + 1):
            z = z0 + (z1 - z0) * s / k
            fitti.append((raggio(denso, z) if s < k else r1, z))
    anelli = [(r + STACCO, z) for r, z in fitti]
    s = lunghezze(anelli)
    largo = pz["aspetto"] * s[-1]                        # larghezza vera dell'etichetta (m)
    r_medio = sum(r for r, z in anelli) / len(anelli)
    ampiezza = largo / r_medio
    n = max(8, round(ampiezza / (2 * math.pi) * GIRO_ETI))
    u0, v0, u1, v1 = pz["uv"]

    def uv(k, i):
        return (u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * s[i] / s[-1])

    ob = rivoluzione("etichetta-" + nome, anelli, n, etichetta, arco=(centro - ampiezza / 2, centro + ampiezza / 2), uv=uv,
                     liscia_gradi=60)
    print(f"  etichetta {nome}: {largo * 1000:.0f} × {s[-1] * 1000:.0f} mm, {math.degrees(ampiezza):.0f}° del giro, {n} spicchi")
    return ob


eti = [etichetta_su("fronte", math.pi), etichetta_su("retro", 0.0), etichetta_su("collo", math.pi)]


# ---------- tappo ----------
def tappo_corona():
    """tappo a corona: gonna con 21 pieghe che si allargano in basso, spalla arrotondata, cima piatta."""
    z0, z1, R = Z_TAPPO, Z_CIMA, R_TAPPO
    h = z1 - z0
    n = 21 * 6
    prof = [(R * 0.90, z0 + 0.0004, 0.0), (R * 0.985, z0, 1.0), (R, z0 + 0.18 * h, 1.0), (R * 0.985, z0 + 0.55 * h, 0.75),
            (R * 0.95, z0 + 0.80 * h, 0.35), (R * 0.89, z1 - 0.04 * h, 0.0), (R * 0.80, z1, 0.0)]
    bm = bmesh.new()
    anelli = []
    for r, z, a in prof:
        giro = []
        for k in range(n):
            t = 2 * math.pi * k / n
            rr = r * (1 - 0.055 * a * (0.5 + 0.5 * math.cos(21 * t)))
            giro.append(bm.verts.new((-rr * math.sin(t), rr * math.cos(t), z)))
        anelli.append(giro)
    for A, B in zip(anelli, anelli[1:]):
        for k in range(n):
            bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    c = bm.verts.new((0, 0, z1 + 0.0003))
    for k in range(n):
        bm.faces.new((anelli[-1][k], anelli[-1][(k + 1) % n], c))
    return bm


def tappo_vite():
    """tappo a vite d'alluminio: anello di garanzia staccato da un taglio, gonna con le righe verticali, cima piatta."""
    z0, z1, R = Z_TAPPO, Z_CIMA, R_TAPPO
    h = z1 - z0
    n = 120
    prof = [(R * 0.94, z0 + 0.0004, 0), (R * 0.985, z0, 0), (R, z0 + 0.0006, 0), (R, z0 + 0.20 * h, 0),
            (R * 0.975, z0 + 0.22 * h, 0), (R * 0.975, z0 + 0.25 * h, 0), (R, z0 + 0.27 * h, 0), (R, z0 + 0.34 * h, 1),
            (R, z1 - 0.10 * h, 1), (R * 0.985, z1 - 0.06 * h, 0), (R * 0.95, z1 - 0.01 * h, 0), (R * 0.90, z1, 0)]
    me = bmesh.new()
    anelli = []
    for r, z, righe in prof:
        giro = []
        for k in range(n):
            t = 2 * math.pi * k / n
            rr = r - (0.00028 if righe and k % 2 else 0)
            giro.append(me.verts.new((-rr * math.sin(t), rr * math.cos(t), z)))
        anelli.append(giro)
    for A, B in zip(anelli, anelli[1:]):
        for k in range(n):
            me.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    c = me.verts.new((0, 0, z1 + 0.0002))
    for k in range(n):
        me.faces.new((anelli[-1][k], anelli[-1][(k + 1) % n], c))
    return me


bm = tappo_vite() if A_VITE else tappo_corona()
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("tappo")
bm.to_mesh(me)
bm.free()
ob_tappo = bpy.data.objects.new("tappo", me)
COLL.objects.link(ob_tappo)
me.materials.append(tappo_m)
bpy.context.view_layer.objects.active = ob_tappo
ob_tappo.select_set(True)
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(25 if A_VITE else 50))
ob_tappo.select_set(False)

tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in COLL.objects)
print(f"{ID}: anelli del vetro {len(anelli_vetro)}, della birra {len(pb)}; triangoli {tri}")

os.makedirs(os.path.dirname(USCITA), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=USCITA, export_format="GLB", export_yup=True, export_apply=True,
                          export_image_format="AUTO")
print("GLB:", USCITA)


# ---------- anteprima: di fronte, di tre quarti e da dietro, nello stesso fotogramma ----------
def anteprima(percorso):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 48
    sc.render.resolution_x, sc.render.resolution_y = 1200, 900
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("mondo")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.03, 0.025, 0.02, 1)
    sc.world = w
    H = Z_CIMA
    passo = 2 * R_MAX + 0.03
    for i, gradi in enumerate((45, 180)):
        e = bpy.data.objects.new(f"copia{i}", None)
        e.instance_type = "COLLECTION"
        e.instance_collection = COLL
        e.location = ((i + 1) * passo, 0, 0)
        e.rotation_euler = (0, 0, math.radians(gradi))
        sc.collection.objects.link(e)
    centro = Vector((passo, 0, H * 0.5))
    for nome, pos, en in (("chiave", (-0.45, -0.55, 0.55), 11), ("contro", (0.55, 0.45, 0.45), 10),
                          ("sopra", (0.1, -0.2, 0.8), 4), ("lato", (0.75, -0.35, 0.2), 5)):
        l = bpy.data.lights.new(nome, "AREA")
        l.energy = en
        l.size = 0.5
        ob = bpy.data.objects.new(nome, l)
        ob.location = Vector(pos) + Vector((passo, 0, 0))
        ob.rotation_euler = (centro - ob.location).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(ob)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 70
    larg, alt = 3 * passo, H
    d = max(larg / 2 / math.tan(math.atan(18 / 70)), alt / 2 / math.tan(math.atan(18 / 70 * 900 / 1200))) * 1.12
    cam.location = centro + Vector((0, -d, 0.02))
    cam.rotation_euler = (centro - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = percorso
    bpy.ops.render.render(write_still=True)


if ANTEPRIMA:
    anteprima(ANTEPRIMA)
    print("Anteprima:", ANTEPRIMA)
