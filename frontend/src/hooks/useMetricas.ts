import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { RolUsuario } from "../lib/authAdmin";

export interface Metricas {
    totalUsuarios: { total: number; porRole: Record<RolUsuario, number> };
    totalClientes: number;
    totalProductos: number;
    totalPedidos: number;
    /** Seis buckets siempre, del más viejo al actual; meses sin registros vienen en 0. */
    registrosClientesPorMes: { mes: string; cantidad: number }[];
    generadoEn: string;
}

// Snapshot de /admin/metricas: se calcula en cada request, no hay historial.
export function useMetricas() {
    const [data, setData] = useState<Metricas | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const cargar = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await api.get<Metricas>("/admin/metricas"));
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudieron cargar las métricas.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        cargar();
    }, [cargar]);

    return { data, loading, error, refetch: cargar };
}
