# Snap Translate

A Chrome extension (also Edge, Brave, Arc) that translates the text in pictures right where they are on the page, or the whole page in one go. No more screenshot, save, upload to an AI, read, come back.

Plain JavaScript, no build step, no dependencies.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/cleedek)

## Use it

- **Right-click a picture → Translate picture.**
- **Or drag over any part of the page:** press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd> (<kbd>⌥</kbd><kbd>⇧</kbd><kbd>T</kbd> on a Mac), right-click → *Translate an area…*, or use the button in the popup. This also works on video frames, backgrounds and canvases.
- **Translate the whole page:** *Translate this page* in the popup or in the right-click menu. The page's own text is replaced in place, so the layout, links and styles stay; what's on screen goes first, and text the page adds later is translated as it appears. A bar at the bottom shows the progress and switches back with *Show original*. With an AI translator, Google Translate drafts the page in a moment and the AI then improves it (turn off *Quick draft first* to wait for the AI alone).

Real text inside the area (buttons, headings, paragraphs) is translated as text right in the page, not painted over. In pictures, *On picture* (the default) wipes the original text from the picture and sets the translation in its place, with the colour, size, weight and alignment measured from the picture, so it reads as if made in that language. This all happens on your computer and adds no cost. A translation that can't fit gets a small bubble instead. *List* shows the translations in a card. Click a line to copy it.

The interface is available in all 50 languages you can translate into, including Czech, English and Vietnamese. The texts are in `lib/ui/<code>.json`, with English as the key.

## Translators

| Choice | Cost | Notes |
| --- | --- | --- |
| Quick (default) | Free, no key | Reads text in 43 languages on your computer (PP-OCR, and Tesseract.js for Vietnamese, Arabic and Persian), then Google Translate's free web endpoint translates it. Best on clean text; weak on memes, handwriting and stylised fonts. |
| Gemini | Free key from Google AI Studio, with daily limits | On the free tier Google may use what you send to improve its models. |
| Claude | Paid per use from API credits | Needs a Claude Console API key. A Claude Pro or Max subscription doesn't cover API use. |
| Local | Free, offline | Ollama or LM Studio with a vision model. |
| Other API | Depends | Any OpenAI-compatible API, for example OpenRouter. |

## Privacy: what leaves your browser

Nothing, until you ask for a translation.

- **Pictures:** with Quick the picture stays on your computer and only the text found in it goes to `translate.googleapis.com`. With an AI translator, a screenshot of only the area you chose goes to that provider, with your API key.
- **Real text on the page** (inside the area you chose, or the whole page when you use *Translate this page*) goes as text to the translator you chose. With an AI translator and *Quick draft first* on, a whole page also goes to `translate.googleapis.com` for the quick draft. Translated text is kept only while the page is open, never saved.
- **Settings and keys** are stored in `chrome.storage.local` on this device. No analytics, no accounts.
- **"Where did you find Snap Translate?"** on the last screen of the welcome page is optional. Only the option you pick and your note are sent, and only when you press Send.
- **After removal:** Chrome opens a short "why did you leave?" page. It can offer the names of the last three websites (domain only, at most a week old, never from private windows) where you translated a picture, plus the translator you used and how many pictures you translated. That list is kept on your device and nothing is sent until you press Send.

The page script is added only to the tab where you start a translation (`activeTab`), never to every site.

## Install while developing

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose this folder.
3. Pin the extension and try it: Quick works straight away. For better reading of tricky pictures, add a Gemini key in the popup.

## Third-party code

`vendor/tesseract/` holds [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0 and its engine and Vietnamese and English language data, from npm, and Arabic and Persian data from [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast), under the Apache 2.0 licence. See `vendor/tesseract/VERSIONS.txt`.

`vendor/paddleocr/` holds the small [PP-OCRv6](https://huggingface.co/PaddlePaddle/PP-OCRv6_small_rec_onnx) text models and the PP-OCRv5 ones for Korean, Cyrillic, Arabic, Greek, Thai, Devanagari, Tamil and Telugu (Apache 2.0) and `vendor/onnxruntime/` the [ONNX Runtime](https://github.com/microsoft/onnxruntime) that runs them on the graphics chip (MIT), both unmodified. PP-OCRv6 finds and reads the lines; it has no letters for most Vietnamese tones, so Tesseract reads the Vietnamese lines it found. The other models start only when a picture has lines PP-OCRv6 can't read, and Tesseract adds the numbers the Arabic one leaves out.

## License

[GNU General Public License v3.0](LICENSE). You may use, study, change and share this code; if you publish a changed version, it has to stay open under the same license. The bundled Tesseract.js and PP-OCR files keep their own Apache 2.0 licence, and ONNX Runtime its MIT licence.
