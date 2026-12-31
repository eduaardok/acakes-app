// Datos del negocio. Salen de las variables VITE_NEGOCIO_* (ver frontend/.env.example),
// que Vite incrusta como texto fijo al compilar: no se consulta nada en el navegador.
// Cambiar una exige volver a compilar. Lo que falte usa un valor neutro o se oculta.
const env = import.meta.env;
const texto = (v: string | undefined): string => (v ?? "").trim();

export const NEGOCIO_NOMBRE = texto(env.VITE_NEGOCIO_NOMBRE) || "Mi Pastelería";
/** Ciudad de retiro; "" si no se definió. */
export const NEGOCIO_CIUDAD = texto(env.VITE_NEGOCIO_CIUDAD);
/** Enlace de Google Maps; "" oculta "Cómo llegar". */
export const NEGOCIO_MAPA_URL = texto(env.VITE_NEGOCIO_MAPA_URL);
/** Enlace de Google para dejar una opinión; "" oculta esa parte en el pedido entregado. */
export const NEGOCIO_RESENAS_URL = texto(env.VITE_NEGOCIO_RESENAS_URL);
export const NEGOCIO_LEMA = texto(env.VITE_NEGOCIO_LEMA);
export const NEGOCIO_NOTA_ENTREGA = texto(env.VITE_NEGOCIO_NOTA_ENTREGA);
/** Porcentaje de abono que se suele pedir ("50"); "" no menciona ninguno. */
export const NEGOCIO_ABONO = texto(env.VITE_NEGOCIO_ABONO);

/** Sabores de masa para cotizar; el primero es el que va si el cliente no elige. Vacío oculta la pregunta. */
export const NEGOCIO_MASAS = texto(env.VITE_NEGOCIO_MASAS)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
export const NEGOCIO_MASAS_NOTA = texto(env.VITE_NEGOCIO_MASAS_NOTA);

/** País (código de dos letras): define el teléfono por defecto y el formato de fechas. */
export const NEGOCIO_PAIS = texto(env.VITE_NEGOCIO_PAIS).toUpperCase() || "EC";
export const LOCALE = `es-${NEGOCIO_PAIS}`;
export const SIMBOLO_MONEDA = texto(env.VITE_NEGOCIO_MONEDA) || "$";
