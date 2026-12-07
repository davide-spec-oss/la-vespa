/* =========================================================
   Pagina Storia: movimento legato allo scroll (js/motion.js deve esserci, arriva dopo).
   - le tappe (.marginalia .punto): il filo lime sopra ogni tappa si disegna
     una dopo l'altra mentre si scende (--f, 0–1, su ogni .punto);
   - la citazione: il filetto lime sopra la frase si allunga entrando (--q, 0–1).
   Solo nei modi "full" e "light": con "riduci movimento", senza GSAP o con il risparmio
   energetico le variabili non si scrivono e il CSS (storia.css) mostra tutto pieno.
   Le altre comparse (titoli divisi, zoom, parallasse, scaglioni) sono agganci HTML in storia.html.
   ========================================================= */
(function () {
  const V = window.Vespa;
  if (!V || !V.quandoMotion) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tra = (a, b, x) => Math.min(b, Math.max(a, x));

  V.quandoMotion((m) => {
    if (!m || !m.scrub || (m.modo !== "full" && m.modo !== "light")) return;

    // tappe: una corsa sola per tutte, ogni tappa riempie il suo tratto
    const tappe = $(".marginalia");
    const punti = tappe ? $$(".punto", tappe) : [];
    if (punti.length) {
      const n = punti.length;
      m.scrub(tappe, {
        start: "top 82%", end: "bottom 58%",
        onUpdate: (p) => punti.forEach((el, i) => el.style.setProperty("--f", tra(0, 1, p * n - i).toFixed(3)))
      });
    }

    // citazione: il filetto lime si allunga mentre la frase sale
    const cit = $(".citazione");
    if (cit) m.scrub(cit, { start: "top 88%", end: "top 55%", onUpdate: (p) => cit.style.setProperty("--q", p.toFixed(3)) });
  });
})();
