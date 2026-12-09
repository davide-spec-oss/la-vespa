// Alleggerisce i modelli 3D (GLB) fatti con Blender (blender/scripts/lattina.py → blender/out/modelli) o con Meshy per il sito: meno triangoli, trame WebP fino a 2048 px, compressione meshopt.
// Metti i .glb in Materiali/meshy/ con il nome della voce (es. coca-cola-zero-lattina.glb), poi dalla cartella sito:
//   node scripts/glb.mjs            → li scrive in img/3d/modelli/ (stesso nome)
//   node scripts/glb.mjs ../blender/out/modelli   → lo stesso per i modelli fatti con Blender
// e in data/menu.js, sulla voce:  glb: "img/3d/modelli/coca-cola-zero-lattina.glb"
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, textureCompress, meshopt, getBounds } from "@gltf-transform/functions";

const da = path.resolve(process.argv[2] || "../Materiali/meshy");
const a = path.resolve(process.argv[3] || "../img/3d/modelli");
const TRIANGOLI = 40000;   // abbastanza per una lattina liscia, leggero sul telefono
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const file = fs.existsSync(da) ? fs.readdirSync(da).filter((f) => f.toLowerCase().endsWith(".glb")) : [];
if (!file.length) { console.log(`Nessun .glb in ${da}`); process.exit(0); }
fs.mkdirSync(a, { recursive: true });
const triangoli = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
  .reduce((n, p) => n + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute("POSITION").getCount()) / 3, 0);
for (const f of file) {
  const doc = await io.read(path.join(da, f));
  const prima = fs.statSync(path.join(da, f)).size, t0 = triangoli(doc);
  await doc.transform(dedup(), prune(), weld());
  if (t0 > TRIANGOLI) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: TRIANGOLI / t0, error: 0.002 }));
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [2048, 2048], quality: 82 }),
    prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const out = path.join(a, f.toLowerCase().replace(/\s+/g, "-"));
  await io.write(out, doc);
  const b = getBounds(doc.getRoot().listScenes()[0]);
  const alto = (b.max[1] - b.min[1]).toFixed(2), largo = (b.max[0] - b.min[0]).toFixed(2);
  console.log(`${f}: ${(prima / 1e6).toFixed(1)} MB, ${Math.round(t0)} triangoli → ${(fs.statSync(out).size / 1e6).toFixed(2)} MB, ${Math.round(triangoli(doc))} triangoli (alto ${alto}, largo ${largo})`);
}
