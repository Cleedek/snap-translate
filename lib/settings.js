// Shared by the popup and the background worker: the languages on offer and
// the saved settings (chrome.storage.local, so API keys never leave this device).

// What Quick can read (offscreen.js): Vietnamese, and Arabic and Persian in part, with the language data in
// vendor/tesseract/lang, the rest with the models in vendor/paddleocr. Not Hebrew, Amharic, Bengali, Gujarati, Kannada or Malayalam.
const SNAP_QUICK_READS = ['vi', 'cs', 'en', 'sk', 'de', 'fr', 'es', 'it', 'pt', 'pl', 'hu', 'uk', 'ru', 'bg', 'sr', 'sl', 'lt', 'lv', 'et', 'ca',
  'nl', 'sv', 'da', 'no', 'fi', 'tr', 'ro', 'hr', 'zh-CN', 'zh-TW', 'ja', 'ko', 'id', 'ms', 'tl', 'el', 'th', 'hi', 'mr', 'ta', 'te', 'ar', 'fa'];

// Taken from Subtitle Overlay: the same 50 languages (Mongolian, which it only translates into, left out) (Google Translate's codes),
// in the same order, with the same flags. [code, English name, font subset, sample]
const SNAP_LANGUAGES = [
  ['vi', 'Vietnamese', 'v', 'ư ế ộ'], ['cs', 'Czech', 'e', 'č ř ž'], ['en', 'English', '', 'Aa'],
  ['sk', 'Slovak', 'e', 'ľ ť ô'], ['de', 'German', '', 'ä ö ß'], ['fr', 'French', '', 'é ç œ'],
  ['es', 'Spanish', '', 'ñ á ¿'], ['it', 'Italian', '', 'à è ò'], ['pt', 'Portuguese', '', 'ã ç õ'],
  ['pl', 'Polish', 'e', 'ą ł ż'], ['hu', 'Hungarian', 'e', 'ő ű á'], ['uk', 'Ukrainian', 'c', 'ї є ґ'],
  ['ru', 'Russian', 'c', 'ж щ ы'], ['bg', 'Bulgarian', 'c', 'ъ щ ю'], ['sr', 'Serbian', 'c', 'ђ љ ћ'],
  ['sl', 'Slovenian', 'e', 'č š ž'], ['lt', 'Lithuanian', 'e', 'ą ė ų'], ['lv', 'Latvian', 'e', 'ā ē ņ'], ['et', 'Estonian', 'e', 'õ ä ü'], ['ca', 'Catalan', '', 'à ç l·l'], ['nl', 'Dutch', '', 'é ë ü'], ['sv', 'Swedish', '', 'å ä ö'],
  ['da', 'Danish', '', 'æ ø å'], ['no', 'Norwegian', '', 'æ ø å'], ['fi', 'Finnish', '', 'ä ö å'],
  ['el', 'Greek', 'g', 'α β γ'], ['tr', 'Turkish', 'e', 'ğ ş ı'], ['ro', 'Romanian', 'e', 'ș ț ă'],
  ['hr', 'Croatian', 'e', 'č ć đ'], ['zh-CN', 'Chinese (Simplified)', 'S', '中文'], ['zh-TW', 'Chinese (Traditional)', 'T', '中文'],
  ['ja', 'Japanese', 'j', 'あ ア 字'], ['ko', 'Korean', 'k', '한 국'], ['th', 'Thai', 't', 'ภ า ษ'],
  ['id', 'Indonesian', '', 'Aa'], ['ms', 'Malay', '', 'Aa'], ['tl', 'Filipino', '', 'Ñ ñ'],
  ['hi', 'Hindi', 'd', 'हि दी'], ['bn', 'Bengali', 'b', 'বা ং লা'], ['ar', 'Arabic', 'a', 'ع ر ب'],
  ['fa', 'Persian', 'a', 'ف ا ر'], ['he', 'Hebrew', 'h', 'ע ב ר'],
  ['mr', 'Marathi', 'd', 'म रा ठी'], ['gu', 'Gujarati', 'u', 'ગુ જ રા'], ['ta', 'Tamil', 'l', 'த மி ழ்'],
  ['te', 'Telugu', 'q', 'తె లు గు'], ['kn', 'Kannada', 'n', 'ಕ ನ್ನ ಡ'], ['ml', 'Malayalam', 'm', 'മ ല യാ'],
  ['sw', 'Swahili', '', 'Aa'], ['am', 'Amharic', 'y', 'አ ማ ር'],
];

const SNAP_DEFAULTS = {
  target: '',
  provider: 'quick', // quick | gemini | claude | local | other
  // A whole page with an AI translator: Google Translate's quick draft first, in a moment, then
  // the AI improves it paragraph by paragraph (overlay.js translatePage).
  draft: true,
  gemini: { key: '', model: '' },
  claude: { key: '', model: '' },
  local: { url: 'http://localhost:11434', model: '' },
  other: { url: 'https://openrouter.ai/api/v1', key: '', model: '' },
};

// In the browser's language when it knows it ("vietnamština" in Czech), else English.
function snapLangName(code, inLang = 'en') {
  try {
    // Chinese by script (simplified/traditional), not by country. Google's "tl" is Filipino.
    const name = new Intl.DisplayNames([inLang], { type: 'language' }).of({ 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant', tl: 'fil' }[code] || code);
    if (name && name !== code) return name;
  } catch (e) { /* unknown code */ }
  return (SNAP_LANGUAGES.find((l) => l[0] === code) || [code, code])[1];
}

// A flag for a language code, to tell languages apart at a glance. A flag is a
// country, not a language, so this picks the country most people link with it
// (English = UK, Portuguese = Portugal). A region in the code wins: pt-BR = Brazil.
const SNAP_FLAG_COUNTRY = {
  vi: 'VN', cs: 'CZ', en: 'GB', sk: 'SK', de: 'DE', fr: 'FR', es: 'ES', it: 'IT', pt: 'PT', pl: 'PL',
  hu: 'HU', uk: 'UA', ru: 'RU', bg: 'BG', sr: 'RS', mn: 'MN', sl: 'SI', lt: 'LT', lv: 'LV', et: 'EE', ca: 'AD', nl: 'NL', sv: 'SE', da: 'DK', no: 'NO', nb: 'NO', fi: 'FI', el: 'GR',
  tr: 'TR', ro: 'RO', hr: 'HR', zh: 'CN', 'zh-tw': 'TW', 'zh-hant': 'TW', ja: 'JP', ko: 'KR', th: 'TH',
  id: 'ID', ms: 'MY', tl: 'PH', fil: 'PH', hi: 'IN', bn: 'BD', ar: 'SA', fa: 'IR', he: 'IL', iw: 'IL',
  mr: 'IN', gu: 'IN', ta: 'IN', te: 'IN', kn: 'IN', ml: 'IN', sw: 'TZ', am: 'ET',
  mar: 'IN', guj: 'IN', tam: 'IN', tel: 'IN', kan: 'IN', mal: 'IN', swa: 'TZ', swh: 'TZ', amh: 'ET',
  cz: 'CZ', cze: 'CZ', ces: 'CZ', slk: 'SK', slo: 'SK', eng: 'GB', vie: 'VN', deu: 'DE', ger: 'DE',
  ben: 'BD', per: 'IR', fas: 'IR', fra: 'FR', fre: 'FR', spa: 'ES', pol: 'PL', hun: 'HU', ita: 'IT', rus: 'RU', ukr: 'UA', bul: 'BG',
  srp: 'RS', mon: 'MN', slv: 'SI', lit: 'LT', lav: 'LV', est: 'EE', cat: 'AD', heb: 'IL',
};
function snapFlag(code) {
  const c = String(code || '').toLowerCase();
  const region = /^[a-z]{2,3}[-_]([a-z]{2})$/.exec(c);
  const cc = SNAP_FLAG_COUNTRY[c] || (region && region[1] !== 'cn' ? region[1].toUpperCase() : SNAP_FLAG_COUNTRY[c.split(/[-_]/)[0]]);
  return cc ? String.fromCodePoint(...[...cc].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : '';
}

// A browser language code ("de-AT", "nb", "zh-HK") -> one of ours, or '' when we don't offer it.
function snapMatchLang(code) {
  const c = String(code || '').toLowerCase();
  if (c.startsWith('zh')) return /tw|hk|mo|hant/.test(c) ? 'zh-TW' : 'zh-CN';
  const base = c.split(/[-_]/)[0];
  const known = { nb: 'no', nn: 'no', fil: 'tl', iw: 'he' }[base] || base;
  return SNAP_LANGUAGES.some((l) => l[0] === known) ? known : '';
}

// The browser's own language, if we offer it; English otherwise.
function snapDefaultTarget() {
  return snapMatchLang(chrome.i18n.getUILanguage()) || 'en';
}

// Languages to suggest as the target: only ones the person set up in Chrome themselves, never a
// guess. The browser's language first, then "Preferred languages" from Chrome's settings, in their
// order. [{ code, from: 'browser' | 'chrome' }], usually 1 to 3 of them.
async function snapSuggestedTargets() {
  const out = [];
  const add = (code, from) => { if (code && !out.some((x) => x.code === code)) out.push({ code, from }); };
  add(snapMatchLang(chrome.i18n.getUILanguage()), 'browser');
  const accept = await chrome.i18n.getAcceptLanguages().catch(() => []);
  for (const a of accept) add(snapMatchLang(a), 'chrome');
  if (!out.length) add('en', 'chrome');
  return out;
}

// New installs are asked which language to translate into: on the welcome page, or else on the
// first translations (overlay.js). "targetAsk" holds how many more times the result card may ask;
// it is set on install only, so people who had the extension before are never asked.
const SNAP_TARGET_ASKS = 3;
function snapTargetChosen() {
  return chrome.storage.local.remove('targetAsk');
}

async function snapLoadSettings() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  const s = { ...SNAP_DEFAULTS, ...settings };
  for (const p of ['gemini', 'claude', 'local', 'other']) s[p] = { ...SNAP_DEFAULTS[p], ...settings[p] };
  if (!SNAP_LANGUAGES.some((l) => l[0] === s.target)) s.target = snapDefaultTarget();
  return s;
}

function snapSaveSettings(s) {
  return chrome.storage.local.set({ settings: s });
}
