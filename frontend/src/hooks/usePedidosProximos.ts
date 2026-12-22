import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { PedidoHoy } from "./usePedidosHoy";

interface ProximosResponse {
    /** Sin cerrar, hasta dentro de 7 días (incluye los atrasados). */
    pedidos: PedidoHoy[];
    /** Cuántos hay más adelante. */
    despues: number;
}

export function usePedidosProximos(enabled: boolean) {
    const [data, setData] = useState<ProximosResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const cargar = useCallback(async () => {
        if (!enabled) return;
        setLoading(true);
        setError(null);
        try {
            setData(await api.get<ProximosResponse>("/pedidos/proximos"));
        } catch {
            setError("No se pudieron cargar los pedidos.");
        } finally {
            setLoading(false);
        }
    }, [enabled]);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    return { pedidos: data?.pedidos ?? [], despues: data?.despues ?? 0, loading, error, refetch: cargar };
}
