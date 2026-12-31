<?php
// Diagnóstico de un solo uso: súbelo a public_html/, ábrelo una vez y se borra solo.
// No muestra contraseñas, usuarios ni datos.
header('Content-Type: text/plain; charset=utf-8');
ini_set('display_errors', '0');
register_shutdown_function(static fn() => @unlink(__FILE__));

echo 'PHP ', PHP_VERSION, "\n";
foreach (['pdo_mysql', 'mbstring', 'intl'] as $e) echo "Extensión $e: ", extension_loaded($e) ? 'sí' : 'FALTA', "\n";
if (!is_file(__DIR__ . '/api/.env')) exit("FALTA el archivo public_html/api/.env (revisa el nombre: empieza con punto).\n");

define('KYNG_API', true);
require __DIR__ . '/api/lib/db.php';
foreach (['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASS'] as $k) echo "$k: ", env($k) !== '' ? 'definida' : 'VACÍA o no está', "\n";
echo 'DB_HOST es localhost: ', env('DB_HOST') === 'localhost' ? 'sí' : 'NO', "\n";

try {
    db();
    echo "Conexión: correcta\n";
    $faltan = array_diff(['users', 'sessions', 'roles', 'permissions', 'applications', 'audit_logs', 'login_attempts', 'credentials'], array_column(array_map('array_values', all('SHOW TABLES')), 0));
    echo $faltan ? 'Faltan tablas: ' . implode(', ', $faltan) . " (pega 01-initial_schema.sql y 02-seed_base_data.sql)\n" : "Tablas: completas\n";
} catch (PDOException $e) {
    $codigo = $e->errorInfo[1] ?? $e->getCode();
    $causa = [1045 => 'usuario o contraseña rechazados para este DB_HOST', 1044 => 'ese usuario no tiene permiso sobre esa base', 1049 => 'la base DB_NAME no existe',
        2002 => 'no se llega al servidor: revisa DB_HOST', 2005 => 'DB_HOST no existe'][$codigo] ?? 'otra causa';
    echo "Conexión: FALLA, código $codigo: $causa\n";
}
