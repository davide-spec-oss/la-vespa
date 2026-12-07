/* =========================================================
   Script della Home (index.html). Usa window.Vespa di js/main.js.
   - video della copertina: il forno a legna in loop (data/foto.js → video.forno)
   - nome nell'header nascosto mentre si vede la testata grande (computer)
   - "Strato per strato": la scena fissata, il progresso con lo scroll, la partenza rimandata
   - "Come si ordina": la scatola si apre con lo scroll e i passi si accendono
   - trittico e schede delle pizze di stagione
   - il nastro dei nomi del listino (data/menu.js), fatto scorrere da js/motion.js (data-marquee)
   - la regia della Home con GSAP (solo computer con mouse, movimento non ridotto):
     entrata della copertina, copertina che si allontana, foto del banco che scorrono di lato
   Con "riduci movimento", sul telefono o senza GSAP tutto resta visibile e fermo:
   la regia usa solo gsap.matchMedia, che alla chiusura rimette ogni proprietà com'era.
   ========================================================= */
(function () {
  const V = window.Vespa;
  if (!V) return;
  const { I, M, F, $, $$, esc, maiuscola, euro, glifi, scatto, gruppi, pizzeStagione, riduci } = V;
  const IO = window.IntersectionObserver;
  const tra01 = (x) => Math.min(1, Math.max(0, x));
  const cop = F.copertina || {};

  /* ---------- Testata grande: il nome nell'header si nasconde mentre è a schermo ----------
     Solo da 1024 px (sotto la testata non c'è). La stessa osservazione fa tracciare
     i due filetti della testata (.visto, vedi base.css). */
  const testata = $(".copertina .testata");
  if (testata && IO) {
    const largo = matchMedia("(min-width: 1024px)");
    let inVista = false;
    const segna = () => document.body.classList.toggle("testata-in-vista", inVista && largo.matches);
    new IO(([x]) => {
      inVista = x.isIntersecting;
      if (inVista) testata.classList.add("visto");
      segna();
    }, { rootMargin: `-${V.hHeader()}px 0px 0px 0px` }).observe(testata);
    largo.addEventListener("change", segna);
  }

  /* ---------- Video della copertina: il forno a legna in loop ----------
     Clip vera del forno (5/12/2026), stabilizzata e chiusa ad anello: img/forno/forno-video.mp4 (computer)
     e forno-video-mini.mp4 (telefono), elencate in data/foto.js → video.forno. Muta, in loop, parte dopo
     il caricamento della pagina e si ferma quando non è a schermo; continua col risparmio energetico.
     Con risparmio dati o autoplay bloccato resta la foto (stesso fotogramma) col fuoco animato da js/fuoco.js;
     gira anche con "riduci movimento" (si muove sul posto, la pagina no).
     attesaVideo: si risolve quando il video gira (o dopo 2,5 s), così gli strati 3D non gli rubano la banda. */
  const film = (F.video && F.video.forno) || {};
  const cornice = $("[data-copertina] .tavola-foto");
  const risparmio = !!(navigator.connection && navigator.connection.saveData);
  let attesaVideo = Promise.resolve();
  // se il video non può partire (autoplay bloccato, es. iPhone col risparmio energetico, o risparmio dati)
  // il fuoco della foto di copertina si muove lo stesso con js/fuoco.js (riquadro della bocca del forno)
  const fuocoFoto = () => {
    if (!cornice) return;
    cornice.dataset.fuoco = "0.05,0.04,0.78,0.6";
    const via = () => window.Fuoco && window.Fuoco(cornice);
    if (window.Fuoco) via(); else addEventListener("load", via, { once: true });
  };
  // anche con "riduci movimento": il forno acceso è il cuore della copertina e si muove sul posto
  if (cornice && film.mp4 && risparmio) V.dopoCaricamento(600).then(fuocoFoto);
  if (cornice && film.mp4 && !risparmio) {
    attesaVideo = V.dopoCaricamento(600).then(() => new Promise((pronto) => {
      const foto = $("img", cornice);
      const video = document.createElement("video");
      ["muted", "playsinline", "loop", "disablepictureinpicture", "disableremoteplayback"].forEach((a) => video.setAttribute(a, ""));
      video.setAttribute("preload", "auto");
      video.setAttribute("aria-hidden", "true");
      video.setAttribute("tabindex", "-1");
      video.className = "copertina-video";
      video.muted = true; video.loop = true; video.playsInline = true;
      video.poster = (foto && (foto.currentSrc || foto.src)) || "";
      video.style.opacity = "0";
      const piccolo = matchMedia("(max-width: 759px)").matches || window.innerWidth * (window.devicePixelRatio || 1) < 900;
      video.src = (piccolo && film.mini) || film.mp4;
      let partito = false;
      const togli = () => { video.remove(); pronto(); fuocoFoto(); };
      video.addEventListener("error", togli, { once: true });
      video.addEventListener("playing", () => {
        if (partito) return;
        partito = true;
        video.style.opacity = "1";               // dissolvenza in home.css
        pronto();
      });
      setTimeout(pronto, 2500);
      cornice.appendChild(video);
      const vai = () => {
        const q = video.play();
        if (q && q.catch) q.catch(() => { if (!partito) togli(); });   // autoplay bloccato (es. risparmio energetico su iPhone)
      };
      vai();
      // fuori schermo si ferma, a schermo riprende; anche quando la scheda torna in primo piano
      if (IO) new IO(([x]) => { if (x.isIntersecting) vai(); else video.pause(); }, { threshold: 0.05 }).observe(cornice);
      document.addEventListener("visibilitychange", () => { if (document.hidden) video.pause(); else vai(); });
      // col risparmio energetico (html.motion-spento) il video continua: lo decodifica il telefono, pesa poco
    }));
  }

  /* ---------- Il nastro: nomi veri del listino ----------
     Una pizza ogni due tra le classiche e le speciali (al massimo 16), senza doppioni.
     Nomi alternati in tondo e in corsivo, separati da un quadratino lime (come i punti degli strati).
     js/motion.js (data-marquee) lo fa scorrere e aggiunge le copie aria-hidden; senza movimento va a capo. */
  const nastro = $("[data-nastro]");
  if (nastro && M && Array.isArray(M.categorie)) {
    const visti = new Set(), nomi = [];
    M.categorie.filter((c) => c.id === "classiche" || c.id === "speciali").forEach((c) => {
      (c.pizze || []).forEach((p, i) => {
        const k = String(p.nome || "").trim();
        if (!k || i % 2 || visti.has(k.toLowerCase())) return;
        visti.add(k.toLowerCase());
        nomi.push(k);
      });
    });
    if (nomi.length >= 4) {
      nastro.innerHTML = nomi.slice(0, 16).map((n, i) =>
        `<span class="nastro-voce${i % 2 ? " nastro-voce--corsivo" : ""}">${esc(n)}</span><span class="nastro-segno" aria-hidden="true"></span>`).join("");
      nastro.closest(".nastro").hidden = false;
    }
  }

  /* ---------- Strato per strato: lo scroll apre la pizza ----------
     Fissata (300vh, 220vh sul telefono: home.css) se lo schermo è alto almeno 584 px, anche con il
     movimento ridotto (lo scroll lo comanda l'utente). Il progresso va da 0 a 1 lungo la corsa vera,
     altezza della sezione meno lo schermo libero: vale per qualsiasi altezza scelta nel CSS.
     Con GSAP lo guida ScrollTrigger (Motion.scrub, in ogni modo); prima che arrivi js/motion.js,
     o senza GSAP, lo misura Vespa.suScroll. Il progresso va alla scena 3D (che muove anche i cartellini)
     e in --progresso sulla sezione: barretta di avanzamento e invito a scorrere che sfuma (home.css). */
  const strati = $(".strati[data-strati]");
  const scenaStrati = strati && $("[data-scena=strati]", strati);
  if (scenaStrati) {
    const alto = matchMedia("(min-height: 584px)");
    let pin = false, tPrima = -1, st = null, Mo = null, stacca = null;
    const scrivi = (x) => {
      const t = tra01(+x || 0);
      if (t === tPrima) return;                  // fuori schermo t resta 0 o 1: niente lavoro
      tPrima = t;
      scenaStrati.dataset.progresso = t;
      strati.style.setProperty("--progresso", t.toFixed(4));
      if (scenaStrati.scena) scenaStrati.scena.posa(t);
    };
    const misura = () => {
      const hh = V.hHeader();
      if (pin) {
        const r = strati.getBoundingClientRect(), corsa = r.height - (innerHeight - hh);
        if (corsa > 0) scrivi((hh - r.top) / corsa);
      } else {
        // schermo basso: niente fermo, la pizza si apre mentre la scena sale dal 95% al 15% dello schermo
        const r = scenaStrati.getBoundingClientRect(), a = innerHeight * 0.95, b = innerHeight * 0.15;
        scrivi((a - r.top) / (a - b));
      }
    };
    // stessa corsa della misura a mano: dall'alto della sezione sotto l'header al fondo della sezione in fondo allo schermo
    const conScrollTrigger = () => {
      if (st) { st.kill(); st = null; }
      if (Mo && Mo.scrub) {
        st = pin
          ? Mo.scrub(strati, { start: () => "top top+=" + V.hHeader(), end: "bottom bottom", onUpdate: scrivi })
          : Mo.scrub(scenaStrati, { start: "top 95%", end: "top 15%", onUpdate: scrivi });
      }
      if (st && stacca) { stacca(); stacca = null; }
      if (!st && !stacca) stacca = V.suScroll(misura);
      if (Mo && Mo.refresh) Mo.refresh(60);
    };
    const imposta = () => {
      pin = alto.matches;                        // anche con "riduci movimento": lo scroll lo comanda l'utente
      strati.classList.toggle("pin", pin);
      scenaStrati.dataset.modo = "scroll";
      tPrima = -1;
      if (Mo) conScrollTrigger(); else misura();
    };
    imposta();
    stacca = V.suScroll(misura);
    alto.addEventListener("change", imposta);
    V.quandoMotion((m) => { Mo = m; if (m) conScrollTrigger(); });
    scenaStrati.addEventListener("scena-pronta", () => { tPrima = -1; if (st) scrivi(st.progress); else misura(); });

    /* partenza rimandata: il 3D si prepara quando la sezione entra davvero a schermo,
       oppure dopo il caricamento (e dopo il video della copertina), quello che viene prima */
    let partita = false;
    const parti = () => {
      if (partita) return;
      partita = true;
      V.avvia3d(scenaStrati).then(() => {
        // import fallito o WebGL assente: torna l'elenco dei cartellini sotto la foto
        if (!scenaStrati.classList.contains("pronta")) scenaStrati.classList.add("senza-3d");
      });
    };
    // con WebGL i cartellini aspettano il 3D invece di apparire per un attimo come elenco
    if (window.WebGLRenderingContext) scenaStrati.classList.add("in-arrivo");
    else scenaStrati.classList.add("senza-3d");
    if (IO) {
      const io = new IO((v) => { if (v.some((x) => x.isIntersecting)) { io.disconnect(); parti(); } },
        { rootMargin: "0px 0px -10% 0px" });
      io.observe(strati);
    }
    V.dopoCaricamento(2500).then(() => attesaVideo).then(parti);
  }

  /* ---------- Come si ordina: la scatola si apre con lo scroll, senza fermare la pagina ----------
     t va da 0 (la scena entra dal basso al 90% dello schermo) a 1 (la scena è salita al 30%).
     Passo I fino a 0.34, II fino a 0.7, poi III. Con movimento ridotto la scatola resta aperta
     (js/pizza3d.js) e nessun passo si accende. */
  $$("[data-passi]").forEach((sez) => {
    const scena = $("[data-scena=scatola]", sez);
    const passi = $$(".passo", sez);
    if (!scena) return;
    // i passi I, II, III si accendono con lo scroll
    let tPrima = -1;
    const aggiorna = () => {
      const r = scena.getBoundingClientRect(), a = innerHeight * 0.9, b = innerHeight * 0.3;
      const t = tra01((a - r.top) / (a - b));
      if (t === tPrima) return;
      tPrima = t;
      const k = t < 0.34 ? 0 : t < 0.7 ? 1 : 2;
      passi.forEach((p, i) => p.classList.toggle("attivo", t > 0.02 && i === k));
    };
    V.suScroll(aggiorna);
    aggiorna();

    // la scatola: resta chiusa finché non è tutta a schermo, poi si apre davanti a chi guarda.
    // Quando esce del tutto dallo schermo si richiude, così la volta dopo si vede di nuovo.
    // Un clic o un tocco (o Invio/Spazio) la apre e la chiude a mano.
    let ora = 0, meta = 0, raf = 0, pronta = false, inVista = false, ultimoTocco = 0;
    const durata = riduci ? 700 : 1800;
    const facile = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const vai = (verso) => {
      meta = verso;
      scena.setAttribute("aria-pressed", verso ? "true" : "false");
      scena.classList.toggle("aperta", !!verso);
      cancelAnimationFrame(raf);
      if (!pronta) { ora = verso; return; }
      const da = ora, inizio = performance.now(), lungo = durata * Math.abs(verso - da);
      if (lungo < 16) { ora = verso; scena.scena.posa(ora); return; }
      const passo = (adesso) => {
        const k = Math.min(1, (adesso - inizio) / lungo);
        ora = da + (verso - da) * facile(k);
        scena.scena.posa(ora);
        if (k < 1) raf = requestAnimationFrame(passo);
      };
      raf = requestAnimationFrame(passo);
    };
    // "tutta a schermo": almeno l'85% visibile (o tutta l'altezza libera, se la scena è più alta dello schermo)
    const quotaVista = () => {
      const r = scena.getBoundingClientRect(), hh = V.hHeader();
      const visibile = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, hh));
      return visibile / Math.min(r.height, innerHeight - hh);
    };
    const controlla = () => {
      const r = scena.getBoundingClientRect(), hh = V.hHeader();
      const quota = quotaVista();
      const fuori = r.bottom <= hh || r.top >= innerHeight;
      // si apre se dopo un attimo è ancora (quasi) tutta a schermo: passandoci sopra veloci resta chiusa
      if (quota >= 0.85 && !inVista) { inVista = true; if (pronta && !meta) setTimeout(() => { if (inVista && !meta && quotaVista() >= 0.7) vai(1); else if (inVista) inVista = false; }, 250); }
      else if (fuori && inVista) { inVista = false; vai(0); }
    };
    V.suScroll(controlla);
    addEventListener("resize", controlla, { passive: true });
    let giu = null;                                // un trascinamento (per girarla) non conta come clic
    scena.addEventListener("pointerdown", (e) => { giu = [e.clientX, e.clientY]; });
    scena.addEventListener("pointerup", (e) => {
      if (!giu) return;
      const mosso = Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) > 10;
      giu = null;
      if (mosso || e.timeStamp - ultimoTocco < 350) return;
      ultimoTocco = e.timeStamp;
      vai(meta ? 0 : 1);
    });
    scena.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vai(meta ? 0 : 1); }
    });
    scena.addEventListener("scena-pronta", () => {
      pronta = true;
      scena.scena.posa(0); ora = 0;
      inVista = false; controlla();               // se è già a schermo quando il 3D è pronto, si apre adesso
    });
  });

  /* ---------- Trittico di stagione: una tavola 4:3 e due quadrate ----------
     Dalle foto di stagione, senza la copertina e senza le foto con vetrina: false.
     Un tocco apre la lightbox su tutte le foto di stagione rimaste. */
  $$("[data-trittico]").forEach((el) => {
    const lista = (gruppi[el.dataset.trittico] || []).filter((f) => f.file !== cop.file && f.vetrina !== false);
    if (!lista.length) { el.hidden = true; return; }
    gruppi.trittico = lista;
    el.innerHTML = lista.slice(0, 3).map((f, i) => scatto(f, i, "trittico",
      { sizes: i ? "(min-width: 1024px) 28vw, 50vw" : "(min-width: 1024px) 56vw, 100vw" })).join("");
  });

  /* ---------- Pizze di stagione: schede (elenco in data/menu.js → stagione.pizze) ----------
     Elenco vuoto: in anteprima tre schede d'esempio, altrimenti l'invito a chiedere al telefono. */
  const SIZES_CARTA = "(min-width: 1024px) 30vw, (min-width: 720px) 46vw, 100vw";
  const carta = (p, i, foto, testoFoto) => `
    <article class="pizza-stagione${p.esempio ? " pizza-stagione--esempio" : ""}">
      ${foto ? scatto({ file: foto, testo: testoFoto || p.nome }, i, "carte", { sizes: SIZES_CARTA }) : ""}
      <div class="corpo">
        ${p.esempio ? `<span class="esempio">Esempio</span>` : ""}
        <h3>${esc(p.nome)}</h3>
        ${p.ingredienti && p.ingredienti.length ? `<p>${esc(maiuscola(p.ingredienti.join(", ")))}</p>` : ""}
        <div class="piede">${glifi(p)}<span class="prezzo">${p.prezzo ? euro(p.prezzo) : "– €"}</span></div>
      </div>
    </article>`;
  $$("[data-stagionali]").forEach((el) => {
    const testa = `<div class="stagionali-testa"><h3>Nel listino di questo periodo</h3><small>Prezzi della classica da 33 cm</small></div>`;
    if (pizzeStagione.length) {
      gruppi.carte = pizzeStagione.filter((p) => p.foto).map((p) => ({ file: p.foto, testo: p.nome }));
      let n = 0;
      el.innerHTML = testa + pizzeStagione.map((p) => carta(p, p.foto ? n++ : 0, p.foto)).join("");
    } else if (I.anteprima) {
      // esempi con le foto di stagione, prima quelle che il trittico non mostra già
      const foto = (gruppi.trittico || gruppi.stagione || []);
      const esempi = foto.slice(3).concat(foto.slice(0, 3)).slice(0, 3);
      gruppi.carte = esempi;
      el.innerHTML = testa +
        `<p class="nota-anteprima">Solo in anteprima: qui compariranno le pizze di stagione, appena saranno scritte in data/menu.js.</p>` +
        esempi.map((f, i) => carta({ nome: "Nome della pizza", ingredienti: ["ingredienti della pizza"], esempio: true }, i, f.file, f.testo)).join("");
    } else {
      // niente numero stampato: basta il link (il numero è nell'header e nel piè di pagina)
      el.innerHTML = `<div class="stagionali-vuoto"><p>Le pizze di stagione cambiano con il periodo.
        <a href="tel:${esc(I.telefonoLink)}">Chiedi al telefono</a> quelle di oggi.</p></div>`;
    }
  });

  /* =========================================================
     Regia della Home con GSAP: solo "full" (computer con mouse, movimento non ridotto).
     Tutto dentro gsap.matchMedia: se cambiano le impostazioni (o la finestra si stringe)
     il contesto si chiude e rimette ogni proprietà com'era. Ogni animazione finisce visibile
     e una rete di sicurezza porta in fondo l'entrata dopo 4,5 s.
     Parte quando js/motion.js è pronto (arriva dopo questo file), così i suoi agganci ci sono già.
     ========================================================= */
  const MQ_FULL = "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 760px)";
  V.quandoMotion((Mo) => {
    const g = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
    if (!Mo || !g || !ST || Mo.modo === "off") return;
    const prova = (nome, fn) => { try { return fn(); } catch (err) { console.warn("Home: " + nome, err); } };
    g.matchMedia().add(MQ_FULL, () => {
      const pulizie = [
        prova("entrata", entrataCopertina),
        prova("copertina allo scroll", copertinaAlloScroll),
        prova("banco", bancoDiLato)
      ].filter((f) => typeof f === "function");
      Mo.refresh(80);
      return () => pulizie.forEach((f) => prova("pulizia", f));
    });

    /* ---------- 1. Entrata della copertina ----------
       La foto è l'LCP: si vede dal primo fotogramma. Si apre da un ritaglio leggero (clip-path al 9%)
       e si assesta da 1.15 a 1 (--intro, moltiplicato nella scale di home.css: non tocca parallasse e zoom).
       Poi la testata "La Vespa" lettera per lettera da una maschera, i dati, il titolo (le parole le fa
       salire js/motion.js: data-split-delay nell'HTML), il sommario, i pulsanti e la didascalia. */
    function entrataCopertina() {
      const box = $(".copertina");
      if (!box || scrollY > innerHeight * 0.6) return null;   // pagina riaperta più in basso: niente entrata
      const cornice = $("[data-intro=foto]", box), img = cornice && $("img", cornice);
      // l'assestamento generico di motion.js (scale con transform) lascia il posto a questo
      if (img) { g.killTweensOf(img); g.set(img, { clearProps: "transform" }); }
      const tl = g.timeline({ defaults: { ease: "expo.out" } });
      if (cornice) {
        tl.fromTo(cornice, { clipPath: "inset(9% 9% 9% 9%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: "expo.inOut", clearProps: "clipPath" }, 0);
        tl.fromTo(cornice, { "--intro": 1.15 }, { "--intro": 1, duration: 2.4,
          onComplete: () => cornice.style.removeProperty("--intro") }, 0);
      }
      let sp = null;
      const nome = $(".testata-nome", box);
      if (nome && Split && nome.offsetParent) {
        sp = new Split(nome, { type: "chars", mask: "chars", charsClass: "testata-lettera" });
        tl.from(sp.chars, { yPercent: 112, duration: 1.25, stagger: 0.05,
          onComplete: () => { if (sp) { sp.revert(); sp = null; } } }, 0.2);
      }
      const meta = $$("[data-intro=meta]", box).filter((el) => el.offsetParent);
      const azioni = $$("[data-intro=azioni] > *", box);
      const cap = $("[data-intro=cap]", box);
      const via = { autoAlpha: 1, y: 0, x: 0, clearProps: "opacity,visibility,transform" };
      if (meta.length) tl.fromTo(meta, { autoAlpha: 0, y: 22 }, Object.assign({ duration: 1, stagger: 0.08 }, via), 0.45);
      if (azioni.length) tl.fromTo(azioni, { autoAlpha: 0, y: 26 }, Object.assign({ duration: 1, stagger: 0.1 }, via), 0.95);
      if (cap) tl.fromTo(cap, { autoAlpha: 0, x: -12 }, Object.assign({ duration: 0.8 }, via), 1.2);
      // rete di sicurezza: scheda in background, ticker fermo, qualsiasi intoppo → tutto al suo posto
      const fine = () => { if (tl.progress() < 1) tl.progress(1); if (sp) { sp.revert(); sp = null; } };
      const guardia = setTimeout(fine, 4500);
      return () => { clearTimeout(guardia); fine(); };
    }

    /* ---------- 2. La copertina si allontana ----------
       Lo zoom della foto è data-zoom nell'HTML (1 → 1.12 mentre esce). Qui il testo sale un po' più
       in fretta della pagina (profondità), solo da quando si comincia a scendere. */
    function copertinaAlloScroll() {
      const box = $(".copertina"), testo = box && $("[data-intro=testo]", box);
      if (!testo) return null;
      g.fromTo(testo, { yPercent: 0 }, { yPercent: -9, ease: "none",
        scrollTrigger: { trigger: box, start: "top top", end: "bottom top", scrub: 0.6, invalidateOnRefresh: true } });
      return null;
    }

    /* ---------- 3. Dal banco: le foto scorrono di lato ----------
       Il fermo e lo scorrimento sono di js/motion.js (data-horizontal, tween in _vespaOrizzontale).
       Qui ogni foto scivola un poco nella sua cornice in senso contrario (--hx, translate a parte
       in home.css) e la barretta sotto la pista segue la corsa. */
    function bancoDiLato() {
      const pista = $(".banco-pista"), corsa = pista && pista._vespaOrizzontale;
      if (!corsa) return null;
      $$(".scatto", pista).forEach((s) => {
        const img = $(".scatto-foto img", s);
        if (!img) return;
        g.fromTo(img, { "--hx": "6%" }, { "--hx": "-6%", ease: "none",
          scrollTrigger: { trigger: s, containerAnimation: corsa, start: "left right", end: "right left", scrub: true } });
      });
      const barra = $(".banco-avanza", pista), st0 = corsa.scrollTrigger;
      if (barra && st0) {
        ST.create({ trigger: pista, start: () => st0.start, end: () => st0.end,
          onUpdate: (s) => barra.style.setProperty("--avanza", s.progress.toFixed(4)) });
      }
      return () => {
        $$(".scatto-foto img", pista).forEach((i) => i.style.removeProperty("--hx"));
        if (barra) barra.style.removeProperty("--avanza");
      };
    }
  });
})();
