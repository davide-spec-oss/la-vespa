/* =========================================================
   FOTO – galleria e immagini del sito.

   Per aggiungere una foto alla galleria:
   1. copiare il file in img/pizze/  (es. img/pizze/margherita.jpg)
   2. aggiungere una riga qui sotto:
        { file: "img/pizze/margherita.jpg", testo: "Margherita" },
   Facoltativo: stagione: true → compare anche nella striscia "Di stagione" in Home.
   Facoltativo: vetrina: false → la foto non compare nelle griglie, solo in "Tutte le foto".
   La miniatura viene cercata in img/pizze/mini/ con lo stesso nome; se manca si usa la foto grande.

   Le didascalie sono lette dalle foto: DA CONFERMARE con il titolare.
   ========================================================= */
window.FOTO = {
  galleria: [
    // foto del 5/12/2026. Porcini confermati dal cliente (15/12/2026).
    { file: "img/pizze/radicchio-pancetta-funghi.jpg", testo: "Radicchio tardivo, pancetta e porcini", stagione: true },
    { file: "img/pizze/mezza-e-mezza.jpg", testo: "Mezza e mezza: crudo, zucca e noci da una parte, salsiccia e radicchio dall'altra", stagione: true },
    // DA CONFERMARE con il titolare: la foto mostra asparagi bianchi, non pomodorini. vetrina: false = non compare nelle griglie, solo in "Tutte le foto".
    { file: "img/pizze/burrata-gamberi-pesto.jpg", testo: "Burrata, code di gambero, asparagi bianchi e pesto", vetrina: false },
    { file: "img/pizze/zucca-salsiccia-cipolla.jpg", testo: "Zucca, salsiccia e cipolla caramellata", stagione: true },
    { file: "img/pizze/chiodini-radicchio-salsiccia.jpg", testo: "Finferli, radicchio e salsiccia", stagione: true },
    { file: "img/pizze/crudo-porcini-asporto.jpg", testo: "Speck, finferli e granola di nocciole, pronta nella scatola" },
    { file: "img/pizze/pomodoro-acciughe.jpg", testo: "Pomodorini freschi, acciughe e ricotta" },
    { file: "img/pizze/speck-zucca-rosmarino.jpg", testo: "Pancetta, zucca e rosmarino", stagione: true },
    { file: "img/pizze/salmone-rucola.jpg", testo: "Salmone e rucola" },
    { file: "img/pizze/crudo-zucca-noci.jpg", testo: "Crudo, zucca e noci", stagione: true },
    { file: "img/pizze/champignon-salamino-ricotta.jpg", testo: "Champignon, salamino, ricotta e mandorle" },
    { file: "img/pizze/salame-salsiccia-cipolla.jpg", testo: "Soppressa, salsiccia e cipolla caramellata" },
    { file: "img/pizze/prosciutto-cotto.jpg", testo: "Prosciutto cotto" },
    { file: "img/pizze/salamino-funghi.jpg", testo: "Salamino e finferli" },
    // la foto mostra pomodori secchi, olive e cipolla (caramellata, confermato dal cliente 15/12/2026; niente radicchio). Tolto stagione: true.
    { file: "img/pizze/radicchio-cipolla-scaglie.jpg", testo: "Pomodori secchi, olive, cipolla caramellata e scaglie di formaggio" }
  ],

  // la pizza che appare negli oggetti 3D: foto vista dall'alto, ritagliata quadrata
  pizza3d: "img/3d/pizza.jpg",

  // "Strato per strato" (Home): le foto vere di ogni strato, fatte in pizzeria e raddrizzate da sito/scripts/strati-foto.mjs.
  // Togliendo questa voce la scena torna a ricavare gli strati dalla sola pizza3d.
  strati3d: {
    impasto: "img/3d/strati/impasto.jpg",
    pomodoro: "img/3d/strati/pomodoro.jpg",
    mozzarella: "img/3d/strati/mozzarella.jpg",
    condimenti: "img/3d/strati/condimenti.jpg"
  },

  // foto del coperchio del cartone vero, vista dall'alto e ritagliata quadrata.
  // Vuoto = coperchio bianco con il logo stampato.
  scatola: "img/3d/scatola.jpg",

  logo: "img/logo/logo.png",
  logoPiccolo: "img/logo/logo-200.png",
  mascotte: "img/logo/mascotte.png",            // il personaggio del logo (vecchio nome del file cambiato): è solo il logo
  mascottePiccola: "img/logo/mascotte-96.png",
  locale: {
    bancone: "img/locale/bancone.jpg",
    bancone2: "img/locale/bancone-2.jpg",
    insegna: "img/locale/insegna.jpg",
    bancoCucina: "img/locale/banco-cucina.jpg",  // ritaglio del banco senza addobbi e senza lavagna
    banconeSera: "img/locale/bancone-sera.jpg",  // il banco di sera, con gli addobbi di Natale (Storia)
    banconeSera2: "img/locale/bancone-sera-2.jpg"
  },

  // il forno a legna (foto del 5 dicembre 2026). Il fuoco si muove con js/fuoco.js:
  // in index.html e storia.html l'attributo data-fuoco dice dov'è la bocca del forno nella foto.
  forno: {
    fuoco: "img/forno/forno-fuoco.jpg",          // Home, sezione "Il forno"
    verticale: "img/forno/forno-verticale.jpg",  // Storia
    sala: "img/forno/forno-sala.jpg"             // il forno con il banco e le patate (non ancora usata)
  },

  /* ==================================================================
     DA QUI IN GIÙ NON TOCCARE: lo compila chi sviluppa il sito.
     Foto ingrandite e video (Higgsfield), sempre ricavati dalle foto vere.
     Vuoto = il sito usa le foto normali qui sopra.
     Se sostituite una foto tenendo lo stesso nome, cancellate la sua riga in "grandi".
     ================================================================== */
  // la copertina della Home è il forno a legna: la foto è il primo fotogramma del video (video.forno qui sotto)
  copertina: { file: "img/forno/forno-video.jpg", testo: "Il forno a legna della Vespa, acceso", posizione: "56% 50%" },
  grandi: {
    // "img/pizze/zucca-salsiccia-cipolla.jpg": { 2100: "img/hf/pizze/zucca-salsiccia-cipolla-2100.jpg" },  // chiave = larghezza vera in pixel
  },
  video: {
    copertina: { mp4: "", poster: "" },  // (vecchio video IA della copertina: non più usato)
    // il forno a legna in loop, dal video vero del 5/12/2026 (stabilizzato, 3,2 s ad anello, senza audio)
    forno: { mp4: "img/forno/forno-video.mp4?v=20261207b", mini: "img/forno/forno-video-mini.mp4?v=20261207b" }
  },
  // foto vive: clip di Higgsfield fatte dalle foto vere (Materiali/higgsfield/GUIDA.md), lavorate con .claude/clip.py.
  // chiave = la foto della galleria; la clip compare sopra la foto ovunque sia mostrata. Vuoto = solo foto.
  clip: {
  },
  pizza3dGrande: ""                      // solo computer; vuoto = img/3d/pizza.jpg
};
