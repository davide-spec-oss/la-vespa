// Le foto vere degli strati della pizza (fatte in pizzeria l'11/12/2026: impasto steso, pomodoro, mozzarella, würstel)
// raddrizzate e messe tutte nella stessa inquadratura di img/3d/pizza.jpg: vista dall'alto, la pizza al centro,
// il bordo dell'impasto a 0,478 del lato (il bordo del disco 3D). Le usa la scena "Strato per strato" della Home (scripts/home3d/pizza3d.js).
// Le foto sono state fatte un po' di sbieco: il disco appare come un'ellisse. L'ellisse di ogni foto è misurata a occhio
// (disegnata sopra la foto e corretta finché segue il bordo dell'impasto): sul granito puntinato una ricerca automatica
// del bordo sbagliava. Poi la riporto a cerchio; la prospettiva (il lato lontano un po' più piccolo) resta.
// Uso: node scripts/strati-foto.mjs [cartella delle foto]   → ../img/3d/strati/*.jpg (1024×1024)
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const cartella = process.argv[2] || "../Materiali/drive-2026-12-12";
const uscita = "../img/3d/strati";
// ellisse del bordo, misurata sulla foto ridotta a 256 px di larghezza: centro x, y, semiassi, rotazione in gradi
const STRATI = {
  impasto:    { file: "1797110704608.jpg", e: [117.5, 220, 92.5, 67.5, 3] },   // pasta stesa sul banco
  pomodoro:   { file: "1797110704539.jpg", e: [125, 234, 111, 80, 0] },        // pomodoro steso a spirale
  mozzarella: { file: "1797110704503.jpg", e: [124, 222, 120, 96, -2] },       // mozzarella sul pomodoro
  condimenti: { file: "1797110704466.jpg", e: [127, 203.5, 117, 97.5, -2] }    // würstel sopra
};
const N = 1024, BORDO = 0.478 * N;   // raggio del bordo dell'impasto: coincide col bordo del disco 3D (0,5 · 0,97 · 0,985)
fs.mkdirSync(uscita, { recursive: true });

for (const [nome, { file, e }] of Object.entries(STRATI)) {
  const src = path.join(cartella, file);
  const { data, info } = await sharp(src).rotate().resize({ width: 1536 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, s = W / 256;
  const [cx, cy, A, B, gradi] = e, ang = gradi * Math.PI / 180;
  const CX = cx * s, CY = cy * s, a1 = A * s, a2 = B * s;
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
  // ricampiono: punto dell'uscita → cerchio unitario → ellisse nella foto (bilineare)
  const out = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5 - N / 2) / BORDO, py = (y + 0.5 - N / 2) / BORDO;
    let X = CX + px * a1 * ux + py * a2 * vx - 0.5, Y = CY + px * a1 * uy + py * a2 * vy - 0.5;
    X = Math.min(W - 1.001, Math.max(0, X)); Y = Math.min(H - 1.001, Math.max(0, Y));
    const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, o = (y * N + x) * 3;
    for (let c = 0; c < 3; c++) {
      const p = (yy, xx) => data[(yy * W + xx) * 3 + c];
      out[o + c] = (p(y0, x0) * (1 - fx) + p(y0, x0 + 1) * fx) * (1 - fy) + (p(y0 + 1, x0) * (1 - fx) + p(y0 + 1, x0 + 1) * fx) * fy;
    }
  }
  // la scena legge pomodoro, mozzarella e condimenti a 512 px (maschere e colori): basta poco più; l'impasto è la trama del disco
  const lato = nome === "impasto" ? N : 640;
  await sharp(out, { raw: { width: N, height: N, channels: 3 } }).resize(lato, lato, { kernel: "lanczos3" })
    .jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(uscita, `${nome}.jpg`));
}
