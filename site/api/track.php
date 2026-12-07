<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

const TRACK_TYPES = ['visit', 'ping', 'radio_play', 'game_open', 'video_open', 'note_post'];

function track_reply(int $code, array $body): void
{
    lf_json($code, $body);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    track_reply(405, ['ok' => false]);
}

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '') {
    $originHost = preg_replace('/^www\./', '', strtolower((string) parse_url($origin, PHP_URL_HOST)));
    if ($originHost !== LF_SITE_HOST) {
        track_reply(403, ['ok' => false]);
    }
}

$ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
if (lf_is_bot($ua)) {
    track_reply(200, ['ok' => true, 'skipped' => 'bot']);
}

$type = (string) ($_POST['type'] ?? '');
if (!in_array($type, TRACK_TYPES, true)) {
    track_reply(400, ['ok' => false]);
}

$meta = '';
if ($type === 'game_open') {
    $meta = (string) ($_POST['game'] ?? '');
    if (!in_array($meta, LF_GAMES, true)) {
        track_reply(400, ['ok' => false]);
    }
} elseif ($type === 'radio_play') {
    $code = strtoupper((string) ($_POST['province'] ?? ''));
    $meta = preg_match('/^[A-Z]{2}$/', $code) ? $code : '';
}

try {
    $salt = lf_salt();
    $ipHash = hash('sha256', lf_client_ip() . '|' . $salt);
    if (lf_rate_limited($ipHash)) {
        track_reply(429, ['ok' => false]);
    }

    $clientSid = strtolower((string) ($_POST['sid'] ?? ''));
    $sid = preg_match('/^[a-f0-9]{16,64}$/', $clientSid)
        ? hash('sha256', 'sid|' . $clientSid . '|' . $salt)
        : hash('sha256', 'ip|' . $ipHash);

    lf_stats_record($type, $ipHash, $sid, $type === 'visit' ? lf_country() : '', $meta);
    track_reply(200, ['ok' => true]);
} catch (Throwable $e) {
    error_log('localfriends track: ' . $e->getMessage());
    track_reply(503, ['ok' => false]);
}
