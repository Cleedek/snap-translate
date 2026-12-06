# On picture: test spolehlivosti (6. 12. 2026)

## Jak se testovalo

- **Skutečný Chrome s rozšířením.** Google Chrome 157 bez okna (headless), rozšíření nahrané nerozbalené přes puppeteer. Testovala se kopie rozšíření se dvěma změnami jen pro test: `<all_urls>` místo kliknutí na ikonu (activeTab) a otevřený shadow root, aby šlo číst výsledek. Jinak je to stejný kód včetně neuložené práce.
- **Postup jako u člověka.** Spuštění výběru (stejná funkce `start()` jako zkratka nebo menu), tažení myší přes oblast, skutečný screenshot, skutečné čtení textu (Quick, Tesseract) a skutečný Google Translate. Překlad z angličtiny do češtiny.
- **Co se u každého případu kontrolovalo automaticky:** které texty stránky se změnily v DOM a které ne, jaké překlady jsou namalované na obrázku, jestli nějaký namalovaný překlad neleží na textu už přeloženém ve stránce (zdvojení), a jestli po zavření (×) je stránka přesně jako předtím. U každého případu je i screenshot, prohlédl jsem ho.
- Testovací stránky a skript jsou v `store/onpicture-tests/` (spuštění: `node run-cases.mjs`, cesty ve skriptu míří do scratchpadu, před dalším použitím je potřeba je upravit).

## Výsledky (po opravách)

| # | Případ | Očekávané | Skutečné | Výsledek |
|---|---|---|---|---|
| c01 | Nadpis a odstavec (skutečný text) | Přeloží se přímo ve stránce, nic se nemaluje | Přeloženo v DOM, 0 namalovaných | OK |
| c02 | Obrázek `<img>` s textem | Překlad namalovaný na obrázku | "ČERSTVÁ KÁVA / Otevřeno každý den od sedmi" na obrázku | OK |
| c03 | Text v pozadí přes CSS | Namalováno | "Doprava zdarma na všechny objednávky" | OK |
| c04 | Skutečný text přes fotku (hero) | Text přeložen ve stránce, fotka bez šmouh | Přeloženo v DOM, 0 namalovaných | OK |
| c05 | Text pod průhledným odkazem přes celou dlaždici (Apple) | Ve stránce | Ve stránce | OK |
| c06 | Text s `pointer-events: none` | Ve stránce | Ve stránce | OK |
| c07 | Text pod poloprůhledným přechodem (gradient) | Ve stránce | Před opravou: namalováno přes text a vedle zůstaly šmouhy. Po opravě: ve stránce, čisté | OK (opraveno) |
| c08 | Text, který se zrovna animuje (fade-in) | Ve stránce | Ve stránce | OK |
| c09 | Karusel s posunem, vidět 2. snímek | Jen viditelný snímek | Jen 2. snímek, 1. a 3. beze změny | OK |
| c10 | Karusel s prolínáním, skrytý snímek navrchu | Viditelný snímek přeložen | Přeložen; neviditelný snímek se přeložil také (neškodí, není vidět) | OK |
| c11 | Iframe s textem | Namalováno (do iframe se nesahá) | Namalováno, správně umístěno | OK |
| c12 | SVG `<text>` | Namalováno | "Zelená energie / pro každý domov" | OK |
| c13 | Tmavý režim stránky | Ve stránce | Ve stránce | OK |
| c14 | Tmavý obrázek se světlým textem | Namalováno světlým písmem | Bílé písmo na tmavém, čisté | OK |
| c15 | Malá oblast: jedno tlačítko | Ve stránce | "Subscribe" → "Upsat" (Google zvolil zvláštní slovo, mechanismus OK) | OK |
| c16 | Velká oblast: 16 odstavců | Vše ve stránce | 16 z 16 | OK |
| c17 | Odstavec s odkazem a tučným slovem | Věta celá, odkaz na správných slovech | Před opravou: odkaz na "přečtěte si naše". Po opravě: odkaz "podmínky služby", tučně "zásady ochrany osobních údajů" | OK (opraveno) |
| c18 | Řádek, který se jen dotýká okraje | Nemění se | Nemění se | OK |
| c19 | Dialog o cookies přes ztmavenou stránku | Jen dialog | Jen dialog, text pod ztmavením beze změny | OK |
| c20 | Text ve formulářových polích | Namalováno, pole se nemění | Namalováno | OK |
| c21 | Text ve shadow DOM (web komponenta) | Přeloženo | Namalováno přes obrázek (do shadow DOM se nesahá), vypadá správně | OK |
| c22 | Posunutá stránka (scroll) | Ve stránce | Ve stránce | OK |
| c23 | Obrázek a vedle skutečný text | Obrázek namalován, text ve stránce, nic dvakrát | 4 namalované, 2 ve stránce, 0 zdvojení | OK |
| c24 | Pravé tlačítko na obrázek | Namalováno | Namalováno | OK |
| c25 | Stránka sama změní text po překladu | Zavření nesmí přepsat novou verzi stránky | Po zavření zůstal nový text stránky ("Good evening") | OK |
| c26 | Velká písmena přes CSS | Ve stránce | Ve stránce | OK |
| c27 | Skrytá rozbalovací nabídka v oblasti | Skrytá se nemění | Nemění se | OK |
| c28 | Upravitelný text (contenteditable) | Nemění se, namalováno | Namalováno, text pole nedotčen | OK |
| c29 | Zrušení výběru klávesou Esc | Nic se nestane | Nic | OK |
| c30 | Opakovaný překlad stejné oblasti | Stejný výsledek, žádný dvojí překlad | Stejný výsledek | OK |
| c31 | Přepnutí Seznam / Na obrázku a zpět | Seznam vrátí originál, Na obrázku znovu přeloží | Přesně tak | OK |
| c32 | BBC News | Text ve stránce, logo namalováno | Menu a články v DOM, logo "ZPRÁVY", 0 zdvojení | OK |
| c33 | Wikipedie (Coffee) | Ve stránce | 75 textů ve stránce, 0 zdvojení | OK |
| c34 | E-shop (books.toscrape.com) | Text ve stránce, obálky namalované | Text ve stránce OK. Na malé obálce knihy se překrývá namalovaný text s původním písmem a bublinou | Částečně |
| c35 | Reddit | | Reddit pustí automatický prohlížeč jen na stránku "Dokažte svou lidskost". Ta se přeložila, ale obsah Redditu ověřit nešlo | Neověřeno |
| c36 | Reddit (old) | | Stránka "zablokováno" | Neověřeno |
| c37 | Hacker News | Ve stránce | 74 textů ve stránce | OK |

## Úspěšnost

Počítáno z 35 ověřených případů (Reddit 2× neověřen), "Částečně" se počítá jako chyba:

- **Před opravami: 32 / 35 = 91 %** (chyba c07, částečně c17 a c34)
- **Po opravách: 34 / 35 = 97 %** (zbývá c34, kvalita malování na malé obálce knihy)

Mechanismus samotný (rozhodnutí "pixely nebo text stránky", vrácení po zavření, přepínání, opakování, Esc) prošel ve **35 z 35**: po zavření byla stránka vždy přesně jako předtím a ani jednou nebyl překlad namalovaný přes text, který už byl přeložený ve stránce.

## Opravy

1. **`overlay.js`, text pod poloprůhlednou vrstvou (c07).** Dřív platilo za "průhlednou vrstvu" jen úplně průhledné pozadí. Vrstva s jemným stínem nebo přechodem (častý ztmavovací pruh na kartách) text "zakryla", takže se nepřeložil ve stránce, ale přemaloval, a po vymazání originálu zůstávaly šmouhy. Nově (funkce `seeThrough`) se za průhlednou bere vrstva bez obrázku, jejíž barvy i přechody mají průhlednost nejvýš 40 %. Tmavé pozadí pod dialogem (50 % a víc) dál text skrývá (c19 to ověřuje).
2. **`background.js`, odkaz a tučné slovo uvnitř přeložené věty (c17).** Když překlad přeházel pořadí částí věty (čeština dá "než se zaregistrujete" na začátek), slova se dřív rozdala postupně, takže odkaz skončil na úplně jiných slovech. Nově si nejdelší řada částí, které zůstaly ve stejném pořadí, ponechá svá slova a přesunutá slova se připojí k předchozí části. Věta se čte správně a odkaz zůstává na "podmínky služby". U dvou prohozených částí se chová jako dřív. Stejná funkce slouží i překladu celé stránky, takže pomůže i tam.

## Co zůstává neověřené nebo slabší

- **Reddit:** automatický prohlížeč zablokuje. Nový Reddit používá shadow DOM a text uvnitř shadow DOM se ve stránce nepřekládá (c21), přeloží se jen namalováním. Na Redditu je proto potřeba ruční zkouška.
- **AI překladače (Gemini, Claude, OpenRouter, lokální):** testováno jen s Quick (Tesseract a Google Translate), API klíče nebyly k dispozici. Logika rozhodování je stejná, ale polohy textu od AI se mohou lišit.
- **Jen angličtina jako zdroj:** Quick čte jen angličtinu a vietnamštinu, vietnamština se netestovala.
- **Skutečné klikání:** spouštělo se přímo funkcí, ne zkratkou Alt+Shift+T, pravým tlačítkem z menu ani přes activeTab. Retina obrazovka, zoom stránky a zoom trackpadem se netestovaly (headless má měřítko 1).
- **Kvalita malování na malých nebo hustých obrázcích** (c34) a šmouhy po mazání na přechodech jsou věc `lib/pixels.js` a `lib/typeset.js`, které jsem neupravoval.
- **Zbytky po Google Translate:** u Redditu Google vrátil polovinu odstavce nepřeloženou. To je odpověď Googlu, ne chyba rozšíření.
- **Neškodné vedlejší jevy:** neviditelný snímek karuselu ležící navrchu se přeloží také (c10). Když stránka sama přepíše text, zatímco je přeložený, ukáže se zase originál (c25); po zavření se nic nepokazí.
