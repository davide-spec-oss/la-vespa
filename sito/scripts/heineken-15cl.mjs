/* Heineken da 15 cl: la bottiglia piccola ricavata dalla 33 cl (stesse etichette, stesso tappo a corona).
   Misure prese sulle foto vere (Materiali/birre-3d/heineken-33cl/16…22 = 15 cl, 23 e 29 = 33 cl), usando come metro
   il tappo, che è uguale sulle due bottiglie:
     altezza 15 cl ≈ 0,78 della 33 cl; pancia ≈ 0,86 più stretta; il collo è un po' più corto in proporzione;
     la birra arriva a circa 4/10 del collo (sulla 33 cl a metà).
   La pancia si rimpicciolisce tutta insieme (etichette comprese: restano in proporzione), il collo si accorcia e si
   stringe verso la spalla, la bocca e il tappo restano uguali. Le trame delle etichette sono quelle della 33 cl,
   senza la scritta "33 cl" del retro.
   Esce blender/out/birre-dati/heineken-15cl.json e la copia della trama in blender/out/birre-trame/heineken-15cl.*

   Uso (dalla cartella sito, dopo birre-sagome.mjs ed etichette-birre.mjs):  node scripts/heineken-15cl.mjs */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DATI = path.resolve("../blender/out/birre-dati");
const TRAME = path.resolve("../blender/out/birre-trame");
const s = JSON.parse(fs.readFileSync(path.join(DATI, "heineken-33cl.json"), "utf8"));

const H = s.altezza;              // 33 cl
const ALTO = 0.78;                // altezza della 15 cl rispetto alla 33 cl
const LARGO = 0.86;               // raggio della pancia
const BASSO = 0.81;               // altezza della pancia (dal fondo alla fine della spalla)
const SPALLA = 0.125;             // sulla 33 cl la spalla finisce qui (m dal fondo)
const BOCCA = 0.208;              // da qui in su (anello sotto il tappo, tappo) non cambia nulla, si abbassa soltanto

const H2 = +(H * ALTO).toFixed(5);
const giu = H - H2;
const spalla2 = SPALLA * BASSO, bocca2 = BOCCA - giu;
const raggio = (z) => {           // raggio della 33 cl alla quota z (interpolato)
  const p = s.profilo;
  for (let i = 1; i < p.length; i++) if (p[i][1] >= z) {
    const [r0, z0] = p[i - 1], [r1, z1] = p[i];
    return r0 + (r1 - r0) * (z - z0) / (z1 - z0 || 1);
  }
  return p[p.length - 1][0];
};
const rS = raggio(SPALLA), rB = raggio(BOCCA);
const k = (rS * LARGO - rB) / (rS - rB);       // il collo si stringe di più verso la spalla, niente sotto la bocca

function mappa([r, z]) {
  if (z <= SPALLA) return [r * LARGO, z * BASSO];
  if (z >= BOCCA) return [r, z - giu];
  return [r > rB ? rB + (r - rB) * k : r, spalla2 + (z - SPALLA) * (bocca2 - spalla2) / (BOCCA - SPALLA)];
}
const quota = (z) => mappa([raggio(z), z])[1];
const tondo = (v) => +v.toFixed(5);

const out = {
  ...s,
  id: "heineken-15cl",
  altezza: H2,
  nota: "ricavata dalla 33 cl con sito/scripts/heineken-15cl.mjs (misure dalle foto vere)",
  profilo: s.profilo.map(mappa).map(([r, z]) => [tondo(r), tondo(z)]),
  tappo: { basso: tondo(s.tappo.basso - giu), alto: H2, raggio: s.tappo.raggio },
  livello: tondo(spalla2 + 0.4 * (H2 - spalla2)),
  etichette: Object.fromEntries(Object.entries(s.etichette).map(([n, q]) => [n, q && q.map((z) => tondo(quota(z)))]))
};
delete out.px;
delete out.metriPerPixel;
fs.writeFileSync(path.join(DATI, "heineken-15cl.json"), JSON.stringify(out, null, 1));

const t = JSON.parse(fs.readFileSync(path.join(TRAME, "heineken-33cl.json"), "utf8"));
fs.writeFileSync(path.join(TRAME, "heineken-15cl.json"), JSON.stringify({ ...t, id: "heineken-15cl" }));
// sul retro della 33 cl c'è scritto "33 cl ℮": sulla piccola sarebbe falso, quel pezzo di inchiostro si toglie
// (resta "BIRRA Alc. 5% vol.", come sulla bottiglia vera)
const { data, info } = await sharp(path.join(TRAME, "heineken-33cl.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let y = 424; y <= 470; y++) for (let x = 754; x <= 860; x++) data[(y * info.width + x) * 4 + 3] = 0;
await sharp(data, { raw: info }).png().toFile(path.join(TRAME, "heineken-15cl.png"));

const mm = (v) => (v * 1000).toFixed(0);
console.log(`heineken-15cl: alta ${mm(H2)} mm, pancia ${mm(2 * rS * LARGO)} mm, spalla a ${mm(spalla2)} mm, ` +
  `birra fino a ${mm(out.livello)} mm, etichette ${JSON.stringify(out.etichette)}`);
