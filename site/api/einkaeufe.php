<?php
// Lesezugriff fuer die Seite:
//   einkaeufe.php                 -> alle Rechnungen mit Positionen + Summen (Ersparnis gesamt, je Monat)
//   einkaeufe.php?artikel=<id>    -> eigene Kaeufe eines Artikels (fuer das Artikel-Detail)
//   einkaeufe.php?loeschen=<id>   -> Rechnung samt Datei loeschen (POST)
//   einkaeufe.php?zuordnen=<pos>  -> Bon-Position haendisch einem Artikel zuordnen
//        POST {"artikel_id": "..."|null|"-", "merken": true}
//        merken: gilt fuer alle Positionen mit derselben Bon-Bezeichnung im selben Markt und wird fuer kuenftige
//        Rechnungen gespeichert (pt_bonname). "-" = bewusst kein Artikel (ausblenden), null = Zuordnung entfernen.
declare(strict_types=1);
require __DIR__ . '/db.php';
pruefeAnmeldung();
$pdo = db();

if (isset($_GET['zuordnen'])) {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fehler('Nur POST', 405);
    $in = json_decode((string)file_get_contents('php://input'), true);
    if (!is_array($in)) fehler('JSON erwartet');
    $aid = $in['artikel_id'] ?? null;
    if ($aid !== null) {
        $aid = (string)$aid;
        if ($aid !== '-' && !preg_match('/^[a-z]+:[A-Za-z0-9._-]{1,70}$/', $aid)) fehler('Ungültige Artikel-id');
    }
    $st = $pdo->prepare("SELECT p.id, p.name_bon, COALESCE(r.markt, '') AS markt FROM pt_position p JOIN pt_rechnung r ON r.id = p.rechnung_id WHERE p.id = ?");
    $st->execute([(int)$_GET['zuordnen']]);
    $pos = $st->fetch(); if (!$pos) fehler('Unbekannte Position', 404);
    $wert = $aid === '-' ? null : $aid;   // in der Position steht bei "kein Artikel" weiterhin null
    $ids = [(int)$pos['id']];
    if (!empty($in['merken'])) {
        $schl = bonSchluessel($pos['name_bon']);
        $alle = $pdo->prepare("SELECT p.id, p.name_bon FROM pt_position p JOIN pt_rechnung r ON r.id = p.rechnung_id WHERE COALESCE(r.markt, '') = ?");
        $alle->execute([$pos['markt']]);
        foreach ($alle->fetchAll() as $x) if (bonSchluessel($x['name_bon']) === $schl) $ids[] = (int)$x['id'];
        $ids = array_values(array_unique($ids));
        if ($aid === null) $pdo->prepare('DELETE FROM pt_bonname WHERE markt = ? AND schluessel = ?')->execute([$pos['markt'], $schl]);
        else $pdo->prepare('REPLACE INTO pt_bonname (markt, schluessel, name_bon, artikel_id, geaendert) VALUES (?, ?, ?, ?, NOW())')
                 ->execute([$pos['markt'], $schl, mb_substr($pos['name_bon'], 0, 255), $aid]);
    }
    $up = $pdo->prepare('UPDATE pt_position SET artikel_id = ? WHERE id = ?');
    foreach ($ids as $i) $up->execute([$wert, $i]);
    antwort(['ok' => true, 'positionen' => count($ids)]);
}

if (isset($_GET['artikel'])) {
    $st = $pdo->prepare('SELECT p.*, r.datum, r.markt, r.filiale FROM pt_position p JOIN pt_rechnung r ON r.id = p.rechnung_id
                         WHERE p.artikel_id = ? ORDER BY r.datum DESC, p.id DESC');
    $st->execute([(string)$_GET['artikel']]);
    antwort(['kaeufe' => array_map('positionZeile', $st->fetchAll())]);
}

if (isset($_GET['loeschen'])) {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fehler('Nur POST', 405);
    $id = (int)$_GET['loeschen'];
    $st = $pdo->prepare('SELECT datei FROM pt_rechnung WHERE id = ?'); $st->execute([$id]);
    $r = $st->fetch(); if (!$r) fehler('Unbekannte Rechnung', 404);
    $pdo->prepare('DELETE FROM pt_rechnung WHERE id = ?')->execute([$id]);
    @unlink(ablage() . '/' . basename($r['datei']));
    antwort(['ok' => true]);
}

$rech = array_map('rechnungZeile', $pdo->query('SELECT * FROM pt_rechnung ORDER BY COALESCE(datum, DATE(hochgeladen)) DESC, id DESC')->fetchAll());
$pos = [];
foreach ($pdo->query('SELECT * FROM pt_position ORDER BY rechnung_id, zeile') as $p) $pos[(int)$p['rechnung_id']][] = positionZeile($p);
$summe = 0.0; $ersparnis = 0.0; $monate = [];
foreach ($rech as &$r) {
    $r['positionen'] = $pos[$r['id']] ?? [];
    if ($r['status'] !== 'ausgewertet') continue;
    $summe += (float)$r['summe']; $ersparnis += (float)$r['ersparnis'];
    $m = substr((string)$r['datum'], 0, 7);
    if (!isset($monate[$m])) $monate[$m] = ['monat' => $m, 'summe' => 0.0, 'ersparnis' => 0.0, 'einkaeufe' => 0];
    $monate[$m]['summe'] += (float)$r['summe']; $monate[$m]['ersparnis'] += (float)$r['ersparnis']; $monate[$m]['einkaeufe']++;
}
unset($r);
krsort($monate);
$bonnamen = $pdo->query('SELECT markt, schluessel, name_bon, artikel_id FROM pt_bonname ORDER BY markt, schluessel')->fetchAll();
antwort(['bonnamen' => $bonnamen, 'rechnungen' => $rech,'gesamt' => ['summe' => round($summe, 2), 'ersparnis' => round($ersparnis, 2), 'einkaeufe' => count(array_filter($rech, fn($r) => $r['status'] === 'ausgewertet'))], 'monate' => array_values($monate)]);
