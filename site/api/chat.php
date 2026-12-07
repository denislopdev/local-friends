<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

function chat_origin_ok(): void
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

function chat_sid_hash(string $clientSid, string $salt): string
{
    $clientSid = strtolower(trim($clientSid));
    if (!preg_match('/^[a-f0-9]{16,64}$/', $clientSid)) {
        return hash('sha256', 'anon|' . lf_client_ip() . '|' . $salt);
    }
    return hash('sha256', 'chatsid|' . $clientSid . '|' . $salt);
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
chat_origin_ok();

try {
    if ($method === 'GET') {
        $action = (string) ($_GET['action'] ?? 'feed');
        if ($action === 'feed') {
            $since = (int) ($_GET['since'] ?? 0);
            $msgs = lf_chat_feed($since, (int) ($_GET['limit'] ?? 80));
            $pres = lf_chat_presence();
            lf_json(200, ['ok' => true, 'messages' => $msgs, 'online' => $pres['online'], 'people' => $pres['people']], 0);
        }
        if ($action === 'presence') {
            $pres = lf_chat_presence();
            lf_json(200, ['ok' => true, 'online' => $pres['online'], 'people' => $pres['people']], 0);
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
    $ipHash = hash('sha256', lf_client_ip() . '|chat|' . $salt);
    $sidHash = chat_sid_hash((string) ($body['sid'] ?? ''), $salt);
    $action = (string) ($body['action'] ?? 'create');

    if ($action === 'hide') {
        $token = (string) ($body['token'] ?? '');
        if ($token === '' || !hash_equals(lf_notes_secret(), $token)) {
            lf_json(403, ['ok' => false, 'error' => 'token']);
        }
        lf_json(200, ['ok' => lf_chat_hide((int) ($body['id'] ?? 0))]);
    }

    if (trim((string) ($body['hp'] ?? '')) !== '') {
        lf_json(200, ['ok' => true, 'skipped' => 'hp']);
    }

    $name = trim((string) ($body['name'] ?? ''));
    $name = preg_replace('/\s+/u', ' ', $name) ?? '';
    $nameLen = mb_strlen($name, 'UTF-8');
    if ($nameLen < 2 || $nameLen > 24) {
        lf_json(400, ['ok' => false, 'error' => 'length']);
    }
    if (preg_match('/https?:\/\/|www\.|<\s*script/i', $name)) {
        lf_json(400, ['ok' => false, 'error' => 'links']);
    }

    if ($action === 'join') {
        $pres = lf_chat_join($sidHash, $name);
        lf_json(200, ['ok' => true, 'online' => $pres['online'], 'people' => $pres['people']]);
    }

    if ($action !== 'create') {
        lf_json(400, ['ok' => false, 'error' => 'action']);
    }

    if (lf_notes_rate($ipHash, 'chat_burst', 10, 60) || lf_notes_rate($ipHash, 'chat_day', 200, 86400)) {
        lf_json(429, ['ok' => false, 'error' => 'rate']);
    }

    $text = trim((string) ($body['body'] ?? ''));
    $text = preg_replace('/\s+/u', ' ', $text) ?? '';
    $bodyLen = mb_strlen($text, 'UTF-8');
    if ($bodyLen < 1 || $bodyLen > 280) {
        lf_json(400, ['ok' => false, 'error' => 'length']);
    }
    if (preg_match('/https?:\/\/|www\.|<\s*script/i', $text)) {
        lf_json(400, ['ok' => false, 'error' => 'links']);
    }

    $lang = strtolower(trim((string) ($body['lang'] ?? 'en')));
    if ($lang !== 'fr') {
        $lang = 'en';
    }

    $msg = lf_chat_create($sidHash, $name, $text, $lang, $ipHash);
    $pres = lf_chat_presence();
    lf_json(200, ['ok' => true, 'message' => $msg, 'online' => $pres['online'], 'people' => $pres['people']]);
} catch (Throwable $e) {
    error_log('localfriends chat: ' . $e->getMessage());
    lf_json(503, ['ok' => false, 'error' => 'server']);
}
