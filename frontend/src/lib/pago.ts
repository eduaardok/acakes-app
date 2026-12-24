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

export type MetodoPago = "EFECTIVO" | "TRANSFERENCIA";

/** Cómo se pagó. cuentaId dice quién recibió una transferencia. */
export interface DetallePago {
    metodo: MetodoPago;
    cuentaId: number | null;
}

export interface Pago {
    id: number;
    monto: number | string;
    /** null = abono anterior a que se registrara la forma de pago. */
    metodo: MetodoPago | null;
    cuentaId: number | null;
    cuenta: { id: number; nombre: string } | null;
    creadoEn: string;
}

export function textoFormaPago(metodo: MetodoPago | "SIN_DETALLE" | null, cuenta: string | null | undefined): string {
    if (metodo === "EFECTIVO") return "Efectivo";
    if (metodo === "TRANSFERENCIA") return cuenta ? `Transferencia a ${cuenta}` : "Transferencia";
    return "Sin detalle";
}

export const FALTA_FORMA_PAGO = "Elige cómo pagó";
