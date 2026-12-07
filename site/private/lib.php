<?php

declare(strict_types=1);

const LF_CACHE_DIR = __DIR__ . '/cache';
const LF_DATA_DIR = __DIR__ . '/data';
const LF_SITE_HOST = 'localfriends.ca';
const LF_USER_AGENT = 'LocalFriends/1.0 (+https://localfriends.ca)';
const LF_GAMES = ['color-memory', 'patches', 'snake', 'chess'];
const LF_ONLINE_WINDOW = 300;

function lf_send(int $code, string $json, int $maxAge = 0): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    header($maxAge > 0 ? 'Cache-Control: public, max-age=' . $maxAge : 'Cache-Control: no-store');
    echo $json;
}

function lf_json(int $code, array $body, int $maxAge = 0): void
{
    lf_send($code, (string) json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $maxAge);
    exit;
}

function lf_dir(string $dir): string
{
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir;
}

/** Plain GET with no cookies forwarded and a hard timeout. Returns null on any failure. */
function lf_http_get(string $url, int $timeout = 8): ?string
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3,
            CURLOPT_CONNECTTIMEOUT => min(5, $timeout),
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_USERAGENT => LF_USER_AGENT,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
            CURLOPT_ENCODING => '',
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        ]);
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        return (is_string($raw) && $status === 200 && $raw !== '') ? $raw : null;
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => $timeout,
            'header' => "Accept: application/json\r\nUser-Agent: " . LF_USER_AGENT . "\r\n",
            'ignore_errors' => true,
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    $ok = isset($http_response_header[0]) && preg_match('#\s200\s#', (string) $http_response_header[0]);
    return (is_string($raw) && $ok && $raw !== '') ? $raw : null;
}

/**
 * Parallel GETs (no cookies). Returns [url => body|null] in input order.
 * Falls back to sequential lf_http_get() when curl_multi is unavailable.
 */
function lf_http_multi(array $urls, int $timeout = 8, int $concurrency = 8): array
{
    $out = array_fill_keys($urls, null);
    if (!function_exists('curl_multi_init')) {
        foreach ($urls as $url) {
            $out[$url] = lf_http_get($url, $timeout);
        }
        return $out;
    }
    $queue = array_values(array_unique($urls));
    $mh = curl_multi_init();
    $active = [];
    $add = static function (string $url) use ($mh, $timeout, &$active): void {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3,
            CURLOPT_CONNECTTIMEOUT => min(5, $timeout),
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_USERAGENT => LF_USER_AGENT,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
            CURLOPT_ENCODING => '',
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        ]);
        curl_multi_add_handle($mh, $ch);
        $active[spl_object_id($ch)] = [$ch, $url];
    };
    while ($queue && count($active) < $concurrency) {
        $add(array_shift($queue));
    }
    do {
        $status = curl_multi_exec($mh, $running);
        if ($running) {
            curl_multi_select($mh, 1.0);
        }
        while (($info = curl_multi_info_read($mh)) !== false) {
            $ch = $info['handle'];
            [, $url] = $active[spl_object_id($ch)];
            $body = curl_multi_getcontent($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $out[$url] = ($info['result'] === CURLE_OK && $code === 200 && is_string($body) && $body !== '') ? $body : null;
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);
            unset($active[spl_object_id($ch)]);
            if ($queue) {
                $add(array_shift($queue));
                $running = 1;
            }
        }
    } while (($running || $active) && $status === CURLM_OK);
    curl_multi_close($mh);
    return $out;
}

function lf_cache_file(string $key): string
{
    return lf_dir(LF_CACHE_DIR) . '/' . preg_replace('/[^a-z0-9_-]/i', '_', $key) . '.json';
}

function lf_cache_age(string $key): ?int
{
    $file = lf_cache_file($key);
    return is_file($file) ? max(0, time() - (int) filemtime($file)) : null;
}

function lf_cache_get(string $key): ?string
{
    $file = lf_cache_file($key);
    if (!is_file($file)) {
        return null;
    }
    $raw = @file_get_contents($file);
    return (is_string($raw) && $raw !== '') ? $raw : null;
}

/**
 * Returns a cached JSON string, refreshing it with $produce() when older than $ttl.
 * Only one request refreshes at a time; the rest get the stale copy.
 * When the refresh fails, the stale copy is served.
 */
function lf_cached(string $key, int $ttl, callable $produce): ?string
{
    $file = lf_cache_file($key);
    $stale = lf_cache_get($key);
    $age = lf_cache_age($key);
    if ($stale !== null && $age !== null && $age < $ttl) {
        return $stale;
    }

    $lock = @fopen($file . '.lock', 'c');
    if ($lock === false) {
        return $stale;
    }
    if (!flock($lock, LOCK_EX | LOCK_NB)) {
        if ($stale !== null) {
            fclose($lock);
            return $stale;
        }
        flock($lock, LOCK_EX);
        flock($lock, LOCK_UN);
        fclose($lock);
        return lf_cache_get($key);
    }

    try {
        $fresh = $produce();
        if (is_string($fresh) && $fresh !== '') {
            $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
            if (@file_put_contents($tmp, $fresh) !== false) {
                @rename($tmp, $file);
            }
            return $fresh;
        }
        if ($stale !== null) {
            @touch($file, time() - $ttl + 60);
        }
        return $stale;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function lf_safe_url($value, bool $allowHttp = true): ?string
{
    if (!is_string($value) || $value === '' || strlen($value) > 2048) {
        return null;
    }
    $scheme = strtolower((string) parse_url($value, PHP_URL_SCHEME));
    if ($scheme === 'https' || ($allowHttp && $scheme === 'http')) {
        return $value;
    }
    return null;
}

/* ---------------------------------------------------------------- stats */

function lf_salt(): string
{
    $file = lf_dir(LF_DATA_DIR) . '/salt.php';
    if (is_file($file)) {
        $salt = require $file;
        if (is_string($salt) && $salt !== '') {
            return $salt;
        }
    }
    $salt = bin2hex(random_bytes(16));
    file_put_contents($file, "<?php\nreturn '" . $salt . "';\n", LOCK_EX);
    return $salt;
}

function lf_client_ip(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '';
}

function lf_is_bot(string $ua): bool
{
    if (trim($ua) === '') {
        return true;
    }
    return (bool) preg_match('/bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pagespeed|curl|wget|python|scrapy|monitor|uptime|http-client|java\//i', $ua);
}

/** Country from a CDN/proxy header when the host provides one. No third-party lookups. */
function lf_country(): string
{
    foreach (['HTTP_CF_IPCOUNTRY', 'HTTP_CDN_REQUESTCOUNTRYCODE', 'GEOIP_COUNTRY_CODE', 'HTTP_X_COUNTRY_CODE'] as $key) {
        $code = strtoupper(trim((string) ($_SERVER[$key] ?? '')));
        if (preg_match('/^[A-Z]{2}$/', $code) && !in_array($code, ['XX', 'T1', 'A1', 'A2', 'EU', 'AP'], true)) {
            return $code;
        }
    }
    return '';
}

function lf_rate_limited(string $ipHash, int $max = 60): bool
{
    $dir = lf_dir(LF_CACHE_DIR . '/rl');
    $file = $dir . '/' . substr($ipHash, 0, 24) . '.json';
    $now = time();
    $data = ['count' => 0, 'window' => $now];
    if (is_file($file)) {
        $decoded = json_decode((string) @file_get_contents($file), true);
        if (is_array($decoded) && (int) ($decoded['window'] ?? 0) > $now - 60) {
            $data = $decoded;
        }
    }
    if ((int) $data['count'] >= $max) {
        return true;
    }
    $data['count'] = (int) $data['count'] + 1;
    @file_put_contents($file, json_encode($data), LOCK_EX);
    if (random_int(1, 200) === 1) {
        foreach ((array) glob($dir . '/*.json') as $old) {
            if (is_string($old) && @filemtime($old) < $now - 600) {
                @unlink($old);
            }
        }
    }
    return false;
}

function lf_stats_store(): string
{
    return (extension_loaded('pdo_sqlite') && class_exists('PDO')) ? 'sqlite' : 'json';
}

function lf_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $pdo = new PDO('sqlite:' . lf_dir(LF_DATA_DIR) . '/stats.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 3000');
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS visits (
            day TEXT NOT NULL,
            sid TEXT NOT NULL,
            ip_hash TEXT NOT NULL,
            country TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            PRIMARY KEY (day, sid)
        );
        CREATE INDEX IF NOT EXISTS visits_day ON visits (day);
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            day TEXT NOT NULL,
            type TEXT NOT NULL,
            ip_hash TEXT NOT NULL,
            meta TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS events_day_type ON events (day, type);
        CREATE TABLE IF NOT EXISTS online (
            sid TEXT PRIMARY KEY,
            last_seen INTEGER NOT NULL
        );
    ");
    return $pdo;
}

/**
 * @param string $type visit | ping | radio_play | game_open | video_open | note_post
 */
function lf_stats_record(string $type, string $ipHash, string $sid, string $country, string $meta): void
{
    if (lf_stats_store() === 'sqlite') {
        lf_sqlite_record($type, $ipHash, $sid, $country, $meta);
    } else {
        lf_json_record($type, $ipHash, $sid, $country, $meta);
    }
}

function lf_stats_summary(): array
{
    return lf_stats_store() === 'sqlite' ? lf_sqlite_summary() : lf_json_summary();
}

function lf_period_starts(): array
{
    return [
        'today' => gmdate('Y-m-d'),
        'd7' => gmdate('Y-m-d', time() - 6 * 86400),
        'd30' => gmdate('Y-m-d', time() - 29 * 86400),
        'all' => null,
    ];
}

function lf_sqlite_record(string $type, string $ipHash, string $sid, string $country, string $meta): void
{
    $pdo = lf_db();
    $now = time();
    $day = gmdate('Y-m-d', $now);
    $stamp = gmdate('Y-m-d H:i:s', $now);

    $pdo->prepare('INSERT INTO online (sid, last_seen) VALUES (?, ?) ON CONFLICT(sid) DO UPDATE SET last_seen = excluded.last_seen')
        ->execute([$sid, $now]);

    if ($type === 'visit') {
        $pdo->prepare('INSERT OR IGNORE INTO visits (day, sid, ip_hash, country, created_at) VALUES (?, ?, ?, ?, ?)')
            ->execute([$day, $sid, $ipHash, $country, $stamp]);
    } elseif ($type !== 'ping') {
        $pdo->prepare('INSERT INTO events (day, type, ip_hash, meta, created_at) VALUES (?, ?, ?, ?, ?)')
            ->execute([$day, $type, $ipHash, $meta, $stamp]);
    }

    if (random_int(1, 100) === 1) {
        $pdo->prepare('DELETE FROM online WHERE last_seen < ?')->execute([$now - 86400]);
    }
}

function lf_sqlite_summary(): array
{
    $pdo = lf_db();
    $periods = [];
    foreach (lf_period_starts() as $name => $since) {
        $where = $since !== null ? 'WHERE day >= ?' : '';
        $args = $since !== null ? [$since] : [];

        $v = $pdo->prepare("SELECT COUNT(*) AS visits, COUNT(DISTINCT ip_hash) AS visitors FROM visits {$where}");
        $v->execute($args);
        $vr = $v->fetch() ?: [];

        $eWhere = $since !== null ? 'WHERE day >= ? AND' : 'WHERE';
        $e = $pdo->prepare("SELECT type, COUNT(*) AS c, COUNT(DISTINCT ip_hash) AS u FROM events {$eWhere} type IN ('radio_play','game_open','video_open','note_post') GROUP BY type");
        $e->execute($args);
        $ev = [];
        foreach ($e->fetchAll() as $row) {
            $ev[$row['type']] = ['c' => (int) $row['c'], 'u' => (int) $row['u']];
        }

        $periods[$name] = [
            'visits' => (int) ($vr['visits'] ?? 0),
            'visitors' => (int) ($vr['visitors'] ?? 0),
            'radio_plays' => $ev['radio_play']['c'] ?? 0,
            'radio_listeners' => $ev['radio_play']['u'] ?? 0,
            'games' => $ev['game_open']['c'] ?? 0,
            'video' => $ev['video_open']['c'] ?? 0,
            'notes' => $ev['note_post']['c'] ?? 0,
        ];
    }

    $since30 = lf_period_starts()['d30'];
    $g = $pdo->prepare("SELECT meta, COUNT(*) AS c FROM events WHERE day >= ? AND type = 'game_open' GROUP BY meta ORDER BY c DESC");
    $g->execute([$since30]);
    $games = [];
    foreach ($g->fetchAll() as $row) {
        if (in_array($row['meta'], LF_GAMES, true)) {
            $games[$row['meta']] = (int) $row['c'];
        }
    }

    $c = $pdo->prepare("SELECT country, COUNT(*) AS c FROM visits WHERE day >= ? AND country <> '' GROUP BY country ORDER BY c DESC LIMIT 10");
    $c->execute([$since30]);
    $countries = array_map(static fn ($r) => ['code' => (string) $r['country'], 'count' => (int) $r['c']], $c->fetchAll());

    $o = $pdo->prepare('SELECT COUNT(*) FROM online WHERE last_seen >= ?');
    $o->execute([time() - LF_ONLINE_WINDOW]);

    return [
        'online' => (int) $o->fetchColumn(),
        'periods' => $periods,
        'games' => $games,
        'countries' => $countries,
    ];
}

/* ---- JSON fallback store (used only when pdo_sqlite is missing) ---- */

function lf_json_file(): string
{
    return lf_dir(LF_DATA_DIR) . '/stats.json';
}

function lf_json_blank(): array
{
    return ['v' => 1, 'days' => [], 'all_u' => [], 'all_rl' => [], 'online' => []];
}

function lf_json_record(string $type, string $ipHash, string $sid, string $country, string $meta): void
{
    $fh = fopen(lf_json_file(), 'c+');
    if ($fh === false) {
        throw new RuntimeException('stats store not writable');
    }
    try {
        flock($fh, LOCK_EX);
        $raw = stream_get_contents($fh);
        $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;
        if (!is_array($data) || ($data['v'] ?? 0) !== 1) {
            $data = lf_json_blank();
        }

        $now = time();
        $day = gmdate('Y-m-d', $now);
        $u = substr($ipHash, 0, 16);
        $s = substr($sid, 0, 16);
        $d = $data['days'][$day] ?? ['visits' => 0, 'radio_play' => 0, 'game_open' => 0, 'video_open' => 0, 'note_post' => 0, 'u' => [], 'rl' => [], 's' => [], 'c' => [], 'g' => []];

        $data['online'][$s] = $now;
        foreach ($data['online'] as $k => $ts) {
            if ((int) $ts < $now - LF_ONLINE_WINDOW) {
                unset($data['online'][$k]);
            }
        }

        if ($type === 'visit') {
            if (!isset($d['s'][$s])) {
                $d['s'][$s] = 1;
                $d['visits']++;
                $d['u'][$u] = 1;
                $data['all_u'][$u] = 1;
                if ($country !== '') {
                    $d['c'][$country] = ($d['c'][$country] ?? 0) + 1;
                }
            }
        } elseif ($type === 'radio_play') {
            $d['radio_play']++;
            $d['rl'][$u] = 1;
            $data['all_rl'][$u] = 1;
        } elseif ($type === 'game_open') {
            $d['game_open']++;
            $d['g'][$meta] = ($d['g'][$meta] ?? 0) + 1;
        } elseif ($type === 'video_open') {
            $d['video_open']++;
        } elseif ($type === 'note_post') {
            $d['note_post'] = ($d['note_post'] ?? 0) + 1;
        }
        $data['days'][$day] = $d;

        $cutoff = gmdate('Y-m-d', $now - 31 * 86400);
        foreach ($data['days'] as $k => $row) {
            if ($k < $cutoff && (isset($row['u']) || isset($row['s']))) {
                $data['days'][$k] = [
                    'visits' => $row['visits'] ?? 0,
                    'radio_play' => $row['radio_play'] ?? 0,
                    'game_open' => $row['game_open'] ?? 0,
                    'video_open' => $row['video_open'] ?? 0,
                    'note_post' => $row['note_post'] ?? 0,
                ];
            }
        }

        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, (string) json_encode($data));
        fflush($fh);
    } finally {
        flock($fh, LOCK_UN);
        fclose($fh);
    }
}

function lf_json_summary(): array
{
    $data = lf_json_blank();
    $file = lf_json_file();
    if (is_file($file)) {
        $fh = fopen($file, 'r');
        if ($fh !== false) {
            flock($fh, LOCK_SH);
            $decoded = json_decode((string) stream_get_contents($fh), true);
            flock($fh, LOCK_UN);
            fclose($fh);
            if (is_array($decoded) && ($decoded['v'] ?? 0) === 1) {
                $data = $decoded;
            }
        }
    }

    $periods = [];
    foreach (lf_period_starts() as $name => $since) {
        $p = ['visits' => 0, 'visitors' => 0, 'radio_plays' => 0, 'radio_listeners' => 0, 'games' => 0, 'video' => 0, 'notes' => 0];
        $u = [];
        $rl = [];
        foreach ($data['days'] as $day => $row) {
            if ($since !== null && $day < $since) {
                continue;
            }
            $p['visits'] += (int) ($row['visits'] ?? 0);
            $p['radio_plays'] += (int) ($row['radio_play'] ?? 0);
            $p['games'] += (int) ($row['game_open'] ?? 0);
            $p['video'] += (int) ($row['video_open'] ?? 0);
            $p['notes'] += (int) ($row['note_post'] ?? 0);
            $u += (array) ($row['u'] ?? []);
            $rl += (array) ($row['rl'] ?? []);
        }
        $p['visitors'] = $since === null ? count((array) $data['all_u']) : count($u);
        $p['radio_listeners'] = $since === null ? count((array) $data['all_rl']) : count($rl);
        $periods[$name] = $p;
    }

    $since30 = lf_period_starts()['d30'];
    $games = [];
    $countries = [];
    foreach ($data['days'] as $day => $row) {
        if ($day < $since30) {
            continue;
        }
        foreach ((array) ($row['g'] ?? []) as $slug => $n) {
            if (in_array($slug, LF_GAMES, true)) {
                $games[$slug] = ($games[$slug] ?? 0) + (int) $n;
            }
        }
        foreach ((array) ($row['c'] ?? []) as $code => $n) {
            $countries[$code] = ($countries[$code] ?? 0) + (int) $n;
        }
    }
    arsort($games);
    arsort($countries);
    $countryList = [];
    foreach (array_slice($countries, 0, 10, true) as $code => $n) {
        $countryList[] = ['code' => (string) $code, 'count' => (int) $n];
    }

    $online = 0;
    foreach ((array) $data['online'] as $ts) {
        if ((int) $ts >= time() - LF_ONLINE_WINDOW) {
            $online++;
        }
    }

    return ['online' => $online, 'periods' => $periods, 'games' => $games, 'countries' => $countryList];
}


/* ---------------------------------------------------------------- notes */

function lf_notes_store(): string
{
    return (extension_loaded('pdo_sqlite') && class_exists('PDO')) ? 'sqlite' : 'json';
}

function lf_notes_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $pdo = new PDO('sqlite:' . lf_dir(LF_DATA_DIR) . '/notes.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 3000');
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            city_key TEXT NOT NULL,
            city TEXT NOT NULL,
            province TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            display_name TEXT NOT NULL,
            body TEXT NOT NULL,
            lang TEXT NOT NULL DEFAULT 'en',
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'public',
            ip_hash TEXT NOT NULL,
            ua_hash TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS notes_status_created ON notes (status, created_at DESC);
        CREATE INDEX IF NOT EXISTS notes_city_status ON notes (city_key, status, created_at DESC);
    ");
    $cols = $pdo->query('PRAGMA table_info(notes)')->fetchAll();
    $haveParent = false;
    foreach ($cols as $col) {
        if (($col['name'] ?? '') === 'parent_id') {
            $haveParent = true;
            break;
        }
    }
    if (!$haveParent) {
        $pdo->exec('ALTER TABLE notes ADD COLUMN parent_id INTEGER NOT NULL DEFAULT 0');
    }
    $pdo->exec('CREATE INDEX IF NOT EXISTS notes_parent ON notes (parent_id, status, created_at)');
    return $pdo;
}

function lf_notes_secret(): string
{
    $file = lf_dir(LF_DATA_DIR) . '/notes_secret.php';
    if (is_file($file)) {
        $secret = require $file;
        if (is_string($secret) && $secret !== '') {
            return $secret;
        }
    }
    $secret = bin2hex(random_bytes(24));
    file_put_contents($file, "<?php\nreturn '" . $secret . "';\n", LOCK_EX);
    return $secret;
}

function lf_notes_cities(): array
{
    static $cities = null;
    if (is_array($cities)) {
        return $cities;
    }
    $path = dirname(__DIR__) . '/assets/data/cities.json';
    $raw = is_file($path) ? (string) file_get_contents($path) : '';
    $decoded = json_decode($raw, true);
    $cities = [];
    foreach ((array) ($decoded['cities'] ?? []) as $c) {
        $name = trim((string) ($c['name'] ?? ''));
        $p = strtoupper(trim((string) ($c['p'] ?? '')));
        if ($name === '' || !preg_match('/^[A-Z]{2}$/', $p)) {
            continue;
        }
        $key = lf_city_key($name, $p);
        $cities[$key] = [
            'key' => $key,
            'city' => $name,
            'province' => $p,
            'lat' => (float) ($c['lat'] ?? 0),
            'lon' => (float) ($c['lon'] ?? 0),
        ];
    }
    return $cities;
}

function lf_city_key(string $city, string $province): string
{
    $city = preg_replace('/\s+/u', ' ', trim($city)) ?? '';
    return mb_strtolower($city, 'UTF-8') . '|' . strtoupper($province);
}

function lf_notes_rate(string $ipHash, string $bucket, int $max, int $windowSec): bool
{
    $dir = lf_dir(LF_CACHE_DIR . '/notes_rl');
    $file = $dir . '/' . substr($ipHash, 0, 20) . '_' . $bucket . '.json';
    $now = time();
    $data = ['count' => 0, 'window' => $now];
    if (is_file($file)) {
        $decoded = json_decode((string) @file_get_contents($file), true);
        if (is_array($decoded) && (int) ($decoded['window'] ?? 0) > $now - $windowSec) {
            $data = $decoded;
        }
    }
    if ((int) $data['count'] >= $max) {
        return true;
    }
    $data['count'] = (int) $data['count'] + 1;
    @file_put_contents($file, json_encode($data), LOCK_EX);
    return false;
}

function lf_notes_public_row(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'parent_id' => (int) ($row['parent_id'] ?? 0),
        'city' => (string) $row['city'],
        'province' => (string) $row['province'],
        'lat' => (float) $row['lat'],
        'lon' => (float) $row['lon'],
        'name' => (string) $row['display_name'],
        'body' => (string) $row['body'],
        'lang' => (string) $row['lang'],
        'created_at' => (string) $row['created_at'],
    ];
}

function lf_notes_find(int $id): ?array
{
    if ($id < 1) {
        return null;
    }
    if (lf_notes_store() === 'sqlite') {
        $st = lf_notes_db()->prepare('SELECT * FROM notes WHERE id = ? LIMIT 1');
        $st->execute([$id]);
        $row = $st->fetch();
        return is_array($row) ? $row : null;
    }
    foreach ((array) (lf_notes_json_read()['items'] ?? []) as $r) {
        if (is_array($r) && (int) ($r['id'] ?? 0) === $id) {
            return $r;
        }
    }
    return null;
}

function lf_notes_purge(): void
{
    $cutoff = gmdate('Y-m-d H:i:s', time() - 90 * 86400);
    if (lf_notes_store() === 'sqlite') {
        lf_notes_db()->prepare("DELETE FROM notes WHERE created_at < ?")->execute([$cutoff]);
        return;
    }
    $data = lf_notes_json_read();
    $data['items'] = array_values(array_filter((array) ($data['items'] ?? []), static function ($row) use ($cutoff) {
        return is_array($row) && ((string) ($row['created_at'] ?? '')) >= $cutoff;
    }));
    lf_notes_json_write($data);
}

function lf_notes_json_file(): string
{
    return lf_dir(LF_DATA_DIR) . '/notes.json';
}

function lf_notes_json_read(): array
{
    $file = lf_notes_json_file();
    if (!is_file($file)) {
        return ['v' => 1, 'next_id' => 1, 'items' => []];
    }
    $decoded = json_decode((string) @file_get_contents($file), true);
    if (!is_array($decoded) || ($decoded['v'] ?? 0) !== 1) {
        return ['v' => 1, 'next_id' => 1, 'items' => []];
    }
    return $decoded;
}

function lf_notes_json_write(array $data): void
{
    $fh = fopen(lf_notes_json_file(), 'c+');
    if ($fh === false) {
        throw new RuntimeException('notes store not writable');
    }
    try {
        flock($fh, LOCK_EX);
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, (string) json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        fflush($fh);
    } finally {
        flock($fh, LOCK_UN);
        fclose($fh);
    }
}

function lf_notes_create(array $city, string $name, string $body, string $lang, string $ipHash, string $uaHash, int $parentId = 0): array
{
    $stamp = gmdate('Y-m-d H:i:s');
    $row = [
        'city_key' => $city['key'],
        'city' => $city['city'],
        'province' => $city['province'],
        'lat' => $city['lat'],
        'lon' => $city['lon'],
        'display_name' => $name,
        'body' => $body,
        'lang' => $lang,
        'created_at' => $stamp,
        'status' => 'public',
        'ip_hash' => $ipHash,
        'ua_hash' => $uaHash,
        'parent_id' => max(0, $parentId),
    ];
    if (lf_notes_store() === 'sqlite') {
        $pdo = lf_notes_db();
        $pdo->prepare('INSERT INTO notes (city_key, city, province, lat, lon, display_name, body, lang, created_at, status, ip_hash, ua_hash, parent_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([$row['city_key'], $row['city'], $row['province'], $row['lat'], $row['lon'], $row['display_name'], $row['body'], $row['lang'], $row['created_at'], 'public', $ipHash, $uaHash, $row['parent_id']]);
        $row['id'] = (int) $pdo->lastInsertId();
        return lf_notes_public_row($row);
    }
    $data = lf_notes_json_read();
    $row['id'] = (int) ($data['next_id'] ?? 1);
    $data['next_id'] = $row['id'] + 1;
    $data['items'][] = $row;
    lf_notes_json_write($data);
    return lf_notes_public_row($row);
}

function lf_notes_feed(int $limit = 40): array
{
    lf_notes_purge();
    $limit = max(1, min(80, $limit));
    if (lf_notes_store() === 'sqlite') {
        $st = lf_notes_db()->prepare("SELECT * FROM notes WHERE status = 'public' ORDER BY created_at DESC, id DESC LIMIT ?");
        $st->execute([$limit]);
        return array_map('lf_notes_public_row', $st->fetchAll());
    }
    $items = array_values(array_filter((array) (lf_notes_json_read()['items'] ?? []), static fn ($r) => is_array($r) && ($r['status'] ?? '') === 'public'));
    usort($items, static function ($a, $b) {
        return strcmp((string) ($b['created_at'] ?? ''), (string) ($a['created_at'] ?? '')) ?: ((int) ($b['id'] ?? 0) - (int) ($a['id'] ?? 0));
    });
    return array_map('lf_notes_public_row', array_slice($items, 0, $limit));
}

function lf_notes_by_city(string $cityKey, int $limit = 40): array
{
    lf_notes_purge();
    $limit = max(1, min(80, $limit));
    if (lf_notes_store() === 'sqlite') {
        $st = lf_notes_db()->prepare("SELECT * FROM notes WHERE status = 'public' AND city_key = ? ORDER BY created_at DESC, id DESC LIMIT ?");
        $st->execute([$cityKey, $limit]);
        return array_map('lf_notes_public_row', $st->fetchAll());
    }
    $items = [];
    foreach ((array) (lf_notes_json_read()['items'] ?? []) as $r) {
        if (is_array($r) && ($r['status'] ?? '') === 'public' && ($r['city_key'] ?? '') === $cityKey) {
            $items[] = $r;
        }
    }
    usort($items, static function ($a, $b) {
        return strcmp((string) ($b['created_at'] ?? ''), (string) ($a['created_at'] ?? '')) ?: ((int) ($b['id'] ?? 0) - (int) ($a['id'] ?? 0));
    });
    return array_map('lf_notes_public_row', array_slice($items, 0, $limit));
}

function lf_notes_map(): array
{
    lf_notes_purge();
    $agg = [];
    if (lf_notes_store() === 'sqlite') {
        $rows = lf_notes_db()->query("SELECT city_key, city, province, lat, lon, COUNT(*) AS count, MAX(created_at) AS latest_at FROM notes WHERE status = 'public' GROUP BY city_key ORDER BY count DESC")->fetchAll();
        foreach ($rows as $r) {
            $agg[] = [
                'key' => (string) $r['city_key'],
                'city' => (string) $r['city'],
                'province' => (string) $r['province'],
                'lat' => (float) $r['lat'],
                'lon' => (float) $r['lon'],
                'count' => (int) $r['count'],
                'latest_at' => (string) $r['latest_at'],
            ];
        }
        return $agg;
    }
    foreach ((array) (lf_notes_json_read()['items'] ?? []) as $r) {
        if (!is_array($r) || ($r['status'] ?? '') !== 'public') {
            continue;
        }
        $key = (string) ($r['city_key'] ?? '');
        if ($key === '') {
            continue;
        }
        if (!isset($agg[$key])) {
            $agg[$key] = [
                'key' => $key,
                'city' => (string) ($r['city'] ?? ''),
                'province' => (string) ($r['province'] ?? ''),
                'lat' => (float) ($r['lat'] ?? 0),
                'lon' => (float) ($r['lon'] ?? 0),
                'count' => 0,
                'latest_at' => (string) ($r['created_at'] ?? ''),
            ];
        }
        $agg[$key]['count']++;
        if ((string) ($r['created_at'] ?? '') > $agg[$key]['latest_at']) {
            $agg[$key]['latest_at'] = (string) $r['created_at'];
        }
    }
    $out = array_values($agg);
    usort($out, static fn ($a, $b) => $b['count'] <=> $a['count']);
    return $out;
}

function lf_notes_hide(int $id): bool
{
    if ($id < 1) {
        return false;
    }
    if (lf_notes_store() === 'sqlite') {
        $pdo = lf_notes_db();
        $ids = [$id];
        $queue = [$id];
        while ($queue) {
            $parent = array_shift($queue);
            $st = $pdo->prepare("SELECT id FROM notes WHERE parent_id = ? AND status = 'public'");
            $st->execute([$parent]);
            foreach ($st->fetchAll() as $child) {
                $cid = (int) $child['id'];
                $ids[] = $cid;
                $queue[] = $cid;
            }
        }
        $changed = false;
        $upd = $pdo->prepare("UPDATE notes SET status = 'hidden' WHERE id = ? AND status = 'public'");
        foreach (array_unique($ids) as $hid) {
            $upd->execute([$hid]);
            if ($upd->rowCount() > 0) {
                $changed = true;
            }
        }
        return $changed;
    }
    $data = lf_notes_json_read();
    $hide = [$id => true];
    $grew = true;
    while ($grew) {
        $grew = false;
        foreach ((array) ($data['items'] ?? []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $pid = (int) ($row['parent_id'] ?? 0);
            $cid = (int) ($row['id'] ?? 0);
            if ($pid > 0 && isset($hide[$pid]) && !isset($hide[$cid])) {
                $hide[$cid] = true;
                $grew = true;
            }
        }
    }
    $changed = false;
    foreach ($data['items'] as &$row) {
        if (!is_array($row)) {
            continue;
        }
        $cid = (int) ($row['id'] ?? 0);
        if (isset($hide[$cid]) && ($row['status'] ?? '') === 'public') {
            $row['status'] = 'hidden';
            $changed = true;
        }
    }
    unset($row);
    if ($changed) {
        lf_notes_json_write($data);
    }
    return $changed;
}

function lf_notes_report(int $id, string $ipHash): int
{
    $dir = lf_dir(LF_DATA_DIR . '/reports');
    $note = lf_notes_find($id);
    $line = json_encode([
        'id' => $id,
        'ip_hash' => substr($ipHash, 0, 16),
        'at' => gmdate('c'),
        'city' => is_array($note) ? (string) ($note['city'] ?? '') : '',
        'body' => is_array($note) ? mb_substr((string) ($note['body'] ?? ''), 0, 160) : '',
        'name' => is_array($note) ? (string) ($note['display_name'] ?? '') : '',
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
    file_put_contents($dir . '/notes.log', $line, FILE_APPEND | LOCK_EX);

    $countFile = $dir . '/count_' . $id . '.json';
    $count = 0;
    if (is_file($countFile)) {
        $decoded = json_decode((string) @file_get_contents($countFile), true);
        $count = (int) ($decoded['count'] ?? 0);
    }
    $count++;
    file_put_contents($countFile, json_encode(['count' => $count, 'updated' => gmdate('c')]), LOCK_EX);

    if ($count >= 3 && is_array($note) && ($note['status'] ?? '') === 'public') {
        lf_notes_hide($id);
    }
    return $count;
}

function lf_notes_by_province(string $province, int $limit = 40): array
{
    lf_notes_purge();
    $province = strtoupper($province);
    $limit = max(1, min(80, $limit));
    if (lf_notes_store() === 'sqlite') {
        $st = lf_notes_db()->prepare("SELECT * FROM notes WHERE status = 'public' AND province = ? ORDER BY created_at DESC, id DESC LIMIT ?");
        $st->execute([$province, $limit]);
        return array_map('lf_notes_public_row', $st->fetchAll());
    }
    $items = [];
    foreach ((array) (lf_notes_json_read()['items'] ?? []) as $r) {
        if (is_array($r) && ($r['status'] ?? '') === 'public' && strtoupper((string) ($r['province'] ?? '')) === $province) {
            $items[] = $r;
        }
    }
    usort($items, static function ($a, $b) {
        return strcmp((string) ($b['created_at'] ?? ''), (string) ($a['created_at'] ?? '')) ?: ((int) ($b['id'] ?? 0) - (int) ($a['id'] ?? 0));
    });
    return array_map('lf_notes_public_row', array_slice($items, 0, $limit));
}

/* -------------------------------------------------------- user events */

function lf_uevents_store(): string
{
    return (extension_loaded('pdo_sqlite') && class_exists('PDO')) ? 'sqlite' : 'json';
}

function lf_uevents_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $pdo = new PDO('sqlite:' . lf_dir(LF_DATA_DIR) . '/uevents.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 3000');
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS uevents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            city_key TEXT NOT NULL,
            city TEXT NOT NULL,
            province TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            title TEXT NOT NULL,
            body TEXT NOT NULL DEFAULT '',
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            url TEXT NOT NULL DEFAULT '',
            display_name TEXT NOT NULL,
            lang TEXT NOT NULL DEFAULT 'en',
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'public',
            ip_hash TEXT NOT NULL,
            ua_hash TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS uevents_status_start ON uevents (status, start_date);
        CREATE INDEX IF NOT EXISTS uevents_province_status ON uevents (province, status, start_date);
    ");
    return $pdo;
}

function lf_uevents_json_file(): string
{
    return lf_dir(LF_DATA_DIR) . '/uevents.json';
}

function lf_uevents_json_read(): array
{
    $file = lf_uevents_json_file();
    if (!is_file($file)) {
        return ['next_id' => 1, 'items' => []];
    }
    $raw = (string) file_get_contents($file);
    $data = json_decode($raw, true);
    return is_array($data) ? $data : ['next_id' => 1, 'items' => []];
}

function lf_uevents_json_write(array $data): void
{
    $fh = fopen(lf_uevents_json_file(), 'c+');
    if ($fh === false) {
        throw new RuntimeException('uevents store not writable');
    }
    flock($fh, LOCK_EX);
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, (string) json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
}

function lf_uevents_purge(): void
{
    $cutoff = gmdate('Y-m-d', time() - 14 * 86400);
    if (lf_uevents_store() === 'sqlite') {
        lf_uevents_db()->prepare("DELETE FROM uevents WHERE end_date < ? OR (status <> 'public' AND created_at < ?)")
            ->execute([$cutoff, gmdate('Y-m-d H:i:s', time() - 90 * 86400)]);
        return;
    }
    $data = lf_uevents_json_read();
    $data['items'] = array_values(array_filter((array) ($data['items'] ?? []), static function ($r) use ($cutoff) {
        return is_array($r) && ((string) ($r['end_date'] ?? '') >= $cutoff);
    }));
    lf_uevents_json_write($data);
}

function lf_uevents_public_row(array $row): array
{
    $id = (int) ($row['id'] ?? 0);
    $url = trim((string) ($row['url'] ?? ''));
    return [
        'id' => 'u' . $id,
        'uid' => $id,
        'name' => (string) ($row['title'] ?? ''),
        'start' => (string) ($row['start_date'] ?? ''),
        'end' => (string) ($row['end_date'] ?? ($row['start_date'] ?? '')),
        'lat' => (float) ($row['lat'] ?? 0),
        'lon' => (float) ($row['lon'] ?? 0),
        'place' => '',
        'city' => (string) ($row['city'] ?? ''),
        'province' => (string) ($row['province'] ?? ''),
        'url' => $url !== '' ? $url : null,
        'body' => (string) ($row['body'] ?? ''),
        'host' => (string) ($row['display_name'] ?? ''),
        'source' => 'local',
        'created_at' => (string) ($row['created_at'] ?? ''),
    ];
}

function lf_uevents_create(array $city, string $title, string $body, string $start, string $end, string $url, string $name, string $lang, string $ipHash, string $uaHash): array
{
    $stamp = gmdate('Y-m-d H:i:s');
    $row = [
        'city_key' => $city['key'],
        'city' => $city['city'],
        'province' => $city['province'],
        'lat' => $city['lat'],
        'lon' => $city['lon'],
        'title' => $title,
        'body' => $body,
        'start_date' => $start,
        'end_date' => $end,
        'url' => $url,
        'display_name' => $name,
        'lang' => $lang,
        'created_at' => $stamp,
        'status' => 'public',
        'ip_hash' => $ipHash,
        'ua_hash' => $uaHash,
    ];
    if (lf_uevents_store() === 'sqlite') {
        $pdo = lf_uevents_db();
        $pdo->prepare('INSERT INTO uevents (city_key, city, province, lat, lon, title, body, start_date, end_date, url, display_name, lang, created_at, status, ip_hash, ua_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([$row['city_key'], $row['city'], $row['province'], $row['lat'], $row['lon'], $row['title'], $row['body'], $row['start_date'], $row['end_date'], $row['url'], $row['display_name'], $row['lang'], $row['created_at'], 'public', $ipHash, $uaHash]);
        $row['id'] = (int) $pdo->lastInsertId();
        return lf_uevents_public_row($row);
    }
    $data = lf_uevents_json_read();
    $row['id'] = (int) ($data['next_id'] ?? 1);
    $data['next_id'] = $row['id'] + 1;
    $data['items'][] = $row;
    lf_uevents_json_write($data);
    return lf_uevents_public_row($row);
}

function lf_uevents_upcoming(int $limit = 200): array
{
    lf_uevents_purge();
    $today = gmdate('Y-m-d');
    $limit = max(1, min(300, $limit));
    if (lf_uevents_store() === 'sqlite') {
        $st = lf_uevents_db()->prepare("SELECT * FROM uevents WHERE status = 'public' AND end_date >= ? ORDER BY start_date ASC, id ASC LIMIT ?");
        $st->execute([$today, $limit]);
        return array_map('lf_uevents_public_row', $st->fetchAll());
    }
    $items = [];
    foreach ((array) (lf_uevents_json_read()['items'] ?? []) as $r) {
        if (is_array($r) && ($r['status'] ?? '') === 'public' && (string) ($r['end_date'] ?? '') >= $today) {
            $items[] = $r;
        }
    }
    usort($items, static function ($a, $b) {
        return strcmp((string) ($a['start_date'] ?? ''), (string) ($b['start_date'] ?? '')) ?: ((int) ($a['id'] ?? 0) - (int) ($b['id'] ?? 0));
    });
    return array_map('lf_uevents_public_row', array_slice($items, 0, $limit));
}

function lf_uevents_by_province(string $province, int $limit = 80): array
{
    $province = strtoupper($province);
    return array_values(array_filter(lf_uevents_upcoming($limit * 2), static function ($e) use ($province) {
        return strtoupper((string) ($e['province'] ?? '')) === $province;
    }));
}

/* -------------------------------------------------------------- chat */

function lf_chat_store(): string
{
    return (extension_loaded('pdo_sqlite') && class_exists('PDO')) ? 'sqlite' : 'json';
}

function lf_chat_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $pdo = new PDO('sqlite:' . lf_dir(LF_DATA_DIR) . '/chat.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 3000');
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sid_hash TEXT NOT NULL,
            display_name TEXT NOT NULL,
            body TEXT NOT NULL,
            lang TEXT NOT NULL DEFAULT 'en',
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'public',
            ip_hash TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS chat_messages_status_id ON chat_messages (status, id);
        CREATE TABLE IF NOT EXISTS chat_presence (
            sid_hash TEXT PRIMARY KEY,
            display_name TEXT NOT NULL,
            last_seen INTEGER NOT NULL
        );
    ");
    return $pdo;
}

function lf_chat_json_file(): string
{
    return lf_dir(LF_DATA_DIR) . '/chat.json';
}

function lf_chat_json_read(): array
{
    $file = lf_chat_json_file();
    if (!is_file($file)) {
        return ['next_id' => 1, 'messages' => [], 'presence' => []];
    }
    $decoded = json_decode((string) @file_get_contents($file), true);
    return is_array($decoded) ? $decoded : ['next_id' => 1, 'messages' => [], 'presence' => []];
}

function lf_chat_json_write(array $data): void
{
    $fh = fopen(lf_chat_json_file(), 'c+');
    if ($fh === false) {
        throw new RuntimeException('chat store not writable');
    }
    flock($fh, LOCK_EX);
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, (string) json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
}

function lf_chat_public_row(array $row): array
{
    return [
        'id' => (int) ($row['id'] ?? 0),
        'name' => (string) ($row['display_name'] ?? ''),
        'body' => (string) ($row['body'] ?? ''),
        'lang' => (string) ($row['lang'] ?? 'en'),
        'created_at' => (string) ($row['created_at'] ?? ''),
    ];
}

function lf_chat_purge(): void
{
    $cutoff = gmdate('Y-m-d H:i:s', time() - 48 * 3600);
    $presenceCut = time() - LF_ONLINE_WINDOW;
    if (lf_chat_store() === 'sqlite') {
        $pdo = lf_chat_db();
        $pdo->prepare("DELETE FROM chat_messages WHERE created_at < ? OR status <> 'public'")->execute([$cutoff]);
        $pdo->prepare('DELETE FROM chat_presence WHERE last_seen < ?')->execute([$presenceCut]);
        return;
    }
    $data = lf_chat_json_read();
    $data['messages'] = array_values(array_filter((array) ($data['messages'] ?? []), static function ($r) use ($cutoff) {
        return is_array($r) && ($r['status'] ?? '') === 'public' && (string) ($r['created_at'] ?? '') >= $cutoff;
    }));
    $pres = [];
    foreach ((array) ($data['presence'] ?? []) as $sid => $row) {
        if (is_array($row) && (int) ($row['last_seen'] ?? 0) >= $presenceCut) {
            $pres[$sid] = $row;
        }
    }
    $data['presence'] = $pres;
    lf_chat_json_write($data);
}

function lf_chat_join(string $sidHash, string $name): array
{
    lf_chat_purge();
    $now = time();
    if (lf_chat_store() === 'sqlite') {
        $pdo = lf_chat_db();
        $pdo->prepare('INSERT INTO chat_presence (sid_hash, display_name, last_seen) VALUES (?,?,?) ON CONFLICT(sid_hash) DO UPDATE SET display_name = excluded.display_name, last_seen = excluded.last_seen')
            ->execute([$sidHash, $name, $now]);
    } else {
        $data = lf_chat_json_read();
        $data['presence'][$sidHash] = ['display_name' => $name, 'last_seen' => $now];
        lf_chat_json_write($data);
    }
    return lf_chat_presence();
}

function lf_chat_presence(): array
{
    lf_chat_purge();
    $cut = time() - LF_ONLINE_WINDOW;
    $out = [];
    if (lf_chat_store() === 'sqlite') {
        $st = lf_chat_db()->prepare('SELECT display_name, last_seen FROM chat_presence WHERE last_seen >= ? ORDER BY last_seen DESC LIMIT 80');
        $st->execute([$cut]);
        foreach ($st->fetchAll() as $row) {
            $out[] = ['name' => (string) $row['display_name'], 'last_seen' => (int) $row['last_seen']];
        }
        return ['online' => count($out), 'people' => $out];
    }
    foreach ((array) (lf_chat_json_read()['presence'] ?? []) as $row) {
        if (!is_array($row) || (int) ($row['last_seen'] ?? 0) < $cut) {
            continue;
        }
        $out[] = ['name' => (string) ($row['display_name'] ?? ''), 'last_seen' => (int) $row['last_seen']];
    }
    usort($out, static fn ($a, $b) => $b['last_seen'] <=> $a['last_seen']);
    return ['online' => count($out), 'people' => array_slice($out, 0, 80)];
}

function lf_chat_feed(int $sinceId = 0, int $limit = 80): array
{
    lf_chat_purge();
    $limit = max(1, min(120, $limit));
    $sinceId = max(0, $sinceId);
    if (lf_chat_store() === 'sqlite') {
        if ($sinceId > 0) {
            $st = lf_chat_db()->prepare("SELECT * FROM chat_messages WHERE status = 'public' AND id > ? ORDER BY id ASC LIMIT ?");
            $st->execute([$sinceId, $limit]);
        } else {
            $st = lf_chat_db()->prepare("SELECT * FROM chat_messages WHERE status = 'public' ORDER BY id DESC LIMIT ?");
            $st->execute([$limit]);
            $rows = array_reverse($st->fetchAll());
            return array_map('lf_chat_public_row', $rows);
        }
        return array_map('lf_chat_public_row', $st->fetchAll());
    }
    $items = array_values(array_filter((array) (lf_chat_json_read()['messages'] ?? []), static function ($r) use ($sinceId) {
        return is_array($r) && ($r['status'] ?? '') === 'public' && (int) ($r['id'] ?? 0) > $sinceId;
    }));
    usort($items, static fn ($a, $b) => ((int) ($a['id'] ?? 0)) <=> ((int) ($b['id'] ?? 0)));
    if ($sinceId === 0) {
        $items = array_slice($items, -$limit);
    } else {
        $items = array_slice($items, 0, $limit);
    }
    return array_map('lf_chat_public_row', $items);
}

function lf_chat_create(string $sidHash, string $name, string $body, string $lang, string $ipHash): array
{
    $stamp = gmdate('Y-m-d H:i:s');
    $row = [
        'sid_hash' => $sidHash,
        'display_name' => $name,
        'body' => $body,
        'lang' => $lang,
        'created_at' => $stamp,
        'status' => 'public',
        'ip_hash' => $ipHash,
    ];
    lf_chat_join($sidHash, $name);
    if (lf_chat_store() === 'sqlite') {
        $pdo = lf_chat_db();
        $pdo->prepare('INSERT INTO chat_messages (sid_hash, display_name, body, lang, created_at, status, ip_hash) VALUES (?,?,?,?,?,?,?)')
            ->execute([$sidHash, $name, $body, $lang, $stamp, 'public', $ipHash]);
        $row['id'] = (int) $pdo->lastInsertId();
        return lf_chat_public_row($row);
    }
    $data = lf_chat_json_read();
    $row['id'] = (int) ($data['next_id'] ?? 1);
    $data['next_id'] = $row['id'] + 1;
    $data['messages'][] = $row;
    lf_chat_json_write($data);
    return lf_chat_public_row($row);
}

function lf_chat_hide(int $id): bool
{
    if ($id < 1) {
        return false;
    }
    if (lf_chat_store() === 'sqlite') {
        $st = lf_chat_db()->prepare("UPDATE chat_messages SET status = 'hidden' WHERE id = ? AND status = 'public'");
        $st->execute([$id]);
        return $st->rowCount() > 0;
    }
    $data = lf_chat_json_read();
    $changed = false;
    foreach ($data['messages'] as &$row) {
        if ((int) ($row['id'] ?? 0) === $id && ($row['status'] ?? '') === 'public') {
            $row['status'] = 'hidden';
            $changed = true;
            break;
        }
    }
    unset($row);
    if ($changed) {
        lf_chat_json_write($data);
    }
    return $changed;
}
