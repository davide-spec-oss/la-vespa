/* =========================================================
   Script della pagina "Novità di stagione" (novita.html). Usa window.Vespa di js/main.js.

   Da dove arrivano le pizze (niente da scrivere qui):
   - data/menu.js → stagione.pizze: nome, ingredienti, prezzo e foto. Quando ci sono, la pagina mostra quelle.
   - finché quell'elenco è vuoto: le foto con stagione: true di data/foto.js, con la loro didascalia
     (in anteprima compare anche un avviso).
   - data/menu.js → stagione.ingredienti: il nastro degli ingredienti; nelle schede quelli di stagione sono lime.

   "Una per una" (i sapori): ogni pizza ha la sua schermata e i suoi colori; scendendo la sezione cambia colore,
   la parola gigante scivola, la pizza gira e i dettagli della foto fluttuano. Senza GSAP, su ogni telefono
   (più piccolo con "riduci movimento"): vedi sapori() più sotto. Con GSAP solo la ruota che si inclina (computer).
   La ruota in apertura gira da sola con il CSS (css/novita.css), ferma con "riduci movimento".
   ========================================================= */
(function () {
  const V = window.Vespa;
  if (!V) return;
  const { I, M, F, $, $$, esc, maiuscola, euro, glifi, pizzeStagione, mini, srcset } = V;
  const stagione = (M && M.stagione) || {};
  const diStagione = (stagione.ingredienti || []).map((x) => x.toLowerCase());

  // ---------- le voci ----------
  // dalla didascalia di una foto: "Zucca, salsiccia e cipolla rossa" → ["Zucca", "salsiccia", "cipolla rossa"]
  // "Mezza e mezza: crudo, zucca e noci da una parte, ..." → nome "Mezza e mezza", ingredienti dopo i due punti
  const daDidascalia = (t) => String(t || "").split(/,\s*|\s+e\s+/)
    .map((x) => x.replace(/\s+(da una parte|dall['’]altra)$/i, "").trim()).filter(Boolean);
  const daFoto = (f) => {
    const [prima, dopo] = String(f.testo || "").split(/:\s*/, 2);
    return { nome: dopo ? prima : f.testo, ingredienti: daDidascalia(dopo || f.testo), foto: f.file, daFoto: true };
  };
  const voci = pizzeStagione.length
    ? pizzeStagione.map((p) => ({ nome: p.nome, ingredienti: p.ingredienti || [], prezzo: p.prezzo, foto: p.foto, pizza: p }))
    : F.galleria.filter((f) => f.stagione && f.vetrina !== false).map(daFoto);

  const nota = $("[data-capitoli-nota]");
  if (!pizzeStagione.length && nota && I.anteprima) {
    nota.hidden = false;
    nota.textContent = "Solo in anteprima: per ora ci sono le foto di stagione con la loro didascalia. Quando le pizze di stagione saranno scritte in data/menu.js (stagione.pizze), qui compariranno con nome, ingredienti e prezzo.";
  }

  const img = (file, alt, sizes, lazy = true) =>
    `<img src="${esc(mini(file))}" srcset="${esc(srcset(file))}" sizes="${esc(sizes)}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ""} decoding="async"
      data-riserva="${esc(file)}">`;
  const ingrediente = (x) => {
    const k = x.toLowerCase();
    const stag = diStagione.some((s) => k.includes(s));
    return `<li${stag ? ' class="di-stagione"' : ""}>${esc(maiuscola(x))}${stag ? '<span class="sr"> (di stagione)</span>' : ""}</li>`;
  };
  const due = (n) => String(n).padStart(2, "0");

  // ---------- la ruota in apertura ----------
  const giro = $("[data-ruota-giro]");
  const fotoRuota = voci.filter((v) => v.foto).slice(0, 8);
  if (giro && fotoRuota.length >= 3) {
    giro.style.setProperty("--n", fotoRuota.length);
    giro.innerHTML = fotoRuota.map((v, i) =>
      `<span class="ruota-voce" style="--i:${i}"><span class="ruota-disco">${img(v.foto, "", "(min-width: 1024px) 12vw, 26vw", false)}</span></span>`).join("");
  } else if (giro) {
    $("[data-ruota]").hidden = true;
  }

  // ---------- una per una: i "sapori" ----------
  /* Ogni pizza ha i suoi colori, scelti dall'ingrediente che le dà il nome (prima parola del primo ingrediente,
     altrimenti il primo ingrediente che compare qui). bg = fondo, ink = testo (contrasto oltre 9:1), tinta = la
     parola gigante. Per una pizza nuova con un ingrediente non in elenco si usano i colori della carta. */
  const TAVOLOZZE = [
    { chiavi: ["radicchio", "trevisano"], bg: "#EADAE0", ink: "#4B1631", tinta: "#B0577F" },
    { chiavi: ["zucca"], bg: "#F7E0C4", ink: "#5A2906", tinta: "#E08A3C" },
    { chiavi: ["funghi", "finferli", "porcini", "chiodini", "champignon"], bg: "#ECE2D2", ink: "#3F2D1A", tinta: "#B08A57" },
    { chiavi: ["crudo", "prosciutto", "speck", "pancetta", "bresaola"], bg: "#F4DEDA", ink: "#5C2321", tinta: "#D07A72" },
    { chiavi: ["salsiccia", "soppressa", "salame", "salamino"], bg: "#F0DACF", ink: "#552414", tinta: "#C2654A" },
    { chiavi: ["burrata", "mozzarella", "stracchino", "asparagi"], bg: "#EEEADB", ink: "#2E3220", tinta: "#9AA36A" },
    { chiavi: ["salmone", "gamberi", "acciughe", "tonno"], bg: "#F5DDD2", ink: "#57261A", tinta: "#E08768" }
  ];
  const tavolozza = (v) => {
    const parole = [String(v.ingredienti[0] || v.nome).split(/\s+/)[0], ...v.ingredienti].map((x) => String(x).toLowerCase());
    for (const p of parole) { const t = TAVOLOZZE.find((t) => t.chiavi.some((k) => p.includes(k))); if (t) return t; }
    return null;
  };
  // la parola gigante: la prima parola del primo ingrediente ("Radicchio", "Zucca", "Finferli")
  const gigante = (v) => maiuscola(String(v.ingredienti[0] || v.nome).split(/\s+/)[0]);
  // i dettagli che fluttuano: tondi con un ingrandimento della foto vera (posizione in % della scena, punto della
  // foto, lato in px, velocità, sfocato). I piccoli vanno piano e sfocati, i grandi veloci e nitidi: profondità
  // senza 3D. Quando ci saranno le foto vere degli ingredienti scontornati potranno prenderne il posto.
  const LENTI = [
    { x: 4, y: 8, s: 64, v: 0.45, pos: "38% 36%" },
    { x: 80, y: 4, s: 44, v: 0.22, pos: "64% 30%", sfoca: true },
    { x: 84, y: 52, s: 92, v: 0.6, pos: "58% 62%" },
    { x: 2, y: 64, s: 50, v: 0.28, pos: "34% 66%", sfoca: true },
    { x: 66, y: 86, s: 40, v: 0.18, pos: "48% 48%", sfoca: true }
  ];
  const SIZES_SAPORE = "(min-width: 960px) 40vw, 80vw";
  const binario = $("[data-capitoli]");
  if (binario) {
    if (!voci.length) {
      binario.innerHTML = `<p class="capitoli-vuoto wrap">Le pizze di stagione cambiano con il periodo.
        <a href="tel:${esc(I.telefonoLink)}">Chiedi al telefono</a> quelle di oggi.</p>`;
    } else {
      binario.innerHTML = voci.map((v, i) => {
        const t = tavolozza(v);
        const colori = t ? ` data-bg="${t.bg}" data-ink="${t.ink}" style="--tinta:${t.tinta}"` : "";
        const lenti = v.foto ? LENTI.map((l) => `<span class="lente${l.sfoca ? " lente--sfocata" : ""}" data-v="${l.v}"
            style="left:${l.x}%;top:${l.y}%;--lato:${l.s}px;--pos:${l.pos};background-image:url('${esc(mini(v.foto))}')"></span>`).join("") : "";
        return `
        <article class="sapore capitolo" aria-labelledby="capitolo-${i}"${colori}>
          <div class="sapore-scena" style="--lettere:${gigante(v).length}">
            <p class="sapore-gigante" aria-hidden="true"><span>${esc(gigante(v))}</span></p>
            ${v.foto ? `<figure class="sapore-pizza capitolo-foto"><span class="disco">${img(v.foto, v.nome, SIZES_SAPORE)}</span></figure>` : ""}
            <div class="sapore-lenti" aria-hidden="true">${lenti}</div>
          </div>
          <div class="capitolo-testo">
            <p class="capitolo-n" aria-hidden="true">${due(i + 1)}<span>/${due(voci.length)}</span></p>
            <h3 class="capitolo-nome" id="capitolo-${i}">${esc(v.nome)}</h3>
            ${v.ingredienti.length ? `<ul class="capitolo-ingredienti" aria-label="Ingredienti">${v.ingredienti.map(ingrediente).join("")}</ul>` : ""}
            <p class="capitolo-piede">${v.pizza
              ? `${glifi(v.pizza)}<span class="prezzo">${v.prezzo ? euro(v.prezzo) : "– €"}</span><small>la classica da 33 cm</small>`
              : `<span class="capitolo-chiedi">Di stagione · <a href="tel:${esc(I.telefonoLink)}">chiedila al telefono</a></span>`}</p>
          </div>
        </article>`;
      }).join("");
      sapori(binario);
    }
  }

  /* ---------- i sapori in movimento (senza GSAP, su ogni telefono) ----------
     Il colore: la pizza che attraversa il centro dello schermo dà fondo e testo alla sezione (e alla barra del
     browser sul telefono); il cambio sfuma in 700 ms nel CSS. Sopra e sotto le pizze torna la carta.
     Il movimento, legato allo scroll: la pizza gira e respira, la parola gigante scivola di lato, i tondi salgono
     a velocità diverse. Con "riduci movimento" lo stesso effetto ma molto più piccolo (il telefono di prova lo ha
     attivo); col risparmio energetico niente sfocature (CSS). Calcoli solo mentre la sezione è vicina. */
  function sapori(box) {
    const sezione = box.closest(".capitoli");
    const meta = document.querySelector('meta[name="theme-color"]');
    const metaBase = meta ? meta.content : "";
    const piccolo = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.7 : 1;
    const elenco = $$(".sapore", box).map((el) => ({
      el, scena: $(".sapore-scena", el), disco: $(".disco", el), parola: $(".sapore-gigante span", el),
      lenti: $$(".lente", el).map((l) => ({ l, v: +l.dataset.v || 0.3 }))
    }));
    let attivo = -2, vicino = false, rich = 0;
    const colora = (i) => {
      if (i === attivo) return;
      attivo = i;
      const el = i >= 0 ? elenco[i].el : null;
      if (el && el.dataset.bg) {
        sezione.style.setProperty("--s-bg", el.dataset.bg); sezione.style.setProperty("--s-ink", el.dataset.ink);
        sezione.classList.add("sapori-tinti");
        if (meta) meta.content = el.dataset.bg;
      } else {
        sezione.style.removeProperty("--s-bg"); sezione.style.removeProperty("--s-ink");
        sezione.classList.remove("sapori-tinti");
        if (meta) meta.content = metaBase;
      }
    };
    const passo = () => {
      rich = 0;
      const h = innerHeight, mezzo = h / 2;
      let qui = -1;
      elenco.forEach((x, i) => {
        const r = x.el.getBoundingClientRect();
        if (r.top <= mezzo && r.bottom > mezzo) qui = i;
        if (r.bottom < -100 || r.top > h + 100) return;
        const s = x.scena.getBoundingClientRect();
        // p: -1 quando la scena entra dal basso, 0 al centro dello schermo, +1 quando esce in alto
        const p = Math.max(-1.2, Math.min(1.2, (mezzo - (s.top + s.height / 2)) / (mezzo + s.height / 2)));
        if (x.disco) x.disco.style.transform = `rotate(${(p * 32 * piccolo).toFixed(2)}deg) scale(${(1 - Math.abs(p) * 0.08 * piccolo).toFixed(4)})`;
        if (x.parola) x.parola.style.transform = `translateX(${(-p * 22 * piccolo).toFixed(2)}%)`;
        x.lenti.forEach(({ l, v }) => { l.style.transform = `translateY(${(-p * v * h * 0.45 * piccolo).toFixed(1)}px)`; });
      });
      colora(qui);
    };
    const chiedi = () => { if (vicino && !rich) rich = requestAnimationFrame(passo); };
    addEventListener("scroll", chiedi, { passive: true });
    addEventListener("resize", chiedi, { passive: true });
    if (window.IntersectionObserver) {
      new IntersectionObserver(([x]) => { vicino = x.isIntersecting; if (vicino) chiedi(); else colora(-1); },
        { rootMargin: "50% 0px" }).observe(sezione);
    } else { vicino = true; }
    passo();
  }

  // ---------- il nastro degli ingredienti ----------
  const nastro = $("[data-ingr-nastro]");
  if (nastro) {
    const lista = stagione.ingredienti || [];
    if (lista.length) nastro.innerHTML = lista.map((x, i) =>
      `<span class="ingr-voce${i % 2 ? " ingr-voce--chiara" : ""}">${esc(maiuscola(x))}</span><span class="ingr-punto" aria-hidden="true"></span>`).join("");
    else nastro.closest("section").hidden = true;
  }

  /* =========================================================
     Movimento (GSAP). Parte quando js/motion.js è pronto.
     ========================================================= */
  const MQ_FULL = "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 760px)";
  V.quandoMotion((Mo) => {
    const g = window.gsap, ST = window.ScrollTrigger;
    if (!Mo || !g || !ST || Mo.modo === "off" || Mo.modo === "spento") return;
    const prova = (nome, fn) => { try { return fn(); } catch (err) { console.warn("Novità: " + nome, err); } };
    const mm = g.matchMedia();

    // risparmio energetico riconosciuto dopo (js/motion.js mette html.motion-spento): si ferma tutto e si mostra tutto
    new MutationObserver(() => { if (document.documentElement.classList.contains("motion-spento")) mm.revert(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    mm.add(MQ_FULL, () => {
      prova("ruota", ruotaAlloScroll);
      Mo.refresh(80);
    });

    // la ruota accelera e si inclina un poco mentre si scende oltre l'apertura
    function ruotaAlloScroll() {
      const r = $("[data-ruota]");
      if (!r || r.hidden) return null;
      g.fromTo(r, { "--spinta": 0 }, { "--spinta": 1, ease: "none",
        scrollTrigger: { trigger: ".novita-testa", start: "top top", end: "bottom top", scrub: 0.6 } });
      return null;
    }

  });
})();
