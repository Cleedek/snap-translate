# Příprava dalšího vydání Snap Translate (po 1.2.0)

Připraveno 17. 12. 2026. Zatím jen podklady, v kódu se nic neměnilo.

## Co se změnilo od 1.2.0

1.2.0 vyšla 7. 12. 2026 (changelog na cleedek.com, balíček `~/snap-translate-store/snap-translate-1.2.0.zip` odpovídá commitu `eaba5a7`). Od té doby se v rozšíření změnily dvě věci:

| Commit | Co uživatel uvidí |
|---|---|
| `40d450f` | **"V obrázku" najde světlý text na tmavých tlačítkách** (např. "Đặt bàn ngay" vedle fotky). Platí pro Rychlý překlad (výchozí) a pro Místní model. |
| `40d450f` | **Velké nadpisy na screenshotech mají správnou velikost** (dřív je roztahovala diakritika z dalšího řádku). Platí pro všechny překladače. |
| `40d450f` | **"V obrázku" funguje s místním modelem** (Ollama, LM Studio): překlad se vysází přesně na místo textu. Omezení: místa umí najít jen u textu ve vietnamštině a angličtině (čtečka čte jen tyto dva jazyky), jinak zůstane seznam jako dřív. |
| `7377284` | Odkazy na cleedek.com nesou `utm_source`. Uživatel nic nepozná, do karty nepatří. |

Ostatní commity (promo video) jsou mimo rozšíření.

## Rozhodnutí: číslo verze

Karta "Co je nového" se podle `lib/whats-new.js` ukáže **jen při změně prvního nebo druhého čísla**. Takže:

- **1.3.0** (doporučuju): karta se ukáže, v kódu stačí přidat záznam. Nic dalšího se nemění.
- **1.2.1**: karta se **neukáže** (bere se jako oprava chyb). Šlo by to jen se změnou logiky karty, což nedoporučuju kvůli malé změně.

## Karta "Co je nového", varianta A (3 body, konkrétní)

EN (to jde do `lib/whats-new.js`):
1. `"On picture" now finds light text on dark buttons.`
2. `Big headings in screenshots come out the right size.`
3. `"On picture" works with a local model too.`

CS:
1. "V obrázku" teď najde i světlý text na tmavých tlačítkách.
2. Velké nadpisy na screenshotech mají správnou velikost.
3. "V obrázku" funguje i s místním modelem.

## Karta "Co je nového", varianta B (2 body, stručně)

EN:
1. `"On picture" reads more: light text on dark buttons, big headings at the right size.`
2. `"On picture" now works offline with a local model.`

CS:
1. "V obrázku" přečte víc: světlý text na tmavých tlačítkách i velké nadpisy ve správné velikosti.
2. "V obrázku" teď funguje offline s místním modelem.

Pozn.: bod o místním modelu se týká jen malé části lidí (kdo má Ollamu nebo LM Studio). Kdybys chtěl kartu jen pro většinu, stačí z varianty A body 1 a 2.

## Popisky a screenshoty ve Store

- **Popis (43 jazyků): beze změny.** Žádná nová funkce, nic z popisu neplatí jinak. Místní model už popis zmiňuje.
- **Screenshoty: beze změny.** Rozhraní se nezměnilo.
- **Oprávnění v manifestu: beze změny**, takže Chrome nebude po aktualizaci žádat nové svolení.
- **Privacy / Data usage: beze změny.** Nic nového se neodesílá (`utm_source` je pevný štítek v odkazu, stejný pro všechny).

## Checklist k vydání

1. Vybrat variantu karty (A nebo B) a verzi (1.3.0 / 1.2.1).
2. `manifest.json`: `"version": "1.3.0"`.
3. `lib/whats-new.js`: nahoru záznam `{ version: '1.3', items: [...] }`.
4. Přeložit body karty do všech 41 souborů `lib/ui/*.json`.
5. Vyzkoušet kartu: nainstalovat 1.2.0, přepnout na novou složku, otevřít popup.
6. Commit, pak zip (příkaz v `store/LISTING.md`, jen s `1.3.0` v názvu souboru) a kontrola obsahu zipu.
7. Developer Dashboard: Package, nahrát zip, Submit for review (to klikáš ty).
8. Changelog na cleedek.com (skill `project-changelog`), CS + EN.
