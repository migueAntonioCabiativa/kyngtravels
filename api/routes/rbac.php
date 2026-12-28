<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

/* ---------- Aplicaciones ---------- */
function appOut(array $a): array
{
    return ['id' => (int) $a['id'], 'code' => $a['code'], 'name' => $a['name'], 'description' => $a['description'], 'isActive' => (bool) $a['is_active'], 'createdAt' => iso($a['created_at'])];
}
function findApp(int $id): array { return one('SELECT * FROM applications WHERE id = ?', [$id]) ?? notFound('Aplicación no encontrada'); }
function updateRow(string $table, int $id, array $columns, array $data): void
{
    q("UPDATE $table SET " . implode(', ', array_map(fn($k) => $columns[$k] . ' = ?', array_keys($data))) . ' WHERE id = ?',
        [...array_map(fn($v) => is_bool($v) ? (int) $v : $v, array_values($data)), $id]);
}

route('GET', 'applications', function () { authorize('applications.read'); send(['items' => array_map('appOut', all('SELECT * FROM applications ORDER BY name'))]); });
route('GET', 'applications/{id}', function (int $id) { authorize('applications.read'); send(appOut(findApp($id))); });
route('POST', 'applications', function () {
    $me = authorize('applications.manage');
    $d = input(['code' => pattern('/^[a-z][a-z0-9_-]{1,49}$/', 'Minúsculas, números, _ y -'), 'name' => text(100), 'description' => text(255, true)], ['code', 'name']);
    $id = tx(function () use ($me, $d) {
        if (val('SELECT 1 FROM applications WHERE code = ?', [$d['code']])) conflict('Ese código de aplicación ya existe');
        q('INSERT INTO applications (code, name, description) VALUES (?,?,?)', [$d['code'], $d['name'], $d['description'] ?? null]);
        $id = (int) db()->lastInsertId();
        q('INSERT INTO permissions (application_id, code, name) VALUES (?,?,?)', [$id, $d['code'] . '.access', 'Entrar a ' . $d['name']]);
        auditAdmin($me, 'APPLICATION_CREATED', null, ['applicationId' => $id, 'code' => $d['code']]);
        return $id;
    });
    send(appOut(findApp($id)), 201);
});
route('PATCH', 'applications/{id}', function (int $id) {
    $me = authorize('applications.manage');
    $app = findApp($id);
    $d = input(['name' => text(100), 'description' => text(255, true), 'isActive' => boolean()]);
    if ($app['code'] === APP && ($d['isActive'] ?? true) === false) conflict('El portal no se puede desactivar');
    updateRow('applications', $id, ['name' => 'name', 'description' => 'description', 'isActive' => 'is_active'], $d);
    auditAdmin($me, 'APPLICATION_UPDATED', null, ['applicationId' => $id, 'fields' => array_keys($d)]);
    send(appOut(findApp($id)));
});

/* ---------- Permisos ---------- */
function permissionList(string $where = '1=1', array $args = []): array
{
    return array_map(fn($p) => ['id' => (int) $p['id'], 'applicationId' => (int) $p['application_id'], 'applicationCode' => $p['application_code'],
        'applicationName' => $p['application_name'], 'code' => $p['code'], 'name' => $p['name'], 'description' => $p['description']],
        all("SELECT p.*, a.code AS application_code, a.name AS application_name FROM permissions p JOIN applications a ON a.id = p.application_id WHERE $where ORDER BY a.name, p.code", $args));
}
function findPermission(int $id): array { return permissionList('p.id = ?', [$id])[0] ?? notFound('Permiso no encontrado'); }

route('GET', 'permissions', function () {
    authorize('permissions.read');
    send(['items' => isset($_GET['applicationId']) ? permissionList('p.application_id = ?', [qInt('applicationId', 0, PHP_INT_MAX)]) : permissionList()]);
});
route('GET', 'permissions/{id}', function (int $id) { authorize('permissions.read'); send(findPermission($id)); });
route('POST', 'permissions', function () {
    $me = authorize('permissions.manage');
    $d = input(['applicationId' => integer(), 'code' => pattern('/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/', 'Formato: recurso.accion'), 'name' => text(100), 'description' => text(255, true)],
        ['applicationId', 'code', 'name']);
    findApp($d['applicationId']);
    $id = tx(function () use ($me, $d) {
        if (val('SELECT 1 FROM permissions WHERE application_id = ? AND code = ?', [$d['applicationId'], $d['code']])) conflict('Ese permiso ya existe en la aplicación');
        q('INSERT INTO permissions (application_id, code, name, description) VALUES (?,?,?,?)', [$d['applicationId'], $d['code'], $d['name'], $d['description'] ?? null]);
        $id = (int) db()->lastInsertId();
        auditAdmin($me, 'PERMISSION_CREATED', null, ['permissionId' => $id, 'code' => $d['code']]);
        return $id;
    });
    send(findPermission($id), 201);
});
route('PATCH', 'permissions/{id}', function (int $id) {
    $me = authorize('permissions.manage');
    findPermission($id);
    $d = input(['name' => text(100), 'description' => text(255, true)]);
    updateRow('permissions', $id, ['name' => 'name', 'description' => 'description'], $d);
    auditAdmin($me, 'PERMISSION_UPDATED', null, ['permissionId' => $id, 'fields' => array_keys($d)]);
    send(findPermission($id));
});
route('DELETE', 'permissions/{id}', function (int $id) {
    $me = authorize('permissions.manage');
    $p = findPermission($id);
    if ($p['applicationCode'] === APP || str_ends_with($p['code'], '.access')) conflict('El sistema necesita este permiso y no se puede borrar');
    tx(function () use ($me, $p) {
        q('DELETE FROM permissions WHERE id = ?', [$p['id']]);
        auditAdmin($me, 'PERMISSION_DELETED', null, ['permissionId' => $p['id'], 'code' => $p['code']]);
    });
    send(null, 204);
});

/* ---------- Roles ---------- */
function roleList(string $where = '1=1', array $args = []): array
{
    return array_map(fn($r) => ['id' => (int) $r['id'], 'applicationId' => (int) $r['application_id'], 'applicationCode' => $r['application_code'],
        'applicationName' => $r['application_name'], 'code' => $r['code'], 'name' => $r['name'], 'description' => $r['description'],
        'isSystem' => (bool) $r['is_system'], 'userCount' => (int) $r['user_count']],
        all("SELECT r.*, a.code AS application_code, a.name AS application_name, (SELECT COUNT(*) FROM user_roles ur WHERE ur.role_id = r.id) AS user_count
             FROM roles r JOIN applications a ON a.id = r.application_id WHERE $where ORDER BY a.name, r.name", $args));
}
function roleDetail(int $id): array
{
    $r = roleList('r.id = ?', [$id])[0] ?? notFound('Rol no encontrado');
    return $r + ['permissionIds' => array_map('intval', array_column(all('SELECT permission_id FROM role_permissions WHERE role_id = ?', [$id]), 'permission_id'))];
}
function editableRole(int $id): array
{
    $r = roleDetail($id);
    if ($r['isSystem']) conflict('Los roles del sistema no se pueden modificar');
    return $r;
}

route('GET', 'roles', function () {
    authorize('roles.read');
    send(['items' => isset($_GET['applicationId']) ? roleList('r.application_id = ?', [qInt('applicationId', 0, PHP_INT_MAX)]) : roleList()]);
});
route('GET', 'roles/{id}', function (int $id) { authorize('roles.read'); send(roleDetail($id)); });
route('POST', 'roles', function () {
    $me = authorize('roles.manage');
    $d = input(['applicationId' => integer(), 'code' => pattern('/^[A-Z][A-Z0-9_]{1,79}$/', 'Mayúsculas, números y _'), 'name' => text(100), 'description' => text(255, true)],
        ['applicationId', 'code', 'name']);
    findApp($d['applicationId']);
    if ($d['code'] === 'SUPER_ADMIN') conflict('Ese código está reservado');
    $id = tx(function () use ($me, $d) {
        if (val('SELECT 1 FROM roles WHERE application_id = ? AND code = ?', [$d['applicationId'], $d['code']])) conflict('Ese código de rol ya existe en la aplicación');
        q('INSERT INTO roles (application_id, code, name, description) VALUES (?,?,?,?)', [$d['applicationId'], $d['code'], $d['name'], $d['description'] ?? null]);
        $id = (int) db()->lastInsertId();
        auditAdmin($me, 'ROLE_CREATED', null, ['roleId' => $id, 'code' => $d['code']]);
        return $id;
    });
    send(roleDetail($id), 201);
});
route('PATCH', 'roles/{id}', function (int $id) {
    $me = authorize('roles.manage');
    editableRole($id);
    $d = input(['name' => text(100), 'description' => text(255, true)]);
    updateRow('roles', $id, ['name' => 'name', 'description' => 'description'], $d);
    auditAdmin($me, 'ROLE_UPDATED', null, ['roleId' => $id, 'fields' => array_keys($d)]);
    send(roleDetail($id));
});
route('DELETE', 'roles/{id}', function (int $id) {
    $me = authorize('roles.manage');
    $r = editableRole($id);
    if ($r['userCount'] > 0) conflict('El rol está asignado a personas; quítaselo primero');
    if (val('SELECT 1 FROM user_group_roles WHERE role_id = ?', [$id])) conflict('El rol está asignado a grupos; quítaselo primero');
    tx(function () use ($me, $r) {
        q('DELETE FROM roles WHERE id = ?', [$r['id']]);
        auditAdmin($me, 'ROLE_DELETED', null, ['roleId' => $r['id'], 'code' => $r['code']]);
    });
    send(null, 204);
});
route('PUT', 'roles/{id}/permissions', function (int $id) {
    $me = authorize('roles.manage');
    $r = editableRole($id);
    $ids = input(['permissionIds' => intList()], ['permissionIds'])['permissionIds'];
    $found = $ids ? permissionList('p.application_id = ? AND p.id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', [$r['applicationId'], ...$ids]) : [];
    if (count($found) !== count($ids)) badInput('permissionIds', 'Todos los permisos deben ser de la aplicación del rol');
    $codes = array_column($found, 'code');
    if ($r['applicationCode'] === APP && !isSuper($me) && array_diff($codes, $me['permissions'])) forbidden('No puedes conceder permisos que tú no tienes');
    tx(function () use ($me, $id, $ids, $codes) {
        q('DELETE FROM role_permissions WHERE role_id = ?', [$id]);
        foreach ($ids as $p) q('INSERT INTO role_permissions (role_id, permission_id) VALUES (?,?)', [$id, $p]);
        sort($codes);
        auditAdmin($me, 'ROLE_PERMISSIONS_CHANGED', null, ['roleId' => $id, 'permissions' => $codes]);
    });
    send(roleDetail($id));
});
