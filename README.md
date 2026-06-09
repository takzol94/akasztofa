# 💀 Akasztófa — Magyar szójáték

Komor, halloweeni hangulatú akasztófa (hangman) játék, amely **kizárólag
magyar szavakat** sorsol véletlenszerűen. Minden hibás betűnél megjelenik az
akasztófa egy újabb eleme, és egy **horror hangeffekt** kíséri.

## Funkciók

- **3 nehézségi szint:** Könnyű, Közepes, Nehéz (a szólisták hossza és
  összetettsége szerint).
- **Magyar ABC** az ékezetes magánhangzókkal (á, é, í, ó, ö, ő, ú, ü, ű). A
  kétjegyű betűket (sz, gy…) **karakterenként** kezeljük: az „sz" két külön
  hely és két külön tipp (`s` + `z`) — a billentyűzeten nincs külön cs/sz/gy… gomb.
- **Kezdő segítség a szóhossz szerint:** 3–5 karakter → nincs segítség,
  6–7 → 1 betű, 8–9 → 2 betű, 10-től → 3 betű látszik már kezdéskor. A felfedett
  betűk **sosem kerülnek egymás mellé**, és sosem többet a fentinél.
- **Kanavászra rajzolt akasztófa**, amely hibánként eggyel több elemmel bővül
  (talp → oszlop → gerenda → tartórúd → kötél → fej → törzs → karok → lábak).
- **Valódi `.wav` horror hangok**, hibánként fokozódva (nyikorgás, lánc,
  suttogás, szél, szívverés, reccsenés), **vesztéskor gonosz kacaj**, győzelemkor
  kísérteties siker-hang. A hangerő globálisan halkítva (`MASTER_HANGERO`).
- Komor halloween háttér (köd, hold, lebegő denevérek/tök/pók).
- Fizikai billentyűzet támogatás (egyjegyű betűkhöz), hangkapcsoló, és a
  nehézség + hangbeállítás megjegyzése (localStorage).

## Futtatás

Nyisd meg az `index.html`-t közvetlenül a böngészőben, **vagy** indítsd el a
beépített statikus szervert (a hangok kiszolgálásához ez ajánlott):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .claude/serve.ps1 -Port 8788
```

Majd látogasd meg: <http://localhost:8788/>

## Hangok újragenerálása

A horror hangok teljesen kódból, szintetizálva készülnek (offline,
licenc-mentes valódi `.wav` fájlok az `audio/` mappában). Két generátor van:

**Python (ajánlott, igényesebb)** — formáns-szintetizált sikoly, inharmonikus
fémes csengések, konvolúciós zengetés és sztereó kép. Függőség: `numpy`.

```powershell
pip install numpy
python tools/gen-hangok.py
```

**PowerShell (tartalék, függőség nélkül)** — egyszerűbb, mono hangok, ha nincs
Python a gépen:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/gen-hangok.ps1
```

> A hangokat bármikor lecserélheted azonos nevű, igényesebb fájlokra az
> `audio/` mappában — a játék kódját nem kell módosítani.

## Fájlszerkezet

```
akasztofa/
├── index.html          # Oldal váz
├── app.js              # Játéklogika (tokenizálás, állapot, rajz, hang)
├── szavak.js           # Magyar szólisták nehézségi szintenként
├── styles.css          # Halloween sötét téma
├── audio/              # Generált .wav horror hangok (sztereó)
├── tools/
│   ├── gen-hangok.py   # Python hangszintetizáló (igényes, numpy)
│   └── gen-hangok.ps1  # PowerShell tartalék (függőség nélkül)
└── .claude/            # Statikus szerver + launch konfiguráció
```

## Szavak bővítése

Új szavakat a [`szavak.js`](szavak.js) megfelelő tömbjéhez (`konnyu`,
`kozepes`, `nehez`) adhatsz. Kerüld a megtévesztő kétjegyű-betűhatárokat
(pl. „község" → `z`+`s`, ami a mohó tokenizálónál tévesen `zs` lenne), hogy a
betűkre bontás mindig helyes maradjon.
