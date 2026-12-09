// Rende il video 16:9 con un solo processo (poca RAM). Serve FFmpeg completo installato sul PC:
//   winget install --id Gyan.FFmpeg -e      (poi chiudere e riaprire il terminale)
// L'FFmpeg dentro Remotion è ridotto (manca il filtro "setparams") e qui non basta.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
const presente = spawnSync("where", ["ffmpeg"], { shell: true }).status === 0;
if (!presente) { console.error("\nManca FFmpeg. In PowerShell:  winget install --id Gyan.FFmpeg -e\npoi riapri il terminale e rilancia  npm run render\n"); process.exit(1); }
const r = spawnSync("npx", ["hyperframes", "render", "-o", "out/stagione-16x9.mp4", "--quality", "standard", "--fps", "30", "--workers", "1"], { stdio: "inherit", shell: true });
if (r.status === 0) { fs.mkdirSync("../../img/video", { recursive: true }); fs.copyFileSync("out/stagione-16x9.mp4", "../../img/video/stagione-16x9.mp4"); console.log("copiato in img/video/"); }
process.exit(r.status ?? 1);
