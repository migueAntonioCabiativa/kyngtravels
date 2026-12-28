<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }
require_once __DIR__ . '/db.php';

/** Aplica en orden las migraciones pendientes y devuelve sus nombres. */
function migrate(): array
{
    if ((int) val("SELECT GET_LOCK('kyng_migrate', 10)") !== 1) throw new RuntimeException('Otra migración está en curso.');
    try {
        $hayControl = one("SHOW TABLES LIKE 'schema_migrations'") !== null;
        if (!$hayControl) {
            // Una tabla con el mismo nombre que no creó esta API no se toca.
            $choques = array_intersect(array_column(array_map('array_values', all('SHOW TABLES')), 0),
                ['applications', 'users', 'credentials', 'permissions', 'roles', 'role_permissions', 'user_roles', 'sessions', 'user_invitations', 'user_groups', 'audit_logs']);
            if ($choques) throw new RuntimeException('La base ya tiene tablas con estos nombres: ' . implode(', ', $choques) . '. Usa una base vacía o renómbralas.');
        }
        q('CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(100) PRIMARY KEY, executed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)');
        $hechas = array_column(all('SELECT id FROM schema_migrations'), 'id');
        $nuevas = [];
        foreach (glob(__DIR__ . '/../migrations/*.php') as $archivo) {
            $nombre = basename($archivo, '.php');
            if (in_array($nombre, $hechas, true)) continue;
            // En su propio ámbito: las variables de la migración no pisan las de aquí.
            foreach ((static fn() => require $archivo)() as $sql) db()->exec($sql);
            q('INSERT INTO schema_migrations (id) VALUES (?)', [$nombre]);
            $nuevas[] = $nombre;
        }
        return $nuevas;
    } finally {
        q("SELECT RELEASE_LOCK('kyng_migrate')");
    }
}
