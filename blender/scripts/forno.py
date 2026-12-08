"""La Vespa – il forno a legna, ricostruito dalle foto vere (img/forno/forno-verticale.jpg, img/pizze/pizza-pala-forno.jpg).

Muro viola, pannello in acciaio spazzolato con la bocca ad arco e la mensola, dentro la cupola refrattaria,
il piano rotante, la brace a sinistra in fondo con la legna sul cavalletto, la fiamma (volume procedurale animato).
Pizza SOTTILE, senza cornicione, con la foto vera dall'alto (img/3d/pizza.jpg) sulla pala d'alluminio.

Uso (da PowerShell, nella cartella del progetto):
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b -P blender/scripts/forno.py -- --prove
    --prove   rende alcuni fotogrammi fissi in blender/out/prove/ (9:16, telefono)
    --salva   salva blender/out/forno.blend
Unità: metri. Camera verticale 9:16; film a 24 fps, fotogrammi 1–180.
"""
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Matrix

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.abspath(os.path.join(QUI, "..", ".."))
OUT = os.path.join(RADICE, "blender", "out")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------------------------------------------------------------- utilità
def ingresso(nodo, *nomi):
    for n in nomi:
        if n in nodo.inputs:
            return nodo.inputs[n]
    raise KeyError(f"{nodo.name}: nessuno di {nomi}")

def materiale(nome):
    m = bpy.data.materials.new(nome)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type not in ("OUTPUT_MATERIAL",):
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    return m, nt.nodes, nt.links, out

def principled(nome, colore, rough=0.5, metal=0.0):
    m, N, L, out = materiale(nome)
    b = N.new("ShaderNodeBsdfPrincipled")
    ingresso(b, "Base Color").default_value = (*colore, 1)
    ingresso(b, "Roughness").default_value = rough
    ingresso(b, "Metallic").default_value = metal
    L.new(b.outputs[0], out.inputs["Surface"])
    return m, N, L, b

def rumore(N, scala=5.0, dettaglio=4.0, w_driver=None, dim="3D"):
    t = N.new("ShaderNodeTexNoise")
    t.noise_dimensions = dim
    ingresso(t, "Scale").default_value = scala
    ingresso(t, "Detail").default_value = dettaglio
    if w_driver:
        d = ingresso(t, "W").driver_add("default_value").driver
        d.expression = w_driver
    return t

def assegna(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m)

def cubo(nome, centro, mezzi, mat=None):
    bpy.ops.mesh.primitive_cube_add(location=centro)
    o = bpy.context.active_object; o.name = nome; o.scale = mezzi
    if mat: assegna(o, mat)
    return o

def cilindro(nome, centro, r, h, mat=None, rot=(0, 0, 0), vert=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vert, radius=r, depth=h, location=centro, rotation=rot)
    o = bpy.context.active_object; o.name = nome
    if mat: assegna(o, mat)
    return o

def liscio(o):
    for p in o.data.polygons: p.use_smooth = True

def curve(id_):
    """F-curve di un oggetto/dato: API vecchia (action.fcurves) o a strati di Blender 4.4+/5."""
    ad = id_.animation_data
    if not ad or not ad.action: return []
    try: return list(ad.action.fcurves)
    except AttributeError: pass
    tutte = []
    for strato in ad.action.layers:
        for striscia in strato.strips:
            cb = striscia.channelbag(ad.action_slot)
            if cb: tutte += list(cb.fcurves)
    return tutte

def tremolio(dato, path, forza, scala_t=6.0, fase=0.0):
    dato.keyframe_insert(path, frame=1)
    for fc in curve(dato):
        if fc.data_path == path:
            mod = fc.modifiers.new("NOISE"); mod.scale = scala_t; mod.strength = forza; mod.phase = fase

# ---------------------------------------------------------------- materiali
m_muro, N, L, b = principled("Muro viola", (0.075, 0.048, 0.115), 0.85)
bump = N.new("ShaderNodeBump"); ingresso(bump, "Strength").default_value = 0.08
t = rumore(N, 40, 8); L.new(t.outputs["Fac"], ingresso(bump, "Height")); L.new(bump.outputs[0], ingresso(b, "Normal"))

m_acciaio, N, L, b = principled("Acciaio spazzolato", (0.78, 0.76, 0.73), 0.2, 1.0)
tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (1.0, 1.0, 90.0)            # righe orizzontali della spazzolatura
L.new(tc.outputs["Object"], mp.inputs["Vector"])
righe = rumore(N, 6, 2); L.new(mp.outputs[0], righe.inputs["Vector"])
macchie = rumore(N, 3.5, 6)
mr = N.new("ShaderNodeMapRange"); mr.inputs[1].default_value = 0.35; mr.inputs[2].default_value = 0.75
mr.inputs[3].default_value = 0.26; mr.inputs[4].default_value = 0.34
mix = N.new("ShaderNodeMath"); mix.operation = "ADD"
L.new(macchie.outputs["Fac"], mr.inputs[0]); L.new(mr.outputs[0], mix.inputs[0])
sc_r = N.new("ShaderNodeMath"); sc_r.operation = "MULTIPLY"; sc_r.inputs[1].default_value = 0.12
L.new(righe.outputs["Fac"], sc_r.inputs[0]); L.new(sc_r.outputs[0], mix.inputs[1])
L.new(mix.outputs[0], ingresso(b, "Roughness"))
fu = N.new("ShaderNodeMix"); fu.data_type = "RGBA"
mr2 = N.new("ShaderNodeMapRange"); mr2.inputs[1].default_value = 0.6; mr2.inputs[2].default_value = 0.9
L.new(macchie.outputs["Fac"], mr2.inputs[0]); L.new(mr2.outputs[0], fu.inputs["Factor"])
fu.inputs[6].default_value = (0.8, 0.78, 0.75, 1); fu.inputs[7].default_value = (0.6, 0.57, 0.53, 1)
L.new(fu.outputs[2], ingresso(b, "Base Color"))

m_refr, N, L, b = principled("Refrattario", (0.52, 0.36, 0.24), 0.92)
t = rumore(N, 9, 6); cr = N.new("ShaderNodeValToRGB")
cr.color_ramp.elements[0].color = (0.04, 0.025, 0.015, 1); cr.color_ramp.elements[1].color = (0.3, 0.18, 0.1, 1)
L.new(t.outputs["Fac"], cr.inputs[0]); L.new(cr.outputs[0], ingresso(b, "Base Color"))

m_piano, N, L, b = principled("Piano in pietra", (0.42, 0.3, 0.2), 0.8)
t = rumore(N, 25, 5); cr = N.new("ShaderNodeValToRGB")
cr.color_ramp.elements[0].color = (0.05, 0.035, 0.025, 1); cr.color_ramp.elements[1].color = (0.24, 0.16, 0.1, 1)
L.new(t.outputs["Fac"], cr.inputs[0]); L.new(cr.outputs[0], ingresso(b, "Base Color"))

def brace_mat(nome, forza, soglia=0.3):
    m, N, L, b = principled(nome, (0.012, 0.008, 0.006), 0.95)
    tc = N.new("ShaderNodeTexCoord")
    t = rumore(N, 38, 4, w_driver="frame/30", dim="4D"); L.new(tc.outputs["Object"], t.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = soglia; cr.color_ramp.elements[0].color = (0, 0, 0, 1)
    cr.color_ramp.elements[1].position = soglia + 0.2; cr.color_ramp.elements[1].color = (1.0, 0.12, 0.01, 1)
    e = cr.color_ramp.elements.new(min(0.95, soglia + 0.42)); e.color = (1.0, 0.42, 0.08, 1)
    L.new(t.outputs["Fac"], cr.inputs[0])
    L.new(cr.outputs[0], ingresso(b, "Emission Color", "Emission"))
    ingresso(b, "Emission Strength").default_value = forza
    return m
m_brace = brace_mat("Brace", 2.6, 0.36)
m_legna = brace_mat("Legna che brucia", 2.0, 0.52)

m_legno, *_ = principled("Manico in legno", (0.16, 0.06, 0.03), 0.45)
m_allu, *_ = principled("Alluminio della pala", (0.9, 0.9, 0.91), 0.42, 1.0)
m_ferro, *_ = principled("Ferro", (0.05, 0.05, 0.05), 0.6, 1.0)
m_pavimento, *_ = principled("Pavimento", (0.02, 0.018, 0.016), 0.7)

# pizza: foto vera dall'alto sopra, bordo cotto sul fianco (sottile, niente cornicione)
m_pizza, N, L, b = principled("Pizza", (0.8, 0.55, 0.3), 0.55)
tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (1 / 0.336, 1 / 0.336, 1); mp.inputs["Location"].default_value = (0.5, 0.5, 0)
img = N.new("ShaderNodeTexImage"); img.image = bpy.data.images.load(os.path.join(RADICE, "img", "3d", "pizza.jpg"))
L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs[0], img.inputs["Vector"])
geo = N.new("ShaderNodeNewGeometry"); sep = N.new("ShaderNodeSeparateXYZ"); gt = N.new("ShaderNodeMath")
gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = 0.6
L.new(geo.outputs["Normal"], sep.inputs[0]); L.new(sep.outputs["Z"], gt.inputs[0])
mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[6].default_value = (0.62, 0.36, 0.14, 1)
L.new(gt.outputs[0], mx.inputs["Factor"]); L.new(img.outputs["Color"], mx.inputs[7]); L.new(mx.outputs[2], ingresso(b, "Base Color"))
ingresso(b, "Coat Weight", "Clearcoat").default_value = 0.15     # un filo d'olio

# fiamma: volume procedurale, più calda in basso, animata col fotogramma
m_fuoco, N, L, out = materiale("Fiamma")
pv = N.new("ShaderNodeVolumePrincipled")
tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (2.2, 2.2, 0.7)
L.new(tc.outputs["Object"], mp.inputs["Vector"])
# il rumore sale col tempo: la fiamma lecca verso l'alto
sale = N.new("ShaderNodeVectorMath"); sale.operation = "SUBTRACT"
cmb = N.new("ShaderNodeCombineXYZ"); dz = ingresso(cmb, "Z").driver_add("default_value").driver; dz.expression = "frame/9"
L.new(mp.outputs[0], sale.inputs[0]); L.new(cmb.outputs[0], sale.inputs[1])
fiamma = rumore(N, 2.8, 8, w_driver="frame/22", dim="4D"); ingresso(fiamma, "Roughness").default_value = 0.66
ingresso(fiamma, "Distortion").default_value = 0.8
L.new(sale.outputs[0], fiamma.inputs["Vector"])
sxyz = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sxyz.inputs[0])
alto = N.new("ShaderNodeMapRange"); alto.inputs[1].default_value = -1; alto.inputs[2].default_value = 1
alto.inputs[3].default_value = 1; alto.inputs[4].default_value = 0
L.new(sxyz.outputs["Z"], alto.inputs[0])
pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 1.7; L.new(alto.outputs[0], pw.inputs[0])
lati = N.new("ShaderNodeVectorMath"); lati.operation = "LENGTH"
cxy = N.new("ShaderNodeCombineXYZ"); L.new(sxyz.outputs["X"], ingresso(cxy, "X")); L.new(sxyz.outputs["Y"], ingresso(cxy, "Y"))
L.new(cxy.outputs[0], lati.inputs[0])
bordo = N.new("ShaderNodeMapRange"); bordo.inputs[1].default_value = 0.35; bordo.inputs[2].default_value = 1.0
bordo.inputs[3].default_value = 1; bordo.inputs[4].default_value = 0
L.new(lati.outputs["Value"], bordo.inputs[0])
f1 = N.new("ShaderNodeMath"); f1.operation = "MULTIPLY"; L.new(fiamma.outputs["Fac"], f1.inputs[0]); L.new(pw.outputs[0], f1.inputs[1])
f2 = N.new("ShaderNodeMath"); f2.operation = "MULTIPLY"; L.new(f1.outputs[0], f2.inputs[0]); L.new(bordo.outputs[0], f2.inputs[1])
dens = N.new("ShaderNodeMapRange"); dens.inputs[1].default_value = 0.4; dens.inputs[2].default_value = 0.6
L.new(f2.outputs[0], dens.inputs[0])
d_ass = N.new("ShaderNodeMath"); d_ass.operation = "MULTIPLY"; d_ass.inputs[1].default_value = 0.25
L.new(dens.outputs[0], d_ass.inputs[0]); L.new(d_ass.outputs[0], ingresso(pv, "Density"))
d_em = N.new("ShaderNodeMath"); d_em.operation = "MULTIPLY"; d_em.inputs[1].default_value = 32
L.new(dens.outputs[0], d_em.inputs[0]); L.new(d_em.outputs[0], ingresso(pv, "Emission Strength"))
temp = N.new("ShaderNodeMapRange"); temp.inputs[3].default_value = 1050; temp.inputs[4].default_value = 1900
L.new(pw.outputs[0], temp.inputs[0])
bb = N.new("ShaderNodeBlackbody"); L.new(temp.outputs[0], bb.inputs["Temperature"])
L.new(bb.outputs[0], ingresso(pv, "Emission Color"))
ingresso(pv, "Color").default_value = (0.05, 0.03, 0.02, 1)
L.new(pv.outputs[0], out.inputs["Volume"])

def lingua_mat(nome, fase):
    m, N, L, out = materiale(nome)
    try: m.surface_render_method = "BLENDED"
    except Exception:
        try: m.blend_method = "BLEND"
        except Exception: pass
    uv = N.new("ShaderNodeUVMap") if False else N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(uv.outputs["UV"], sep.inputs[0])
    # rumore che sale: coordinate UV spostate verso il basso col tempo
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (2.2, 1.1, 1)
    dz = mp.inputs["Location"].driver_add("default_value", 1).driver; dz.expression = f"-frame/14 + {fase}"
    L.new(uv.outputs["UV"], mp.inputs["Vector"])
    nz = rumore(N, 2.6, 5, w_driver=f"frame/20 + {fase}", dim="4D"); ingresso(nz, "Distortion").default_value = 0.4
    L.new(mp.outputs[0], nz.inputs["Vector"])
    # spostamento orizzontale che cresce verso la punta
    c = N.new("ShaderNodeMath"); c.operation = "SUBTRACT"; c.inputs[1].default_value = 0.5; L.new(nz.outputs["Fac"], c.inputs[0])
    k = N.new("ShaderNodeMath"); k.operation = "MULTIPLY"; L.new(c.outputs[0], k.inputs[0]); L.new(sep.outputs["Y"], k.inputs[1])
    k2 = N.new("ShaderNodeMath"); k2.operation = "MULTIPLY"; k2.inputs[1].default_value = 0.9; L.new(k.outputs[0], k2.inputs[0])
    xx = N.new("ShaderNodeMath"); xx.operation = "ADD"; L.new(sep.outputs["X"], xx.inputs[0]); L.new(k2.outputs[0], xx.inputs[1])
    xc = N.new("ShaderNodeMath"); xc.operation = "SUBTRACT"; xc.inputs[1].default_value = 0.5; L.new(xx.outputs[0], xc.inputs[0])
    xa = N.new("ShaderNodeMath"); xa.operation = "ABSOLUTE"; L.new(xc.outputs[0], xa.inputs[0])
    larg = N.new("ShaderNodeMath"); larg.operation = "MULTIPLY_ADD"; larg.inputs[1].default_value = -2.6; larg.inputs[2].default_value = 1.0
    L.new(xa.outputs[0], larg.inputs[0])
    # più stretta in alto: (1 - v)^1.3
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L.new(sep.outputs["Y"], inv.inputs[1])
    pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 1.3; L.new(inv.outputs[0], pw.inputs[0])
    forma = N.new("ShaderNodeMath"); forma.operation = "MULTIPLY"; L.new(larg.outputs[0], forma.inputs[0]); L.new(pw.outputs[0], forma.inputs[1])
    buchi = N.new("ShaderNodeMath"); buchi.operation = "MULTIPLY_ADD"; buchi.inputs[2].default_value = 0.0
    L.new(nz.outputs["Fac"], buchi.inputs[0]); L.new(forma.outputs[0], buchi.inputs[1])
    masc = N.new("ShaderNodeMapRange"); masc.inputs[1].default_value = 0.16; masc.inputs[2].default_value = 0.42
    L.new(buchi.outputs[0], masc.inputs[0])
    temp = N.new("ShaderNodeMapRange"); temp.inputs[3].default_value = 1150; temp.inputs[4].default_value = 2300
    L.new(masc.outputs[0], temp.inputs[0])
    bb = N.new("ShaderNodeBlackbody"); L.new(temp.outputs[0], bb.inputs["Temperature"])
    em = N.new("ShaderNodeEmission"); L.new(bb.outputs[0], em.inputs["Color"])
    forza = N.new("ShaderNodeMath"); forza.operation = "MULTIPLY"; forza.inputs[1].default_value = 9.0
    L.new(masc.outputs[0], forza.inputs[0]); L.new(forza.outputs[0], em.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
    L.new(masc.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs["Surface"])
    return m

# ---------------------------------------------------------------- geometria
Y_PIANO, R_PIANO, Z_PIANO = 1.02, 0.72, 0.95       # centro e quota del piano rotante (= quota della mensola)

# taglio della bocca: rettangolo + arco ribassato
taglio_r = cubo("taglio-rett", (0, 0, Z_PIANO + 0.125), (0.4, 0.5, 0.13))
taglio_a = cilindro("taglio-arco", (0, 0, Z_PIANO + 0.25), 0.4, 1.0, rot=(math.pi / 2, 0, 0))
taglio_a.scale = (1, 0.62, 1)
for t in (taglio_r, taglio_a):
    t.hide_render = True; t.display_type = "WIRE"; t.hide_viewport = True

def bucato(o):
    for t in (taglio_r, taglio_a):
        md = o.modifiers.new("bocca", "BOOLEAN"); md.object = t; md.operation = "DIFFERENCE"

muro = cubo("Muro", (0, 0.06, 1.6), (3.2, 0.05, 1.6), m_muro); bucato(muro)
pannello = cubo("Pannello in acciaio", (0, -0.006, 1.27), (0.62, 0.006, 0.72), m_acciaio); bucato(pannello)
bv = pannello.modifiers.new("smusso", "BEVEL"); bv.width = 0.004; bv.segments = 2
mensola = cubo("Mensola", (0, -0.075, Z_PIANO - 0.045), (0.43, 0.075, 0.045), m_acciaio)
bv = mensola.modifiers.new("smusso", "BEVEL"); bv.width = 0.006; bv.segments = 3
cubo("Pavimento", (0, -1.5, -0.01), (6, 6, 0.01), m_pavimento)

cupola = bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.88, location=(0, Y_PIANO, Z_PIANO))
cupola = bpy.context.active_object; cupola.name = "Cupola"; cupola.scale = (1, 1, 0.52); liscio(cupola); assegna(cupola, m_refr)
# la cupola si apre sulla gola: tolgo le facce davanti (un booleano su una sfera chiusa creerebbe una parete)
bm = bmesh.new(); bm.from_mesh(cupola.data)
via = [f for f in bm.faces if all(cupola.location.y + v.co.y < 0.44 for v in f.verts)]
bmesh.ops.delete(bm, geom=via, context="FACES"); bm.to_mesh(cupola.data); bm.free()
piano = cilindro("Piano rotante", (0, Y_PIANO, Z_PIANO - 0.02), R_PIANO, 0.04, m_piano, vert=128)
cilindro("Fondo", (0, Y_PIANO, Z_PIANO - 0.06), 0.9, 0.04, m_refr, vert=96)
# gola: il passaggio in muratura tra la bocca d'acciaio e la cupola
gola = cubo("Gola", (0, 0.24, Z_PIANO + 0.3), (0.56, 0.24, 0.34), m_refr); bucato(gola)
cubo("Soglia", (0, 0.24, Z_PIANO - 0.02), (0.4, 0.24, 0.02), m_piano)
# il piano gira lentamente (come quello vero)
piano.rotation_euler = (0, 0, 0); piano.keyframe_insert("rotation_euler", frame=1)
piano.rotation_euler = (0, 0, math.radians(40)); piano.keyframe_insert("rotation_euler", frame=180)

# brace: tanti tizzoni a mezzaluna a sinistra in fondo
bm = bmesh.new()
for i in range(420):
    a = math.radians(random.uniform(75, 205)); r = random.uniform(0.5, R_PIANO + 0.12)
    x, y = math.cos(a) * r, Y_PIANO + math.sin(a) * r
    s = random.uniform(0.012, 0.034)
    mat = Matrix.Translation((x, y, Z_PIANO + random.uniform(0, 0.05) * (1 - (r - 0.5) / 0.4))) @ Matrix.Diagonal((s * random.uniform(0.8, 1.6), s, s * 0.7, 1))
    try: bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0, matrix=mat)
    except TypeError: bmesh.ops.create_icosphere(bm, subdivisions=1, diameter=1.0, matrix=mat)
me = bpy.data.meshes.new("Brace"); bm.to_mesh(me); bm.free()
brace = bpy.data.objects.new("Brace", me); sc.collection.objects.link(brace); assegna(brace, m_brace)

# legna sul cavalletto di ferro
cx, cy = -0.42, Y_PIANO + 0.42
for i, (dx, dz, rz) in enumerate([(0, 0.07, 18), (0.05, 0.11, 24), (-0.04, 0.12, 12)]):
    lg = cilindro(f"Ciocco {i}", (cx + dx, cy, Z_PIANO + dz), 0.035, 0.42, m_legna, rot=(0, math.pi / 2, math.radians(30 + rz)), vert=14)
for dx in (-0.15, 0.15):
    cubo("Cavalletto", (cx + dx * math.cos(0.3), cy + dx * math.sin(0.3), Z_PIANO + 0.04), (0.008, 0.008, 0.045), m_ferro)

# fiamme: 9 lingue intorno alla legna, ruotate in modo diverso (da ogni lato sembrano un fuoco pieno)
for i in range(9):
    a = math.radians(i * 40 + random.uniform(-12, 12))
    lx, ly = cx + random.uniform(-0.16, 0.16), cy + random.uniform(-0.1, 0.06)
    alt = random.uniform(0.26, 0.42)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(lx, ly, Z_PIANO + 0.06 + alt / 2), rotation=(math.pi / 2, 0, a))
    lp = bpy.context.active_object; lp.name = f"Lingua {i}"; lp.scale = (random.uniform(0.18, 0.3), alt, 1)
    assegna(lp, lingua_mat(f"Lingua {i}", i * 3.7))
    try: lp.visible_shadow = False
    except Exception: pass

# pale con il manico di legno appoggiate al muro, a destra (come nella foto)
for i in range(3):
    p = cilindro(f"Pala appoggiata {i}", (0.72 + i * 0.06, -0.06, 1.0), 0.016, 2.0, m_legno, rot=(math.radians(-6), math.radians(4 - i * 3), 0), vert=16)

# la pala con la pizza (animata nel film; per ora dentro il forno)
pala = bpy.data.objects.new("Pala", None); sc.collection.objects.link(pala)
piatto = cilindro("Piatto pala", (0, 0, 0), 0.21, 0.003, m_allu, vert=64); piatto.scale = (1, 1.08, 1); piatto.parent = pala
manico = cilindro("Manico pala", (0.0, -0.95, 0.03), 0.016, 1.5, m_legno, rot=(math.radians(88), 0, 0), vert=16); manico.parent = pala
pizza = cilindro("Pizza", (0, 0, 0.0055), 0.168, 0.006, m_pizza, vert=128); pizza.parent = pala
bv = pizza.modifiers.new("bordo", "BEVEL"); bv.width = 0.0025; bv.segments = 3; liscio(pizza)
pala.rotation_euler = (0, 0, math.radians(-24))

def posa_pala(f, x, y, z):
    pala.location = (x, y, z); pala.keyframe_insert("location", frame=f)
posa_pala(1, 0.12, 4.0, Z_PIANO + 0.004)
posa_pala(99, 0.12, 4.0, Z_PIANO + 0.004)
posa_pala(100, 0.12, Y_PIANO - 0.1, Z_PIANO + 0.004)
for fc in curve(pala):
    for k in fc.keyframe_points:
        if k.co[0] < 100: k.interpolation = "CONSTANT"
posa_pala(140, 0.06, -0.42, Z_PIANO + 0.006)

# ---------------------------------------------------------------- luci
def luce(nome, tipo, pos, colore, energia, raggio=0.1):
    d = bpy.data.lights.new(nome, tipo); d.color = colore; d.energy = energia
    if tipo in ("POINT", "SPOT"): d.shadow_soft_size = raggio
    if tipo == "AREA": d.size = raggio
    o = bpy.data.objects.new(nome, d); o.location = pos; sc.collection.objects.link(o)
    return o, d
_, l_fuoco = luce("Luce del fuoco", "POINT", (cx + 0.05, cy - 0.12, Z_PIANO + 0.22), (1.0, 0.36, 0.08), 38, 0.12)
tremolio(l_fuoco, "energy", 18, 4.0)
_, l_brace = luce("Riverbero brace", "POINT", (-0.1, Y_PIANO, Z_PIANO + 0.08), (1.0, 0.26, 0.05), 22, 0.4)
tremolio(l_brace, "energy", 7, 7.0, 3.0)
o, _ = luce("Lampada sala", "AREA", (0.6, -1.6, 2.6), (1.0, 0.86, 0.72), 70, 1.6)
o.rotation_euler = (math.radians(55), 0, math.radians(18))
o, _ = luce("Controluce viola", "AREA", (-1.8, -0.8, 1.2), (0.55, 0.4, 1.0), 25, 1.0)
o.rotation_euler = (math.radians(90), 0, math.radians(-60))
# pannello luminoso fuori campo: dà il riflesso lungo all'acciaio
bpy.ops.mesh.primitive_plane_add(size=1, location=(0.2, -2.8, 2.2), rotation=(math.radians(70), 0, 0))
riflesso = bpy.context.active_object; riflesso.name = "Riflesso"; riflesso.scale = (2.2, 0.5, 1)
mr_, N, L, out = materiale("Riflesso"); em = N.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = 0.7
em.inputs["Color"].default_value = (1, 0.9, 0.8, 1); L.new(em.outputs[0], out.inputs["Surface"]); assegna(riflesso, mr_)
try: riflesso.visible_camera = False
except Exception: pass

mondo = bpy.data.worlds.new("Sala"); sc.world = mondo
try: mondo.use_nodes = True
except Exception: pass
bg = next(n for n in mondo.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = (0.006, 0.004, 0.008, 1); bg.inputs["Strength"].default_value = 1

# ---------------------------------------------------------------- camera
mira = bpy.data.objects.new("Mira", None); sc.collection.objects.link(mira)
cam_d = bpy.data.cameras.new("Camera"); cam_d.lens = 30; cam_d.sensor_fit = "VERTICAL"
cam = bpy.data.objects.new("Camera", cam_d); sc.collection.objects.link(cam); sc.camera = cam
tr = cam.constraints.new("TRACK_TO"); tr.target = mira; tr.track_axis = "TRACK_NEGATIVE_Z"; tr.up_axis = "UP_Y"
cam_d.dof.use_dof = True; cam_d.dof.focus_object = mira; cam_d.dof.aperture_fstop = 6.0      # nitido: solo un filo di profondità

def chiave(f, cpos, mpos):
    cam.location = cpos; cam.keyframe_insert("location", frame=f)
    mira.location = mpos; mira.keyframe_insert("location", frame=f)
chiave(1,   (0.0, -3.4, 1.35), (0.0, 0.0, 1.22))       # la parete col forno, dal buio della sala
chiave(55,  (0.08, -0.7, 1.2), (cx * 0.55, cy - 0.2, Z_PIANO + 0.12))       # davanti alla bocca
chiave(95,  (0.05, 0.12, 1.12), (cx, cy, Z_PIANO + 0.12))  # dentro: la fiamma
chiave(140, (0.25, -1.05, 1.42), (0.06, -0.42, Z_PIANO))   # la pizza esce sulla pala
chiave(180, (0.2, -0.75, 1.62), (0.06, -0.42, Z_PIANO))

for o in (cam, mira):
    for fc in curve(o):
        for k in fc.keyframe_points: k.interpolation = "BEZIER"

# ---------------------------------------------------------------- resa
for motore in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
    try: sc.render.engine = motore; break
    except TypeError: continue
ee = sc.eevee
for attr, val in (("taa_render_samples", 48), ("use_raytracing", True), ("volumetric_tile_size", "2"),
                  ("volumetric_samples", 96), ("volumetric_end", 8.0), ("use_shadows", True), ("use_gtao", True)):
    try: setattr(ee, attr, val)
    except Exception: pass
sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
sc.render.fps = 24; sc.frame_start, sc.frame_end = 1, 180
sc.view_settings.view_transform = "AgX"
for look in ("AgX - Punchy", "Punchy", "AgX - Medium High Contrast"):
    try: sc.view_settings.look = look; break
    except TypeError: continue
sc.render.image_settings.file_format = "PNG"
try:
    ng = bpy.data.node_groups.new("Bagliore", "CompositorNodeTree")
    sc.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = ng.nodes.new("CompositorNodeRLayers"); gl = ng.nodes.new("CompositorNodeGlare"); go = ng.nodes.new("NodeGroupOutput")
    for nome, val in (("Type", "Bloom"), ("Threshold", 2.5), ("Strength", 0.3), ("Size", 0.5), ("Quality", "High")):
        try:
            if nome in gl.inputs: gl.inputs[nome].default_value = val
            elif nome == "Type": gl.glare_type = "BLOOM"
        except Exception as e: print("bagliore", nome, e)
    ng.links.new(rl.outputs["Image"], gl.inputs["Image"]); ng.links.new(gl.outputs["Image"], go.inputs[0])
    print("bagliore: ok")
except Exception as e:
    print("bagliore: niente", e)

os.makedirs(OUT, exist_ok=True)
if "--salva" in ARGS:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "forno.blend"))
if "--prove" in ARGS:
    cartella = os.path.join(OUT, "prove"); os.makedirs(cartella, exist_ok=True)
    sc.render.resolution_percentage = 60
    for f, nome in ((1, "1-parete"), (55, "2-bocca"), (95, "3-fiamma"), (140, "4-pizza")):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(cartella, f"prova-{nome}.png")
        bpy.ops.render.render(write_still=True)
        print("RESO", sc.render.filepath)
if "--film" in ARGS:
    # sequenze per il sito: un fotogramma ogni due (90), verticale per il telefono e orizzontale per il computer
    sc.render.resolution_percentage = 100
    sc.frame_step = 2
    try: sc.eevee.taa_render_samples = 64
    except Exception: pass
    for nome, (rx, ry) in (("v", (900, 1600)), ("o", (1600, 900))):
        sc.render.resolution_x, sc.render.resolution_y = rx, ry
        sc.render.filepath = os.path.join(OUT, f"film-{nome}", "")
        bpy.ops.render.render(animation=True)
        print("FILM", nome, "fatto")

