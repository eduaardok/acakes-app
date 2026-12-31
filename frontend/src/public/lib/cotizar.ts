import type { TipoProducto } from "../../lib/tipoProducto";
import { fechaDiaLarga } from "../../lib/fechaPedido";
import { whatsappContactoUrl, whatsappCotizarUrl } from "./whatsapp";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

/**
 * Suma una cotización abierta, o una que siguió a WhatsApp (sin producto = idea propia). Es solo un contador, sin datos
 * de quién: si falla o el servidor está dormido, el cliente no debe notarlo.
 */
export function registrarCotizar(paso: "abrir" | "seguir", productoId = 0): void {
    try {
        // La dueña prueba su propio sitio: no debe inflar el conteo.
        if (localStorage.getItem("token")) return;
    } catch {
        // Sin acceso a localStorage: se cuenta igual.
    }
    // no-cors y keepalive: sin consulta previa y sin cortarse al abrir WhatsApp.
    void fetch(`${API_URL}/api/public/cotizar/${productoId}${paso === "abrir" ? "/abrir" : ""}`, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
    }).catch(() => {});
}

/** Los pasteles se trabajan por libra; "personas" es para quien no sabe cuántas pedir. */
export type MedidaPastel = "LIBRAS" | "PERSONAS";

export interface DatosCotizacion {
    /** YYYY-MM-DD o "" */
    fecha: string;
    /** Solo números, o "". Libras o personas si es un pastel; unidades en lo demás. */
    cantidad: string;
    medida: MedidaPastel;
    /** Solo cupcakes: "sin caja", "en cajas"…, o "". */
    empaque: string;
    /** Una de NEGOCIO_MASAS, o "" si no eligió. */
    masa: string;
    detalles: string;
}

export const TIPOS_IDEA: { tipo: TipoProducto; texto: string; enMensaje: string }[] = [
    { tipo: "PASTEL", texto: "Pastel", enMensaje: "un pastel personalizado" },
    { tipo: "CUPCAKE", texto: "Cupcakes", enMensaje: "cupcakes personalizados" },
    { tipo: "OTRO", texto: "Otra cosa", enMensaje: "un pedido personalizado" },
];

/** Deja solo el número que se va escribiendo; con `decimales`, admite una coma o un punto. */
export function soloNumero(texto: string, decimales = false): string {
    if (!decimales) return texto.replace(/\D/g, "").slice(0, 4);
    const [entero, ...resto] = texto.replace(/,/g, ".").replace(/[^\d.]/g, "").split(".");
    return entero.slice(0, 2) + (resto.length > 0 ? `.${resto.join("").slice(0, 2)}` : "");
}

export interface ProductoCotizable {
    id: number;
    nombre: string;
    tipo: TipoProducto;
}

function textoCantidad(tipo: TipoProducto, { medida, empaque }: DatosCotizacion, cantidad: string): string {
    if (tipo === "PASTEL" && medida === "PERSONAS") return cantidad ? `para ${cantidad === "1" ? "1 persona" : `unas ${cantidad} personas`}` : "no sé qué tamaño";
    if (!cantidad) return "";
    if (tipo === "CUPCAKE") return `${cantidad} ${cantidad === "1" ? "cupcake" : "cupcakes"}${empaque && `, ${empaque}`}`;
    if (tipo === "OTRO") return `${cantidad} ${cantidad === "1" ? "unidad" : "unidades"}`;
    const libras: Record<string, string> = { "0.5": "media libra", "1": "1 libra", "1.5": "1 libra y media" };
    return libras[cantidad] ?? `${cantidad} libras`;
}

/** "masa de chocolate", pero "masa marmoleada". */
function textoMasa(masa: string): string {
    const m = masa.toLowerCase();
    return !m ? "" : /ad[ao]$/.test(m) ? `masa ${m}` : `masa de ${m}`;
}

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Enlace de WhatsApp con lo que el cliente haya llenado. Sin producto es una idea propia, del tipo elegido. */
export function urlCotizacion(producto: ProductoCotizable | null, tipo: TipoProducto, d: DatosCotizacion): string {
    // "3." a medio escribir es 3, y un 0 es como no haber puesto nada.
    const cantidad = Number(d.cantidad) > 0 ? String(Number(d.cantidad)) : "";
    // Como lo escribiría una persona, sin etiquetas, y solo lo que llenó.
    const datos = [
        conMayuscula([textoCantidad(tipo, d, cantidad), tipo === "OTRO" ? "" : textoMasa(d.masa)].filter(Boolean).join(", ")),
        d.fecha && `Para el ${fechaDiaLarga(d.fecha)}`,
        d.detalles.trim(),
    ]
        .filter(Boolean)
        .join("\n");
    return producto
        ? whatsappCotizarUrl(producto.nombre, producto.id, datos)
        : whatsappContactoUrl(TIPOS_IDEA.find((o) => o.tipo === tipo)!.enMensaje, datos);
}
