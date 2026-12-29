// "What's new": a card shown after an update has really been installed.
//
// When releasing a version with news: raise "version" in manifest.json (any of the three numbers) and
// add an entry with that version at the top of the list, with 2 to 4 short highlights in English, plus
// their translations in lib/ui. A version without an entry shows no card of its own. New installs never
// see the card. Example:
//   { version: '1.1', items: ['Add a shadow after trimming.', 'Trim pictures as they download.'] },
const WHATS_NEW = [
  { version: '1.3.3', items: [
    'Quick now reads text in 43 languages, for example Korean, Russian, Arabic, Hindi, Thai and Greek too.',
  ] },
  { version: '1.3.2', items: [
    'Quick now reads text in 30 languages, and reads faster.',
    '8 more languages: Telugu, Tamil, Marathi, Swahili, Malayalam, Kannada, Gujarati and Amharic.',
  ] },
  { version: '1.3', items: [
    '"On picture" now finds light text on dark buttons.',
    'Big headings in screenshots come out the right size.',
    '"On picture" works with a local model too.',
  ] },
  { version: '1.2', items: [
    'Translate a whole page: the text changes right in the page.',
    'With an AI translator, a quick Google draft comes first and the AI improves it.',
    '"On picture" translates real page text right in the page.',
  ] },
  { version: '1.1', items: [
    'The original text is wiped and the translation set in its place.',
    'The interface comes in 31 languages, plus a light look.',
    'Translation bubbles no longer overlap.',
  ] },
];

const versionParts = (v) => String(v).split('.').map(Number);
function versionIsNewer(a, b) {
  const [x, y] = [versionParts(a), versionParts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

// Background worker: note which version the person came from. If they skip the card and another
// update arrives, the first version is kept, so they see everything they missed.
function rememberUpdate({ reason, previousVersion }) {
  if (reason !== 'update' || !previousVersion) return;
  if (!versionIsNewer(chrome.runtime.getManifest().version, previousVersion)) return;
  chrome.storage.local.get('whatsNewFrom').then(({ whatsNewFrom }) => {
    if (!whatsNewFrom) chrome.storage.local.set({ whatsNewFrom: previousVersion });
  });
}

// Popup: the card while it's unread, then a quiet link in the footer. Returns whether the card shows.
async function setupWhatsNew({ slug, i18n }) {
  const $ = (id) => document.getElementById(id);
  const t = i18n.t;
  const current = chrome.runtime.getManifest().version;
  // utm_source: the same fixed label for everyone, so the website's stats can tell a visit came from here.
  const url = `https://cleedek.com/${i18n.lang === 'cs' ? 'cs/' : ''}work/${slug}?utm_source=${slug}.changelog#changelog`;
  $('newsMore').href = url;
  $('newsLink').href = url;

  const showLink = () => {
    // The newest news up to this version, so a release without an entry keeps the link.
    const entry = WHATS_NEW.find((n) => !versionIsNewer(n.version, current));
    if (!entry) return;
    $('newsLinkText').textContent = t("What's new in version {version}", { version: entry.version });
    $('newsLink').hidden = false;
  };

  const { whatsNewFrom: from } = await chrome.storage.local.get('whatsNewFrom').catch(() => ({}));
  const unread = from ? WHATS_NEW.filter((n) => versionIsNewer(n.version, from) && !versionIsNewer(n.version, current)) : [];
  if (!unread.length) {
    if (from) chrome.storage.local.remove('whatsNewFrom').catch(() => {});
    showLink();
    return false;
  }

  $('newsVersion').textContent = t('in version {version}', { version: unread[0].version });
  $('newsList').replaceChildren(...unread.flatMap((n) => n.items).slice(0, 4).map((text) => {
    const li = document.createElement('li');
    li.textContent = t(text);
    return li;
  }));
  $('whatsNew').hidden = false;
  document.body.classList.add('has-news');
  $('newsClose').addEventListener('click', () => {
    $('whatsNew').hidden = true;
    document.body.classList.remove('has-news');
    chrome.storage.local.remove('whatsNewFrom').catch(() => {});
    showLink();
  });
  return true;
}
