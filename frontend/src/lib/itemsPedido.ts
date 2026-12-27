import { NEGOCIO_MASAS } from "../negocio";
import type { TipoProducto } from "./tipoProducto";

/** Una cosa del pedido mientras se llena. La cantidad es texto porque se va escribiendo. */
export interface ItemBorrador {
    tipo: TipoProducto;
    /** Libras si es pastel; unidades en lo demás. */
    cantidad: string;
    sabor: string;
    /** Qué es, cuando el tipo es OTRO. */
    detalle: string;
}

/** Cómo llega del servidor. */
export interface ItemPedido {
    tipo: TipoProducto;
    cantidad: number | string | null;
    sabor: string | null;
    detalle: string | null;
}

/** Lo pedido: con opciones (items) o escrito a mano (libre). */
export interface QuePidioValor {
    libre: boolean;
    descripcion: string;
    items: ItemBorrador[];
}

/** Los tamaños más pedidos; para el resto está "Otro". */
export const LIBRAS = [
    { valor: "0.5", texto: "½", nombre: "Media libra" },
    { valor: "1", texto: "1", nombre: "1 libra" },
    { valor: "1.5", texto: "1½", nombre: "1 libra y media" },
    { valor: "2", texto: "2", nombre: "2 libras" },
];
export const UNIDADES_CUPCAKES = ["6", "12", "24"].map((n) => ({ valor: n, texto: n, nombre: `${n} cupcakes` }));

export const itemNuevo = (tipo: TipoProducto = "PASTEL"): ItemBorrador => ({
    tipo,
    cantidad: "",
    sabor: tipo === "OTRO" ? "" : (NEGOCIO_MASAS[0] ?? ""),
    detalle: "",
});

export const quePidioVacio = (): QuePidioValor => ({ libre: false, descripcion: "", items: [itemNuevo()] });

/** Lo guardado, listo para editar. Los pedidos sin filas se escribieron a mano. */
export function quePidioDe(p: { descripcion: string; items?: ItemPedido[] }): QuePidioValor {
    const items = (p.items ?? []).map((i) => ({
        tipo: i.tipo,
        cantidad: i.cantidad === null ? "" : String(Number(i.cantidad)),
        sabor: i.sabor ?? "",
        detalle: i.detalle ?? "",
    }));
    return items.length > 0 ? { libre: false, descripcion: "", items } : { libre: true, descripcion: p.descripcion, items: [] };
}

export function errorDeItem(i: ItemBorrador): string | null {
    if (i.tipo === "OTRO") return i.detalle.trim() ? null : "Escribe qué pidió";
    if (Number(i.cantidad) > 0) return null;
    return i.tipo === "PASTEL" ? "Elige cuántas libras" : "Elige cuántos cupcakes";
}

export function errorDeQuePidio(v: QuePidioValor): string | null {
    if (v.libre) return v.descripcion.trim() ? null : "Escribe qué pidió";
    return v.items.map(errorDeItem).find(Boolean) ?? null;
}

/** Cuerpo para el servidor. Con items, la descripción la arma él. */
export function quePidioParaEnviar(v: QuePidioValor) {
    if (v.libre) return { items: [], descripcion: v.descripcion.trim() };
    return {
        items: v.items.map((i) => ({
            tipo: i.tipo,
            cantidad: Number(i.cantidad) || null,
            sabor: i.sabor || null,
            detalle: i.detalle.trim() || null,
        })),
    };
}

function libras(n: number): string {
    const entero = Math.floor(n);
    if (n === 0.5) return "media libra";
    if (n - entero === 0.5) return `${entero} ${entero === 1 ? "libra" : "libras"} y media`;
    return n === 1 ? "1 libra" : `${n} libras`;
}

function conSabor(sabor: string, plural: boolean): string {
    if (!sabor) return "";
    const s = sabor.toLocaleLowerCase("es");
    return /ad[oa]$/.test(s) ? `${s.slice(0, -1)}${plural ? "os" : "o"}` : `de ${s}`;
}

/** Igual que backend/src/lib/items.ts, que es quien guarda el texto. */
export function resumirItem(i: ItemBorrador): string {
    const n = Number(i.cantidad) || 0;
    if (i.tipo === "PASTEL") return [`Pastel${n ? ` de ${libras(n)}` : ""}`, conSabor(i.sabor, false)].filter(Boolean).join(", ");
    if (i.tipo === "CUPCAKE") return `${n || ""} ${n === 1 ? "cupcake" : "cupcakes"} ${conSabor(i.sabor, n !== 1)}`.trim();
    return `${n || ""} ${i.detalle.trim().replace(/\s+/g, " ")}`.trim();
}

export const resumirQuePidio = (v: QuePidioValor): string =>
    v.libre ? v.descripcion.trim() : v.items.map(resumirItem).join("\n");

/** Un pedido con varias cosas tiene una por línea: en las listas van seguidas. */
export const enUnaLinea = (descripcion: string): string => descripcion.trim().replace(/\s*\n+\s*/g, " · ");
