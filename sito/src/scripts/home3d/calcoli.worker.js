/* Worker dei calcoli sui pixel del 3D della Home (calcoli.js): legge le foto, le riduce alla misura giusta e
   fa i conti fuori dalla pagina. Se qui manca qualcosa (OffscreenCanvas, createImageBitmap) risponde con un
   errore e pizza3d.js fa gli stessi conti sulla pagina. */
import { calcolaPizza, calcolaStrati, sfocaM, daTrasferire } from "./calcoli.js";

const foto = new Map();   // una foto si scarica e si decodifica una volta sola
const bitmap = (url) => {
  if (!foto.has(url)) foto.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url + " " + r.status); return r.blob(); }).then((b) => createImageBitmap(b)));
  return foto.get(url);
};
const pixel = async (url, N, alta = false) => {
  const b = await bitmap(url), c = new OffscreenCanvas(N, N), g = c.getContext("2d", { willReadFrequently: true });
  if (alta) g.imageSmoothingQuality = "high";
  g.drawImage(b, 0, 0, N, N);
  return g.getImageData(0, 0, N, N).data;
};

self.onmessage = async (e) => {
  const { id, tipo, url, dati } = e.data;
  try {
    if (tipo === "sfoca") { const r = sfocaM(dati.a, dati.M, dati.r); self.postMessage({ id, r }, [r.buffer]); return; }
    if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") throw new Error("niente OffscreenCanvas");
    let r;
    if (tipo === "pizza") r = calcolaPizza(await pixel(url.pizza, 1024), await pixel(url.pizza, 256, true), await pixel(url.pizza, 512));
    else if (tipo === "strati") r = calcolaStrati(await pixel(url.pomodoro, 512), await pixel(url.mozzarella, 512), await pixel(url.condimenti, 512));
    else throw new Error("calcolo sconosciuto " + tipo);
    self.postMessage({ id, r }, daTrasferire(r));
  } catch (err) {
    self.postMessage({ id, errore: String(err && err.message || err) });
  }
};
