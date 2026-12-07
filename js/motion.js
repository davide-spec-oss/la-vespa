/* =========================================================
   Movimento del sito con GSAP 3.13 (gsap.min.js, ScrollTrigger.min.js, SplitText.min.js)
   e Lenis 1.3 (lenis.min.js + lenis.css), tutti in js/vendor/.

   Tre modi, scelti con gsap.matchMedia (si cambia da soli se cambiano le impostazioni):
     "full"    computer con mouse (hover + pointer fine, almeno 760 px), movimento non ridotto:
               scroll morbido Lenis, titoli divisi in righe, parallasse, pin, cursore magnetico, luce.
     "light"   telefono, tablet, schermi stretti: scroll nativo, comparse brevi, niente cursore,
               niente pin, niente parallasse (lo zoom resta, a metà).
     Con "riduci movimento" attivo si usa "light" anche sul computer, più dolce: niente zoom delle foto,
     niente scroll morbido (richiesta del cliente, 2026-12-07: il suo telefono lo ha e voleva vedere le animazioni).
     "reduced" resta solo come nome del modo senza animazioni (oggi non si usa più).
   Senza GSAP (file mancante) il modo è "off": tutto statico e visibile.
   Sul telefono, se i fotogrammi dicono "risparmio energetico" (30 fps), il movimento si spegne: "spento".

   Regole: gli stati nascosti esistono solo sotto html.motion (aggiunta qui, solo in full/light)
   o dentro un contesto di gsap.matchMedia (gsap.set/from/fromTo), che quando si chiude rimette tutto.
   Ogni comparsa ha una rete di sicurezza: a fine scroll e dopo il caricamento ciò che è
   a schermo (o già passato) e ancora nascosto si mostra.

   Agganci dichiarativi (attributi HTML), documentati in COME_AGGIORNARE.md e qui sotto in "AGGANCI".
   API: window.Motion (vedi in fondo) e window.Vespa.scroll / Vespa.ticker / Vespa.gsap.
   ========================================================= */
(function () {
  "use strict";
  const g = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText, LenisC = window.Lenis;
  const html = document.documentElement;
  const $$ = (s, r = document) => (r.querySelectorAll ? [...r.querySelectorAll(s)] : []);
  const sotto = (s, r) => (r.matches && r.matches(s) ? [r] : []).concat($$(s, r));   // root compreso
  const tra = (a, b, x) => Math.min(b, Math.max(a, x));
  const V = () => window.Vespa || null;
  const hHeader = () => (V() && V().hHeader ? V().hHeader() : 56);

  const MQ = {
    full: "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 760px)",
    light: "(prefers-reduced-motion: no-preference) and (hover: none), (prefers-reduced-motion: no-preference) and (pointer: coarse), (prefers-reduced-motion: no-preference) and (max-width: 759px), (prefers-reduced-motion: reduce)",
    reduced: "(prefers-reduced-motion: reduce)"
  };

  let modo = "off";            // full | light | reduced | off | spento
  let ctx = null;              // contesto matchMedia attivo (per aggiungere animazioni dopo)
  let lenis = null;
  const dentro = (fn) => (ctx ? ctx.add(fn) : fn());
  const prova = (nome, fn) => { try { fn(); } catch (err) { console.warn("Motion: " + nome, err); } };

  /* =========================================================
     Comparse a classe (.visto): base.css + animazioni.css fanno la transizione.
     pendenti: elemento → { fn, st }. Gli elementi che entrano nello stesso fotogramma ricevono
     un indice n per lo scaglionamento.
     ========================================================= */
  const pendenti = new Map();
  let nGiro = 0, giroChiesto = false;
  const indice = () => {
    if (!giroChiesto) { giroChiesto = true; requestAnimationFrame(() => { nGiro = 0; giroChiesto = false; }); }
    return nGiro++;
  };
  function rivela(el, n) {
    const p = pendenti.get(el);
    if (!p) return;
    pendenti.delete(el);
    if (p.st) p.st.kill();
    prova("rivela", () => p.fn(el, n === undefined ? indice() : n));
  }
  function osserva(el, fn, start = "top 92%") {
    if (!el || pendenti.has(el)) return;
    const p = { fn, st: null };
    pendenti.set(el, p);
    if (ST) dentro(() => { p.st = ST.create({ trigger: el, start, once: true, onEnter: () => rivela(el) }); });
  }
  function mostraTutto() { [...pendenti.keys()].forEach((el) => rivela(el, 0)); }
  // rete di sicurezza: a schermo o già passato → si mostra
  function controlla() {
    pendenti.forEach((p, el) => {
      if (!el.isConnected) { if (p.st) p.st.kill(); pendenti.delete(el); return; }
      if (el.getBoundingClientRect().top < innerHeight) rivela(el, 0);
    });
  }
  let tGuardia = 0;
  const sveglia = () => { clearTimeout(tGuardia); tGuardia = setTimeout(controlla, 1200); };
  addEventListener("scroll", sveglia, { passive: true });
  if (document.readyState === "complete") sveglia(); else addEventListener("load", sveglia, { once: true });

  const dopo = (el, ms) => setTimeout(() => el.classList.add("fatto"), ms);
  const vistoBase = (t) => {
    $$(":scope > *, .scatto-foto, .tavola-foto", t).forEach((c, i) => c.style.setProperty("--i", Math.min(i, 8)));
    t.classList.add("visto");
  };
  const vistoTavola = (t, n) => { const k = Math.min(n, 4); t.style.setProperty("--n", k); t.classList.add("visto"); dopo(t, 1700 + k * 90); };
  const vistoVoce = (t, n) => { t.style.setProperty("--n", Math.min(n, 10)); t.classList.add("visto"); };
  const vistoFilo = (t) => t.classList.add("visto");

  /* ---------- numeri all'italiana ---------- */
  const leggiNumero = (s) => {
    const m = String(s).trim().match(/^(\D*?)(-?\d[\d.]*(?:,\d+)?)(.*)$/);
    if (!m) return null;
    const testo = m[2], dec = (testo.split(",")[1] || "").length;
    return { prima: m[1], valore: parseFloat(testo.replace(/\./g, "").replace(",", ".")), dec, dopo: m[3], migliaia: /\d\.\d{3}/.test(testo) };
  };
  const scriviNumero = (v, n) => {
    let s = v.toFixed(n.dec);
    let [int, d] = s.split(".");
    if (n.migliaia) int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return n.prima + int + (d ? "," + d : "") + n.dopo;
  };
  function conta(el, da, a, durata, opz = {}) {
    if (!g) { el.textContent = a; return; }
    const n = opz.formato || { prima: "", dopo: "", dec: 0, migliaia: false };
    const s = { v: da }, finale = scriviNumero(a, n);
    el._vespaFinale = finale;
    el.textContent = scriviNumero(da, n);
    // rete di sicurezza: se il ticker si ferma (risparmio energetico, scheda in secondo piano) o il
    // contesto viene annullato a metà, il numero giusto arriva comunque
    setTimeout(() => { el.textContent = finale; }, (durata + 0.6) * 1000);
    return g.to(s, { v: a, duration: durata, ease: opz.ease || "power3.out", onUpdate: () => (el.textContent = scriviNumero(s.v, n)),
      onComplete: () => (el.textContent = scriviNumero(a, n)) });
  }

  /* =========================================================
     AGGANCI (ognuno: (root) → applica a root e ai discendenti, una volta per contesto)
     ========================================================= */
  // un aggancio per elemento e per contesto (al cambio di modo si riaggancia)
  const nuovo = (el, chiave) => {
    const k = "_vespa_" + chiave;
    if (ctx && el[k] === ctx) return false;
    el[k] = ctx;
    return true;
  };

  // ---- data-split: titoli in righe (o parole / lettere) che salgono da una maschera ----
  const TITOLI = "main :is(h1, h2, .strillo, .display, .titolo):not(.sr, .h3, [aria-hidden='true'], [data-split='no']), [data-split]:not([data-split='no'])";
  const divisi = new Set();
  function aggSplit(root) {
    sotto(TITOLI, root).forEach((h) => {
      if (!nuovo(h, "split") || !h.textContent.trim()) return;
      if (modo === "light") {               // telefono: il titolo sale intero, l'H1 c'è subito
        if (h.tagName === "H1" && !h.hasAttribute("data-split")) return;
        h.setAttribute("data-sale", ""); osserva(h, vistoFilo); return;
      }
      if (modo !== "full" || !Split) return;
      const tipo = ["words", "chars"].includes(h.dataset.split) ? h.dataset.split : "lines";
      const subito = h.tagName === "H1" || h.hasAttribute("data-split-subito");
      const ritardo = parseFloat(h.dataset.splitDelay) || (subito ? 0.15 : 0);
      h.setAttribute("data-diviso", "");
      const fine = (self) => {
        // finita la salita si torna all'HTML originale (niente span per gli screen reader, testi aggiornabili)
        if (self && self.revert) self.revert();
        divisi.delete(self);
        h.removeAttribute("data-diviso");
        if (V() && V().aggiornaStato) V().aggiornaStato();
      };
      dentro(() => {
        const s = Split.create(h, {
          type: tipo === "chars" ? "lines,words,chars" : tipo === "words" ? "lines,words" : "lines",
          mask: "lines", linesClass: "riga-split", wordsClass: "parola-split", charsClass: "lettera-split",
          autoSplit: true, aria: "auto",
          onSplit(self) {
            const pezzi = tipo === "chars" ? self.chars : tipo === "words" ? self.words : self.lines;
            const t = g.from(pezzi, {
              yPercent: 118, duration: subito ? 1 : 1.15, ease: "expo.out", delay: ritardo,
              stagger: tipo === "chars" ? 0.018 : tipo === "words" ? 0.045 : 0.11,
              scrollTrigger: subito ? undefined : { trigger: h, start: "top 88%", once: true },
              onComplete: () => fine(self)
            });
            h._vespaTween = t;
            return t;
          }
        });
        divisi.add(s);
      });
      // rete di sicurezza: si porta in fondo la salita
      pendenti.set(h, { st: null, fn: () => { const t = h._vespaTween; if (t) { if (t.scrollTrigger) t.scrollTrigger.kill(); t.progress(1); } } });
    });
  }

  // ---- comparse già previste dal CSS: [data-rivela], [data-svela], testatine, tavole, filetti, cifre ----
  function aggComparse(root) {
    sotto("[data-rivela], [data-svela], .testatina, .testata", root).forEach((el) => { if (nuovo(el, "riv")) osserva(el, vistoBase); });
    sotto(".scatto", root).forEach((t) => {
      if (!nuovo(t, "tav")) return;
      if (modo === "full") { t.setAttribute("data-tavola", ""); osserva(t, vistoTavola); }
      else { t.setAttribute("data-compare", ""); osserva(t, vistoVoce); }
    });
    sotto(".fascetta-testa, .numero-grande, .carta-menu", root).forEach((el) => { if (nuovo(el, "filo")) { el.setAttribute("data-filo", ""); osserva(el, vistoFilo); } });
  }
  // listino: voci scaglionate categoria per categoria
  function aggVoci(root) {
    pendenti.forEach((p, el) => { if (!el.isConnected) { if (p.st) p.st.kill(); pendenti.delete(el); } });
    sotto(".stagione-box, .categoria-testa, .voce", root).forEach((el) => {
      if (!nuovo(el, "voce")) return;
      el.setAttribute("data-entrata", "");
      if (el.classList.contains("categoria-testa")) el.setAttribute("data-filo", "");
      osserva(el, vistoVoce, "top 96%");
    });
  }

  // ---- data-stagger: i figli entrano scaglionati (data-stagger="selettore" per scegliere i figli) ----
  function aggStagger(root) {
    sotto("[data-stagger]", root).forEach((el) => {
      if (!nuovo(el, "stag")) return;
      const sel = el.dataset.stagger && el.dataset.stagger !== "" ? el.dataset.stagger : ":scope > *";
      let figli;
      try { figli = $$(sel, el); } catch (e) { figli = $$(":scope > *", el); }
      if (!figli.length) return;
      const pieno = modo === "full";
      dentro(() => {
        const t = g.fromTo(figli, { autoAlpha: 0, y: pieno ? 48 : 18 }, {
          autoAlpha: 1, y: 0, duration: pieno ? 0.95 : 0.55, ease: pieno ? "expo.out" : "power2.out",
          stagger: { each: pieno ? 0.08 : 0.05, from: el.dataset.staggerFrom || "start" },
          clearProps: "transform,opacity,visibility",
          scrollTrigger: { trigger: el, start: "top 86%", once: true }
        });
        pendenti.set(el, { st: null, fn: () => { if (t.scrollTrigger) t.scrollTrigger.kill(); t.progress(1); } });
      });
    });
  }

  // ---- contatori: data-counter (valore finale; se vuoto si usa il testo) e .cifra[data-conta] ----
  function aggContatori(root) {
    sotto("[data-counter], .cifra[data-conta]", root).forEach((el) => {
      if (!nuovo(el, "conta") || el.dataset.contato) return;
      const n = leggiNumero(el.dataset.counter || el.textContent);
      if (!n || !Number.isFinite(n.valore)) return;
      // valore dato in data-counter senza parole attorno: si tengono quelle del testo ("Più di 30 anni")
      const nt = el.dataset.counter ? leggiNumero(el.textContent) : null;
      if (nt && !n.prima && !n.dopo) { n.prima = nt.prima; n.dopo = nt.dopo; }
      const da = parseFloat(String(el.dataset.counterDa || "0").replace(",", ".")) || 0;
      const durata = parseFloat(el.dataset.counterDurata) || (modo === "full" ? 1.6 : 1);
      dentro(() => ST.create({ trigger: el, start: "top 90%", once: true, onEnter: () => {
        if (el.dataset.contato) return;
        el.dataset.contato = "1";
        conta(el, da, n.valore, durata, { formato: n, ease: "expo.out" });
      } }));
    });
  }

  // ---- parallasse automatica sulle foto grandi (cornici .tavola-foto / .scatto-foto, solo full) ----
  // l'immagine scorre nella cornice: variabili --py e --ps (translate/scale separati da transform)
  function aggCornici(root) {
    if (modo !== "full") return;
    sotto(".tavola-foto, .scatto-foto", root).forEach((c) => {
      if (c.closest(".pizza-stagione, [data-no-parallax]") || !nuovo(c, "corn")) return;
      c.setAttribute("data-parallasse", "");
      const amp = () => { const h = c.offsetHeight; return h < 320 ? 0 : Math.min(36, h * 0.05); };
      dentro(() => g.fromTo(c, { "--py": () => amp() + "px" }, {
        "--py": () => -amp() + "px", ease: "none",
        scrollTrigger: { trigger: c, start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true,
          onRefresh: () => { const h = c.offsetHeight || 1, a = amp(); c.style.setProperty("--ps", a ? (1 + (2 * a + 2) / h).toFixed(4) : 1); } }
      }));
    });
  }

  // ---- data-parallax="0.2": l'elemento scorre più lento (positivo) o più veloce (negativo); solo full ----
  // corsa totale = valore × altezza dello schermo; usa transform: metterlo su un elemento senza altre animazioni
  function aggParallax(root) {
    if (modo !== "full") return;
    sotto("[data-parallax]", root).forEach((el) => {
      if (!nuovo(el, "par")) return;
      const s = parseFloat(el.dataset.parallax) || 0.2;
      dentro(() => g.fromTo(el, { y: () => s * innerHeight * 0.5 }, {
        y: () => -s * innerHeight * 0.5, ease: "none",
        scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true }
      }));
    });
  }

  // ---- data-zoom="1.15": la foto parte ingrandita e torna a 1 mentre entra (data-zoom-fine="1.05" per un altro arrivo) ----
  // su una cornice agisce sull'img/video dentro (variabile --zoom), su un'img/video direttamente
  function aggZoom(root) {
    if (modo !== "full" && modo !== "light") return;
    if (matchMedia(MQ.reduced).matches) return;          // "riduci movimento": niente zoom
    sotto("[data-zoom]", root).forEach((el) => {
      if (!nuovo(el, "zoom")) return;
      let da = parseFloat(el.dataset.zoom) || 1.15, a = parseFloat(el.dataset.zoomFine) || 1;
      if (modo === "light") { da = 1 + (da - 1) / 2; a = 1 + (a - 1) / 2; }
      dentro(() => g.fromTo(el, { "--zoom": da }, {
        "--zoom": a, ease: "none",
        scrollTrigger: { trigger: el, start: el.dataset.zoomStart || "top bottom", end: el.dataset.zoomEnd || "bottom 40%", scrub: modo === "full" ? 0.6 : true }
      }));
    });
  }

  // ---- data-magnetic="0.3": il pulsante segue un poco il cursore (solo full). Automatico su .btn grandi ----
  function aggMagnetici(root) {
    if (modo !== "full") return;
    sotto("[data-magnetic], .btn:not(.btn--sm):not([data-magnetic='no'])", root).forEach((el) => {
      if (el.dataset.magnetic === "no" || !nuovo(el, "mag")) return;
      const forza = parseFloat(el.dataset.magnetic) || 0.3;
      el.setAttribute("data-magnetico", "");
      const p = { x: 0, y: 0 };
      const scrivi = () => { el.style.setProperty("--mx", p.x.toFixed(2) + "px"); el.style.setProperty("--my", p.y.toFixed(2) + "px"); };
      const qx = g.quickTo(p, "x", { duration: 0.6, ease: "power3", onUpdate: scrivi });
      const qy = g.quickTo(p, "y", { duration: 0.6, ease: "power3", onUpdate: scrivi });
      const muovi = (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        qx(tra(-r.width * 0.3, r.width * 0.3, dx * forza)); qy(tra(-r.height * 0.4, r.height * 0.4, dy * forza));
      };
      const via = () => { qx(0); qy(0); };
      el.addEventListener("pointermove", muovi);
      el.addEventListener("pointerleave", via);
      dentro(() => () => {          // pulizia alla chiusura del contesto
        el.removeEventListener("pointermove", muovi); el.removeEventListener("pointerleave", via);
        el.removeAttribute("data-magnetico"); el.style.removeProperty("--mx"); el.style.removeProperty("--my");
      });
    });
  }

  // ---- data-spotlight: una luce lime morbida segue il cursore (solo full). Automatico sulle sezioni notte ----
  function aggSpotlight(root) {
    if (modo !== "full") return;
    sotto("[data-spotlight], main [data-tono='notte'], .footer[data-tono='notte']", root).forEach((el) => {
      if (el.dataset.spotlight === "no" || el.closest(".lightbox, .indice") || !nuovo(el, "spot")) return;
      el.setAttribute("data-luce", "");
      let raf = 0, ex = 0, ey = 0;
      const scrivi = () => {
        raf = 0;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--sx", (ex - r.left).toFixed(0) + "px");
        el.style.setProperty("--sy", (ey - r.top).toFixed(0) + "px");
      };
      const muovi = (e) => { ex = e.clientX; ey = e.clientY; if (!raf) raf = requestAnimationFrame(scrivi); };
      const entra = (e) => { muovi(e); el.classList.add("luce-on"); };
      const esce = () => el.classList.remove("luce-on");
      el.addEventListener("pointermove", muovi);
      el.addEventListener("pointerenter", entra);
      el.addEventListener("pointerleave", esce);
      dentro(() => () => {
        el.removeEventListener("pointermove", muovi); el.removeEventListener("pointerenter", entra); el.removeEventListener("pointerleave", esce);
        el.removeAttribute("data-luce"); el.classList.remove("luce-on");
      });
    });
  }

  // ---- data-marquee="60": nastro infinito (px al secondo; data-marquee-dir="-1" verso destra) ----
  // Struttura: <div data-marquee><div class="marquee-riga">…</div></div> (se manca la riga la crea).
  // Le copie sono aria-hidden e inert. Con "riduci movimento" la riga resta ferma e va a capo.
  function aggMarquee(root) {
    if (modo !== "full" && modo !== "light") return;
    sotto("[data-marquee]", root).forEach((box) => {
      if (!nuovo(box, "marq")) return;
      let riga = box.querySelector(":scope > .marquee-riga, :scope > .marquee-binario > .marquee-riga");
      if (!riga) { riga = document.createElement("div"); riga.className = "marquee-riga"; riga.append(...box.childNodes); box.append(riga); }
      const binario = document.createElement("div");
      binario.className = "marquee-binario";
      riga.before(binario); binario.append(riga);
      box.classList.add("in-moto");
      const vel = parseFloat(box.dataset.marquee) || 60, verso = box.dataset.marqueeDir === "-1" ? 1 : -1;
      let tl = null, copie = [];
      const costruisci = () => {
        if (tl) tl.kill();
        copie.forEach((c) => c.remove()); copie = [];
        const w = riga.getBoundingClientRect().width + (parseFloat(getComputedStyle(binario).columnGap) || 0);
        if (w < 10) return;
        const n = Math.max(1, Math.ceil((box.clientWidth * 2) / w));
        for (let i = 0; i < n; i++) {
          const c = riga.cloneNode(true);
          c.setAttribute("aria-hidden", "true"); c.inert = true;
          c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
          binario.append(c); copie.push(c);
        }
        tl = g.fromTo(binario, { x: verso < 0 ? 0 : -w }, { x: verso < 0 ? -w : 0, duration: w / vel, ease: "none", repeat: -1 });
      };
      costruisci();
      let wPrima = box.clientWidth;
      const ro = window.ResizeObserver ? new ResizeObserver(() => { if (Math.abs(box.clientWidth - wPrima) > 2) { wPrima = box.clientWidth; costruisci(); } }) : null;
      if (ro) ro.observe(box);
      // fermo fuori schermo; con il mouse accelera con la velocità dello scroll
      const st = ST.create({ trigger: box, start: "top bottom", end: "bottom top",
        onToggle: (s) => tl && (s.isActive ? tl.play() : tl.pause()),
        onUpdate: (s) => {
          if (!tl || modo !== "full") return;
          const k = 1 + Math.min(3, Math.abs(s.getVelocity()) / 900);
          g.to(tl, { timeScale: k, duration: 0.2, overwrite: true, onComplete: () => g.to(tl, { timeScale: 1, duration: 0.8 }) });
        } });
      if (box.hasAttribute("data-marquee-pausa")) {
        box.addEventListener("pointerenter", () => tl && g.to(tl, { timeScale: 0, duration: 0.4, overwrite: true }));
        box.addEventListener("pointerleave", () => tl && g.to(tl, { timeScale: 1, duration: 0.4, overwrite: true }));
      }
      dentro(() => () => {
        if (tl) tl.kill(); st.kill(); if (ro) ro.disconnect();
        copie.forEach((c) => c.remove());
        binario.before(riga); binario.remove();
        box.classList.remove("in-moto");
      });
    });
  }

  // ---- data-pin="+=100%": l'elemento resta fermo per quella corsa (solo full). Scrive --progresso (0–1)
  //      sull'elemento ed emette l'evento "pin-progresso" (detail: progresso) ----
  function aggPin(root) {
    if (modo !== "full") return;
    sotto("[data-pin]", root).forEach((el) => {
      if (!nuovo(el, "pin")) return;
      pin(el, { end: el.dataset.pin || "+=100%" });
    });
  }

  // ---- data-horizontal: galleria che scorre di lato mentre si scende (solo full: fissata + scrub).
  //      Il binario è [data-horizontal-binario] o il primo figlio. Altrove: scroll orizzontale nativo con snap ----
  function aggOrizzontale(root) {
    if (modo !== "full") return;
    sotto("[data-horizontal]", root).forEach((box) => {
      if (!nuovo(box, "oriz")) return;
      const binario = box.querySelector("[data-horizontal-binario]") || box.firstElementChild;
      if (!binario) return;
      box.classList.add("in-moto");
      // le foto entrano di lato con un transform: il lazy-load del browser non sempre le vede in tempo
      box.querySelectorAll("img[loading='lazy']").forEach((i) => { i.loading = "eager"; });
      const corsa = () => Math.max(0, binario.scrollWidth - box.clientWidth);
      dentro(() => {
        const t = g.to(binario, { x: () => -corsa(), ease: "none",
          scrollTrigger: { trigger: box, start: box.dataset.horizontalStart || "center center", end: () => "+=" + corsa(),
            pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true } });
        box._vespaOrizzontale = t;             // containerAnimation per trigger annidati
        return () => { box.classList.remove("in-moto"); delete box._vespaOrizzontale; };
      });
    });
  }

  // ---- link di testo: il testo in uno span (la sottolineatura si disegna solo sotto le parole); solo full ----
  function aggLink(root) {
    if (modo !== "full") return;
    sotto(".link", root).forEach((a) => {
      if (a._vespaLink) return;
      a._vespaLink = true;
      [...a.childNodes].forEach((n) => {
        if (n.nodeType !== 3 || !n.textContent.trim()) return;
        const s = document.createElement("span");
        s.className = "link-testo"; n.replaceWith(s); s.append(n);
      });
    });
  }

  function applica(root = document) {
    if (modo === "reduced" || modo === "off" || modo === "spento") return;
    [aggSplit, aggComparse, aggVoci, aggStagger, aggContatori, aggCornici, aggParallax, aggZoom,
     aggMagnetici, aggSpotlight, aggMarquee, aggPin, aggOrizzontale, aggLink].forEach((f) => prova(f.name, () => f(root)));
  }

  /* ---------- pin e scrub programmatici (anche per js/home.js) ---------- */
  // pin(el, { end, start, onUpdate(p), pinSpacing }) → ScrollTrigger, oppure null fuori da "full"
  function pin(el, o = {}) {
    if (modo !== "full" || !ST || !el) return null;
    let st = null;
    dentro(() => {
      st = ST.create({ trigger: el, start: o.start || "top top+=" + hHeader(), end: o.end || "+=100%", pin: true,
        pinSpacing: o.pinSpacing !== false, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (s) => {
          el.style.setProperty("--progresso", s.progress.toFixed(4));
          el.dispatchEvent(new CustomEvent("pin-progresso", { detail: s.progress }));
          if (o.onUpdate) o.onUpdate(s.progress, s);
        } });
    });
    return st;
  }
  // scrub(el, { start, end, onUpdate(p) }) → ScrollTrigger in ogni modo con GSAP (anche "reduced":
  // lo scroll lo comanda l'utente); null senza GSAP
  function scrub(el, o = {}) {
    if (!ST || !el) return null;
    let st = null;
    const crea = () => {
      st = ST.create({ trigger: el, start: o.start || "top bottom", end: o.end || "bottom top", invalidateOnRefresh: true,
        onUpdate: (s) => { if (o.onUpdate) o.onUpdate(s.progress, s); },
        onRefresh: (s) => { if (o.onUpdate) o.onUpdate(s.progress, s); } });
    };
    // fuori dai contesti: sopravvive ai cambi di modo
    crea();
    return st;
  }

  /* ---------- refresh rimandato (font, immagini, 3D, listino che cambia altezza) ---------- */
  let tRefresh = 0;
  const refresh = (ms = 200) => {
    if (!ST) return;
    clearTimeout(tRefresh);
    tRefresh = setTimeout(() => { prova("refresh", () => ST.refresh()); sveglia(); }, ms);
  };

  /* =========================================================
     Header: si stringe dopo i primi 80 px, si nasconde scendendo e torna salendo.
     Con "riduci movimento" si stringe ma non si nasconde.
     ========================================================= */
  (function header() {
    let yPrima = scrollY, nascosto = false, stretto = null;
    const hdr = () => document.querySelector(".header");
    const bloccato = () => html.style.overflow === "hidden" || (hdr() && !!hdr().querySelector(":focus-visible")) ||
      !!document.querySelector(".lightbox.aperta");
    const metti = (via) => { if (via !== nascosto) { nascosto = via; html.classList.toggle("header-via", via); } };
    const giro = () => {
      const y = Math.max(0, scrollY), d = y - yPrima;
      const s = y > 80;
      if (s !== stretto) { stretto = s; html.classList.toggle("header-stretto", s); }
      const puoNascondere = !matchMedia(MQ.reduced).matches && !bloccato();
      if (y < 160 || !puoNascondere) metti(false);
      else if (d > 6) metti(true);
      else if (d < -6) metti(false);
      if (Math.abs(d) > 6 || y < 160) yPrima = y;
    };
    let chiesto = false;
    addEventListener("scroll", () => { if (!chiesto) { chiesto = true; requestAnimationFrame(() => { chiesto = false; giro(); }); } }, { passive: true });
    document.addEventListener("focusin", (e) => { const h = hdr(); if (h && h.contains(e.target) && e.target.matches(":focus-visible")) metti(false); });
    giro();
  })();

  /* =========================================================
     Contesti
     ========================================================= */
  function apriLenis() {
    if (!LenisC || lenis) return;
    lenis = new LenisC({
      duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true, syncTouch: false, autoRaf: false, autoResize: true, allowNestedScroll: true,
      prevent: (n) => !!(n.closest && n.closest(".indice, .lightbox, [data-lenis-prevent]"))
    });
    const raf = (t) => lenis && lenis.raf(t * 1000);
    lenis.on("scroll", ST.update);
    g.ticker.add(raf);
    g.ticker.lagSmoothing(0);
    // Indice o lightbox aperti (html overflow hidden): lo scroll morbido si ferma
    const mo = new MutationObserver(() => { if (!lenis) return; html.style.overflow === "hidden" ? lenis.stop() : lenis.start(); });
    mo.observe(html, { attributes: true, attributeFilter: ["style"] });
    // ancore interne: scroll morbido sotto l'header, poi il fuoco (il link "Vai al contenuto" resta nativo)
    const ancora = (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || !lenis || a.classList.contains("salta") || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      const t = id && document.getElementById(id);
      if (!t) return;
      e.preventDefault();
      lenis.scrollTo(t, { offset: -(hHeader() + 16), onComplete: () => { if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); } });
      history.pushState(null, "", "#" + id);
    };
    document.addEventListener("click", ancora);
    return () => {
      document.removeEventListener("click", ancora);
      mo.disconnect();
      g.ticker.remove(raf);
      g.ticker.lagSmoothing(500, 33);
      lenis.destroy(); lenis = null;
    };
  }

  function entrataIniziale() {
    const entra = $$("[data-entra]");
    if (entra.length) g.fromTo(entra, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: "expo.out", stagger: 0.07, delay: 0.12, clearProps: "opacity,visibility,transform" });
    // la foto di copertina è già piena (LCP): si assesta solo l'immagine dentro la cornice
    const cop = document.querySelector(".tavola--copertina img");
    if (cop) g.fromTo(cop, { scale: 1.07 }, { scale: 1, duration: 1.8, ease: "expo.out", clearProps: "transform" });
  }

  function chiudiContesto() {
    mostraTutto();
    $$("[data-contato]").forEach((el) => { if (el._vespaFinale) el.textContent = el._vespaFinale; });
    divisi.forEach((s) => prova("revert", () => s.revert()));
    divisi.clear();
    $$("[data-diviso]").forEach((h) => h.removeAttribute("data-diviso"));
    html.classList.remove("motion", "motion-full", "motion-telefono");
    ctx = null;
  }

  function avviaContesti() {
    const mm = g.matchMedia();
    mm.add(MQ.full, (c) => {
      ctx = c; modo = "full";
      html.classList.add("motion", "motion-full");
      const chiudiLenis = apriLenis();
      prova("entrata", entrataIniziale);
      applica(document);
      refresh(50);
      return () => { if (chiudiLenis) chiudiLenis(); chiudiContesto(); };
    });
    mm.add(MQ.light, (c) => {
      ctx = c; modo = "light";
      html.classList.add("motion", "motion-telefono");
      applica(document);
      refresh(50);
      misuraFotogrammi(mm);
      return chiudiContesto;
    });
    return mm;
  }

  /* ---- risparmio energetico sul telefono ----
     Con il risparmio energetico il telefono scende a 30 fotogrammi al secondo: le comparse arriverebbero
     a scatti. Dopo il caricamento si misurano 24 fotogrammi: se anche i più corti (il quinto più breve)
     superano i 26 ms si spegne tutto e resta visibile, come con "riduci movimento". */
  let misurato = false;
  function misuraFotogrammi(mm) {
    if (misurato || !window.requestAnimationFrame) return;
    misurato = true;
    const misura = () => {
      const passi = []; let prima = 0;
      const giro = (t) => {
        if (prima) passi.push(t - prima);
        prima = t;
        if (passi.length < 48) { requestAnimationFrame(giro); return; }
        passi.sort((a, b) => a - b);
        // 30 fps veri: quasi tutti i fotogrammi durano ~33 ms. Un caricamento a scatti ne ha anche da 16 ms:
        // si guarda il quarto più veloce, così qualche scatto della pagina non spegne il movimento per sbaglio
        if (passi[12] > 30 && modo === "light") {
          mm.revert();
          modo = "spento";
          html.classList.add("motion-spento");
        }
      };
      requestAnimationFrame(giro);
    };
    // un po' dopo il caricamento: subito dopo il telefono sta ancora decodificando foto e video
    if (document.readyState === "complete") setTimeout(misura, 1500);
    else addEventListener("load", () => setTimeout(misura, 1500), { once: true });
  }

  /* ---------- avvio ---------- */
  if (g && ST) {
    const plugin = [ST]; if (Split) plugin.push(Split);
    g.registerPlugin(...plugin);
    ST.config({ ignoreMobileResize: true });
    g.defaults({ ease: "power3.out" });
    // ScrollTrigger misura male se il CSS fa lo scroll "smooth" (base.css): un refresh a pagina scesa
    // (immagine caricata, font) sposterebbe inizio e fine. Con GSAP il CSS resta "auto" (animazioni.css)
    // e le ancore interne scorrono morbide da qui (con Lenis le gestisce apriLenis).
    html.classList.add("scroll-gsap");
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || lenis || a.classList.contains("salta") || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      const t = id && document.getElementById(id);
      if (!t || matchMedia(MQ.reduced).matches) return;      // ridotto: salto nativo, come prima
      e.preventDefault();
      scrollTo({ top: t.getBoundingClientRect().top + scrollY - (hHeader() + 16), behavior: "smooth" });
      history.pushState(null, "", "#" + id);
      if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
      t.focus({ preventScroll: true });
    });
    try { avviaContesti(); } catch (err) { console.warn("Motion non avviato:", err); chiudiContesto(); modo = "off"; }
    // misure da rifare: font, immagini, scene 3D pronte, pagina che cambia altezza
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => refresh(0));
    addEventListener("load", () => refresh(0), { once: true });
    document.addEventListener("load", (e) => { if (e.target && e.target.tagName === "IMG") refresh(300); }, true);
    document.addEventListener("scena-pronta", () => refresh(100), true);
    if (window.ResizeObserver) { let hPrima = 0; new ResizeObserver(() => { const h = document.body.scrollHeight; if (Math.abs(h - hPrima) > 40) { hPrima = h; refresh(250); } }).observe(document.body); }
    ST.addEventListener("scrollEnd", controlla);
  } else modo = "off";

  /* =========================================================
     API
     ========================================================= */
  const anima = () => !!g && (modo === "full" || modo === "light");
  window.Motion = {
    pronto: true,
    get modo() { return modo; },
    // l'indicatore delle schede scivola sotto la scheda scelta
    indicatore(el, x, w) {
      if (anima()) g.to(el, { x, width: w, duration: 0.5, ease: "expo.out", overwrite: true });
      else { el.style.transform = `translateX(${x}px)`; el.style.width = w + "px"; }
    },
    // cambio di categoria nel listino: le voci nuove entrano quando arrivano a schermo
    voci(root) { if (anima()) aggVoci(root); refresh(100); },
    apriIndice(el) {
      if (!anima()) return;
      g.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.28, ease: "power2.out", clearProps: "opacity,visibility" });
      const righe = el.querySelectorAll("li, .indice-piede");
      if (righe.length) g.fromTo(righe, { y: 28, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: "expo.out", stagger: 0.05, delay: 0.06, clearProps: "transform,opacity,visibility" });
    },
    apriFoto(box, img) {
      if (!anima()) return;
      g.fromTo(box, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: "power2.out", clearProps: "opacity,visibility" });
      g.fromTo(img, { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "expo.out", clearProps: "opacity,visibility,transform" });
    },
    cambiaFoto(img, verso) {
      if (!anima()) return;
      g.fromTo(img, { autoAlpha: 0, x: verso * 24 }, { autoAlpha: 1, x: 0, duration: 0.45, ease: "expo.out", overwrite: true, clearProps: "opacity,visibility,transform" });
    },
    numero(el, da, a) { if (el && anima()) conta(el, da, a, 0.7); },
    // agganci su HTML aggiunto dopo (es. listino riscritto, schede di stagione)
    scan(root) { applica(root || document); refresh(150); },
    refresh,
    pin, scrub,
    mostraTutto
  };

  /* ---------- Vespa.scroll, Vespa.ticker, Vespa.gsap ---------- */
  const ascoltatori = new Set();
  let yS = scrollY, tS = performance.now(), velS = 0;
  addEventListener("scroll", () => {
    const t = performance.now(), y = scrollY;
    velS = lenis ? lenis.velocity * 60 : ((y - yS) / Math.max(1, t - tS)) * 1000;
    const dir = y >= yS ? 1 : -1;
    yS = y; tS = t;
    if (!ascoltatori.size) return;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const stato = { y, velocita: velS, direzione: dir, progresso: tra(0, 1, y / max) };
    ascoltatori.forEach((fn) => prova("scroll.su", () => fn(stato)));
  }, { passive: true });
  const scroll = {
    get lenis() { return lenis; },
    get modo() { return modo; },
    // to(destinazione: numero | elemento | selettore, { offset, immediate, duration, onComplete })
    to(dest, o = {}) {
      const el = typeof dest === "string" ? document.querySelector(dest) : dest;
      const off = o.offset !== undefined ? o.offset : -(hHeader() + 16);
      if (lenis) { lenis.scrollTo(el, Object.assign({}, o, { offset: off })); return; }
      const y = typeof el === "number" ? el : el && el.getBoundingClientRect ? el.getBoundingClientRect().top + scrollY + off : null;
      if (y === null) return;
      const ridotto = o.immediate || matchMedia(MQ.reduced).matches;
      scrollTo({ top: y, behavior: ridotto ? "auto" : "smooth" });
      if (o.onComplete) setTimeout(o.onComplete, ridotto ? 0 : 600);
    },
    stop() { if (lenis) lenis.stop(); },
    start() { if (lenis) lenis.start(); },
    // su(fn): fn({ y, velocita (px/s), direzione (1 giù, -1 su), progresso 0–1 }) a ogni scroll → funzione per staccarsi
    su(fn) { ascoltatori.add(fn); return () => ascoltatori.delete(fn); },
    velocita() { return velS; }
  };
  const ticker = {
    // add(fn): fn(tempoSecondi, deltaMs) a ogni fotogramma (gsap.ticker, oppure requestAnimationFrame) → funzione per staccarsi
    add(fn) {
      if (g) { g.ticker.add(fn); return () => g.ticker.remove(fn); }
      let id = 0, prima = performance.now(), via = false;
      const giro = (t) => { if (via) return; fn(t / 1000, t - prima); prima = t; id = requestAnimationFrame(giro); };
      id = requestAnimationFrame(giro);
      return () => { via = true; cancelAnimationFrame(id); };
    }
  };
  const pubblica = () => { const v = V(); if (v) { v.scroll = scroll; v.ticker = ticker; v.gsap = g || null; v.ScrollTrigger = ST || null; } };
  pubblica();
  document.dispatchEvent(new CustomEvent("motion-pronto", { detail: window.Motion }));
})();
