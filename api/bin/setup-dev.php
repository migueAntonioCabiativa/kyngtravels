<?php
// Base de desarrollo igual que en Hostinger: una base y un usuario con todos los permisos sobre ella.
// Los nombres llevan el sufijo _dev. Las tablas y datos son los mismos de database/sql/hostinger/.
// Uso: npm run db:dev -- [--name=NOMBRE_BASE] [--user=USUARIO]
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../lib/migrations.php';
require __DIR__ . '/../lib/cli.php';

function stop(string $message): never { fwrite(STDERR, $message . "\n"); exit(1); }

$o = getopt('', ['name:', 'user:'], $rest);
if ($rest < $argc) stop("Opción no reconocida: {$argv[$rest]}. Usa --name=... y --user=...");
if (env('APP_ENV', 'development') !== 'development') stop('Este comando es solo para desarrollo (APP_ENV).');

$dev = fn(string $v) => str_ends_with($v, '_dev') ? $v : $v . '_dev';
$name = $dev($o['name'] ?? ask('Nombre de la base de datos (sin _dev)'));
$user = $dev($o['user'] ?? ask('Nombre del usuario (sin _dev)'));
if (!preg_match('/^[A-Za-z0-9_]{5,64}$/', $name)) stop('Nombre de base no válido: letras, números y _.');
if (!preg_match('/^[A-Za-z0-9_]{5,32}$/', $user)) stop('Usuario no válido: letras, números y _, máximo 32 con el _dev.');

$typed = env('DEV_DB_PASSWORD') ?: (stream_isatty(STDIN) ? ask("Contraseña para $user (Enter para generarla)", true) : '');
// Si no se escribe y el .env ya es de este usuario, se conserva la que tiene.
$password = $typed ?: (env('DB_USER') === $user ? env('DB_PASS') : rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '='));
if (strlen($password) < 12 || preg_match('/[\'"\\\\`\x00-\x20]/', $password)) stop('Mínimo 12 caracteres, sin espacios, comillas ni barra invertida.');

try {
    $root = env('PROVISION_ADMIN_PASSWORD') ?: ask('Contraseña de root de MySQL', true);
    $admin = new PDO(sprintf('mysql:host=%s;port=%s;charset=utf8mb4', env('DB_HOST', '127.0.0.1'), env('DB_PORT', '3306')),
        env('PROVISION_ADMIN_USER', 'root'), $root, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $host = (string) $admin->query("SELECT SUBSTRING_INDEX(USER(), '@', -1)")->fetchColumn();
    $admin->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $admin->exec("CREATE USER IF NOT EXISTS '$user'@'$host' IDENTIFIED BY " . $admin->quote($password));
    // En GRANT, "_" es un comodín: se escapa para que el permiso sea solo sobre esta base.
    $admin->exec('GRANT ALL PRIVILEGES ON `' . str_replace('_', '\\_', $name) . "`.* TO '$user'@'$host'");

    try {
        new PDO(sprintf('mysql:host=%s;port=%s;dbname=%s', env('DB_HOST', '127.0.0.1'), env('DB_PORT', '3306'), $name), $user, $password);
    } catch (PDOException) {
        stop("El usuario $user ya existía con otra contraseña. Vuelve a ejecutar y escribe la suya.");
    }
    writeEnv(__DIR__ . '/../.env', ['DB_NAME' => $name, 'DB_USER' => $user, 'DB_PASS' => $password]);
    [$_ENV['DB_NAME'], $_ENV['DB_USER'], $_ENV['DB_PASS']] = [$name, $user, $password];

    $done = migrate();
    echo "Base $name y usuario $user listos. " . ($done ? 'Migraciones: ' . implode(', ', $done) : 'Migraciones al día') . "\n";
    echo "Se actualizó api/.env. Siguiente: npm run db:admin y npm run deploy:dev\n";
} catch (PDOException | RuntimeException $e) {
    stop('MySQL: ' . $e->getMessage());
}
