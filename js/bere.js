/* =========================================================
   Pagina Menu: "Da bere", bibite e birre da data/menu.js (bibite, birre).
   I disegni sono SVG fatti qui (niente foto, niente loghi): lattina, bottiglia da 1 litro,
   bottiglia di birra. Il corpo è ombreggiato come un cilindro e l'etichetta scorre dentro
   la sagoma: così sembrano girare su se stesse, in 3D.
   Tecnica da "Skincare Product Shelf" di Aakash Mehra su 21st.dev, riscritta senza React.
   - Bibite: uno scaffale. Girano una volta quando arrivano a schermo, e a ogni tocco.
   - Birre: una giostra che si scorre col dito (scroll-snap, nativo). Scorrendo, ogni bottiglia
     ruota (etichetta + rotateY) e la luce sul fondo prende la "tinta" della birra davanti.
     Frecce, puntini e contatore; un tocco sulla bottiglia la fa girare.
   - Voci con confermare: true → solo in anteprima (INFO.anteprima), con "da confermare".
   - Movimento: con "riduci movimento" restano lo scorrimento e i giri al tocco;
     con html.motion-spento (risparmio energetico) niente giri automatici né bollicine.
   Usa window.Vespa (js/main.js), che deve essere caricato prima.
   ========================================================= */
(function () {
  const V = window.Vespa;
  if (!V) return;
  const { I, M, $, $$, esc, euro, icon } = V;
  const sezione = $("[data-bere]");
  if (!sezione) return;

  const vedi = (x) => !!I.anteprima || !x.confermare;
  const bibite = (M.bibite || []).filter(vedi);
  const birre = (M.birre || []).filter(vedi);
  if (!bibite.length && !birre.length) {
    sezione.hidden = true;
    $$("[data-bere-link]").forEach((a) => (a.hidden = true));
    return;
  }

  /* ---------- Colori ---------- */
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, k = 1, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(255, Math.max(0, v * k)))).join(",")},${a})`;
  const BIANCO = [255, 255, 255];
  const ALLU = [206, 209, 212];
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

  /* ---------- Sagome (viewBox 200 x 300, tutto appoggia su y = 286) ---------- */
  const rr = (x, y, w, h, r) =>
    `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  // zigrinatura dei tappi: righe verticali sottili
  const righe = (x, y, w, h, passo) => Array.from({ length: Math.floor(w / passo) }, (_, i) =>
    `<line x1="${x + 1 + i * passo}" y1="${y + 1}" x2="${x + 1 + i * passo}" y2="${y + h - 1}" stroke="#000" stroke-opacity="${i % 2 ? 0.16 : 0.07}" stroke-width="0.9"/>`).join("");

  const FORME = {
    lattina: {
      corpo: "M60 128Q60 122 66 121H134Q140 122 140 128L146 142V272Q146 284 134 286H66Q54 284 54 272V142Z",
      box: { x: 54, y: 121, w: 92, h: 165 },
      stampa: { x: 54, y: 148, w: 92, h: 116 },
      metallo: true,
      tappo: (id) => `<path d="${rr(62, 115, 76, 9, 4)}" fill="url(#${id}-allu)"/>
        <path d="M66 116.4H134" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>
        <path d="M64 123.6H136" stroke="#000" stroke-opacity=".3" stroke-width="1"/>`
    },
    bottiglia: {
      corpo: "M89 46H111V60Q111 72 123 84Q142 102 142 122V160Q142 172 137 183Q132 196 137 209Q142 221 142 234V272Q142 286 128 286H72Q58 286 58 272V234Q58 221 63 209Q68 196 63 183Q58 172 58 160V122Q58 102 77 84Q89 72 89 60Z",
      box: { x: 58, y: 46, w: 84, h: 240 },
      stampa: { x: 58, y: 120, w: 84, h: 46, carta: true },
      vetro: true, livello: 72,
      tappo: (id) => `<path d="${rr(86, 25, 28, 23, 3)}" fill="url(#${id}-tappo)"/>${righe(86, 29, 28, 18, 2.2)}
        <path d="${rr(86, 25, 28, 23, 3)}" fill="url(#${id}-tappov)"/>
        <rect x="83" y="47" width="34" height="4" rx="1.5" fill="url(#${id}-tappo)"/>`
    },
    birra: {
      corpo: "M89 24H111V86Q111 104 123 117Q135 130 135 148V274Q135 286 123 286H77Q65 286 65 274V148Q65 130 77 117Q89 104 89 86Z",
      box: { x: 65, y: 24, w: 70, h: 262 },
      stampa: { x: 65, y: 168, w: 70, h: 86, carta: true },
      vetro: true, livello: 58, collo: { y: 60, h: 22 },
      tappo: (id) => `<path d="${rr(86, 12, 28, 13, 2)}" fill="url(#${id}-tappo)"/>${righe(86, 15, 28, 10, 2.4)}
        <path d="${rr(86, 12, 28, 13, 2)}" fill="url(#${id}-tappov)"/>`
    }
  };

  // due righe se il nome è lungo ("Coca-Cola Zero" → "Coca-Cola" / "Zero")
  const righeNome = (s) => {
    s = String(s);
    if (s.length <= 9 || s.indexOf(" ") < 0) return [s];
    const i = s.lastIndexOf(" ");
    return [s.slice(0, i), s.slice(i + 1)];
  };
  // "Lattina 33 cl" → "33 cl", "Bottiglia da 1 litro" → "1 litro"
  const misura = (f) => { const m = String(f || "").match(/(\d+(?:[.,]\d+)?\s*(?:cl|litri|litro|l))\b/i); return m ? m[1] : ""; };
  const gradi = (g) => (g === null || g === undefined || g === "" ? "" : String(g).replace(".", ",") + "%");

  // la stampa (etichetta o grafica della lattina), disegnata due volte per il giro continuo
  function stampa(d, f, dx) {
    const P = f.stampa, cx = P.x + P.w / 2, ink = d.scritta || "#1C1A17";
    const serif = 'font-family="Fraunces, Georgia, serif"', sans = 'font-family="Archivo, Arial, sans-serif"';
    let s = "";
    if (f.metallo) {
      const n = righeNome(d.nome), lungo = Math.max(...n.map((x) => x.length));
      const fs = Math.min(19, (P.w * 1.18) / lungo);
      s += `<rect x="${P.x}" y="${P.y + 2}" width="${P.w}" height="1.2" fill="${ink}" opacity=".55"/>`;
      n.forEach((r, i) => {
        s += `<text x="${cx}" y="${P.y + P.h * 0.42 + i * fs * 1.02}" ${serif} font-style="italic" font-weight="600" font-size="${fs.toFixed(2)}" fill="${ink}" text-anchor="middle" letter-spacing="-.3">${esc(r)}</text>`;
      });
      if (d.sotto) s += `<text x="${cx}" y="${P.y + P.h * 0.42 + n.length * fs * 1.02 + 4}" ${sans} font-weight="600" font-size="5.6" fill="${ink}" opacity=".85" text-anchor="middle">${esc(d.sotto)}</text>`;
      s += `<text x="${cx}" y="${P.y + P.h - 8}" ${sans} font-size="5.4" fill="${ink}" opacity=".8" text-anchor="middle">${esc(misura(d.formato))}</text>`;
      s += `<rect x="${P.x}" y="${P.y + P.h - 3}" width="${P.w}" height="1.2" fill="${ink}" opacity=".55"/>`;
    } else if (d.forma === "bottiglia") {
      const fs = Math.min(13, (P.w * 1.1) / String(d.nome).length);
      s += `<rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" fill="${d.etichetta || "#fff"}"/>`;
      s += `<text x="${cx}" y="${P.y + P.h * 0.56}" ${serif} font-style="italic" font-weight="600" font-size="${fs.toFixed(2)}" fill="${ink}" text-anchor="middle">${esc(d.nome)}</text>`;
      s += `<text x="${cx}" y="${P.y + P.h * 0.84}" ${sans} font-size="5" fill="${ink}" opacity=".85" text-anchor="middle">${esc(misura(d.formato))}</text>`;
    } else {
      const n = righeNome(d.nome), lungo = Math.max(...n.map((x) => x.length));
      const fs = Math.min(16, (P.w * 1.05) / lungo);
      const alto = P.y + P.h * (n.length > 1 ? 0.44 : 0.54);
      s += `<rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" fill="${d.etichetta || "#F1E4C3"}"/>`;
      s += `<rect x="${P.x + 4}" y="${P.y + 4}" width="${P.w - 8}" height="${P.h - 8}" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width=".7"/>`;
      s += `<text x="${cx}" y="${P.y + P.h * 0.22}" ${sans} font-weight="600" font-size="5.2" letter-spacing="1.2" fill="${ink}" text-anchor="middle">${esc((d.marca || "Birra").toUpperCase())}</text>`;
      n.forEach((r, i) => {
        s += `<text x="${cx}" y="${alto + i * fs}" ${serif} font-style="italic" font-weight="600" font-size="${fs.toFixed(2)}" fill="${ink}" text-anchor="middle">${esc(r)}</text>`;
      });
      s += `<path d="M${cx - 9} ${P.y + P.h * 0.7}H${cx + 9}" stroke="${ink}" stroke-opacity=".6" stroke-width=".7"/>`;
      s += `<text x="${cx}" y="${P.y + P.h * 0.84}" ${sans} font-size="5" fill="${ink}" opacity=".85" text-anchor="middle">${esc([misura(d.formato), gradi(d.gradi)].filter(Boolean).join(" · "))}</text>`;
    }
    return `<g transform="translate(${dx} 0)">${s}</g>`;
  }

  // numeri "a caso" ma sempre uguali: le gocce di condensa non cambiano a ogni visita
  const caso = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* Il disegno completo. Ritorna l'SVG; il gruppo .giro ha data-periodo per farlo girare. */
  let conta = 0;
  function disegno(d, viewBox) {
    const f = FORME[d.forma] || FORME.birra;
    const id = "bv" + ++conta;
    const c = rgb(d.vetro || d.corpo || "#888888");
    const k = rgb(d.tappo || "#B9B9B9");
    const liq = rgb(d.liquido || "#E0A53A");
    const chiaro = lum(c) > 200;
    const a = f.vetro ? (chiaro ? 0.3 : 0.86) : 1;
    const luce = f.metallo ? 0.34 : 0.16;
    const B = f.box, P = f.stampa;
    const periodo = P.w * 2.6;
    const cilindro = (col, al) => `
      <stop offset="0" stop-color="${css(col, 0.42, al)}"/><stop offset=".06" stop-color="${css(col, 0.64, al)}"/>
      <stop offset=".1" stop-color="${css(col, 0.92, al)}"/><stop offset=".16" stop-color="${css(mix(col, BIANCO, luce), 1, al)}"/>
      <stop offset=".36" stop-color="${css(col, 1.02, al)}"/><stop offset=".55" stop-color="${css(col, 0.93, al)}"/>
      <stop offset=".76" stop-color="${css(col, 0.78, al)}"/><stop offset=".9" stop-color="${css(col, 0.6, al)}"/>
      <stop offset=".95" stop-color="${css(mix(col, BIANCO, 0.14), 0.9, al)}"/><stop offset="1" stop-color="${css(col, 0.5, al)}"/>`;
    // gocce di condensa: è roba fresca di frigo
    let gocce = "";
    for (let i = 0; i < 16; i++) {
      const gx = B.x + 6 + caso(i + conta * 0.13) * (B.w - 12);
      const gy = B.y + 22 + caso(i + 40 + conta * 0.29) * (B.h - 34);
      const r = 0.7 + caso(i + 90) * 1.4;
      gocce += `<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity=".22"/><circle cx="${(gx - r * 0.3).toFixed(1)}" cy="${(gy - r * 0.35).toFixed(1)}" r="${(r * 0.35).toFixed(2)}" fill="#fff" opacity=".7"/>`;
    }
    // bollicine che salgono nella birra (si vedono solo nella bottiglia davanti, vedi menu.css)
    let bolle = "";
    if (d.forma === "birra") for (let i = 0; i < 7; i++) {
      bolle += `<circle class="bolla" style="--i:${i}" cx="${(82 + caso(i + 200) * 36).toFixed(1)}" cy="276" r="${(0.8 + caso(i + 300) * 0.9).toFixed(2)}" fill="#fff"/>`;
    }
    const liquido = f.vetro ? `
        <rect x="${B.x + 3}" y="${f.livello}" width="${B.w - 6}" height="${286 - f.livello - 8}" fill="url(#${id}-liq)" opacity="${chiaro ? 0.94 : 0.5}"/>
        <rect x="${B.x + 3}" y="${f.livello}" width="${B.w - 6}" height="1.4" fill="#fff" opacity="${chiaro ? 0.45 : 0.25}"/>${bolle}` : "";
    const metallo = f.metallo ? `
        <rect x="${B.x}" y="${B.y}" width="${B.w}" height="21" fill="url(#${id}-allu)"/>
        <rect x="${B.x}" y="273" width="${B.w}" height="13" fill="url(#${id}-allu)"/>` : "";
    const collo = f.collo ? `
        <rect x="85" y="${f.collo.y}" width="30" height="${f.collo.h}" fill="${d.etichetta || "#F1E4C3"}"/>
        <path d="M85 ${f.collo.y + 3}H115M85 ${f.collo.y + f.collo.h - 3}H115" stroke="${d.scritta || "#1C1A17"}" stroke-opacity=".6" stroke-width=".7"/>` : "";
    const fondo = f.vetro ? `<rect x="${B.x}" y="277" width="${B.w}" height="9" fill="${css(c, 0.5, chiaro ? 0.35 : 0.7)}"/>` : "";
    const svg = `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-corpo" x1="0" x2="1">${cilindro(c, a)}</linearGradient>
        <linearGradient id="${id}-allu" x1="0" x2="1">${cilindro(ALLU, 1)}</linearGradient>
        <linearGradient id="${id}-tappo" x1="0" x2="1">
          <stop offset="0" stop-color="${css(k, 0.4)}"/><stop offset=".1" stop-color="${css(k, 0.7)}"/>
          <stop offset=".22" stop-color="${css(mix(k, BIANCO, 0.55))}"/><stop offset=".3" stop-color="${css(k, 1.02)}"/>
          <stop offset=".6" stop-color="${css(k, 0.86)}"/><stop offset=".85" stop-color="${css(k, 0.62)}"/>
          <stop offset=".93" stop-color="${css(mix(k, BIANCO, 0.2), 0.9)}"/><stop offset="1" stop-color="${css(k, 0.4)}"/>
        </linearGradient>
        <linearGradient id="${id}-tappov" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/>
        </linearGradient>
        <linearGradient id="${id}-ombra" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".18" stop-color="#fff" stop-opacity="0"/>
          <stop offset=".86" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/>
        </linearGradient>
        <linearGradient id="${id}-giro" x1="0" x2="1">
          <stop offset="0" stop-color="${css(c, 0.3)}" stop-opacity="1"/><stop offset=".16" stop-color="${css(c, 0.3)}" stop-opacity="0"/>
          <stop offset=".84" stop-color="${css(c, 0.3)}" stop-opacity="0"/><stop offset="1" stop-color="${css(c, 0.3)}" stop-opacity="1"/>
        </linearGradient>
        <linearGradient id="${id}-liq" x1="0" x2="1">
          <stop offset="0" stop-color="${css(liq, 0.65)}"/><stop offset=".3" stop-color="${css(liq, 1)}"/>
          <stop offset=".7" stop-color="${css(liq, 0.9)}"/><stop offset="1" stop-color="${css(liq, 0.65)}"/>
        </linearGradient>
        <radialGradient id="${id}-terra"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <filter id="${id}-morbido" x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
        <clipPath id="${id}-sagoma"><path d="${f.corpo}"/></clipPath>
      </defs>
      <ellipse cx="100" cy="287" rx="${B.w * 0.72}" ry="6" fill="url(#${id}-terra)"/>
      <ellipse cx="100" cy="286.3" rx="${B.w * 0.47}" ry="1.4" fill="#000" opacity=".5"/>
      <path d="${f.corpo}" fill="url(#${id}-corpo)"/>
      <g clip-path="url(#${id}-sagoma)">${liquido}${metallo}
        <g class="giro" data-periodo="${periodo.toFixed(2)}">${stampa(d, f, 0)}${stampa(d, f, periodo)}</g>${collo}
        <rect x="${B.x}" y="${P.y - 2}" width="${B.w}" height="${P.h + 4}" fill="url(#${id}-giro)" opacity=".55"/>
        <rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="url(#${id}-ombra)"/>
        ${gocce}${fondo}
        <rect x="${B.x + B.w * 0.07}" y="${B.y + 4}" width="${B.w * 0.11}" height="${B.h - 8}" rx="3" fill="#fff" opacity="${f.metallo ? 0.4 : chiaro ? 0.45 : 0.28}" filter="url(#${id}-morbido)"/>
        <rect x="${B.x + B.w * 0.11}" y="${B.y + 6}" width="${B.w * 0.028}" height="${B.h - 12}" rx="1" fill="#fff" opacity=".8"/>
        <rect x="${B.x + B.w * 0.86}" y="${B.y + 8}" width="${B.w * 0.025}" height="${B.h - 16}" rx="1" fill="#fff" opacity=".3"/>
      </g>
      <path d="${f.corpo}" fill="none" stroke="${css(c, 0.4, 0.5)}" stroke-width=".7"/>
      ${f.tappo(id)}
    </svg>`;
    return svg;
  }

  /* ---------- Prezzi e segni ---------- */
  const haPrezzo = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));
  const prezzoDi = (d) => haPrezzo(d.prezzo) ? `<span class="prezzo-bere">${euro(d.prezzo)}</span>`
    : I.anteprima ? `<span class="da-confermare">Prezzo da confermare</span>` : `<span class="prezzo-chiedi">Prezzo al telefono</span>`;

  /* ---------- Il giro di un disegno ---------- */
  const spento = () => document.documentElement.classList.contains("motion-spento");
  const morbido = (t) => 1 - Math.pow(1 - t, 3);
  const pezzo = (el) => { const g = el.querySelector(".giro"); return { g, periodo: Number(g.dataset.periodo), base: 0, extra: 0, anim: false }; };
  function posa(p) {
    const s = (p.base + p.extra) * p.periodo;
    const x = -(((s % p.periodo) + p.periodo) % p.periodo);
    p.g.setAttribute("transform", `translate(${x.toFixed(2)} 0)`);
  }
  // un giro completo dell'etichetta; alla fine extra torna a 0 (stesso punto, nessuno scatto)
  function giraUnaVolta(p, ritardo = 0, durata = 1200) {
    if (p.anim) return;
    p.anim = true;
    setTimeout(() => {
      const t0 = performance.now();
      const f = (t) => {
        const k = Math.min(1, (t - t0) / durata);
        p.extra = morbido(k);
        posa(p);
        if (k < 1) requestAnimationFrame(f);
        else { p.extra = 0; p.anim = false; posa(p); }
      };
      requestAnimationFrame(f);
    }, ritardo);
  }

  /* ---------- Bibite: lo scaffale ---------- */
  const boxBibite = $("[data-bere-bibite]", sezione);
  if (boxBibite && bibite.length) {
    boxBibite.innerHTML = `<h3 class="bere-titolo">Bibite</h3>
      <ul class="scaffale" role="list">${bibite.map((d) => `
        <li class="bibita">
          <div class="bibita-arte" aria-hidden="true">${disegno(d, "40 10 120 280")}</div>
          <p class="bibita-nome">${esc(d.nome)}</p>
          <p class="bibita-formato">${esc(d.formato || "")}</p>
          <p class="bibita-prezzo">${prezzoDi(d)}</p>
        </li>`).join("")}
      </ul>`;
    const arti = $$(".bibita-arte", boxBibite);
    const pezzi = arti.map(pezzo);
    arti.forEach((el, i) => el.addEventListener("click", () => giraUnaVolta(pezzi[i])));
    // al primo sguardo girano una dopo l'altra
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((v) => {
        if (!v.some((x) => x.isIntersecting)) return;
        io.disconnect();
        if (!spento()) pezzi.forEach((p, i) => giraUnaVolta(p, 150 + i * 140, 1300));
      }, { threshold: 0.5 });
      io.observe($(".scaffale", boxBibite));
    }
  } else if (boxBibite) boxBibite.hidden = true;

  /* ---------- Birre: la giostra ---------- */
  const boxBirre = $("[data-bere-birre]", sezione);
  if (boxBirre && birre.length) {
    const n = birre.length;
    const due = (x) => String(x).padStart(2, "0");
    const nomeIntero = (d) => [d.marca, d.nome].filter(Boolean).join(" ");
    const scheda = (d) => {
      const marca = d.marca ? esc(d.marca) : I.anteprima && d.confermare ? "Marca da confermare" : "";
      const riga = [d.stile, gradi(d.gradi) && gradi(d.gradi) + " vol.", d.formato].filter(Boolean).map(esc).join(" · ");
      const note = [["Colore", d.colore], ["Gusto", d.gusto], ["Prova con", d.con]].filter((x) => x[1]);
      return `
        ${marca ? `<p class="birra-marca">${marca}</p>` : ""}
        <h4 class="birra-nome">${esc(d.nome)}</h4>
        ${riga ? `<p class="birra-stile">${riga}</p>` : ""}
        ${note.length ? `<dl class="birra-note">${note.map((x) => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>` : ""}
        <p class="birra-prezzo">${prezzoDi(d)}</p>`;
    };
    boxBirre.innerHTML = `
      <div class="wrap birre-testa"><h3 class="bere-titolo">Birre</h3>${n > 1 ? `<p class="birre-aiuto">${icon("move")}Scorri per vederle tutte</p>` : ""}</div>
      <div class="giostra" role="region" aria-roledescription="carosello" aria-label="Le birre">
        <div class="giostra-pista" tabindex="0" aria-label="Birre, scorri a destra e a sinistra">${birre.map((d, i) => `
          <article class="birra" role="group" aria-roledescription="birra" aria-label="${i + 1} di ${n}: ${esc(nomeIntero(d))}">
            <div class="birra-palco"><div class="birra-arte" aria-hidden="true">${disegno(d, "30 4 140 290")}</div></div>
            <div class="birra-scheda">${scheda(d)}</div>
          </article>`).join("")}
        </div>
        ${n > 1 ? `<div class="giostra-comandi">
          <button class="giostra-freccia" type="button" data-dir="-1" aria-label="Birra precedente">${icon("left")}</button>
          <div class="giostra-punti">${birre.map((d, i) => `<button class="giostra-punto" type="button" data-vai="${i}" aria-label="Birra ${i + 1} di ${n}: ${esc(nomeIntero(d))}"></button>`).join("")}</div>
          <p class="giostra-conta" aria-hidden="true"><span data-conta>01</span> / ${due(n)}</p>
          <button class="giostra-freccia" type="button" data-dir="1" aria-label="Birra successiva">${icon("right")}</button>
        </div>` : ""}
        <p class="sr" aria-live="polite" data-giostra-esito></p>
      </div>`;

    const pista = $(".giostra-pista", boxBirre);
    const slides = $$(".birra", pista);
    const arti = slides.map((s) => $(".birra-arte", s));
    const schede = slides.map((s) => $(".birra-scheda", s));
    const pezzi = arti.map(pezzo);
    const punti = $$(".giostra-punto", boxBirre);
    const frecce = $$(".giostra-freccia", boxBirre);
    const numero = $("[data-conta]", boxBirre);
    const esito = $("[data-giostra-esito]", boxBirre);
    let attiva = -1, toccata = false, raf = 0;

    function davanti(i) {
      attiva = i;
      slides.forEach((el, j) => el.classList.toggle("davanti", j === i));
      boxBirre.style.setProperty("--b-tinta", birre[i].tinta || "#C99A3A");
      punti.forEach((b, j) => b.setAttribute("aria-current", j === i ? "true" : "false"));
      if (numero) numero.textContent = due(i + 1);
      if (frecce.length) { frecce[0].disabled = i === 0; frecce[1].disabled = i === n - 1; }
      // lo dice agli screen reader solo dopo un gesto (non al caricamento)
      if (toccata && esito) esito.textContent = `${i + 1} di ${n}: ${nomeIntero(birre[i])}`;
    }

    // a ogni scroll: quanto è lontana ogni birra dal centro (0 = davanti, ±1 = una birra più in là)
    function passo() {
      raf = 0;
      const r = pista.getBoundingClientRect();
      const centro = r.left + r.width / 2;
      let migliore = 0, minimo = Infinity;
      slides.forEach((el, i) => {
        const s = el.getBoundingClientRect();
        const d = (s.left + s.width / 2 - centro) / (s.width || 1);
        const a = Math.max(-1.6, Math.min(1.6, d)), m = Math.min(1, Math.abs(a));
        // le vicine si avvicinano al centro e si vedono ai lati, più piccole e girate
        arti[i].style.transform = `translateX(${(-a * s.width * 0.42).toFixed(1)}px) rotateY(${(-a * 38).toFixed(2)}deg) scale(${(1 - m * 0.22).toFixed(3)})`;
        pezzi[i].base = a * 0.5;
        posa(pezzi[i]);
        schede[i].style.opacity = Math.max(0, 1 - m * 1.4).toFixed(3);
        if (Math.abs(d) < minimo) { minimo = Math.abs(d); migliore = i; }
      });
      if (migliore !== attiva) davanti(migliore);
    }
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(passo); };
    pista.addEventListener("scroll", chiedi, { passive: true });
    window.addEventListener("resize", chiedi);
    ["pointerdown", "keydown", "wheel"].forEach((t) => pista.addEventListener(t, () => (toccata = true), { passive: true }));

    const vaiA = (i) => {
      i = Math.max(0, Math.min(n - 1, i));
      const el = slides[i];
      toccata = true;
      pista.scrollTo({ left: el.offsetLeft - (pista.clientWidth - el.offsetWidth) / 2, behavior: spento() ? "auto" : "smooth" });
    };
    frecce.forEach((b) => b.addEventListener("click", () => vaiA(attiva + Number(b.dataset.dir))));
    punti.forEach((b) => b.addEventListener("click", () => vaiA(Number(b.dataset.vai))));
    // tocco sulla bottiglia: quella davanti gira, quella di lato viene davanti
    arti.forEach((el, i) => el.addEventListener("click", () => (i === attiva ? giraUnaVolta(pezzi[i]) : vaiA(i))));

    passo();
    window.addEventListener("load", chiedi);
    // quando la giostra arriva a schermo, la birra davanti fa un giro
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((v) => {
        if (!v.some((x) => x.isIntersecting)) return;
        io.disconnect();
        if (!spento() && attiva >= 0) giraUnaVolta(pezzi[attiva], 200, 1400);
      }, { threshold: 0.45 });
      io.observe(pista);
    }
  } else if (boxBirre) boxBirre.hidden = true;

  /* ---------- 3D vero (js/bere3d.js, Three.js) ----------
     Con WebGL (e senza risparmio dati), bibite e birre diventano modelli 3D su un arco che si
     trascina (come lo scaffale e la giostra qui sopra, ma veri). Il modulo si carica quando la
     sezione si avvicina; finché non è pronto, o se manca il WebGL, restano i disegni SVG. */
  const voci = bibite.concat(birre);
  const conWebgl = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } };
  // si rinuncia al 3D solo col risparmio dati attivo (la stima "2g/3g" del browser sbaglia spesso, anche in Wi-Fi)
  const risparmio = !!(navigator.connection && navigator.connection.saveData);
  if (voci.length > 1 && conWebgl() && !risparmio) {
    const nBib = bibite.length;
    const schedaVoce = (d) => {
      const birra = d.forma === "birra" || birre.includes(d);
      const marca = d.marca || (birra && I.anteprima && d.confermare ? "marca da confermare" : "");
      const tipo = birra ? ["Birra", marca].filter(Boolean).join(" · ") : "Bibita";
      const riga = (birra ? [d.stile, gradi(d.gradi) && gradi(d.gradi) + " vol.", d.formato] : [d.formato, d.sotto]).filter(Boolean).map(esc).join(" · ");
      const note = birra ? [["Colore", d.colore], ["Gusto", d.gusto], ["Prova con", d.con]].filter((x) => x[1]) : [];
      return `<p class="bere3d-tipo">${esc(tipo)}</p>
        <h3 class="bere3d-nome">${esc(d.nome)}</h3>
        ${riga ? `<p class="birra-stile">${riga}</p>` : ""}
        ${note.length ? `<dl class="birra-note">${note.map((x) => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>` : ""}
        <p class="birra-prezzo">${prezzoDi(d)}</p>`;
    };
    const palco = document.createElement("div");
    palco.className = "bere3d";
    palco.hidden = true;
    palco.innerHTML = `
      <div class="bere3d-palco">
        <p class="bere3d-parola" aria-hidden="true"></p>
        <canvas class="bere3d-tela" aria-hidden="true"></canvas>
        <button class="bere3d-freccia" type="button" data-dir="-1" aria-label="Precedente">${icon("left")}</button>
        <button class="bere3d-freccia" type="button" data-dir="1" aria-label="Successiva">${icon("right")}</button>
      </div>
      <div class="wrap bere3d-comandi">
        <div class="bere3d-gruppi" role="group" aria-label="Vai a">
          ${nBib ? `<button type="button" class="bere3d-gruppo" data-vai="0" aria-pressed="false">Bibite</button>` : ""}
          ${birre.length ? `<button type="button" class="bere3d-gruppo" data-vai="${nBib}" aria-pressed="false">Birre</button>` : ""}
        </div>
        <p class="giostra-conta" aria-hidden="true"><span data-conta3d>01</span> / ${String(voci.length).padStart(2, "0")}</p>
      </div>
      <div class="wrap">
        <div class="bere3d-scheda" aria-live="polite" data-scheda3d></div>
        <p class="bere3d-aiuto">${icon("move")}Trascina per scorrere, tocca per avvicinare</p>
      </div>
      <ul class="sr">${voci.map((d) => `<li>${esc([d.marca, d.nome].filter(Boolean).join(" "))}, ${esc(d.formato || "")}: ${haPrezzo(d.prezzo) ? euro(d.prezzo) : "prezzo da confermare"}</li>`).join("")}</ul>`;
    sezione.insertBefore(palco, $(".bere-piede", sezione));
    const scheda3d = $("[data-scheda3d]", palco), parola = $(".bere3d-parola", palco), conta3d = $("[data-conta3d]", palco);
    const gruppi = $$(".bere3d-gruppo", palco);
    let ctrl = null, prima = true;
    const cambia = (i, d, tinta) => {
      palco.style.setProperty("--b-tinta", tinta);
      parola.textContent = d.nome;
      parola.style.setProperty("--lettere", Math.max(4, String(d.nome).length));
      conta3d.textContent = String(i + 1).padStart(2, "0");
      gruppi.forEach((b) => b.setAttribute("aria-pressed", String((Number(b.dataset.vai) === 0) === (i < nBib))));
      scheda3d.innerHTML = schedaVoce(d);
      if (!prima && scheda3d.animate && !spento()) scheda3d.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" });
      prima = false;
    };
    $$(".bere3d-freccia", palco).forEach((b) => b.addEventListener("click", () => ctrl && ctrl.vai(Number(b.dataset.dir))));
    gruppi.forEach((b) => b.addEventListener("click", () => ctrl && ctrl.vaiA(Number(b.dataset.vai))));
    const carica = () => import(new URL("js/bere3d.js?v=20261207b", document.baseURI).href)
      .then((m) => m.avvia($(".bere3d-palco", palco), voci, { cambia }))
      .then((c) => {
        if (!c) return;
        ctrl = c;
        palco.hidden = false;
        sezione.classList.add("bere--3d");
      })
      .catch(() => { /* restano i disegni SVG */ });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) { io.disconnect(); carica(); } }, { rootMargin: "1200px 0px" });
      io.observe(sezione);
    } else carica();
  }

  /* ---------- Nota in fondo ---------- */
  const nota = $("[data-bere-nota]", sezione);
  if (nota) {
    const daConfermare = bibite.concat(birre).some((x) => x.confermare);
    nota.textContent = "I disegni sono indicativi: bottiglie, lattine ed etichette vere possono essere diverse." +
      (birre.length ? " Gli alcolici si vendono solo ai maggiorenni." : "") +
      (I.anteprima && daConfermare ? " Solo in anteprima: bibite, birre e prezzi sono da confermare con il titolare." : "");
  }
})();
