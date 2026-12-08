# Snap Translate: scénáře promo videa

Stejná výroba jako u Subtitle Overlay a Edge Trim: scéna v HTML, Chrome ji vykreslí snímek po snímku (1920 × 1080, 60 fps), hudba a zvuky se syntetizují v kódu, střihy padají na dobu (120 BPM). Voice-over anglicky stejným hlasem jako Subtitle Overlay (Chatterbox, kopie hlasu "Michael"). Vše, co je ve videu přeložené, překládá skutečný kód rozšíření (overlay.js), stejně jako na screenshotech v obchodě. Délka kolem 40 až 45 s, jako u předchozích videí.

---

## A) "Konec screenshotů" (problém, pak řešení)

**Myšlenka:** Prvních 5 s ukáže, jak otravné je dnes přeložit text v obrázku: šest kroků naskočí za sebou (Screenshot, Save, Open an AI chat, Upload, Read, Come back), přeškrtnou se a pak přijde jedno pravé tlačítko. Zbytek je krátká prohlídka funkcí.

**Proč:** Přesně tohle je věta z README a z obchodu ("No more screenshot, save, upload to an AI, read, come back"). Divák pozná svůj vlastní problém během prvních sekund, a to je nejsilnější háček.

**Riziko:** Úvod nic neukazuje z rozšíření, takže musí být rychlý (max 5 s).

## B) "Den v Saigonu" (příběh jedné cesty)

**Myšlenka:** Někdo plánuje jídlo ve Vietnamu na webu Saigon Eats. Plakát sushi (pravé tlačítko), jídelní lístek (tažení myší), seznam řádků ke zkopírování, celý článek přeložený jedním kliknutím, a na konci "Free, open source". Každý záběr je jedna funkce.

**Proč:** Navazuje na screenshoty (stejný web, stejné obrázky), takže video a obchod tvoří jeden celek. Klidné, srozumitelné.

**Riziko:** Bez háčku na začátku. Hodně podobné prohlídce Subtitle Overlay, divák nemusí vydržet do konce.

## C) "Jeden plakát, 42 jazyků" (efekt)

**Myšlenka:** Celé video stojí na jednom vietnamském plakátu. Pravé tlačítko, plakát se přepíše do angličtiny, pak se jazyky točí jako kolo u Subtitle Overlay: čeština, japonština, němčina, arabština, hindština... a pokaždé to vypadá, jako by plakát vznikl v tom jazyce (stejná barva, velikost, tučnost písma). Funkce se jen krátce vyjmenují na konci.

**Proč:** Nejvíc "wow", ukazuje to, co jiné překladače neumí (text vymazaný z obrázku a vysázený znovu).

**Riziko:** Neukáže tažení, seznam ani překlad celé stránky. Spíš na krátké video pro sociální sítě (15 s) než do obchodu.

## D) "Před a po" (rozdělená obrazovka)

**Myšlenka:** Obrazovka rozdělená napůl: vlevo bez Snap Translate (člověk kopíruje, přepíná okna, čeká), vpravo se Snap Translate (hotovo jedním kliknutím). Obě strany běží současně, pravá dojde do cíle dávno před levou.

**Proč:** Srovnání čitelné i bez zvuku.

**Riziko:** Levá strana by musela ukazovat cizí produkty (ChatGPT, Google Lens), což je v obchodě riskantní, a půl obrazovky je pro detaily rozšíření málo místa.

---

## Doporučení: A s prostředkem z B a kouskem C

Háček z **A**, prohlídka z **B** (navazuje na screenshoty), a před koncem krátké kolo jazyků z **C** jako vizuální vrchol. Je to stejná stavba jako u Subtitle Overlay, které fungovalo, jen s lepším začátkem.

### Záběry (44 s, jak jsou ve videu)

| # | Čas | Co je vidět | Voice-over (EN) |
|---|---|---|---|
| 1 | 0:00 | Kroky starého postupu naskakují do řady (hlas je nečte, jen obrazovka), pak se přeškrtnou a naskočí "There's a faster way." | "Here's how you've been doing it." … (pauza) … "There's a faster way." |
| 2 | 0:05,5 | Saigon Eats s vietnamským plakátem, pravé tlačítko, Translate picture, plakát se přepíše do angličtiny | "Now just right-click, and the picture speaks your language." |
| 3 | 0:11,5 | Přiblížení plakátu, přepínání originál / překlad | "Same colours, same size. As if it was made in English." |
| 4 | 0:15,5 | Alt Shift T, stránka ztmavne, tažení přes jídelní lístek, přeloženo na místě | "Or drag over any part of the page." |
| 5 | 0:20,5 | Zobrazení Seznam, klik na řádek, "Copied" | "Every line is ready to copy." |
| 6 | 0:24,5 | Vietnamský článek, "Translate this page", text se vymění odstavec po odstavci, lišta dole | "Or translate the whole page. The layout stays." |
| 7 | 0:30,5 | Výběr překladače: Quick, Gemini, Claude, Local ("Connected", model gemma3:12b, jak ho rozšíření skutečně našlo v Ollama) | "Free to start. Smarter with AI." |
| 8 | 0:34,5 | Plakát se přepisuje do dalších jazyků | "In forty-two languages." |
| 9 | 0:39 | Ikona, "Snap Translate", "100% free", "Open source on GitHub", Add to Chrome | "Snap Translate. Free, and open source." |

Česká verze vznikne ze stejné scény s českými texty a s českým hlasem stejného vypravěče (Pocket TTS česky, pak převod na hlas vypravěče, stejně jako u Edge Trim; postup v `voice-cs/README.md`, věty ve `VO_CS` v `timeline.js`).

## Jak je video vyrobené

- Scéna: `store/src/video.html`, časová osa: `store/video/timeline.js` (obraz, hudba i hlas z ní čtou časy).
- Hudba: `store/video/audio.mjs`, styl "drive" převzatý ze Subtitle Overlay.
- Hlas: `store/video/voice.py` (Chatterbox, stejný vzorek hlasu jako Subtitle Overlay, používá jeho Python prostředí), kontrola slov a délek `vo-check.py`, mix `mix-vo.mjs` (stejné hlasitosti jako Subtitle Overlay). Vybrané varianty jsou v `PICK` ve `voice.py`.
- Celé video: `store/video/render-all.sh` (anglicky), `render-all.sh en cs` (i česky, s českým hlasem). Výsledek `store/video/out/snap-translate-promo-<jazyk>-1080p.mp4`.
