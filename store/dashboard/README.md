# Filling the Chrome Web Store Developer Dashboard from Arc

The Dashboard can't be driven by extensions or the app's built-in browser, but Arc runs JavaScript sent by AppleScript (no setting needed). Open the item in Arc, keep that tab active, then:

- `./arc.sh file.js` runs a JS file in Arc's active tab and prints the result (async code returns `{}`, so keep steps synchronous).
- `python3 fill.py <code> [text-file]` switches Store listing language (codes as in the Dashboard: `zh-CN`, `pt-BR`, …) and puts the file's text in Description.
- `python3 mkupload.py <png> '<container selector>' out.js` makes a JS file that drops an image into a screenshot slot. Global screenshots: `[data-image-upload-type="4"][data-is-global="true"]`; the current language's own: `[data-image-upload-type="4"]:not([data-is-global])`. Max 5 per slot, so remove one first (its "Remove image" button, then the dialog's "Remove" via `dlgbtn.js`), then reorder with `moveleft.js`.
- `save.js` clicks Save draft. Submit for review stays a human click.

Since December 2026 the browser is Cra: `arc.sh` works through the `cra` command, with `CRA_TAB` set to the id of a Dashboard tab with Snap Translate's Store listing (`cra --json tabs_search query=devconsole`). `desc.py` and `shots.py` belong to Snap Translate only and refuse to write in another item, or while a version is pending review. For a release, one after another:

- Upload the package first and save: the new languages appear in the list only after that.
- `python3 desc.py fill` puts in every description that differs. Then `save.js`. `python3 desc.py check` only compares.
- `python3 shots.py te ta ...` replaces all 5 screenshots of a language and saves, about 75 s each. `python3 shots.py --from 5 cs de ...` replaces only the fifth. English has no set of its own: use `GLOBAL`.
- `python3 shots.py check TILES GLOBAL cs te ...` compares the images with the files, pixel by pixel. The store re-saves each PNG, so comparing bytes always says different.
