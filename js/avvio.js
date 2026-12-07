/* =========================================================
   Primo script di ogni pagina (in cima all'head, prima dei fogli di stile).
   Era scritto dentro l'HTML: ora è un file, così la Content-Security-Policy può vietare gli script in linea.
   ========================================================= */
/* transizione tra pagine: se il browser la annulla (es. "riduci movimento"), niente errori in console.
     Sta in cima all'head, prima dei fogli di stile: pagereveal può arrivare prima di tutto il resto. */
    (function () { var zitto = function (e) { var v = e.viewTransition; if (v) [v.ready, v.finished, v.updateCallbackDone].forEach(function (p) { if (p) p.catch(function () {}); }); };
      addEventListener("pagereveal", zitto); addEventListener("pageswap", zitto);
      /* a volte il browser annulla la transizione prima ancora di pagereveal ("Page already revealed"):
         si zittisce solo quell'errore, tutti gli altri restano visibili */
      addEventListener("unhandledrejection", function (e) { var r = e.reason; if (r && r.name === "InvalidStateError" && /Transition was aborted/.test(r.message || "")) e.preventDefault(); }); })();
