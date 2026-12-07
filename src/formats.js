// Wandelt die strukturierten Inseratsdaten aus extractor.js in Text, Markdown, CSV oder JSON um.

const FORMATS = {
  text: { label: 'Text', ext: 'txt', mime: 'text/plain' },
  markdown: { label: 'Markdown', ext: 'md', mime: 'text/markdown' },
  csv: { label: 'CSV', ext: 'csv', mime: 'text/csv' },
  json: { label: 'JSON', ext: 'json', mime: 'application/json' }
};

const priceLine = (d) => d.price ? `${d.price}${d.priceRating ? ' (' + d.priceRating + ')' : ''}` : '';

// Alle Merkmale aller Inserate in der Reihenfolge ihres ersten Auftretens
function factKeys(items) {
  const keys = [];
  const seen = new Set();
  for (const d of items) for (const [k] of d.facts || []) if (!seen.has(k)) { seen.add(k); keys.push(k); }
  return keys;
}
const factValue = (d, key) => ((d.facts || []).find(([k]) => k === key) || [])[1] || '';

// ---------- Text ----------
function toText(d) {
  const out = [d.title];
  if (d.price) out.push(`Preis: ${priceLine(d)}`);
  if (d.adId) out.push(`Inserat-ID: ${d.adId}`);
  out.push(`Link: ${d.url}`);
  if (d.facts?.length) out.push('', '== Technische Daten ==', ...d.facts.map(([k, v]) => `${k}: ${v}`));
  else if (d.techText) out.push('', '== Technische Daten ==', d.techText);
  if (d.features?.length) out.push('', '== Ausstattung ==', ...d.features.map((f) => '- ' + f));
  if (d.description) out.push('', '== Fahrzeugbeschreibung ==', d.description);
  if (d.seller) out.push('', '== Anbieter ==', d.seller);
  return out.join('\n');
}

// ---------- Markdown ----------
const mdCell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n+/g, '<br>');
const mdTable = (rows) => {
  const [head, ...body] = rows;
  return [head, head.map(() => '---'), ...body].map((r) => '| ' + r.map(mdCell).join(' | ') + ' |').join('\n');
};

function toMarkdown(d) {
  const out = [`# ${d.title}`, ''];
  const meta = [];
  if (d.price) meta.push(`**Preis:** ${priceLine(d)}`);
  if (d.adId) meta.push(`**Inserat-ID:** ${d.adId}`);
  meta.push(`**Link:** <${d.url}>`);
  out.push(meta.join('  \n'));
  if (d.facts?.length) out.push('', '## Technische Daten', '', mdTable([['Merkmal', 'Wert'], ...d.facts]));
  else if (d.techText) out.push('', '## Technische Daten', '', d.techText);
  if (d.features?.length) out.push('', '## Ausstattung', '', ...d.features.map((f) => '- ' + f));
  if (d.description) out.push('', '## Fahrzeugbeschreibung', '', d.description);
  if (d.seller) out.push('', '## Anbieter', '', d.seller.split('\n').join('  \n'));
  return out.join('\n');
}

// Vergleichstabelle: eine Spalte pro Inserat, eine Zeile pro Merkmal
function listToMarkdown(items) {
  const rows = [['Merkmal', ...items.map((d) => `[${d.title.replace(/[[\]]/g, '')}](${d.url})`)]];
  rows.push(['Preis', ...items.map(priceLine)]);
  rows.push(['Inserat-ID', ...items.map((d) => d.adId)]);
  for (const k of factKeys(items)) rows.push([k, ...items.map((d) => factValue(d, k))]);
  if (items.some((d) => d.techText)) rows.push(['Technische Daten', ...items.map((d) => d.techText || '')]);
  rows.push(['Ausstattung', ...items.map((d) => d.features?.length ? `${d.features.length} Merkmale` : '')]);
  return mdTable(rows);
}

// ---------- CSV (Semikolon, damit Excel mit deutscher Einstellung es direkt öffnet) ----------
const csvCell = (s) => {
  const v = String(s ?? '');
  return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};

function listToCsv(items) {
  const keys = factKeys(items);
  const header = ['Titel', 'Preis', 'Preis (EUR)', 'Preisbewertung', 'Inserat-ID', 'Link', ...keys, 'Technische Daten (Text)', 'Ausstattung', 'Fahrzeugbeschreibung', 'Anbieter', 'Erfasst am'];
  const rows = items.map((d) => [
    d.title, d.price, d.priceValue ?? '', d.priceRating, d.adId, d.url,
    ...keys.map((k) => factValue(d, k)), d.techText || '',
    (d.features || []).join(', '), d.description, d.seller, d.extractedAt
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}

// ---------- JSON ----------
const toJsonObj = (d) => ({
  titel: d.title,
  preis: d.price,
  preisEuro: d.priceValue ?? null,
  preisbewertung: d.priceRating,
  inseratId: d.adId,
  link: d.url,
  technischeDaten: Object.fromEntries(d.facts || []),
  ...(d.techText ? { technischeDatenText: d.techText } : {}),
  ausstattung: d.features || [],
  beschreibung: d.description,
  anbieter: d.seller,
  erfasstAm: d.extractedAt
});

// ---------- Öffentliche Funktionen ----------
function formatListing(d, fmt) {
  switch (fmt) {
    case 'markdown': return toMarkdown(d);
    case 'csv': return listToCsv([d]);
    case 'json': return JSON.stringify(toJsonObj(d), null, 2);
    default: return toText(d);
  }
}

function formatList(items, fmt) {
  switch (fmt) {
    case 'markdown': return listToMarkdown(items);
    case 'csv': return listToCsv(items);
    case 'json': return JSON.stringify(items.map(toJsonObj), null, 2);
    default: return items.map(toText).join('\n\n' + '-'.repeat(40) + '\n\n');
  }
}
