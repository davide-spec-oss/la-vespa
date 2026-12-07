/* =========================================================
   FUOCO – il fuoco vero del forno, animato sulla foto (cinemagraph).

   <figure class="forno-figura" data-fuoco="x1,y1,x2,y2">
     <img src="img/forno/forno-fuoco.jpg" ...>
   </figure>

   data-fuoco = riquadro della bocca del forno nella foto, in frazioni (0–1) di larghezza e altezza.
   Dentro il riquadro, i pixel caldi della foto (fiamme e brace) si muovono: le fiamme salgono e
   ondeggiano, la brace pulsa, qualche scintilla sale; la luce del fuoco tremola sull'acciaio attorno.
   Nessun disegno inventato: si muovono solo i pixel della foto vera.

   Si ferma quando non è a schermo o la scheda è in secondo piano. Senza WebGL resta la foto ferma.
   Gira anche con "riduci movimento" (richiesta del cliente: il fuoco sempre acceso; si muove sul posto). Gira anche col risparmio energetico (html.motion-spento): a 30 fps pesa poco.
   Funziona anche con le foto in object-fit: cover (la copertina della Home quando il video non parte):
   window.Fuoco(elemento) lo accende su un contenitore con data-fuoco e una <img>.
   ========================================================= */
(() => {
  "use strict";
  const figure = [...document.querySelectorAll("[data-fuoco]")];

  const VERT = `
attribute vec2 p;
varying vec2 vv;
void main() { vv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;

  const FRAG = `
precision mediump float;
varying vec2 vv;
uniform vec4 vista;    // dalla tela alla foto: scala xy, spostamento zw (object-fit: cover)
uniform sampler2D foto;
uniform float t;
uniform vec4 area;      // x1, y1, x2, y2
uniform vec2 aspetto;   // larghezza/altezza della foto, per le scintille tonde

float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 q) { return 0.55 * n(q) + 0.3 * n(q * 2.1 + 3.7) + 0.15 * n(q * 4.3 + 8.1); }

// quanto è "fuoco" un colore: rosso/arancio e luminoso
float caldo(vec3 c) {
  float l = max(c.r, max(c.g, c.b));
  return smoothstep(0.32, 0.75, c.r) * smoothstep(0.08, 0.32, c.r - c.b) * smoothstep(0.25, 0.6, l);
}

void main() {
  vec2 uv = vv * vista.xy + vista.zw;
  vec2 a0 = area.xy, a1 = area.zw;
  // riquadro morbido: dentro 1, fuori 0
  vec2 dentro = smoothstep(a0, a0 + 0.04, uv) * (1.0 - smoothstep(a1 - 0.04, a1, uv));
  float box = dentro.x * dentro.y;

  vec3 base = texture2D(foto, uv).rgb;
  float k0 = caldo(base) * box;

  // fiamme: i pixel salgono e ondeggiano (rumore che scorre verso l'alto)
  vec2 q = vec2(uv.x * 26.0, uv.y * 9.0 + t * 2.6);
  float ox = (fbm(q) - 0.5) * 0.010;
  float oy = (fbm(q * 0.8 + 5.0) - 0.5) * 0.012 + 0.004;
  vec2 sp = uv + vec2(ox, oy) * box;
  vec3 mosso = texture2D(foto, sp).rgb;
  float k1 = caldo(mosso) * box;
  vec3 c = mix(base, mosso, max(k0, k1));

  // brace che pulsa: lenta, a chiazze
  float pulsa = 0.82 + 0.36 * fbm(vec2(uv.x * 14.0 - t * 0.35, uv.y * 14.0 + t * 0.2));
  // guizzi delle fiamme: veloci, legati all'altezza
  float guizzo = 0.85 + 0.3 * n(vec2(t * 5.0, uv.y * 6.0 + uv.x * 3.0));
  float k = max(k0, k1);
  float fiamma = smoothstep(0.55, 0.95, max(c.g, c.r * 0.9));   // le parti gialle sono fiamma, le rosse brace
  c *= mix(1.0, mix(pulsa, guizzo, fiamma), k);

  // la luce del fuoco tremola su tutta la foto, più forte vicino alla bocca del forno
  vec2 centro = (a0 + a1) * 0.5;
  float vicino = 1.0 - smoothstep(0.0, 0.75, distance(uv * aspetto, centro * aspetto) / aspetto.x);
  float luce = (n(vec2(t * 3.1, 1.7)) * 0.6 + n(vec2(t * 7.3, 4.2)) * 0.4 - 0.5) * 0.09 * vicino;
  c += c * vec3(1.0, 0.55, 0.25) * luce;

  // scintille: poche, salgono dalla brace e si spengono
  vec3 s = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float vita = fract(t * (0.16 + 0.05 * h(vec2(fi, 2.0))) + h(vec2(fi, 7.0)));
    float x = mix(a0.x + 0.08, a1.x - 0.08, h(vec2(fi, 3.0))) + sin(vita * 6.0 + fi) * 0.012;
    float y = mix(a1.y - 0.08, a0.y + 0.06, vita);
    vec2 d = (uv - vec2(x, y)) * aspetto;
    float r = 0.0022 * (1.0 - vita);
    s += vec3(1.0, 0.62, 0.22) * smoothstep(r, 0.0, length(d)) * (1.0 - vita) * 1.6 * box;
  }
  gl_FragColor = vec4(c + s, 1.0);
}`;

  function avvia(fig) {
    const img = fig.querySelector("img");
    if (!img) return;
    const area = (fig.dataset.fuoco || "0,0,1,1").split(",").map(Number);
    const canvas = document.createElement("canvas");
    canvas.className = "fuoco-tela";
    canvas.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const shader = (tipo, src) => {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("fuoco:", gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uT = gl.getUniformLocation(prog, "t"), uVista = gl.getUniformLocation(prog, "vista");
    gl.uniform4f(gl.getUniformLocation(prog, "area"), area[0], area[1], area[2], area[3]);

    let pronto = false, visibile = false, giro = 0, inizio = performance.now(), ultimo = 0;

    const carica = () => {
      // la texture si fa dalla foto già scaricata (stessa origine): nessuna richiesta in più
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); } catch (e) { return; }
      gl.uniform2f(gl.getUniformLocation(prog, "aspetto"), img.naturalWidth / img.naturalHeight, 1);
      fig.append(canvas);
      dimensiona();
      pronto = true;
      disegna(performance.now());
      requestAnimationFrame(() => fig.classList.add("fuoco-vivo"));
      if (visibile) parti();
    };

    const dimensiona = () => {
      // la tela copre esattamente la foto (la didascalia sotto resta fuori)
      Object.assign(canvas.style, { left: img.offsetLeft + "px", top: img.offsetTop + "px", width: img.offsetWidth + "px", height: img.offsetHeight + "px" });
      const r = img.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(r.width * dpr)), hh = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; gl.viewport(0, 0, w, hh); }
      // con object-fit: cover la foto è ritagliata: la tela deve leggere la stessa parte che si vede
      const st = getComputedStyle(img), W = img.naturalWidth, H = img.naturalHeight, bw = img.offsetWidth, bh = img.offsetHeight;
      if (st.objectFit === "cover" && W && H && bw && bh) {
        const k = Math.max(bw / W, bh / H), dw = W * k, dh = H * k;
        const pos = st.objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
        const ox = (bw - dw) * (pos[0] ?? 0.5), oy = (bh - dh) * (pos[1] ?? 0.5);
        gl.uniform4f(uVista, bw / dw, bh / dh, -ox / dw, -oy / dh);
      } else gl.uniform4f(uVista, 1, 1, 0, 0);
    };

    const disegna = (ora) => {
      gl.uniform1f(uT, ((ora - inizio) / 1000) % 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // 30 fotogrammi al secondo bastano per il fuoco e pesano la metà
    const ciclo = (ora) => {
      giro = 0;
      if (!visibile || !pronto || spento()) return;
      if (ora - ultimo >= 32) { ultimo = ora; disegna(ora); }
      giro = requestAnimationFrame(ciclo);
    };
    const parti = () => { if (!giro && pronto && !spento()) giro = requestAnimationFrame(ciclo); };
    const spento = () => document.hidden;

    new IntersectionObserver((voci) => {
      visibile = voci[0].isIntersecting;
      if (visibile) parti();
    }, { rootMargin: "100px" }).observe(fig);
    new ResizeObserver(() => { if (pronto) { dimensiona(); disegna(performance.now()); } }).observe(fig);
    document.addEventListener("visibilitychange", parti);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); pronto = false; fig.classList.remove("fuoco-vivo"); });

    if (img.complete && img.naturalWidth) carica();
    else img.addEventListener("load", carica, { once: true });
  }

  const accesi = new WeakSet();
  const accendi = (el) => { if (el && !accesi.has(el)) { accesi.add(el); avvia(el); } };
  window.Fuoco = accendi;   // js/home.js: sulla foto di copertina, se il video non può partire
  const via = () => figure.forEach(accendi);
  // dopo il caricamento della pagina: il fuoco non deve rubare tempo alle cose sopra la piega
  if (document.readyState === "complete") via(); else addEventListener("load", via, { once: true });
})();
