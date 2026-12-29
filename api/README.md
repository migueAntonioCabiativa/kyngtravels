# API del portal de KyngTravels

PHP sin framework, MySQL. Es el portal de IMS (usuarios, sesiones, invitaciones, roles, permisos, grupos,
aplicaciones y auditoría) pasado a PHP. Todas las rutas empiezan por `/api/v1/`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run db:dev` | Base y usuario `_dev` como en Hostinger, con tablas y datos |
| `npm run db:provision` | Base, usuarios de MySQL, tablas y datos básicos |
| `npm run db:migrate` | Tablas y datos básicos pendientes |
| `npm run db:admin` | Primer super administrador |
| `npm run db:sql` | Regenera los `.sql` de `database/sql/` (hazlo tras cada migración) |
| `npm run db:admin-sql` | Genera el `.sql` del primer super administrador |

Las opciones van después de `--`, por ejemplo `npm run db:provision -- --dry-run`.

## Instalar en desarrollo

Deja la base como en Hostinger: una base y un usuario con todos los permisos sobre ella, los dos con sufijo `_dev`.

1. `cp api/.env.example api/.env` (si no lo tienes) y revisa `DB_HOST` y `DB_PORT`.
2. `npm run db:dev` (pide nombre de base, usuario, su contraseña y la de root)
3. `npm run db:admin` (primer super administrador: entrega un enlace de invitación para crear la contraseña; con `-- --set-password` se escribe en la consola)
4. `npm run deploy:dev`

## provision-db

Alternativa para un servidor propio, con cuentas separadas y permisos mínimos.

Crea la base, las cuentas y sus permisos, y aplica las migraciones.

| Cuenta | Permisos | Dónde queda su contraseña |
| --- | --- | --- |
| `<base>_migrator` | Crear y alterar tablas | `api/.env.migrator` (no se despliega) |
| `<base>_app` | Solo datos; en la auditoría, leer y añadir | `api/.env` |
| `<base>_backup` (producción) | Solo lectura | Se muestra una vez |

- Después de una migración nueva: `php api/bin/migrate.php` y `php api/bin/provision-db.php --phase post`.
- Ver el SQL sin ejecutar: `--dry-run`. Guardarlo en archivos: `--export-sql carpeta`.
- Cambiar contraseñas: `--rotate-passwords`.
- En un servidor propio: `--env production --host <host> --confirm-production` (deja el migrador bloqueado).
- Todas las opciones: `--help`.

En **Hostinger compartido no sirve**: no hay administrador de MySQL. La base y el usuario se crean en el panel.

## Instalar en Hostinger

El flujo de GitHub (push a `master`) sube `dist/` y `api/`. Haz los pasos 1 a 3 y el `.env` **antes** de publicar.

1. En el panel crea la base MySQL y su usuario. En Hostinger compartido el usuario **no** se puede crear por SQL.
2. En phpMyAdmin, con esa base seleccionada, pega en orden los archivos de `database/sql/hostinger/` (`01-...`, `02-...`). Crean las tablas y los datos básicos.
3. En tu equipo ejecuta `npm run db:admin-sql`, pega `database/sql/hostinger/admin.sql` en phpMyAdmin y **borra el archivo**.
4. Una sola vez, crea en `public_html/api/` un `.env` con `DB_HOST`, `DB_NAME`, `DB_USER` y `DB_PASS`.

Cuando haya una migración nueva, pega solo su `.sql`.

Los `.sql` de usuarios para un servidor propio están en `database/sql/servidor-propio/`.

## Variables

| Variable | Para qué |
| --- | --- |
| `DB_*` | Conexión a MySQL |
| `APP_ORIGINS` | Otros orígenes que pueden escribir (servidor de desarrollo) |
| `APP_URLS` | Dirección de cada aplicación del inicio: `codigo=https://...` |
| `SETUP_KEY` | Opcional: activa `/api/v1/setup/migrate` y `/setup/admin` para instalar por HTTP (32+ caracteres; bórrala al terminar) |

## Cambios en la base

Cada cambio es un archivo nuevo en `migrations/` que devuelve una lista de sentencias SQL. Los ya aplicados no se editan.

## Visitas de la web

Cada página pública avisa a `POST /api/v1/visits` y se suma un contador por página y día (`page_visits`). No se guarda
quién visita. Recargar en la misma pestaña antes de 30 minutos no suma, y los robots tampoco. El portal no se cuenta.
Al crear una página pública, añádela a `SITE_PAGES` en `routes/visits.php`: las que no están ahí no se cuentan.
Los datos se ven en el Dashboard con el permiso `visits.read`.

## Diferencias con IMS

No hay empresas ni productos (son de otras aplicaciones), y la auditoría vive en la misma base que el resto.
