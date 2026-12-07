const $ = (id) => document.getElementById(id);
const statusEl = $('status');
const output = $('output');
const formatSel = $('format');

let current = null;      // Daten des Inserats im aktiven Tab
let list = [];           // gesammelte Inserate (chrome.storage.local)
let view = 'listing';    // was im Textfeld steht: 'listing' oder 'list'
let clearArmed = false;

const fmt = () => formatSel.value;
const sameAd = (a, b) => (a.adId && a.adId === b.adId) || a.url === b.url;

function setStatus(msg, cls = '') {
  statusEl.textContent = msg;
  statusEl.className = cls;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    // Fallback für Fälle, in denen die Clipboard-API blockiert ist
    output.focus();
    output.select();
    return document.execCommand('copy');
  }
}

function render() {
  if (view === 'list') output.value = list.length ? formatList(list, fmt()) : '';
  else output.value = current ? formatListing(current, fmt()) : output.value;
}

const STORAGE_HINT = 'Speichern nicht möglich. Bitte die Erweiterung unter chrome://extensions neu laden (Pfeil-Symbol).';

async function saveList() {
  renderList();
  if (!chrome.storage?.local) throw new Error(STORAGE_HINT);
  await chrome.storage.local.set({ list });
}

function renderList() {
  $('count').textContent = `(${list.length})`;
  $('empty').hidden = list.length > 0;
  for (const id of ['list-copy', 'list-save', 'list-clear']) $(id).disabled = !list.length;

  const ul = $('list');
  ul.replaceChildren(...list.map((d, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = d.url;
    a.target = '_blank';
    a.textContent = d.title;
    a.title = d.title;
    const price = document.createElement('span');
    price.className = 'price';
    price.textContent = d.price;
    const del = document.createElement('button');
    del.textContent = '×';
    del.title = 'Aus Liste entfernen';
    del.addEventListener('click', async () => {
      list.splice(i, 1);
      await saveList();
      if (view === 'list') render();
      updateAddButton();
    });
    li.append(a, price, del);
    return li;
  }));
  updateAddButton();
}

function updateAddButton() {
  const btn = $('add');
  btn.disabled = !current;
  btn.textContent = current && list.some((d) => sameAd(d, current)) ? 'In Liste aktualisieren' : 'Zur Liste hinzufügen';
}

async function run() {
  view = 'listing';
  setStatus('Lese Inserat …');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https:\/\/([a-z0-9-]+\.)*mobile\.de\//i.test(tab.url || '')) {
    current = null;
    updateAddButton();
    if (list.length) {
      view = 'list';
      render();
      setStatus(`Kein Inserat geöffnet – Vorschau der Liste (${list.length})`);
    } else {
      setStatus('Bitte zuerst ein Inserat auf mobile.de öffnen.', 'err');
    }
    return;
  }
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractListing
    });
    if (!result || !result.ok) {
      current = null;
      updateAddButton();
      setStatus(result?.error || 'Auf dieser Seite wurde kein Inserat gefunden.', 'err');
      output.value = result?.data ? formatListing(result.data, fmt()) : '';
      return;
    }
    current = result.data;
    updateAddButton();
    render();
    const ok = await copyText(output.value);
    const n = current.facts.length;
    const info = n ? `${n} Merkmale` : 'technische Daten nicht erkannt';
    setStatus(ok ? `✓ Kopiert · ${info}` : `Eingelesen · ${info}. Bitte „Kopieren“ klicken.`, ok && n ? 'ok' : '');
  } catch (e) {
    setStatus('Fehler: ' + e.message, 'err');
  }
}

formatSel.addEventListener('change', () => {
  chrome.storage?.local?.set({ format: fmt() });
  render();
});

$('copy').addEventListener('click', async () => {
  const ok = await copyText(output.value);
  setStatus(ok ? '✓ In die Zwischenablage kopiert' : 'Kopieren fehlgeschlagen', ok ? 'ok' : 'err');
});

$('add').addEventListener('click', async () => {
  if (!current) return;
  const i = list.findIndex((d) => sameAd(d, current));
  if (i >= 0) list[i] = current; else list.push(current);
  try {
    await saveList();
  } catch (e) {
    setStatus(e.message, 'err');
    return;
  }
  setStatus(i >= 0 ? '✓ Eintrag in der Liste aktualisiert' : `✓ Zur Liste hinzugefügt (${list.length})`, 'ok');
});

$('reload').addEventListener('click', run);

$('list-copy').addEventListener('click', async () => {
  view = 'list';
  render();
  const ok = await copyText(output.value);
  const label = FORMATS[fmt()].label;
  setStatus(ok ? `✓ Liste (${list.length}) als ${label} kopiert` : 'Kopieren fehlgeschlagen', ok ? 'ok' : 'err');
});

$('list-save').addEventListener('click', () => {
  view = 'list';
  render();
  const f = FORMATS[fmt()];
  // BOM, damit Excel Umlaute in CSV-Dateien korrekt erkennt
  const content = (fmt() === 'csv' ? '﻿' : '') + output.value;
  const blob = new Blob([content], { type: `${f.mime};charset=utf-8` });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mobile-de-vergleich-${new Date().toISOString().slice(0, 10)}.${f.ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  setStatus(`✓ Datei gespeichert (${list.length} Inserate)`, 'ok');
});

$('list-clear').addEventListener('click', async () => {
  const btn = $('list-clear');
  if (!clearArmed) {
    clearArmed = true;
    btn.textContent = 'Wirklich?';
    setTimeout(() => { clearArmed = false; btn.textContent = 'Leeren'; }, 3000);
    return;
  }
  clearArmed = false;
  btn.textContent = 'Leeren';
  list = [];
  await saveList();
  if (view === 'list') output.value = '';
  setStatus('Liste geleert');
});

(async () => {
  try {
    const stored = await chrome.storage.local.get(['list', 'format']);
    list = stored.list || [];
    if (stored.format && FORMATS[stored.format]) formatSel.value = stored.format;
  } catch (e) {
    console.warn('Gespeicherte Liste nicht lesbar:', e);
  }
  renderList();
  await run();
  if (!chrome.storage?.local) setStatus(STORAGE_HINT, 'err');
})();
