<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

const EVENTS_FEED = 'https://api-v3.tourinsoft.com/api/syndications/mto.tourinsoft.com/c6ab1c9e-f594-463e-b036-5a029197f3a9?format=json';
const EVENTS_KEY = 'events_qc';
const EVENTS_TTL = 21600;
const EVENTS_WINDOW_DAYS = 60;

date_default_timezone_set('America/Toronto');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    lf_json(405, ['error' => 'method_not_allowed']);
}

/** The feed is ~9 MB; decode one event at a time to keep memory low on shared hosting. */
function events_chunks(string $raw): Generator
{
    $needle = '{"SyndicObjectID":';
    $pos = strpos($raw, $needle);
    while ($pos !== false) {
        $next = strpos($raw, $needle, $pos + 1);
        if ($next === false) {
            $end = strrpos($raw, ']');
            $chunk = substr($raw, $pos, ($end !== false && $end > $pos ? $end : strlen($raw)) - $pos);
        } else {
            $chunk = substr($raw, $pos, $next - $pos);
        }
        yield rtrim($chunk, " \r\n\t,");
        $pos = $next;
    }
}

function events_pick(array $e, string $today, string $horizon): ?array
{
    $geo = $e['Geolocalisations'][0] ?? null;
    if (!is_array($geo)) {
        return null;
    }
    $lat = (float) ($geo['Latitude'] ?? 0);
    $lon = (float) ($geo['Longitude'] ?? 0);
    if ($lat < 40 || $lat > 65 || $lon < -85 || $lon > -55) {
        return null;
    }

    $start = null;
    $end = null;
    foreach ((array) ($e['PeriodeOuvertures'] ?? []) as $p) {
        if (!is_array($p)) {
            continue;
        }
        $s = substr((string) ($p['Datedebut'] ?? ''), 0, 10);
        $f = substr((string) ($p['Datefin'] ?? ''), 0, 10);
        if ($f === '') {
            $f = $s;
        }
        if ($s === '') {
            $s = $f;
        }
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $f)) {
            continue;
        }
        if ($f >= $today && $s <= $horizon && ($start === null || $s < $start)) {
            $start = $s;
            $end = $f;
        }
    }
    if ($start === null) {
        return null;
    }

    $name = trim(html_entity_decode((string) ($e['SyndicObjectName'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    if ($name === '') {
        return null;
    }
    $addr = is_array($e['Adresses'][0] ?? null) ? $e['Adresses'][0] : [];
    $url = null;
    foreach ((array) ($e['SiteInternets'] ?? []) as $site) {
        if (is_array($site) && ($url = lf_safe_url($site['Coordonnees'] ?? null)) !== null) {
            break;
        }
    }

    return [
        'id' => substr((string) ($e['SyndicObjectID'] ?? ''), 0, 40),
        'name' => mb_substr($name, 0, 140),
        'start' => $start,
        'end' => $end,
        'lat' => round($lat, 4),
        'lon' => round($lon, 4),
        'place' => mb_substr(trim((string) ($addr['Nomdupointdeservice'] ?? '')), 0, 100),
        'city' => mb_substr(trim((string) ($addr['Municipalite'] ?? '')), 0, 60),
        'url' => $url,
    ];
}

function events_build(): ?string
{
    @set_time_limit(90);
    $raw = lf_http_get(EVENTS_FEED, 40);
    if ($raw === null) {
        return null;
    }
    $today = date('Y-m-d');
    $horizon = date('Y-m-d', strtotime('+' . EVENTS_WINDOW_DAYS . ' days'));
    $out = [];
    foreach (events_chunks($raw) as $chunk) {
        $e = json_decode($chunk, true);
        if (is_array($e) && ($row = events_pick($e, $today, $horizon)) !== null) {
            $out[] = $row;
        }
    }
    unset($raw);
    if (!$out) {
        return null;
    }
    usort($out, static fn ($a, $b) => [$a['start'], $a['name']] <=> [$b['start'], $b['name']]);
    return (string) json_encode([
        'updated' => gmdate('c'),
        'source' => 'Bonjour Québec',
        'events' => array_slice($out, 0, 600),
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

$stale = lf_cache_get(EVENTS_KEY);
$age = lf_cache_age(EVENTS_KEY);

if ($stale !== null && $age !== null && $age >= EVENTS_TTL && function_exists('fastcgi_finish_request')) {
    lf_send(200, $stale, 900);
    fastcgi_finish_request();
    lf_cached(EVENTS_KEY, EVENTS_TTL, 'events_build');
    exit;
}

$body = lf_cached(EVENTS_KEY, EVENTS_TTL, 'events_build');
if ($body === null) {
    lf_json(502, ['error' => 'upstream_unavailable']);
}
lf_send(200, $body, 900);
