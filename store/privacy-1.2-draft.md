# Zásady ochrany soukromí: návrh změn pro Snap Translate 1.2.0

Pro stránku https://cleedek.com/snap-translate/privacy (zdroj: `~/cleedek-portfolio/src/pages/[...lang]/snap-translate/privacy.astro`). Web jsem neupravoval, tohle je jen návrh textu. Napsáno 6. 12. 2026 podle kódu: `overlay.js` (překlad celé stránky a skutečného textu v oblasti), `background.js` (`translateTexts`, `setupGoodbye`), `lib/goodbye.js` a `~/extension-feedback/src/bye.js` (co stránka po odinstalaci skutečně odešle).

Co se mění oproti verzi z 28. 11. 2026:

1. Nově odchází **text stránky** (ne jen text z obrázku nebo snímek oblasti).
2. S AI překladačem a zapnutým "Quick draft first" jde text celé stránky **i do Google Translate**.
3. Rozšíření si v zařízení pamatuje **poslední 3 weby**, kde se překládal obrázek, a údaj o používání; stránka po odinstalaci je může odeslat, jen když člověk stiskne Odeslat. Dnešní zásady o tom mlčí.
4. Datum instalace a počet "kolikrát se ještě zeptat na jazyk" (uvítací stránka) se ukládají v zařízení.

Datum "Poslední aktualizace" změnit na den, kdy to dáš online.

---

## English

**Summary** (replace the 3rd and 4th sentence, from "With the default Quick translator…" to "…goes to that provider."):

> With the default Quick translator, a picture stays on your computer and only the text found in it goes to Google Translate. With an AI translator you choose yourself, a screenshot of only the area you picked goes to that provider. When you translate real text on a page (inside an area you picked, or the whole page with "Translate this page"), that text goes to the translator you chose; with an AI translator and "Quick draft first" on, a whole page also goes to Google Translate for a quick first draft.

**What stays in your browser**, add two items:

> - The date you installed the extension and, for a short while after installing, how many more times to ask which language to translate into (the welcome page asks first). Whether a whole page gets a quick Google Translate draft first ("Quick draft first").
> - The names of the last three websites where you translated a picture (only the site's name, like example.com, never the page address, at most a week old, never from a private window). They are kept only so the page shown after you remove the extension can offer them as one-click answers; see below. Translated page text is kept only while that page is open and is never saved.

**Network requests the extension makes**, add as a new item right after the Quick item:

> - Translating real text on a page: when you translate the whole page ("Translate this page") or an area that contains real page text (buttons, headings, paragraphs), that text is sent as text to the translator you chose, the same way as text from a picture: to Google Translate with Quick, or to the AI provider you chose with your API key. With an AI translator and "Quick draft first" on (the default), the text of a whole page is also sent to Google Translate (translate.googleapis.com), so a first draft shows in a moment while the AI improves it. Turn "Quick draft first" off in the popup to send it only to the AI provider. The page address is not sent.

**The item about removing the extension**, add after "…so the page opens in your language.":

> After "#" the address also carries the last websites where you translated a picture and a short usage note (the translator you used, how many pictures you translated, and when you installed). The browser does not send this part of the address to the server; the page reads it itself. Nothing from it is sent unless you press Send: the usage note goes with your answer, and a website only if you pick the reason that the extension doesn't work on a site and choose that website from the list.

---

## Česky

**Shrnutí** (nahradit 3. a 4. větu, od "S výchozím překladačem Rychlý…" po "…k tomu poskytovateli."):

> S výchozím překladačem Rychlý zůstává obrázek ve tvém počítači a do Google Translate jde jen text, který se v něm našel. S AI překladačem, který si sám zvolíš, jde snímek jen té oblasti, kterou jsi vybral, k tomu poskytovateli. Když překládáš skutečný text stránky (v oblasti, kterou vybereš, nebo celou stránku přes "Přeložit tuto stránku"), jde ten text zvolenému překladači; s AI překladačem a zapnutým "Nejdřív rychlý koncept" jde celá stránka i do Google Translate kvůli rychlému prvnímu konceptu.

**Co zůstává ve tvém prohlížeči**, přidat dvě položky:

> - Datum instalace rozšíření a krátce po instalaci také to, kolikrát se ještě zeptat, do jakého jazyka překládat (nejdřív se ptá uvítací stránka). Jestli celá stránka dostane nejdřív rychlý koncept z Google Translate ("Nejdřív rychlý koncept").
> - Názvy posledních tří webů, kde jsi překládal obrázek (jen název webu, třeba example.com, nikdy adresa stránky, nejvýš týden staré, nikdy z anonymního okna). Uchovávají se jen proto, aby je stránka po odebrání rozšíření mohla nabídnout jako odpověď na jedno kliknutí; viz níže. Přeložený text stránky se drží jen, dokud je ta stránka otevřená, a nikam se neukládá.

**Síťové požadavky, které rozšíření posílá**, přidat jako novou položku hned za Rychlý:

> - Překlad skutečného textu stránky: když překládáš celou stránku ("Přeložit tuto stránku") nebo oblast, ve které je skutečný text stránky (tlačítka, nadpisy, odstavce), pošle se ten text jako text zvolenému překladači, stejně jako text z obrázku: s Rychlým do Google Translate, s AI překladačem tomu poskytovateli, kterého jsi zvolil, s tvým API klíčem. S AI překladačem a zapnutým "Nejdřív rychlý koncept" (výchozí stav) se text celé stránky pošle i do Google Translate (translate.googleapis.com), aby se hned ukázal první koncept, zatímco ho AI vylepšuje. Když "Nejdřív rychlý koncept" v popupu vypneš, jde text jen poskytovateli AI. Adresa stránky se neposílá.

**Položka o odebrání rozšíření**, přidat za "…aby se stránka otevřela v tvém jazyce.":

> Za znakem "#" adresa nese i poslední weby, kde jsi překládal obrázek, a krátký údaj o používání (zvolený překladač, počet přeložených obrázků a kdy jsi rozšíření nainstaloval). Tuhle část adresy prohlížeč na server neposílá, stránka si ji přečte sama. Nic z toho se neodešle, dokud nestiskneš Odeslat: údaj o používání jde s tvou odpovědí a web jen tehdy, když vybereš důvod, že rozšíření na nějakém webu nefunguje, a ten web zvolíš ze seznamu.

---

## Poznámky pro Filipa

- Popisky v uvozovkách odpovídají rozšíření: "Translate this page", "Quick draft first" (`lib/ui/cs.json`: "Přeložit tuto stránku", "Nejdřív rychlý koncept").
- Věta ve Shrnutí "Snap Translate neshromažďuje žádné osobní údaje" platí dál jen s výhradou, že weby a údaj o používání se odešlou až po stisku Odeslat. Stejně jako u "Problém nebo nápad?". Kdybys chtěl být úplně opatrný, můžeš ji změnit na "Snap Translate nesbírá osobní údaje na pozadí, neprodává je ani je s nikým nesdílí."
- Obchod porovnává zásady s formulářem Privacy practices (`store/LISTING.md`). Pokud tam zaškrtneš Web history, mají tyhle odstavce o webech zůstat.
