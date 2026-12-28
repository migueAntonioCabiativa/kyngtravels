<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

/* Para servidores sin consola (Hostinger). Solo existe mientras .env tenga SETUP_KEY (32+ caracteres). */
function setupGuard(): void
{
    $key = env('SETUP_KEY');
    if (strlen($key) < 32) notFound('Ruta no encontrada');
    rateLimitSafe();
    if (!hash_equals($key, $_SERVER['HTTP_X_SETUP_KEY'] ?? '')) forbidden('Clave de instalación incorrecta');
}
function rateLimitSafe(): void
{
    if (one("SHOW TABLES LIKE 'login_attempts'")) rateLimit();
}

route('POST', 'setup/migrate', function () {
    setupGuard();
    require __DIR__ . '/../lib/migrations.php';
    send(['applied' => migrate()]);
});
route('POST', 'setup/admin', function () {
    setupGuard();
    $d = input(userRules('username', 'email', 'firstName', 'lastName') + ['password' => raw(12, 256)], ['username', 'email', 'firstName', 'lastName']);
    $token = createFirstAdmin($d, $d['password'] ?? null);
    send(['created' => true] + ($token ? ['token' => $token] : []), 201);
});
