<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

const USER_RULES = ['username' => 'username', 'email' => 'email', 'firstName' => 'personName', 'lastName' => 'personName'];

function userRules(string ...$fields): array
{
    return array_combine($fields, array_map(fn($f) => (USER_RULES[$f])(), $fields));
}
function userOut(array $u): array
{
    return ['id' => (int) $u['id'], 'username' => $u['username'], 'email' => $u['email'], 'firstName' => $u['first_name'], 'lastName' => $u['last_name'],
        'status' => $u['status'], 'createdAt' => iso($u['created_at']), 'updatedAt' => iso($u['updated_at'])];
}
function insertUser(array $d, ?int $createdBy): int
{
    if (val('SELECT 1 FROM users WHERE username = ? OR email = ?', [$d['username'], $d['email']])) conflict('El usuario o el correo ya están en uso');
    q("INSERT INTO users (username, email, first_name, last_name, status, created_by) VALUES (?,?,?,?,'PENDING',?)",
        [$d['username'], $d['email'], $d['firstName'], $d['lastName'], $createdBy]);
    return (int) db()->lastInsertId();
}
function setPassword(int $userId, string $password): void
{
    q('INSERT INTO credentials (user_id, password_hash, password_changed_at) VALUES (?, ?, NOW())
       ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), password_changed_at = NOW(), failed_attempts = 0, locked_until = NULL', [$userId, hashPassword($password)]);
}

/**
 * Primer administrador: se niega si ya existe un super administrador.
 * Sin contraseña queda PENDING y devuelve un código de invitación (24 h, un solo uso).
 * Si el que existe todavía no ha aceptado su invitación y es el mismo usuario, se genera una nueva.
 */
function createFirstAdmin(array $d, ?string $password = null): ?string
{
    if ($password !== null) {
        if (mb_strlen($password) < 12 || mb_strlen($password) > 256) badInput('password', 'Entre 12 y 256 caracteres');
        assertPasswordNotPersonal($password, $d['username'], $d['email']);
    }
    return tx(function () use ($d, $password) {
        $supers = all('SELECT u.id, u.username, u.status FROM users u WHERE ' . superExists('u.id') . ' FOR UPDATE');
        $pending = count($supers) === 1 && $supers[0]['status'] === 'PENDING' && $supers[0]['username'] === $d['username'];
        if ($supers && !$pending) conflict('Ya existe un super administrador');
        if ($pending) {
            $id = (int) $supers[0]['id'];
        } else {
            $id = insertUser($d, null);
            q("INSERT INTO user_roles (user_id, role_id) SELECT ?, r.id FROM roles r JOIN applications a ON a.id = r.application_id WHERE a.code = 'portal' AND r.code = 'SUPER_ADMIN'", [$id]);
        }
        audit('ADMIN_BOOTSTRAPPED', ['target' => $id, 'meta' => ['mode' => $password === null ? 'invitation' : 'password']]);
        if ($password !== null) {
            setPassword($id, $password);
            q("UPDATE users SET status = 'ACTIVE' WHERE id = ?", [$id]);
            return null;
        }
        $token = token();
        q('UPDATE user_invitations SET revoked_at = NOW() WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL', [$id]);
        q('INSERT INTO user_invitations (user_id, token_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL 24 HOUR)', [$id, hash('sha256', $token)]);
        return $token;
    });
}
