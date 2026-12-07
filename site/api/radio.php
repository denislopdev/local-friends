<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

const RADIO_ORIGIN = 'https://radio.mixy.ca';
const RADIO_TTL = 600;
const RADIO_ROUTES = [
    'stations' => '/api/stations',
    'provinces' => '/api/provinces',
    'genres' => '/api/genres',
    'top50' => '/api/radio/top50',
];

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    lf_json(405, ['error' => 'method_not_allowed']);
}

$route = (string) ($_GET['r'] ?? '');
if (!isset(RADIO_ROUTES[$route]) && $route !== 'places') {
    lf_json(400, ['error' => 'unknown_route']);
}

$query = [];
if ($route === 'stations') {
    foreach (['province_id', 'genre_id'] as $param) {
        $value = (string) ($_GET[$param] ?? '');
        if ($value === '') {
            continue;
        }
        if (!preg_match('/^[1-9][0-9]{0,5}$/', $value)) {
            lf_json(400, ['error' => 'bad_' . $param]);
        }
        $query[$param] = (int) $value;
    }
}

function radio_station(array $s): ?array
{
    $stream = (string) ($s['stream_url'] ?? '');
    if ($stream === '') {
        return null;
    }
    if ($stream[0] === '/') {
        $stream = RADIO_ORIGIN . $stream;
    }
    $stream = lf_safe_url($stream);
    if ($stream === null || (isset($s['playable']) && (int) $s['playable'] === 0)) {
        return null;
    }
    $img = lf_safe_url($s['artwork_url'] ?? null) ?? lf_safe_url($s['favicon_url'] ?? null);
    return [
        'id' => (int) ($s['id'] ?? 0),
        'name' => trim((string) ($s['name'] ?? '')),
        'stream_url' => $stream,
        'homepage_url' => lf_safe_url($s['homepage_url'] ?? null),
        'image' => $img,
        'province_id' => (int) ($s['province_id'] ?? 0),
        'province_name' => (string) ($s['province_name'] ?? ''),
        'province_code' => (string) ($s['province_code'] ?? ''),
        'bitrate' => (int) ($s['bitrate'] ?? 0),
        'codec' => (string) ($s['codec'] ?? ''),
        'hls' => (bool) ($s['hls'] ?? false),
        'likes' => (int) ($s['like_count'] ?? 0),
    ];
}

function radio_shape(string $route, array $data): ?array
{
    if ($route === 'provinces') {
        if (!isset($data['provinces']) || !is_array($data['provinces'])) {
            return null;
        }
        $out = [];
        foreach ($data['provinces'] as $p) {
            if (!is_array($p)) {
                continue;
            }
            $out[] = [
                'id' => (int) ($p['id'] ?? 0),
                'code' => (string) ($p['code'] ?? ''),
                'name' => (string) ($p['name'] ?? ''),
                'station_count' => (int) ($p['station_count'] ?? 0),
            ];
        }
        return ['provinces' => $out];
    }
    if ($route === 'genres') {
        if (!isset($data['genres']) || !is_array($data['genres'])) {
            return null;
        }
        $out = [];
        foreach ($data['genres'] as $g) {
            if (is_array($g) && (int) ($g['station_count'] ?? 0) > 0) {
                $out[] = ['id' => (int) $g['id'], 'name' => (string) ($g['name'] ?? ''), 'station_count' => (int) $g['station_count']];
            }
        }
        return ['genres' => array_slice($out, 0, 60)];
    }
    if (!isset($data['stations']) || !is_array($data['stations'])) {
        return null;
    }
    $out = [];
    foreach ($data['stations'] as $s) {
        if (is_array($s) && ($dto = radio_station($s)) !== null) {
            $out[] = $dto;
        }
    }
    return ['stations' => array_slice($out, 0, 200)];
}

function radio_norm(string $s): string
{
    if (function_exists('transliterator_transliterate')) {
        $t = transliterator_transliterate('Any-Latin; Latin-ASCII; Lower()', $s);
        if (is_string($t)) {
            $s = $t;
        }
    } else {
        $s = strtolower(strtr($s, [
            'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'É' => 'e', 'È' => 'e', 'à' => 'a', 'â' => 'a', 'À' => 'a',
            'î' => 'i', 'ï' => 'i', 'Î' => 'i', 'ô' => 'o', 'Ô' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'Ç' => 'c',
        ]));
    }
    return ' ' . trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower($s))) . ' ';
}

/**
 * Every station, placed at a city. mixy.ca only stores a province, so the city comes from
 * the station name or homepage (restricted to cities in that same province); otherwise the
 * station sits at the province's main city and is flagged city = null.
 */
function radio_places(): ?string
{
    $cities = json_decode((string) @file_get_contents(__DIR__ . '/../assets/data/cities.json'), true);
    if (!is_array($cities) || !isset($cities['cities'])) {
        return null;
    }
    $base = lf_http_multi([RADIO_ORIGIN . '/api/provinces', RADIO_ORIGIN . '/api/genres'], 8);
    $provinces = json_decode((string) $base[RADIO_ORIGIN . '/api/provinces'], true)['provinces'] ?? null;
    $genres = json_decode((string) $base[RADIO_ORIGIN . '/api/genres'], true)['genres'] ?? [];
    if (!is_array($provinces) || !$provinces) {
        return null;
    }

    $urls = [];
    foreach ($provinces as $p) {
        $count = (int) ($p['station_count'] ?? 0);
        if ($count <= 0) {
            continue;
        }
        $urls[] = RADIO_ORIGIN . '/api/stations?province_id=' . (int) $p['id'];
        if ($count > 150 && is_array($genres)) {
            foreach (array_slice($genres, 0, 25) as $g) {
                $urls[] = RADIO_ORIGIN . '/api/stations?province_id=' . (int) $p['id'] . '&genre_id=' . (int) ($g['id'] ?? 0);
            }
        }
    }
    $pages = lf_http_multi($urls, 10, 8);
    $stations = [];
    foreach ($pages as $url => $raw) {
        $data = $raw !== null ? json_decode($raw, true) : null;
        if (!is_array($data['stations'] ?? null)) {
            if (strpos($url, '&') === false) {
                return null;
            }
            continue;
        }
        foreach ($data['stations'] as $s) {
            if (is_array($s) && !isset($stations[(int) ($s['id'] ?? 0)]) && ($dto = radio_station($s)) !== null) {
                $dto['_name'] = radio_norm($dto['name']);
                $dto['_hay'] = radio_norm($dto['name'] . ' ' . (string) ($s['homepage_url'] ?? ''));
                $stations[$dto['id']] = $dto;
            }
        }
    }

    $provinceNames = [];
    foreach ($provinces as $p) {
        $provinceNames[(string) $p['code']] = (string) $p['name'];
    }
    $byProvince = [];
    $main = [];
    $distinct = [];
    foreach ($cities['cities'] as $c) {
        $c['_needles'] = array_values(array_filter(
            array_map('radio_norm', array_merge([$c['name']], (array) ($c['alias'] ?? []))),
            static fn ($n) => trim($n) !== ''
        ));
        $byProvince[$c['p']][] = $c;
        if (!empty($c['main'])) {
            $main[$c['p']] = $c;
        }
        if (!empty($c['x'])) {
            $distinct[] = $c;
        }
    }
    $find = static function (array $list, string $hay): ?array {
        foreach ($list as $c) {
            foreach ($c['_needles'] as $needle) {
                if (strpos($hay, $needle) !== false) {
                    return $c;
                }
            }
        }
        return null;
    };

    $places = [];
    foreach ($stations as $st) {
        $upstream = $st['province_code'];
        // A province code written in the station name ("Toronto, ON") beats the upstream tag.
        preg_match_all('/(?:[,.]|\s-|\()\s*(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)\b/', $st['name'], $m);
        $codes = array_values(array_unique(array_filter($m[1], static fn ($c) => isset($byProvince[$c]))));
        $hit = null;
        foreach ($codes ?: [$upstream] as $code) {
            if (($hit = $find($byProvince[$code] ?? [], $st['_hay'])) !== null) {
                break;
            }
        }
        if ($hit === null && !$codes) {
            $hit = $find($distinct, $st['_name']);
        }
        $province = $hit['p'] ?? ($codes[0] ?? $upstream);
        $city = $hit ?? ($main[$province] ?? null);
        if ($city === null) {
            continue;
        }
        if ($province !== $upstream && isset($provinceNames[$province])) {
            $st['province_code'] = $province;
            $st['province_name'] = $provinceNames[$province];
        }
        $key = $province . '|' . $city['name'];
        if (!isset($places[$key])) {
            $places[$key] = [
                'city' => $city['name'], 'p' => $province, 'province' => $st['province_name'],
                'lat' => $city['lat'], 'lon' => $city['lon'], 'main' => !empty($city['main']),
                'local' => 0, 'stations' => [],
            ];
        }
        unset($st['_hay'], $st['_name'], $st['province_id'], $st['homepage_url']);
        $st['city'] = $hit !== null ? $hit['name'] : null;
        if ($hit !== null) {
            $places[$key]['local']++;
        }
        $places[$key]['stations'][] = $st;
    }

    foreach ($places as &$place) {
        usort($place['stations'], static function ($a, $b) {
            return [$a['city'] === null, -$a['likes'], $a['name']] <=> [$b['city'] === null, -$b['likes'], $b['name']];
        });
        $place['n'] = count($place['stations']);
    }
    unset($place);
    $places = array_values($places);
    usort($places, static fn ($a, $b) => $b['n'] <=> $a['n']);

    $provOut = [];
    foreach ($provinces as $p) {
        $provOut[] = ['id' => (int) $p['id'], 'code' => (string) $p['code'], 'name' => (string) $p['name'], 'station_count' => (int) $p['station_count']];
    }

    return (string) json_encode([
        'updated' => gmdate('c'),
        'provinces' => $provOut,
        'places' => $places,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

if ($route === 'places') {
    @set_time_limit(60);
    $body = lf_cached('radio_places', 1800, 'radio_places');
    if ($body === null) {
        lf_json(502, ['error' => 'upstream_unavailable']);
    }
    lf_send(200, $body, 600);
    exit;
}

$url = RADIO_ORIGIN . RADIO_ROUTES[$route] . ($query ? '?' . http_build_query($query) : '');
$key = 'radio_' . $route . ($query ? '_' . implode('_', array_map(static fn ($k, $v) => $k . $v, array_keys($query), $query)) : '');

$body = lf_cached($key, RADIO_TTL, static function () use ($url, $route): ?string {
    $raw = lf_http_get($url, 8);
    if ($raw === null) {
        return null;
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return null;
    }
    $shaped = radio_shape($route, $data);
    return $shaped === null ? null : (string) json_encode($shaped, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
});

if ($body === null) {
    lf_json(502, ['error' => 'upstream_unavailable']);
}

lf_send(200, $body, 300);
