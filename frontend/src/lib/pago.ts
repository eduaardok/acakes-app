import type { EstadoPedido } from "../hooks/usePedidosHoy";
import { SIMBOLO_MONEDA } from "../negocio";

export type EstadoPago = "SIN_ABONO" | "ABONADO" | "PAGADO";

/** Los Decimal de Prisma llegan como string: se normalizan a número. */
export const aNumero = (v: number | string | null | undefined): number => Number(v ?? 0);

export const formatoDinero = (v: number | string): string => `${SIMBOLO_MONEDA}${aNumero(v).toFixed(2)}`;

export function estadoPago(precio: number | string, abono: number | string | null | undefined): EstadoPago {
    const p = aNumero(precio);
    const a = aNumero(abono);
    if (a <= 0) return "SIN_ABONO";
    return a >= p ? "PAGADO" : "ABONADO";
}

export const saldo = (precio: number | string, abono: number | string | null | undefined): number =>
    Math.max(0, aNumero(precio) - aNumero(abono));

// En Ecuador "cancelado" significa "pagado del todo": en pantalla se dice "Pagado" para no
// confundirlo con el estado CANCELADO del pedido (anulado).
export const PAGO_CONFIG: Record<EstadoPago, { label: string; bg: string; text: string }> = {
    SIN_ABONO: { label: "Sin abono", bg: "bg-gray-100", text: "text-gray-700" },
    ABONADO: { label: "Abonado", bg: "bg-amber-100", text: "text-amber-800" },
    PAGADO: { label: "Pagado", bg: "bg-emerald-100", text: "text-emerald-800" },
};

/** Los pedidos anulados no muestran estado de pago. */
export const muestraPago = (estado: EstadoPedido): boolean => estado !== "CANCELADO";
