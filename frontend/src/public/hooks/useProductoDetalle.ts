import { useEffect, useMemo, useState, useCallback } from "react";
import { publicApi } from "../lib/publicApi";
import { cargarCatalogoEstatico, type ProductoEstatico } from "../lib/catalogoEstatico";
import type { CategoriaFiltro } from "./useFiltrosCatalogo";
import type { TipoProducto } from "../../lib/tipoProducto";
import { debeContarVista, visitanteIdGuardado } from "../lib/visitante";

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
    /** Total público y si este visitante ya lo marcó. Falta mientras el API no responde. */
    corazon?: { total: number; activo: boolean };
}

/** Parte del detalle que ya está en el catálogo estático; reseñas y vistas llegan del API. */
function desdeEstatico(p: ProductoEstatico): ProductoDetalle {
    return { ...p, resenas: [], resenasTotal: 0 };
}

/**
 * Detalle de producto. Pinta al instante con los datos del catálogo estático (fotos, nombre,
 * descripción) mientras el API responde con reseñas y vistas; así el visitante ve el producto
 * aunque Render esté despertando. `parcial` = todavía sin la respuesta del API.
 */
export function useProductoDetalle(id: string | undefined) {
    const [producto, setProducto] = useState<ProductoDetalle | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [semilla, setSemilla] = useState<ProductoEstatico | null>(null);

    useEffect(() => {
        let cancelado = false;
        cargarCatalogoEstatico().then((estatico) => {
            if (!cancelado) setSemilla(estatico?.find((p) => String(p.id) === id) ?? null);
        });
        return () => {
            cancelado = true;
        };
    }, [id]);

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

        const visitanteId = visitanteIdGuardado();
        const query = debeContarVista(id) ? "" : "?contar=0";
        publicApi
            .get<ProductoDetalle>(`/producto/${id}${query}`, visitanteId ? { "X-Visitante-Id": visitanteId } : undefined)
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

    const delApi = producto && String(producto.id) === id ? producto : null;
    const semillaActual = !delApi && semilla && String(semilla.id) === id ? semilla : null;

    // Memoizado: `resenas` debe mantener la misma referencia entre renders (la página la usa como dependencia).
    const productoSemilla = useMemo(() => (semillaActual ? desdeEstatico(semillaActual) : null), [semillaActual]);

    if (productoSemilla) {
        // Con datos estáticos a la vista, un fallo del API no tumba la página: solo las reseñas.
        return {
            producto: productoSemilla,
            loading: false,
            error: null,
            parcial: true,
            errorResenas: error,
            refetch,
        };
    }
    return { producto: delApi, loading, error, parcial: false, errorResenas: null as string | null, refetch };
}
