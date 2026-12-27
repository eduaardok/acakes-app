import { useState, useEffect } from "react";
import { api } from "../lib/api";
import type { MetodoPago } from "../lib/pago";
import type { TipoProducto } from "../lib/tipoProducto";
import { addDaysLocalKey, getTodayLocalKey } from "./usePedidosHoy";

export interface PedidoIngreso {
    id: string;
    descripcion: string;
    precio: number;
    /** Decimal de Prisma: llega como string. Usar aNumero() de lib/pago. */
    abono: number | string;
    fechaEntrega: string;
    cliente: {
        id: string;
        nombre: string;
    };
}

/** Una vía por la que entró dinero. cuenta = quién recibió la transferencia. */
export interface ParteCobro {
    tipo: MetodoPago | "SIN_DETALLE";
    cuenta: string | null;
    monto: number;
}

export interface ResumenIngresos {
    desde: string;
    hasta: string;
    cantidad: number;
    /** Vendido: suma de precios de lo entregado en el período. */
    total: number;
    /** De esos pedidos, lo que ya pagaron y lo que falta. */
    cobrado: number;
    porCobrar: number;
    /** A dónde llegó lo cobrado; suma lo mismo que `cobrado`. */
    reparto: ParteCobro[];
    // Solo pedidos ENTREGADO con productoId vinculado — los sin vínculo no
    // entran aquí pero sí siguen contando en `cantidad`/`total` de arriba.
    desglosePorTipo: Record<TipoProducto, { cantidad: number; total: number }> & { MIXTO?: { cantidad: number; total: number } };
    pedidos: PedidoIngreso[];
}

// Fechas YYYY-MM-DD en el calendario del dispositivo. Nunca con toISOString(): da
// el día en UTC, que en Ecuador ya es "mañana" desde las 7 p. m.
export function hoy(): string {
    return getTodayLocalKey();
}

export function haceDias(n: number): string {
    return addDaysLocalKey(getTodayLocalKey(), -n);
}

export function useIngresos(desde: string, hasta: string) {
    const [data, setData] = useState<ResumenIngresos | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // Al cambiar de período no debe quedar en pantalla el total del anterior.
        setData(null);
        setError(null);
        if (!desde || !hasta) {
            setLoading(false);
            return;
        }

        let cancelado = false;
        const cargar = async () => {
            setLoading(true);
            try {
                const res = await api.get<ResumenIngresos>(
                    `/pedidos/ingresos?desde=${desde}&hasta=${hasta}`
                );
                if (!cancelado) setData(res);
            } catch {
                if (!cancelado) setError("No se pudieron cargar los ingresos.");
            } finally {
                if (!cancelado) setLoading(false);
            }
        };

        void cargar();
        return () => {
            cancelado = true;
        };
    }, [desde, hasta]);

    return { data, loading, error };
}