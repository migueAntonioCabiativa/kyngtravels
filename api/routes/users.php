<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

function userDetail(int $id): array
{
    $u = one('SELECT u.*, c.user_id IS NOT NULL AS has_password, COALESCE(c.locked_until > NOW(), 0) AS is_locked
        FROM users u LEFT JOIN credentials c ON c.user_id = u.id WHERE u.id = ?', [$id]);
    $roles = all('SELECT r.id AS roleId, r.code AS roleCode, r.name AS roleName, a.code AS applicationCode, a.name AS applicationName
        FROM user_roles ur JOIN roles r ON r.id = ur.role_id JOIN applications a ON a.id = r.application_id WHERE ur.user_id = ? ORDER BY a.code, r.code', [$id]);
    $groups = all('SELECT g.id, g.name FROM user_group_members m JOIN user_groups g ON g.id = m.group_id WHERE m.user_id = ? ORDER BY g.name', [$id]);
    return userOut($u) + ['hasPassword' => (bool) $u['has_password'], 'isLocked' => (bool) $u['is_locked'], 'roles' => $roles, 'groups' => $groups];
}

route('GET', 'users', function () {
    $me = authorize('users.read');
    $where = ['1=1'];
    $args = [];
    if (!isSuper($me)) $where[] = 'NOT ' . superExists('u.id');
    if (in_array(qStr('status'), ['PENDING', 'ACTIVE', 'BLOCKED', 'INACTIVE'], true)) { $where[] = 'u.status = ?'; $args[] = qStr('status'); }
    if (($search = mb_substr(qStr('search'), 0, 100)) !== '') {
        $like = '%' . addcslashes(mb_strtolower($search), '%_\\') . '%';
        $where[] = "(u.username LIKE ? OR u.email LIKE ? OR CONCAT(u.first_name, ' ', u.last_name) LIKE ?)";
        array_push($args, $like, $like, $like);
    }
    $order = ['username' => 'u.username', 'email' => 'u.email', 'lastName' => 'u.last_name', 'createdAt' => 'u.created_at', 'status' => 'u.status'][qStr('sort')] ?? 'u.created_at';
    $direction = qStr('direction') === 'asc' ? 'ASC' : 'DESC';
    [$page, $size] = [qInt('page', 1), qInt('pageSize', 20, 100)];
    $sql = 'FROM users u WHERE ' . implode(' AND ', $where);
    send(['items' => array_map('userOut', all("SELECT u.* $sql ORDER BY $order $direction, u.id LIMIT $size OFFSET " . ($page - 1) * $size, $args)),
        'page' => $page, 'pageSize' => $size, 'total' => (int) val("SELECT COUNT(*) $sql", $args)]);
});

route('GET', 'users/{id}', function (int $id) {
    visibleUser(authorize('users.read'), $id);
    send(userDetail($id));
});

route('POST', 'users', function () {
    $me = authorize('users.create');
    $data = input(userRules('username', 'email', 'firstName', 'lastName'), ['username', 'email', 'firstName', 'lastName']);
    $id = tx(function () use ($me, $data) {
        $id = insertUser($data, $me['userId']);
        auditAdmin($me, 'USER_CREATED', $id);
        return $id;
    });
    send(userDetail($id), 201);
});

route('PATCH', 'users/{id}', function (int $id) {
    $me = authorize('users.update');
    visibleUser($me, $id);
    $data = input(userRules('email', 'firstName', 'lastName'));
    if (isset($data['email']) && val('SELECT 1 FROM users WHERE email = ? AND id <> ?', [$data['email'], $id])) conflict('El usuario o el correo ya están en uso');
    $columns = ['email' => 'email', 'firstName' => 'first_name', 'lastName' => 'last_name'];
    q('UPDATE users SET ' . implode(', ', array_map(fn($k) => $columns[$k] . ' = ?', array_keys($data))) . ' WHERE id = ?', [...array_values($data), $id]);
    auditAdmin($me, 'USER_UPDATED', $id, ['fields' => array_keys($data)]);
    send(userDetail($id));
});

route('PATCH', 'users/{id}/status', function (int $id) {
    $me = authorize('users.change_status');
    $status = input(['status' => oneOf(['ACTIVE', 'BLOCKED', 'INACTIVE'])], ['status'])['status'];
    if ($id === $me['userId']) forbidden('No puedes cambiar tu propio estado');
    $user = visibleUser($me, $id);
    if ($status === 'ACTIVE' && !val('SELECT 1 FROM credentials WHERE user_id = ?', [$id])) conflict('La persona primero debe crear su contraseña con una invitación');
    if ($user['status'] !== $status) {
        tx(function () use ($me, $id, $status, $user) {
            if ($status !== 'ACTIVE' && userIsSuper($id)) assertNotLastSuper($id);
            q('UPDATE users SET status = ? WHERE id = ?', [$status, $id]);
            if ($status !== 'ACTIVE') revokeSessions($id, 'USER_STATUS_CHANGED', $me['userId']);
            auditAdmin($me, 'USER_STATUS_CHANGED', $id, ['from' => $user['status'], 'to' => $status]);
        });
    }
    send(userDetail($id));
});

route('POST', 'users/{id}/roles', function (int $id) {
    $me = authorize('users.assign_roles');
    visibleUser($me, $id);
    $role = findRole(input(['roleId' => integer()], ['roleId'])['roleId']);
    assertCanGrant($me, $role);
    tx(function () use ($me, $id, $role) {
        if (q('INSERT IGNORE INTO user_roles (user_id, role_id, assigned_by) VALUES (?,?,?)', [$id, $role['id'], $me['userId']])->rowCount()) {
            auditAdmin($me, 'USER_ROLE_ASSIGNED', $id, ['roleId' => (int) $role['id'], 'role' => $role['code'], 'application' => $role['application_code']]);
        }
    });
    send(userDetail($id));
});

route('DELETE', 'users/{id}/roles/{id}', function (int $id, int $roleId) {
    $me = authorize('users.assign_roles');
    visibleUser($me, $id);
    $role = findRole($roleId);
    assertCanGrant($me, $role);
    tx(function () use ($me, $id, $role) {
        if ($role['application_code'] === APP && $role['code'] === 'SUPER_ADMIN') assertNotLastSuper($id);
        if (!q('DELETE FROM user_roles WHERE user_id = ? AND role_id = ?', [$id, $role['id']])->rowCount()) notFound('La persona no tiene ese rol');
        auditAdmin($me, 'USER_ROLE_REMOVED', $id, ['roleId' => (int) $role['id'], 'role' => $role['code'], 'application' => $role['application_code']]);
    });
    send(userDetail($id));
});
