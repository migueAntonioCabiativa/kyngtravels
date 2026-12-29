<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header_remove('X-Powered-By');
ini_set('display_errors', '0');

define('KYNG_API', true);
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/lib/users.php';

$method = $_SERVER['REQUEST_METHOD'];
$path = trim((string) ($_GET['route'] ?? ''), '/');

/** Ejecuta $handler si coinciden método y ruta. Los {id} llegan como enteros. */
function route(string $m, string $pattern, callable $handler): void
{
    global $method, $path;
    if ($m === $method && preg_match('#^v1/' . str_replace('{id}', '(\d{1,18})', $pattern) . '$#', $path, $found)) {
        $handler(...array_map('intval', array_slice($found, 1)));
        exit;
    }
}

try {
    guardOrigin();
    foreach (['auth', 'users', 'rbac', 'groups', 'audit', 'visits', 'setup'] as $file) require __DIR__ . "/routes/$file.php";
    notFound('Ruta no encontrada');
} catch (ApiError $e) {
    send(['error' => ['code' => $e->type, 'message' => $e->getMessage(), 'details' => $e->details]], $e->status);
} catch (PDOException $e) {
    error_log('KyngTravels API: ' . $e->getMessage());
    if (($e->errorInfo[1] ?? 0) === 1062) send(['error' => ['code' => 'CONFLICT', 'message' => 'Ya existe un registro con esos datos']], 409);
    send(['error' => ['code' => 'INTERNAL_ERROR', 'message' => 'Error del servidor. Intenta de nuevo.']], 500);
} catch (Throwable $e) {
    error_log('KyngTravels API: ' . $e);
    send(['error' => ['code' => 'INTERNAL_ERROR', 'message' => 'Error del servidor. Intenta de nuevo.']], 500);
}
