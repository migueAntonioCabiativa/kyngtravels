<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

/** Quien no es super administrador no ve eventos de los super administradores. */
function hiddenAudit(array $me): string
{
    return isSuper($me) ? '' : ' AND (actor_user_id IS NULL OR NOT ' . superExists('l.actor_user_id') . ') AND (target_user_id IS NULL OR NOT ' . superExists('l.target_user_id') . ')';
}

route('GET', 'admin/summary', function () {
    $me = authorize();
    $can = fn(string $p) => in_array($p, $me['permissions'], true);
    $out = [];
    if ($can('users.read')) {
        $by = [];
        foreach (all('SELECT status, COUNT(*) AS n FROM users GROUP BY status') as $r) $by[$r['status']] = (int) $r['n'];
        $out['users'] = ['total' => array_sum($by), 'byStatus' => (object) $by, 'locked' => (int) val('SELECT COUNT(*) FROM credentials WHERE locked_until > NOW()')];
    }
    if ($can('sessions.read')) {
        $out['sessions'] = array_map('intval', one("SELECT COUNT(*) AS active, COUNT(DISTINCT s.user_id) AS activeUsers FROM sessions s JOIN users u ON u.id = s.user_id AND u.status = 'ACTIVE'
            WHERE s.revoked_at IS NULL AND s.expires_at > NOW() AND s.last_activity_at > NOW() - INTERVAL " . IDLE_MINUTES . ' MINUTE'));
    }
    foreach (['roles', 'permissions', 'applications'] as $t) if ($can("$t.read")) $out[$t] = (int) val("SELECT COUNT(*) FROM $t");
    if ($can('groups.read')) $out['groups'] = (int) val('SELECT COUNT(*) FROM user_groups');
    if ($can('audit.read')) {
        $out['security'] = array_map('intval', one("SELECT COALESCE(SUM(event_type = 'AUTH_LOGIN_FAILED'), 0) AS failedLogins24h,
            COALESCE(SUM(event_type IN ('AUTHZ_DENIED','AUTH_LOGIN_DENIED')), 0) AS deniedAccess24h FROM audit_logs l WHERE created_at >= NOW() - INTERVAL 24 HOUR" . hiddenAudit($me)));
    }
    if (!$out) forbidden();
    send($out);
});

route('GET', 'audit-logs', function () {
    $me = authorize('audit.read');
    $where = '1=1' . hiddenAudit($me);
    $args = [];
    $date = fn(string $v) => ($t = strtotime($v)) === false ? null : gmdate('Y-m-d H:i:s', $t);
    foreach ([
        'event_type = ?' => preg_match('/^[A-Z][A-Z_]{1,59}$/', qStr('eventType')) ? qStr('eventType') : null,
        'outcome = ?' => in_array(qStr('outcome'), ['SUCCESS', 'FAILURE'], true) ? qStr('outcome') : null,
        'actor_user_id = ?' => ctype_digit(qStr('actorUserId')) ? qStr('actorUserId') : null,
        'target_user_id = ?' => ctype_digit(qStr('targetUserId')) ? qStr('targetUserId') : null,
        'created_at >= ?' => qStr('from') !== '' ? $date(qStr('from')) : null,
        'created_at <= ?' => qStr('to') !== '' ? $date(qStr('to')) : null,
    ] as $condition => $value) {
        if ($value !== null) { $where .= " AND $condition"; $args[] = $value; }
    }
    [$page, $size] = [qInt('page', 1), qInt('pageSize', 50, 100)];
    $rows = all("SELECT l.*, a.username AS actor, t.username AS target FROM audit_logs l LEFT JOIN users a ON a.id = l.actor_user_id LEFT JOIN users t ON t.id = l.target_user_id
        WHERE $where ORDER BY l.id DESC LIMIT $size OFFSET " . ($page - 1) * $size, $args);
    send(['items' => array_map(fn($r) => ['id' => (int) $r['id'], 'eventType' => $r['event_type'], 'outcome' => $r['outcome'],
        'actorUserId' => $r['actor_user_id'], 'actor' => $r['actor'], 'targetUserId' => $r['target_user_id'], 'target' => $r['target'], 'sessionId' => $r['session_id'],
        'ipAddress' => $r['ip_address'], 'userAgent' => $r['user_agent'], 'metadata' => $r['metadata'] ? json_decode($r['metadata']) : null,
        'createdAt' => iso($r['created_at'])], $rows), 'page' => $page, 'pageSize' => $size, 'total' => (int) val("SELECT COUNT(*) FROM audit_logs l WHERE $where", $args)]);
});
