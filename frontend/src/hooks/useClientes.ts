import { useState, useEffect } from "react";
import { api } from "../lib/api";

const PAGE_SIZE = 30;

export interface ClienteLista {
    id: string;
    nombre: string;
    telefono: string;
    referencia?: string | null;
    email?: string | null;
    creadoEn: string;
    /** Sin contar los cancelados ni los no retirados. */
    _count?: { pedidos: number };
}

interface ClientesResponse {
    clientes: ClienteLista[];
    page: number;
    total: number;
    totalPages: number;
}

export type OrdenClientes = "nombre" | "recientes";

export function useClientes(q: string, orden: OrdenClientes) {
    const [clientes, setClientes] = useState<ClienteLista[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Búsqueda u orden cambió: reinicia la lista y vuelve a la página 1
    useEffect(() => {
        setClientes([]);
        setPage(1);
    }, [q, orden]);

    useEffect(() => {
        let cancelado = false;

        const fetchClientes = async () => {
            setLoading(true);
            setError(null);
            try {
                const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), orden });
                if (q.trim().length >= 2) params.set("q", q.trim());
                const data = await api.get<ClientesResponse>(`/clientes?${params.toString()}`);
                if (cancelado) return;
                setClientes((prev) => (page === 1 ? data.clientes : [...prev, ...data.clientes]));
                setTotalPages(data.totalPages);
                setTotal(data.total);
            } catch {
                if (!cancelado) setError("No se pudieron cargar los clientes.");
            } finally {
                if (!cancelado) setLoading(false);
            }
        };

        const timeout = setTimeout(fetchClientes, q && page === 1 ? 350 : 0);
        return () => {
            cancelado = true;
            clearTimeout(timeout);
        };
    }, [q, orden, page]);

    return {
        clientes,
        total,
        loading,
        error,
        hayMas: page < totalPages,
        cargarMas: () => setPage((p) => p + 1),
    };
}
