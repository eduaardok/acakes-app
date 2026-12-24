import { useState, useEffect, useCallback } from "react";
import { api } from "../lib/api";
import type { ProductoImagen } from "./useProductos";
import type { Categoria } from "./useCategorias";
import type { TipoProducto } from "../lib/tipoProducto";

export interface ProductoDetalle {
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

export function useProducto(id: string) {
    const [producto, setProducto] = useState<ProductoDetalle | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchProducto = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await api.get<ProductoDetalle>(`/productos/${id}`);
            setProducto(data);
        } catch {
            setError("No se pudo cargar el producto.");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchProducto();
    }, [fetchProducto]);

    return { producto, loading, error, refetch: fetchProducto };
}
