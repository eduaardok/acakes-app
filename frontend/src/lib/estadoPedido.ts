import type { EstadoPedido } from "../hooks/usePedidosHoy";

/** Semáforo de estados, el mismo en listas, ficha del cliente y detalle. */
export const ESTADO_CONFIG: Record<EstadoPedido, { label: string; bg: string; text: string }> = {
    BORRADOR: { label: "Borrador", bg: "bg-gray-100", text: "text-gray-600" },
    CONFIRMADO: { label: "Confirmado", bg: "bg-blue-100", text: "text-blue-700" },
    EN_PROCESO: { label: "En proceso", bg: "bg-yellow-100", text: "text-yellow-800" },
    LISTO: { label: "¡Listo!", bg: "bg-green-100", text: "text-green-800" },
    ENTREGADO: { label: "Entregado", bg: "bg-emerald-100", text: "text-emerald-800" },
    CANCELADO: { label: "Cancelado", bg: "bg-red-100", text: "text-red-700" },
    NO_RETIRADO: { label: "No retirado", bg: "bg-orange-100", text: "text-orange-800" },
};

/** "1 pedido", "3 pedidos". */
export const contarPedidos = (n: number): string => `${n} ${n === 1 ? "pedido" : "pedidos"}`;
