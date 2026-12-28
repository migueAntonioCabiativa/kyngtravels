<?php
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }
// Datos básicos: aplicación portal, permisos y roles del sistema. No crea personas ni contraseñas.
$permisos = [
    'portal.access' => 'Entrar al portal',
    'users.read' => 'Ver usuarios', 'users.create' => 'Crear usuarios', 'users.update' => 'Editar usuarios',
    'users.change_status' => 'Cambiar el estado de usuarios', 'users.assign_roles' => 'Asignar roles',
    'invitations.create' => 'Generar invitaciones',
    'sessions.read' => 'Ver sesiones', 'sessions.revoke' => 'Cerrar sesiones',
    'applications.read' => 'Ver aplicaciones', 'applications.manage' => 'Administrar aplicaciones',
    'roles.read' => 'Ver roles', 'roles.manage' => 'Administrar roles',
    'permissions.read' => 'Ver permisos', 'permissions.manage' => 'Administrar permisos',
    'groups.read' => 'Ver grupos', 'groups.manage' => 'Administrar grupos',
    'audit.read' => 'Ver la auditoría',
];
$sql = ["INSERT IGNORE INTO applications (code, name, description) VALUES ('portal', 'Portal', 'Administración de KyngTravels')"];
foreach ($permisos as $codigo => $nombre) {
    $sql[] = "INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, '$codigo', '$nombre' FROM applications WHERE code = 'portal'";
}
foreach ([['SUPER_ADMIN', 'Super administrador', 'Acceso total al portal'], ['USER_ADMIN', 'Administrador de usuarios', 'Gestiona personas, invitaciones y sesiones'], ['AUDITOR', 'Auditor', 'Solo lectura']] as [$c, $n, $d]) {
    $sql[] = "INSERT IGNORE INTO roles (application_id, code, name, description, is_system) SELECT id, '$c', '$n', '$d', TRUE FROM applications WHERE code = 'portal'";
}
$sql[] = "INSERT IGNORE INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r JOIN applications a ON a.id = r.application_id AND a.code = 'portal' JOIN permissions p ON p.application_id = a.id
    WHERE r.code = 'SUPER_ADMIN'
       OR (r.code = 'USER_ADMIN' AND (p.code IN ('portal.access','invitations.create','applications.read','roles.read','permissions.read','groups.read','groups.manage') OR p.code LIKE 'users.%' OR p.code LIKE 'sessions.%'))
       OR (r.code = 'AUDITOR' AND (p.code = 'portal.access' OR p.code LIKE '%.read'))";
return $sql;
