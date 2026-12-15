/* Pulsante Pausa/Riproduci per i video che partono da soli (WCAG 2.2.2: ciò che si muove per più di 5 secondi
   si deve poter fermare). Il pulsante è il [data-video-pausa] nello stesso contenitore del video.
   Restituisce una funzione che dice se l'utente lo ha fermato: chi fa ripartire il video quando torna a schermo la controlla. */
export function pausaVideo(video: HTMLVideoElement, segnale: AbortSignal) {
  const b = video.parentElement?.querySelector<HTMLButtonElement>("[data-video-pausa]");
  let fermo = false;
  b?.addEventListener("click", () => {
    fermo = !fermo;
    b.setAttribute("aria-pressed", String(fermo));
    b.setAttribute("aria-label", fermo ? "Fai ripartire il video" : "Metti in pausa il video");
    if (fermo) video.pause(); else video.play().catch(() => {});
  }, { signal: segnale });
  return () => fermo;
}
