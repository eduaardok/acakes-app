import type { TipoProducto } from "../../lib/tipoProducto";
import { fechaDiaLarga } from "../../lib/fechaPedido";
import { whatsappContactoUrl, whatsappCotizarUrl } from "./whatsapp";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

/**
 * Suma un toque en "Cotizar" (sin producto = botón general). Es solo un contador, sin datos
 * de quién: si falla o el servidor está dormido, el cliente no debe notarlo.
 */
export function registrarCotizar(productoId = 0): void {
    try {
        // La dueña prueba su propio sitio: no debe inflar el conteo.
        if (localStorage.getItem("token")) return;
    } catch {
        // Sin acceso a localStorage: se cuenta igual.
    }
    // no-cors y keepalive: sin consulta previa y sin cortarse al abrir WhatsApp.
    void fetch(`${API_URL}/api/public/cotizar/${productoId}`, {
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
    /** Libras o personas si es un pastel; unidades en lo demás. */
    cantidad: string;
    medida: MedidaPastel;
    /** Una de NEGOCIO_MASAS, o "" si el negocio no pregunta la masa. */
    masa: string;
    detalles: string;
}

export const TIPOS_IDEA: { tipo: TipoProducto; texto: string; enMensaje: string }[] = [
    { tipo: "PASTEL", texto: "Pastel", enMensaje: "un pastel personalizado" },
    { tipo: "CUPCAKE", texto: "Cupcakes", enMensaje: "cupcakes personalizados" },
    { tipo: "OTRO", texto: "Otra cosa", enMensaje: "un pedido personalizado" },
];

export interface ProductoCotizable {
    id: number;
    nombre: string;
    tipo: TipoProducto;
}

function lineaCantidad(tipo: TipoProducto, medida: MedidaPastel, cantidad: string): string {
    if (tipo === "CUPCAKE") return `Cantidad: ${cantidad} ${cantidad === "1" ? "cupcake" : "cupcakes"}`;
    if (tipo === "OTRO") return `Cantidad: ${cantidad}`;
    if (medida === "PERSONAS") return `Para: ${cantidad} personas aprox.`;
    return `Tamaño: ${cantidad} ${cantidad === "1" ? "libra" : "libras"}`;
}

/** Enlace de WhatsApp con lo que el cliente haya llenado. Sin producto es una idea propia, del tipo elegido. */
export function urlCotizacion(producto: ProductoCotizable | null, tipo: TipoProducto, d: DatosCotizacion): string {
    // Solo el número: la unidad la pone el mensaje, aunque escriban "3 libras".
    const cantidad = d.cantidad.match(/\d+(?:[.,]\d+)?/)?.[0] ?? "";
    const detalles = d.detalles.trim();
    // Un dato por línea y solo los que llenó: se lee de un vistazo.
    const datos = [
        ...(d.fecha ? [`Fecha: ${fechaDiaLarga(d.fecha)}`] : []),
        ...(cantidad ? [lineaCantidad(tipo, d.medida, cantidad)] : []),
        ...(tipo === "OTRO" || !d.masa ? [] : [`Masa: ${d.masa.toLowerCase()}`]),
        ...(detalles ? [`${producto ? "Detalles" : "Idea"}: ${detalles}`] : []),
    ].join("\n");
    return producto
        ? whatsappCotizarUrl(producto.nombre, producto.id, datos)
        : whatsappContactoUrl(TIPOS_IDEA.find((o) => o.tipo === tipo)!.enMensaje, datos);
}
