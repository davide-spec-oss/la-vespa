// Dopo la build: ogni <img> con una foto JPG/PNG che ha accanto le versioni .avif e .webp diventa
//   <picture><source type="image/avif"…><source type="image/webp"…><img…></picture>
// così il telefono scarica la versione più leggera (AVIF circa metà del JPG). Le pagine non vanno toccate a mano.
// picture ha display: contents (globale.css): l'impaginazione resta identica.
// Poi, per le foto JPG con loading="lazy": il loro colore medio (sharp) va come background-color sul contenitore
// (il <div>/<figure> che le avvolge), così prima che arrivino si vede il loro colore e non un riquadro grigio;
// la foto entra poi in dissolvenza (globale.css + movimento.ts). Le foto di riserva del 3D (.riserva) restano fuori.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

// sharp arriva con Astro; se mancasse, niente colori (le foto restano come sono)
let sharp = null;
try { sharp = (await import("sharp")).default; } catch { /* niente colori */ }

const CONTENITORE_FOTO = /(<(?:div|figure)\b(?:[^>"']|"[^"]*"|'[^']*')*>)((?:<picture>(?:<source\b[^>]*>)*)?)(<img\b[^>]*>)/gi;

export async function picture(dist, base = "/") {
  const pre = base.replace(/\/?$/, "/");
  const file = (u) => join(dist, decodeURIComponent(u.split(/[?#]/)[0]).replace(pre, "/").replace(/^\//, ""));
  const leggera = (u, fmt) => u.replace(/\.(jpe?g|png)(?=$|[?#])/i, `.${fmt}`);
  const haTutte = (urls) => urls.length && urls.every((u) => /\.(jpe?g|png)(?:$|[?#])/i.test(u) && existsSync(file(leggera(u, "avif"))) && existsSync(file(leggera(u, "webp"))));
  let n = 0;
  for (const nome of readdirSync(dist).filter((f) => f.endsWith(".html"))) {
    const p = join(dist, nome);
    const html = readFileSync(p, "utf8");
    const conPicture = html.replace(/(<picture\b[\s\S]*?<\/picture>)|<img\b[^>]*>/gi, (tag, giaPicture) => {
      if (giaPicture) return tag;
      const attr = (k) => (tag.match(new RegExp(`\\s${k}="([^"]*)"`, "i")) || [])[1];
      const src = attr("src"), srcset = attr("srcset"), sizes = attr("sizes");
      if (!src) return tag;
      const voci = srcset ? srcset.split(",").map((s) => s.trim()).filter(Boolean) : [src];
      const urls = voci.map((v) => v.split(/\s+/)[0]);
      if (!haTutte(urls)) return tag;
      const set = (fmt) => voci.map((v) => { const [u, ...d] = v.split(/\s+/); return [leggera(u, fmt), ...d].join(" "); }).join(", ");
      const sz = sizes ? ` sizes="${sizes}"` : "";
      n++;
      return `<picture><source type="image/avif" srcset="${set("avif")}"${sz}><source type="image/webp" srcset="${set("webp")}"${sz}>${tag}</picture>`;
    });
    const nuovo = conPicture.replace(/<link\b[^>]*\brel="preload"[^>]*\bas="image"[^>]*>/gi, (tag) => {
      // la foto di apertura precaricata: se è diventata <picture>, il preload del JPG la farebbe scaricare due volte
      // (il telefono poi usa l'AVIF). Si precarica l'AVIF; i browser senza AVIF ignorano il preload (type).
      if (/\stype="/i.test(tag)) return tag;
      const attr = (k) => (tag.match(new RegExp(`\\s${k}="([^"]*)"`, "i")) || [])[1];
      const href = attr("href"), iset = attr("imagesrcset");
      // solo se quella foto è davvero in un <picture> della pagina (i poster dei video, per esempio, restano JPG)
      if (!href || !conPicture.includes(`<source type="image/avif" srcset="${leggera(href, "avif")}`) &&
        !conPicture.includes(` ${leggera(href, "avif")} `) && !conPicture.includes(`, ${leggera(href, "avif")} `)) return tag;
      const voci = iset ? iset.split(",").map((s) => s.trim()).filter(Boolean) : [];
      if (!haTutte([href, ...voci.map((v) => v.split(/\s+/)[0])])) return tag;
      let t = tag.replace(/\shref="[^"]*"/i, ` href="${leggera(href, "avif")}"`);
      if (iset) t = t.replace(/\simagesrcset="[^"]*"/i, ` imagesrcset="${voci.map((v) => { const [u, ...d] = v.split(/\s+/); return [leggera(u, "avif"), ...d].join(" "); }).join(", ")}"`);
      return t.replace(/^<link\b/i, '<link type="image/avif"');
    });
    const colorato = await coloriMedi(nuovo, file);
    if (colorato !== html) writeFileSync(p, colorato);
  }
  return n;
}

/* colore medio di ogni foto, una volta sola per file */
const colori = new Map();
async function colore(percorso) {
  if (!colori.has(percorso)) {
    colori.set(percorso, (async () => {
      try {
        const { channels } = await sharp(percorso).stats();
        return "#" + channels.slice(0, 3).map((c) => Math.round(c.mean).toString(16).padStart(2, "0")).join("");
      } catch { return null; }
    })());
  }
  return colori.get(percorso);
}

async function coloriMedi(html, file) {
  if (!sharp) return html;
  const trovati = [];
  for (const m of html.matchAll(CONTENITORE_FOTO)) {
    const img = m[3];
    const src = (img.match(/\ssrc="([^"]*)"/i) || [])[1];
    if (!src || !/\sloading="lazy"/i.test(img) || /\sclass="[^"]*\briserva\b/i.test(img) || !/\.jpe?g(?:$|[?#])/i.test(src)) continue;
    const p = file(src);
    if (existsSync(p)) trovati.push([m.index, m[1], await colore(p)]);
  }
  // dal fondo, così gli indici restano giusti
  for (const [i, apre, c] of trovati.reverse()) {
    if (!c) continue;
    const nuovo = /\sstyle="/i.test(apre) ? apre.replace(/\sstyle="/i, ` style="background-color:${c};`) : apre.replace(/>$/, ` style="background-color:${c}">`);
    html = html.slice(0, i) + nuovo + html.slice(i + apre.length);
  }
  return html;
}
