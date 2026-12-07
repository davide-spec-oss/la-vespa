/* =========================================================
   Script comune (core). Legge i dati da:
     data/info.js  (contatti, orari)   → window.INFO
     data/menu.js  (listino, formati)  → window.MENU
     data/foto.js  (galleria, logo)    → window.FOTO
   Disegna header, Indice, footer; riempie i segnaposto;
   galleria e lightbox; formati; carica il 3D (js/pizza3d.js).
   Le pagine hanno poi il loro script (js/home.js, js/menu.js, js/contatti.js),
   le animazioni stanno in js/motion.js (GSAP, ScrollTrigger, SplitText, Lenis).

   API esposta per gli script di pagina: window.Vespa = {
     I, M, F                      dati (INFO, MENU, FOTO)
     $(sel, root), $$(sel, root)  querySelector / array di querySelectorAll
     esc(s)                       testo sicuro per HTML e attributi
     maiuscola(s)                 prima lettera maiuscola
     icon(nome)                   <svg class="icon"> (phone, pin, mail, clock, bike, search, menu,
                                  righe, x, left, right, arrow, camera, move, arrowdown)
     icone(root)                  applica data-icon / data-icon-dopo dentro root (una volta sola)
     euro(n)                      7.5 → "7,50 €"
     prezzo(n)                    7.5 → '7,50<span class="sr"> euro</span>'
     riduci                       true se prefers-reduced-motion (letto al caricamento)
     tabella(righe)               righe = [[sinistra, destra, classeRiga?], …] → .tabella
     orari(), consegna()          tabelle pronte da data/info.js e data/menu.js
     statoApertura()              → { aperto, testo, breve }
     aggiornaStato()              riscrive [data-stato], [data-stato-breve], [data-quando]
     quando()                     "Stasera" / "Domani" / "Martedì"
     glifi(p)                     glifi V/P dai tag della pizza
     breve(nomeCategoria)         "Pizze classiche" → "Classiche", "Speciali con pesce" → "Con pesce"
     tutte                        tutte le voci del listino (array piatto)
     pizzeStagione                stagione.pizze + voci con stagionale: true
     numeri                       { voci, formati, sere, cmMin, cmMax }
     mini(file), srcset(file, w?) miniatura e srcset (mini 640w, file 1400w + F.grandi)
     scatto(f, i, gruppo, { sizes })  markup della tavola cliccabile (§4.8)
     gruppi                       liste per la lightbox: { galleria, tutte, stagione, locale-1, … }
     Lightbox                     { apri(lista, i), chiudi(), aperta() }
     schede(cont, items, scelta, cambia, pannello?)  schede con indicatore e roving tabindex;
                                  con pannello: id, aria-controls e role=tabpanel con aria-labelledby
     adatta(el, { max })          adatta il testo alla larghezza del contenitore (→ funzione di riadatto)
     suScroll(fn)                 un solo listener scroll+resize → un rAF → tutte le fn (fn parte subito)
     dopoCaricamento(ms)          Promise: load + idle (setTimeout se manca requestIdleCallback)
     connessioneBuona()           niente navigator.connection, oppure 4g senza risparmio dati
     avvia3d(el)                  importa js/pizza3d.js una volta e chiama avvia(el), una volta per el
     hHeader()                    altezza attuale di --h-header in px
     toast(html)                  mostra l'avviso in basso (numero copiato)
    quandoMotion(fn)             fn(window.Motion) appena js/motion.js è pronto (fn(null) se non arriva entro il load)
   Aggiunti da js/motion.js (caricato per ultimo): scroll, ticker, gsap, ScrollTrigger (vedi motion.js)
   }
   ========================================================= */
(function () {
  const I = window.INFO, M = window.MENU, F = window.FOTO;
  const GIORNI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
  const ORDINE = [1, 2, 3, 4, 5, 6, 0];
  const pagina = document.body.dataset.pagina;
  const riduci = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const euro = (n) => { const v = Number(String(n).replace(",", ".")); return Number.isFinite(v) ? v.toFixed(2).replace(".", ",") + " €" : "– €"; };
  const prezzo = (n) => n.toFixed(2).replace(".", ",") + '<span class="sr"> euro</span>';
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const elenco = (a) => a.join(", ").replace(/, ([^,]+)$/, " e $1");   // "a, b e c"
  const desktop = () => matchMedia("(min-width: 1024px)").matches;

  /* ---------- Icone lucide (ISC) ---------- */
  const P = {
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    righe: '<path d="M4 9h16M4 15h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    move: '<path d="m5 9-3 3 3 3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/>',
    arrowdown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>'
  };
  const icon = (n) => P[n] ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>` : "";
  // data-icon="x" mette l'icona all'inizio, data-icon-dopo="x" alla fine (una volta sola per elemento)
  const iconeFatte = new WeakSet();
  const icone = (root = document) => {
    $$("[data-icon], [data-icon-dopo]", root).forEach((el) => {
      if (iconeFatte.has(el)) return;
      iconeFatte.add(el);
      if (el.dataset.icon) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
      if (el.dataset.iconDopo) el.insertAdjacentHTML("beforeend", icon(el.dataset.iconDopo));
    });
  };

  document.body.classList.add("pagina-" + pagina);
  // transizione tra pagine: gli errori di una transizione annullata li silenzia lo script nell'head delle pagine

  /* ---------- Orari e stato di apertura ---------- */
  const minuti = (s) => { const [h, mm] = s.split(":"); return +h * 60 + +mm; };
  function statoApertura() {
    const d = new Date(), o = I.orari[d.getDay()];
    const min = d.getHours() * 60 + d.getMinutes();
    if (o && min >= minuti(o[0]) && min < minuti(o[1]))
      return { aperto: true, testo: `Aperto ora, fino alle ${o[1]}`, breve: `Aperto fino alle ${o[1]}` };
    if (o && min < minuti(o[0]))
      return { aperto: false, testo: `Apre oggi alle ${o[0]}`, breve: `Apre oggi alle ${o[0]}` };
    for (let i = 1; i <= 7; i++) {
      const g = (d.getDay() + i) % 7;
      if (I.orari[g]) {
        const giorno = i === 1 ? "domani" : GIORNI[g].toLowerCase();
        return { aperto: false, testo: `Chiuso ora · riapre ${giorno} alle ${I.orari[g][0]}`, breve: `Riapre ${giorno} alle ${I.orari[g][0]}` };
      }
    }
    return { aperto: false, testo: "Chiuso", breve: "Chiuso" };
  }
  // "Stasera" se oggi è aperto e non è ancora l'ora di chiusura, poi "Domani", poi il giorno ("Martedì")
  function quando() {
    const d = new Date(), o = I.orari[d.getDay()];
    if (o && d.getHours() * 60 + d.getMinutes() < minuti(o[1])) return "Stasera";
    for (let i = 1; i <= 7; i++) {
      const g = (d.getDay() + i) % 7;
      if (I.orari[g]) return i === 1 ? "Domani" : GIORNI[g];
    }
    return "Stasera";
  }

  /* ---------- Tabelle con i puntini (orari, consegna) ---------- */
  const tabella = (righe) => `<div class="tabella">${righe.map(([a, b, cls = ""]) =>
    `<div class="riga${cls ? " " + cls : ""}"><span>${a}</span><span class="puntini" aria-hidden="true"></span><span class="val">${b}</span></div>`).join("")}</div>`;
  const orari = () => {
    const oggi = new Date().getDay();
    return tabella(ORDINE.map((g) => {
      const o = I.orari[g];
      return [GIORNI[g] + (g === oggi ? " · oggi" : ""), o ? o[0] + "–" + o[1] : `<span class="chiuso">Chiuso</span>`, g === oggi ? "oggi" : ""];
    }));
  };
  const consegna = () => tabella(M.consegna.map((c) => [c.quando, c.prezzo]));

  /* ---------- Listino: dati comuni ---------- */
  const tutte = M.categorie.flatMap((c) => c.pizze);
  // pizze di stagione: l'elenco in data/menu.js (stagione.pizze) + quelle segnate stagionale: true nel listino
  const pizzeStagione = ((M.stagione || {}).pizze || []).concat(tutte.filter((p) => p.stagionale));
  const breve = (n) => maiuscola(n.replace(/^Pizze /i, "").replace(/^Speciali con /i, "con "));
  const GLIFI = { vegetariana: ["V", "Vegetariana"], piccante: ["P", "Piccante"] };
  const glifi = (p) => (p.tag || []).filter((t) => GLIFI[t]).map((t) =>
    `<span class="glifo glifo--${t}" title="${GLIFI[t][1]}"><span aria-hidden="true">${GLIFI[t][0]}</span><span class="sr">${t}</span></span>`).join("");
  const numeri = {
    voci: tutte.length,
    formati: M.formati.length,
    sere: Object.values(I.orari).filter(Boolean).length,
    cmMin: Math.min(...M.formati.map((f) => f.cm)),
    cmMax: Math.max(...M.formati.map((f) => f.cm))
  };
  const servizi = maiuscola(I.servizi.join(" e ").toLowerCase());

  /* ---------- Avviso, header, Indice ---------- */
  const telLink = "tel:" + I.telefonoLink;
  const voci = [["menu.html", "Menu", "menu"], ["novita.html", "Novità", "novita"], ["storia.html", "Storia", "storia"], ["contatti.html", "Contatti", "contatti"]];   // Home: dal logo
  const vociIndice = [["index.html", "Home", "home"], ["menu.html", "Menu e prezzi", "menu"], ["novita.html", "Novità di stagione", "novita"],
                      ["storia.html", "La nostra storia", "storia"], ["contatti.html", "Contatti", "contatti"]];
  const corrente = (k) => (k === pagina ? ' aria-current="page"' : "");
  let indiceAperto = false;
  const header = $("#header");
  if (header) {
    header.outerHTML = `
      ${I.avviso ? `<div class="avviso" role="status"><i aria-hidden="true"></i>${esc(I.avviso)}</div>` : ""}
      <header class="header" data-tono="carta">
        <div class="wrap header-riga">
          <a class="logo" href="index.html" aria-label="La Vespa, pizzeria da asporto – home"${corrente("home")}>
            <span class="logo-quadro"><img src="${esc(F.mascottePiccola || F.mascotte)}" alt="" width="40" height="40"></span>
            <span class="logo-testo"><b>La Vespa</b><small>pizzeria da asporto</small></span>
          </a>
          <nav class="nav" aria-label="Pagine">
            ${voci.map(([h, t, k]) => `<a href="${h}"${corrente(k)}>${t}</a>`).join("")}
          </nav>
          <div class="header-destra">
            <p class="stato" data-stato></p>
            <a class="btn btn--sm header-tel" href="${telLink}" aria-label="Chiama lo ${esc(I.telefono)}" title="${esc(I.telefono)}">${icon("phone")}<span>Chiama</span></a>
            <button class="indice-toggle" type="button" aria-expanded="false" aria-controls="indice">${icon("righe")}<span>Indice</span></button>
          </div>
        </div>
      </header>
      <div class="indice" id="indice" data-tono="foglio" role="dialog" aria-label="Indice del sito" hidden>
        <nav aria-label="Pagine"><ol>
          ${vociIndice.map(([h, t, k], i) => `<li><a href="${h}"${corrente(k)}><span class="n">0${i + 1}</span><span>${t}</span></a></li>`).join("")}
        </ol></nav>
        <div class="indice-piede">
          <p class="stato" data-stato></p>
          <a class="btn" href="${telLink}">${icon("phone")}<span>Chiama e ordina</span></a>
          <p class="nota">${esc(I.indirizzo)}, ${esc(I.citta)}</p>
        </div>
      </div>
      ${I.anteprima ? `<div class="anteprima" aria-hidden="true">Anteprima di sviluppo</div>` : ""}`;

    // Indice: dialogo a tutto schermo sotto i 1024 px
    const toggle = $(".indice-toggle"), indice = $("#indice");
    const etichetta = (aperto) => (toggle.innerHTML = aperto ? `${icon("x")}<span>Chiudi</span>` : `${icon("righe")}<span>Indice</span>`);
    const apri = () => {
      indiceAperto = true;
      // l'Indice parte da sotto l'header, anche quando l'avviso in cima lo spinge più in basso
      const hdr = $(".header");
      if (hdr) indice.style.setProperty("--indice-top", Math.max(0, hdr.getBoundingClientRect().bottom) + "px");
      indice.hidden = false;
      requestAnimationFrame(() => indice.classList.add("aperta"));
      document.documentElement.style.overflow = "hidden";
      toggle.setAttribute("aria-expanded", "true");
      etichetta(true);
      const primo = $("a", indice);
      if (primo) primo.focus();
      if (window.Motion) window.Motion.apriIndice(indice);
    };
    const chiudi = (rimetti = true) => {
      if (!indiceAperto) return;
      indiceAperto = false;
      indice.classList.remove("aperta");
      indice.hidden = true;
      document.documentElement.style.overflow = "";
      toggle.setAttribute("aria-expanded", "false");
      etichetta(false);
      if (rimetti) toggle.focus();
    };
    toggle.addEventListener("click", () => (indiceAperto ? chiudi() : apri()));
    document.addEventListener("keydown", (e) => {
      if (!indiceAperto) return;
      if (e.key === "Escape") { e.preventDefault(); chiudi(); return; }
      if (e.key !== "Tab") return;
      // focus intrappolato tra il pulsante e il contenuto dell'Indice
      const giro = [toggle, ...$$("a[href], button:not([disabled])", indice)].filter((x) => x.offsetParent || x === toggle);
      const k = giro.indexOf(document.activeElement);
      e.preventDefault();
      giro[(k + (e.shiftKey ? -1 : 1) + giro.length) % giro.length].focus();
    });
    // tornando a schermo largo l'Indice non serve più
    matchMedia("(min-width: 1024px)").addEventListener("change", (e) => { if (e.matches) chiudi(false); });
  }

  /* ---------- Footer ---------- */
  const footer = $("#footer");
  if (footer) {
    const social = Object.entries(I.social || {}).filter(([, u]) => u)
      .filter(([, u]) => /^https:\/\//i.test(u))   // solo link https (niente "javascript:" incollati per sbaglio)
      .map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${maiuscola(n)}</a>`).join(" · ");
    const conIA = Object.keys(F.grandi || {}).length > 0 || Object.keys(F.clip || {}).length > 0 ||
      !!(F.video && F.video.copertina && F.video.copertina.mp4) || !!F.pizza3dGrande;
    footer.outerHTML = `
      <footer class="footer" data-tono="notte">
        <div class="wrap">
          <div class="footer-colonne">
            <div>
              <figure class="marchio-figura marchio-figura--piccola">
                <div class="crocini"><span aria-hidden="true"></span>
                  <img src="${esc(F.mascottePiccola || F.mascotte || F.logoPiccolo || F.logo)}" alt="La mascotte della Vespa: un personaggio disegnato con i capelli bianchi" width="96" height="96" loading="lazy"></div>
                <figcaption class="cap-semplice">Dal logo dell'insegna</figcaption>
              </figure>
              <p class="footer-indirizzo">${esc(I.indirizzo)}<br>${esc(I.citta)}</p>
            </div>
            <div><h2 class="footer-h">Ordini</h2>
              ${pagina === "contatti"   // in Contatti il numero è già nell'apertura e nei recapiti
                ? `<a class="link" href="${telLink}" aria-label="Chiama per ordinare: ${esc(I.telefono)}">Chiama per ordinare</a>`
                : `<a class="footer-tel num" href="${telLink}">${esc(I.telefono)}</a>`}
              <p>Ordini solo al telefono, nessun pagamento online.</p><p>${servizi}.</p></div>
            <nav aria-label="Pagine del sito"><h2 class="footer-h">Pagine</h2>
              <ul>${vociIndice.map(([h, t, k]) => `<li><a href="${h}"${corrente(k)}>${t}</a></li>`).join("")}</ul></nav>
            <div><h2 class="footer-h">Scrivici</h2>
              <a href="mailto:${esc(I.email)}">${esc(I.email).replace("@", "<wbr>@")}</a>
              ${social ? `<p class="footer-social">${social}</p>` : ""}
              <p>Prodotti 100% made in Italy</p></div>
          </div>
          <div class="marchio" aria-hidden="true"><span>La <em>V</em>espa</span></div>
          <p class="colofone">Fotografie: le pizze e il locale della Vespa, scattate in Via Statue.${conIA ? " Alcune foto sono ingrandite o animate con strumenti di intelligenza artificiale, sempre a partire dagli scatti originali." : ""}</p>
          <p class="copy">© ${new Date().getFullYear()} ${esc(I.nome)} · Titolare ${esc(I.titolare)} · P. IVA ${I.piva ? esc(I.piva) : "da inserire"}</p>
          <p class="copy footer-legale"><a href="privacy.html"${corrente("privacy")}>Privacy e cookie</a> ·
            <button type="button" class="footer-preferenze" data-consenso-apri>Preferenze cookie</button></p>
        </div>
      </footer>`;
  }

  /* ---------- Segnaposto riempiti dai dati ---------- */
  function aggiornaStato() {
    const s = statoApertura(), q = quando();
    $$("[data-stato]").forEach((el) => {
      el.innerHTML = `<i aria-hidden="true"></i>${s.testo}`;
      el.classList.toggle("aperto", s.aperto);
    });
    $$("[data-stato-breve]").forEach((el) => (el.textContent = s.breve));
    // dentro un titolo diviso in lettere (js/motion.js) non si tocca: lo riscrive motion.js finita la salita
    $$("[data-quando]").forEach((el) => {
      const t = el.dataset.quando === "minuscolo" ? q.toLowerCase() : q;
      if (el.textContent !== t && !el.closest("[data-diviso]")) el.textContent = t;
    });
  }
  aggiornaStato();
  setInterval(aggiornaStato, 60000);   // lo stato cambia da solo all'apertura e alla chiusura

  $$("[data-orari]").forEach((el) => (el.innerHTML = orari()));
  $$("[data-consegna]").forEach((el) => (el.innerHTML = consegna()));
  $$("[data-note]").forEach((el) => (el.innerHTML = `<ul class="note">${M.note.map((n) => `<li>${n}</li>`).join("")}</ul>`));
  $$("[data-impasti]").forEach((el) => (el.innerHTML = M.impasti.map((m) =>
    `<div class="r"><span>${m.nome}</span><span class="nota">${m.nota}${m.prezzo ? " · +" + euro(m.prezzo) : ""}</span></div>`).join("")));

  $$("[data-info]").forEach((el) => {
    const k = el.dataset.info;
    if (k === "telefono") el.innerHTML = `<a class="num" href="${telLink}">${esc(I.telefono)}</a>`;
    else if (k === "email") el.innerHTML = `<a href="mailto:${esc(I.email)}">${esc(I.email).replace("@", "<wbr>@")}</a>`;
    else if (k === "indirizzo") el.textContent = `${I.indirizzo}, ${I.citta}`;
    else if (k === "via") el.textContent = I.indirizzo;
    else if (k === "citta") el.textContent = I.citta;
    else if (k === "nome") el.textContent = I.nome;
    else if (k === "servizi") el.textContent = servizi;
    else if (k === "titolare") el.textContent = I.titolare;
    else if (k === "piva") el.textContent = I.piva || "da inserire";
  });
  $$("[data-tel]").forEach((a) => (a.href = telLink));
  $$("[data-tel-testo]").forEach((a) => (a.textContent = I.telefono));
  $$("[data-mappa-link]").forEach((a) => (a.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(I.mappaQuery)));

  // frasi sugli orari e sul listino ricavate dai dati
  const nomi = GIORNI.map((g) => g.toLowerCase());
  const perOra = {};
  ORDINE.forEach((g) => { const o = I.orari[g]; if (o) (perOra[o[0]] = perOra[o[0]] || []).push(g); });
  const giorni = (gs) => {
    const pos = gs.map((g) => ORDINE.indexOf(g));
    const filati = pos.every((p, i) => i === 0 || p === pos[i - 1] + 1);
    if (gs.length > 2 && filati) return `da ${nomi[gs[0]]} a ${nomi[gs[gs.length - 1]]}`;
    return elenco(gs.map((g) => nomi[g]));
  };
  const apertura = maiuscola(Object.entries(perOra).map(([ora, gs]) => `${giorni(gs)} dalle ${ora}`).join(", "));
  const chiusi = ORDINE.filter((g) => !I.orari[g]).map((g) => nomi[g]);
  const chiuso = chiusi.length ? `Chiuso ${chiusi.length === 1 ? "solo " : ""}il ${chiusi.join(" e il ")}` : "Aperto tutti i giorni";
  $$("[data-apertura]").forEach((el) => (el.textContent = apertura));
  // data-chiuso="minuscolo" quando la frase sta a metà riga ("sere su 7 · chiuso solo il lunedì")
  $$("[data-chiuso]").forEach((el) => (el.textContent = el.dataset.chiuso === "minuscolo" ? chiuso.charAt(0).toLowerCase() + chiuso.slice(1) : chiuso));
  $$("[data-consegna-breve]").forEach((el) => (el.textContent =
    "Consegna " + M.consegna.map((c) => `${c.prezzo} ${c.quando.toLowerCase().replace(/^da 1 a /, "fino a ")}`).join(", ")));
  $$("[data-formati-elenco]").forEach((el) => (el.textContent = elenco(M.formati.map((f) => f.cm)) + " cm"));
  $$("[data-categorie-elenco]").forEach((el) => (el.textContent = elenco(M.categorie.map((c) => breve(c.nome).toLowerCase()))));
  $$("[data-conta]").forEach((el) => { if (el.dataset.conta in numeri) el.textContent = numeri[el.dataset.conta]; });

  // la stagione (testi in data/menu.js)
  $$("[data-stagione-nome]").forEach((el) => (el.textContent = (M.stagione || {}).nome || ""));
  $$("[data-stagione-nota]").forEach((el) => (el.textContent = (M.stagione || {}).nota || ""));
  $$("[data-stagione-ingredienti]").forEach((el) =>
    (el.innerHTML = ((M.stagione || {}).ingredienti || []).map((x) => `<span>${maiuscola(x)}</span>`).join("")));

  icone();

  /* ---------- Immagini prese da data/foto.js ----------
     data-img="logo|mascotte|logoPiccolo|<chiave di FOTO.locale>".
     Con data-statico l'immagine ha già src e srcset nell'HTML (per il preload): si cambia solo
     se in foto.js c'è un file diverso, e allora si toglie il srcset. */
  const fotoDa = (k) => (k === "logo" ? F.logo : k === "mascotte" ? F.mascotte : k === "logoPiccolo" ? F.logoPiccolo
    : k === "mascottePiccola" ? F.mascottePiccola : F.locale && F.locale[k]);
  const sostituisci = (img, file) => {
    if (!file) return;
    if (img.hasAttribute("data-statico")) {
      if (img.getAttribute("src") === file) return;
      img.removeAttribute("srcset");
    }
    img.src = file;
  };
  $$("img[data-img]").forEach((img) => sostituisci(img, fotoDa(img.dataset.img)));
  const cop = F.copertina || {};
  $$("[data-copertina] img[data-statico]:not([data-img])").forEach((img) => {
    if (cop.file && img.getAttribute("src") !== cop.file && cop.testo) img.alt = cop.testo;
    sostituisci(img, cop.file);
    if (cop.posizione) img.style.setProperty("--pos", cop.posizione);
  });
  $$("[data-copertina-testo]").forEach((el) => { if (cop.testo) el.textContent = cop.testo; });

  /* ---------- Foto: tavole, galleria e lightbox ---------- */
  const gruppi = {};
  const mini = (file) => file.replace(/\/([^/]+)$/, "/mini/$1");
  // larghezze vere dove non sono 1400 px (le foto del locale)
  const LARGHEZZE = { "img/locale/insegna.jpg": 1200, "img/locale/banco-cucina.jpg": 740, "img/locale/bancone.jpg": 1600, "img/locale/bancone-2.jpg": 1600 };
  // miniature del locale che non sono larghe 640 px
  const MINI = { "img/locale/insegna.jpg": 540, "img/locale/bancone.jpg": 720, "img/locale/bancone-2.jpg": 720 };
  // foto mini mancante: si passa alla grande (data-riserva). Un ascoltatore solo, niente onerror nell'HTML
  // (la Content-Security-Policy vieta gli script in linea)
  document.addEventListener("error", (e) => {
    const im = e.target;
    if (!im || im.tagName !== "IMG" || !im.dataset.riserva || im.dataset.riservaUsata) return;
    im.dataset.riservaUsata = "1"; im.removeAttribute("srcset"); im.src = im.dataset.riserva;
  }, true);
  const srcset = (file, w) => [`${mini(file)} ${MINI[file] || 640}w`, `${file} ${w || LARGHEZZE[file] || 1400}w`]
    .concat(Object.entries((F.grandi || {})[file] || {}).map(([l, p]) => `${p} ${l}w`)).join(", ");
  const SIZES = "(min-width: 1024px) 33vw, (min-width: 720px) 50vw, 100vw";
  const scatto = (f, i, gruppo, { sizes = SIZES } = {}) => `
    <button class="scatto" type="button" data-gruppo="${esc(gruppo)}" data-i="${i}" aria-label="Apri la foto: ${esc(f.testo)}">
      <span class="scatto-foto"${f.posizione ? ` style="--pos:${esc(f.posizione)}"` : ""}>
        <img src="${esc(mini(f.file))}" srcset="${esc(srcset(f.file))}" sizes="${esc(sizes)}" alt="${esc(f.testo)}" loading="lazy" decoding="async"
          data-riserva="${esc(f.file)}"></span>
      <span class="cap">${esc(f.testo)}</span></button>`;

  gruppi.tutte = F.galleria.slice();
  // foto di stagione: quelle con stagione: true in data/foto.js + le pizze di stagione con foto
  gruppi.stagione = F.galleria.filter((f) => f.stagione && f.vetrina !== false)
    .concat(pizzeStagione.filter((p) => p.foto).map((p) => ({ file: p.foto, testo: p.nome })));

  // griglie: data-max limita, vetrina: false non compare mai, data-senza-copertina salta la foto di copertina
  $$("[data-galleria]").forEach((el, n) => {
    const max = +el.dataset.max || 99;
    const senza = el.hasAttribute("data-senza-copertina") ? cop.file : null;
    const lista = F.galleria.filter((f) => f.vetrina !== false && f.file !== senza).slice(0, max);
    const g = n ? "galleria-" + (n + 1) : "galleria";
    const sizes = el.dataset.sizes || (el.classList.contains("galleria--banco") ? "(min-width:1024px) 60vw, (min-width:720px) 50vw, 82vw"
      : el.classList.contains("galleria--quattro") ? "(min-width:1024px) 25vw, 50vw" : SIZES);
    gruppi[g] = lista;
    el.innerHTML = lista.map((f, i) => scatto(f, i, g, { sizes })).join("");
  });
  // tavole del locale: data-locale="chiave|didascalia" (più foto separate da virgola)
  $$("[data-locale]").forEach((el, n) => {
    const g = "locale-" + (n + 1);
    const lista = el.dataset.locale.split(/,\s*(?=[\w-]+\|)/).map((k) => {
      const [chiave, testo = ""] = k.split("|");
      return { file: (F.locale || {})[chiave.trim()], testo: testo.trim() };
    }).filter((f) => f.file);
    const sizes = el.dataset.sizes || "(min-width: 1024px) 40vw, 100vw";
    gruppi[g] = lista;
    el.innerHTML = lista.map((f, i) => scatto(f, i, g, { sizes })).join("");
  });
  $$("[data-tutte-foto]").forEach((b) => {
    b.textContent = `Tutte le ${F.galleria.length} foto`;
    b.hidden = !F.galleria.length;
  });

  const Lightbox = (() => {
    let el, img, cap, lista = [], i = 0, ritorno = null, aperta = false;
    // sul computer la versione più grande in FOTO.grandi, se c'è
    const sorgente = (file) => {
      const g = (F.grandi || {})[file];
      if (!g || !desktop()) return file;
      const w = Math.max(...Object.keys(g).map(Number));
      return g[w] || file;
    };
    function costruisci() {
      el = document.createElement("div");
      el.className = "lightbox";
      el.dataset.tono = "notte";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-label", "Foto");
      el.innerHTML = `
        <button class="lb-btn lb-chiudi" type="button" aria-label="Chiudi">${icon("x")}</button>
        <button class="lb-btn lb-prec" type="button" aria-label="Foto precedente">${icon("left")}</button>
        <button class="lb-btn lb-succ" type="button" aria-label="Foto successiva">${icon("right")}</button>
        <figure><img alt=""><figcaption></figcaption></figure>`;
      document.body.appendChild(el);
      img = $("img", el); cap = $("figcaption", el);
      img.addEventListener("error", () => { const f = lista[i]; if (f && img.getAttribute("src") !== f.file) img.src = f.file; });
      el.addEventListener("click", (e) => { if (e.target === el || e.target.tagName === "FIGURE") chiudi(); });
      $(".lb-chiudi", el).onclick = chiudi;
      $(".lb-prec", el).onclick = () => vai(-1);
      $(".lb-succ", el).onclick = () => vai(1);
      document.addEventListener("keydown", (e) => {
        if (!aperta) return;
        if (e.key === "Escape") chiudi();
        else if (e.key === "ArrowRight") vai(1);
        else if (e.key === "ArrowLeft") vai(-1);
        else if (e.key === "Tab") {
          const b = $$(".lb-btn", el).filter((x) => x.offsetParent);
          const k = b.indexOf(document.activeElement);
          e.preventDefault();
          b[(k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
        }
      });
    }
    function mostra() {
      const f = lista[i];
      img.src = sorgente(f.file); img.alt = f.testo;
      cap.innerHTML = `<span class="lb-testo">${esc(f.testo)}</span>${lista.length > 1 ? `<span class="lb-conta"> ${i + 1} di ${lista.length}</span>` : ""}`;
      $$(".lb-prec, .lb-succ", el).forEach((b) => (b.hidden = lista.length < 2));
    }
    function apri(l, indice = 0) {
      if (!l || !l.length) return;
      if (!el) costruisci();
      lista = l; i = Math.min(Math.max(0, indice), l.length - 1); ritorno = document.activeElement;
      mostra();
      aperta = true;
      el.inert = false;
      el.classList.add("aperta");
      document.documentElement.style.overflow = "hidden";
      $(".lb-chiudi", el).focus();
      if (window.Motion) window.Motion.apriFoto(el, img);
    }
    function chiudi() {
      if (!aperta) return;
      aperta = false;
      el.classList.remove("aperta");
      el.inert = true;
      document.documentElement.style.overflow = "";
      if (ritorno) ritorno.focus();
    }
    function vai(d) {
      i = (i + d + lista.length) % lista.length;
      mostra();
      if (window.Motion) window.Motion.cambiaFoto(img, d);
    }
    return { apri, chiudi, aperta: () => aperta };
  })();
  document.addEventListener("click", (e) => {
    const s = e.target.closest(".scatto[data-gruppo]");
    if (s) return Lightbox.apri(gruppi[s.dataset.gruppo], +s.dataset.i);
    const fb = e.target.closest(".foto-btn[data-foto]");
    if (fb) return Lightbox.apri([{ file: fb.dataset.foto, testo: fb.dataset.nome || "" }], 0);
    if (e.target.closest("[data-tutte-foto]")) Lightbox.apri(gruppi.tutte, 0);
  });

  /* ---------- Schede con indicatore (da kokonutui Smooth Tab) ----------
     pannello (facoltativo): l'elemento che cambia con la scheda. Riceve role="tabpanel" e un id;
     ogni scheda ha il suo id e aria-controls, il pannello è etichettato dalla scheda scelta. */
  let nSchede = 0;
  function schede(cont, items, scelta, cambia, pannello) {
    if (!cont) return;
    const n = ++nSchede;
    const idScheda = (id) => `scheda-${n}-${String(id).replace(/[^\w-]/g, "")}`;
    if (pannello) {
      if (!pannello.id) pannello.id = "pannello-" + n;
      pannello.setAttribute("role", "tabpanel");
      if (!pannello.hasAttribute("tabindex")) pannello.tabIndex = 0;
    }
    const controlla = pannello ? ` aria-controls="${pannello.id}"` : "";
    cont.setAttribute("role", "tablist");
    cont.innerHTML = `<span class="ind" aria-hidden="true"></span>` + items.map((it) =>
      `<button class="scheda" role="tab" type="button" id="${idScheda(it.id)}"${controlla} data-id="${esc(it.id)}" aria-selected="${it.id === scelta}" tabindex="${it.id === scelta ? 0 : -1}">${it.label}${it.extra !== undefined && it.extra !== "" ? ` <small>${it.extra}</small>` : ""}</button>`).join("");
    // il pannello è etichettato dalla scheda scelta
    const etichetta = (b) => { if (pannello && b) pannello.setAttribute("aria-labelledby", b.id); };
    etichetta($(".scheda[aria-selected=true]", cont));
    const ind = $(".ind", cont);
    const muovi = (b, anima) => {
      if (!b) return;
      if (anima && window.Motion) window.Motion.indicatore(ind, b.offsetLeft, b.offsetWidth);
      else { ind.style.transform = `translateX(${b.offsetLeft}px)`; ind.style.width = b.offsetWidth + "px"; }
    };
    const seleziona = (b) => {
      $$(".scheda", cont).forEach((c) => { c.setAttribute("aria-selected", c === b); c.tabIndex = c === b ? 0 : -1; });
      etichetta(b);
      muovi(b, true);
      cont.scrollTo({ left: b.offsetLeft - cont.clientWidth / 2 + b.offsetWidth / 2, behavior: riduci ? "auto" : "smooth" });
      cambia(b.dataset.id);
    };
    cont.addEventListener("click", (e) => { const b = e.target.closest(".scheda"); if (b) seleziona(b); });
    cont.addEventListener("keydown", (e) => {
      const b = $$(".scheda", cont), k = b.indexOf(document.activeElement);
      let n;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") n = b[(k + (e.key === "ArrowRight" ? 1 : -1) + b.length) % b.length];
      else if (e.key === "Home") n = b[0];
      else if (e.key === "End") n = b[b.length - 1];
      else return;
      e.preventDefault();
      n.focus(); seleziona(n);
    });
    const riallinea = () => muovi($(".scheda[aria-selected=true]", cont), false);
    requestAnimationFrame(riallinea);
    window.addEventListener("resize", riallinea);
    if (document.fonts) document.fonts.ready.then(riallinea);
  }

  /* ---------- Formati 33 / 40 / 50 con il metro ---------- */
  $$("[data-formati]").forEach((box) => {
    const scena = $("[data-scena=formati]", box);
    const campo = (k) => $(`[data-f="${k}"]`, box);
    const metro = campo("metro");
    if (metro) {
      metro.innerHTML = `<div class="metro-linea"><span class="metro-tacca metro-zero" style="left:0"><b>0</b></span>${M.formati.map((f) =>
        `<span class="metro-tacca" data-id="${esc(f.id)}" style="left:${+(f.cm / numeri.cmMax * 100).toFixed(2)}%"><b>${f.cm}</b></span>`).join("")}<span class="metro-unita">cm</span></div>`;
    }
    let cmPrima = null;
    const imposta = (id) => {
      const f = M.formati.find((x) => x.id === id) || M.formati[0];
      const cm = campo("cm");
      if (cm) {
        cm.innerHTML = `<span>${f.cm}</span><small>cm</small>`;
        if (cmPrima !== null && window.Motion) window.Motion.numero($("span", cm), cmPrima, f.cm);
      }
      cmPrima = f.cm;
      const dati = campo("dati");
      if (dati) dati.innerHTML = [["Formato", f.nome], ["Per chi", f.persone], ["Prezzo", f.prezzo],
        ["Aggiunte e prodotti di stagione", f.aggiunte]].filter(([, v]) => v)
        .map(([k, v]) => `<div class="r"><dt>${k}</dt><dd>${v}</dd></div>`).join("");
      if (metro) $$(".metro-tacca[data-id]", metro).forEach((t) => t.classList.toggle("attiva", t.dataset.id === f.id));
      if (scena) {
        scena.dataset.formato = f.id;
        if (scena.scena && scena.scena.imposta) scena.scena.imposta(f.id);
      }
    };
    schede($("[data-formati-schede]", box), M.formati.map((f) => ({ id: f.id, label: f.cm + " cm", extra: f.nome })), M.formati[0].id, imposta,
      campo("pannello"));
    imposta(M.formati[0].id);
  });

  /* ---------- Testo adattato alla larghezza (numero grande, testata, marchio del footer) ----------
     Misura il testo con un Range e scala la dimensione; cambia solo oltre l'1,5%.
     Rifà il calcolo quando i font sono pronti e quando il contenitore cambia larghezza. */
  function adatta(el, { max = Infinity } = {}) {
    if (!el || !el.parentElement) return () => {};
    const cont = el.parentElement;
    let wPrima = -1;
    const misura = () => {
      const cs = getComputedStyle(cont);
      const w = cont.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (w <= 0 || Math.abs(w - wPrima) < 0.5) return;
      wPrima = w;
      for (let k = 0; k < 3; k++) {
        const r = document.createRange();
        r.selectNodeContents(el);
        const tw = r.getBoundingClientRect().width;
        const ora = parseFloat(getComputedStyle(el).fontSize);
        if (!tw || !ora) return;
        const nuovo = Math.min(max, ora * w / tw);
        if (Math.abs(nuovo - ora) / ora <= 0.015) return;
        el.style.fontSize = nuovo.toFixed(2) + "px";
      }
    };
    const forza = () => { wPrima = -1; misura(); };
    forza();
    if (document.fonts) document.fonts.ready.then(forza);
    if (window.ResizeObserver) new ResizeObserver(misura).observe(cont);
    else addEventListener("resize", misura);
    return forza;
  }
  $$("[data-adatta]").forEach((el) => adatta(el, { max: +el.dataset.adattaMax || Infinity }));
  // il nome gigante occupa tutta la larghezza del footer (idea da 21st.dev "Footer with Suite")
  adatta($(".footer .marchio span"));

  /* ---------- Pulsanti del telefono ----------
     Sul telefono il link tel: apre la chiamata. Sul computer di solito non c'è niente che possa
     telefonare, quindi il numero viene copiato e un avviso lo dice, con la possibilità di chiamare
     comunque dal computer (Teams, Collegamento al telefono…). */
  const computer = matchMedia("(hover: hover) and (pointer: fine)");
  const copiaTesto = (t) => {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise((ok, ko) => {
      const area = document.createElement("textarea");
      area.value = t;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(area);
      area.select();
      try { document.execCommand("copy") ? ok() : ko(); } catch (err) { ko(err); } finally { area.remove(); }
    });
  };
  // la zona role="status" (nascosta alla vista, mai a chi usa lo screen reader) c'è, vuota,
  // fin dall'inizio: così anche il primo "Numero copiato" viene letto.
  // L'avviso visibile, quando è nascosto, è inert: il suo link non resta nel giro del Tab.
  const annuncio = document.createElement("p");
  annuncio.className = "sr";
  annuncio.setAttribute("role", "status");
  const avviso = document.createElement("div");
  avviso.className = "toast";
  avviso.dataset.tono = "foglio";
  avviso.inert = true;
  document.body.append(annuncio, avviso);
  let chiudiAvviso = 0;
  const toast = (html) => {
    avviso.innerHTML = html;
    avviso.inert = false;
    avviso.classList.add("visibile");
    // svuotata e riscritta: lo stesso testo due volte di fila viene letto di nuovo
    annuncio.textContent = "";
    setTimeout(() => (annuncio.textContent = (avviso.firstElementChild || avviso).textContent.trim()), 60);
    clearTimeout(chiudiAvviso);
    chiudiAvviso = setTimeout(() => { avviso.classList.remove("visibile"); avviso.inert = true; }, 5000);
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="tel:"]');
    if (!a || !computer.matches || a.dataset.diretto !== undefined) return;
    e.preventDefault();
    const chiama = `<a href="${telLink}" data-diretto>Chiama da questo computer</a>`;
    copiaTesto(I.telefono).then(
      () => toast(`<span>${icon("phone")} Numero copiato: <b class="num">${esc(I.telefono)}</b></span>${chiama}`),
      () => toast(`<span>${icon("phone")} Chiamaci al <b class="num">${esc(I.telefono)}</b></span>${chiama}`)
    );
  });

  /* ---------- Un solo giro di scroll per tutta la pagina ---------- */
  const lavori = [];
  let inCoda = false;
  const giroScroll = () => { inCoda = false; lavori.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } }); };
  const chiedi = () => { if (!inCoda) { inCoda = true; requestAnimationFrame(giroScroll); } };
  function suScroll(fn) {
    if (!lavori.length) {
      addEventListener("scroll", chiedi, { passive: true });
      addEventListener("resize", chiedi, { passive: true });
    }
    lavori.push(fn);
    fn();
    return () => { const k = lavori.indexOf(fn); if (k >= 0) lavori.splice(k, 1); };
  }
  const caricato = new Promise((ok) => (document.readyState === "complete" ? ok() : addEventListener("load", ok, { once: true })));
  const dopoCaricamento = (ms = 1500) => caricato.then(() => new Promise((ok) =>
    window.requestIdleCallback ? requestIdleCallback(() => ok(), { timeout: ms }) : setTimeout(ok, 200)));
  // js/motion.js arriva dopo gli script di pagina: chi ha bisogno di Motion / Vespa.scroll aspetta qui
  const attesaMotion = [];
  const svuotaMotion = (m) => attesaMotion.splice(0).forEach((fn) => { try { fn(m); } catch (err) { console.error(err); } });
  const quandoMotion = (fn) => { if (window.Motion && window.Motion.pronto) fn(window.Motion); else attesaMotion.push(fn); };
  document.addEventListener("motion-pronto", () => svuotaMotion(window.Motion), { once: true });
  caricato.then(() => svuotaMotion(window.Motion && window.Motion.pronto ? window.Motion : null));
  const connessioneBuona = () => { const c = navigator.connection; return !c || (!c.saveData && c.effectiveType === "4g"); };
  const hHeader = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--h-header")) || 56;

  /* ---------- Scene 3D: caricate solo quando arrivano a schermo ----------
     Le scene con data-presto non partono da qui: le avvia lo script di pagina con Vespa.avvia3d(el). */
  let modulo = null;
  const avviate = new WeakSet();
  // con WebGL la foto di riserva dei formati non si mostra mentre il 3D si prepara (si vedeva prima
  // una pizza e poi compariva il tagliere): resta lo spazio vuoto e la scena 3D arriva in dissolvenza.
  // La foto torna se il 3D non c'è o tarda troppo (classe "lenta" dopo 8 s).
  if (window.WebGLRenderingContext) document.documentElement.classList.add("con-3d");
  function avvia3d(el) {
    if (!el || avviate.has(el)) return Promise.resolve();
    if (!window.WebGLRenderingContext) { el.classList.add("senza-3d"); return Promise.resolve(); }
    avviate.add(el);
    setTimeout(() => { if (!el.classList.contains("pronta")) el.classList.add("lenta"); }, 8000);
    modulo = modulo || import(new URL("js/pizza3d.js?v=20261207b", document.baseURI).href);
    return modulo.then((m) => m.avvia(el)).catch((err) => { el.classList.add("senza-3d"); console.warn("3D non caricato:", err); });
  }
  const scene3d = $$("[data-scena]:not([data-presto])");
  if (scene3d.length && window.IntersectionObserver) {
    const io = new IntersectionObserver((v) => v.forEach((x) => {
      if (!x.isIntersecting) return;
      io.unobserve(x.target);
      avvia3d(x.target);
    }), { rootMargin: "700px" });   // parte prima: quando arriva a schermo è già pronta
    // si osserva dopo il caricamento: prima gli script di pagina devono aver disegnato il listino,
    // altrimenti (Menu) la pagina è ancora corta, la scena "sembra" vicina e il 3D si costruisce subito,
    // rubando il processore al telefono mentre si legge il listino
    caricato.then(() => scene3d.forEach((el) => io.observe(el)));
  }

  /* ---------- Foto vive: le clip di Higgsfield sopra le foto (data/foto.js → clip) ----------
     Ogni foto della galleria (img con data-riserva) che ha una clip in F.clip riceve sopra un video muto
     in loop, creato solo quando la foto arriva vicino allo schermo e fermo quando esce. Si parte dopo il
     caricamento (prima le foto). Telefono: la versione mini. Risparmio dati: resta la foto ferma.
     Elenco vuoto = nessun costo. Le foto aggiunte dopo (es. il palco di Novità) sono prese da sole. */
  const CLIP = F.clip || {};
  if (Object.keys(CLIP).length && window.IntersectionObserver && !(navigator.connection && navigator.connection.saveData)) {
    const fatte = new WeakSet();
    const gira = new IntersectionObserver((v) => v.forEach((x) => {
      const vid = x.target;
      if (x.isIntersecting && x.intersectionRatio >= 0.3 && !document.hidden) {
        const q = vid.play(); if (q && q.catch) q.catch(() => {});
      } else vid.pause();
    }), { threshold: [0, 0.3, 0.6] });
    const accendi = (im) => {
      const c = CLIP[im.dataset.riserva];
      const box = im.parentElement;
      if (!c || !box || box.querySelector(".foto-viva") || im.closest(".lightbox")) return;
      const vid = document.createElement("video");
      ["muted", "playsinline", "loop", "disablepictureinpicture", "disableremoteplayback"].forEach((a) => vid.setAttribute(a, ""));
      vid.muted = true; vid.loop = true; vid.playsInline = true;
      vid.setAttribute("preload", "auto"); vid.setAttribute("aria-hidden", "true"); vid.tabIndex = -1;
      vid.className = "foto-viva";
      vid.poster = im.currentSrc || im.src;
      vid.addEventListener("playing", () => vid.classList.add("va"), { once: true });
      vid.addEventListener("error", () => { gira.unobserve(vid); vid.remove(); }, { once: true });
      vid.src = (!desktop() && c.mini) || c.mp4;
      box.appendChild(vid);
      gira.observe(vid);
    };
    const vicino = new IntersectionObserver((v) => v.forEach((x) => {
      if (!x.isIntersecting) return;
      vicino.unobserve(x.target);
      if (x.boundingClientRect.width >= 160) accendi(x.target);   // niente video nei dischetti piccoli (ruota)
    }), { rootMargin: "300px 0px" });
    const guarda = (radice) => (radice.querySelectorAll ? radice.querySelectorAll("img[data-riserva]") : []).forEach((im) => {
      if (!fatte.has(im) && CLIP[im.dataset.riserva]) { fatte.add(im); vicino.observe(im); }
    });
    caricato.then(() => {
      guarda(document);
      new MutationObserver((m) => m.forEach((r) => r.addedNodes.forEach((n) => n.nodeType === 1 &&
        (n.matches("img[data-riserva]") ? guarda(n.parentNode) : guarda(n))))).observe(document.body, { childList: true, subtree: true });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) $$("video.foto-viva").forEach((x) => x.pause());
      });
    });
  }

  window.Vespa = {
    I, M, F, $, $$, esc, maiuscola, icon, icone, euro, prezzo, riduci,
    tabella, orari, consegna, statoApertura, aggiornaStato, quando,
    glifi, breve, tutte, pizzeStagione, numeri, mini, srcset, scatto, gruppi, Lightbox, schede,
    adatta, suScroll, dopoCaricamento, connessioneBuona, avvia3d, hHeader, toast, quandoMotion
  };
})();
