// Reiter "Import-Log": Protokoll der Artikel-Abrufe je Markt (daten/importlog.js, schreibt abrufen.ps1).
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var MARKT = { billa: 'Billa', penny: 'Penny', hofer: 'Hofer', lidl: 'Lidl', spar: 'Spar', tchibo: 'Tchibo' };
var ART = { taeglich: 'Täglicher Import', vorab: 'Vorab-Import', teilabruf: 'Teil-Import', seite: 'Seite neu aufgebaut', lokal: 'Import am PC' };
var ART_TEXT = {
  taeglich: 'alle Märkte abgerufen, Historie gespeichert',
  vorab: 'schnelle Märkte vorab, aufgeteilte Märkte (Spar) folgen im täglichen Import',
  teilabruf: 'nur ausgewählte Märkte von Hand abgerufen, Historie gespeichert',
  seite: 'kein Abruf: Seite aus der gespeicherten Historie neu erzeugt (z. B. nach Änderung der Kategorien)',
  lokal: 'am PC abgerufen'
};
var STATUS = { ok: ['✓', 'b-echt', 'OK'], teilweise: ['⚠', 'b-maessig', 'teilweise'], warnung: ['⚠', 'b-maessig', 'mit Warnungen'], fehler: ['✕', 'b-lockvogel', 'Fehler'], 'nicht abgerufen': ['–', 'b-neu', 'nicht abgerufen'] };
var zahlF = new Intl.NumberFormat('de-AT');
var euroF = new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' });
function zahl(x) { return x == null ? '–' : zahlF.format(x); }
function euro(x) { return x == null ? '–' : euroF.format(x); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function zeit(iso, nurUhr) {
  if (!iso) return '–';
  var d = new Date(iso);
  return nurUhr ? d.toLocaleTimeString('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString('de-AT', { timeZone: 'Europe/Vienna', weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function tagKurz(s) { if (!s) return '–'; var p = String(s).split('-'); return p[2] + '.' + p[1] + '.'; }
function dauer(s) {
  if (s == null) return '–';
  if (s < 60) return s + ' s';
  var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
}
function marktHtml(m) { return '<span class="markt m-' + esc(m) + '">' + esc(MARKT[m] || m) + '</span>'; }
function statusHtml(s, titel) { var x = STATUS[s] || STATUS.warnung; return '<span class="badge ' + x[1] + '"' + (titel ? ' title="' + esc(titel) + '"' : '') + '>' + x[0] + ' ' + x[2] + '</span>'; }

var css = document.createElement('style');
css.textContent = [
  '#importlog { max-width: 1100px; margin: 0 auto; padding: 8px 16px 40px; }',
  '.il-karte { background: var(--fl); border: 1px solid var(--linie); border-radius: 10px; padding: 12px; margin-bottom: 10px; }',
  '.il-kz { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-top: 8px; }',
  '.il-kz div { background: var(--bg); border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; font-size: 12px; color: var(--leise); }',
  '.il-kz b { font-size: 18px; color: var(--text); }',
  '.il-leise { color: var(--leise); font-size: 13px; }',
  '.il-chips { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-top: 10px; }',
  '.il-chips button { border: 1px solid var(--linie); background: var(--bg); color: var(--text); border-radius: 16px; padding: 4px 12px; font-size: 13px; cursor: pointer; }',
  '.il-chips button[aria-pressed="true"] { background: var(--akzent); border-color: var(--akzent); color: #fff; }',
  '.il-chips select { border: 1px solid var(--linie); background: var(--bg); color: var(--text); border-radius: 16px; padding: 4px 10px; font-size: 13px; }',
  '.il-eintrag > summary { cursor: pointer; list-style: none; display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; }',
  '.il-eintrag > summary::-webkit-details-marker { display: none; }',
  '.il-kopf { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }',
  '.il-kopf b { font-size: 15px; }',
  '.il-art { font-size: 12px; border-radius: 6px; padding: 2px 7px; background: var(--neutral-bg); color: var(--leise); font-weight: 600; }',
  '.il-art.taeglich { background: var(--gut-bg); color: var(--gut); }',
  '.il-maerkte { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 6px; }',
  '.il-mk { font-size: 12px; border-radius: 6px; padding: 1px 6px; border: 1px solid var(--linie); background: var(--bg); }',
  '.il-mk.fehler { border-color: var(--schlecht); color: var(--schlecht); }',
  '.il-mk.teilweise { border-color: var(--mittel); color: var(--mittel); }',
  '.il-mk.nicht { opacity: .55; }',
  '.il-rechts { text-align: right; font-size: 13px; color: var(--leise); white-space: nowrap; }',
  '.il-rechts b { color: var(--text); font-size: 15px; }',
  '.il-tab-wrap { overflow-x: auto; margin-top: 10px; }',
  '.il-tab { width: 100%; border-collapse: collapse; font-size: 13px; }',
  '.il-tab th, .il-tab td { padding: 5px 6px; border-bottom: 1px solid var(--linie); text-align: right; white-space: nowrap; }',
  '.il-tab th:first-child, .il-tab td:first-child, .il-tab th:nth-child(2), .il-tab td:nth-child(2) { text-align: left; }',
  '.il-tab th { color: var(--leise); font-weight: 600; font-size: 12px; }',
  '.il-tab .ab { color: var(--gut); } .il-tab .auf { color: var(--schlecht); }',
  '.il-fehler { margin: 8px 0 0; padding-left: 18px; font-size: 13px; color: var(--schlecht); }',
  '.il-bsp { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px; margin-top: 10px; }',
  '.il-bsp h4 { margin: 0 0 4px; font-size: 13px; }',
  '.il-bsp ul { margin: 0; padding-left: 18px; font-size: 13px; }',
  '.il-bsp li { margin: 2px 0; }',
  '.il-bsp a { cursor: pointer; }',
  '.il-bsp small { color: var(--leise); }',
  '.il-links { margin-top: 8px; font-size: 13px; }'
].join('\n');
document.head.appendChild(css);

var LOG = null, FILTER = 'import', FMARKT = '', bereich = null;

function start() {
  if (!window.PT_REITER || !window.PT) { setTimeout(start, 100); return; }
  bereich = window.PT_REITER('importlog', 'Import-Log', oeffnen);
  bereich.addEventListener('click', klick);
  bereich.addEventListener('change', function (ev) { if (ev.target.id === 'il-markt') { FMARKT = ev.target.value; zeichne(); } });
}
start();

function oeffnen() {
  if (LOG) { zeichne(); return; }
  bereich.innerHTML = '<div class="hinweis">Import-Log wird geladen …</div>';
  window.PT.lade('importlog').then(function (l) { LOG = l || []; zeichne(); }, function () {
    bereich.innerHTML = '<div class="hinweis">Noch kein Import-Log vorhanden. Es entsteht beim nächsten Abruf (täglich am Morgen).</div>';
  });
}

function passt(e) {
  if (FILTER === 'import' && e.art === 'seite') return false;
  if (FILTER === 'fehler' && e.status === 'ok') return false;
  if (FILTER === 'seite' && e.art !== 'seite') return false;
  if (FMARKT && !(e.maerkte || []).some(function (m) { return m.m === FMARKT && m.status !== 'nicht abgerufen'; })) return false;
  return true;
}

function zeichne() {
  var h = '', L = LOG;
  var letzter = L.filter(function (e) { return e.art === 'taeglich' || e.art === 'teilabruf' || e.art === 'lokal'; })[0];
  h += '<div class="il-karte"><b>Import-Log</b> <span class="il-leise">– jeder Abruf der Märkte mit seinen Kennzahlen. Der tägliche Import startet gegen 05:30 (GitHub verzögert oft um bis zu einer Stunde).</span>';
  if (letzter) {
    var g = letzter.gesamt || {};
    h += '<div class="il-kz">' +
      '<div>Letzter Import<b>' + esc(zeit(letzter.zeit)) + '</b>' + statusHtml(letzter.status) + '</div>' +
      '<div>Artikel auf der Seite<b>' + zahl(g.artikel) + '</b>davon ' + zahl(g.angebote) + ' Angebote</div>' +
      '<div>Neue Artikel<b>' + zahl(g.neu) + '</b>beim letzten Import</div>' +
      '<div>Preisänderungen<b>' + zahl(g.geaendert) + '</b>beim letzten Import</div>' +
      '<div>Dauer<b>' + dauer(letzter.beginn && letzter.zeit ? Math.round((Date.parse(letzter.zeit) - Date.parse(letzter.beginn)) / 1000) : letzter.dauer) + '</b>vom ersten Abruf bis zur fertigen Seite</div>' +
      '</div>';
  }
  var maerkte = {}; L.forEach(function (e) { (e.maerkte || []).forEach(function (m) { maerkte[m.m] = 1; }); });
  h += '<div class="il-chips" role="group" aria-label="Filter">' +
    [['import', 'Importe'], ['fehler', 'Mit Fehlern'], ['seite', 'Seite neu aufgebaut'], ['', 'Alle']].map(function (c) {
      return '<button data-ilfilter="' + c[0] + '" aria-pressed="' + (FILTER === c[0]) + '">' + c[1] + '</button>';
    }).join('') +
    '<select id="il-markt" aria-label="Markt"><option value="">Alle Märkte</option>' + Object.keys(maerkte).map(function (m) {
      return '<option value="' + esc(m) + '"' + (FMARKT === m ? ' selected' : '') + '>' + esc(MARKT[m] || m) + '</option>';
    }).join('') + '</select></div></div>';

  var zeigen = L.filter(passt);
  if (!L.length) h += '<div class="hinweis">Noch keine Einträge. Der erste entsteht beim nächsten Abruf.</div>';
  else if (!zeigen.length) h += '<div class="hinweis">Keine Einträge für diese Auswahl.</div>';
  zeigen.forEach(function (e, i) { h += eintrag(e, i === 0); });
  bereich.innerHTML = h;
}

function eintrag(e, offen) {
  var g = e.gesamt || {}, M = e.maerkte || [];
  if (FMARKT) M = M.filter(function (m) { return m.m === FMARKT; });
  var abgerufen = M.filter(function (m) { return m.status !== 'nicht abgerufen'; });
  var h = '<details class="il-karte il-eintrag"' + (offen ? ' open' : '') + '><summary><div>' +
    '<div class="il-kopf"><b>' + esc(zeit(e.zeit)) + '</b><span class="il-art ' + esc(e.art) + '" title="' + esc(ART_TEXT[e.art] || '') + '">' + esc(ART[e.art] || e.art) + '</span>' +
    statusHtml(e.status) + '<span class="il-leise">' + esc(e.ausloeser || '') + '</span></div>' +
    '<div class="il-maerkte">' + (e.maerkte || []).map(function (m) {
      var k = m.status === 'fehler' ? 'fehler' : m.status === 'teilweise' ? 'teilweise' : m.status === 'nicht abgerufen' ? 'nicht' : '';
      var t = (MARKT[m.m] || m.m) + ': ' + (STATUS[m.status] ? STATUS[m.status][2] : m.status) + (m.status === 'nicht abgerufen' && m.zuletzt ? ' (Stand ' + tagKurz(m.zuletzt) + ')' : '');
      return '<span class="il-mk ' + k + '" title="' + esc(t) + '">' + (STATUS[m.status] ? STATUS[m.status][0] : '') + ' ' + esc(MARKT[m.m] || m.m) + '</span>';
    }).join('') + '</div></div>' +
    '<div class="il-rechts"><b>' + zahl(g.artikel) + '</b> Artikel<br>' +
    (e.art === 'seite' ? 'kein Abruf' : zahl(g.neu) + ' neu · ' + zahl(g.geaendert) + ' Preisänd.') + '<br>' + dauer(e.dauer) + ' Laufzeit</div></summary>';

  h += '<p class="il-leise" style="margin:8px 0 0">' + esc(ART_TEXT[e.art] || '') + (e.beginn && e.art !== 'seite' ? ' · Abruf ab ' + esc(zeit(e.beginn, true)) + ' Uhr' : '') + '</p>';
  // Tabelle je Markt
  h += '<div class="il-tab-wrap"><table class="il-tab"><tr><th>Markt</th><th>Status</th><th title="Artikel vom Shop geliefert">Abgerufen</th><th title="nach Kategorie-Zuordnung, ohne weggelassene Kategorien">Übernommen</th>' +
    '<th>Neu</th><th title="Preisänderungen: gesenkt ↓ / erhöht ↑">Preisänd.</th><th>Neue Aktionen</th><th title="aus der Historie entfernt (ausgeschlossen, weggelassen oder lange nicht mehr gesehen)">Entfernt</th>' +
    '<th title="Artikel auf der Seite / davon in Aktion">Auf der Seite</th><th>Dauer</th></tr>';
  M.forEach(function (m) {
    var nicht = m.status === 'nicht abgerufen';
    h += '<tr><td>' + marktHtml(m.m) + '</td><td>' + statusHtml(m.status, m.fehler || (m.teilfehler || []).join('; ')) + ((nicht || m.status === 'fehler') && m.zuletzt ? ' <span class="il-leise">Stand ' + tagKurz(m.zuletzt) + '</span>' : '') +
      (m.teile > 1 ? ' <span class="il-leise">' + m.teile + ' Teile</span>' : '') + '</td>' +
      (nicht ? '<td>–</td><td>–</td><td>–</td><td>–</td><td>–</td>' :
        '<td>' + zahl(m.geladen) + '</td><td>' + zahl(m.gespeichert) + '</td><td>' + zahl(m.neu) + '</td>' +
        '<td>' + zahl(m.geaendert) + (m.geaendert ? ' <span class="ab">' + zahl(m.gesenkt) + '↓</span> <span class="auf">' + zahl(m.erhoeht) + '↑</span>' : '') + '</td><td>' + zahl(m.neueAktionen) + '</td>') +
      '<td>' + zahl(m.entfernt) + '</td><td>' + zahl(m.artikel) + (m.angebote ? ' <span class="il-leise">/ ' + zahl(m.angebote) + '</span>' : '') + '</td><td>' + (nicht ? '–' : dauer(m.dauer)) + '</td></tr>';
  });
  if (!FMARKT && M.length > 1) {
    h += '<tr><th>Gesamt</th><th></th><th>' + zahl(abgerufen.reduce(function (s, m) { return s + (m.geladen || 0); }, 0)) + '</th><th>' + zahl(abgerufen.reduce(function (s, m) { return s + (m.gespeichert || 0); }, 0)) + '</th>' +
      '<th>' + zahl(g.neu) + '</th><th>' + zahl(g.geaendert) + '</th><th>' + zahl(abgerufen.reduce(function (s, m) { return s + (m.neueAktionen || 0); }, 0)) + '</th><th>' + zahl(g.entfernt) + '</th><th>' + zahl(g.artikel) + ' <span class="il-leise">/ ' + zahl(g.angebote) + '</span></th><th></th></tr>';
  }
  h += '</table></div>';
  // Fehler und Hinweise
  var fl = [];
  M.forEach(function (m) {
    if (m.fehler) fl.push((MARKT[m.m] || m.m) + ': ' + m.fehler);
    (m.teilfehler || []).forEach(function (t) { fl.push((MARKT[m.m] || m.m) + ': ' + t); });
  });
  if (!FMARKT) (e.fehler || []).forEach(function (f) { if (!MARKT[f] && !/^[a-z]+:/.test(f)) fl.push('Sonstiges: ' + f + ' fehlgeschlagen'); });
  if (fl.length) h += '<ul class="il-fehler">' + fl.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
  // Beispiele: neue Artikel und neue Aktionen
  var bsp = '';
  M.forEach(function (m) {
    if ((m.bspNeu || []).length) bsp += liste('Neu bei ' + (MARKT[m.m] || m.m), m.bspNeu, m.neu, false);
    if ((m.bspAktion || []).length) bsp += liste('Neue Aktionen bei ' + (MARKT[m.m] || m.m), m.bspAktion, m.neueAktionen, true);
  });
  if (bsp) h += '<div class="il-bsp">' + bsp + '</div>';
  h += '<div class="il-links il-leise">Seiten-Daten ' + (g.mb != null ? zahlF.format(g.mb) + ' MB' : '–') + ' · Historie ' + zahl(g.historie) + ' Artikel' +
    (e.lauf ? ' · <a href="' + esc(e.lauf) + '" target="_blank" rel="noopener">GitHub-Lauf ansehen ↗</a>' : '') + '</div>';
  return h + '</details>';
}

// Beispielzeile: [id, Name, Normalpreis, Aktionspreis, Kategorie]
function liste(titel, l, gesamt, aktion) {
  return '<div><h4>' + esc(titel) + (gesamt > l.length ? ' <small>(' + l.length + ' von ' + zahl(gesamt) + ')</small>' : '') + '</h4><ul>' + l.map(function (x) {
    var preis = aktion || x[3] != null ? euro(x[3]) + ' <small><s>' + euro(x[2]) + '</s></small>' : euro(x[2]);
    return '<li><a data-artikel="' + esc(x[0]) + '">' + esc(x[1]) + '</a> · ' + preis + '</li>';
  }).join('') + '</ul></div>';
}

function klick(ev) {
  var f = ev.target.closest('[data-ilfilter]');
  if (f) { FILTER = f.dataset.ilfilter; zeichne(); return; }
  var a = ev.target.closest('[data-artikel]');
  if (a) {
    ev.preventDefault();
    var id = a.dataset.artikel;
    window.PT.ladeSuche().then(function () {
      if (window.PT.SUCHE_ID[id]) window.PT.oeffne(id);
      else alert('Dieser Artikel ist nicht mehr auf der Seite (z. B. ausgeschlossen oder nicht mehr im Sortiment).');
    });
  }
}
})();
