import type { TipoObservacion } from "../hooks/useCliente";

/** Las que conviene ver antes de aceptarle otro pedido. */
export const OBSERVACIONES_NEGATIVAS: ReadonlySet<TipoObservacion> = new Set(["PAGO_TARDIO", "NO_RETIRO", "CANCELACION_TARDE"]);
