# Chrome Web Store: what to fill in

Everything below in English is ready to copy into the Chrome Web Store form. The Czech notes explain each step.

## Stav (22. 12. 2026, Claude): verze 1.3.2

**Koncept 1.3.2 v Dashboardu je vyplněný, chybí jen Submit for review (Filip).** Veřejně běží 1.3.0. Kontrolu 1.3.1 Filip 22. 12. zrušil. Stav "Warned" je upozornění z 21. 12. na adresy vzdáleného kódu v 1.3.0 (30 dní na opravu, tedy asi do 20. 1. 2027); 1.3.2 opravu obsahuje.

- **Balíček:** `~/snap-translate-store/snap-translate-1.3.2.zip`, vyzkoušený v Chromu (aktualizace z 1.2.0, 1.3.0 a 1.3.1, nová instalace, karta Co je nového v 50 jazycích, Quick do 8 nových jazyků). **Nenahrávat `snap-translate-1.4.0.zip`:** je to dřívější pokus se stejným obsahem pod číslem 1.4.0; po jeho nahrání by už číslo 1.3.2 nešlo použít.
- **Karta Co je nového** se teď řídí všemi třemi čísly verze (dřív jen prvními dvěma), takže se ukáže i u 1.3.2. Čtení ve 30 jazycích je technicky už v 1.3.1, ale na kartě ještě nebylo.
- **Nové jazyky:** telugština, tamilština, maráthština, svahilština, malajálamština, kannadština, gudžarátština, amharština. Celkem 50 jazyků, 51 složek v `_locales` (portugalština je dvakrát).
- **Popisy:** 51 souborů, ve všech 50 jazyků.
- **Obrázky:** 8 nových sad po 5; ve 43 starších jazycích se změnil `screenshot-1.png` (nadpis teď končí "translated into 50 languages", jako u Subtitle Overlay) a `screenshot-5.png` (50 jazyků; bez řádku vlajek "Reads text in"; slova "free" jsou pryč z nadpisu a slibů kvůli pravidlu obchodu). Promo tile a marquee se nemění.
- **Ověřeno 22. 12. večer po novém načtení:** balíček 1.3.2, všech 51 popisů i všechny obrázky (51 sad po 5, promo tile, marquee) sedí se soubory.
- **Pozor na staré karty Dashboardu:** první odeslání 1.3.2 šlo do kontroly bez nových popisů a obrázků (nejspíš z karty otevřené před změnami), proto se zrušilo a vyplnilo znovu. Před odesláním zavřít všechny karty položky a otevřít ji znovu.
- **Privacy practices** se nemění (22. 12. souhlasily s textem níže).

## Příští verze (větev `found-us`): "Where did you find Snap Translate?"

Nepovinná otázka na konci uvítací stránky. **Do 1.3.2 nepatří.** Pořadí při vydání:

1. Nasadit server (`~/extension-feedback`, `npx wrangler deploy`), jinak Odeslat skončí chybou.
2. Zveřejnit text z `store/privacy-found-us-draft.md` na cleedek.com/snap-translate/privacy.
3. Nahrát balíček s novým číslem verze a všech 51 popisů (odstavec PRIVACY má na konci novou větu).
4. Data usage: zaškrtnutí se nemění, odpověď patří pod Personal communications (můj odhad, neověřeno u obchodu).

## Starší stav

Aktualizace 6. 12. 2026: připraveno pro **verzi 1.2.0** (překlad celé stránky, On picture překládá skutečný text stránky, uvítací stránka, stránka po odinstalaci). Balíček `~/snap-translate-store/snap-translate-1.2.0.zip`. Popisy, krátký popis, Single purpose, zdůvodnění oprávnění a Data usage níže jsou přepsané pro 1.2.0. Číslo verze v `manifest.json` řeší jiná session; zip vyrob až potom.

Dřív, 27. 11. 2026: verze 1.1.1, 42 jazyků rozhraní (43 složek v `_locales`, portugalština je dvakrát), balíček `~/snap-translate-store/snap-translate-1.1.1.zip`.

Původně: připraveno pro první odeslání Snap Translate 1.1.0, až obchod povolí další rozšíření.

- **Popisy:** `store/descriptions/<jazyk>.txt`, 51 souborů, přesně podle složek v `_locales` (am, gu, kn, ml, mr, sw, ta, te, ar, bg, bn, ca, cs, da, de, el, en, es, et, fa, fi, fil, fr, he, hi, hr, hu, id, it, ja, ko, lt, lv, ms, nl, no, pl, pt_BR, pt_PT, ro, ru, sk, sl, sr, sv, th, tr, uk, vi, zh_CN, zh_TW). Popisky tlačítek v uvozovkách sedí na `lib/ui`, poslední řádek ("Created with 💜 by Cleedek in Vietnam") je doslova text z rozšíření. Po doplnění 1.2.0 mají kolem 5 až 6 tisíc znaků (limit obchodu je 16 000), přesná čísla vypíše kontrolní skript.
- **Screenshoty:** `store/images/<jazyk>/screenshot-1.png` až `-5.png`, 1280×800, 255 obrázků. Jsou ze skutečného kódu rozšíření (overlay.js, popup.html), jen vložené do čisté stránky. Cílový jazyk překladu je vždy jazyk čtenáře.
  1. Před a po: plakát ve vietnamštině vlevo, přeložený v prohlížeči vpravo.
  2. Překlad celé stránky.
  3. Tažení přes jídelní lístek.
  4. Zobrazení Seznam, jeden řádek právě zkopírovaný.
  5. Skutečný popup (výběr překladače) a 4 sliby dole.
- **Znovu vygenerovat:** `node store/render.mjs all` (nebo `cs`, nebo `cs,de 1`). Texty obrázků jsou v `store/src/copy/<jazyk>.json`, překlady plakátu a lístku od Google v `store/src/copy/gt/`, obnoví je `node --network-family-autoselection-attempt-timeout=2000 store/gtrans.mjs`.

## Co musíš udělat ty (v tomto pořadí)

1. **Zásady ochrany soukromí** na https://cleedek.com/snap-translate/privacy: **text je hotový** (7. 12. 2026) ve zdroji webu `~/cleedek-portfolio/src/pages/[...lang]/snap-translate/privacy.astro` (EN + CS, doplněný text stránky, "Quick draft first", poslední weby a údaj o používání pro stránku po odinstalaci). Zbývá ho nasadit (commit v `cleedek-portfolio` a `bun run deploy`), a to dřív, než odešleš do obchodu. Podklad je i v `store/privacy-1.2-draft.md`.
2. **Balíček:** `~/snap-translate-store/snap-translate-1.3.2.zip`. `manifest.json` musí být hned nahoře (ne ve složce), jinak ho obchod odmítne. Do zipu nepatří `.git`, `.claude/` (místní nastavení Claude Code), `.DS_Store`, `store/` a `mockups/`. Příkaz (spustit ve složce rozšíření, v manifestu je 1.3.2):
   ```
   cd ~/snap-translate && rm -f ~/snap-translate-store/snap-translate-1.3.2.zip && zip -r ~/snap-translate-store/snap-translate-1.3.2.zip . -x '.git/*' '.gitignore' '.claude/*' '*.DS_Store' 'store/*' 'mockups/*'
   ```
   Kontrola obsahu: `unzip -l ~/snap-translate-store/snap-translate-1.3.2.zip | grep -E '\.claude|DS_Store|store/|mockups/'` nesmí nic vypsat.
3. V Dashboardu: u existující položky Snap Translate **Package → Upload new package**, nahrát zip.
4. **Store listing:** nejdřív anglický popis a pole níže, pak pro každý jazyk zvlášť popis z `descriptions/<jazyk>.txt` a 5 screenshotů z `images/<jazyk>/`. Popis se vkládá celý jako čistý text (obchod neumí tučné písmo ani odkazy, proto hvězdičky ★ a nadpisy velkými písmeny).
5. **Privacy practices:** texty níže, zaškrtnout Data usage a tři prohlášení.
6. **Submit for review** (to dělá vždycky člověk).

## Store listing tab

**Name:** Snap Translate: Translate Text in Images & Web Pages (od příští verze po 1.3.2; z `_locales` (`extName`), v každém jazyce zvlášť, limit 75 znaků)

**Summary / short description:** z `_locales/<jazyk>/messages.json` (`extDescription`), obchod ho bere z balíčku. EN:
Translate text in pictures right where it is, or the whole page in one go. Right-click a picture or drag over any part.

**Category:** Tools (alternative: Accessibility)

**Language:** English

**Description:** celý obsah `store/descriptions/en.txt`.

**Screenshots:** `store/images/en/screenshot-1.png` … `screenshot-5.png` (pořadí 1 až 5).

**Small promo tile (440×280) a marquee (1400×560):** hotové, `store/images/promo-tile-440x280.png` a `store/images/marquee-promo-1400x560.png`. Ukazují obecný plakát, ne konkrétní funkci, takže se pro 1.2.0 měnit nemusí (koncepty nových variant jsou v `store/images/en/concepts/`, rozhodnutí je na tobě).

**Homepage URL:** https://cleedek.com/work/snap-translate (jen pokud ta stránka existuje; jinak https://github.com/Cleedek/snap-translate)

**Support URL:** https://github.com/Cleedek/snap-translate/issues

## Privacy practices tab

**Single purpose:**
Translate what the user sees on the current web page, in place, when the user asks for it: the text inside pictures, a selected area of the page, or the whole page. The translation is shown where the original text was (on the picture or in the page itself) or as a list next to the picture.

**Permission justifications:**

- **activeTab:** The extension only works in the tab where the user starts a translation (the right-click menu, the keyboard shortcut or the popup button). activeTab gives it access to that one tab at that moment, to capture the picture or the selected area, read the page text the user asked to translate, and show the translation in its place. It never runs on other tabs or on every site.
- **scripting:** Injects the extension's own overlay script into the active tab when the user starts a translation, to let them select an area, to draw the translated text over the picture, and to put the translated text into the page itself when the user translates an area with real text or the whole page (with a small bar to show the original again).
- **contextMenus:** Adds "Translate picture" (on images), "Translate an area…" and "Translate this page" (on the page) to the right-click menu.
- **storage:** Saves, on the device only: the target language, the chosen translator (with the user's own Gemini, Claude or other API key and model, or the local model address, if entered), whether a whole page gets a quick Google Translate draft first ("Quick draft first"), on-picture or list view, interface language, light or dark look, small counters for the "What's new", rating and support cards (pictures translated, install date, how many more times to ask for the target language after install), an unsent "Problem or idea?" draft, and the names of the last three websites (domain only, at most a week old, never from private windows) where a picture was translated, offered as one-click answers on the page shown after the extension is removed. Translated page text is not stored. Nothing leaves the device unless the user asks for a translation or presses Send.
- **offscreen:** The free Quick translator reads the text in the picture on the user's computer with PP-OCRv6 (run by ONNX Runtime) and Tesseract.js (both bundled with the extension, including their WebAssembly cores, models and language data). That work runs in a hidden offscreen page (reason WORKERS), which closes after a few minutes without use. The picture is never uploaded for this step.
- **declarativeNetRequestWithHostAccess:** Used only when the user picks a local model (Ollama or LM Studio): one session rule removes the Origin header from the extension's own requests to the local server address the user entered, because Ollama refuses requests that carry a browser extension's Origin. Requests made by websites are never changed.
- **Host permissions:** Each address is one of the translators the user can pick: translate.googleapis.com (Quick: the text found in the picture and the page text the user asked to translate; also the quick draft of a whole page with an AI translator when "Quick draft first" is on), generativelanguage.googleapis.com (Gemini), api.anthropic.com (Claude), openrouter.ai (the default "Other" API), and localhost / 127.0.0.1 (a local model on the user's own computer). Requests go only to the translator the user chose, and only when they ask for a translation.
- **Optional host permissions (http and https):** Only for "Other": a user who enters their own OpenAI-compatible API address is asked by Chrome to allow that one address when they click ↻. Nothing is requested in advance and no other site is accessed.

**Remote code:** No, I am not using remote code. (All scripts, the Tesseract.js and ONNX Runtime WebAssembly cores, the PP-OCRv6 models and the language data are inside the package. Translators return plain text, not code.)

**Data usage:** tick **Website content** (with Quick the text read from the picture is sent to Google Translate; with an AI translator a screenshot of only the picture or area the user chose is sent to that provider; real page text in the chosen area, or the whole page's text when the user translates the page, is sent as text to the chosen translator, and with an AI translator and "Quick draft first" on, a whole page also to Google Translate), **Personal communications** (the message the user writes in "Problem or idea?", and the optional answer to "Where did you find Snap Translate?" on the welcome page) and **Personally identifiable information** (the optional reply email in that form), **Web history** (the names of the last three websites where a picture was translated, kept on the device and sent only if the user picks one on the page shown after removal and presses Send) and **Authentication information** (the user's own API key, sent only to the provider it belongs to). Then tick all three certifications (no selling data, no unrelated use, no creditworthiness use).

Poznámka k Data usage (nejsem si jistý): stejně jako u Subtitle Overlay se API klíč pro Gemini, Claude nebo jiné API posílá jen té službě. Obchod by ho mohl brát jako **Authentication information**; doporučuju zaškrtnout i to (můj odhad, ne ověřené pravidlo). Zpráva z "Problem or idea?" s sebou nese verzi rozšíření, prohlížeč, systém a jazyk rozhraní, ne adresu stránky.

**Web history: přehodnoceno pro 1.2.0, doporučuju zaškrtnout.** `lib/goodbye.js` si v zařízení pamatuje názvy posledních 3 webů (jen doména, např. `example.com`, s časem, max. týden staré, nikdy z anonymního okna), kde se překládal obrázek. Po odinstalaci je stránka feedback.cleedek.com/bye nabídne jako odpovědi u důvodu "nefunguje na webu"; odejde jen ten jeden web, který člověk vybere, a jen po stisku Send (ověřeno v `~/extension-feedback/src/bye.js`). Obchod definuje Web history jako seznam navštívených stránek a s nimi spojená data, např. čas návštěvy; domény s časem tomu nejspíš odpovídají. Jestli se počítá i odeslání až po stisku tlačítka na webu mimo rozšíření, **nevím jistě**, pravidla obchodu jsem pro tuto verzi neověřoval (ověřit: developer.chrome.com/docs/webstore/program-policies, část User Data, a formulář Privacy practices). Zaškrtnutí navíc ničemu neuškodí, nezaškrtnutí při skutečném sběru je důvod k zamítnutí. Stejnou věc je potřeba popsat v zásadách ochrany soukromí (návrh v `store/privacy-1.2-draft.md`).

**User activity: nezaškrtávat.** Obchod tím myslí sledování sítě, klikání, pohybu myši, posouvání nebo psaní na klávesnici. Údaj o používání, který může stránka po odinstalaci odeslat (zvolený překladač, počet přeložených obrázků, datum instalace, jen po stisku Send), do toho nepatří a je popsaný v zásadách ochrany soukromí. Nejsem si tím úplně jistý; kdyby se recenzent ozval, zaškrtni a pošli znovu.

**Shrnutí Data usage pro 1.2.0 (zaškrtnout):** Website content, Web history, Personal communications, Personally identifiable information, Authentication information. Nezaškrtávat: Health, Financial and payment, Location, User activity. Plus všechna tři prohlášení.

**web_accessible_resources** (nové v manifestu 1.2.0): `icons/filip.jpg` a `icons/film.jpg` pro `<all_urls>`. Nejde o oprávnění a obchod se na ně ve formuláři neptá. Jsou to dvě fotky pro karty v rohu stránky (prosba o hodnocení a karta Subtitle Overlay), žádný kód. Kdyby se recenzent ptal, stačí to říct takhle.

**Privacy policy URL:** https://cleedek.com/snap-translate/privacy (zatím neexistuje, viz krok 1)

## Na co si dát pozor

- **Překlady psal Claude**, rodilí mluvčí je nekontrolovali. Nejvíc riskantní jsou ar, hi, th, fil, ms a 8 nových jazyků verze 1.3.2 (te, ta, mr, sw, ml, kn, gu, am).
- **pt_BR** má na konci "no Vietname" (evropská portugalština), protože rozšíření má jen jednu portugalštinu (`lib/ui/pt.json`). Brazilec by napsal "no Vietnã". Buď to nechat stejné jako v rozšíření, nebo opravit obojí.
- **Screenshoty ukazují skutečný výstup Quick**, takže i chyby Google: např. "Rare beef pho" / "Seltenes Rindfleisch-Pho" (phở tái), převod ceny na "55,000 VND", v řečtině neviditelné mezery. Nadpis přeloženého plakátu vychází tenčí než originál (odhad tloušťky písma v `lib/typeset.js`), to je vlastnost produktu, ne šablony.
- V mnoha jazycích se u tlačítka objeví bublina, protože překlad je delší než původní místo. I to je skutečné chování.
