<?php
// Uso: php api/bin/migrate.php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../lib/migrations.php';
// Si la base se creó con provision-db, migra la cuenta con permisos (solo si es la de esta base).
$migrator = __DIR__ . '/../.env.migrator';
if (is_file($migrator) && str_contains(file_get_contents($migrator), 'DB_USER=' . env('DB_NAME') . "_migrator\n")) loadEnv($migrator);
try {
    $nuevas = migrate();
    echo $nuevas ? 'Migraciones aplicadas: ' . implode(', ', $nuevas) . "\n" : "La base ya está al día.\n";
    if ($nuevas && is_file(__DIR__ . '/../.env.migrator')) echo "Da permisos sobre las tablas nuevas: php api/bin/provision-db.php --phase post\n";
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
