<?php
// Genera en database/sql/ los .sql para copiar y pegar. Las tablas y datos salen de api/migrations/.
// Uso: php api/bin/export-sql.php           -> tablas, datos básicos y usuarios de base de datos
//      php api/bin/export-sql.php --admin   -> SQL del primer super administrador (pide sus datos)
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../lib/db.php';
require __DIR__ . '/../lib/http.php';
require __DIR__ . '/../lib/auth.php';
require __DIR__ . '/../lib/users.php';
require __DIR__ . '/../lib/cli.php';

$root = dirname(__DIR__, 2) . '/database/sql';
$dir = "$root/hostinger";
if (!is_dir($dir) && !mkdir($dir, 0755, true)) { fwrite(STDERR, "No se pudo crear $dir\n"); exit(1); }

function lit(string $v): string { return "'" . str_replace(['\\', "'"], ['\\\\', "''"], $v) . "'"; }

try {
    if (in_array('--admin', $argv, true)) {
        $d = [];
        foreach (['username' => 'Usuario', 'email' => 'Correo', 'firstName' => 'Nombre', 'lastName' => 'Apellido'] as $k => $label) $d[$k] = userRules($k)[$k](ask($label), $k);
        $user = lit($d['username']);
        $noSuper = "NOT EXISTS (SELECT 1 FROM user_roles x JOIN roles y ON y.id = x.role_id WHERE y.code = 'SUPER_ADMIN')";
        $insert = fn(string $status) => "INSERT INTO users (username, email, first_name, last_name, status)\n  SELECT $user, " . lit($d['email']) . ', ' . lit($d['firstName']) . ', ' . lit($d['lastName']) . ", '$status' FROM DUAL WHERE $noSuper;\n";
        $mine = fn(string $columns) => "SELECT $columns FROM users u WHERE u.username = $user AND $noSuper";
        $role = "INSERT INTO user_roles (user_id, role_id)\n  SELECT u.id, r.id FROM users u JOIN roles r ON r.code = 'SUPER_ADMIN' JOIN applications a ON a.id = r.application_id AND a.code = 'portal'\n  WHERE u.username = $user AND $noSuper;\n";
        $token = null;
        if (in_array('--set-password', $argv, true)) {
            $password = ask('Contraseña (mínimo 12 caracteres)', true);
            if (mb_strlen($password) < 12 || mb_strlen($password) > 256) throw new RuntimeException('La contraseña debe tener entre 12 y 256 caracteres.');
            if ($password !== ask('Repite la contraseña', true)) throw new RuntimeException('Las contraseñas no coinciden.');
            assertPasswordNotPersonal($password, $d['username'], $d['email']);
            $access = "INSERT IGNORE INTO credentials (user_id, password_hash, password_changed_at)\n  " . $mine('u.id, ' . lit(hashPassword($password)) . ', NOW()') . ";\n";
            $sql = $insert('ACTIVE') . $access . $role;
        } else {
            $token = token();
            // UTC, igual que la API: phpMyAdmin puede usar otra zona horaria.
            $access = "INSERT INTO user_invitations (user_id, token_hash, expires_at)\n  " . $mine("u.id, " . lit(hash('sha256', $token)) . ", UTC_TIMESTAMP() + INTERVAL 24 HOUR") . ";\n";
            $sql = $insert('PENDING') . $access . $role;
        }
        $sql = "-- Primer super administrador. No hace nada si ya existe uno. Borra este archivo después de usarlo.\n" . $sql;
        file_put_contents("$dir/admin.sql", $sql);
        chmod("$dir/admin.sql", 0600);
        echo "Escrito database/sql/hostinger/admin.sql. Pégalo en phpMyAdmin y después bórralo.\n";
        if ($token) echo "\nDespués de pegarlo, crea tu contraseña aquí (24 horas, un solo uso, cambia TU-DOMINIO):\n\nhttps://TU-DOMINIO/accept-invitation#token=$token\n\n";
        exit;
    }

    $n = 0;
    foreach (glob(__DIR__ . '/../migrations/*.php') as $file) {
        $name = basename($file, '.php');
        $statements = (static fn() => require $file)();
        // Queda anotada como aplicada, igual que si la hubiera ejecutado migrate.php.
        $statements[] = 'CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(100) PRIMARY KEY, executed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)';
        $statements[] = 'INSERT IGNORE INTO schema_migrations (id) VALUES (' . lit($name) . ')';
        file_put_contents(sprintf("%s/%02d-%s.sql", $dir, ++$n, substr($name, 4)), "-- Generado desde api/migrations/$name.php. Se puede ejecutar más de una vez.\n" . implode(";\n\n", $statements) . ";\n");
        echo sprintf("database/sql/hostinger/%02d-%s.sql\n", $n, substr($name, 4));
    }
    // Usuarios de MySQL: solo sirven en un servidor donde seas administrador.
    foreach (['development', 'production'] as $environment) {
        passthru(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/provision-db.php') . " --env $environment --export-sql " . escapeshellarg("$root/servidor-propio"), $code);
        if ($code !== 0) exit($code);
    }
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
