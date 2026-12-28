<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

/* Grupos globales: reúnen personas y roles; sus roles valen para todos sus miembros. */
function groupList(string $where = '1=1', array $args = []): array
{
    return array_map(fn($g) => ['id' => (int) $g['id'], 'name' => $g['name'], 'description' => $g['description'], 'status' => $g['status'],
        'memberCount' => (int) $g['member_count'], 'roleCount' => (int) $g['role_count']],
        all("SELECT g.*, (SELECT COUNT(*) FROM user_group_members m WHERE m.group_id = g.id) AS member_count,
             (SELECT COUNT(*) FROM user_group_roles r WHERE r.group_id = g.id) AS role_count FROM user_groups g WHERE $where ORDER BY g.name", $args));
}
function findGroup(int $id): array { return groupList('g.id = ?', [$id])[0] ?? notFound('Grupo no encontrado'); }
function groupDetail(array $me, int $id): array
{
    $members = all('SELECT u.id, u.username, u.first_name AS firstName, u.last_name AS lastName, u.status FROM user_group_members m JOIN users u ON u.id = m.user_id
        WHERE m.group_id = ?' . (isSuper($me) ? '' : ' AND NOT ' . superExists('u.id')) . ' ORDER BY u.username', [$id]);
    $roles = all('SELECT r.id, r.code, r.name, a.name AS applicationName FROM user_group_roles gr JOIN roles r ON r.id = gr.role_id JOIN applications a ON a.id = r.application_id WHERE gr.group_id = ? ORDER BY a.name, r.name', [$id]);
    return findGroup($id) + ['members' => $members, 'roles' => $roles];
}
function assertCanAssign(array $me): void
{
    if (!in_array('users.assign_roles', $me['permissions'], true)) forbidden('Cambiar lo que da un grupo requiere poder asignar roles');
}
/** Para cambiar lo que un grupo concede hay que poder conceder cada uno de sus roles. */
function assertCanChangeGrants(array $me, int $groupId): void
{
    assertCanAssign($me);
    foreach (all('SELECT role_id FROM user_group_roles WHERE group_id = ?', [$groupId]) as $r) assertCanGrant($me, findRole((int) $r['role_id']));
}
const GROUP_NAME_TAKEN = 'Ya existe un grupo con ese nombre';

route('GET', 'groups', function () { authorize('groups.read'); send(['items' => groupList()]); });
route('GET', 'groups/{id}', function (int $id) { send(groupDetail(authorize('groups.read'), $id)); });
route('POST', 'groups', function () {
    $me = authorize('groups.manage');
    $d = input(['name' => text(100), 'description' => text(255, true)], ['name']);
    $id = tx(function () use ($me, $d) {
        if (val('SELECT 1 FROM user_groups WHERE name = ?', [$d['name']])) conflict(GROUP_NAME_TAKEN);
        q('INSERT INTO user_groups (name, description, created_by) VALUES (?,?,?)', [$d['name'], $d['description'] ?? null, $me['userId']]);
        $id = (int) db()->lastInsertId();
        auditAdmin($me, 'GROUP_CREATED', null, ['groupId' => $id, 'name' => $d['name']]);
        return $id;
    });
    send(groupDetail($me, $id), 201);
});
route('PATCH', 'groups/{id}', function (int $id) {
    $me = authorize('groups.manage');
    findGroup($id);
    $d = input(['name' => text(100), 'description' => text(255, true), 'status' => oneOf(['ACTIVE', 'INACTIVE'])]);
    if (isset($d['status'])) assertCanChangeGrants($me, $id);
    if (isset($d['name']) && val('SELECT 1 FROM user_groups WHERE name = ? AND id <> ?', [$d['name'], $id])) conflict(GROUP_NAME_TAKEN);
    updateRow('user_groups', $id, ['name' => 'name', 'description' => 'description', 'status' => 'status'], $d);
    auditAdmin($me, 'GROUP_UPDATED', null, ['groupId' => $id, 'fields' => array_keys($d)]);
    send(groupDetail($me, $id));
});
route('DELETE', 'groups/{id}', function (int $id) {
    $me = authorize('groups.manage');
    $g = findGroup($id);
    if ($g['memberCount'] || $g['roleCount']) assertCanChangeGrants($me, $id);
    tx(function () use ($me, $g) {
        q('DELETE FROM user_groups WHERE id = ?', [$g['id']]);
        auditAdmin($me, 'GROUP_DELETED', null, ['groupId' => $g['id'], 'name' => $g['name']]);
    });
    send(null, 204);
});
route('POST', 'groups/{id}/members', function (int $id) {
    $me = authorize('groups.manage');
    findGroup($id);
    $userId = input(['userId' => integer()], ['userId'])['userId'];
    visibleUser($me, $userId);
    assertCanChangeGrants($me, $id);
    tx(function () use ($me, $id, $userId) {
        if (!q('INSERT IGNORE INTO user_group_members (group_id, user_id, added_by) VALUES (?,?,?)', [$id, $userId, $me['userId']])->rowCount()) conflict('La persona ya está en el grupo');
        auditAdmin($me, 'GROUP_MEMBER_ADDED', $userId, ['groupId' => $id]);
    });
    send(groupDetail($me, $id));
});
route('DELETE', 'groups/{id}/members/{id}', function (int $id, int $userId) {
    $me = authorize('groups.manage');
    findGroup($id);
    visibleUser($me, $userId);
    assertCanChangeGrants($me, $id);
    tx(function () use ($me, $id, $userId) {
        if (!q('DELETE FROM user_group_members WHERE group_id = ? AND user_id = ?', [$id, $userId])->rowCount()) notFound('La persona no está en el grupo');
        auditAdmin($me, 'GROUP_MEMBER_REMOVED', $userId, ['groupId' => $id]);
    });
    send(groupDetail($me, $id));
});
route('POST', 'groups/{id}/roles', function (int $id) {
    $me = authorize('groups.manage');
    findGroup($id);
    $role = findRole(input(['roleId' => integer()], ['roleId'])['roleId']);
    if ($role['code'] === 'SUPER_ADMIN') fail(400, 'BAD_REQUEST', 'El super administrador solo se asigna directamente a una persona');
    assertCanAssign($me);
    assertCanGrant($me, $role);
    tx(function () use ($me, $id, $role) {
        if (!q('INSERT IGNORE INTO user_group_roles (group_id, role_id, assigned_by) VALUES (?,?,?)', [$id, $role['id'], $me['userId']])->rowCount()) conflict('El grupo ya tiene ese rol');
        auditAdmin($me, 'GROUP_ROLE_ASSIGNED', null, ['groupId' => $id, 'roleId' => (int) $role['id'], 'role' => $role['code']]);
    });
    send(groupDetail($me, $id));
});
route('DELETE', 'groups/{id}/roles/{id}', function (int $id, int $roleId) {
    $me = authorize('groups.manage');
    findGroup($id);
    $role = findRole($roleId);
    assertCanAssign($me);
    assertCanGrant($me, $role);
    tx(function () use ($me, $id, $role) {
        if (!q('DELETE FROM user_group_roles WHERE group_id = ? AND role_id = ?', [$id, $role['id']])->rowCount()) notFound('El grupo no tiene ese rol');
        auditAdmin($me, 'GROUP_ROLE_REMOVED', null, ['groupId' => $id, 'roleId' => (int) $role['id'], 'role' => $role['code']]);
    });
    send(groupDetail($me, $id));
});
