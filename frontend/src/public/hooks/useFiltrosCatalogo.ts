import { useEffect, useState } from "react";
import { publicApi } from "../lib/publicApi";
import { TIPOS_PRODUCTO, type TipoProducto } from "../../lib/tipoProducto";
import { cargarCatalogoEstatico, type CategoriaFiltro } from "../lib/catalogoEstatico";

export type { CategoriaFiltro };

interface ProductoFiltro {
    tipo: TipoProducto;
    tematicas: CategoriaFiltro[];
    ocasiones: CategoriaFiltro[];
}

interface CatalogoResponse {
    productos: ProductoFiltro[];
}

/**
 * Deriva las opciones de filtro (temática/ocasión) a partir del catálogo, ya que
 * no hay un endpoint dedicado de facetas. Con el catálogo estático se derivan de
 * TODOS los productos; con el API de respaldo, de los primeros 50.
 */
export function useFiltrosCatalogo() {
    const [tematicas, setTematicas] = useState<CategoriaFiltro[]>([]);
    const [ocasiones, setOcasiones] = useState<CategoriaFiltro[]>([]);
    const [tipos, setTipos] = useState<TipoProducto[]>([]);
    const [listos, setListos] = useState(false);

    useEffect(() => {
        let cancelado = false;

        const aplicar = (productos: ProductoFiltro[]) => {
            if (cancelado) return;
            const t = new Map<string, CategoriaFiltro>();
            const o = new Map<string, CategoriaFiltro>();
            for (const p of productos) {
                for (const tematica of p.tematicas) t.set(tematica.id, tematica);
                for (const ocasion of p.ocasiones) o.set(ocasion.id, ocasion);
            }
            setTematicas([...t.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setOcasiones([...o.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            // Solo los tipos que existen: un filtro que lleva a "no hay productos" estorba.
            setTipos(TIPOS_PRODUCTO.filter((tipo) => productos.some((p) => p.tipo === tipo)));
        };

        cargarCatalogoEstatico()
            .then((estatico) => {
                if (estatico) {
                    aplicar(estatico);
                    return;
                }
                return publicApi.get<CatalogoResponse>("/catalogo?pageSize=50").then((res) => aplicar(res.productos));
            })
            .catch(() => {
                // Sin filtros disponibles no es un error bloqueante: el catálogo
                // sigue funcionando sin ellos.
            })
            .finally(() => {
                if (!cancelado) setListos(true);
            });

        return () => {
            cancelado = true;
        };
    }, []);

    return { tematicas, ocasiones, tipos, listos };
}
