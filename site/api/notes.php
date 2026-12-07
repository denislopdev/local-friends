<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

function notes_origin_ok(): void
{
    $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin === '') {
        return;
    }
    $originHost = preg_replace('/^www\./', '', strtolower((string) parse_url($origin, PHP_URL_HOST)));
    if ($originHost !== LF_SITE_HOST) {
        lf_json(403, ['ok' => false, 'error' => 'origin']);
    }
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
notes_origin_ok();

try {
    if ($method === 'GET') {
        $action = (string) ($_GET['action'] ?? 'feed');
        if ($action === 'feed') {
            lf_json(200, ['ok' => true, 'notes' => lf_notes_feed((int) ($_GET['limit'] ?? 40))], 15);
        }
        if ($action === 'map') {
            lf_json(200, ['ok' => true, 'places' => lf_notes_map()], 20);
        }
        if ($action === 'city') {
            $city = trim((string) ($_GET['city'] ?? ''));
            $p = strtoupper(trim((string) ($_GET['p'] ?? '')));
            $key = lf_city_key($city, $p);
            $cities = lf_notes_cities();
            if (!isset($cities[$key])) {
                lf_json(400, ['ok' => false, 'error' => 'city']);
            }
            lf_json(200, [
                'ok' => true,
                'city' => $cities[$key],
                'notes' => lf_notes_by_city($key, (int) ($_GET['limit'] ?? 40)),
            ], 10);
        }
        if ($action === 'province') {
            $p = strtoupper(trim((string) ($_GET['p'] ?? '')));
            if (!preg_match('/^[A-Z]{2}$/', $p)) {
                lf_json(400, ['ok' => false, 'error' => 'province']);
            }
            lf_json(200, [
                'ok' => true,
                'notes' => lf_notes_by_province($p, (int) ($_GET['limit'] ?? 40)),
            ], 10);
        }
        lf_json(400, ['ok' => false, 'error' => 'action']);
    }

    if ($method !== 'POST') {
        lf_json(405, ['ok' => false]);
    }

    $raw = (string) file_get_contents('php://input');
    $body = json_decode($raw, true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $action = (string) ($body['action'] ?? 'create');
    $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    if (lf_is_bot($ua)) {
        lf_json(200, ['ok' => true, 'skipped' => 'bot']);
    }

    $salt = lf_salt();
    $ipHash = hash('sha256', lf_client_ip() . '|notes|' . $salt);
    $uaHash = hash('sha256', $ua . '|' . $salt);

    if ($action === 'report') {
        if (lf_notes_rate($ipHash, 'report', 10, 3600)) {
            lf_json(429, ['ok' => false, 'error' => 'rate']);
        }
        $id = (int) ($body['id'] ?? 0);
        if ($id < 1) {
            lf_json(400, ['ok' => false, 'error' => 'id']);
        }
        $count = lf_notes_report($id, $ipHash);
        lf_json(200, ['ok' => true, 'reports' => $count]);
    }

    if ($action === 'hide') {
        $token = (string) ($body['token'] ?? ($_GET['token'] ?? ''));
        if ($token === '' || !hash_equals(lf_notes_secret(), $token)) {
            lf_json(403, ['ok' => false, 'error' => 'token']);
        }
        $id = (int) ($body['id'] ?? ($_GET['id'] ?? 0));
        lf_json(200, ['ok' => lf_notes_hide($id)]);
    }

    if ($action !== 'create') {
        lf_json(400, ['ok' => false, 'error' => 'action']);
    }

    // Honeypot
    if (trim((string) ($body['hp'] ?? '')) !== '') {
        lf_json(200, ['ok' => true, 'skipped' => 'hp']);
    }

    if (lf_notes_rate($ipHash, 'burst', 3, 600) || lf_notes_rate($ipHash, 'day', 20, 86400)) {
        lf_json(429, ['ok' => false, 'error' => 'rate']);
    }

    $name = trim((string) ($body['name'] ?? ''));
    $name = preg_replace('/\s+/u', ' ', $name) ?? '';
    $text = trim((string) ($body['body'] ?? ''));
    $text = preg_replace('/\s+/u', ' ', $text) ?? '';
    $cityName = trim((string) ($body['city'] ?? ''));
    $province = strtoupper(trim((string) ($body['p'] ?? '')));
    $parentId = (int) ($body['parent_id'] ?? 0);
    $lang = strtolower(trim((string) ($body['lang'] ?? 'en')));
    if ($lang !== 'fr') {
        $lang = 'en';
    }

    $nameLen = mb_strlen($name, 'UTF-8');
    $bodyLen = mb_strlen($text, 'UTF-8');
    if ($nameLen < 2 || $nameLen > 24 || $bodyLen < 1 || $bodyLen > 280) {
        lf_json(400, ['ok' => false, 'error' => 'length']);
    }
    if (preg_match('/https?:\/\/|www\.|<\s*script/i', $name . ' ' . $text)) {
        lf_json(400, ['ok' => false, 'error' => 'links']);
    }

    $parent = null;
    if ($parentId > 0) {
        $parent = lf_notes_find($parentId);
        if (!is_array($parent) || ($parent['status'] ?? '') !== 'public') {
            lf_json(400, ['ok' => false, 'error' => 'parent']);
        }
        // Replies stay in the parent's city.
        $cityName = (string) ($parent['city'] ?? $cityName);
        $province = strtoupper((string) ($parent['province'] ?? $province));
    }

    $key = lf_city_key($cityName, $province);
    $cities = lf_notes_cities();
    if (!isset($cities[$key])) {
        lf_json(400, ['ok' => false, 'error' => 'city']);
    }

    $note = lf_notes_create($cities[$key], $name, $text, $lang, $ipHash, substr($uaHash, 0, 32), $parentId);
    try {
        $statsIp = hash('sha256', lf_client_ip() . '|' . $salt);
        $sid = hash('sha256', 'ip|' . $statsIp);
        lf_stats_record('note_post', $statsIp, $sid, '', '');
    } catch (Throwable $ignored) {
        // Stats must not block note creation.
    }
    lf_json(200, ['ok' => true, 'note' => $note]);
} catch (Throwable $e) {
    error_log('localfriends notes: ' . $e->getMessage());
    lf_json(503, ['ok' => false, 'error' => 'server']);
}
