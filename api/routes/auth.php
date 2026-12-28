<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

function currentUser(int $userId): array
{
    $u = one('SELECT id, username, email, first_name, last_name FROM users WHERE id = ?', [$userId]);
    $access = access($userId);
    return ['user' => ['id' => $userId, 'username' => $u['username'], 'email' => $u['email'], 'firstName' => $u['first_name'], 'lastName' => $u['last_name']],
        'roles' => $access['roles'], 'permissions' => $access['permissions']];
}
function invalidCredentials(): never { fail(401, 'INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos'); }
function registerFailedPassword(int $userId): void
{
    // Desde el 5.º fallo: 1 minuto, el doble cada vez, máximo 15.
    q('UPDATE credentials SET locked_until = IF(failed_attempts + 1 >= 5, NOW() + INTERVAL LEAST(POW(2, failed_attempts + 1 - 5), 15) MINUTE, locked_until),
       failed_attempts = failed_attempts + 1 WHERE user_id = ?', [$userId]);
}

route('POST', 'auth/login', function () {
    $start = hrtime(true);
    rateLimit();
    $in = input(['identifier' => raw(1, 150), 'password' => raw(1, 256)], ['identifier', 'password']);
    $identifier = mb_strtolower(trim($in['identifier']));
    $c = one('SELECT u.id, u.status, c.password_hash, c.locked_until > NOW() AS locked FROM users u LEFT JOIN credentials c ON c.user_id = u.id
        WHERE u.username = ? OR u.email = ?', [$identifier, $identifier]);
    // Si no existe se verifica contra un hash ficticio, para que el tiempo no delate qué usuarios hay.
    $valid = password_verify($in['password'], $c['password_hash'] ?? DUMMY_HASH);
    $reject = function (string $reason) use ($c, $identifier, $start): never {
        countFailure();
        audit('AUTH_LOGIN_FAILED', ['outcome' => 'FAILURE', 'target' => $c['id'] ?? null, 'meta' => ['reason' => $reason] + ($c ? [] : ['identifier' => $identifier])]);
        // Todo rechazo tarda lo mismo: así el tiempo no dice si el usuario existe.
        usleep(max(0, 400000 - intdiv(hrtime(true) - $start, 1000)));
        invalidCredentials();
    };
    if (!$c || $c['password_hash'] === null) $reject($c ? 'NO_CREDENTIALS' : 'UNKNOWN_USER');
    if ($c['locked']) $reject('LOCKED');
    if (!$valid) { registerFailedPassword((int) $c['id']); $reject('WRONG_PASSWORD'); }
    if ($c['status'] !== 'ACTIVE') $reject('STATUS_' . $c['status']);

    $userId = (int) $c['id'];
    $access = access($userId);
    if (!in_array(APP . '.access', $access['permissions'], true)) {
        audit('AUTH_LOGIN_DENIED', ['outcome' => 'FAILURE', 'target' => $userId, 'application' => $access['applicationId']]);
        fail(403, 'APPLICATION_ACCESS_DENIED', 'Tu usuario no tiene acceso a esta aplicación');
    }
    $previous = findSession();
    [$session, $csrf] = [token(), token()];
    tx(function () use ($previous, $userId, $session, $csrf, $access) {
        if ($previous) q("UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'LOGOUT' WHERE id = ?", [$previous['id']]);
        q('UPDATE credentials SET failed_attempts = 0, locked_until = NULL WHERE user_id = ?', [$userId]);
        q('INSERT INTO sessions (user_id, session_token_hash, csrf_token_hash, ip_address, user_agent, last_activity_at, expires_at)
           VALUES (?,?,?,?,?,NOW(), NOW() + INTERVAL ' . ABSOLUTE_HOURS . ' HOUR)', [$userId, hash('sha256', $session), hash('sha256', $csrf), clientIp(), userAgent()]);
        audit('AUTH_LOGIN_SUCCEEDED', ['actor' => $userId, 'target' => $userId, 'application' => $access['applicationId'], 'session' => (int) db()->lastInsertId()]);
    });
    setSessionCookie($session, time() + ABSOLUTE_HOURS * 3600);
    send(currentUser($userId) + ['csrfToken' => $csrf]);
});

route('POST', 'auth/logout', function () {
    if (findSession()) {
        $me = authenticate();
        q("UPDATE sessions SET revoked_at = NOW(), revoked_by = ?, revoke_reason = 'LOGOUT' WHERE id = ?", [$me['userId'], $me['sessionId']]);
        audit('AUTH_LOGOUT', ['actor' => $me['userId'], 'target' => $me['userId'], 'session' => $me['sessionId']]);
    }
    setSessionCookie('', time() - 3600);
    send(null, 204);
});

route('GET', 'auth/me', function () {
    $me = authorize();
    send(currentUser($me['userId']));
});

route('GET', 'auth/csrf', function () {
    $me = authenticate();
    $csrf = token();
    q('UPDATE sessions SET csrf_token_hash = ? WHERE id = ?', [hash('sha256', $csrf), $me['sessionId']]);
    send(['csrfToken' => $csrf]);
});

/* Aplicaciones que la persona puede abrir. La dirección de cada una solo sale de APP_URLS (código=url). */
route('GET', 'auth/applications', function () {
    $me = authorize();
    $urls = [];
    foreach (array_filter(explode(',', env('APP_URLS'))) as $pair) {
        [$code, $url] = array_pad(explode('=', trim($pair), 2), 2, '');
        if ($url !== '') $urls[$code] = $url;
    }
    $rows = all("SELECT DISTINCT a.code, a.name, a.description FROM applications a
        JOIN permissions p ON p.application_id = a.id AND p.code = CONCAT(a.code, '.access')
        JOIN role_permissions rp ON rp.permission_id = p.id
        WHERE a.is_active = TRUE AND a.code <> 'portal' AND rp.role_id IN (
            SELECT role_id FROM user_roles WHERE user_id = ?
            UNION SELECT gr.role_id FROM user_group_members gm JOIN user_groups g ON g.id = gm.group_id AND g.status = 'ACTIVE' JOIN user_group_roles gr ON gr.group_id = g.id WHERE gm.user_id = ?)
        ORDER BY a.name", [$me['userId'], $me['userId']]);
    send(['items' => array_values(array_map(fn($a) => $a + ['url' => $urls[$a['code']]], array_filter($rows, fn($a) => isset($urls[$a['code']]))))]);
});

route('POST', 'auth/password', function () {
    rateLimit();
    $me = authenticate();
    $in = input(['currentPassword' => raw(1, 256), 'newPassword' => raw(12, 256)], ['currentPassword', 'newPassword']);
    $c = one('SELECT u.username, u.email, c.password_hash, c.locked_until > NOW() AS locked FROM users u JOIN credentials c ON c.user_id = u.id WHERE u.id = ?', [$me['userId']]);
    if ($c['locked']) fail(423, 'ACCOUNT_LOCKED', 'Demasiados intentos. Intenta más tarde.');
    if (!password_verify($in['currentPassword'], $c['password_hash'])) {
        countFailure();
        registerFailedPassword($me['userId']);
        audit('PASSWORD_CHANGE_FAILED', ['outcome' => 'FAILURE', 'actor' => $me['userId'], 'target' => $me['userId'], 'session' => $me['sessionId']]);
        fail(400, 'INVALID_CURRENT_PASSWORD', 'La contraseña actual no es correcta');
    }
    if (password_verify($in['newPassword'], $c['password_hash'])) fail(400, 'PASSWORD_REUSED', 'La contraseña nueva debe ser distinta');
    assertPasswordNotPersonal($in['newPassword'], $c['username'], $c['email']);
    tx(function () use ($me, $in) {
        setPassword($me['userId'], $in['newPassword']);
        q('UPDATE user_invitations SET revoked_at = NOW() WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL', [$me['userId']]);
        revokeSessions($me['userId'], 'PASSWORD_CHANGED', $me['userId'], $me['sessionId']);
        audit('PASSWORD_CHANGED', ['actor' => $me['userId'], 'target' => $me['userId'], 'session' => $me['sessionId']]);
    });
    send(null, 204);
});

route('POST', 'invitations', function () {
    $me = authorize('invitations.create');
    $userId = input(['userId' => integer()], ['userId'])['userId'];
    $target = one('SELECT id, status FROM users WHERE id = ?', [$userId]) ?? notFound('Usuario no encontrado');
    if (!isSuper($me) && userIsSuper($userId)) {
        audit('INVITATION_DENIED', ['outcome' => 'FAILURE', 'actor' => $me['userId'], 'target' => $userId, 'meta' => ['reason' => 'TARGET_IS_SUPER_ADMIN']]);
        notFound('Usuario no encontrado');
    }
    if (!in_array($target['status'], ['PENDING', 'ACTIVE'], true)) conflict('Solo se puede invitar a usuarios pendientes o activos');
    $token = token();
    tx(function () use ($me, $userId, $token) {
        q('UPDATE user_invitations SET revoked_at = NOW() WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL', [$userId]);
        q('INSERT INTO user_invitations (user_id, token_hash, expires_at, created_by) VALUES (?, ?, NOW() + INTERVAL 48 HOUR, ?)', [$userId, hash('sha256', $token), $me['userId']]);
        auditAdmin($me, 'INVITATION_CREATED', $userId, ['invitationId' => (int) db()->lastInsertId(), 'expiresInHours' => 48]);
    });
    send(['token' => $token, 'expiresInHours' => 48], 201);
});

route('POST', 'invitations/accept', function () {
    rateLimit();
    $in = input(['token' => raw(1, 200), 'password' => raw(12, 256)], ['token', 'password']);
    $hash = hash('sha256', $in['token']);
    $find = 'SELECT i.id, i.user_id, u.username, u.email, u.status FROM user_invitations i JOIN users u ON u.id = i.user_id
        WHERE i.token_hash = ? AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > NOW()';
    $invalid = function (?int $userId, string $reason): never {
        countFailure();
        audit('INVITATION_ACCEPT_FAILED', ['outcome' => 'FAILURE', 'target' => $userId, 'meta' => ['reason' => $reason]]);
        fail(400, 'INVALID_INVITATION', 'La invitación no es válida o ya caducó');
    };
    $i = one($find, [$hash]) ?? $invalid(null, 'INVALID_TOKEN');
    if (!in_array($i['status'], ['PENDING', 'ACTIVE'], true)) $invalid((int) $i['user_id'], 'STATUS_' . $i['status']);
    assertPasswordNotPersonal($in['password'], $i['username'], $i['email']);
    tx(function () use ($find, $hash, $in) {
        $locked = one("$find FOR UPDATE", [$hash]) ?? fail(400, 'INVALID_INVITATION', 'La invitación no es válida o ya caducó');
        $userId = (int) $locked['user_id'];
        q('UPDATE user_invitations SET used_at = NOW() WHERE id = ?', [$locked['id']]);
        q('UPDATE user_invitations SET revoked_at = NOW() WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL', [$userId]);
        setPassword($userId, $in['password']);
        q("UPDATE users SET status = 'ACTIVE' WHERE id = ? AND status = 'PENDING'", [$userId]);
        revokeSessions($userId, 'PASSWORD_CHANGED', null);
        audit('INVITATION_ACCEPTED', ['actor' => $userId, 'target' => $userId, 'meta' => ['invitationId' => (int) $locked['id']]]);
    });
    send(null, 204);
});

/* ---------- Sesiones ---------- */
function sessionList(int $userId, int $currentId = 0): array
{
    $rows = all('SELECT id, ip_address, user_agent, created_at, last_activity_at, expires_at FROM sessions
        WHERE user_id = ? AND revoked_at IS NULL AND expires_at > NOW() AND last_activity_at > NOW() - INTERVAL ' . IDLE_MINUTES . ' MINUTE ORDER BY last_activity_at DESC', [$userId]);
    return ['items' => array_map(fn($s) => ['id' => (int) $s['id'], 'ipAddress' => $s['ip_address'], 'userAgent' => $s['user_agent'], 'createdAt' => iso($s['created_at']),
        'lastActivityAt' => iso($s['last_activity_at']), 'expiresAt' => iso($s['expires_at']), 'current' => (int) $s['id'] === $currentId], $rows)];
}
function revokeOne(int $userId, int $sessionId, string $reason, int $by): void
{
    if (!q('UPDATE sessions SET revoked_at = NOW(), revoked_by = ?, revoke_reason = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL', [$by, $reason, $sessionId, $userId])->rowCount()) {
        notFound('Sesión no encontrada');
    }
}
route('GET', 'sessions/me', function () { $me = authenticate(); send(sessionList($me['userId'], $me['sessionId'])); });
route('DELETE', 'sessions/me/{id}', function (int $id) { $me = authenticate(); revokeOne($me['userId'], $id, 'LOGOUT', $me['userId']); send(null, 204); });
route('GET', 'sessions/users/{id}', function (int $userId) {
    $me = authorize('sessions.read');
    visibleUser($me, $userId);
    send(sessionList($userId, $me['sessionId']));
});
route('DELETE', 'sessions/users/{id}', function (int $userId) {
    $me = authorize('sessions.revoke');
    visibleUser($me, $userId);
    revokeSessions($userId, 'ADMIN_REVOKED', $me['userId']);
    auditAdmin($me, 'SESSION_REVOKED', $userId, ['all' => true]);
    send(null, 204);
});
route('DELETE', 'sessions/users/{id}/{id}', function (int $userId, int $sessionId) {
    $me = authorize('sessions.revoke');
    visibleUser($me, $userId);
    revokeOne($userId, $sessionId, 'ADMIN_REVOKED', $me['userId']);
    auditAdmin($me, 'SESSION_REVOKED', $userId, ['sessionId' => $sessionId]);
    send(null, 204);
});
