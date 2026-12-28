<?php
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }
// Tablas del portal. Una migración ya aplicada no se modifica: los cambios van en una nueva.
$fechas = 'created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP';
$tabla = fn(string $n, string $cuerpo) => "CREATE TABLE IF NOT EXISTS $n ($cuerpo, $fechas) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
$fk = fn(string $col, string $ref, string $accion) => "FOREIGN KEY ($col) REFERENCES $ref(id) ON DELETE $accion";
$id = 'id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY';
$ref = 'BIGINT UNSIGNED';

return [
    $tabla('applications', "$id, code VARCHAR(50) NOT NULL UNIQUE, name VARCHAR(100) NOT NULL, description VARCHAR(255) NULL, is_active BOOLEAN NOT NULL DEFAULT TRUE"),
    $tabla('users', "$id, username VARCHAR(80) NOT NULL UNIQUE, email VARCHAR(150) NOT NULL UNIQUE, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL,
        status ENUM('PENDING','ACTIVE','BLOCKED','INACTIVE') NOT NULL DEFAULT 'PENDING', created_by $ref NULL, " . $fk('created_by', 'users', 'SET NULL')),
    $tabla('credentials', "user_id $ref PRIMARY KEY, password_hash VARCHAR(255) NOT NULL, password_changed_at DATETIME NULL, failed_attempts INT UNSIGNED NOT NULL DEFAULT 0, locked_until DATETIME NULL, " . $fk('user_id', 'users', 'CASCADE')),
    $tabla('permissions', "$id, application_id $ref NOT NULL, code VARCHAR(100) NOT NULL, name VARCHAR(100) NOT NULL, description VARCHAR(255) NULL, UNIQUE (application_id, code), " . $fk('application_id', 'applications', 'CASCADE')),
    $tabla('roles', "$id, application_id $ref NOT NULL, code VARCHAR(80) NOT NULL, name VARCHAR(100) NOT NULL, description VARCHAR(255) NULL, is_system BOOLEAN NOT NULL DEFAULT FALSE, UNIQUE (application_id, code), " . $fk('application_id', 'applications', 'CASCADE')),
    $tabla('role_permissions', "role_id $ref NOT NULL, permission_id $ref NOT NULL, PRIMARY KEY (role_id, permission_id), " . $fk('role_id', 'roles', 'CASCADE') . ', ' . $fk('permission_id', 'permissions', 'CASCADE')),
    $tabla('user_roles', "user_id $ref NOT NULL, role_id $ref NOT NULL, assigned_by $ref NULL, PRIMARY KEY (user_id, role_id), " . $fk('user_id', 'users', 'CASCADE') . ', ' . $fk('role_id', 'roles', 'RESTRICT') . ', ' . $fk('assigned_by', 'users', 'SET NULL')),
    $tabla('sessions', "$id, user_id $ref NOT NULL, session_token_hash CHAR(64) NOT NULL UNIQUE, csrf_token_hash CHAR(64) NOT NULL, ip_address VARCHAR(45) NULL, user_agent VARCHAR(500) NULL,
        last_activity_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, revoked_at DATETIME NULL, revoked_by $ref NULL, revoke_reason VARCHAR(30) NULL, INDEX idx_sessions_user (user_id, revoked_at, expires_at), " . $fk('user_id', 'users', 'CASCADE')),
    $tabla('user_invitations', "$id, user_id $ref NOT NULL, token_hash CHAR(64) NOT NULL UNIQUE, expires_at DATETIME NOT NULL, used_at DATETIME NULL, revoked_at DATETIME NULL, created_by $ref NULL, " . $fk('user_id', 'users', 'CASCADE') . ', ' . $fk('created_by', 'users', 'SET NULL')),
    $tabla('user_groups', "$id, name VARCHAR(100) NOT NULL UNIQUE, description VARCHAR(255) NULL, status ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE', created_by $ref NULL, " . $fk('created_by', 'users', 'SET NULL')),
    $tabla('user_group_members', "group_id $ref NOT NULL, user_id $ref NOT NULL, added_by $ref NULL, PRIMARY KEY (group_id, user_id), " . $fk('group_id', 'user_groups', 'CASCADE') . ', ' . $fk('user_id', 'users', 'CASCADE')),
    $tabla('user_group_roles', "group_id $ref NOT NULL, role_id $ref NOT NULL, assigned_by $ref NULL, PRIMARY KEY (group_id, role_id), " . $fk('group_id', 'user_groups', 'CASCADE') . ', ' . $fk('role_id', 'roles', 'RESTRICT')),
    // Sin claves foráneas a propósito: el historial sobrevive al borrado de usuarios, sesiones o aplicaciones.
    "CREATE TABLE IF NOT EXISTS audit_logs ($id, event_type VARCHAR(60) NOT NULL, outcome ENUM('SUCCESS','FAILURE') NOT NULL, actor_user_id $ref NULL, target_user_id $ref NULL,
        application_id $ref NULL, session_id $ref NULL, ip_address VARCHAR(45) NULL, user_agent VARCHAR(500) NULL, metadata JSON NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX (created_at), INDEX (event_type, created_at), INDEX (actor_user_id, created_at), INDEX (target_user_id, created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
    "CREATE TABLE IF NOT EXISTS login_attempts ($id, ip_address VARCHAR(45) NOT NULL, created_at DATETIME NOT NULL, INDEX (ip_address, created_at)) ENGINE=InnoDB",
];
