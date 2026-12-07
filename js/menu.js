/* =========================================================
   Pagina Menu: il listino disegnato da data/menu.js.
   - schede delle categorie (Vespa.schede, con roving tabindex)
   - ricerca su nomi e ingredienti: campo nella barra sul computer,
     lente che apre il campo sopra le schede sul telefono (sotto i 720 px)
   - esito della ricerca letto dagli screen reader ([data-esito], dopo 300 ms)
   - in cima: il riquadro della stagione e le pizze di stagione
     (stagione.pizze + le voci con stagionale: true)
   Niente numeri sulle voci: la numerazione della lavagna in negozio non corrisponde.
   Le foto (.foto-btn) le apre la lightbox di main.js con un clic qualsiasi.
   Movimento (js/motion.js, agganci in COME_AGGIORNARE.md):
   - titoli delle categorie con data-split="words", prezzi con data-counter (la cifra sola,
     " euro" per gli screen reader resta fuori), voci scaglionate (data-entrata, da motion.js);
   - cambio di scheda sul computer: il foglio sfuma via e torna, poi Motion.scan sulle voci nuove;
   - computer ("full"): la testa della categoria resta in cima (CSS sticky) mentre le sue voci
     scorrono, e un filo lime sotto il titolo si disegna con lo scroll (--letto, Motion.scrub).
   Usa window.Vespa (js/main.js), che deve essere caricato prima.
   ========================================================= */
(function () {
  const V = window.Vespa;
  if (!V) return;
  const { M, $, $$, esc, icon, prezzo, glifi, breve, maiuscola, pizzeStagione, riduci } = V;
  const root = $("#listino");
  if (!root) return;

  /* ---------- Dati ---------- */
  const S = M.stagione || {};
  // in cima le pizze di stagione, se ce ne sono; le categorie vuote non compaiono
  const categorie = (pizzeStagione.length ? [{ id: "stagione", nome: "Pizze di stagione", pizze: pizzeStagione }] : [])
    .concat(M.categorie).filter((c) => c.pizze && c.pizze.length);
  const classica = (M.formati || []).find((f) => f.id === "classica");
  const conta = (n) => (n === 1 ? "1 voce" : n + " voci");
  // testo per la ricerca: minuscolo e senza accenti ("jalapenos" trova "Jalapeños")
  const piano = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const passa = (p, q) => !q ||
    piano(p.nome + " " + (p.ingredienti || []).join(" ") + " " + (p.tag || []).join(" ")).includes(q);
  const haPrezzo = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));
  // il prezzo: la cifra conta da sola (data-counter), " euro" resta per gli screen reader
  const cifra = (n) => prezzo(n).replace(/^([\d.,]+)/, '<span class="prezzo-cifra" data-counter data-counter-durata="0.9">$1</span>');

  /* ---------- Markup ---------- */
  // una voce: nome, glifi V/P, foto, puntini guida, prezzo; sotto gli ingredienti
  const voce = (p) => `
    <div class="voce">
      <div class="riga"><span class="nome">${esc(p.nome)}</span>${glifi(p)}${p.foto
        ? `<button class="foto-btn" type="button" data-foto="${esc(p.foto)}" data-nome="${esc(p.nome)}" aria-label="Apri la foto: ${esc(p.nome)}">${icon("camera")}</button>`
        : ""}<span class="puntini" aria-hidden="true"></span><span class="prezzo">${haPrezzo(p.prezzo) ? cifra(Number(p.prezzo)) : ""}</span></div>
      ${p.ingredienti && p.ingredienti.length ? `<p class="ingr">${esc(p.ingredienti.join(", "))}</p>` : ""}
    </div>`;

  const categoria = (c, lista) => {
    const id = esc(c.id);
    const meta = conta(lista.length) + (c.id === "classiche" && classica ? ` · classica ${classica.cm} cm` : "") + " · prezzi in €";
    return `
    <section class="categoria" id="cat-${id}" aria-labelledby="cat-${id}-t">
      <div class="categoria-testa"><h3 id="cat-${id}-t" data-split="words">${esc(c.nome)}</h3><p class="categoria-meta">${meta}</p></div>
      <div class="voci">${lista.map(voce).join("")}</div>
    </section>`;
  };

  // il riquadro della stagione: nome, ingredienti da aggiungere, nota
  const stagioneBox = () => (S.nome ? `
    <div class="stagione-box">
      <p class="stagione-nome">${esc(S.nome)}</p>
      ${S.ingredienti && S.ingredienti.length ? `<p class="stagione-ingr">${esc(S.ingredienti.map(maiuscola).join(" · "))}</p>` : ""}
      ${S.nota ? `<p class="nota">${esc(S.nota)}</p>` : ""}
    </div>` : "");

  /* ---------- Disegno del listino ---------- */
  let cat = "tutte", testo = "";
  const M0 = () => window.Motion || null;
  const pieno = () => !!(M0() && M0().modo === "full" && V.gsap);
  // scrive il listino; ritorna quante voci sono a schermo (per l'esito)
  function scrivi() {
    const q = piano(testo);
    let n = 0;
    const html = categorie.filter((c) => cat === "tutte" || c.id === cat).map((c) => {
      const lista = c.pizze.filter((p) => passa(p, q));
      n += lista.length;
      return lista.length ? categoria(c, lista) : "";
    }).join("");
    const box = cat === "tutte" && !q ? stagioneBox() : "";
    root.innerHTML = box + (html || `<p class="vuoto">Nessuna voce con “${esc(testo)}”</p>`);
    legaTeste();
    return n;
  }
  // anima: cambio di scheda (le voci nuove entrano scaglionate); senza: ricerca, tutto subito
  let tFoglio = 0;
  function disegna(anima) {
    const m = M0();
    if (!anima || !m) return scrivi();
    const g = V.gsap;
    if (!pieno()) { const n = scrivi(); m.scan(root); return n; }
    // computer: il foglio sfuma via, si riscrive e torna; la rete di sicurezza lo rimette visibile comunque
    clearTimeout(tFoglio);
    tFoglio = setTimeout(() => g.set(root, { clearProps: "opacity" }), 900);
    g.to(root, { opacity: 0, duration: 0.16, ease: "power1.in", overwrite: true, onComplete: () => {
      scrivi(); m.scan(root);
      g.to(root, { opacity: 1, duration: 0.25, ease: "power2.out", clearProps: "opacity" });
    } });
  }

  /* ---------- Teste delle categorie (solo computer, modo "full") ----------
     La testa resta sotto la barra (CSS sticky in menu.css) finché la categoria scorre;
     --letto (0–1) disegna il filo lime sotto il titolo, .in-cima mentre è ferma in alto. */
  let legami = [];
  const sezione = $(".listino-sezione");
  const barra = $(".barra");
  const barraH = () => (barra ? barra.offsetHeight : 60);
  function legaTeste() {
    legami.forEach((st) => st && st.kill());
    legami = [];
    const m = M0();
    if (!m || m.modo !== "full" || !m.scrub) return;
    $$(".categoria", root).forEach((sec) => {
      const testa = $(".categoria-testa", sec);
      if (!testa) return;
      const cima = () => V.hHeader() + barraH();
      legami.push(m.scrub(sec, {
        start: () => "top top+=" + cima(),
        end: () => "bottom top+=" + (cima() + testa.offsetHeight),
        onUpdate: (p, st) => {
          testa.style.setProperty("--letto", p.toFixed(4));
          // ferma davvero in alto? (con l'header nascosto si ferma più su: lo dice il CSS, non la corsa)
          const ferma = p < 1 && sec.getBoundingClientRect().top < testa.getBoundingClientRect().top - 1;
          testa.classList.toggle("in-cima", ferma);
        }
      }));
    });
  }
  // l'altezza della barra decide dove si fermano le teste (CSS: --h-barra)
  const misuraBarra = () => { if (sezione) sezione.style.setProperty("--h-barra", barraH() + "px"); };
  misuraBarra();
  if (barra && window.ResizeObserver) new ResizeObserver(misuraBarra).observe(barra);

  // esito per gli screen reader, solo quando si smette di scrivere
  const esito = $("[data-esito]");
  let attesa = 0;
  const annuncia = (n) => {
    if (!esito) return;
    clearTimeout(attesa);
    attesa = setTimeout(() => (esito.textContent = n ? conta(n) : `Nessuna voce con “${testo}”`), 300);
  };

  // cambiando categoria in fondo alla pagina, si torna all'inizio del foglio (sotto la barra)
  const foglio = root.closest(".carta-menu") || root;
  const portaSu = () => {
    const sotto = barra ? barra.getBoundingClientRect().bottom : V.hHeader();
    if (foglio.getBoundingClientRect().top >= sotto) return;
    // con Lenis attivo lo scroll lo fa Lenis (scrollIntoView liscio litigherebbe con lo scroll morbido)
    if (V.scroll && V.scroll.to) V.scroll.to(foglio, { offset: -(V.hHeader() + barraH() + 8), immediate: riduci });
    else foglio.scrollIntoView({ block: "start", behavior: riduci ? "auto" : "smooth" });
  };

  /* ---------- Schede delle categorie ---------- */
  const schede = $("#schede");
  V.schede(schede, [{ id: "tutte", label: "Tutto" }].concat(categorie.map((c) => ({ id: c.id, label: esc(breve(c.nome)), extra: c.pizze.length }))),
    "tutte", (id) => { cat = id; disegna(true); portaSu(); }, root);   // root (#listino) è il tabpanel

  /* ---------- Ricerca ---------- */
  const campo = $("#cerca");
  if (campo) campo.addEventListener("input", () => { testo = campo.value.trim(); annuncia(disegna(false)); });

  // telefono: la lente apre il campo sopra le schede; Esc o campo vuoto quando si esce lo richiudono
  const apri = $(".cerca-apri");
  const stretto = matchMedia("(max-width: 719px)");
  // fuoco: true = aprendo, il cursore va nel campo; chiudendo, torna sulla lente
  const espandi = (si, fuoco = true) => {
    if (!barra || !apri) return;
    if (barra.classList.contains("cerca-aperta") === si) return;
    barra.classList.toggle("cerca-aperta", si);
    apri.setAttribute("aria-expanded", si);
    // aperta, la lente diventa una X che chiude: senza, al telefono si restava con le schede coperte
    apri.setAttribute("aria-label", si ? "Chiudi la ricerca" : "Cerca nel listino");
    apri.innerHTML = icon(si ? "x" : "search");
    // le schede coperte dal campo non devono prendere il fuoco
    if (schede) schede.inert = si;
    if (!fuoco) return;
    if (si) campo.focus();
    else if (stretto.matches) apri.focus();
  };
  if (apri && campo) {
    // Esc o la X svuotano la ricerca e chiudono: il listino torna intero
    const chiudi = () => {
      if (campo.value) { campo.value = ""; testo = ""; annuncia(disegna(false)); }
      espandi(false);
    };
    apri.addEventListener("click", () => (barra.classList.contains("cerca-aperta") ? chiudi() : espandi(true)));
    campo.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !stretto.matches || !barra.classList.contains("cerca-aperta")) return;
      e.preventDefault();
      chiudi();
    });
    // campo vuoto quando si esce: si richiude. Un attimo dopo, così un tocco sulla X non lo riapre
    campo.addEventListener("blur", () => setTimeout(() => {
      if (!campo.value.trim() && document.activeElement !== campo) espandi(false, false);
    }, 150));
    // schermo largo: il campo è sempre visibile e le schede tornano attive;
    // di nuovo stretto con una ricerca in corso: il campo resta aperto (senza spostare il fuoco)
    stretto.addEventListener("change", (e) => {
      if (!e.matches) espandi(false, false);
      else if (campo.value.trim()) espandi(true, false);
    });
  }

  /* ---------- Legenda: "Con foto" solo se almeno una voce ha la foto ---------- */
  const conFoto = categorie.some((c) => c.pizze.some((p) => p.foto));
  $$("[data-legenda-foto]").forEach((el) => (el.hidden = !conFoto));

  disegna(false);
  // motion.js arriva dopo: le teste si legano quando c'è, e si rilegano se cambia il modo (finestra, impostazioni)
  if (V.quandoMotion) V.quandoMotion((m) => {
    if (!m) return;
    legaTeste();
    ["(hover: hover) and (pointer: fine) and (min-width: 760px)", "(prefers-reduced-motion: reduce)"].forEach((q) => {
      const mq = matchMedia(q);
      if (mq.addEventListener) mq.addEventListener("change", () => setTimeout(legaTeste, 60));
    });
  });
})();
