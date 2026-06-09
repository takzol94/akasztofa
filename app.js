/* =========================================================
   Akasztófa — játéklogika
   Vanilla JS, IIFE-minta. Magyar ABC kétjegyű betűkkel,
   kanavász-akasztófa, valódi .wav horror hangok.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Magyar ABC (44 betű) ---------- */
  const ABC = [
    "a", "á", "b", "c", "d", "e", "é", "f", "g", "h", "i", "í", "j", "k",
    "l", "m", "n", "o", "ó", "ö", "ő", "p", "q", "r", "s", "t", "u", "ú",
    "ü", "ű", "v", "w", "x", "y", "z"
  ];

  /* ---------- Beállítások ---------- */
  const STORAGE = { diff: "akasztofa.nehezseg", sound: "akasztofa.hang" };
  const MAX_HIBA = 10;
  const MASTER_HANGERO = 0.5; // globális hangerő-szorzó (halkítás)

  /* ---------- Hangok (valódi .wav fájlok) ---------- */
  const HANG_FAJLOK = {
    nyikorgas: "audio/nyikorgas.wav",
    lanc: "audio/lanc.wav",
    suttogas: "audio/suttogas.wav",
    szel: "audio/szel.wav",
    szivveres: "audio/szivveres.wav",
    reccsenes: "audio/reccsenes.wav",
    kacaj: "audio/kacaj.wav",
    siker: "audio/siker.wav"
  };
  const hangok = {};
  for (const nev in HANG_FAJLOK) {
    const a = new Audio(HANG_FAJLOK[nev]);
    a.preload = "auto";
    hangok[nev] = a;
  }

  /* ---------- DOM ---------- */
  const $ = (id) => document.getElementById(id);
  const els = {
    wordDisplay: $("wordDisplay"),
    keyboard: $("keyboard"),
    statusMsg: $("statusMsg"),
    livesValue: $("livesValue"),
    newGameBtn: $("newGameBtn"),
    soundToggle: $("soundToggle"),
    endModal: $("endModal"),
    endEmoji: $("endEmoji"),
    endTitle: $("endTitle"),
    endWord: $("endWord"),
    endAgainBtn: $("endAgainBtn"),
    diffBtns: Array.from(document.querySelectorAll(".diff-btn"))
  };
  const cv = $("gallows");
  const cx = cv.getContext("2d");
  const W = 420, H = 460; // logikai kanavász-méret

  /* ---------- Állapot ---------- */
  let nehezseg = localStorage.getItem(STORAGE.diff) || "konnyu";
  let hangBe = localStorage.getItem(STORAGE.sound) !== "0";
  let titkosSzo = "";
  let tokenek = [];
  let tippeltek = new Set();
  let hibakSzama = 0;
  let jatekVege = false;

  /* =========================================================
     Segédfüggvények
     ========================================================= */

  /* Szó betűkre bontása: minden karakter külön betű — a kétjegyű magyar
     betűket (sz, gy…) NEM vonjuk össze, így "sz" = 's' + 'z', két külön hely
     és két külön tipp a billentyűzeten. */
  function betukreBont(szo) {
    return szo.toLowerCase().split("");
  }

  /* Hang lejátszása (ha be van kapcsolva) */
  function jatszik(nev, hangero) {
    if (!hangBe) return;
    const a = hangok[nev];
    if (!a) return;
    try {
      const v = (hangero == null ? 0.9 : hangero) * MASTER_HANGERO;
      a.volume = Math.max(0, Math.min(1, v));
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* csendben tovább */ }
  }

  /* A hibaszámhoz tartozó, fokozódó horror hang */
  function hibaHang(n) {
    if (n >= MAX_HIBA) { jatszik("kacaj", 1.0); return; } // vesztés — gonosz kacaj
    const elso = { 1: "nyikorgas", 2: "lanc", 3: "suttogas", 4: "szel", 5: "szivveres" };
    if (elso[n]) {
      jatszik(elso[n], 0.9);
    } else {
      // 6–9. hiba: reccsenés, egyre hangosabban
      const vol = Math.min(1, 0.62 + (n - 6) * 0.12);
      jatszik("reccsenes", vol);
    }
  }

  /* =========================================================
     Akasztófa rajzolása (kanavász)
     ========================================================= */
  function setupCanvas() {
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function vonal(x1, y1, x2, y2) {
    cx.beginPath();
    cx.moveTo(x1, y1);
    cx.lineTo(x2, y2);
    cx.stroke();
  }

  const FA = "#b89b74";    // fa-szín (akasztófa-váz)
  const KOTEL = "#7a5a3a"; // kötél
  const CSONT = "#e8e2d0"; // csont (test)
  const VER = "#ff3344";   // vér-vörös (szemek)

  /* A 10 elem, sorrendben — minden hibás betűre eggyel több */
  const ELEMEK = [
    // 1. talp
    function () { cx.strokeStyle = FA; cx.lineWidth = 9; cx.lineCap = "round"; vonal(40, 430, 300, 430); },
    // 2. oszlop
    function () { cx.strokeStyle = FA; cx.lineWidth = 9; vonal(95, 430, 95, 48); },
    // 3. felső gerenda
    function () { cx.strokeStyle = FA; cx.lineWidth = 9; vonal(90, 50, 255, 50); },
    // 4. tartórúd (ferde merevítő)
    function () { cx.strokeStyle = FA; cx.lineWidth = 7; vonal(95, 96, 141, 50); },
    // 5. kötél
    function () { cx.strokeStyle = KOTEL; cx.lineWidth = 5; vonal(250, 52, 250, 96); },
    // 6. fej
    function () {
      cx.strokeStyle = CSONT; cx.lineWidth = 5;
      cx.beginPath(); cx.arc(250, 122, 26, 0, Math.PI * 2); cx.stroke();
      // üres, kísérteties szemek
      cx.fillStyle = VER;
      cx.beginPath(); cx.arc(241, 118, 3.5, 0, Math.PI * 2); cx.fill();
      cx.beginPath(); cx.arc(259, 118, 3.5, 0, Math.PI * 2); cx.fill();
    },
    // 7. törzs
    function () { cx.strokeStyle = CSONT; cx.lineWidth = 5; vonal(250, 148, 250, 250); },
    // 8. bal kar
    function () { cx.strokeStyle = CSONT; cx.lineWidth = 5; vonal(250, 172, 206, 214); },
    // 9. jobb kar
    function () { cx.strokeStyle = CSONT; cx.lineWidth = 5; vonal(250, 172, 294, 214); },
    // 10. lábak
    function () {
      cx.strokeStyle = CSONT; cx.lineWidth = 5;
      vonal(250, 250, 212, 312);
      vonal(250, 250, 288, 312);
    }
  ];

  function rajzoldAkasztofat(hibak) {
    cx.clearRect(0, 0, W, H);
    cx.lineJoin = "round";
    cx.lineCap = "round";
    const n = Math.min(hibak, ELEMEK.length);
    for (let s = 0; s < n; s++) ELEMEK[s]();
  }

  /* =========================================================
     Megjelenítés
     ========================================================= */
  function renderSzo() {
    els.wordDisplay.innerHTML = "";
    tokenek.forEach(function (tok) {
      if (tok === " ") {
        const sp = document.createElement("span");
        sp.className = "letter-slot space";
        sp.innerHTML = "&nbsp;";
        els.wordDisplay.appendChild(sp);
        return;
      }
      // Egy kétjegyű (cs, sz…) vagy háromjegyű (dzs) betű annyi helyet
      // foglal, ahány karakterből áll — de egyetlen betűként deríthető fel.
      const tipped = tippeltek.has(tok);
      tok.split("").forEach(function (ch) {
        const slot = document.createElement("span");
        slot.className = "letter-slot";
        if (tipped) {
          slot.textContent = ch;
          slot.classList.add("revealed");
        } else if (jatekVege) {
          // vesztéskor a hiányzó betűket pirossal felfedjük
          slot.textContent = ch;
          slot.classList.add("miss-reveal");
        } else {
          slot.innerHTML = "&nbsp;"; // azonos magasság, hogy a vonalak egy szintben legyenek
        }
        els.wordDisplay.appendChild(slot);
      });
    });
  }

  function buildKeyboard() {
    els.keyboard.innerHTML = "";
    ABC.forEach(function (betu) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "key" + (betu.length > 1 ? " digraph" : "");
      b.textContent = betu;
      b.dataset.letter = betu;
      b.addEventListener("click", function () { betutTippel(betu, b); });
      els.keyboard.appendChild(b);
    });
  }

  function frissitElet() {
    els.livesValue.textContent = hibakSzama + " / " + MAX_HIBA;
  }

  function gombHibas(betu) {
    const b = els.keyboard.querySelector('[data-letter="' + cssEscape(betu) + '"]');
    return b;
  }

  /* egyszerű attribútum-escape a querySelectorhoz */
  function cssEscape(s) {
    return s.replace(/["\\]/g, "\\$&");
  }

  /* =========================================================
     Játékmenet
     ========================================================= */
  function ujJatek() {
    const lista = (window.SZAVAK && window.SZAVAK[nehezseg]) || [];
    titkosSzo = lista.length ? lista[Math.floor(Math.random() * lista.length)] : "rejtely";
    tokenek = betukreBont(titkosSzo);
    tippeltek = new Set();
    hibakSzama = 0;
    jatekVege = false;

    els.endModal.hidden = true;
    setupCanvas();
    rajzoldAkasztofat(0);
    buildKeyboard();
    kezdoSegitseg();        // kezdő betűk felfedése a szóhossz alapján
    renderSzo();
    frissitElet();
    els.statusMsg.textContent = "Válassz egy betűt!";
  }

  /* Hány betűt fedjünk fel kezdéskor a szó (karakter-)hossza alapján */
  function hanySegitseg(hossz) {
    if (hossz >= 10) return 3;
    if (hossz >= 8) return 2;
    if (hossz >= 6) return 1;
    return 0; // 3–5 karakter: nincs segítség
  }

  function kezdoSegitseg() {
    const cel = hanySegitseg(titkosSzo.length);
    if (cel <= 0) return;

    // Betűk előfordulásának számlálása (szóköz nélkül).
    const elofordulas = {};
    tokenek.forEach(function (t) { if (t !== " ") elofordulas[t] = (elofordulas[t] || 0) + 1; });

    // Jelöltek: pontosan EGYSZER előforduló betűk — így 1 felfedett betű = 1
    // hely, sosem fed fel a kelleténél többet.
    const jeloltek = [];
    tokenek.forEach(function (t, i) {
      if (t !== " " && elofordulas[t] === 1) jeloltek.push({ token: t, pos: i });
    });
    // véletlen sorrend (Fisher–Yates)
    for (let i = jeloltek.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = jeloltek[i]; jeloltek[i] = jeloltek[j]; jeloltek[j] = tmp;
    }

    // ne fedjük fel az egész szót: maradjon legalább 1 kitalálandó betű
    const egyediDb = Object.keys(elofordulas).length;
    const maxFel = Math.max(0, Math.min(cel, egyediDb - 1));

    const valasztott = []; // a már felfedett pozíciók (szomszédosság-ellenőrzéshez)
    for (let k = 0; k < jeloltek.length && valasztott.length < maxFel; k++) {
      const c = jeloltek[k];
      // SOSE legyen két felfedett betű egymás mellett (a szóköz is elválaszt)
      const szomszedos = valasztott.some(function (p) { return Math.abs(p - c.pos) <= 1; });
      if (szomszedos) continue;
      valasztott.push(c.pos);
      tippeltek.add(c.token);
      const b = els.keyboard.querySelector('[data-letter="' + cssEscape(c.token) + '"]');
      if (b) { b.disabled = true; b.classList.add("correct"); }
    }
  }

  function betutTippel(betu, btn) {
    if (jatekVege || tippeltek.has(betu)) return;
    tippeltek.add(betu);
    if (btn) btn.disabled = true;

    if (tokenek.indexOf(betu) !== -1) {
      // talált
      if (btn) btn.classList.add("correct");
      renderSzo();
      if (mindKitalalt()) {
        gyozelem();
      } else {
        els.statusMsg.textContent = "Jó tipp! Folytasd!";
      }
    } else {
      // hibás
      if (btn) btn.classList.add("wrong");
      hibakSzama += 1;
      rajzoldAkasztofat(hibakSzama);
      frissitElet();
      hibaHang(hibakSzama);
      if (hibakSzama >= MAX_HIBA) {
        veresEg();
      } else {
        els.statusMsg.textContent = "Hibás betű… vigyázz, fogy az idő! (" + hibakSzama + "/" + MAX_HIBA + ")";
      }
    }
  }

  function mindKitalalt() {
    return tokenek.every(function (t) { return t === " " || tippeltek.has(t); });
  }

  function gyozelem() {
    jatekVege = true;
    jatszik("siker", 0.9);
    els.statusMsg.textContent = "Megmenekültél! 🎉";
    vegPanel(true);
  }

  function veresEg() {
    jatekVege = true;
    renderSzo(); // felfedi a hiányzó betűket
    els.statusMsg.textContent = "Az akasztófa elkészült… vége. 💀";
    vegPanel(false);
  }

  function vegPanel(nyert) {
    els.endEmoji.textContent = nyert ? "🎃" : "💀";
    els.endTitle.textContent = nyert ? "Megmenekültél!" : "Vége a játéknak!";
    els.endTitle.className = "end-title " + (nyert ? "win" : "lose");
    els.endWord.textContent = titkosSzo;
    // kis késleltetés, hogy a hang és az utolsó rajz látszódjon
    setTimeout(function () { els.endModal.hidden = false; }, nyert ? 350 : 650);
  }

  /* =========================================================
     Vezérlők
     ========================================================= */
  function valasztNehezseg(diff) {
    nehezseg = diff;
    localStorage.setItem(STORAGE.diff, diff);
    els.diffBtns.forEach(function (b) {
      b.classList.toggle("is-active", b.dataset.diff === diff);
    });
    ujJatek();
  }

  // Nehézség gombok
  els.diffBtns.forEach(function (b) {
    b.classList.toggle("is-active", b.dataset.diff === nehezseg);
    b.addEventListener("click", function () { valasztNehezseg(b.dataset.diff); });
  });

  // Új játék gombok
  els.newGameBtn.addEventListener("click", ujJatek);
  els.endAgainBtn.addEventListener("click", ujJatek);

  // Hang kapcsoló
  els.soundToggle.checked = hangBe;
  els.soundToggle.addEventListener("change", function () {
    hangBe = els.soundToggle.checked;
    localStorage.setItem(STORAGE.sound, hangBe ? "1" : "0");
  });

  // Fizikai billentyűzet (egyjegyű betűk; ékezeteseket is, ha gépelhető)
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k.length !== 1) return;
    const btn = gombHibas(k);
    if (btn && !btn.disabled) { betutTippel(k, btn); }
  });

  // Reszponzív: kanavász újraméretezése DPR-változáskor
  window.addEventListener("resize", function () {
    setupCanvas();
    rajzoldAkasztofat(hibakSzama);
  });

  /* ---------- Indítás ---------- */
  ujJatek();
})();
