<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

function uevents_origin_ok(): void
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
uevents_origin_ok();

try {
    if ($method === 'GET') {
        $action = (string) ($_GET['action'] ?? 'feed');
        if ($action === 'feed') {
            lf_json(200, ['ok' => true, 'events' => lf_uevents_upcoming((int) ($_GET['limit'] ?? 200))], 20);
        }
        if ($action === 'province') {
            $p = strtoupper(trim((string) ($_GET['p'] ?? '')));
            if (!preg_match('/^[A-Z]{2}$/', $p)) {
                lf_json(400, ['ok' => false, 'error' => 'province']);
            }
            lf_json(200, ['ok' => true, 'events' => lf_uevents_by_province($p, (int) ($_GET['limit'] ?? 80))], 15);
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

    $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    if (lf_is_bot($ua)) {
        lf_json(200, ['ok' => true, 'skipped' => 'bot']);
    }

    $salt = lf_salt();
    $ipHash = hash('sha256', lf_client_ip() . '|uevents|' . $salt);
    $uaHash = hash('sha256', $ua . '|' . $salt);

    if (trim((string) ($body['hp'] ?? '')) !== '') {
        lf_json(200, ['ok' => true, 'skipped' => 'hp']);
    }

    if (lf_notes_rate($ipHash, 'ue_burst', 3, 600) || lf_notes_rate($ipHash, 'ue_day', 15, 86400)) {
        lf_json(429, ['ok' => false, 'error' => 'rate']);
    }

    $name = trim((string) ($body['name'] ?? ''));
    $name = preg_replace('/\s+/u', ' ', $name) ?? '';
    $title = trim((string) ($body['title'] ?? ''));
    $title = preg_replace('/\s+/u', ' ', $title) ?? '';
    $text = trim((string) ($body['body'] ?? ''));
    $text = preg_replace('/\s+/u', ' ', $text) ?? '';
    $cityName = trim((string) ($body['city'] ?? ''));
    $province = strtoupper(trim((string) ($body['p'] ?? '')));
    $start = substr(trim((string) ($body['start'] ?? '')), 0, 10);
    $end = substr(trim((string) ($body['end'] ?? '')), 0, 10);
    $urlRaw = trim((string) ($body['url'] ?? ''));
    $lang = strtolower(trim((string) ($body['lang'] ?? 'en')));
    if ($lang !== 'fr') {
        $lang = 'en';
    }

    if ($end === '') {
        $end = $start;
    }

    $nameLen = mb_strlen($name, 'UTF-8');
    $titleLen = mb_strlen($title, 'UTF-8');
    $bodyLen = mb_strlen($text, 'UTF-8');
    if ($nameLen < 2 || $nameLen > 24 || $titleLen < 3 || $titleLen > 100 || $bodyLen > 280) {
        lf_json(400, ['ok' => false, 'error' => 'length']);
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $start) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $end)) {
        lf_json(400, ['ok' => false, 'error' => 'date']);
    }
    if ($end < $start) {
        lf_json(400, ['ok' => false, 'error' => 'date']);
    }
    $today = gmdate('Y-m-d');
    $horizon = gmdate('Y-m-d', time() + 180 * 86400);
    if ($start < $today || $start > $horizon || $end > $horizon) {
        lf_json(400, ['ok' => false, 'error' => 'date']);
    }
    if (preg_match('/<\s*script/i', $name . ' ' . $title . ' ' . $text)) {
        lf_json(400, ['ok' => false, 'error' => 'links']);
    }

    $url = '';
    if ($urlRaw !== '') {
        $safe = lf_safe_url($urlRaw);
        if ($safe === null) {
            lf_json(400, ['ok' => false, 'error' => 'url']);
        }
        $url = $safe;
    }

    $key = lf_city_key($cityName, $province);
    $cities = lf_notes_cities();
    if (!isset($cities[$key])) {
        lf_json(400, ['ok' => false, 'error' => 'city']);
    }

    $event = lf_uevents_create($cities[$key], $title, $text, $start, $end, $url, $name, $lang, $ipHash, substr($uaHash, 0, 32));
    lf_json(200, ['ok' => true, 'event' => $event]);
} catch (Throwable $e) {
    error_log('localfriends uevents: ' . $e->getMessage());
    lf_json(503, ['ok' => false, 'error' => 'server']);
}
