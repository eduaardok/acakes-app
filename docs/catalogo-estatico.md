# Catálogo estático (`catalogo.json`)

El catálogo público se sirve como un archivo JSON desde Supabase Storage (CDN) en lugar de
consultar la base de datos en cada visita. El visitante que solo mira el catálogo no despierta
a Render ni toca la BD.

## Dónde vive

- Bucket `productos-imagenes`, ruta `catalogo/catalogo.json` (público).
- URL: `{SUPABASE_URL}/storage/v1/object/public/productos-imagenes/catalogo/catalogo.json`
- Se sube con `cache-control: max-age=60`: un cambio tarda como máximo ~1 minuto en verse.
- El frontend la lee desde la variable `VITE_CATALOGO_URL` (Netlify). Si no existe o la carga
  falla, el frontend usa la API (`/api/public/catalogo`) como antes: el JSON es una
  optimización, no un requisito.

## Contrato (versión 1)

```jsonc
{
  "version": 1,                       // sube solo si cambia la forma; el frontend ignora versiones que no conoce
  "generadoEn": "2026-12-13T18:00:00.000Z",
  "total": 3,
  "fechasLlenas": ["2026-12-24"],     // días sin cupo, de hoy en adelante (hora de Ecuador); puede faltar en archivos antiguos
  "productos": [                      // ordenados por createdAt descendente (más nuevo primero)
    {
      "id": 7,
      "nombre": "Pastel Bananero y agricultor",
      "descripcion": "..." ,          // string | null
      "tipo": "PASTEL",               // valor del enum TipoProducto
      "vistas": 120,                  // snapshot al generar (se refresca como máximo cada hora)
      "createdAt": "2026-09-01T12:00:00.000Z",
      "destacadoEn": "2026-12-24T17:00:00.000Z", // null = no destacado; el más reciente va primero
      "destacadoHasta": "2027-01-06", // último día destacado, o null = sin fecha de fin; pueden faltar en archivos antiguos
      "tematicas": [{ "id": "...", "nombre": "..." }],
      "ocasiones": [{ "id": "...", "nombre": "..." }],
      "imagenes": [                   // TODAS las fotos, por `orden` ascendente
        { "id": 21, "url": "https://.../productos/123-abc-w1600.webp", "orden": 0, "encuadre": 50 }
      ]
    }
  ]
}
```

Reglas:
- `fechasLlenas` solo dice qué días están cerrados: nunca cuántos pedidos hay ni de quién.
- Nunca contiene precios (no se exponen públicamente) ni datos de clientes, pedidos o reseñas.
- `imagenes[].url` es la misma URL que guarda la BD; las variantes (`-w400`, `-w800`, y `-og.jpg` para compartir) se derivan
  en el frontend (`frontend/src/lib/imagen.ts`).
- `imagenes[].encuadre` (0 a 100) es la parte de la foto que muestra la tarjeta: 0 = arriba o izquierda,
  50 = centro, 100 = abajo o derecha. Puede faltar en archivos antiguos: se toma como 50.
- Las facetas de filtro (temáticas y ocasiones disponibles) se derivan de los productos del
  propio JSON, igual que antes se derivaban del listado del API.
- Filtro AND en cliente: un producto aparece si tiene TODAS las temáticas y TODAS las ocasiones
  elegidas y, si se eligió tipo, coincide con él.
- Destacados: van primero en la portada (que se completa con los más vistos) y en el catálogo sin
  filtros. El sitio descarta los vencidos con la fecha del día, aunque el archivo sea anterior.
- Lo que NO está en el JSON y se sigue pidiendo al API: reseñas, likes, favoritos, vistas en vivo.

## Cuándo se regenera (backend)

1. Al arrancar el servidor (5 s después de levantar).
2. Tras cualquier cambio de producto (crear, editar, borrar, fotos, duplicar) o de
   temáticas/ocasiones: se agrupan los cambios cercanos (espera 3 s) y se sube una sola vez.
3. Al marcar o liberar un día lleno desde el calendario del panel.
4. Como máximo cada hora, cuando alguien abre el detalle de un producto (refresca `vistas`).
5. A mano: `npm run regenerar-catalogo` desde `backend/`.

Si el contenido no cambió respecto a la última subida, no se vuelve a subir.
Un fallo al regenerar se registra en el log y nunca rompe la operación que lo originó.
