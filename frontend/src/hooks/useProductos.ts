import { useState, useEffect } from "react";
import { api } from "../lib/api";
import type { Categoria } from "./useCategorias";
import type { TipoProducto } from "../lib/tipoProducto";

const PAGE_SIZE = 20;

export interface ProductoImagen {
    id: number;
    url: string;
    orden: number;
    /** 0 a 100: parte de la foto que muestra la tarjeta del catálogo. */
    encuadre?: number;
}

export interface ProductoLista {
    id: number;
    nombre: string;
    descripcion: string | null;
    tipo: TipoProducto;
    tematicas: Categoria[];
    ocasiones: Categoria[];
    destacado: boolean;
    /** YYYY-MM-DD, inclusive; null = hasta que se quite. */
    destacadoHasta: string | null;
    createdAt: string;
    imagenes: ProductoImagen[];
}

interface ProductosResponse {
    productos: ProductoLista[];
    page: number;
    total: number;
    totalPages: number;
}

export function useProductos() {
    const [productos, setProductos] = useState<ProductoLista[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [recargarNonce, setRecargarNonce] = useState(0);

    useEffect(() => {
        let cancelado = false;

        const fetchProductos = async () => {
            setLoading(true);
            setError(null);
            try {
                const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
                const data = await api.get<ProductosResponse>(`/productos?${params.toString()}`);
                if (cancelado) return;
                setProductos((prev) => (page === 1 ? data.productos : [...prev, ...data.productos]));
                setTotalPages(data.totalPages);
                setTotal(data.total);
            } catch {
                if (!cancelado) setError("No se pudieron cargar los productos.");
            } finally {
                if (!cancelado) setLoading(false);
            }
        };

        fetchProductos();
        return () => {
            cancelado = true;
        };
    }, [page, recargarNonce]);

    return {
        productos,
        total,
        loading,
        error,
        hayMas: page < totalPages,
        cargarMas: () => setPage((p) => p + 1),
        recargar: () => {
            setPage(1);
            setRecargarNonce((n) => n + 1);
        },
    };
}
