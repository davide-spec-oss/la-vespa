/* =========================================================
   MENU – l'UNICO file da modificare per pizze, prezzi e stagione.
   Fonte: "LISTINO corretto 2025 modifica prezzi.pdf"

   Una pizza è una riga così:
     { nome: "Margherita", prezzo: 5.50 },
   Campi facoltativi:
     ingredienti: ["pomodoro", "origano"]  → riga piccola sotto il nome
     tag: ["vegetariana"] o ["piccante"]   → pallino colorato + filtro
     stagionale: true                      → finisce anche in "Di stagione" in Home
     foto: "img/pizze/nome-file.jpg"       → icona foto cliccabile nel menu

   Per una pizza nuova: copiare una riga, cambiare nome e prezzo, salvare.
   Per toglierla: cancellare la riga.
   ========================================================= */
window.MENU = {

  /* ---- La stagione: cambia ogni qualche mese ---- */
  stagione: {
    nome: "Autunno e inverno",
    // ingredienti di stagione che si possono aggiungere alle pizze (confermati dal titolare: solo questi due)
    ingredienti: ["radicchio tardivo", "zucca"],
    nota: "Si aggiungono a qualsiasi pizza, con il supplemento indicato nei formati.",

    // LE PIZZE DI STAGIONE: una riga per pizza. Compaiono in Home e in cima al Menu.
    // Esempio:
    //   { nome: "Zucca e pancetta", ingredienti: ["mozzarella", "zucca", "pancetta"], prezzo: 9.50, foto: "img/pizze/speck-zucca-rosmarino.jpg" },
    // "foto" è facoltativa. Elenco vuoto = in Home compare l'invito a chiedere al telefono.
    // Dai fogli appesi in pizzeria (8 dicembre 2026). Le foto arrivano più avanti: aggiungere foto: "img/pizze/…jpg".
    pizze: [
      { nome: "Zucca, nocciole, miele e speck", ingredienti: ["zucca al forno", "granella di nocciole", "miele", "speck I.G.P."], prezzo: 12.50 },
      { nome: "Zucca, salsiccia e cipolla alla birra", ingredienti: ["zucca al forno", "salsiccia", "cipolla caramellata alla birra"], prezzo: 10.50 },
      { nome: "Zucca, porcini e radicchio", ingredienti: ["zucca al forno", "porcini", "radicchio rosso"], prezzo: 12.00 },
      { nome: "Radicchio, porcini e pancetta", ingredienti: ["radicchio di Treviso", "porcini", "pancetta nostrana al pepe"], prezzo: 12.50 },
      { nome: "Radicchio, ricotta e salamino", ingredienti: ["radicchio di Treviso", "ricotta", "salamino piccante", "mandorle tostate"], prezzo: 11.00, tag: ["piccante"] },
      { nome: "Radicchio, lardo e tartufo", ingredienti: ["radicchio di Treviso", "lardo", "olio al tartufo", "grana"], prezzo: 14.00 }
    ]
  },

  categorie: [
    {
      id: "classiche",
      nome: "Pizze classiche",
      pizze: [
        { nome: "Marinara", ingredienti: ["pomodoro", "origano", "aglio"], prezzo: 4.00, tag: ["vegetariana"] },
        { nome: "Margherita", prezzo: 5.50, tag: ["vegetariana"] },
        { nome: "Diavola", prezzo: 6.50, tag: ["piccante"] },
        { nome: "Wurstel", prezzo: 6.50 },
        { nome: "Acciughe", prezzo: 7.50 },
        { nome: "Prosciutto funghi", prezzo: 7.50 },
        { nome: "Crudo D.O.P.", prezzo: 7.50 },
        { nome: "Porchetta trevigiana", prezzo: 7.50 },
        { nome: "Salsiccia patate al forno", prezzo: 7.50 },
        { nome: "Patate fritte", prezzo: 7.50, tag: ["vegetariana"] },
        { nome: "Spinaci ricotta", prezzo: 7.50, tag: ["vegetariana"] },
        { nome: "Quattro formaggi", prezzo: 8.50, tag: ["vegetariana"] },
        { nome: "Verdure tris", prezzo: 8.50, tag: ["vegetariana"] },
        { nome: "Gorgonzola speck I.G.P.", prezzo: 8.50 },
        { nome: "Panna speck I.G.P.", prezzo: 8.50 },
        { nome: "Asiago chiodini", prezzo: 8.50 },
        { nome: "Salsiccia patate scamorza", prezzo: 8.50 },
        { nome: "Stracchino rucola pomodorini", prezzo: 8.50, tag: ["vegetariana"] },
        { nome: "Melanzane grana", prezzo: 8.50, tag: ["vegetariana"] },
        { nome: "Brie pancetta stufata", prezzo: 8.50 },
        { nome: "Asiago sopressa", prezzo: 8.50 },
        { nome: "Asparagi gamberetti", prezzo: 8.50 },
        { nome: "Capricciosa", prezzo: 9.00 },
        { nome: "Tonno cipolla", prezzo: 9.00 },
        { nome: "Pomodorini bufala", prezzo: 9.00, tag: ["vegetariana"] },
        { nome: "Pomodorini rucola grana", prezzo: 9.50, tag: ["vegetariana"] },
        { nome: "Quattro stagioni", prezzo: 10.00 },
        { nome: "Porcini porchetta", prezzo: 10.00 },
        { nome: "Vegetariana", prezzo: 10.50, tag: ["vegetariana"] },
        { nome: "Bresaola rucola grana", prezzo: 10.50 },
        { nome: "Sfilacci rucola grana", prezzo: 10.50 },
        { nome: "Misto bosco", prezzo: 11.00 }
      ]
    },
    {
      id: "speciali",
      nome: "Pizze speciali",
      pizze: [
        { nome: "Margherita con solo bufala", prezzo: 6.50, tag: ["vegetariana"] },
        { nome: "Bufala acciughe origano", prezzo: 9.00 },
        { nome: "Tonno philadelphia pomodorini", prezzo: 9.50 },
        { nome: "Chiodini gorgonzola sopressa", prezzo: 9.50 },
        { nome: "Prosciutto pomodori secchi gorgonzola", prezzo: 9.50 },
        { nome: "Salamino peperoni zucchine cipolla", prezzo: 10.00 },
        { nome: "Bufala salamino pomodori secchi olive", prezzo: 10.50 },
        { nome: "Salamino brie carciofi olive", prezzo: 10.50 },
        { nome: "Burrata rucola crudo D.O.P.", prezzo: 10.50 },
        { nome: "Porcini lardo melanzane", prezzo: 11.00 },
        { nome: "Porcini pecorino salamino cipolla", prezzo: 11.50 },
        { nome: "Tonno cipolla pomodorini pesto", prezzo: 11.50 }
      ]
    },
    {
      id: "pesce",
      nome: "Speciali con pesce",
      pizze: [
        { nome: "Insalata di mare", prezzo: 9.00 },
        { nome: "Code di gambero cipolla porcini", prezzo: 12.50 },
        { nome: "Bufala, code di gambero, pesto, asparagi", prezzo: 13.00, foto: "img/pizze/burrata-gamberi-pesto.jpg" }, // confermata dal cliente (15/12/2026)
        { nome: "Insalata di mare, code di gambero, salmone", prezzo: 14.00 }
      ]
    },
    {
      id: "oktoberfest",
      nome: "Pizze Oktoberfest",
      // Ingredienti dal foglio appeso in pizzeria (8 dicembre 2026). Prezzi dai cartelli con le foto delle pizze
      // appesi in pizzeria (foto del 12 dicembre 2026): n° 1 = "Oktoberfest 2014", n° 2 = "2016", n° 3 = "2017", n° 4 = "2018".
      // Si vedono tutto l'anno, senza foto (scelta del titolare, 13 dicembre 2026). n° 2: cipolla caramellata come sul cartello.
      pizze: [
        { nome: "Oktoberfest n° 1", ingredienti: ["patate al forno", "speck", "wurstel intero"], prezzo: 10.50 },
        { nome: "Oktoberfest n° 2", ingredienti: ["pancetta stufata", "peperoni", "cipolla caramellata", "wurstel intero"], prezzo: 10.50 },
        { nome: "Oktoberfest n° 3", ingredienti: ["peperoni", "salsiccia", "scamorza", "senape"], prezzo: 10.00 },
        { nome: "Oktoberfest n° 4", ingredienti: ["cipolla", "peperoni", "senape", "speck"], prezzo: 10.00 }
      ]
    },
    {
      id: "calzoni",
      nome: "Calzoni",
      pizze: [
        { nome: "Prosciutto funghi", prezzo: 7.50 },
        { nome: "Salsiccia peperoni porchetta", prezzo: 9.50 },
        { nome: "Prosciutto porcini gorgonzola", prezzo: 10.00 },
        { nome: "Verdure tris grana", prezzo: 10.50, tag: ["vegetariana"] }
      ]
    },
    {
      id: "focacce",
      nome: "Focacce",
      pizze: [
        { nome: "Olio rosmarino sale", prezzo: 3.00, tag: ["vegetariana"] },
        { nome: "Olio rosmarino sale porchetta", prezzo: 4.50 },
        { nome: "Olio pomodorini bufala origano", prezzo: 4.50, tag: ["vegetariana"] },
        { nome: "Olio verdure tris", prezzo: 4.50, tag: ["vegetariana"] }
      ]
    },
    {
      id: "fritti",
      nome: "Fritti",
      pizze: [
        { nome: "Patate fritte", prezzo: 3.50 },
        { nome: "Crocchette di pollo", prezzo: 4.50 },
        { nome: "Olive ascolane", prezzo: 4.50 },
        { nome: "Verdure pastellate", prezzo: 4.50 },
        { nome: "Jalapeños ripieni", prezzo: 4.50, tag: ["piccante"] }
      ]
    }
  ],

  /* ---- Formati (usati anche dalla pizza 3D) ---- */
  formati: [
    { id: "classica", nome: "Classica", cm: 33, persone: "", prezzo: "I prezzi del listino", aggiunte: "da 1,20 € a 3 €" },
    { id: "battuta", nome: "Battuta", cm: 40, persone: "Consigliata per 2 persone", prezzo: "Da 8 € (margherita) a 21 €, secondo il gusto", aggiunte: "da 2,20 € a 5 €" },
    { id: "famiglia", nome: "Famiglia", cm: 50, persone: "Consigliata per 3 persone", prezzo: "Da 12 € a 30 €, secondo il gusto", aggiunte: "da 3,20 € a 6 €" }
  ],

  impasti: [
    { nome: "Classico", nota: "Farina 100% grano italiano, da un mulino locale", prezzo: 0 },
    { nome: "100% integrale", nota: "Su richiesta", prezzo: 2.00 },       // supplemento confermato dal cliente (14/12/2026)
    { nome: "Semintegrale alla curcuma", nota: "Su richiesta", prezzo: 2.00 }
  ],

  consegna: [
    { quando: "Da 1 a 5 pizze", prezzo: "1,30 € a pizza" },
    { quando: "Da 5 pizze in su", prezzo: "6,50 € in tutto" }
  ],

  note: [
    "Le varianti mezza e mezza hanno un supplemento di prezzo",
    "Tutti i prodotti possono contenere allergeni: chiedi quando ordini",
    "Nelle sere più piene i tempi di consegna possono allungarsi",
    "Prodotti 100% made in Italy, prodotti stagionali e birre artigianali"
  ],

  /* ---- Da bere: sezione "Bibite e birre" della pagina Menu (js/bere.js) ----
     Una bibita o una birra è una riga. Campi:
       nome, formato ("Lattina 33 cl"), prezzo (in euro; null = non ancora scritto)
       confermare: true  → si vede SOLO in anteprima, con il segno "da confermare".
                           Quando il titolare conferma nome e prezzo, togliere "confermare: true".
     Il disegno (non è una foto, non ha loghi): forma "lattina", "bottiglia" (1 litro) o "birra",
       e i colori: corpo/vetro, etichetta, scritta, tappo, liquido. Per le birre "tinta" colora il fondo.
     Modello 3D vero (facoltativo): glb: "img/3d/modelli/nome.glb" (fatto con Blender: blender/scripts/lattina.py, o con Meshy; alleggerito con
       sito/scripts/glb.mjs); se guarda di lato, glbGira: 90 (gradi). Finché non c'è, resta il disegno. */
  bibite: [
    { nome: "Coca-Cola", formato: "Lattina 33 cl", prezzo: 1.5,          // cartellino del frigo: lattine 1,50 €
      forma: "lattina", corpo: "#C8202C", scritta: "#FFFFFF", sotto: "Gusto originale",
      // 3D vero: etichetta srotolata dalle foto fatte in pizzeria (sito/scripts/lattina-foto.mjs), lattina slim
      foto3d: "img/3d/coca-cola-lattina.jpg", snella: true,
      glb: "img/3d/modelli/coca-cola-lattina.glb" },      // modello Blender con la stessa etichetta vera
    { nome: "Coca-Cola Zero", formato: "Lattina 33 cl", prezzo: 1.5,          // cartellino del frigo: lattine 1,50 €
      forma: "lattina", corpo: "#C8202C", scritta: "#151312", sotto: "Zero zuccheri",
      // 3D vero: etichetta ricostruita dalle foto della lattina (sito/scripts/etichetta-zero.mjs), lattina slim
      foto3d: "img/3d/coca-cola-zero-lattina.jpg", snella: true,
      glb: "img/3d/modelli/coca-cola-zero-lattina.glb" },
    { nome: "Fanta", formato: "Lattina 33 cl", prezzo: 1.5,          // cartellino del frigo: lattine 1,50 €
      forma: "lattina", corpo: "#EE7F16", scritta: "#FFFFFF", sotto: "Aranciata",
      // 3D vero: etichetta ricostruita dalle foto della lattina (sito/scripts/etichetta-fanta.mjs), lattina slim
      foto3d: "img/3d/fanta-lattina.jpg", snella: true,
      glb: "img/3d/modelli/fanta-lattina.glb" },
    { nome: "Coca-Cola", formato: "Bottiglia da 1 litro", prezzo: 3,   // cartellino del frigo: "Coca bott. 3,00"
      forma: "bottiglia", corpo: "#E6ECEE", etichetta: "#C8202C", scritta: "#FFFFFF", tappo: "#C8202C", liquido: "#2A160C",
      // 3D vero: bottiglia PET fatta con Blender (blender/scripts/bottiglia.py), etichetta dalle foto (sito/scripts/etichetta-coca-bottiglia.mjs)
      glb: "img/3d/modelli/coca-cola-bottiglia.glb" }
  ],

  // Le birre scorrono una alla volta. Nomi, gradi e formati letti dalle bottiglie, prezzi dai cartellini del frigo
  // (foto del 11/12/2026 in Materiali/drive-2026-12-12). gradi: numero (5.2) oppure null se non si sa.
  // colore, gusto, con: tre righe brevi (descrizioni brevi, da correggere se il titolare preferisce altro).
  // storia: due frasi semplici, solo fatti verificati (siti dei birrifici, enciclopedie; dicembre 2026).
  // Modello 3D vero: bottiglie fatte con Blender (blender/scripts/birra.py) dalle immagini di Nano Banana corrette sulle foto vere
  // (Materiali/birre-3d/<nome>; profilo e etichette: sito/scripts/birre-sagome.mjs ed etichette-birre.mjs).
  birre: [
    { marca: "Zötler", nome: "Gold", stile: "Export, chiara", gradi: 5.3, formato: "50 cl", prezzo: 3.8,
      colore: "Giallo oro, brillante", gusto: "Maltata e morbida, poco amara", con: "Margherita, diavola, fritti",
      storia: "Zötler è un birrificio di famiglia di Rettenberg, in Baviera, dove si fa birra dal Quattrocento. La Gold è una Export, lo stile tedesco nato per viaggiare.",
      vetro: "#4A2A10", etichetta: "#C7343A", scritta: "#FFFFFF", tappo: "#C9A23A", liquido: "#E0A53A", tinta: "#C7343A",
      glb: "img/3d/modelli/zotler-gold.glb" },
    { marca: "Zötler", nome: "Pils", stile: "Pils", gradi: 4.9, formato: "50 cl", prezzo: 3.8,
      colore: "Giallo paglierino", gusto: "Secca e luppolata, finale amaro", con: "Capricciosa, salumi, fritti",
      storia: "La famiglia Zötler fa birra a Rettenberg, ai piedi delle Alpi bavaresi. La Pils segue lo stile nato nel 1842 a Pilsen, in Boemia, da cui prende il nome.",
      vetro: "#4A2A10", etichetta: "#EFE6C8", scritta: "#2A3550", tappo: "#C9A23A", liquido: "#E8C25A", tinta: "#C2A24A",
      glb: "img/3d/modelli/zotler-pils.glb" },
    { marca: "Zötler", nome: "Hefeweizen hell", stile: "Birra di frumento chiara, non filtrata", gradi: 5.2, formato: "50 cl", prezzo: 3.8,
      colore: "Giallo dorato, torbido", gusto: "Fruttata e morbida, frizzante", con: "Verdure, quattro formaggi",
      storia: "Dal birrificio Zötler di Rettenberg, in Baviera. Hefe vuol dire lievito e Weizen frumento: è la birra di frumento bavarese, torbida perché non filtrata.",
      vetro: "#4A2A10", etichetta: "#F3D21C", scritta: "#28407A", tappo: "#C9A23A", liquido: "#E8B04A", tinta: "#E8C21C",
      glb: "img/3d/modelli/zotler-hefeweizen-hell.glb" },
    { marca: "Zötler", nome: "Korbinian Dunkel", stile: "Scura", gradi: 5.1, formato: "50 cl", prezzo: 3.8,
      colore: "Bruno scuro", gusto: "Malto tostato, caramello", con: "Porchetta, salsiccia, speck",
      storia: "Dal birrificio Zötler di Rettenberg, in Baviera. Dunkel vuol dire scura: è la birra tradizionale di Monaco, col colore del malto tostato.",
      vetro: "#3A2210", etichetta: "#8A6A3E", scritta: "#28407A", tappo: "#C9A23A", liquido: "#5A2A0E", tinta: "#8A6A3E",
      glb: "img/3d/modelli/zotler-korbinian-dunkel.glb" },
    { marca: "Zötler", nome: "Festbier", stile: "Birra speciale, stagionale", gradi: 5.8, formato: "50 cl", prezzo: 3.8,
      colore: "Dorato carico", gusto: "Piena e maltata", con: "Salumi, salsiccia, speck",
      storia: "Dal birrificio Zötler di Rettenberg, in Baviera. È la birra delle feste popolari bavaresi, come l'Oktoberfest: più piena e un po' più forte.",
      vetro: "#4A2A10", etichetta: "#2F6B3A", scritta: "#FFFFFF", tappo: "#C9A23A", liquido: "#D9962E", tinta: "#3F8A4A",
      glb: "img/3d/modelli/zotler-festbier.glb" },
    { marca: "Heineken", nome: "Original", stile: "Lager chiara", gradi: 5, formato: "33 cl", prezzo: 2.5,
      colore: "Giallo chiaro", gusto: "Leggera e beverina", con: "Margherita, fritti",
      storia: "Nel 1864 Gerard Adriaan Heineken, a 22 anni, comprò un birrificio ad Amsterdam. Dal 1873 la birra porta il nome della famiglia.",
      vetro: "#1F5A2A", etichetta: "#0F3D22", scritta: "#FFFFFF", tappo: "#1F5A2A", liquido: "#E8C25A", tinta: "#2E8A44",
      glb: "img/3d/modelli/heineken-33cl.glb" },
    { marca: "Heineken", nome: "Original", stile: "Lager chiara", gradi: 5, formato: "15 cl", prezzo: 2,   // prezzo detto dal titolare
      colore: "Giallo chiaro", gusto: "Leggera e beverina", con: "Margherita, fritti",
      storia: "Dal 1886 la Heineken usa sempre lo stesso lievito, scelto dal chimico Elion, allievo di Louis Pasteur. È la stessa birra della 33 cl, in bottiglia piccola.",
      vetro: "#1F5A2A", etichetta: "#0F3D22", scritta: "#FFFFFF", tappo: "#1F5A2A", liquido: "#E8C25A", tinta: "#2E8A44",
      glb: "img/3d/modelli/heineken-15cl.glb" },   // ricavata dalla 33 cl con le misure delle foto vere (sito/scripts/heineken-15cl.mjs)
    { marca: "San Miguel", nome: "Cerveza lager", stile: "Lager spagnola", gradi: 5, formato: "1 litro", prezzo: 5,
      colore: "Giallo dorato", gusto: "Equilibrata, poco amara", con: "Da dividere: famiglia e battute",
      storia: "Nasce nel 1890 a Manila, nelle Filippine allora spagnole, nel quartiere di San Miguel. In Spagna si produce dal 1957, a Lleida.",
      vetro: "#4A2A10", etichetta: "#EFE9DC", scritta: "#1E4A36", tappo: "#C9A23A", liquido: "#E0A53A", tinta: "#1E6A4A",
      glb: "img/3d/modelli/san-miguel-1-litro.glb" },
    { marca: "Corona", nome: "Cero", stile: "Analcolica", gradi: 0, formato: "33 cl", prezzo: 2.5,   // prezzo confermato dal titolare (13/12/2026)
      colore: "Giallo chiaro", gusto: "Leggera, 0,0% alcol", con: "Per chi guida",
      storia: "Corona nasce nel 1925 a Città del Messico, nella Cervecería Modelo. La Cero è la sua versione senza alcol, arrivata nel 2016.",
      vetro: "#D9CFA8", etichetta: "#A9C7E8", scritta: "#1E2F5A", tappo: "#C9CDD2", liquido: "#E8C25A", tinta: "#7FA8D8",
      glb: "img/3d/modelli/corona-cero-33cl.glb" }
  ]
};
