<?php
declare(strict_types=1);
// Solo se ejecuta a través de index.php o de la consola.
if (PHP_SAPI !== 'cli' && !defined('KYNG_API')) { http_response_code(404); exit; }

function ask(string $label, bool $hidden = false): string
{
    echo $label . ': ';
    if ($hidden && stream_isatty(STDIN)) { system('stty -echo'); $v = fgets(STDIN); system('stty echo'); echo "\n"; }
    else $v = fgets(STDIN);
    return rtrim((string) $v, "\r\n");
}

/** Reemplaza o añade variables en un archivo .env sin tocar el resto. */
function writeEnv(string $file, array $values): void
{
    $text = is_file($file) ? file_get_contents($file) : '';
    foreach ($values as $key => $value) {
        $line = "$key=$value";
        $text = preg_match("/^$key=.*$/m", $text) ? preg_replace_callback("/^$key=.*$/m", fn() => $line, $text) : rtrim($text, "\n") . "\n$line\n";
    }
    if (file_put_contents($file, ltrim($text, "\n")) === false) throw new RuntimeException("No se pudo escribir $file");
}
