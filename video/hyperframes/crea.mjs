// Scrive index.html (composizione HyperFrames 16:9 per il computer) dai dati e dalle foto vere preparati da ../dati.mjs
import fs from "node:fs";
const d = JSON.parse(fs.readFileSync("assets/dati.json", "utf8"));
const W = 1280, H = 720, APRE = 1.7, FOTO = 2.2, INC = 0.4, CHIUDE = 2.6;
const tot = +(APRE + d.foto.length * (FOTO - INC) + INC + CHIUDE).toFixed(2);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const foto = d.foto.map((f, i) => {
  const da = +(APRE + i * (FOTO - INC)).toFixed(2);
  return `<div id="f${i}" class="clip scena" data-start="${da}" data-duration="${FOTO}" data-track-index="1">
        <img src="assets/${f.file}" alt="" /><div class="velo"></div>
        <div class="dida"><span>${String(i + 1).padStart(2, "0")} · di stagione</span><p>${esc(f.testo)}</p></div></div>`;
}).join("\n      ");
const anim = d.foto.map((f, i) => {
  const da = +(APRE + i * (FOTO - INC)).toFixed(2);
  return `tl.fromTo("#f${i}", { opacity: 0 }, { opacity: 1, duration: ${INC}, ease: "none" }, ${da})
        .fromTo("#f${i} img", { scale: 1.14, xPercent: ${i % 2 ? -2 : 2} }, { scale: 1.02, xPercent: 0, duration: ${FOTO}, ease: "power1.out" }, ${da})
        .from("#f${i} .dida", { y: 30, opacity: 0, duration: 0.6, ease: "power3.out" }, ${da + 0.35});`;
}).join("\n      ");
const fine = +(tot - CHIUDE).toFixed(2);
fs.writeFileSync("index.html", `<!doctype html>
<html lang="it">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="assets/gsap.min.js"></script>
    <style>
      @font-face { font-family: Fraunces; font-style: italic; src: url(assets/font/fraunces-corsivo-latin.woff2) format("woff2"); }
      @font-face { font-family: Archivo; src: url(assets/font/archivo-latin.woff2) format("woff2"); }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #0b0907; color: #f2ece1; }
      #root { position: relative; width: 100%; height: 100%; }
      .scena { position: absolute; inset: 0; overflow: hidden; }
      .scena img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .velo { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(11,9,7,.9) 0%, rgba(11,9,7,.55) 38%, transparent 70%); }
      .titolo, .dida { position: absolute; left: 72px; bottom: 90px; max-width: 560px; }
      .titolo small, .dida span { display: block; font: 20px Archivo; letter-spacing: .08em; color: #ff7a2e; margin-bottom: 14px; }
      .titolo h1 { font: italic 400 112px/1 Fraunces; }
      .dida p { font: italic 400 48px/1.08 Fraunces; }
      #chiude { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: #0b0907; }
      #chiude img { width: 120px; margin-bottom: 26px; }
      #chiude h2 { font: italic 400 84px/1.02 Fraunces; }
      #chiude h2 em { color: #ff7a2e; }
      #tel { margin-top: 34px; padding: 18px 42px; border-radius: 999px; background: #8cc63e; color: #10140a; font: 700 40px Archivo; }
      #dove { margin-top: 22px; font: 20px Archivo; color: #8f877b; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="stagione" data-start="0" data-duration="${tot}" data-width="${W}" data-height="${H}" data-fps="30">
      <div id="apre" class="clip scena" data-start="0" data-duration="${APRE + INC}" data-track-index="0">
        <img src="assets/forno.jpg" alt="" /><div class="velo"></div>
        <div class="titolo"><small>${esc(d.nome)}</small><h1>Di stagione</h1></div>
      </div>
      ${foto}
      <div id="chiude" class="clip" data-start="${fine}" data-duration="${CHIUDE}" data-track-index="2">
        <img src="assets/mascotte.png" alt="" />
        <h2>Hai scelto? <em>Chiama.</em></h2>
        <div id="tel">${esc(d.telefono)}</div>
        <div id="dove">${esc(d.indirizzo)}</div>
      </div>
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#apre img", { scale: 1.2, opacity: 0.4 }, { scale: 1.05, opacity: 0.6, duration: ${APRE + INC}, ease: "power1.out" }, 0)
        .from("#apre small", { y: 24, opacity: 0, duration: 0.6, ease: "power3.out" }, 0.15)
        .from("#apre h1", { y: 40, opacity: 0, duration: 0.8, ease: "power3.out" }, 0.3);
      ${anim}
      tl.fromTo("#chiude", { opacity: 0 }, { opacity: 1, duration: ${INC}, ease: "none" }, ${fine})
        .from("#chiude img", { y: 30, opacity: 0, duration: 0.6, ease: "back.out(2)" }, ${fine + 0.15})
        .from("#chiude h2", { y: 40, opacity: 0, duration: 0.7, ease: "power3.out" }, ${fine + 0.3})
        .from("#tel", { scale: 0.4, opacity: 0, duration: 0.7, ease: "back.out(2.2)" }, ${fine + 0.7})
        .from("#dove", { opacity: 0, duration: 0.5 }, ${fine + 1});
      window.__timelines["stagione"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`);
console.log("index.html: " + tot + " s");
