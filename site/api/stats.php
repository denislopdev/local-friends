<?php

declare(strict_types=1);

require __DIR__ . '/../private/lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    lf_json(405, ['ok' => false]);
}

try {
    $body = lf_cached('stats_summary', 20, static function (): string {
        return (string) json_encode(
            ['ok' => true, 'generated' => gmdate('c')] + lf_stats_summary(),
            JSON_UNESCAPED_SLASHES
        );
    });
    if ($body === null) {
        throw new RuntimeException('summary unavailable');
    }
    lf_send(200, $body);
} catch (Throwable $e) {
    error_log('localfriends stats: ' . $e->getMessage());
    lf_json(503, ['ok' => false]);
}
