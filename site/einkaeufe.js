// Einkaeufe: Rechnungen hochladen, Auswertung ansehen, Ersparnis gesamt, eigene Kaeufe im Artikel-Detail.
// Braucht den Server (PHP + MySQL unter api/). Lokal (file://) wird nur ein Hinweis gezeigt.
(function () {
'use strict';
var API = 'api/';
var $ = function (id) { return document.getElementById(id); };
var lokal = location.protocol === 'file:';
var euroF = new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' });
function euro(x) { return x == null || !isFinite(x) ? '–' : euroF.format(x); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function datum(s) { if (!s) return '–'; var p = String(s).slice(0, 10).split('-'); return p[2] + '.' + p[1] + '.' + p[0].slice(2); }
var MARKT = { billa: 'Billa', penny: 'Penny', hofer: 'Hofer', lidl: 'Lidl', spar: 'Spar', tchibo: 'Tchibo' };
function marktHtml(m) { return m ? '<span class="markt m-' + esc(m) + '">' + esc(MARKT[m] || m) + '</span>' : ''; }
function holeJson(url, opt) {
  return fetch(API + url, Object.assign({ credentials: 'same-origin' }, opt || {})).then(function (r) {
    return r.json().catch(function () { return { fehler: 'Antwort ' + r.status }; }).then(function (j) { if (!r.ok || j.fehler) throw new Error(j.fehler || ('HTTP ' + r.status)); return j; });
  });
}

// ------------------------------------------------------------------ Stil
var css = document.createElement('style');
css.textContent = [
  '#einkaeufe { max-width: 980px; margin: 0 auto; padding: 8px 16px 40px; }',
  '.ek-karte { background: var(--fl); border: 1px solid var(--linie); border-radius: 10px; padding: 12px; margin-bottom: 10px; }',
  '.ek-summen { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }',
  '.ek-summen .kz b { font-size: 20px; }',
  '.ek-upload { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }',
  '.ek-upload label.knopf { border: 1px solid var(--akzent); background: var(--akzent); color: #fff; border-radius: 8px; padding: 8px 14px; cursor: pointer; font-weight: 600; }',
  '.ek-upload input[type=file] { display: none; }',
  '.scan-liste.mit-bild li { grid-template-columns: 52px 1fr auto; }',
  '.scan-liste.mit-bild .bild { width: 52px; height: 52px; grid-row: 1 / span 2; grid-column: 1; }',
  '.scan-liste.mit-bild .nm, .scan-liste.mit-bild .mt { grid-column: 2; }',
  '.scan-liste.mit-bild button { grid-column: 3; }',
  '.ek-upload label.knopf-zwei { background: var(--fl); color: var(--akzent); }',
  '.ek-vorschau { margin-top: 10px; }',
  '.ek-bilder { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }',
  '.ek-bilder canvas { height: 160px; width: auto; border: 1px solid var(--linie); border-radius: 6px; background: #fff; flex: 0 0 auto; }',
  '.ek-aktionen .ek-haupt { background: var(--akzent); border-color: var(--akzent); color: #fff; font-weight: 600; }',
  '.ek-weiter { border: 1px solid var(--linie); background: var(--bg); border-radius: 8px; padding: 5px 10px; font-size: 13px; cursor: pointer; }',
  '.ek-rechnung summary { cursor: pointer; display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; list-style: none; }',
  '.ek-rechnung summary::-webkit-details-marker { display: none; }',
  '.ek-rechnung .meta { color: var(--leise); font-size: 13px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }',
  '.ek-rechnung .rechts { text-align: right; }',
  '.ek-rechnung .rechts b { font-size: 16px; }',
  '.ek-gut { color: var(--gut); font-weight: 600; }',
  '.ek-pos { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }',
  '.ek-pos td, .ek-pos th { padding: 4px 6px; border-bottom: 1px solid var(--linie); text-align: left; vertical-align: top; }',
  '.ek-pos td.z, .ek-pos th.z { text-align: right; white-space: nowrap; }',
  '.ek-pos a { cursor: pointer; }',
  '.ek-status { font-size: 12px; border-radius: 6px; padding: 2px 7px; background: var(--mittel-bg); color: var(--mittel); font-weight: 600; }',
  '.ek-aktionen { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }',
  '.ek-aktionen a, .ek-aktionen button { border: 1px solid var(--linie); background: var(--bg); border-radius: 8px; padding: 5px 10px; font-size: 13px; color: var(--text); text-decoration: none; cursor: pointer; }',
  '.ek-normal li { margin: 4px 0; }',
  '.ek-normal small { color: var(--leise); }',
  '#kaeufe h3 { font-size: 14px; margin: 16px 0 4px; }',
  '.ek-zuordnen { border: 0; background: none; color: var(--akzent); cursor: pointer; font-size: 12px; padding: 0 2px; }',
  '#meine { max-width: 980px; margin: 0 auto; padding: 8px 16px 40px; }',
  '.ma-zahl { display: inline-block; margin-left: 6px; min-width: 18px; padding: 0 5px; border-radius: 9px; background: var(--gut); color: #fff; font-size: 11px; line-height: 18px; text-align: center; }',
  '.ma-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }',
  '.ma-chips button { border: 1px solid var(--linie); background: var(--bg); color: var(--text); border-radius: 16px; padding: 4px 12px; font-size: 13px; cursor: pointer; }',
  '.ma-chips button[aria-pressed="true"] { background: var(--akzent); border-color: var(--akzent); color: #fff; }',
  '.ma-liste { list-style: none; margin: 0; padding: 0; }',
  '.ma-z { display: grid; grid-template-columns: 64px 1fr auto; gap: 4px 12px; align-items: start; background: var(--fl); border: 1px solid var(--linie); border-radius: 10px; padding: 10px; margin-bottom: 8px; }',
  '.ma-z.ma-aktion { border-color: var(--gut); box-shadow: inset 4px 0 0 var(--gut); }',
  '.ma-z.ma-bald { box-shadow: inset 4px 0 0 var(--akzent); }',
  '.ma-z .bild { width: 64px; height: 64px; }',
  '.ma-z a { cursor: pointer; font-weight: 600; }',
  '.ma-meta { color: var(--leise); font-size: 12px; margin-top: 2px; display: flex; gap: 4px 8px; flex-wrap: wrap; align-items: center; }',
  '.ma-status { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-top: 6px; font-size: 13px; }',
  '.ma-status .zeit { font-size: 12px; }',
  '.ma-vorrat { background: var(--gut); color: #fff; }',
  '.ma-preis { text-align: right; white-space: nowrap; }',
  '.ma-preis b { font-size: 17px; display: block; }',
  '.ma-preis s { color: var(--leise); font-size: 12px; }',
  '.ma-preis small { display: block; font-size: 12px; color: var(--leise); }',
  '.ma-preis .ek-gut { font-size: 12px; }',
  '.ma-leise { color: var(--leise); font-size: 12px; }',
  '@media (max-width: 560px) { .ma-z { grid-template-columns: 52px 1fr; } .ma-z .bild { width: 52px; height: 52px; } .ma-preis { grid-column: 2; text-align: left; } .ma-preis b { display: inline; margin-right: 6px; } .ma-preis small { display: inline; margin-left: 6px; } }',
  '.ek-zuordnen.offen { border: 1px solid var(--mittel); background: var(--mittel-bg); color: var(--mittel); border-radius: 6px; padding: 1px 6px; font-weight: 600; }'
].join('\n');
document.head.appendChild(css);

// ------------------------------------------------------------------ Reiter "Einkaeufe"
var reiter = document.querySelector('.reiter');
var knopf = document.createElement('button');
knopf.setAttribute('role', 'tab'); knopf.id = 'r-einkaeufe'; knopf.setAttribute('aria-selected', 'false'); knopf.textContent = 'Einkäufe';
reiter.appendChild(knopf);
var bereich = document.createElement('section');
bereich.id = 'einkaeufe'; bereich.hidden = true; bereich.className = 'eigener-reiter';
bereich.style.gridColumn = '1 / -1';
document.querySelector('main').after(bereich);

// Reiter "Meine Artikel" (vor "Einkaeufe")
var knopfM = document.createElement('button');
knopfM.setAttribute('role', 'tab'); knopfM.id = 'r-meine'; knopfM.setAttribute('aria-selected', 'false');
knopfM.innerHTML = 'Meine Artikel<span class="ma-zahl" id="ma-zahl" hidden></span>';
reiter.insertBefore(knopfM, knopf);
var bereichM = document.createElement('section');
bereichM.id = 'meine'; bereichM.hidden = true; bereichM.className = 'eigener-reiter';
bereichM.style.gridColumn = '1 / -1';
bereich.after(bereichM);

// Eigene Reiter (statt Angebote/Alle): Einkaeufe, Meine Artikel und weitere ueber window.PT_REITER(...)
var EIGENE = {
  ek: { knopf: knopf, bereich: bereich, laden: function () { laden(); } },
  ma: { knopf: knopfM, bereich: bereichM, laden: function () { ladeMeine(); } }
};
// welche: '' (Angebote/Alle) oder Schluessel aus EIGENE
function zeige(welche) {
  var an = !!welche;
  Object.keys(EIGENE).forEach(function (k) { EIGENE[k].bereich.hidden = k !== welche; EIGENE[k].knopf.setAttribute('aria-selected', k === welche); });
  document.querySelector('main').hidden = an;
  if ($('katnav')) $('katnav').hidden = an;
  document.querySelector('.filter').hidden = an;
  $('unter').hidden = an || !$('unter').innerHTML;
  if (an) { $('r-angebote').setAttribute('aria-selected', 'false'); $('r-alle').setAttribute('aria-selected', 'false'); EIGENE[welche].laden(); }
}
knopf.onclick = function () { zeige('ek'); };
knopfM.onclick = function () { zeige('ma'); };
// Weitere Reiter anmelden (z. B. protokoll.js): liefert den Bereich zum Befuellen
window.PT_REITER = function (id, titel, beimOeffnen) {
  var k = document.createElement('button');
  k.setAttribute('role', 'tab'); k.id = 'r-' + id; k.setAttribute('aria-selected', 'false'); k.textContent = titel;
  reiter.appendChild(k);
  var b = document.createElement('section');
  b.id = id; b.hidden = true; b.className = 'eigener-reiter'; b.style.gridColumn = '1 / -1';
  bereichM.after(b);
  EIGENE[id] = { knopf: k, bereich: b, laden: function () { beimOeffnen(b); } };
  k.onclick = function () { zeige(id); };
  return b;
};
// in der Capture-Phase, damit die Hauptliste danach (onclick in index.html) wieder gezeichnet wird
$('r-angebote').addEventListener('click', function () { zeige(''); }, true);
$('r-alle').addEventListener('click', function () { zeige(''); }, true);

var DATEN = null;
function laden() {
  if (lokal) {
    bereich.innerHTML = '<div class="hinweis">Einkäufe und Rechnungen brauchen den Server (PHP und Datenbank). Sie funktionieren auf preise.kaipel.at, nicht in der lokalen Vorschau.</div>';
    return;
  }
  bereich.innerHTML = '<div class="hinweis">Einkäufe werden geladen …</div>';
  holeJson('einkaeufe.php').then(function (d) { DATEN = d; zeichne(); }, function (e) {
    bereich.innerHTML = '<div class="hinweis">Einkäufe konnten nicht geladen werden: ' + esc(e.message) + '</div>';
  });
}

function zeichne() {
  var d = DATEN, g = d.gesamt, h = '';
  // Hochladen
  h += '<div class="ek-karte"><div class="ek-upload"><label class="knopf">📷 Rechnung fotografieren<input type="file" id="ek-foto" accept="image/*" capture="environment"></label>' +
       '<label class="knopf knopf-zwei">📄 Datei wählen<input type="file" id="ek-datei" accept="image/*,application/pdf" multiple></label>' +
       '<span id="ek-status" style="color:var(--leise);font-size:13px">Foto oder PDF. Ausgewertet wird in Claude Code („werte die neuen Rechnungen aus“).</span></div>' +
       '<div id="ek-vorschau" class="ek-vorschau" hidden></div></div>';
  // Summen
  var quote = g.summe + g.ersparnis > 0 ? 100 * g.ersparnis / (g.summe + g.ersparnis) : 0;
  h += '<div class="ek-karte ek-summen">' +
       '<div class="kz"><span>Gespart gesamt</span><b class="ek-gut">' + euro(g.ersparnis) + '</b><span>' + Math.round(quote) + ' % vom Normalpreis</span></div>' +
       '<div class="kz"><span>Ausgegeben</span><b>' + euro(g.summe) + '</b><span>' + g.einkaeufe + ' ausgewertete Einkäufe</span></div>' +
       (d.monate.length ? '<div class="kz"><span>Dieser Monat (' + esc(d.monate[0].monat) + ')</span><b class="ek-gut">' + euro(d.monate[0].ersparnis) + '</b><span>gespart bei ' + euro(d.monate[0].summe) + '</span></div>' : '') +
       '</div>';
  // Zum Normalpreis gekauft (haeufig) - mit Hinweis, wenn gerade irgendwo in Aktion
  var normal = {};
  d.rechnungen.forEach(function (r) { r.positionen.forEach(function (p) { if (p.aktion) return; var k = p.artikel_id || ('#' + p.name_bon); var e = normal[k] || (normal[k] = { id: p.artikel_id, name: p.name_bon, n: 0, summe: 0, zuletzt: r.datum }); e.n += +p.menge || 1; e.summe += +p.gesamt || 0; if (r.datum > e.zuletzt) e.zuletzt = r.datum; }); });
  var nl = Object.keys(normal).map(function (k) { return normal[k]; }).sort(function (a, b) { return b.summe - a.summe; }).slice(0, 15);
  if (nl.length) {
    h += '<div class="ek-karte"><b>Zum Normalpreis gekauft</b> <span style="color:var(--leise);font-size:13px">– hier lohnt es sich, auf Aktionen zu achten</span><ul class="ek-normal">';
    nl.forEach(function (e) {
      var z = e.id && window.PT && window.PT.SUCHE_ID[e.id];
      var jetzt = z && z[6] != null ? ' <span class="badge b-echt">jetzt in Aktion: ' + euro(z[6]) + '</span>' : '';
      h += '<li>' + (e.id ? '<a data-artikel="' + esc(e.id) + '">' + esc(e.name) + '</a>' : esc(e.name)) + ' <small>' + (+e.n.toFixed(2)) + '× · ' + euro(e.summe) + ' · zuletzt ' + datum(e.zuletzt) + '</small>' + jetzt + '</li>';
    });
    h += '</ul></div>';
  }
  // Rechnungen
  if (!d.rechnungen.length) h += '<div class="hinweis">Noch keine Rechnungen. Lade oben die erste hoch.</div>';
  d.rechnungen.forEach(function (r) {
    h += '<details class="ek-karte ek-rechnung"' + (OFFEN_RECHNUNG === r.id ? ' open' : '') + '><summary><div><div><b>' + (r.datum ? datum(r.datum) : 'Hochgeladen ' + datum(r.hochgeladen)) + '</b> ' + marktHtml(r.markt) + '</div>' +
         '<div class="meta">' + (r.filiale ? '<span>' + esc(r.filiale) + '</span>' : '') + (r.status !== 'ausgewertet' ? '<span class="ek-status">wartet auf Auswertung</span>' : '<span>' + r.positionen.length + ' Positionen</span>') + '</div></div>' +
         '<div class="rechts">' + (r.summe != null ? '<b>' + euro(r.summe) + '</b>' : '') + (r.ersparnis ? '<div class="ek-gut">−' + euro(r.ersparnis) + ' gespart</div>' : '') + '</div></summary>';
    if (r.positionen.length) {
      h += '<table class="ek-pos"><tr><th>Artikel</th><th class="z">Menge</th><th class="z">Bezahlt</th><th class="z">Rabatt</th></tr>';
      r.positionen.forEach(function (p) {
        var name = p.artikel_id ? '<a data-artikel="' + esc(p.artikel_id) + '">' + esc(p.name_bon) + '</a>' : esc(p.name_bon);
        var zu = '<button class="ek-zuordnen' + (p.artikel_id ? '' : ' offen') + '" data-zuordnen="' + p.id + '" data-rechnung="' + r.id + '" title="' + (p.artikel_id ? 'Zuordnung ändern' : 'Artikel zuordnen') + '">' + (p.artikel_id ? '✎' : 'zuordnen') + '</button>';
        h += '<tr><td>' + name + (p.aktion ? ' <span class="badge b-echt">Aktion</span>' : '') + ' ' + zu + '</td><td class="z">' + (+(+p.menge).toFixed(3)) + (p.einheit && p.einheit !== 'stk' ? ' ' + esc(p.einheit) : '') + '</td><td class="z">' + euro(p.gesamt) + '</td><td class="z">' + (p.rabatt ? '−' + euro(p.rabatt) : '') + '</td></tr>';
      });
      h += '</table>';
    }
    if (r.notiz) h += '<p style="color:var(--leise);font-size:13px">' + esc(r.notiz) + '</p>';
    h += '<div class="ek-aktionen"><a href="' + API + 'datei.php?id=' + r.id + '" target="_blank" rel="noopener">Scan ansehen ↗</a><button data-loeschen="' + r.id + '">Rechnung löschen</button></div></details>';
  });
  bereich.innerHTML = h;
  $('ek-datei').onchange = function () { hochladen(Array.prototype.slice.call(this.files)); };
  $('ek-foto').onchange = function () { var f = this.files[0]; this.value = ''; if (f) fotoDazu(f); };
  if (FOTOS.length) zeigeVorschau();
}

// ------------------------------------------------------------------ Rechnung fotografieren
// Lange Rechnungen: mehrere Fotos nacheinander, sie werden untereinander zu einem Bild zusammengesetzt.
// Vor dem Hochladen verkleinert (schneller Upload im Geschaeft, Text bleibt gut lesbar).
var FOTOS = [];   // geladene Bilder (HTMLImageElement / ImageBitmap) in Reihenfolge
function bildLaden(datei) {
  if (window.createImageBitmap) return createImageBitmap(datei, { imageOrientation: 'from-image' }).catch(function () { return bildLadenAlt(datei); });
  return bildLadenAlt(datei);
}
function bildLadenAlt(datei) {
  return new Promise(function (ok, fehler) {
    var url = URL.createObjectURL(datei), img = new Image();
    img.onload = function () { ok(img); }; img.onerror = function () { URL.revokeObjectURL(url); fehler(new Error('Foto konnte nicht gelesen werden')); };
    img.src = url;
  });
}
function fotoDazu(datei) {
  var st = $('ek-status'); if (st) st.textContent = 'Foto wird vorbereitet …';
  bildLaden(datei).then(function (b) { FOTOS.push(b); zeigeVorschau(); }, function (e) {
    // Kann der Browser das Format nicht anzeigen (z. B. HEIC), die Datei unveraendert hochladen
    if (st) st.textContent = e.message + ' – wird unverändert hochgeladen.';
    hochladen([datei]);
  });
}
function zusammensetzen() {
  // gemeinsame Breite: schmalstes Foto, hoechstens 1600 px; Gesamthoehe fuer Handy-Browser begrenzt
  var breite = Math.min(1600, Math.min.apply(null, FOTOS.map(function (b) { return b.width; })));
  var hoehen = FOTOS.map(function (b) { return Math.round(b.height * breite / b.width); });
  var gesamt = hoehen.reduce(function (s, x) { return s + x; }, 0);
  // ein Foto: laengste Seite hoechstens 2600 px; mehrere: Hoehe hoechstens 14000 px;
  // dazu hoechstens 16 Mio. Bildpunkte (Grenze von Safari am iPhone)
  var f = FOTOS.length === 1 ? Math.min(1, 2600 / Math.max(breite, gesamt)) : Math.min(1, 14000 / gesamt);
  f = Math.min(f, Math.sqrt(16e6 / (breite * gesamt)));
  var c = document.createElement('canvas');
  c.width = Math.round(breite * f); c.height = Math.round(gesamt * f);
  var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  var y = 0;
  FOTOS.forEach(function (b, i) { var h = Math.round(hoehen[i] * f); ctx.drawImage(b, 0, y, c.width, h); y += h; });
  return new Promise(function (ok) { c.toBlob(function (blob) { ok(blob); }, 'image/jpeg', 0.85); });
}
function zeigeVorschau() {
  var box = $('ek-vorschau'); if (!box) return;
  box.hidden = !FOTOS.length;
  if (!FOTOS.length) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="ek-bilder" id="ek-bilder"></div>' +
    '<div class="ek-aktionen"><button class="ek-haupt" id="ek-senden">⬆ Rechnung hochladen' + (FOTOS.length > 1 ? ' (' + FOTOS.length + ' Fotos)' : '') + '</button>' +
    '<label class="ek-weiter">＋ Weiteres Foto (lange Rechnung)<input type="file" id="ek-foto2" accept="image/*" capture="environment" hidden></label>' +
    '<button id="ek-verwerfen">Verwerfen</button></div>' +
    '<p style="color:var(--leise);font-size:12px;margin:6px 0 0">Tipp: Rechnung flach hinlegen, gut ausleuchten. Bei langen Rechnungen von oben nach unten in Teilen fotografieren – die Fotos werden zusammengesetzt.</p>';
  FOTOS.forEach(function (b) {
    var c = document.createElement('canvas'), h = 160, w = Math.round(b.width * h / b.height);
    c.width = w; c.height = h; c.getContext('2d').drawImage(b, 0, 0, w, h);
    $('ek-bilder').appendChild(c);
  });
  var st = $('ek-status'); if (st) st.textContent = 'Foto bereit. Lesbar? Dann hochladen – oder weiteres Foto anfügen.';
  $('ek-foto2').onchange = function () { var f = this.files[0]; this.value = ''; if (f) fotoDazu(f); };
  $('ek-verwerfen').onclick = function () { FOTOS = []; zeigeVorschau(); var s = $('ek-status'); if (s) s.textContent = 'Verworfen.'; };
  $('ek-senden').onclick = function () {
    this.disabled = true; var s = $('ek-status'); if (s) s.textContent = 'Wird hochgeladen …';
    zusammensetzen().then(function (blob) {
      FOTOS = [];
      var name = 'rechnung-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.jpg';
      hochladen([new File([blob], name, { type: 'image/jpeg' })]);
    });
  };
}

function hochladen(dateien) {
  if (!dateien.length) return;
  var st = $('ek-status'), fertig = 0, fehler = [];
  st.textContent = 'Lade ' + dateien.length + ' Datei(en) hoch …';
  dateien.reduce(function (p, f) {
    return p.then(function () {
      var fd = new FormData(); fd.append('datei', f);
      return holeJson('upload.php', { method: 'POST', body: fd }).then(function () { fertig++; }, function (e) { fehler.push(f.name + ': ' + e.message); });
    });
  }, Promise.resolve()).then(function () {
    laden();
    setTimeout(function () { var s = $('ek-status'); if (s) s.textContent = fertig + ' hochgeladen' + (fehler.length ? ', Fehler: ' + fehler.join('; ') : '') + '. Zum Auswerten in Claude Code Bescheid sagen.'; }, 300);
  });
}

bereich.addEventListener('click', function (ev) {
  var a = ev.target.closest('[data-artikel]');
  if (a) { ev.preventDefault(); var id = a.dataset.artikel; if (window.PT) window.PT.ladeSuche().then(function () { window.PT.oeffne(id); }); return; }
  var zb = ev.target.closest('[data-zuordnen]');
  if (zb) { ev.preventDefault(); zuordnen(+zb.dataset.zuordnen, +zb.dataset.rechnung); return; }
  var l = ev.target.closest('[data-loeschen]');
  if (l && confirm('Rechnung samt Scan endgültig löschen?')) holeJson('einkaeufe.php?loeschen=' + l.dataset.loeschen, { method: 'POST' }).then(laden, function (e) { alert(e.message); });
});

// ------------------------------------------------------------------ Bon-Position haendisch zuordnen
var OFFEN_RECHNUNG = null;   // nach dem Neuladen dieselbe Rechnung wieder aufklappen
// Vergleichsschluessel wie auf dem Server (bonSchluessel in api/db.php)
function bonKey(markt, name) { return (markt || '') + '|' + String(name).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 150); }
function bonRegel(d, markt, name) {
  var k = bonKey(markt, name), t = null;
  (d && d.bonnamen || []).forEach(function (b) { if ((b.markt || '') + '|' + b.schluessel === k) t = b.artikel_id; });
  return t;
}
function zuordnen(posId, rechnungId) {
  var PT = window.PT; if (!PT || !DATEN) return;
  var r = DATEN.rechnungen.filter(function (x) { return x.id === rechnungId; })[0]; if (!r) return;
  var p = r.positionen.filter(function (x) { return x.id === posId; })[0]; if (!p) return;
  // wie oft kommt dieselbe Bon-Bezeichnung im selben Markt vor (alle Rechnungen)?
  var gleich = 0, key = bonKey(r.markt, p.name_bon);
  DATEN.rechnungen.forEach(function (x) { if ((x.markt || '') === (r.markt || '')) x.positionen.forEach(function (y) { if (bonKey(x.markt, y.name_bon) === key) gleich++; }); });
  var gemerkt = bonRegel(DATEN, r.markt, p.name_bon);
  var stueck = p.einzelpreis != null ? p.einzelpreis : (p.menge ? p.gesamt / p.menge : p.gesamt);
  // Bon-Kuerzel als Startwert: Zahlen und Einheiten weg ("COKE ZERO0,5" -> "coke zero")
  var start = String(p.name_bon).toLowerCase().replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2').replace(/\d+([.,]\d+)?\s*(kg|g|l|ml|cl)?\b/g, ' ').replace(/[^a-zäöüß*]+/g, ' ').trim();
  PT.zeigeBlatt('<button class="zu" id="zu" aria-label="Schließen">×</button><h2>Bon-Position zuordnen</h2>' +
    '<div class="scan-produkt"><b>' + esc(p.name_bon) + '</b> · ' + (+(+p.menge).toFixed(3)) + (p.einheit && p.einheit !== 'stk' ? ' ' + esc(p.einheit) : ' ×') + ' · ' + euro(stueck) + (p.einheit === 'kg' ? ' / kg' : ' je Stück') + ' · ' + marktHtml(r.markt) + ' ' + datum(r.datum) +
    (p.artikel_id ? '<br><small>Derzeit: ' + esc((PT.SUCHE_ID[p.artikel_id] || [null, p.artikel_id])[1]) + '</small>' : '<br><small>Noch keinem Artikel zugeordnet</small>') + '</div>' +
    '<form class="scan-form" id="zo-form"><input id="zo-text" autocomplete="off" value="' + esc(start) + '" placeholder="Artikel suchen, z. B. coca cola zero" aria-label="Artikel suchen"><button>Suchen</button></form>' +
    '<label style="font-size:13px;color:var(--leise);display:flex;gap:6px;align-items:center"><input type="checkbox" id="zo-alle"> auch in anderen Märkten suchen</label>' +
    '<label style="font-size:13px;display:flex;gap:6px;align-items:flex-start;margin-top:4px"><input type="checkbox" id="zo-merken" checked> <span>„' + esc(p.name_bon) + '“ bei ' + esc(MARKT[r.markt] || r.markt || 'diesem Markt') + ' merken: gilt für ' + (gleich > 1 ? 'alle ' + gleich + ' Käufe' : 'diesen Kauf') + ' und künftige Rechnungen' +
      (gemerkt ? ' <small style="color:var(--leise)">(bisher gemerkt: ' + (gemerkt === '-' ? 'kein Artikel' : esc((PT.SUCHE_ID[gemerkt] || [null, gemerkt])[1])) + ')</small>' : '') + '</span></label>' +
    '<div id="zo-liste" class="scan-status">Wird geladen …</div>' +
    '<div class="ek-aktionen">' + (p.artikel_id || gemerkt ? '<button id="zo-weg">Zuordnung entfernen</button>' : '') +
    (gemerkt !== '-' ? '<button id="zo-kein" title="z. B. Frischtheke, Obst lose – wird in „Meine Artikel“ ausgeblendet">Kein Artikel im Sortiment – ausblenden</button>' : '') + '</div>');
  $('zu').onclick = PT.schliesse;
  function suche() {
    PT.ladeSuche().then(function (S) {
      var q = PT.vglWoerter($('zo-text').value), alle = $('zo-alle').checked || !r.markt;
      if (!q.length) { $('zo-liste').innerHTML = 'Suchbegriff eingeben.'; return; }
      var l = S.filter(function (z) {
        if (!alle && z[2] !== r.markt) return false;
        var w = PT.vglWoerter(z[1] + ' ' + (z[9] || ''));
        return q.every(function (t) { return w.some(function (x) { return x.indexOf(t) === 0; }); });
      });
      // aehnlicher Preis zuerst (Stueckpreis bzw. kg-Preis wie am Bon), dann kuerzere Namen
      // Groessen am Bon ("0,5", "250G", "1,5L") -> passende Packungen bevorzugen
      var groessen = [];
      String(p.name_bon).replace(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)?/gi, function (_, n, e) {
        var v = parseFloat(n.replace(',', '.')); e = (e || '').toLowerCase();
        if (e === 'g' || e === 'ml') v /= 1000; else if (e === 'cl') v /= 100;
        if (v > 0) groessen.push(v);
      });
      function abstand(z) {
        var pr = z[6] != null ? z[6] : z[5]; if (p.einheit === 'kg' && z[8] === 'kg' && z[7] > 0) pr = pr / z[7];
        var passt = groessen.some(function (g) { return Math.abs(z[7] - g) <= g * 0.02; });
        return Math.abs(Math.log((pr || 1) / (stueck || 1))) - (passt ? 1 : 0);
      }
      l.sort(function (a, b) { return abstand(a) - abstand(b) || a[1].length - b[1].length; });
      $('zo-liste').className = '';
      var zeige = function () { $('zo-liste').innerHTML = l.length ? '<ul class="scan-liste mit-bild">' + l.slice(0, 25).map(function (z) {
        var pr = z[6] != null ? z[6] : z[5];
        return '<li>' + PT.bild(z[0]) + '<div class="nm">' + esc(z[1]) + '</div><div class="mt">' + marktHtml(z[2]) + '<span>' + PT.packung(z[7], z[8]) + '</span><span>' + euro(pr) + (z[6] != null ? ' (Aktion)' : '') + '</span>' + (z[0] === p.artikel_id ? '<span class="badge b-echt">aktuell</span>' : '') + '</div>' +
          '<button class="scan-knopf2" data-wahl="' + esc(z[0]) + '">Zuordnen</button></li>';
      }).join('') + '</ul>' + (l.length > 25 ? '<p class="scan-status">' + (l.length - 25) + ' weitere – Suche genauer machen.</p>' : '')
        : '<p class="scan-status">Nichts gefunden' + (alle ? '' : ' bei ' + esc(MARKT[r.markt] || r.markt) + ' – Häkchen „auch in anderen Märkten“ setzen oder anders suchen') + '.</p>'; };
      zeige();
      // Bilder stecken in den Kategorie-Dateien: fuer die angezeigten Treffer nachladen, dann neu zeichnen
      var ids = l.slice(0, 25).map(function (z) { return z[0]; });
      if (ids.some(function (id) { return !PT.POOL[id] || PT.POOL[id].kompakt; })) PT.ladeVoll(ids).then(function () { if ($('zo-liste')) zeige(); });
    });
  }
  function speichere(aid) {
    var merken = $('zo-merken').checked;
    if (aid === '-' && !merken) { alert('„Ausblenden“ wirkt nur zusammen mit „merken“.'); return; }
    holeJson('einkaeufe.php?zuordnen=' + posId, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ artikel_id: aid, merken: merken }) })
      .then(function () {
        OFFEN_RECHNUNG = rechnungId; PT.schliesse(); laden();
        if (MEINE) ladeMeine();   // "Meine Artikel" mit der neuen Zuordnung neu aufbauen
      }, function (e) { alert('Speichern fehlgeschlagen: ' + e.message); });
  }
  $('zo-form').onsubmit = function (ev) { ev.preventDefault(); suche(); };
  $('zo-alle').onchange = suche;
  $('zo-liste').onclick = function (ev) { var b = ev.target.closest('[data-wahl]'); if (b) speichere(b.dataset.wahl); };
  if ($('zo-weg')) $('zo-weg').onclick = function () { speichere(null); };
  if ($('zo-kein')) $('zo-kein').onclick = function () { speichere('-'); };
  suche();
}

// ------------------------------------------------------------------ Reiter "Meine Artikel"
// Alle Artikel, die auf ausgewerteten Rechnungen einem Artikel zugeordnet sind, gegen aktuelle und
// kommende Aktionen sowie gegen dieselbe Ware in anderen Maerkten pruefen.
var MA_FILTER = '';
var MA_REIHE = { aktion: 0, bald: 1, anderswo: 2, normal: 3, weg: 4 };
function warte(f) { if (window.PT) f(window.PT); else setTimeout(function () { warte(f); }, 100); }

function sammleMeine(d) {
  var A = {}, ohne = {};
  d.rechnungen.forEach(function (r) {
    if (r.status !== 'ausgewertet') return;
    r.positionen.forEach(function (p) {
      if (!(+p.gesamt > 0) && !(+p.rabatt > 0)) return;   // Pfand-Rueckgabe, Gratis ohne Wert
      if (!p.artikel_id) {
        if (/pfand/i.test(p.name_bon)) return;
        if (bonRegel(d, r.markt, p.name_bon) === '-') return;   // bewusst "kein Artikel" (ausgeblendet)
        var k = bonKey(r.markt, p.name_bon);
        var o = ohne[k] || (ohne[k] = { name: p.name_bon, markt: r.markt, n: 0 }); o.n++;
        if (!o.datum || String(r.datum) >= o.datum) { o.datum = String(r.datum); o.pos = p.id; o.rechnung = r.id; }
        return;
      }
      var e = A[p.artikel_id] || (A[p.artikel_id] = { id: p.artikel_id, name: p.name_bon, kaeufe: [] });
      var menge = +p.menge || 1;
      e.kaeufe.push({ datum: r.datum, markt: r.markt, menge: menge, einheit: p.einheit, aktion: !!+p.aktion, pos: p.id, rechnung: r.id, bon: p.name_bon,
        stueck: p.einzelpreis != null ? +p.einzelpreis : +p.gesamt / menge });
    });
  });
  return { liste: Object.keys(A).map(function (k) { return A[k]; }), ohne: Object.keys(ohne).map(function (k) { return ohne[k]; }) };
}

function tageZwischen(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }

function bewerteMeinen(PT, e) {
  e.kaeufe.sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
  var letzt = e.letzt = e.kaeufe[e.kaeufe.length - 1];
  var tage = []; e.kaeufe.forEach(function (k) { if (tage.indexOf(k.datum) < 0) tage.push(k.datum); });
  e.mal = tage.length;
  e.menge = e.kaeufe.reduce(function (s, k) { return s + k.menge; }, 0);
  e.bestBezahlt = Math.min.apply(null, e.kaeufe.map(function (k) { return k.stueck; }));
  if (tage.length >= 2) {
    e.rhythmus = Math.max(1, Math.round(tageZwischen(tage[0], tage[tage.length - 1]) / (tage.length - 1)));
    e.faellig = Date.parse(tage[tage.length - 1]) + e.rhythmus * 864e5;
  }
  var r = PT.POOL[e.id], z = PT.SUCHE_ID[e.id];
  e.r = r && !r.kompakt ? r : null;
  if (!e.r && !z) { e.status = 'weg'; return e; }
  e.markt = z ? z[2] : (e.r ? e.r.a.m : letzt.markt);
  var gesehen = e.r ? e.r.a.z : z[11];
  e.standWort = PT.standWort(e.markt, gesehen);
  e.stand = PT.altStand(gesehen, e.markt);   // zuletzt gesehener Preis (Spar ohne Aktion)
  e.anzeige = e.r ? e.r.a.n : z[1];
  var q = e.r ? e.r.q : z[7], einh = e.r ? e.r.a.e : z[8];
  e.packung = q ? PT.packung(q, einh) : '';
  if (e.r) {
    e.inAktion = e.r.inAktion && !e.r.abgelaufen;
    e.normal = e.r.normal;
    e.jetzt = e.inAktion ? e.r.bezahlt : e.r.normal;   // abgelaufene Aktion: wieder Normalpreis
    e.bewertung = e.inAktion ? e.r.bewertung : null;
    e.vorschau = e.r.vorschau ? { ab: e.r.av, p: e.r.a.vp } : null;
    e.zeit = e.inAktion || e.vorschau ? PT.zeitraum(e.r) : null;
    // Tiefstpreis je Packung seit Beginn der Aufzeichnung (nur mit genug Verlauf aussagekraeftig)
    if (e.r.genugDaten && e.r.tage && e.r.tage.length) e.tief = Math.min.apply(null, e.r.tage.map(function (t) { return t.bezahltE; })) * e.r.q;
  } else {
    e.jetzt = z[6] != null ? z[6] : z[5]; e.normal = z[5]; e.inAktion = z[6] != null;
  }
  // Bon-Preis je kg mit Artikel je kg vergleichen, sonst je Stueck
  e.jetztVgl = letzt.einheit === 'kg' && einh === 'kg' && q > 0 ? e.jetzt / q : e.jetzt;
  e.vsLetzt = letzt.stueck > 0 && e.jetztVgl != null ? 100 * (e.jetztVgl / letzt.stueck - 1) : null;
  var v = PT.vergleich(e.id);
  e.anderswo = v && v.billiger ? { id: v.billiger.id, m: v.billiger.m, p: v.billiger.p, aktion: v.billiger.aktion, spar: v.nachteil } : null;
  e.vorrat = !!(e.inAktion && (e.bewertung === 'echt' || (e.tief != null && e.jetzt <= e.tief * 1.005 && e.jetzt < e.normal - 0.004)));
  e.status = e.inAktion ? 'aktion' : e.vorschau ? 'bald' : e.anderswo ? 'anderswo' : 'normal';
  return e;
}

function maZahl(n) { var s = $('ma-zahl'); if (!s) return; s.hidden = !n; s.textContent = n || ''; knopfM.title = n ? n + ' deiner Artikel gerade in Aktion' : ''; }

function ladeMeine() {
  if (lokal) {
    bereichM.innerHTML = '<div class="hinweis">„Meine Artikel“ braucht die ausgewerteten Rechnungen vom Server. Das funktioniert auf preise.kaipel.at, nicht in der lokalen Vorschau.</div>';
    return;
  }
  if (!bereichM.innerHTML) bereichM.innerHTML = '<div class="hinweis">Deine Artikel werden geladen …</div>';
  warte(function (PT) {
    var M;
    holeJson('einkaeufe.php').then(function (d) { DATEN = d; return PT.ladeSuche(); }).then(function () {
      M = sammleMeine(DATEN);
      return PT.ladeVoll(M.liste.map(function (e) { return e.id; }));
    }).then(function () {
      M.liste.forEach(function (e) { bewerteMeinen(PT, e); });
      M.liste.sort(function (a, b) { return MA_REIHE[a.status] - MA_REIHE[b.status] || (b.vorrat - a.vorrat) || b.mal - a.mal || b.menge - a.menge; });
      MEINE = M; zeichneMeine();
    }, function (e) { bereichM.innerHTML = '<div class="hinweis">Deine Artikel konnten nicht geladen werden: ' + esc(e.message) + '</div>'; });
  });
}
var MEINE = null;

function zeichneMeine() {
  var PT = window.PT, M = MEINE, L = M.liste, h = '';
  var zahl = function (s) { return L.filter(function (e) { return e.status === s; }).length; };
  var nAkt = zahl('aktion'), nBald = zahl('bald'), nAnd = zahl('anderswo'), nVorrat = L.filter(function (e) { return e.vorrat; }).length;
  maZahl(nAkt);
  h += '<div class="ek-karte"><b>Meine Artikel</b> <span class="ma-leise">– ' + L.length + ' Artikel aus deinen Rechnungen, laufend gegen Aktionen geprüft</span>' +
    '<div class="ek-summen" style="margin-top:8px">' +
    '<div class="kz"><span>Jetzt in Aktion</span><b class="ek-gut">' + nAkt + '</b><span>' + (nVorrat ? nVorrat + '× Vorrat-Tipp' : 'bei deinem Markt') + '</span></div>' +
    '<div class="kz"><span>Demnächst in Aktion</span><b>' + nBald + '</b><span>laut Vorschau der Märkte</span></div>' +
    '<div class="kz"><span>Anderswo günstiger</span><b>' + nAnd + '</b><span>gleiche Ware, anderer Markt</span></div></div>' +
    '<div class="ma-chips" role="group" aria-label="Filter">' +
    [['', 'Alle (' + L.length + ')'], ['aktion', 'In Aktion (' + nAkt + ')'], ['vorrat', 'Vorrat-Tipps (' + nVorrat + ')'], ['bald', 'Demnächst (' + nBald + ')'], ['anderswo', 'Anderswo günstiger (' + nAnd + ')']]
      .map(function (c) { return '<button data-mafilter="' + c[0] + '" aria-pressed="' + (MA_FILTER === c[0]) + '">' + c[1] + '</button>'; }).join('') +
    '</div></div>';
  var zeigen = L.filter(function (e) { return !MA_FILTER || (MA_FILTER === 'vorrat' ? e.vorrat : e.status === MA_FILTER); });
  if (!L.length) h += '<div class="hinweis">Noch keine zugeordneten Artikel. Sobald Rechnungen ausgewertet sind, erscheinen deine Artikel hier.</div>';
  else if (!zeigen.length) h += '<div class="hinweis">Gerade nichts in dieser Auswahl.</div>';
  h += '<ul class="ma-liste">' + zeigen.map(function (e) { return zeileMeine(PT, e); }).join('') + '</ul>';
  if (M.ohne.length) {
    M.ohne.sort(function (a, b) { return b.n - a.n || String(a.name).localeCompare(b.name, 'de'); });
    h += '<details class="ek-karte" open><summary><b>' + M.ohne.length + ' Bon-Positionen ohne Artikel</b> <span class="ma-leise">– abgekürzte Bon-Namen hier einem Artikel zuordnen, dann werden sie mitgeprüft. Die Zuordnung wird gemerkt und gilt auch für künftige Rechnungen. Was es online nicht gibt (Obst lose, Frischtheke), kannst du ausblenden.</span></summary>' +
      '<ul class="ek-normal">' + M.ohne.map(function (o) { return '<li>' + esc(o.name) + ' ' + marktHtml(o.markt) + (o.n > 1 ? ' <small>' + o.n + '×</small>' : '') +
        ' <button class="ek-zuordnen offen" data-zuordnen="' + o.pos + '" data-rechnung="' + o.rechnung + '">zuordnen</button></li>'; }).join('') + '</ul></details>';
  }
  bereichM.innerHTML = h;
}

function zeileMeine(PT, e) {
  var l = e.letzt;
  var meta = [];
  meta.push(e.mal + '× gekauft' + (e.menge > e.mal && l.einheit !== 'kg' ? ' (' + (+e.menge.toFixed(2)) + ' Stk)' : ''));
  meta.push('zuletzt ' + datum(l.datum) + ' um ' + euro(l.stueck) + (l.einheit === 'kg' ? '/kg' : '') + (l.aktion ? ' (Aktion)' : ''));
  if (e.bestBezahlt < l.stueck - 0.004) meta.push('dein bester Preis ' + euro(e.bestBezahlt));
  if (e.rhythmus) {
    var rest = Math.round((e.faellig - PT.HEUTE) / 864e5);
    meta.push('etwa alle ' + e.rhythmus + ' Tage' + (rest <= 3 ? ' · <b>bald wieder fällig</b>' : ''));
  }
  var st = [];
  if (e.status === 'weg') st.push('<span class="ma-leise">Derzeit nicht in den Marktdaten</span>');
  if (e.inAktion) {
    var proz = e.normal > 0 ? 100 * (e.jetzt / e.normal - 1) : null;
    st.push('<span class="badge b-echt">Aktion' + (proz != null && proz < -0.5 ? ' ' + PT.prozent(proz) : '') + '</span>');
    if (e.bewertung) st.push('<span class="badge b-' + e.bewertung + '">' + esc(PT.BEWERTUNG_TEXT[e.bewertung] || e.bewertung) + '</span>');
    if (e.vorrat) st.push('<span class="badge ma-vorrat" title="' + (e.tief != null && e.jetzt <= e.tief * 1.005 ? 'Tiefster Preis seit Beginn der Aufzeichnung' : 'Deutlich unter dem üblichen Preis') + '">📦 Vorrat anlegen</span>');
  }
  if (e.zeit) st.push('<span class="zeit ' + e.zeit.klasse + '">' + esc(e.zeit.text) + '</span>');
  if (e.anderswo) st.push('<a class="badge b-maessig" data-artikel="' + esc(e.anderswo.id) + '">Bei ' + esc(MARKT[e.anderswo.m] || e.anderswo.m) + ' ' + euro(e.anderswo.p) + (e.anderswo.aktion ? ' (Aktion)' : '') + ' · ' + euro(e.anderswo.spar) + ' billiger</a>');
  if (!st.length) st.push('<span class="ma-leise">Derzeit kein Angebot</span>');
  var preis = '';
  if (e.jetzt != null) {
    preis = '<b' + (e.inAktion ? ' class="ek-gut"' : '') + '>' + euro(e.jetzt) + '</b>' + (e.inAktion && e.normal > e.jetzt + 0.004 ? '<s>' + euro(e.normal) + '</s>' : '');
    if (e.vsLetzt != null && Math.abs(e.vsLetzt) >= 1) preis += '<small' + (e.vsLetzt < 0 ? ' class="ek-gut"' : '') + '>' + PT.prozent(e.vsLetzt) + ' zu deinem letzten Kauf</small>';
  }
  return '<li class="ma-z' + (e.status === 'aktion' ? ' ma-aktion' : e.status === 'bald' ? ' ma-bald' : '') + '">' + PT.bild(e.id) +
    '<div><a data-artikel="' + esc(e.id) + '">' + esc(e.anzeige || e.name) + '</a>' +
    ' <button class="ek-zuordnen" data-zuordnen="' + l.pos + '" data-rechnung="' + l.rechnung + '" title="Bon: „' + esc(l.bon) + '“ – Zuordnung ändern">✎</button>' +
    '<div class="ma-meta">' + marktHtml(e.markt || l.markt) + (e.packung ? '<span>' + esc(e.packung) + '</span>' : '') + (e.stand ? '<span class="ma-leise" title="Zuletzt im Online-Shop gesehen">' + e.standWort + PT.datumKurz(e.stand) + '</span>' : '') + '</div>' +
    '<div class="ma-meta">' + meta.join(' · ') + '</div>' +
    '<div class="ma-status">' + st.join('') + '</div></div>' +
    '<div class="ma-preis">' + preis + '</div></li>';
}

bereichM.addEventListener('click', function (ev) {
  var f = ev.target.closest('[data-mafilter]');
  if (f) { MA_FILTER = f.dataset.mafilter; zeichneMeine(); return; }
  var zb = ev.target.closest('[data-zuordnen]');
  if (zb) { ev.preventDefault(); window.PT.ladeSuche().then(function () { zuordnen(+zb.dataset.zuordnen, +zb.dataset.rechnung); }); return; }
  var a = ev.target.closest('[data-artikel]');
  if (a) { ev.preventDefault(); window.PT.ladeSuche().then(function () { window.PT.oeffne(a.dataset.artikel); }); }
});

// Zahl der Artikel in Aktion schon beim Seitenaufruf am Reiter zeigen, ohne Kategorie-Dateien.
// Jede laufende Aktion steht in angebote.js (beim Start immer geladen und ausgewertet). Der Suchindex taugt dafuer
// nicht: dort steht der letzte Aktionspreis auch dann noch, wenn der Artikel zuletzt vor Tagen gesehen wurde.
if (!lokal) warte(function (PT) {
  holeJson('einkaeufe.php').then(function (d) {
    if (!DATEN) DATEN = d;
    return PT.lade('angebote').then(function () {
      var ids = {};
      sammleMeine(d).liste.forEach(function (e) {
        var r = PT.POOL[e.id];
        if (r && !r.kompakt && r.inAktion && !r.abgelaufen) ids[e.id] = 1;
      });
      if (!MEINE) maZahl(Object.keys(ids).length);
    });
  }).catch(function () {});
});

// ------------------------------------------------------------------ Im Artikel-Detail: eigene Kaeufe und Preisentwicklung seither
window.PT_KAEUFE = function (id, el) {
  if (lokal || !el) return;
  holeJson('einkaeufe.php?artikel=' + encodeURIComponent(id)).then(function (d) {
    if (!d.kaeufe.length) return;
    var r = window.PT && window.PT.POOL[id];
    var jetzt = r ? r.bezahlt : null;
    var h = '<h3>Deine Käufe</h3><table class="ek-pos"><tr><th>Datum</th><th>Markt</th><th class="z">Menge</th><th class="z">je Stück</th><th class="z">heute</th></tr>';
    d.kaeufe.forEach(function (k) {
      var stueck = k.einzelpreis != null ? k.einzelpreis : (k.menge ? k.gesamt / k.menge : k.gesamt);
      var diff = jetzt != null && stueck ? 100 * (jetzt / stueck - 1) : null;
      h += '<tr><td>' + datum(k.datum) + '</td><td>' + marktHtml(k.markt) + '</td><td class="z">' + (+(+k.menge).toFixed(3)) + '</td><td class="z">' + euro(stueck) + (k.aktion ? ' <span class="badge b-echt">Aktion</span>' : '') + '</td><td class="z">' + (diff == null ? '–' : (diff > 0 ? '+' : '') + Math.round(diff) + ' %') + '</td></tr>';
    });
    el.innerHTML = h + '</table>';
  }, function () {});
};
})();
