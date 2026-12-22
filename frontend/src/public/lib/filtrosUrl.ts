// Los filtros del catálogo viven en la URL (/catalogo?tema=ninos,mariposas&ocasion=cumpleanos):
// se conservan al volver de un producto y se pueden compartir.
import { TIPOS_PRODUCTO, type TipoProducto } from "../../lib/tipoProducto";
import type { CategoriaFiltro } from "./catalogoEstatico";

/** "Profesiones y Oficios" → "profesiones-y-oficios" */
export function slug(nombre: string): string {
    return nombre
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

export function leerSlugs(params: URLSearchParams, clave: string): string[] {
    return (params.get(clave) ?? "").split(",").filter(Boolean);
}

/** Ids de las categorías nombradas en la URL; las que ya no existen se ignoran. */
export function idsDeSlugs(slugs: string[], categorias: CategoriaFiltro[]): string[] {
    return categorias.filter((c) => slugs.includes(slug(c.nombre))).map((c) => c.id);
}

export function leerTipo(params: URLSearchParams): TipoProducto | null {
    const valor = (params.get("tipo") ?? "").toUpperCase();
    return (TIPOS_PRODUCTO as readonly string[]).includes(valor) ? (valor as TipoProducto) : null;
}
