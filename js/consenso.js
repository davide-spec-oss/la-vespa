/* =========================================================
   CONSENSO – cookie e contenuti esterni (GDPR, direttiva ePrivacy, linee guida del Garante del 10/6/2021).

   Cosa usa il sito, oggi:
   - nessun cookie suo. Nel browser si salva solo la scelta fatta qui (localStorage "vespa-consenso"):
     è uno strumento tecnico, non serve consenso per salvarlo.
   - la mappa di Google (pagina Contatti): si carica solo col consenso "mappa". Prima, nessuna richiesta a Google.
   - caratteri, foto, video e script sono tutti ospitati sul sito: nessun altro servizio esterno.

   Come funziona il banner (regole del Garante):
   - compare alla prima visita, in basso, senza bloccare la pagina (niente "cookie wall");
   - "Rifiuta" e "Accetta" hanno lo stesso peso; la X chiude e vale come rifiuto;
   - nessuna casella già spuntata; "Scegli" permette di decidere per ogni voce;
   - la scelta si ricorda per 6 mesi (poi si richiede) e si cambia quando si vuole dal link
     "Preferenze cookie" nel piè di pagina (qualsiasi elemento con data-consenso-apri).

   Per aggiungere in futuro statistiche o altri servizi: una voce in VOCI (attiva: true), poi nel codice
   del servizio Consenso.ha("chiave") prima di caricarlo e Consenso.su(fn) per accenderlo/spegnerlo.
   Aggiungendo una voce va alzata VERSIONE: così il banner ricompare e chiede di nuovo.

   API: window.Consenso = { ha(voce), dai(voce), apri(), su(fn) }
   ========================================================= */
(function () {
  "use strict";
  const CHIAVE = "vespa-consenso";
  const VERSIONE = 1;
  const DURATA = 180 * 24 * 60 * 60 * 1000;   // 6 mesi
  const VOCI = [
    { chiave: "mappa", nome: "Mappa di Google", attiva: true,
      testo: "Mostra la mappa nella pagina Contatti. Caricandola, Google riceve il tuo indirizzo IP e può usare cookie propri." }
    // { chiave: "statistiche", nome: "Statistiche", attiva: false, testo: "…" }
  ].filter((v) => v.attiva);

  const ascolta = [];
  const leggi = () => {
    try {
      const r = JSON.parse(localStorage.getItem(CHIAVE) || "null");
      if (!r || r.versione !== VERSIONE || !r.data || Date.now() - Date.parse(r.data) > DURATA) return null;
      return r;
    } catch (e) { return null; }
  };
  let scelta = leggi();
  const salva = (scelte) => {
    scelta = { versione: VERSIONE, data: new Date().toISOString(), scelte };
    try { localStorage.setItem(CHIAVE, JSON.stringify(scelta)); } catch (e) { /* navigazione privata: vale per questa visita */ }
    ascolta.forEach((fn) => { try { fn(scelte); } catch (e) { console.warn("Consenso:", e); } });
  };
  const ha = (voce) => !!(scelta && scelta.scelte && scelta.scelte[voce]);
  const tutte = (si) => Object.fromEntries(VOCI.map((v) => [v.chiave, si]));

  /* ---------- il banner ---------- */
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let box = null, ultimoFuoco = null;
  function costruisci() {
    box = document.createElement("section");
    box.className = "consenso";
    box.setAttribute("data-tono", "notte");
    box.setAttribute("aria-labelledby", "consenso-titolo");
    box.setAttribute("aria-describedby", "consenso-testo");
    box.hidden = true;
    box.innerHTML = `
      <div class="consenso-scatola">
        <button class="consenso-chiudi" type="button" aria-label="Chiudi: rifiuta i cookie non necessari" data-c="rifiuta">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <h2 class="consenso-titolo" id="consenso-titolo">Cookie e privacy</h2>
        <p class="consenso-testo" id="consenso-testo">Niente cookie di profilazione né statistiche: chiediamo il permesso solo per la
          mappa di Google. Puoi cambiare idea da "Preferenze cookie" in fondo alla pagina. <a href="privacy.html#cookie">Informativa</a>.</p>
        <div class="consenso-scelte" id="consenso-scelte" hidden>
          <label class="consenso-voce"><input type="checkbox" checked disabled>
            <span><b>Necessari</b> <small>Sempre attivi</small><br>Ricordano la scelta che fai qui, nel tuo browser. Nessun cookie.</span></label>
          ${VOCI.map((v) => `<label class="consenso-voce"><input type="checkbox" data-voce="${esc(v.chiave)}">
            <span><b>${esc(v.nome)}</b><br>${esc(v.testo)}</span></label>`).join("")}
        </div>
        <div class="consenso-azioni">
          <button class="btn btn--sm consenso-btn" type="button" data-c="rifiuta">Rifiuta</button>
          <button class="btn btn--sm consenso-btn" type="button" data-c="accetta">Accetta</button>
          <button class="link consenso-scegli" type="button" data-c="scegli" aria-expanded="false" aria-controls="consenso-scelte">Scegli</button>
          <button class="btn btn--sm btn--filo consenso-salva" type="button" data-c="salva" hidden>Salva le scelte</button>
        </div>
      </div>`;
    // all'inizio della pagina, così con la tastiera si raggiunge subito (sullo schermo sta in basso)
    const salta = document.querySelector(".salta");
    if (salta) salta.after(box); else document.body.prepend(box);

    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-c]");
      if (!b) return;
      const c = b.dataset.c;
      if (c === "rifiuta") { salva(tutte(false)); chiudi(); }
      else if (c === "accetta") { salva(tutte(true)); chiudi(); }
      else if (c === "scegli") mostraScelte(true);
      else if (c === "salva") {
        salva(Object.fromEntries([...box.querySelectorAll("[data-voce]")].map((i) => [i.dataset.voce, i.checked])));
        chiudi();
      }
    });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape" && box.dataset.aperto === "preferenze") { e.preventDefault(); chiudi(); } });
  }
  function mostraScelte(si) {
    box.querySelector(".consenso-scelte").hidden = !si;
    box.querySelector(".consenso-salva").hidden = !si;
    const sc = box.querySelector(".consenso-scegli");
    sc.hidden = si; sc.setAttribute("aria-expanded", String(si));
    if (si) { const prima = box.querySelector("[data-voce]"); if (prima) prima.focus(); }
  }
  function mostra(preferenze) {
    if (!box) costruisci();
    box.querySelectorAll("[data-voce]").forEach((i) => { i.checked = ha(i.dataset.voce); });
    mostraScelte(!!preferenze);
    box.dataset.aperto = preferenze ? "preferenze" : "banner";
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add("aperto"));
    document.documentElement.classList.add("consenso-aperto");
    if (preferenze) { ultimoFuoco = document.activeElement; box.querySelector("[data-voce], .consenso-btn").focus(); }
  }
  function chiudi() {
    if (!box) return;
    box.classList.remove("aperto");
    box.hidden = true;
    document.documentElement.classList.remove("consenso-aperto");
    if (ultimoFuoco && document.contains(ultimoFuoco)) ultimoFuoco.focus();
    ultimoFuoco = null;
  }

  // "Preferenze cookie" (piè di pagina, informativa): riapre con le scelte visibili
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-consenso-apri]");
    if (!a) return;
    e.preventDefault();
    mostra(true);
  });

  window.Consenso = {
    ha,
    dai: (voce) => salva(Object.assign(tutte(false), (scelta && scelta.scelte) || {}, { [voce]: true })),
    apri: () => mostra(true),
    su: (fn) => { ascolta.push(fn); }
  };

  if (!scelta && VOCI.length) {
    const via = () => mostra(false);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", via, { once: true }); else via();
  }
})();
