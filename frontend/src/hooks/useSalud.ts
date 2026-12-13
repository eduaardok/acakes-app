import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

interface EstadoCache {
    hits: number;
    misses: number;
    entradas: number;
    ttlSegundos: number;
}

export interface Salud {
    db: { conectada: boolean; latenciaMs: number };
    cache: EstadoCache & {
        porInstancia: { catalogo: EstadoCache; productoDetalle: EstadoCache };
    };
    /** null si el cron nunca registró una corrida. */
    ultimoCronNotificaciones: { en: string; fechasNotificadas: number } | null;
    /** Más reciente primero; vacío si nunca hubo un ping. */
    ultimosCronsKeepalive: string[];
    historialLatenciaDb: { en: string; ms: number }[];
    procesoBackend: { uptimeSegundos: number; memoriaMB: number; heapUsadoMB: number };
    generadoEn: string;
}

// Snapshot de /admin/salud. Sin polling a propósito: cada lectura es una
// medición real contra la DB y el proceso, y se dispara solo a pedido.
export function useSalud() {
    const [data, setData] = useState<Salud | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const cargar = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await api.get<Salud>("/admin/salud"));
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo leer la salud del sistema.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        cargar();
    }, [cargar]);

    return { data, loading, error, refetch: cargar };
}
