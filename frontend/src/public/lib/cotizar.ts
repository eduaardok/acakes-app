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

export interface DatosCotizacion {
    /** YYYY-MM-DD o "" */
    fecha: string;
    cantidad: string;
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

/** Enlace de WhatsApp con lo que el cliente haya llenado. Sin producto es una idea propia, del tipo elegido. */
export function urlCotizacion(producto: ProductoCotizable | null, tipo: TipoProducto, d: DatosCotizacion): string {
    const cantidad = d.cantidad.trim();
    const detalles = d.detalles.trim();
    // Un dato por línea y solo los que llenó: se lee de un vistazo.
    const datos = [
        ...(d.fecha ? [`Fecha: ${fechaDiaLarga(d.fecha)}`] : []),
        ...(cantidad ? [`${tipo === "PASTEL" ? "Personas" : "Cantidad"}: ${cantidad}`] : []),
        ...(tipo === "OTRO" || !d.masa ? [] : [`Masa: ${d.masa.toLowerCase()}`]),
        ...(detalles ? [`${producto ? "Detalles" : "Idea"}: ${detalles}`] : []),
    ].join("\n");
    return producto
        ? whatsappCotizarUrl(producto.nombre, producto.id, datos)
        : whatsappContactoUrl(TIPOS_IDEA.find((o) => o.tipo === tipo)!.enMensaje, datos);
}
