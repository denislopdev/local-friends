<?php

declare(strict_types=1);

/**
 * One-shot demo seed for 13 main cities (notes + uevents).
 * GET/POST ?token=NOTES_SECRET
 * Idempotent via private/data/demo_seeded.flag
 */

require __DIR__ . '/../private/lib.php';

header('Content-Type: application/json; charset=utf-8');

$token = (string) ($_GET['token'] ?? $_POST['token'] ?? '');
$ok = false;
if ($token !== '') {
    // Prefer notes admin secret when present; fall back to site salt for first-run seeding.
    try {
        $ok = hash_equals(lf_notes_secret(), $token);
    } catch (Throwable $e) {
        $ok = false;
    }
    if (!$ok) {
        $ok = hash_equals(lf_salt(), $token);
    }
}
if (!$ok) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'token']);
    exit;
}

$flag = lf_dir(LF_DATA_DIR) . '/demo_seeded.flag';
if (is_file($flag) && !isset($_GET['force'])) {
    echo json_encode(['ok' => true, 'skipped' => true, 'reason' => 'already_seeded']);
    exit;
}

$notesPool = [
    ['en', 'Maya', 'Anyone free for a walk this weekend?'],
    ['en', 'Sam', 'Best coffee spot downtown? Drop a tip.'],
    ['en', 'Jordan', 'New in town — what should I see first?'],
    ['fr', 'Camille', 'Quelqu’un pour un café ce week-end?'],
    ['fr', 'Alex', 'Bon resto pas cher près du centre?'],
    ['en', 'Riley', 'Sunset views tonight — who’s in?'],
    ['en', 'Taylor', 'Looking for a pickup basketball game.'],
    ['fr', 'Noah', 'Concert local bientôt? Dites-moi!'],
    ['en', 'Casey', 'Quiet parks for reading — recommendations?'],
    ['en', 'Quinn', 'Hello from the map! Glad this exists.'],
];

$eventPool = [
    ['en', 'Neighbourhood meetup', 'This could be your meetup. Share the link, invite people from your city, and claim the table — look for Local Friends.'],
    ['en', 'Board game evening', 'Bring a favourite game or just join a table. Hit Share to invite friends; this hangout can be yours.'],
    ['en', 'City photo walk', 'Easy stroll, phones welcome. Share this event and start inviting people — make it your walk.'],
    ['fr', 'Café-rencontre', 'Ce rendez-vous pourrait être le vôtre. Partagez le lien, invitez des gens de votre ville — venez comme vous êtes.'],
    ['en', 'Park picnic', 'Bring a snack and say hi. Tap Share to invite locals — this picnic could be yours.'],
    ['fr', 'Balade en ville', 'Petite marche pour se rencontrer. Partagez l’événement et commencez à inviter.'],
    ['en', 'Open mic hangout', 'Listen or share a short story. Share the link and invite your crowd — friendly and open.'],
    ['en', 'Market morning', 'Meet at the market entrance at 10. Copy the link, invite people, make this your morning.'],
];

$hosts = ['Ava', 'Ben', 'Léa', 'Omar', 'Priya', 'Chris', 'Sofia', 'Marc'];

try {
    $cities = [];
    foreach (lf_notes_cities() as $c) {
        // main cities from cities.json
        $cities[] = $c;
    }
    $raw = json_decode((string) file_get_contents(dirname(__DIR__) . '/assets/data/cities.json'), true);
    $mainKeys = [];
    foreach ((array) ($raw['cities'] ?? []) as $row) {
        if (!empty($row['main'])) {
            $mainKeys[lf_city_key((string) $row['name'], (string) $row['p'])] = true;
        }
    }
    $main = [];
    foreach ($cities as $c) {
        if (isset($mainKeys[$c['key']])) {
            $main[] = $c;
        }
    }
    if (count($main) < 10) {
        throw new RuntimeException('main cities not found');
    }

    $seedIp = 'seed';
    $seedUa = 'seed';
    $noteN = 0;
    $eventN = 0;
    $ni = 0;
    $ei = 0;

    // Ensure DBs exist
    lf_notes_db();
    lf_uevents_db();

    foreach ($main as $i => $city) {
        $countNotes = 2 + ($i % 2); // 2 or 3
        for ($k = 0; $k < $countNotes; $k++) {
            $tpl = $notesPool[$ni % count($notesPool)];
            $ni++;
            $daysAgo = ($i + $k) % 5;
            $stamp = gmdate('Y-m-d H:i:s', time() - $daysAgo * 86400 - ($k + 1) * 3600);
            $pdo = lf_notes_db();
            $pdo->prepare('INSERT INTO notes (city_key, city, province, lat, lon, display_name, body, lang, created_at, status, ip_hash, ua_hash, parent_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0)')
                ->execute([
                    $city['key'], $city['city'], $city['province'], $city['lat'], $city['lon'],
                    $tpl[1], $tpl[2], $tpl[0], $stamp, 'public', $seedIp, $seedUa,
                ]);
            $noteN++;
        }

        $countEvents = 2 + (($i + 1) % 2);
        for ($k = 0; $k < $countEvents; $k++) {
            $tpl = $eventPool[$ei % count($eventPool)];
            $ei++;
            $dayOffset = 1 + (($i + $k) % 7);
            $start = gmdate('Y-m-d', time() + $dayOffset * 86400);
            $host = $hosts[($i + $k) % count($hosts)];
            lf_uevents_create($city, $tpl[1], $tpl[2], $start, $start, '', $host, $tpl[0], $seedIp, $seedUa);
            $eventN++;
        }
    }

    file_put_contents($flag, gmdate('c') . " notes={$noteN} events={$eventN}\n", LOCK_EX);

    echo json_encode([
        'ok' => true,
        'cities' => count($main),
        'notes' => $noteN,
        'events' => $eventN,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
} catch (Throwable $e) {
    error_log('seed_demo: ' . $e->getMessage());
    http_response_code(503);
    echo json_encode(['ok' => false, 'error' => 'server', 'detail' => $e->getMessage()]);
}
