<?php
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }
// Visitas de la web: un contador por página y día. No guarda quién visita ni su dirección.
return [
    'CREATE TABLE IF NOT EXISTS page_visits (page VARCHAR(120) NOT NULL, day DATE NOT NULL, visits INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (page, day), INDEX (day)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
    "INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'visits.read', 'Ver las visitas de la web' FROM applications WHERE code = 'portal'",
    "INSERT IGNORE INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r JOIN applications a ON a.id = r.application_id AND a.code = 'portal' JOIN permissions p ON p.application_id = a.id AND p.code = 'visits.read'
    WHERE r.code IN ('SUPER_ADMIN', 'AUDITOR')",
];
