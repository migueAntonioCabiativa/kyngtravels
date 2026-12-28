<?php
// Crea la base, las cuentas de MySQL y sus permisos. Se ejecuta con un administrador (root).
// Nunca ejecuta DROP, y no cambia la contraseña de una cuenta que ya existe salvo con --rotate-passwords.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../lib/migrations.php';
require __DIR__ . '/../lib/cli.php';

const USAGE = <<<TXT
Uso: php api/bin/provision-db.php [opciones]

  --env <development|production>  por defecto development (o APP_ENV del .env)
  --phase <pre|post|all>          pre: base y cuentas; post: permisos sobre las tablas; all: todo (por defecto)
  --host <host>                   desde dónde se conectan las cuentas (por defecto se detecta; obligatorio en producción)
  --dry-run                       muestra el SQL sin contraseñas y sin conectarse
  --export-sql <carpeta>          escribe los .sql sin conectarse
  --rotate-passwords              cambia también la contraseña de las cuentas que ya existen
  --generate-passwords            no pregunta las contraseñas de las cuentas
  --confirm-production            obligatoria con --env production

Administrador: PROVISION_DB_HOST (127.0.0.1), PROVISION_DB_PORT (3306), PROVISION_ADMIN_USER (root)
y PROVISION_ADMIN_PASSWORD (se pregunta si falta).

TXT;

function stop(string $message): never { fwrite(STDERR, $message . "\n"); exit(1); }

/** Pasos ordenados: [fase, nombre, sentencias]. */
function plan(string $db, string $host, bool $production, array $passwords, bool $rotate, array $tables): array
{
    $account = fn(string $role) => "'{$db}_$role'@'" . ($role === 'backup' ? 'localhost' : $host) . "'";
    $users = $production ? ['migrator', 'app', 'backup'] : ['migrator', 'app'];
    $identified = fn(string $verb) => array_values(array_map(fn($r) => "$verb {$account($r)} IDENTIFIED BY '{$passwords[$r]}'", array_filter($users, fn($r) => isset($passwords[$r]))));

    $steps = [['pre', 'create-database', ["CREATE DATABASE IF NOT EXISTS `$db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"]]];
    if ($create = $identified('CREATE USER IF NOT EXISTS')) $steps[] = ['pre', 'create-users', $create];
    if ($rotate) $steps[] = ['pre', 'rotate-passwords', $identified('ALTER USER')];
    $steps[] = ['pre', 'grant-migrator', array_merge($production ? ["ALTER USER {$account('migrator')} ACCOUNT UNLOCK"] : [],
        ["GRANT CREATE, ALTER, INDEX, REFERENCES, DROP, SELECT, INSERT, UPDATE, DELETE ON `$db`.* TO {$account('migrator')}"])];
    if ($production) $steps[] = ['pre', 'grant-backup', ["GRANT SELECT, LOCK TABLES, SHOW VIEW, TRIGGER, EVENT ON `$db`.* TO {$account('backup')}"]];

    // La API solo maneja datos; en la auditoría puede leer y añadir, nunca cambiar ni borrar.
    $grants = [];
    foreach ($tables as $t) {
        $what = ['audit_logs' => 'SELECT, INSERT', 'schema_migrations' => 'SELECT'][$t] ?? 'SELECT, INSERT, UPDATE, DELETE';
        $grants[] = "GRANT $what ON `$db`.`$t` TO {$account('app')}";
    }
    $steps[] = ['post', 'grant-runtime', $grants];
    if ($production) $steps[] = ['post', 'lock-migrator', ["ALTER USER {$account('migrator')} ACCOUNT LOCK"]];
    return $steps;
}

/** Tablas que crean las migraciones (para revisar o exportar sin conectarse). */
function plannedTables(): array
{
    $sql = implode("\n", array_merge(...array_map(fn($f) => (static fn() => require $f)(), glob(__DIR__ . '/../migrations/*.php'))));
    preg_match_all('/CREATE TABLE IF NOT EXISTS (\w+)/', $sql, $m);
    return [...$m[1], 'schema_migrations'];
}

$o = getopt('h', ['env:', 'phase:', 'host:', 'dry-run', 'export-sql:', 'rotate-passwords', 'generate-passwords', 'confirm-production', 'help'], $rest);
if (isset($o['h']) || isset($o['help'])) { echo USAGE; exit; }
if ($rest < $argc) stop("Opción no reconocida: {$argv[$rest]}\n\n" . USAGE);

$environment = $o['env'] ?? env('APP_ENV', 'development');
$phase = $o['phase'] ?? 'all';
$production = $environment === 'production';
$offline = isset($o['dry-run']) || isset($o['export-sql']);
$rotate = isset($o['rotate-passwords']);
$db = env('DB_NAME', 'kyngtravels');
$host = $o['host'] ?? null;

if (!in_array($environment, ['development', 'production'], true)) stop('--env debe ser development o production');
if (!in_array($phase, ['pre', 'post', 'all'], true)) stop('--phase debe ser pre, post o all');
if (!preg_match('/^[a-z][a-z0-9_]{0,18}$/', $db)) stop('DB_NAME: minúsculas, números y _, 19 caracteres como máximo');
if ($host !== null && ($host === '%' || !preg_match('/^[A-Za-z0-9][A-Za-z0-9.:_%-]*$/', $host))) stop('--host no válido (y "%" solo no se permite)');
if ($production && !$offline && !isset($o['confirm-production'])) stop('Producción necesita --confirm-production');
if ($production && !$offline && $host === null) stop('Producción necesita --host');

$roles = $production ? ['migrator', 'app', 'backup'] : ['migrator', 'app'];
$run = fn(string $p) => $phase === 'all' || $phase === $p;

if ($offline) {
    $placeholders = array_combine($roles, array_map(fn($r) => "CHANGE_ME_{$r}_xxxxxxxx", $roles));
    $steps = plan($db, $host ?? 'localhost', $production, $placeholders, $rotate, plannedTables());
    $dir = isset($o['export-sql']) ? rtrim($o['export-sql'], '/') . "/$environment" : null;
    if ($dir && !is_dir($dir) && !mkdir($dir, 0755, true)) stop("No se pudo crear $dir");
    $n = 0;
    foreach ($steps as [$p, $name, $statements]) {
        $n++;
        if (!$run($p)) continue;
        $sql = "-- fase $p: $name\n" . implode(";\n", $statements) . ";\n";
        if ($dir) file_put_contents(sprintf('%s/%02d-%s.sql', $dir, $n, $name), $sql);
        else echo preg_replace("/IDENTIFIED BY '[^']*'/", "IDENTIFIED BY '********'", $sql), "\n";
    }
    if ($dir) echo "SQL escrito en $dir. Cambia los CHANGE_ME antes de ejecutarlo; entre pre y post van las migraciones.\n";
    exit;
}

try {
    $adminPassword = env('PROVISION_ADMIN_PASSWORD') ?: ask('Contraseña del administrador de MySQL', true);
    $admin = new PDO(sprintf('mysql:host=%s;port=%s;charset=utf8mb4', env('PROVISION_DB_HOST', '127.0.0.1'), env('PROVISION_DB_PORT', '3306')),
        env('PROVISION_ADMIN_USER', 'root'), $adminPassword, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    if ($host === null) {
        $host = (string) $admin->query("SELECT SUBSTRING_INDEX(USER(), '@', -1)")->fetchColumn();
        echo "MySQL ve esta conexión como: $host\n";
    }

    // Solo se piden (y se guardan) contraseñas de cuentas nuevas o que se van a cambiar.
    $passwords = [];
    $exists = $admin->prepare('SELECT 1 FROM mysql.user WHERE user = ? AND host = ?');
    if ($run('pre')) {
        foreach ($roles as $role) {
            $exists->execute(["{$db}_$role", $role === 'backup' ? 'localhost' : $host]);
            if ($exists->fetchColumn() && !$rotate) { echo "La cuenta {$db}_$role ya existe: conserva su contraseña.\n"; continue; }
            $password = isset($o['generate-passwords']) || !stream_isatty(STDIN) ? '' : ask("Contraseña para {$db}_$role (Enter para generarla)", true);
            if ($password !== '' && $password !== ask('Repítela', true)) stop('Las contraseñas no coinciden.');
            $password = $password ?: rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '=');
            if (strlen($password) < 16 || preg_match('/[\'"\\\\`\x00-\x1F]/', $password)) stop('Mínimo 16 caracteres, sin comillas ni barra invertida.');
            $passwords[$role] = $password;
        }
    }

    $execute = function (string $p, array $tables) use ($admin, $db, $host, $production, &$passwords, $rotate, $run): void {
        if (!$run($p)) return;
        foreach (plan($db, $host, $production, $passwords, $rotate, $tables) as [$stepPhase, $name, $statements]) {
            if ($stepPhase !== $p) continue;
            foreach ($statements as $sql) $admin->exec($sql);
            echo "  listo: $name\n";
        }
    };

    $migratorFile = __DIR__ . '/../.env.migrator';
    // Las contraseñas se guardan antes de crear las cuentas, para no perderlas si algo falla.
    if (isset($passwords['migrator'])) {
        if (!is_file($migratorFile)) touch($migratorFile);
        chmod($migratorFile, 0600);
        writeEnv($migratorFile, ['DB_USER' => "{$db}_migrator", 'DB_PASS' => $passwords['migrator']]);
    }
    if (isset($passwords['app'])) writeEnv(__DIR__ . '/../.env', ['DB_USER' => "{$db}_app", 'DB_PASS' => $passwords['app']]);
    if (isset($passwords['backup'])) echo "Contraseña de {$db}_backup (guárdala, no se escribe en ningún archivo): {$passwords['backup']}\n";

    $execute('pre', []);

    if ($phase === 'all') {
        loadEnv($migratorFile);
        if (env('PROVISION_MIGRATOR_PASSWORD') !== '') { $_ENV['DB_USER'] = "{$db}_migrator"; $_ENV['DB_PASS'] = env('PROVISION_MIGRATOR_PASSWORD'); }
        if (env('DB_USER') !== "{$db}_migrator") stop('Falta la contraseña del migrador: pásala en PROVISION_MIGRATOR_PASSWORD o usa --rotate-passwords.');
        $done = migrate();
        echo $done ? '  migraciones: ' . implode(', ', $done) . "\n" : "  migraciones al día\n";
    }

    if ($run('post')) {
        $tables = $admin->query("SHOW TABLES FROM `$db`")->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('audit_logs', $tables, true)) stop('Las tablas no existen todavía: aplica las migraciones y repite --phase post.');
        $execute('post', $tables);
    }
    echo $phase === 'pre' ? "Ahora: php api/bin/migrate.php y después --phase post.\n" : "Listo. Siguiente: php api/bin/create-admin.php\n";
} catch (PDOException $e) {
    stop('MySQL: ' . $e->getMessage());
}
