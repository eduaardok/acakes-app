# Respaldos de la base de datos

Cada noche a las 3:17 a. m. (Ecuador) GitHub Actions copia la base de producción, la restaura en un Postgres vacío para comprobar que sirve y guarda la copia cifrada durante 30 días. Código: `.github/workflows/respaldo.yml` y `scripts/respaldo.sh`.

**Qué incluye:** todas las tablas (pedidos, clientes, productos, usuarios) y las fotos del lugar de retiro.
**Qué no incluye:** las fotos de productos y pedidos, que viven en Supabase Storage.

## Configurarlo (una sola vez)

En GitHub, dentro del repo: **Settings → Secrets and variables → Actions → New repository secret**.

| Secreto | Valor |
|---|---|
| `RESPALDO_DATABASE_URL` | La misma cadena que `DIRECT_URL` en Render (Session pooler, puerto **5432**, sin `?pgbouncer=true`) |
| `RESPALDO_CLAVE` | Una contraseña nueva de 20 caracteres o más |

Guarda `RESPALDO_CLAVE` también fuera de GitHub. GitHub no la vuelve a mostrar y **sin ella las copias no se pueden abrir**.

Después: **Actions → Respaldo de la base → Run workflow**, y confirma que termina en verde.

## Restaurar una copia

1. **Actions → Respaldo de la base**, abre una ejecución, descarga el artefacto y descomprime el `.zip`.
2. En Git Bash, en la carpeta de la descarga, descifra la copia (pide `RESPALDO_CLAVE`):

   ```bash
   gpg --output respaldo.dump --decrypt respaldo-AAAA-MM-DD_HHMM.dump.gpg
   ```

3. Restaura en un proyecto Supabase **nuevo y vacío**, nunca sobre el de producción. Necesita las herramientas de PostgreSQL 18:

   ```bash
   pg_restore --dbname="CADENA_DEL_PROYECTO_NUEVO" --clean --if-exists --no-owner --no-privileges respaldo.dump
   ```

4. Cambia `DATABASE_URL` y `DIRECT_URL` en Render y despliega.
5. Borra `respaldo.dump`: contiene datos de clientes sin cifrar.

## Ten en cuenta

- Si una noche falla, GitHub avisa por correo a quien programó el workflow.
- GitHub apaga las tareas programadas de un repo público tras 60 días sin actividad. Se reactivan en la pestaña Actions.
- Si cambias la contraseña de la base, actualiza también `RESPALDO_DATABASE_URL`.
