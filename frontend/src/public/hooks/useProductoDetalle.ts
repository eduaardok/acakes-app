import { useEffect, useState, useCallback } from "react";
import { publicApi } from "../lib/publicApi";
import type { CategoriaFiltro } from "./useFiltrosCatalogo";
import type { TipoProducto } from "../../lib/tipoProducto";

export interface ProductoDetalle {
    id: number;
    nombre: string;
    descripcion: string | null;
    tipo: TipoProducto;
    tematicas: CategoriaFiltro[];
    ocasiones: CategoriaFiltro[];
    vistas: number;
    createdAt: string;
    imagenes: { id: number; url: string; orden: number }[];
    resenas: {
        id: number;
        calificacion: number;
        comentario: string | null;
        createdAt: string;
        usuario: { id: number; nombre: string };
        // Agregado, cacheado junto con el resto del payload (ver Fase 1 backend:
        // catalogo.controller.ts). "meGusta" del actor no viaja acá — se resuelve
        // aparte vía GET /resenas/likes.
        likesCount: number;
    }[];
    resenasTotal: number;
}

export function useProductoDetalle(id: string | undefined) {
    const [producto, setProducto] = useState<ProductoDetalle | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    // Nueva petición (otro producto o reintento): vuelve a estado "cargando".
    // Se ajusta durante el render, no en el efecto.
    const requestKey = `${id ?? ""}|${reloadToken}`;
    const [prevRequestKey, setPrevRequestKey] = useState(requestKey);
    if (prevRequestKey !== requestKey) {
        setPrevRequestKey(requestKey);
        setLoading(true);
        setError(null);
    }

    useEffect(() => {
        if (!id) return;
        let cancelado = false;

        publicApi
            .get<ProductoDetalle>(`/producto/${id}`)
            .then((res) => {
                if (!cancelado) setProducto(res);
            })
            .catch(() => {
                if (!cancelado) setError("No se pudo cargar este producto.");
            })
            .finally(() => {
                if (!cancelado) setLoading(false);
            });

        return () => {
            cancelado = true;
        };
    }, [id, reloadToken]);

    const refetch = useCallback(() => setReloadToken((n) => n + 1), []);

    return { producto, loading, error, refetch };
}
