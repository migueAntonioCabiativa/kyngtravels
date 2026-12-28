<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

const APP = 'portal';
const IDLE_MINUTES = 30;
const ABSOLUTE_HOURS = 12;
// Hash de una clave aleatoria, para tardar lo mismo cuando el usuario no existe.
const DUMMY_HASH = '$argon2id$v=19$m=19456,t=2,p=1$NUR0RjE1akx1RGx2SlBrOQ$A0n30MgXtwse0Q0fXcf8Obs/aKdEtAWQlLowhKWzOnI';

function isHttps(): bool { return ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'; }
function clientIp(): string { return substr($_SERVER['REMOTE_ADDR'] ?? 'unknown', 0, 45); }
function userAgent(): string { return mb_substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 500); }
function token(): string { return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '='); }
function cookieName(): string { return isHttps() ? '__Host-sid' : 'sid'; }
function setSessionCookie(string $value, int $expires): void
{
    setcookie(cookieName(), $value, ['expires' => $expires, 'path' => '/', 'secure' => isHttps(), 'httponly' => true, 'samesite' => 'Lax']);
}
function hashPassword(string $password): string
{
    return defined('PASSWORD_ARGON2ID')
        ? password_hash($password, PASSWORD_ARGON2ID, ['memory_cost' => 19456, 'time_cost' => 2, 'threads' => 1])
        : password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
}
function assertPasswordNotPersonal(string $password, string $username, string $email): void
{
    foreach ([$username, explode('@', $email)[0]] as $p) {
        if (mb_strlen($p) >= 3 && str_contains(mb_strtolower($password), mb_strtolower($p))) {
            fail(400, 'WEAK_PASSWORD', 'La contraseña no puede contener tu usuario ni tu correo');
        }
    }
}

/** Una escritura solo se acepta desde el mismo sitio (o los orígenes de APP_ORIGINS). */
function guardOrigin(): void
{
    if (in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD', 'OPTIONS'], true)) return;
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $host = (string) parse_url($origin, PHP_URL_HOST) . (parse_url($origin, PHP_URL_PORT) ? ':' . parse_url($origin, PHP_URL_PORT) : '');
    $extra = array_filter(array_map('trim', explode(',', env('APP_ORIGINS'))));
    if ($origin === '' || ($host !== ($_SERVER['HTTP_HOST'] ?? '') && !in_array($origin, $extra, true))) forbidden('Origen no permitido');
}

function audit(string $type, array $data = []): void
{
    q('INSERT INTO audit_logs (event_type, outcome, actor_user_id, target_user_id, application_id, session_id, ip_address, user_agent, metadata) VALUES (?,?,?,?,?,?,?,?,?)', [
        $type, $data['outcome'] ?? 'SUCCESS', $data['actor'] ?? null, $data['target'] ?? null, $data['application'] ?? null, $data['session'] ?? null,
        clientIp(), userAgent(), isset($data['meta']) ? json_encode($data['meta'], JSON_UNESCAPED_UNICODE) : null,
    ]);
}
/** Evento de una acción administrativa hecha por la sesión actual. */
function auditAdmin(array $me, string $type, ?int $target = null, ?array $meta = null): void
{
    audit($type, ['actor' => $me['userId'], 'target' => $target, 'application' => $me['applicationId'], 'session' => $me['sessionId'], 'meta' => $meta]);
}

/** Roles efectivos: los propios más los de sus grupos activos. */
function access(int $userId): array
{
    $appId = val('SELECT id FROM applications WHERE code = ? AND is_active = TRUE', [APP]);
    $rows = all('SELECT r.code AS role, p.code AS permission
        FROM (SELECT role_id FROM user_roles WHERE user_id = ?
              UNION SELECT gr.role_id FROM user_group_members gm JOIN user_groups g ON g.id = gm.group_id AND g.status = \'ACTIVE\'
                    JOIN user_group_roles gr ON gr.group_id = g.id WHERE gm.user_id = ?) x
        JOIN roles r ON r.id = x.role_id AND r.application_id = ?
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN permissions p ON p.id = rp.permission_id', [$userId, $userId, $appId]);
    return [
        'applicationId' => $appId === null ? null : (int) $appId,
        'roles' => array_values(array_unique(array_column($rows, 'role'))),
        'permissions' => array_values(array_unique(array_filter(array_column($rows, 'permission')))),
    ];
}

function findSession(): ?array
{
    $cookie = $_COOKIE[cookieName()] ?? '';
    if (!is_string($cookie) || $cookie === '') return null;
    $s = one("SELECT s.id, s.user_id, s.csrf_token_hash, s.last_activity_at < NOW() - INTERVAL 1 MINUTE AS stale
        FROM sessions s JOIN users u ON u.id = s.user_id AND u.status = 'ACTIVE'
        WHERE s.session_token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > NOW() AND s.last_activity_at > NOW() - INTERVAL " . IDLE_MINUTES . ' MINUTE',
        [hash('sha256', $cookie)]);
    if ($s && $s['stale']) q('UPDATE sessions SET last_activity_at = NOW() WHERE id = ?', [$s['id']]);
    return $s;
}

/** Sesión válida; en escrituras exige además el token CSRF. */
function authenticate(): array
{
    $s = findSession() ?? fail(401, 'UNAUTHORIZED', 'Tu sesión terminó. Vuelve a iniciar sesión.');
    if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true) && !hash_equals($s['csrf_token_hash'], hash('sha256', $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) {
        fail(403, 'CSRF_INVALID', 'La página caducó. Vuelve a intentarlo.');
    }
    return ['userId' => (int) $s['user_id'], 'sessionId' => (int) $s['id']] + access((int) $s['user_id']);
}

/** Sesión con acceso al portal y con todos los permisos pedidos. */
function authorize(string ...$permissions): array
{
    $me = authenticate();
    if (array_diff([APP . '.access', ...$permissions], $me['permissions'])) {
        audit('AUTHZ_DENIED', ['outcome' => 'FAILURE', 'actor' => $me['userId'], 'application' => $me['applicationId'], 'session' => $me['sessionId'],
            'meta' => ['permissions' => $permissions, 'path' => $_GET['route'] ?? '']]);
        forbidden();
    }
    return $me;
}

function revokeSessions(int $userId, string $reason, ?int $by, int $exceptId = 0): void
{
    q('UPDATE sessions SET revoked_at = NOW(), revoked_by = ?, revoke_reason = ? WHERE user_id = ? AND revoked_at IS NULL AND id <> ?', [$by, $reason, $userId, $exceptId]);
}

/* ---------- Límite por dirección de red: 10 fallos cada 15 minutos ---------- */
function rateLimit(): void
{
    $r = one('SELECT COUNT(*) AS n, TIMESTAMPDIFF(SECOND, NOW(), MIN(created_at) + INTERVAL 15 MINUTE) AS wait FROM login_attempts WHERE ip_address = ? AND created_at > NOW() - INTERVAL 15 MINUTE', [clientIp()]);
    if ((int) $r['n'] >= 10) {
        header('Retry-After: ' . max(1, (int) $r['wait']));
        fail(429, 'TOO_MANY_REQUESTS', 'Demasiados intentos. Espera un momento.', ['retryAfter' => max(1, (int) $r['wait'])]);
    }
}
function countFailure(): void
{
    q('INSERT INTO login_attempts (ip_address, created_at) VALUES (?, NOW())', [clientIp()]);
    q('DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 1 DAY');
}

/* ---------- Reglas sobre super administradores ---------- */
function superExists(string $column): string
{
    return "EXISTS (SELECT 1 FROM user_roles sur JOIN roles sr ON sr.id = sur.role_id AND sr.code = 'SUPER_ADMIN' JOIN applications sa ON sa.id = sr.application_id AND sa.code = 'portal' WHERE sur.user_id = $column)";
}
function isSuper(array $me): bool { return in_array('SUPER_ADMIN', $me['roles'], true); }
function userIsSuper(int $userId): bool { return (bool) val('SELECT ' . superExists('?'), [$userId]); }
/** Para quien no es super administrador, los super administradores no existen. */
function visibleUser(array $me, int $userId): array
{
    $u = one('SELECT id, username, email, first_name, last_name, status, created_at, updated_at FROM users WHERE id = ?', [$userId]);
    if (!$u || (!isSuper($me) && userIsSuper($userId))) notFound('Usuario no encontrado');
    return $u;
}
function findRole(int $id): array
{
    $r = one('SELECT r.*, a.code AS application_code FROM roles r JOIN applications a ON a.id = r.application_id WHERE r.id = ?', [$id]) ?? notFound('Rol no encontrado');
    $r['permissions'] = array_column(all('SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?', [$id]), 'code');
    return $r;
}
/** Nadie puede dar ni quitar más de lo que tiene. */
function assertCanGrant(array $me, array $role): void
{
    if (isSuper($me)) return;
    if ($role['code'] === 'SUPER_ADMIN' || ($role['application_code'] === APP && array_diff($role['permissions'], $me['permissions']))) {
        forbidden('No puedes conceder permisos que tú no tienes');
    }
}
function assertNotLastSuper(int $exceptUserId): void
{
    q("SELECT r.id FROM roles r JOIN applications a ON a.id = r.application_id WHERE a.code = 'portal' AND r.code = 'SUPER_ADMIN' FOR UPDATE");
    if ((int) val("SELECT COUNT(*) FROM users u WHERE u.status = 'ACTIVE' AND u.id <> ? AND " . superExists('u.id'), [$exceptUserId]) === 0) {
        conflict('Debe quedar al menos un super administrador activo');
    }
}
