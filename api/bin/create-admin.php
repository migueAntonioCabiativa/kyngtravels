<?php
// Crea el primer super administrador y entrega su invitación para poner la contraseña en la web.
// Uso: npm run db:admin                      -> invitación
//      npm run db:admin -- --set-password    -> escribe la contraseña aquí
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../lib/db.php';
require __DIR__ . '/../lib/http.php';
require __DIR__ . '/../lib/auth.php';
require __DIR__ . '/../lib/users.php';
require __DIR__ . '/../lib/cli.php';


try {
    $d = [];
    foreach (['username' => 'Usuario', 'email' => 'Correo', 'firstName' => 'Nombre', 'lastName' => 'Apellido'] as $k => $label) $d[$k] = userRules($k)[$k](ask($label), $k);
    $password = null;
    if (in_array('--set-password', $argv, true)) {
        $password = ask('Contraseña (mínimo 12 caracteres)', true);
        if ($password !== ask('Repite la contraseña', true)) throw new RuntimeException('Las contraseñas no coinciden.');
    }
    $token = createFirstAdmin($d, $password);
    echo "Super administrador creado.\n";
    if ($token) {
        echo "\nAbre este enlace para crear tu contraseña (vale 24 horas, un solo uso, no se vuelve a mostrar):\n\n"
            . rtrim(env('WEB_URL', 'http://local.kyngtravels.com'), '/') . "/accept-invitation#token=$token\n\n";
    }
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
