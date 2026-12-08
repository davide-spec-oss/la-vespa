// Dopo la build: ogni <img> con una foto JPG/PNG che ha accanto le versioni .avif e .webp diventa
//   <picture><source type="image/avif"…><source type="image/webp"…><img…></picture>
// così il telefono scarica la versione più leggera (AVIF circa metà del JPG). Le pagine non vanno toccate a mano.
// picture ha display: contents (globale.css): l'impaginazione resta identica.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

export function picture(dist, base = "/") {
  const pre = base.replace(/\/?$/, "/");
  const file = (u) => join(dist, decodeURIComponent(u.split(/[?#]/)[0]).replace(pre, "/").replace(/^\//, ""));
  const leggera = (u, fmt) => u.replace(/\.(jpe?g|png)(?=$|[?#])/i, `.${fmt}`);
  const haTutte = (urls) => urls.length && urls.every((u) => /\.(jpe?g|png)(?:$|[?#])/i.test(u) && existsSync(file(leggera(u, "avif"))) && existsSync(file(leggera(u, "webp"))));
  let n = 0;
  for (const nome of readdirSync(dist).filter((f) => f.endsWith(".html"))) {
    const p = join(dist, nome);
    const html = readFileSync(p, "utf8");
    const nuovo = html.replace(/(<picture\b[\s\S]*?<\/picture>)|<img\b[^>]*>/gi, (tag, giaPicture) => {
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
    if (nuovo !== html) writeFileSync(p, nuovo);
  }
  return n;
}
