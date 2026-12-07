/* =========================================================
   Pagina Contatti: la mappa di Google si carica solo col consenso "mappa" (js/consenso.js).
   Il clic su "Mostra la mappa" vale come consenso (il testo accanto spiega cosa riceve Google);
   se il consenso c'è già, la mappa si carica da sola. Ritirato il consenso, la mappa sparisce.
   Prima del consenso nessuna richiesta a Google: l'iframe #mappa non ha src.
   I link "Apri in Google Maps" ([data-mappa-link]) li imposta main.js.
   Movimento: la cornice della mappa si apre con lo scroll (--apri 0–1, Motion.scrub),
   solo nei modi "full" e "light"; altrimenti contatti.css la lascia piena.
   ========================================================= */
(function () {
  const V = window.Vespa;
  const I = (V && V.I) || window.INFO || {};
  const bottone = document.querySelector("[data-mappa-carica]");
  const mappa = document.getElementById("mappa");
  const cornice = document.querySelector(".mappa-cornice");

  // la cornice si apre mentre arriva a schermo (mai del tutto chiusa: al peggio resta un margine)
  if (V && V.quandoMotion && cornice) V.quandoMotion((m) => {
    if (!m || !m.scrub || (m.modo !== "full" && m.modo !== "light")) return;
    m.scrub(cornice, { start: "top bottom", end: "top 40%", onUpdate: (p) => cornice.style.setProperty("--apri", p.toFixed(3)) });
  });

  if (!bottone || !mappa) return;

  const C = window.Consenso;
  const segnaposto = bottone.closest(".mappa-segnaposto");
  const carica = (fuoco) => {
    const query = I.mappaQuery || [I.nome, I.indirizzo, I.citta].filter(Boolean).join(", ");
    mappa.src = "https://maps.google.com/maps?q=" + encodeURIComponent(query) + "&z=15&output=embed";
    mappa.hidden = false;
    if (segnaposto) segnaposto.hidden = true;
    if (fuoco) mappa.focus();   // il fuoco passa alla mappa, così non si perde
  };
  const togli = () => {
    mappa.removeAttribute("src");
    mappa.hidden = true;
    if (segnaposto) segnaposto.hidden = false;
  };
  bottone.addEventListener("click", () => {
    if (C) { C.dai("mappa"); mappa.focus(); }   // il consenso accende la mappa (ascoltatore qui sotto)
    else carica(true);
  });
  if (C) {
    if (C.ha("mappa")) carica(false);
    C.su((scelte) => { if (scelte.mappa) { if (!mappa.getAttribute("src")) carica(false); } else togli(); });
  }
})();
