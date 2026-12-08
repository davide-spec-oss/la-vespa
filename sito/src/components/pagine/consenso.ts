/* Consenso per la mappa di Google, nel browser. Stessa memoria del sito attuale (js/consenso.js):
   localStorage "vespa-consenso" = { versione, data, scelte: { mappa: true/false } }, valida 6 mesi.
   È lo strumento tecnico descritto nella pagina Privacy (tabella dei cookie): nessun cookie.
   Il banner (components/Consenso.astro) usa la stessa chiave. Ogni salvataggio manda l'evento "vespa-consenso"
   sul document, così la mappa si accende o si spegne subito anche se la scelta arriva dal banner. */
const CHIAVE = "vespa-consenso";
const VERSIONE = 1;
const DURATA = 180 * 24 * 60 * 60 * 1000;   // 6 mesi, poi la scelta si richiede

type Scelte = Record<string, boolean>;

export function scelte(): Scelte | null {
  try {
    const r = JSON.parse(localStorage.getItem(CHIAVE) || "null");
    if (!r || r.versione !== VERSIONE || !r.data || Date.now() - Date.parse(r.data) > DURATA) return null;
    return (r.scelte || {}) as Scelte;
  } catch { return null; }
}

export const ha = (voce: string) => !!scelte()?.[voce];

export function salva(nuove: Scelte) {
  const tutte = { ...(scelte() || {}), ...nuove };
  try { localStorage.setItem(CHIAVE, JSON.stringify({ versione: VERSIONE, data: new Date().toISOString(), scelte: tutte })); }
  catch { /* navigazione privata: la scelta vale per questa visita */ }
  document.dispatchEvent(new CustomEvent("vespa-consenso", { detail: tutte }));
  return tutte;
}
