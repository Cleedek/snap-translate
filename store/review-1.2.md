# Revize před vydáním 1.2 (Snap Translate)

Datum: 6. 12. 2026. Rozsah: commity `36b6705..HEAD` (a20e631 až d18ce4e) a neuložené změny v pracovní složce (`background.js`, `overlay.js`, `popup.js`, `lib/settings.js`, 41 souborů `lib/ui/*.json`, nové `welcome.html`, `welcome.js`, `welcome.css`, `icons/practice-*.webp`).

Metoda: jen čtení kódu a skript, který porovnal překladové klíče. Nic jsem nespouštěl v prohlížeči a nic jsem neupravoval. On picture jen čtením (v prohlížeči ho testuje jiná session). Čísla řádků platí pro stav ze 6. 12. 2026; jiné sessions mezitím mění `overlay.js` a `background.js`, takže se můžou posunout.

## Shrnutí

- **Neuložená práce (uvítací stránka + otázka na jazyk) vypadá dokončená**: všechny nové texty jsou ve všech 41 jazycích, zástupné symboly (`{keys}`, `{puzzle}`, `{pin}`, `{q}`, `{language}`) sedí všude a věta "zvolte Přeložit obrázek" cituje v každém jazyce přesně stejný název jako skutečná položka menu. Chybí jen to, co patří k vydání: číslo verze, karta "Co je nového" a commit.
- **Překladové klíče**: žádný text rozhraní nechybí. Jediná výjimka je `alt` u cvičného obrázku (viz D3).
- **Oprávnění v manifestu se nemění** (jen přibyly `web_accessible_resources` pro dvě fotky), takže Chrome po aktualizaci rozšíření nevypne a nebude žádat o nové svolení.
- **Vzdálený kód**: žádný. Vše je v balíčku.

## Závažné (opravit před odesláním)

### Z1. Verze v manifestu je pořád 1.1.1 a chybí karta "Co je nového"
- **Soubor:** `manifest.json:4`, `lib/whats-new.js:8`
- **Scénář:** Obchod odmítne balíček se stejným číslem verze, jaké už má. I kdyby prošel, `WHATS_NEW` má jen záznam `1.1`, takže lidé po aktualizaci neuvidí nic o překladu celé stránky ani o novém On picture.
- **Oprava:** `"version": "1.2"` (nebo `1.2.0`) a nahoru do `WHATS_NEW` záznam `{ version: '1.2', items: [...] }` se 2 až 4 body (návrh níže v changelogu). Každý bod je klíč, takže potřebuje překlad ve všech 41 `lib/ui/*.json`.

### Z2. Popis soukromí a údaje pro obchod neodpovídají tomu, co rozšíření teď posílá
- **Soubor:** `README.md:30`, `store/LISTING.md:52` (Single purpose), `store/LISTING.md:68` (Data usage), `store/descriptions/*.txt`
- **Scénář:** Nově odchází i **skutečný text stránky**: celá stránka (`overlay.js` translatePage) a v každé vybrané oblasti i text, který není v obrázku (`overlay.js` liveText, `background.js:223` translateTexts). S AI překladačem jde text stránky AI službě, s konceptem i Googlu. README i "Privacy practices" pořád tvrdí, že odchází jen text z obrázku nebo snímek oblasti. "Single purpose" mluví jen o obrázcích. Obchod kontroluje, že popis, zásady ochrany soukromí a chování sedí; nesoulad je častý důvod zamítnutí [PLAUSIBLE].
- **Další drobnost v téže věci:** `lib/goodbye.js` si pamatuje názvy webů (např. `example.com`), kde se překládalo, a stránka po odinstalaci je odešle, jen když člověk stiskne Odeslat. `LISTING.md` doporučuje **Web history** nezaškrtávat; s touto funkcí bych to zvážil znovu [UNCERTAIN, pravidla obchodu jsem pro tuto verzi neověřoval].
- **Oprava:** Doplnit do README, `LISTING.md` (Single purpose: "Translate text on web pages: in pictures, in a selected area or the whole page") a do zásad ochrany soukromí na cleedek.com. V popisech obchodu překlad celé stránky zatím vůbec není (nenašel jsem ho v `store/descriptions/en.txt`).

## Střední

### S1. Uvítací stránka ukládá starou kopii všech nastavení
- **Soubor:** `welcome.js:15` a `welcome.js:121-124`
- **Scénář:** Nový uživatel má otevřenou uvítací stránku, mezitím v popupu zadá klíč pro Gemini a přepne na Gemini, pak se vrátí a klikne na jazyk. `choose()` uloží celý objekt `s` načtený při otevření stránky, takže klíč i volba překladače zmizí. Reálné hlavně při první instalaci, kdy si lidé věci nastavují.
- **Oprava:** Měnit jen jazyk: místo `snapSaveSettings(s)` poslat `chrome.runtime.sendMessage({ type: 'target', code })` (background to už umí, `background.js:99`), nebo před uložením načíst čerstvá nastavení.

### S2. Celá stránka s AI: chybí kontrola klíče a modelu
- **Soubor:** `background.js:251-258` (srovnej `ask()` na `background.js:197-198`)
- **Scénář:** Překladač Gemini bez klíče nebo bez zvoleného modelu, "Přeložit tuto stránku" z pravého tlačítka (popup to hlídá, menu ne). S vypnutým konceptem selže celá stránka s matoucí chybou typu "The model server answered HTTP 404"; se zapnutým zůstane koncept a lišta hlásí "Couldn't improve part of the page" bez vysvětlení proč.
- **Oprava:** Na začátek AI větve v `translateTexts` dát stejné dvě kontroly jako v `ask()` (srozumitelná hláška "Add your API key…" / "Choose a model…", ty už jsou přeložené).

### S3. Claude může u větších dávek celé stránky utnout odpověď
- **Soubor:** `background.js:462` (`max_tokens: 4096`), `overlay.js:1010` (dávka až 40 odstavců / 5000 znaků)
- **Scénář:** Stránka do japonštiny, thajštiny nebo hindštiny: 5000 znaků originálu plus značky `<a i=N>` může v cílovém jazyce přesáhnout 4096 tokenů. Odpověď se utne, JSON nejde přečíst a celá dávka (až 40 odstavců) skončí jako "failed" [PLAUSIBLE, záleží na jazyce a textu; neměřeno].
- **Oprava:** Pro textové úlohy zvýšit `max_tokens` (např. 8192) nebo pro AI zmenšit dávky.

### S4. Když AI vrátí o jeden překlad méně, selže celá dávka s hláškou o Googlu
- **Soubor:** `background.js:266`
- **Scénář:** Model vrátí 39 překladů místo 40 (běžné u menších modelů). Celá dávka spadne a uživatel čte "Google Translate sent back something unexpected", i když Google vůbec nepoužil.
- **Oprava:** U AI chybějící položky doplnit prázdným textem (odstavec pak zůstane v originále, stejně jako to dělá Google větev na `background.js:246`), nebo aspoň jiná hláška.

### S5. Do zipu se nesmí dostat nové soubory mimo rozšíření
- **Soubor:** `store/LISTING.md:23`
- **Scénář:** Návod říká "zip bez `store/`, `mockups/` a `.git`". Nově je v kořeni složka `.claude/` (`launch.json`, `settings.local.json` s místním nastavením) a `.DS_Store`. Ty by v balíčku neměly být (zbytečná data, u `settings.local.json` možné citlivé cesty).
- **Oprava:** Do návodu i do příkazu pro zip přidat výjimky `.claude/`, `.DS_Store` (a `*.md` z kořene kromě nutného, pokud nechceš README v balíčku).

## Drobnosti

### D1. Změna jazyka v otázce na kartě se počítá jako další obrázek
- **Soubor:** `overlay.js:724` (opakované `ask(img)`), `background.js:313` (`countPicture`)
- **Scénář:** Kliknutí na jiný jazyk přeloží obrázek znovu a počítadlo obrázků stoupne o 1. Na 9. obrázku tak hned vyskočí karta s hodnocením místo překladu. Nevadí moc, jen to trochu zkresluje počty.
- **Oprava:** Poslat s opakovaným dotazem příznak (např. `again: true`) a v `ask` handleru ho nepočítat.

### D2. Překlad celé stránky si drží odstraněné prvky v paměti
- **Soubor:** `overlay.js:888-889` (`known`, `groups`), `overlay.js:1015`
- **Scénář:** Stránka s nekonečným posouváním (sociální sítě) přeložená na hodiny: prvky, které stránka už vyhodila, zůstávají v mapách i v IntersectionObserveru, paměť pomalu roste.
- **Oprava:** Když `flushLane` narazí na `!g.el.isConnected`, prvek smazat z `groups`, jeho uzly z `known` a zavolat `io.unobserve(g.el)`.

### D3. Popisek cvičného obrázku zůstává anglicky
- **Soubor:** `welcome.html:48`
- **Scénář:** `SnapI18n.translatePage` překládá `title`, `placeholder` a `aria-label`, ne `alt`. Čtečka obrazovky přečte anglický popis v jinak přeloženém rozhraní. Klíč není v žádném `lib/ui/*.json`.
- **Oprava:** Nastavit `alt` ve `welcome.js` přes `t(...)` a doplnit klíč do 41 souborů, nebo `alt=""`.

### D4. Fotky pro karty v obchodě prozradí stránkám, že je rozšíření nainstalované
- **Soubor:** `manifest.json:57`
- **Scénář:** `icons/filip.jpg` a `icons/film.jpg` jsou přístupné všem webům, takže libovolná stránka může zjistit přítomnost rozšíření (otisk prohlížeče). Obchod to nezamítá, jen je to zbytečné.
- **Oprava:** Přidat `"use_dynamic_url": true`. Pak ověřit, že se fotky na kartě pořád načtou [UNCERTAIN, chování `runtime.getURL` s dynamickou adresou jsem neověřoval].

### D5. Překlad oblasti na už přeložené stránce
- **Soubor:** `overlay.js:1066-1075` a `overlay.js:1266-1276`
- **Scénář:** Stránka je přeložená celá a pak člověk vybere oblast. liveText přepíše text v oblasti, sledování celé stránky to vezme jako změnu od stránky a pošle text znovu k překladu. Výsledek může chvíli blikat mezi verzemi. Okrajový případ.
- **Oprava:** V liveText přeskočit uzly, které už spravuje překlad celé stránky (třeba sdílenou `WeakSet`).

### D6. On picture: dočasná změna atributu `style` (jen čtením)
- **Soubor:** `overlay.js:1193-1201` (`onTop`)
- **Scénář:** Kvůli testu viditelnosti se na okamžik změní `style` prvku. Stránky, které sledují změny atributů (některé frameworky), na to můžou zareagovat. Nepravděpodobné, zmiňuji pro testující session.

## Ověřit v prohlížeči (kód to nerozhodne)

1. **První instalace**: otevře se uvítací stránka, zobrazí se na cvičném obrázku po pravém kliknutí položka "Přeložit obrázek"? Kód s tím počítá (`background.js:62-71`, `welcome.html:43`), ale nejsem si jistý, že Chrome ukazuje kontextové menu rozšíření i na jeho vlastní stránce `chrome-extension://` [UNCERTAIN]. Pokud ne, zbývá zkratka, a tu je potřeba vyzkoušet také (výřez obrázku pak kreslí `welcome.js:163`).
2. **Aktualizace z 1.1.1** (nahrát 1.1.1, pak 1.2 přes "Aktualizovat"): neotevře se uvítací stránka, karta s otázkou na jazyk se neukáže (`targetAsk` se nastavuje jen při instalaci), nastavení zůstanou, přepínač "Quick draft first" je zapnutý (výchozí `draft: true`), objeví se karta "Co je nového".
3. Otázka na jazyk na kartě výsledku po instalaci, když uvítací stránku zavřeš bez výběru: má se ukázat nejvýš 3krát a zmizet po výběru v popupu.

## Migrace nastavení (1.1.1 → 1.2)

Prošel jsem `lib/settings.js:101-107`: nová položka `draft` se doplní z výchozích hodnot, staré klíče zůstávají. `targetAsk` a `installedAt` vznikají jen při `reason === 'install'`, takže stávající uživatelé otázku na jazyk nedostanou a v adrese po odinstalaci mají prázdné datum instalace (s tím kód počítá). Počítadlo obrázků začíná u stávajících uživatelů od nuly, karta s hodnocením tedy přijde po 10 dalších obrázcích. Problém jsem tu nenašel.

## Úniky a časovače

Karta s hodnocením (`overlay.js:774`) i karta Subtitle Overlay (`overlay.js:842`) své časovače zastaví, jakmile karta zmizí. Lišta celé stránky při zavření odpojí oba observery a časovač (`overlay.js:1152`). Posluchač zpráv v `overlay.js:300` správně neodpovídá na cizí zprávy, takže na uvítací stránce nepřebije odpověď čtečky textu. Jediný únik je D2.

## Co je nového ve verzi 1.2 (podklad pro changelog)

- **Překlad celé stránky**: z popupu ("Translate this page") nebo z pravého tlačítka. Text se mění přímo ve stránce, takže zůstane rozvržení, odkazy i styly. Nejdřív se překládá to, co je na obrazovce; text, který stránka přidá později, se přeloží, jakmile se objeví. Lišta dole ukazuje průběh, přepíná na originál a zavírá překlad.
- **S AI překladačem dvě kola**: hned rychlý koncept z Google Translate, pak ho AI odstavec po odstavci vylepší (dá se vypnout přepínačem "Quick draft first").
- **On picture umí skutečný text stránky**: text v oblasti, který není součástí obrázku, se přeloží přímo ve stránce místo přemalování. Najde i text pod průhlednými vrstvami a v animacích. Lepší velikost písma v rámečcích a na fotkách, čitelný okraj písmen na fotkách, delší jednořádkové texty se spíš zmenší, než aby šly do bubliny.
- **Quick lépe čte jídelní lístky**: tečky mezi názvem a cenou už nespojují řádky, takže nemizí celé řádky menu.
- **Nová uvítací stránka** po instalaci (neuložená práce): výběr jazyka, vyzkoušení na cvičném obrázku a připnutí ikony. Kdo ji přeskočí, dostane otázku na jazyk na prvních až 3 výsledcích.
- **Karty v rohu stránky**: prosba o hodnocení po 10. a 100. přeloženém obrázku, jednou karta o Subtitle Overlay po 30. obrázku.
- **Stránka po odinstalaci** nabídne poslední weby a základní údaje o používání; nic se neodešle, dokud člověk nestiskne Odeslat.

Návrh bodů pro `WHATS_NEW` (anglicky, pak přeložit do 41 jazyků):
1. `Translate a whole page: the text changes right in the page.`
2. `With an AI translator, a quick Google draft comes first and the AI improves it.`
3. `On picture translates real page text in the page itself.`

## Confidence audit

- Kvalita podkladů: celé čtení `background.js`, `welcome.*`, `lib/settings.js`, `lib/goodbye.js`, `lib/whats-new.js` a nových částí `overlay.js`; klíče ověřené skriptem napříč všemi 41 jazyky.
- Největší omezení: nic jsem nespouštěl. Body označené [UNCERTAIN] a seznam "Ověřit v prohlížeči" je potřeba vyzkoušet.
- Externě ověřit: aktuální pravidla Chrome Web Store pro "Single purpose" a "User data" (developer.chrome.com/docs/webstore/program-policies).
