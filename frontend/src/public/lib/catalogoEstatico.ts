// Lectura del catálogo estático (catalogo.json en Supabase Storage). Contrato en
// docs/catalogo-estatico.md. Si la variable VITE_CATALOGO_URL no está definida o la
// descarga falla, devuelve null y cada pantalla usa el API como antes.
import type { TipoProducto } from "../../lib/tipoProducto";
import { getTodayLocalKey } from "../../hooks/usePedidosHoy";
import type { ProductoResumen } from "../hooks/useCatalogo";

export interface CategoriaFiltro {
    id: string;
    nombre: string;
}

export interface ProductoEstatico {
    id: number;
    nombre: string;
    descripcion: string | null;
    tipo: TipoProducto;
    vistas: number;
    /** Desde cuándo está destacado; null o ausente = no lo está. */
    destacadoEn?: string | null;
    /** Último día destacado (YYYY-MM-DD); null = sin fecha de fin. */
    destacadoHasta?: string | null;
    createdAt: string;
    tematicas: CategoriaFiltro[];
    ocasiones: CategoriaFiltro[];
    imagenes: { id: number; url: string; orden: number; encuadre?: number }[];
}

const URL_CATALOGO = import.meta.env.VITE_CATALOGO_URL as string | undefined;
const TIMEOUT_MS = 8000;
const VERSION_SOPORTADA = 1;

let diasLlenos: string[] = [];
let promesa: Promise<ProductoEstatico[] | null> | null = null;

/** Descarga el JSON una sola vez por sesión (se comparte entre pantallas). null = usar el API. */
export function cargarCatalogoEstatico(): Promise<ProductoEstatico[] | null> {
    if (!URL_CATALOGO) return Promise.resolve(null);
    if (!promesa) {
        promesa = fetch(URL_CATALOGO, { signal: AbortSignal.timeout(TIMEOUT_MS) })
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json() as Promise<{ version?: number; productos?: ProductoEstatico[]; fechasLlenas?: string[] }>;
            })
            .then((data) => {
                if (data.version !== VERSION_SOPORTADA || !Array.isArray(data.productos)) return null;
                diasLlenos = data.fechasLlenas ?? [];
                return data.productos;
            })
            .catch(() => null)
            .then((productos) => {
                // Un fallo no se recuerda: la próxima pantalla puede reintentar.
                if (!productos) promesa = null;
                return productos;
            });
    }
    return promesa;
}

/** Días (YYYY-MM-DD) sin cupo, según el último catálogo descargado. */
export function fechasLlenas(): readonly string[] {
    return diasLlenos;
}

/**
 * Pone primero los destacados vigentes, el más reciente arriba, y deja el resto en su orden.
 * La fecha se revisa aquí porque el archivo pudo generarse antes de que venciera.
 */
export function destacadosPrimero(productos: ProductoEstatico[]): ProductoEstatico[] {
    const hoy = getTodayLocalKey();
    const desde = (p: ProductoEstatico) =>
        p.destacadoEn && (!p.destacadoHasta || p.destacadoHasta >= hoy) ? Date.parse(p.destacadoEn) : 0;
    return [...productos].sort((a, b) => desde(b) - desde(a));
}

/** Los más parecidos primero: compartir temática pesa más que compartir ocasión. */
export function productosParecidos(todos: ProductoEstatico[], id: number, maximo: number): ProductoEstatico[] {
    const base = todos.find((p) => p.id === id);
    if (!base) return [];
    const temas = new Set(base.tematicas.map((t) => t.id));
    const ocasiones = new Set(base.ocasiones.map((o) => o.id));
    return todos
        .filter((p) => p.id !== id)
        .map((p) => ({
            p,
            puntos:
                p.tematicas.filter((t) => temas.has(t.id)).length * 3 +
                p.ocasiones.filter((o) => ocasiones.has(o.id)).length +
                (p.tipo === base.tipo ? 1 : 0),
        }))
        .filter((x) => x.puntos > 0)
        .sort((a, b) => b.puntos - a.puntos || b.p.vistas - a.p.vistas)
        .slice(0, maximo)
        .map((x) => x.p);
}

/** Forma que ya consumen ProductoCard y la Landing (solo la primera foto + total de fotos). */
export function aResumen(p: ProductoEstatico): ProductoResumen {
    return {
        id: p.id,
        nombre: p.nombre,
        descripcion: p.descripcion,
        tipo: p.tipo,
        tematicas: p.tematicas,
        ocasiones: p.ocasiones,
        createdAt: p.createdAt,
        imagenes: p.imagenes.slice(0, 1),
        _count: { imagenes: p.imagenes.length },
    };
}

/** Filtro AND: el producto debe tener TODAS las temáticas y ocasiones elegidas y, si hay tipo, coincidir. */
export function filtrarProductos(
    productos: ProductoEstatico[],
    tematicaIds: string[],
    ocasionIds: string[],
    tipo: TipoProducto | null
): ProductoEstatico[] {
    return productos.filter(
        (p) =>
            (!tipo || p.tipo === tipo) &&
            tematicaIds.every((id) => p.tematicas.some((t) => t.id === id)) &&
            ocasionIds.every((id) => p.ocasiones.some((o) => o.id === id))
    );
}
