#!/usr/bin/env bash
# Respaldo de la base: copia -> restauración de prueba -> cifrado.
# Lo ejecuta .github/workflows/respaldo.yml. No imprime datos: los logs son públicos.
#   ORIGEN_URL  base a copiar (Session pooler de Supabase, puerto 5432)
#   PRUEBA_URL  Postgres vacío y desechable donde se prueba la restauración
#   CLAVE       contraseña de cifrado (20 caracteres o más)
set -euo pipefail

if [ -z "${ORIGEN_URL:-}" ] || [ -z "${CLAVE:-}" ]; then
    echo "::error::Faltan los secretos RESPALDO_DATABASE_URL y RESPALDO_CLAVE (ver docs/respaldos.md)"
    exit 1
fi
if [ "${#CLAVE}" -lt 20 ]; then
    echo "::error::RESPALDO_CLAVE debe tener 20 caracteres o más"
    exit 1
fi

archivo="respaldo-$(TZ=America/Guayaquil date +%Y-%m-%d_%H%M).dump"
trap 'rm -f "$archivo"' EXIT

echo "1/3 Copiando la base"
pg_dump "$ORIGEN_URL" --format=custom --schema=public --no-owner --no-privileges --file="$archivo"

echo "2/3 Probando la restauración"
# --clean --if-exists: la copia trae su propio esquema public.
pg_restore --dbname="$PRUEBA_URL" --clean --if-exists --no-owner --no-privileges --exit-on-error "$archivo"
for tabla in Usuario Cliente Pedido Producto ProductoImagen Observacion; do
    psql "$PRUEBA_URL" -qtAc "select 1 from \"$tabla\" limit 1" > /dev/null
done
if [ "$(psql "$PRUEBA_URL" -qtAc 'select count(*) > 0 from "Usuario"')" != "t" ]; then
    echo "::error::La copia se restauró vacía: no hay ningún usuario"
    exit 1
fi

echo "3/3 Cifrando"
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --symmetric --cipher-algo AES256 --output "$archivo.gpg" "$archivo" 3<<< "$CLAVE"
echo "Listo: $archivo.gpg"
