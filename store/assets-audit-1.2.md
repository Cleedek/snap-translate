# Obsah pro Chrome Web Store: co přegenerovat pro verzi po 1.1.1

Audit z 6. 12. 2026 (Claude). Jen čtení, nic v `store/images` ani `store/descriptions` se neměnilo. Kontrolní render (en, cs) šel do scratchpadu.

Nové od 1.1.1 (`git log 36b6705..HEAD` + necommitnuté změny):

- **On picture přímo ve stránce:** skutečný text stránky (tlačítka, nadpisy, odstavce) ve vybrané oblasti se překládá jako text a vkládá do stránky, nemaluje se přes něj. Obrázky se dál malují.
- **Překlad celé stránky:** "Translate this page" v popupu a v pravém tlačítku, lišta dole (průběh, Show original, Try again). S AI nejdřív Google návrh, pak AI vylepšuje ("Quick draft first", zapnuté).
- **Lepší sazba na obrázku:** velikost písma podle skutečné výšky řádku, halo na fotkách, tečkované ceníky.
- **Karta hodnocení** (po 10. a 100. obrázku) a **karta Subtitle Overlay** (po 30.). Pro obchod nepodstatné.
- **Uvítací stránka** (necommitnuté): po instalaci se otevře `welcome.html`, výběr jazyka, zkušební obrázek, připnutí ikony. Kdo jazyk nevybere, karta s výsledkem se zeptá (max. 3×).

## Shrnutí v jedné větě

Screenshoty nejsou rozbité, ale chybí v nich hlavní novinka (celá stránka); popisy o nových funkcích nemluví vůbec a hlavně **text o soukromí a "single purpose" v obchodě už nesedí**, to je nutné opravit před odesláním.

---

## 1. Screenshoty

### Stav každého z 5

| # | Co ukazuje | Zastaralé? | Co se stane po novém renderu |
|---|---|---|---|
| 1 | Plakát před a po | Ne, chování sedí | **Změní se**: nadpis je teď tučnější (oprava sazby). Pozor: v en i cs se dolní řádek nadpisu ("every day" / "každý den") skoro dotýká řádku "30% off…". Zkontrolovat okem, než se pustí všech 43 jazyků. |
| 2 | Pravé tlačítko, "Translate picture" | Ne. "Translate this page" se na obrázku v nabídce neukazuje (je jen pro stránku), takže nabídka sedí | Beze změny (ověřeno, soubor stejný) |
| 3 | Tažení přes jídelní lístek | Ne | Beze změny (ověřeno) |
| 4 | Zobrazení Seznam | Ne | Jen neviditelné rozdíly v pixelech |
| 5 | Popup, výběr překladače | Částečně: výřez ukazuje jen část "Translation", nové tlačítko "Translate this page" je v jiné části popupu, takže ho tu nevidíš. Přepínač "Quick draft first" je jen u AI, u Quick se neukazuje. | Jen neviditelné rozdíly |

Ověřeno: kontrolní render en + cs proti současným souborům (stejné bajty u 2 a 3, viditelný rozdíl jen u 1).

### Má nová funkce dostat vlastní screenshot?

Obchod bere **nejvýš 5 screenshotů**, takže nový musí nahradit stávající.

- **Překlad celé stránky: ano.** Je to největší novinka a dělá z rozšíření i běžný překladač stránek. Bez obrázku ji návštěvník obchodu nepozná.
- **Překlad přímo ve stránce (živý text): ne samostatně.** Lepší ho ukázat v rámci nového screenshotu celé stránky (nadpisy a odstavce přeložené, stránka se přeskládá) nebo ve screenshotu 3 (oblast přes kartu s nadpisem a tlačítkem).
- **Uvítací stránka: ne.** Uvidí ji jen ten, kdo už nainstaloval. V obchodě nic neprodává.

### Navrhované nové pořadí

1. **Před a po (plakát)** beze změny konceptu, jen přerenderovat. Pořád nejsilnější první dojem.
2. **NOVÝ: Celá stránka přeložená.** Článek "Saigon Eats" ve vietnamštině, přeložený do jazyka čtenáře, s lištou dole ("Translated · Show original"). Nadpis např. "The whole page, *in your language.*", podtitul: "Translate this page from the popup or the right-click menu. Google drafts it in a moment; with AI, it gets better as you read."
3. **Tažení přes cokoli** (dnešní 3).
4. **Seznam** (dnešní 4).
5. **Popup a 4 sliby** (dnešní 5), ideálně posunout výřez tak, aby bylo vidět i tlačítko "Translate this page" (nebo ho přidat do čtyř slibů není potřeba).

Vypadne dnešní **2 (pravé tlačítko)**: že stačí pravé tlačítko, říká už podtitul screenshotu 1 i popis. Alternativa, pokud chceš pravé tlačítko zachovat: vypustit 4 (Seznam) a zmínit Seznam v textu screenshotu 1.

Technicky: nový screenshot = nová scéna v `store/src/shots.html` + texty `k/h/s` ve 43 souborech `store/src/copy/<jazyk>.json` + skutečný překlad stránky od Google do `store/src/copy/gt/` (stejně jako plakát a lístek, přes `store/gtrans.mjs`).

---

## 2. Popisy (`store/descriptions/`)

Ověřeno na `en.txt` (ostatní jazyky mají stejnou stavbu, 53 řádků): **žádná z nových funkcí tam není.** Celý popis mluví jen o obrázcích. Navíc dvě věty jsou teď nepřesné:

- PRIVACY: "With an AI translator, a screenshot of only the area you chose goes to that provider" platí jen pro obrázky. Při překladu stránky jde **text stránky**, a s AI a "Quick draft first" jde text **i Googlu, i AI**.
- První věta a HIGHLIGHTS slibují jen "text in pictures".

### Návrh (anglicky, k doplnění do `en.txt`)

**Do HIGHLIGHTS, jako druhá a třetí odrážka:**

```
★ New: translate a whole page in one click, and AI makes Google's quick draft better as you read
★ Real text on the page is translated in the page itself, so it keeps its layout, links and bold words
```

**Nová sekce za "ON THE PICTURE OR IN A LIST":**

```
THE WHOLE PAGE
• Click "Translate this page" in the popup, or right-click the page and choose it there
• The page's own text is replaced right where it is: what you see first, the rest in the background
• A bar at the bottom shows the progress, with "Show original" to switch back at any time
• With an AI translator, Google Translate drafts the page in a moment and the AI then improves it line by line. Prefer to wait for the AI alone? Turn off "Quick draft first"
• Come back to a page you already translated and it's ready at once
```

**Do "ON THE PICTURE OR IN A LIST", nová první odrážka:**

```
• Buttons, headings and paragraphs inside the area are translated as real text, not painted over: longer translations wrap naturally, and bold words and links keep their style
```

**PRIVACY, nahradit druhou až třetí větu:**

```
With Quick the picture stays on your computer and only the text found in it goes to Google Translate. With an AI translator, a screenshot of only the area you chose goes to that provider, with your API key. When you translate a whole page, its text goes to the translator you chose; with an AI translator and "Quick draft first" on, it also goes to Google Translate for the quick draft.
```

**Volitelně, nová první věta popisu** (dnes "Translate the text in pictures right where they are on the page."):

```
Translate the text in pictures, or the whole page, right where it is.
```

Pozn.: krátký popis (`extDescription` v `_locales`, max. 132 znaků) taky mluví jen o obrázcích. Návrh: "Translate text in pictures right where it is, or the whole page: right-click a picture, drag over any part, or one click." (126 znaků). Mění se tím balíček, ne jen obchod.

### Nutné změny v `store/LISTING.md` (formulář obchodu), ne jen popis

Tohle je **nejdůležitější část auditu**, obchod to při kontrole čte:

- **Single purpose** mluví jen o obrázcích. Návrh: "Translate what the user sees on the current web page, in place: the text inside pictures, a selected area, or the whole page, when the user asks for it."
- **contextMenus:** doplnit "Translate this page".
- **storage:** doplnit volbu "Quick draft first", co si pamatuje uvítací stránka (`targetAsk`). Přeložené kousky stránky se do `chrome.storage` neukládají (ověřeno v `overlay.js`, drží se jen v otevřené stránce), takže je není třeba zmiňovat.
- **Host permissions:** translate.googleapis.com teď dostává i text stránky, ne jen text z obrázku.
- **Data usage / Website content:** doplnit text stránky.
- **Nové v manifestu:** `web_accessible_resources` (`icons/filip.jpg`, `icons/film.jpg`) pro `<all_urls>`. Nejde o oprávnění, ale recenzent si toho může všimnout; obrázky karet, žádný kód.
- Poznámka "Small promo tile a marquee: nejsou připravené" je zastaralá, oba soubory existují (`store/images/promo-tile-440x280.png`, `marquee-promo-1400x560.png`) a **nemusí se měnit** (ukazují obecný plakát, ne konkrétní funkci).

---

## 3. Úplnost pro 43 jazyků

Ověřeno, **vše kompletní**:

| Co | Počet | Pozn. |
|---|---|---|
| `_locales` | 43 | |
| `store/descriptions/*.txt` | 43 | přesně podle `_locales` |
| `store/images/<jazyk>/` s 5 screenshoty | 43 × 5 = 215 | |
| `store/src/copy/<jazyk>.json` | 43 (+ `chrome-menu.json` se 43 jazyky) | |
| `store/src/copy/gt/` | 43 | |
| `lib/ui/*.json` | 41 | to je správně, viz níže |

Mapování (`store/src/common.js`, funkce `uiCode`): `fil → tl.json`, `pt_BR` i `pt_PT → pt.json`, `zh_CN → zh-CN.json`, `zh_TW → zh-TW.json`, angličtina nemá soubor (je přímo v kódu). 43 složek obchodu = 41 souborů + en + druhá portugalština. Google pro filipínštinu používá kód `tl`, obchod `fil`, proto ten rozdíl. Nové texty ("Translate this page", "Quick draft first", "Show original") jsou ve všech 41 souborech.

---

## 4. Video

**Pro Snap Translate žádné video ani scénář není.** Ale existuje hotová "výrobna" u Subtitle Overlay: `/Users/filip/subtitle-overlay/promo-video/` (scéna v HTML, render po snímcích přes Chrome do ffmpeg, hlas Chatterbox, EN a CZ verze, 46 s). Snap Translate už z ní půjčuje puppeteer pro screenshoty.

**Dává smysl?** Spíš ano, ale až po screenshotech. Důvody: produkt je hodně vizuální (text zmizí a objeví se přeložený), to video ukáže líp než statický obrázek; video se v obchodě ukazuje jako první položka galerie. Proti: obchod bere jedno YouTube video pro všechny jazyky, takže bude anglicky (případně bez hlasu, jen s titulky, aby fungovalo všude). Jak moc video zvedá instalace, nevím, nemám na to ověřený zdroj.

**Scénář (cca 30 s, bez hlasu, krátké titulky):**

1. **0–4 s** Prohlížeč, vietnamský článek s plakátem sushi. Titulek: "Text in pictures you can't read?"
2. **4–10 s** Pravé tlačítko na plakát, "Translate picture". Text na plakátu zmizí a objeví se anglicky ve stejném písmu. Titulek: "Right-click. Translated where it is."
3. **10–16 s** Zkratka, tažení přes jídelní lístek, přepnutí na List, kliknutí na řádek "Copied". Titulek: "Or drag over anything you see."
4. **16–24 s** Popup, "Translate this page". Celá stránka se přeloží odshora, lišta dole "Improving with Gemini…". Titulek: "Now the whole page, too."
5. **24–30 s** Logo, "Free. No account. Open source." a "Add to Chrome".

---

## 5. Odhad práce a pořadí

Odhady jsou můj odhad z velikosti podobných kroků v historii repa, ne měření.

| # | Krok | Kdo | Odhad |
|---|---|---|---|
| 1 | Schválit pořadí screenshotů a anglické texty výše | Filip | 15 min |
| 2 | Opravit `LISTING.md` (single purpose, oprávnění, data usage) | Claude | 20 min |
| 3 | Doplnit anglický popis, pak přeložit do 42 jazyků (popisky tlačítek přesně podle `lib/ui`) | Claude | 1–2 h |
| 4 | Nová scéna "celá stránka" v `shots.html` + texty ve 43 `copy/*.json` + Google překlady článku (`gtrans.mjs`) | Claude | 2–3 h |
| 5 | Zkontrolovat screenshot 1 (nadpis se dotýká podtitulu), případně ladit sazbu | Claude + Filip okem | 30 min |
| 6 | Render en + cs, Filip schválí; pak `node store/render.mjs all` (215 obrázků) a namátková kontrola RTL (ar, he, fa) a CJK | Claude | 1 h |
| 7 | (Volitelné) krátký popis `extDescription` ve 43 jazycích | Claude | 30 min |
| 8 | (Volitelné, později) video podle scénáře | Claude + Filip | půl dne až den |
| 9 | Nahrát do obchodu: popis a 5 obrázků × 43 jazyků | Filip | 1–2 h ručního klikání |

Bez videa zhruba **jeden pracovní den** na straně Clauda a 2 hodiny na tvé.

---

## Co jsem neověřil

- Ostatních 41 jazyků jsem nerenderoval, jen en a cs.
- Uvítací stránka je necommitnutá a může se ještě měnit; pokud přibude další oprávnění (např. `tabs`), bude potřeba další úprava LISTING.md.
- Poznámka bokem: na portu 8795 běží server jiné session (scratchpad `pages`), `render-promo.mjs` i `render-practice.mjs` oba používají port 8792, takže je nejde spustit současně.
