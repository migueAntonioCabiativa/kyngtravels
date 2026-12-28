<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

final class ApiError extends Exception
{
    public function __construct(public int $status, public string $type, string $message, public ?array $details = null) { parent::__construct($message); }
}

function fail(int $status, string $type, string $message, ?array $details = null): never { throw new ApiError($status, $type, $message, $details); }
function notFound(string $message = 'No encontrado'): never { fail(404, 'NOT_FOUND', $message); }
function forbidden(string $message = 'No tienes permiso para hacer esto'): never { fail(403, 'FORBIDDEN', $message); }
function conflict(string $message): never { fail(409, 'CONFLICT', $message); }
function badInput(string $field, string $message): never { fail(400, 'VALIDATION_ERROR', $message, [$field => $message]); }

function send(mixed $data, int $status = 200): never
{
    http_response_code($status);
    if ($status !== 204) echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Cuerpo JSON validado. $rules: campo => validador. Un campo no esperado da 400. */
function input(array $rules, array $required = []): array
{
    if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) fail(415, 'UNSUPPORTED_MEDIA_TYPE', 'El cuerpo debe ser JSON');
    $raw = file_get_contents('php://input', false, null, 0, 102401);
    if (strlen($raw) > 102400) fail(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo es demasiado grande');
    $body = json_decode($raw, true);
    if (!is_array($body)) fail(400, 'INVALID_JSON', 'JSON inválido');
    foreach (array_keys($body) as $key) if (!isset($rules[$key])) badInput((string) $key, 'Campo no esperado');
    foreach ($required as $key) if (!array_key_exists($key, $body)) badInput($key, 'Campo obligatorio');
    $out = [];
    foreach ($body as $key => $value) $out[$key] = $rules[$key]($value, $key);
    if (!$out) fail(400, 'VALIDATION_ERROR', 'Envía al menos un campo');
    return $out;
}

function clean(mixed $v, string $field): string
{
    if (!is_string($v)) badInput($field, 'Debe ser texto');
    $v = Normalizer::normalize($v, Normalizer::FORM_KC);
    if ($v === false) badInput($field, 'Texto no válido');
    return trim(preg_replace('/[\x00-\x1F\x7F]/', '', $v));
}
function text(int $max, bool $nullable = false): Closure
{
    return function (mixed $v, string $f) use ($max, $nullable): ?string {
        if ($nullable && ($v === null || $v === '')) return null;
        $v = clean($v, $f);
        if ($v === '' || mb_strlen($v) > $max) badInput($f, "Entre 1 y $max caracteres");
        return $v;
    };
}
function pattern(string $regex, string $message, int $max = 100, bool $lower = false): Closure
{
    return function (mixed $v, string $f) use ($regex, $message, $max, $lower): string {
        $v = clean($v, $f);
        if ($lower) $v = mb_strtolower($v);
        if (mb_strlen($v) > $max || !preg_match($regex, $v)) badInput($f, $message);
        return $v;
    };
}
function email(): Closure
{
    return function (mixed $v, string $f): string {
        $v = mb_strtolower(clean($v, $f));
        if (strlen($v) > 150 || !filter_var($v, FILTER_VALIDATE_EMAIL)) badInput($f, 'Correo no válido');
        return $v;
    };
}
function username(): Closure { return pattern('/^(?=.{3,})[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/', 'De 3 a 80: letras, números, punto, guion y guion bajo', 80, true); }
function personName(): Closure { return pattern('/^[\p{L}\p{M}\' .-]+$/u', 'El nombre tiene caracteres no válidos', 100); }
function oneOf(array $values): Closure { return fn(mixed $v, string $f) => in_array($v, $values, true) ? $v : badInput($f, 'Valor no válido'); }
function integer(): Closure { return fn(mixed $v, string $f) => is_int($v) && $v > 0 ? $v : badInput($f, 'Debe ser un número'); }
function boolean(): Closure { return fn(mixed $v, string $f) => is_bool($v) ? $v : badInput($f, 'Debe ser verdadero o falso'); }
function raw(int $min, int $max): Closure
{
    return fn(mixed $v, string $f) => is_string($v) && mb_strlen($v) >= $min && mb_strlen($v) <= $max ? $v : badInput($f, "Entre $min y $max caracteres");
}
function intList(): Closure
{
    return function (mixed $v, string $f): array {
        if (!is_array($v) || !array_is_list($v) || count($v) > 500 || $v !== array_filter($v, fn($i) => is_int($i) && $i > 0) || count($v) !== count(array_unique($v))) badInput($f, 'Lista no válida');
        return $v;
    };
}

/** Parámetro de la URL como entero acotado. */
function qInt(string $name, int $default, int $max = 100000): int
{
    $v = filter_var($_GET[$name] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => $max]]);
    return $v === false ? $default : $v;
}
function qStr(string $name): string { return is_string($_GET[$name] ?? null) ? trim($_GET[$name]) : ''; }

function iso(?string $date): ?string { return $date === null ? null : str_replace(' ', 'T', $date) . 'Z'; }
