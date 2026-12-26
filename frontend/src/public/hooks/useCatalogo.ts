import { useEffect, useMemo, useState, useCallback } from "react";
import { publicApi } from "../lib/publicApi";
import type { CategoriaFiltro } from "./useFiltrosCatalogo";
import type { TipoProducto } from "../../lib/tipoProducto";
import { aResumen, cargarCatalogoEstatico, destacadosPrimero, filtrarProductos, type ProductoEstatico } from "../lib/catalogoEstatico";

const PAGE_SIZE = 12;

export interface ProductoResumen {
    id: number;
    nombre: string;
    descripcion: string | null;
    tipo: TipoProducto;
    tematicas: CategoriaFiltro[];
    ocasiones: CategoriaFiltro[];
    createdAt: string;
    // El listado solo trae la primera foto — _count.imagenes es el total real,
    // usado para el badge de "+N fotos" en ProductoCard.
    imagenes: { id: number; url: string; orden: number; encuadre?: number }[];
    _count: { imagenes: number };
}

interface CatalogoResponse {
    productos: ProductoResumen[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

/**
 * Catálogo con filtros y "cargar más". Fuente principal: catalogo.json estático (filtrado y
 * paginado en el navegador, sin tocar el servidor). Si no está disponible, pide cada página al API.
 */
export function useCatalogo(tematicaIds: string[], ocasionIds: string[], tipo: TipoProducto | null) {
    // undefined = todavía descargando el JSON · null = no disponible (usar API) · array = modo estático
    const [estatico, setEstatico] = useState<ProductoEstatico[] | null | undefined>(undefined);
    const usarApi = estatico === null;

    useEffect(() => {
        let cancelado = false;
        cargarCatalogoEstatico().then((res) => {
            if (!cancelado) setEstatico(res);
        });
        return () => {
            cancelado = true;
        };
    }, []);

    const [productos, setProductos] = useState<ProductoResumen[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    // Los arrays de filtro se comparan por contenido, no por referencia, para no
    // reiniciar la página en cada render por un array nuevo con el mismo contenido.
    const tematicaIdsKey = tematicaIds.join(",");
    const ocasionIdsKey = ocasionIds.join(",");

    // Filtro cambió: reinicia la lista y vuelve a la página 1. Se ajusta el estado
    // durante el render (patrón recomendado por React) en vez de en un efecto, para
    // no renderizar un frame con la lista vieja.
    const filtroKey = `${tematicaIdsKey}|${ocasionIdsKey}|${tipo ?? ""}`;
    const [prevFiltroKey, setPrevFiltroKey] = useState(filtroKey);
    if (prevFiltroKey !== filtroKey) {
        setPrevFiltroKey(filtroKey);
        setProductos([]);
        setPage(1);
    }

    // Nueva petición (filtro, página o reintento): vuelve a estado "cargando".
    const requestKey = `${filtroKey}|${page}|${reloadToken}`;
    const [prevRequestKey, setPrevRequestKey] = useState(requestKey);
    if (prevRequestKey !== requestKey) {
        setPrevRequestKey(requestKey);
        setLoading(true);
        setError(null);
    }

    useEffect(() => {
        if (!usarApi) return;
        let cancelado = false;

        const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
        if (tematicaIdsKey) params.set("tematicaIds", tematicaIdsKey);
        if (ocasionIdsKey) params.set("ocasionIds", ocasionIdsKey);
        if (tipo) params.set("tipo", tipo);

        publicApi
            .get<CatalogoResponse>(`/catalogo?${params.toString()}`)
            .then((res) => {
                if (cancelado) return;
                setProductos((prev) => (page === 1 ? res.productos : [...prev, ...res.productos]));
                setTotalPages(res.totalPages);
            })
            .catch(() => {
                if (!cancelado) setError("No se pudo cargar el catálogo.");
            })
            .finally(() => {
                if (!cancelado) setLoading(false);
            });

        return () => {
            cancelado = true;
        };
    }, [usarApi, tematicaIdsKey, ocasionIdsKey, tipo, page, reloadToken]);

    const refetch = useCallback(() => setReloadToken((n) => n + 1), []);

    // Modo estático: filtra y pagina localmente.
    const filtrados = useMemo(() => {
        if (!estatico) return [];
        if (!tematicaIdsKey && !ocasionIdsKey && !tipo) return destacadosPrimero(estatico);
        return filtrarProductos(
            estatico,
            tematicaIdsKey ? tematicaIdsKey.split(",") : [],
            ocasionIdsKey ? ocasionIdsKey.split(",") : [],
            tipo
        );
    }, [estatico, tematicaIdsKey, ocasionIdsKey, tipo]);

    if (estatico === undefined) {
        return { productos: [], loading: true, error: null, hayMas: false, cargarMas: () => {}, refetch: () => {} };
    }

    if (estatico) {
        const visibles = filtrados.slice(0, page * PAGE_SIZE);
        return {
            productos: visibles.map(aResumen),
            loading: false,
            error: null,
            hayMas: visibles.length < filtrados.length,
            cargarMas: () => setPage((p) => p + 1),
            refetch: () => {},
        };
    }

    return {
        productos,
        loading,
        error,
        hayMas: page < totalPages,
        cargarMas: () => setPage((p) => p + 1),
        refetch,
    };
}
