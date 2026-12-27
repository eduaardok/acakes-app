import { LOCALE } from "../negocio";

export type EstadoPedido =
    | "BORRADOR"
    | "CONFIRMADO"
    | "EN_PROCESO"
    | "LISTO"
    | "ENTREGADO"
    | "CANCELADO"
    | "NO_RETIRADO";

export interface PedidoHoy {
    id: string;
    descripcion: string;
    precio: number;
    /** Decimal de Prisma: llega como string. Usar aNumero() de lib/pago. */
    abono: number | string;
    fechaEntrega: string;
    codigoEnlace?: string;
    estado: EstadoPedido;
    notas?: string;
    cliente: {
        id: string;
        nombre: string;
        telefono: string;
        referencia?: string | null;
    };
}

/** YYYY-MM-DD en calendario local (no UTC). */
export function toLocalDateKey(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export function getTodayLocalKey(): string {
    return toLocalDateKey(new Date());
}

export function addDaysLocalKey(key: string, delta: number): string {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + delta);
    return toLocalDateKey(date);
}

function parseLocalDateKey(key: string): Date {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
}

/** Texto tipo "lunes 13 de abril" → capitalizar primera letra. */
export function formatFechaSelectorLabel(fechaKey: string): string {
    const raw = parseLocalDateKey(fechaKey).toLocaleDateString(LOCALE, {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
}
