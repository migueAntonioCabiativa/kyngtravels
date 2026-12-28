#!/usr/bin/env bash
# Despliegue limpio en la máquina de desarrollo (npm run deploy:dev).
# Mueve lo desplegado a .old (solo la versión anterior) y copia todo de nuevo.
set -euo pipefail
cd "$(dirname "$0")/.."

WEB=/var/www/kyngtravels.com
OLD="$WEB/.old"

# Si la compilación falla, no se toca el despliegue actual.
npx astro build
test -f dist/index.html
test -f api/index.php

rm -rf "$OLD"
mkdir -p "$OLD/front" "$OLD/api" "$WEB/api"
# El respaldo incluye api/.env: con 700 el servidor web no puede leerlo.
chmod 700 "$OLD"

# Las demás carpetas que empiezan por punto se eliminan sin respaldo.
find "$WEB" -mindepth 1 -path "$OLD" -prune -o -type d -name '.*' -prune -exec rm -rf {} +

find "$WEB" -mindepth 1 -maxdepth 1 ! -name api ! -name .old -exec mv -t "$OLD/front" {} +
# api/storage lo genera la API mientras corre (intentos de login): se conserva.
find "$WEB/api" -mindepth 1 -maxdepth 1 ! -name storage -exec mv -t "$OLD/api" {} +

cp -a dist/. "$WEB/"
cp -a api/. "$WEB/api/"
rm -f "$WEB/api/.env.migrator" # la cuenta que puede alterar tablas no va al servidor web

echo "Desplegado en $WEB. Versión anterior en $OLD"
