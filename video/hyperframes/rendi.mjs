// Rende il video 16:9 con un solo processo (poca RAM). Serve FFmpeg completo installato sul PC:
//   winget install --id Gyan.FFmpeg -e      (poi chiudere e riaprire il terminale)
// L'FFmpeg dentro Remotion è ridotto (manca il filtro "setparams") e qui non basta.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
// se il terminale è stato aperto prima dell'installazione, FFmpeg non è ancora nel PATH: lo cerco dove lo mette winget
const env = { ...process.env };
let presente = spawnSync("where", ["ffmpeg"], { shell: true }).status === 0;
const pacchetti = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
if (!presente && fs.existsSync(pacchetti)) {
  for (const p of fs.readdirSync(pacchetti).filter((d) => d.startsWith("Gyan.FFmpeg"))) {
    for (const sotto of fs.readdirSync(path.join(pacchetti, p))) {
      const bin = path.join(pacchetti, p, sotto, "bin");
      if (fs.existsSync(path.join(bin, "ffmpeg.exe"))) {
        env.HYPERFRAMES_FFMPEG_PATH = path.join(bin, "ffmpeg.exe"); env.HYPERFRAMES_FFPROBE_PATH = path.join(bin, "ffprobe.exe");
        const k = Object.keys(env).find((x) => x.toUpperCase() === "PATH") || "PATH"; env[k] = bin + path.delimiter + env[k];
        presente = true;
      }
    }
  }
}
if (!presente) { console.error("\nManca FFmpeg. In PowerShell:  winget install --id Gyan.FFmpeg -e\npoi riapri il terminale e rilancia  npm run render\n"); process.exit(1); }
const r = spawnSync("npx", ["hyperframes", "render", "-o", "out/stagione-16x9.mp4", "--quality", "standard", "--fps", "30", "--workers", "1"], { stdio: "inherit", shell: true, env });
if (r.status === 0) {
  // per il sito: H.264 più leggero, senza audio, con l'indice all'inizio (parte subito) + una locandina 16:9
  const ff = env.HYPERFRAMES_FFMPEG_PATH || "ffmpeg";
  fs.mkdirSync("../../img/video", { recursive: true });
  const a = spawnSync(`"${ff}"`, ["-y", "-loglevel", "error", "-i", "out/stagione-16x9.mp4", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "27",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "../../img/video/stagione-16x9.mp4"], { stdio: "inherit", shell: true, env });
  const b = spawnSync(`"${ff}"`, ["-y", "-loglevel", "error", "-ss", "4", "-i", "out/stagione-16x9.mp4", "-frames:v", "1", "-q:v", "4",
    "../../img/video/stagione-16x9.jpg"], { stdio: "inherit", shell: true, env });
  console.log(a.status === 0 && b.status === 0 ? "video e locandina in img/video/" : "compressione non riuscita");
}
process.exit(r.status ?? 1);
