/** Días que el enlace sigue abierto después del retiro. Igual en el backend (enlacePedido.controller.ts). */
const DIAS_VIGENCIA = 30;

export interface PedidoConEnlace {
    /** Falta si el servidor es anterior a esta función. */
    codigoEnlace?: string;
    fechaEntrega: string;
}

/** Dirección de la página privada del pedido, o null si no tiene o ya venció. */
export function enlacePedidoUrl(p: PedidoConEnlace): string | null {
    const vence = new Date(p.fechaEntrega).getTime() + DIAS_VIGENCIA * 24 * 60 * 60 * 1000;
    return p.codigoEnlace && vence > Date.now() ? `${window.location.origin}/pedido/${p.codigoEnlace}` : null;
}
