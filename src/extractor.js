// Diese Funktion wird per chrome.scripting in die mobile.de-Seite injiziert.
// Sie muss vollständig in sich geschlossen sein (keine externen Variablen).
function extractListing() {
  const clean = (s) => (s || '')
    .replace(/ /g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const txt = (el) => clean(el ? el.innerText : '');
  const NOISE = /^(mehr anzeigen|weniger anzeigen|alle anzeigen|mehr|weniger|anrufen|nachricht schreiben|e-mail schreiben|nachricht senden|telefonnummer anzeigen|merken|teilen|parken)$/i;
  const dropNoise = (s) => s.split('\n').filter((l) => !NOISE.test(l.trim())).join('\n').trim();

  const main = document.querySelector('main') || document.body;

  // --- Strukturierte Daten (JSON-LD), falls vorhanden ---
  let ld = null;
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const d = JSON.parse(s.textContent);
      const list = Array.isArray(d) ? d : (d['@graph'] || [d]);
      ld = list.find((o) => /car|vehicle|motorcycle|product/i.test([].concat(o['@type'] || []).join(',')));
      if (ld) break;
    } catch (e) { /* ignorieren */ }
  }

  // --- Abschnitt anhand der Überschrift finden ---
  function section(re) {
    const heads = [...main.querySelectorAll('h1,h2,h3,h4,h5,[role="heading"]')]
      .filter((h) => re.test(txt(h)));
    for (const h of heads) {
      const hText = txt(h);
      let c = h.parentElement;
      while (c && c !== document.body && txt(c).length <= hText.length + 5) c = c.parentElement;
      if (c) {
        let body = txt(c);
        if (body.startsWith(hText)) body = body.slice(hText.length).trim();
        return { el: c, body: dropNoise(body) };
      }
    }
    return null;
  }

  // --- Titel ---
  const title = txt(main.querySelector('h1')) || ld?.name || document.title;

  // --- Preis ---
  let price = '';
  const priceSels = ['[data-testid="prime-price"]', '[data-testid="main-price-label"]', '[data-testid*="price" i]', '[class*="price" i]'];
  for (const sel of priceSels) {
    const el = [...main.querySelectorAll(sel)].find((e) => /\d[\d.\s]*\s?€/.test(e.innerText || ''));
    if (el) { price = (el.innerText.match(/\d[\d.\s]*\s?€(\s*\(?(brutto|netto)\)?)?/i) || [''])[0].trim(); break; }
  }
  if (!price && ld?.offers?.price) price = `${Number(ld.offers.price).toLocaleString('de-DE')} ${ld.offers.priceCurrency === 'EUR' ? '€' : (ld.offers.priceCurrency || '')}`.trim();
  const priceRating = txt(main.querySelector('[data-testid*="price-rating" i], [data-testid*="price-evaluation" i]'));

  // --- Technische Daten ---
  const techSec = section(/^technische daten/i);
  const facts = [];
  const seen = new Set();
  const addFact = (k, v) => {
    k = clean(k).replace(/:$/, '');
    v = clean(v).replace(/\n+/g, ', ');
    if (k && v && k.length <= 60 && !seen.has(k)) { seen.add(k); facts.push([k, v]); }
  };

  // 1) Klassische dt/dd-Paare
  (techSec?.el || main).querySelectorAll('dt').forEach((dt) => {
    let dd = dt.nextElementSibling;
    while (dd && dd.tagName !== 'DD') dd = dd.tagName === 'DT' ? null : dd.nextElementSibling;
    addFact(txt(dt), txt(dd));
  });

  if (!facts.length && techSec) {
    // 2) Zeilen aus genau zwei Textspalten (Bezeichnung | Wert), z. B. <div><span>Kilometerstand</span><span>120.000 km</span></div>
    const rows = [...techSec.el.querySelectorAll('*')].filter((el) => {
      const kids = [...el.children].filter((c) => txt(c));
      if (kids.length !== 2) return false;
      const [a, b] = kids.map(txt);
      return a.length <= 60 && !a.includes('\n') && b.length <= 300;
    });
    rows.filter((r) => !rows.some((o) => o !== r && r.contains(o)))
      .forEach((r) => { const [a, b] = [...r.children].filter((c) => txt(c)); addFact(txt(a), txt(b)); });
  }

  if (!facts.length && techSec) {
    // 3) Fließtext „Bezeichnung: Wert“ oder abwechselnd Bezeichnung / Wert
    const lines = techSec.body.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => /^[^:]{1,60}:\s*\S/.test(l))) lines.forEach((l) => { const i = l.indexOf(':'); addFact(l.slice(0, i), l.slice(i + 1)); });
    else if (lines.length >= 4 && lines.length % 2 === 0) for (let i = 0; i < lines.length; i += 2) addFact(lines[i], lines[i + 1]);
  }

  // --- Ausstattung ---
  let features = [];
  const featSec = section(/^ausstattung$/i);
  if (featSec) {
    features = [...featSec.el.querySelectorAll('li')].map(txt).filter(Boolean);
    if (!features.length) features = featSec.body.split('\n').filter(Boolean);
  }

  // --- Beschreibung ---
  const descSec = section(/^(fahrzeugbeschreibung|beschreibung)$/i);
  const description = descSec?.body || '';

  // --- Anbieter ---
  const sellerSec = section(/^(anbieter|händler|verkäufer|privatanbieter|über den händler|kontakt)/i);
  const seller = sellerSec ? sellerSec.body.split('\n').slice(0, 12).join('\n') : '';

  // --- Ergebnis zusammenbauen ---
  const url = location.href.split('#')[0];
  const adId = new URL(location.href).searchParams.get('id') || (location.pathname.match(/(\d{6,})/) || [])[1] || '';
  const priceDigits = price.replace(/\(.*$/, '').replace(/[^\d]/g, '');
  const priceValue = priceDigits ? Number(priceDigits) : (ld?.offers?.price ? Number(ld.offers.price) : null);

  const data = {
    title,
    price,
    priceValue,
    priceRating: priceRating.replace(/\n+/g, ', '),
    adId,
    url,
    facts,
    techText: facts.length ? '' : (techSec?.body || ''),
    features,
    description,
    seller,
    extractedAt: new Date().toISOString()
  };

  const ok = !!(title && (facts.length || techSec || description || price || adId));
  return ok
    ? { ok: true, data }
    : { ok: false, data, error: 'Kein Inserat erkannt. Bist du auf einer Detailseite eines Fahrzeugs?' };
}
