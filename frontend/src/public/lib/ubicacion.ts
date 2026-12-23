// Dónde retirar el pedido. El enlace abre Google Maps (sin mapa incrustado: un iframe
// pesa mucho y baja el rendimiento de la página).
import { NEGOCIO_CIUDAD, NEGOCIO_MAPA_URL } from "../../negocio";

export const UBICACION_TEXTO = NEGOCIO_CIUDAD ? `Retiro en ${NEGOCIO_CIUDAD}` : "Retiro en el taller";
/** "" si el negocio no definió mapa. */
export const UBICACION_MAPS_URL = NEGOCIO_MAPA_URL;
