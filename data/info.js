/* =========================================================
   INFO PIZZERIA – contatti e orari.
   Vengono usati automaticamente in tutte le pagine.
   ========================================================= */
window.INFO = {
  // true finché il sito è in prova: mostra l'etichetta "Anteprima" e le schede d'esempio.
  // Mettere false prima di pubblicare.
  anteprima: false,
  nome: "Pizzeria La Vespa",
  titolare: "Daniel Dalla Rizza",
  ragioneSociale: "Pizzeria La Vespa di Dalla Rizza Daniel",  // come nei dati fiscali (va nel piè di pagina con la P. IVA)
  piva: "04535730263",                   // obbligatoria sul sito (art. 35 DPR 633/72)
  codiceFiscale: "",                     // del titolare, se diverso dalla P. IVA (facoltativo, per l'informativa privacy)
  telefono: "049 944 0407",
  telefonoLink: "+390499440407",
  whatsapp: "",                          // es. "+393331234567" – vuoto = nascosto
  email: "pizzerialavespa@gmail.com",
  indirizzo: "Via Statue, 147",
  citta: "35015 Galliera Veneta (PD)",   // dai dati fiscali (Mottinello Nuovo è la frazione)
  mappaQuery: "Pizzeria La Vespa, Via Statue 147, Galliera Veneta",
  servizi: ["Asporto", "Consegna a domicilio"],
  social: {
    facebook: "",                        // incollare il link
    instagram: ""
  },
  // Orari: 0 = domenica … 6 = sabato. null = chiuso. Formato "HH:MM".
  orari: {
    1: null,
    2: ["18:00", "22:00"],
    3: ["18:00", "22:00"],
    4: ["18:00", "22:00"],
    5: ["18:00", "22:00"],
    6: ["17:30", "22:00"],
    0: ["17:30", "22:00"]
  },
  // Chiusure straordinarie o ferie: testo libero, vuoto = nascosto
  avviso: "",
  // Feste: dal foglio "Buone feste! Calendario aperture e chiusure" appeso in pizzeria.
  // chiuso: i giorni di chiusura (anno-mese-giorno). Lo stato "aperto ora" e "stasera/domani" ne tengono conto;
  // l'avviso si vede su Menu e Contatti fino al giorno "al" compreso, poi sparisce da solo.
  // Nei giorni aperti vale l'orario normale. Per le prossime feste: cambiare date e testo.
  feste: {
    dal: "2026-12-21",
    al: "2027-01-06",
    testo: "Feste: chiuso il 25 dicembre e dal 28 dicembre al 1° gennaio; chiuso anche lunedì 21 dicembre e lunedì 4 gennaio. Gli altri giorni siamo aperti con l'orario di sempre.",
    chiuso: ["2026-12-21", "2026-12-25", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-04"]
  }
};
