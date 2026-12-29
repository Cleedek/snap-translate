# Rychlý čte další písma: výsledky (30. 12. 2026, pro verzi 1.3.3)

Rychlý nově čte **43 jazyků** (dřív 30). Přibyly korejština, ruština, ukrajinština, bulharština, srbština, arabština, perština, řečtina, thajština, hindština, maráthština, tamilština a telugština.

## Jak se testovalo

765 vlastních obrázků po osmi řádcích v několika písmech a velikostech: bílá stránka, bílý text na fotce, tmavé rozhraní, nakloněný text s obrysem, drobný text, samostatné tlačítko a nadpis. "Těžké" jsou drobné, rozmazané a málo kontrastní. K tomu 43 fotek a tapet bez textu. Četlo je celé rozšíření ve skutečném Chromu bez okna, stará a nová verze stejně. Číslo je podíl správně přečtených písmen. Jsou to vyrobené obrázky, ne fotky od lidí.

## Nové jazyky

| Jazyk | Před | Po | Těžké před | Těžké po | Čas na obrázek |
|---|---|---|---|---|---|
| Korejština | 5,7 % | 99,5 % | 15,9 % | 95,8 % | 140 ms |
| Ruština | 0 % | 99,4 % | 0,5 % | 89,5 % | 148 ms |
| Ukrajinština | 0 % | 99,8 % | 0 % | 90,9 % | neměřeno zvlášť |
| Bulharština | 0 % | 99,9 % | 0 % | 91,2 % | neměřeno zvlášť |
| Srbština (azbuka) | 0 % | 99,7 % | 0 % | 90,7 % | neměřeno zvlášť |
| Arabština | 0 % | 95,5 % | 0,4 % | 68,4 % | 269 ms |
| Perština | 0 % | 97,0 % | 0 % | 76,8 % | 190 ms |
| Řečtina | 39,0 % (bez přízvuků) | 100 / 98,8 % | 33,5 % | 92,7 / 90,3 % | 133 ms |
| Thajština | 2,6 % | 98,0 / 95,2 % | 2,8 % | 81,7 / 75,3 % | 120 ms |
| Hindština | 2,1 % | 95,5 / 97,6 % | 1,8 % | 78,7 / 89,2 % | 115 ms |
| Maráthština | 2,1 % | 95,5 / 95,9 % | 2,3 % | 85,0 / 63,2 % | jako hindština |
| Tamilština | 0,5 % | 99,4 / 99,6 % | 2,4 % | 91,0 / 82,6 % | 127 ms |
| Telugština | 0,8 % | 97,0 / 97,7 % | 2,3 % | 91,3 / 85,4 % | 114 ms |

Dvě čísla u posledních šesti jsou dvě různé sady vět. Druhou jsem přidal, aby se pravidla neladila jen na první.

Smíšené: korejština s angličtinou 76,6 → 100 %, s čínštinou a japonštinou 81,8 → 100 %, ruština s angličtinou 36,7 → 91,7 %, arabština s angličtinou 28,2 → 97,4 %. Arabština s latinkou, daty a cenami 88,9 % (starou verzí neměřeno).

První obrázek v novém písmu trvá jednou navíc asi 0,3 až 0,9 s, než se model spustí.

## Dosavadní jazyky: beze změny

| | Před | Po |
|---|---|---|
| Všech 30 jazyků, běžné i těžké obrázky | | stejné procento v každém řádku |
| Angličtina / čeština / němčina | 100 / 99,6 / 100 % | 100 / 99,6 / 100 % |
| Vietnamština / japonština / čínština (zjedn.) | 97,9 / 99,5 / 100 % | 97,9 / 99,5 / 100 % |
| Průměrný čas (7 jazyků, 42 obrázků) | 91 ms | 88 ms |

Ze 407 srovnaných obrázků je 402 výsledků úplně totožných, 4 mají stejný text s nepatrně jiným místem a 1 obrázek byl mezitím vyroben znovu. Falešná hláška o nečitelném textu nebyla ani jedna.

## Hláška o písmu, které Rychlý neumí

"Zdá se, že je tu text, který Rychlý neumí přečíst. AI překladač přečte téměř jakýkoli jazyk." s tlačítkem Otevřít nastavení. Ve všech jazycích rozhraní.

- Hebrejština, bengálština, gudžarátština, kannadština, malajálamština: 16 z 16 obrázků. Amharština 8 z 8.
- Kannadštinu četl telugský model a gudžarátštinu s bengálštinou hindský, sebejistě a nesmyslně. Přidal jsem kontrolu, která to pozná. Cena: jeden z 8 krátkých hindských a jeden z 8 telugských obrázků dostal hlášku místo překladu.
- Takový obrázek trvá asi 0,2 s, první jednou 0,8 s (bez grafického čipu 0,5 a 1 s), protože se zkusí všechny modely.
- Fotky bez textu: 0 ze 7 fotek, ale 4 z 36 abstraktních tapet hlášku dostaly omylem. Proto zní "zdá se".

## Barva překladu na fotkách

Na fotce se světlou i tmavou plochou vycházel překlad někdy tmavý na tmavém. Barva písmen se teď hledá jako ta, které je v řádku víc než kolem něj. Na 981 čitelných řádcích ve čtyřech barvách přes 43 fotek a tapet: špatná barva dřív 163krát, teď 69krát. Na jednobarevném pozadí se nezměnilo nic (1204 z 1204). Velikost písma zůstala stejná.

## Co se porovnávalo

| Písmo | PaddleOCR | Tesseract | Vybráno |
|---|---|---|---|
| Korejština | 99,4 % | 92,4 % | PaddleOCR, 13,4 MB |
| Ruština | 99,3 % (východoslovanský model 99,0 %) | 95,2 % | PaddleOCR cyrillic, 8,0 MB |
| Srbština | 99,8 % (východoslovanský 95,5 %, chybí mu srbská písmena) | 96,7 % | stejný model |
| Arabština | 81,6 % | 83,9 % | oba dohromady, 8,7 MB |
| Perština | 83,8 % | 89,3 % | oba dohromady, dalších 0,3 MB |
| Řečtina, thajština, hindština s maráthštinou, tamilština, telugština | 95,8 až 100 % | neměřeno | PaddleOCR, každé písmo 7,8 až 7,9 MB |

Vše je z oficiálních zdrojů PaddlePaddle a tesseract-ocr, připnuté na verzi, licence Apache 2.0 (`VERSIONS.txt`). Nic se nestahuje z internetu. Balíček naroste ze 40,0 na 100,3 MB (bez posledních pěti písem by to bylo 64,1 MB); Chrome Web Store dovoluje 2 GB (https://developer.chrome.com/docs/webstore/publish).

Písmo se pozná až podle řádků, kterými si hlavní model není jistý. Obrázek v dosavadním jazyce nový model vůbec nespustí.

## Známé slabiny

- Arabština na fotce a v drobném textu: občas vypadne nebo se splete písmeno, někdy i číslo (jednou "25" jako "5 ٤").
- Krátký ruský nápis jen z velkých písmen, která vypadají jako latinka ("РЕСТОРАН"): 22 %.
- Řádek, kde je většina latinkou a jen pár slov thajsky nebo hindsky, se přečte neúplně, když na obrázku není jiný řádek čistě v tom písmu.
- V thajštině, tamilštině a telugštině se řádky pod sebou občas spojí do jedné věty, protože písmo nemá velká písmena.
- Telugské znaménko, které se dotýká tlačítka, po sobě nechá drobnou šmouhu.
- Srbština v latince se nově ani dřív zvlášť neměřila, čte ji hlavní model.

## Co chybí

Hebrejština, bengálština, gudžarátština, kannadština, malajálamština a amharština: oficiální model PaddleOCR 5 jsem pro ně nenašel. Dostanou hlášku o AI překladači.

## Co změnit při vydání 1.3.3

1. **Nejdřív nasadit** cestu `/found` na serveru zpětné vazby (otázka na uvítací stránce).
2. **Popisy v obchodě**, všech 51 souborů `store/descriptions/*.txt`: řádek o Rychlém říká "30 jazyků" (arabsky slovem), má být 43.
3. **Obrázky v obchodě**: počet ani seznam jazyků Rychlého v nich není, nic se měnit nemusí. Ověřeno v textech a zdrojích, ne prohlížením všech hotových obrázků.
4. **Web a server zpětné vazby**: pokud mají seznam jazyků Rychlého, přidat ko, ru, uk, bg, sr, ar, fa, el, th, hi, mr, ta, te.
5. **Karta Co je nového** má položku 1.3.3 a ukáže se po změně čísla verze. Vylepšení "Na obrázku" v ní zatím není.

Skripty testu jsou v `store/quick-scripts-tests/`. Cesty v nich míří do dočasné složky a testovací fotky přiložené nejsou.
