// Copia foto e caratteri del sito attuale (../img, ../font) in public/: una sola fonte, nessun doppione in git.
import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
for (const d of ["img", "font"]) {
  const da = resolve("..", d), a = resolve("public", d);
  if (existsSync(da)) cpSync(da, a, { recursive: true, force: true });
}
console.log("risorse: img e font copiate in public/");
