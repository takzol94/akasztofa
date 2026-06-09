/* =========================================================
   Magyar szólisták az Akasztófa játékhoz
   Három nehézségi szint: könnyű, közepes, nehéz.

   A szavakat úgy válogattuk, hogy a kétjegyű (cs, dz, gy, ly,
   ny, sz, ty, zs) és háromjegyű (dzs) betűk mohó tokenizálása
   mindig helyes legyen — kerüljük a megtévesztő betűhatárokat
   (pl. „község" → z+s, nem zs).
   ========================================================= */
window.SZAVAK = {
  /* Könnyű: rövid, gyakori, hétköznapi szavak (4–6 betű) */
  konnyu: [
    "alma", "kutya", "virág", "iskola", "asztal", "ablak",
    "körte", "szilva", "labda", "cipő", "sapka", "repülő",
    "tükör", "fésű", "gomba", "róka", "medve", "nyúl",
    "béka", "csillag", "felhő", "eső", "tavasz", "kávé",
    "szőlő", "eper", "málna", "sárga", "piros", "zöld",
    "barna", "fehér", "könyv", "óra", "kulcs", "pénz",
    "ajtó", "kémény", "kert", "bokor", "hajó", "madár",
    "egér", "hal", "ló", "tehén", "kakas", "liba",
    "szék", "pohár", "tányér", "kanál", "villa", "doboz"
  ],

  /* Közepes: hosszabb, összetettebb szavak (7–9 betű) */
  kozepes: [
    "bicikli", "narancs", "könyvtár", "szivárvány", "elefánt",
    "krokodil", "pillangó", "szarvas", "oroszlán", "csokoládé",
    "fagylalt", "gyümölcs", "sárgarépa", "ananász", "repülőgép",
    "kerékpár", "léghajó", "hóember", "karácsony", "ajándék",
    "gyertya", "varázsló", "kastély", "sárkány", "függöny",
    "zsiráf", "teknős", "sündisznó", "farkas", "vitorlás",
    "nyaraló", "tengerpart", "homokvár", "csónak", "horgász",
    "festmény", "hegedű", "trombita", "zongora", "színház",
    "katona", "herceg", "korona", "palota", "lovagok",
    "erdőtűz", "villámlás", "förgeteg", "szellő", "hajnal"
  ],

  /* Nehéz: hosszú, ritkább, sok ékezettel és kétjegyűvel */
  nehez: [
    "gyertyatartó", "hegedűművész", "nyugdíjpénztár", "gyógyszertár",
    "fényképezőgép", "csillagvizsgáló", "mozdonyvezető", "boszorkány",
    "szellemkastély", "denevérszárny", "kísértetkastély", "varázspálca",
    "tökfaragás", "napraforgó", "tűzijáték", "számítógép",
    "könyvtáros", "természet", "hegymászó", "labdarúgás",
    "zsonglőr", "nagyszülő", "gyógyszerész", "színművész",
    "gyümölcslé", "hangszóró", "mennydörgés", "gyöngyvirág",
    "űrhajós", "csodalámpa", "pókhálószövő", "éjféli harang",
    "kőszikla", "vasmacska", "szárnycsapás", "holdfény",
    "rémálom", "vérfarkas", "koponya", "temető",
    "kripta", "lidércfény", "borzongás", "árnyalak",
    "szörnyeteg", "varázsige", "halottidéző", "boszorkányüst"
  ]
};
