-- Generado desde api/migrations/002_seed_base_data.php. Se puede ejecutar más de una vez.
INSERT IGNORE INTO applications (code, name, description) VALUES ('portal', 'Portal', 'Administración de KyngTravels');

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'portal.access', 'Entrar al portal' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'users.read', 'Ver usuarios' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'users.create', 'Crear usuarios' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'users.update', 'Editar usuarios' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'users.change_status', 'Cambiar el estado de usuarios' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'users.assign_roles', 'Asignar roles' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'invitations.create', 'Generar invitaciones' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'sessions.read', 'Ver sesiones' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'sessions.revoke', 'Cerrar sesiones' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'applications.read', 'Ver aplicaciones' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'applications.manage', 'Administrar aplicaciones' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'roles.read', 'Ver roles' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'roles.manage', 'Administrar roles' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'permissions.read', 'Ver permisos' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'permissions.manage', 'Administrar permisos' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'groups.read', 'Ver grupos' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'groups.manage', 'Administrar grupos' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO permissions (application_id, code, name) SELECT id, 'audit.read', 'Ver la auditoría' FROM applications WHERE code = 'portal';

INSERT IGNORE INTO roles (application_id, code, name, description, is_system) SELECT id, 'SUPER_ADMIN', 'Super administrador', 'Acceso total al portal', TRUE FROM applications WHERE code = 'portal';

INSERT IGNORE INTO roles (application_id, code, name, description, is_system) SELECT id, 'USER_ADMIN', 'Administrador de usuarios', 'Gestiona personas, invitaciones y sesiones', TRUE FROM applications WHERE code = 'portal';

INSERT IGNORE INTO roles (application_id, code, name, description, is_system) SELECT id, 'AUDITOR', 'Auditor', 'Solo lectura', TRUE FROM applications WHERE code = 'portal';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id FROM roles r JOIN applications a ON a.id = r.application_id AND a.code = 'portal' JOIN permissions p ON p.application_id = a.id
    WHERE r.code = 'SUPER_ADMIN'
       OR (r.code = 'USER_ADMIN' AND (p.code IN ('portal.access','invitations.create','applications.read','roles.read','permissions.read','groups.read','groups.manage') OR p.code LIKE 'users.%' OR p.code LIKE 'sessions.%'))
       OR (r.code = 'AUDITOR' AND (p.code = 'portal.access' OR p.code LIKE '%.read'));

CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(100) PRIMARY KEY, executed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);

INSERT IGNORE INTO schema_migrations (id) VALUES ('002_seed_base_data');
