<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

// Páginas públicas que se cuentan. Al crear una página nueva, añádela aquí.
const SITE_PAGES = [
    '/' => 'Inicio',
    '/aviso-legal' => 'Aviso legal',
    '/politica-de-privacidad' => 'Política de privacidad',
];
// La base guarda en UTC; los días de las visitas son los de Colombia.
const TODAY_CO = 'DATE(UTC_TIMESTAMP() - INTERVAL 5 HOUR)';

/** La web avisa aquí cada visita. Es pública: no necesita sesión. */
route('POST', 'visits', function () {
    $page = input(['page' => oneOf(array_keys(SITE_PAGES))], ['page'])['page'];
    // Los buscadores y otros robots no cuentan.
    if (!preg_match('/bot|crawl|spider|slurp|preview|headless|lighthouse/i', userAgent())) {
        q('INSERT INTO page_visits (page, day, visits) VALUES (?, ' . TODAY_CO . ', 1) ON DUPLICATE KEY UPDATE visits = visits + 1', [$page]);
    }
    send(null, 204);
});

route('GET', 'admin/visits', function () {
    authorize('visits.read');
    $sums = 'COALESCE(SUM(visits), 0) AS total, COALESCE(SUM(IF(day = ' . TODAY_CO . ', visits, 0)), 0) AS today, COALESCE(SUM(IF(day > ' . TODAY_CO . ' - INTERVAL 30 DAY, visits, 0)), 0) AS last30';
    $by = [];
    foreach (all("SELECT page, $sums FROM page_visits GROUP BY page") as $r) $by[$r['page']] = $r;
    $pages = [];
    // Las páginas sin visitas salen en cero; las que ya no existen conservan su historial.
    foreach (SITE_PAGES + array_combine(array_keys($by), array_keys($by)) as $page => $name) {
        $r = $by[$page] ?? [];
        $pages[] = ['page' => $page, 'name' => $name, 'total' => (int) ($r['total'] ?? 0), 'today' => (int) ($r['today'] ?? 0), 'last30' => (int) ($r['last30'] ?? 0)];
    }
    usort($pages, fn($a, $b) => $b['total'] <=> $a['total']);
    $since = val('SELECT MIN(day) FROM page_visits');
    send(['total' => array_sum(array_column($pages, 'total')), 'today' => array_sum(array_column($pages, 'today')), 'last30' => array_sum(array_column($pages, 'last30')), 'since' => $since, 'pages' => $pages]);
});
