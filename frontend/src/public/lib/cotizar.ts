import type { TipoProducto } from "../../lib/tipoProducto";
import { fechaDiaLarga } from "../../lib/fechaPedido";
import { whatsappCotizarUrl } from "./whatsapp";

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

// La marmoleada (chocolate y vainilla juntas) es la que se hace por defecto.
export const MASAS = ["Marmoleada", "Chocolate", "Vainilla"] as const;
export type Masa = (typeof MASAS)[number];

export interface DatosCotizacion {
    /** YYYY-MM-DD o "" */
    fecha: string;
    cantidad: string;
    masa: Masa;
    detalles: string;
}

/** Enlace de WhatsApp con el producto y lo que el cliente haya llenado. */
export function urlCotizacion(producto: { id: number; nombre: string; tipo: TipoProducto }, d: DatosCotizacion): string {
    const cantidad = d.cantidad.trim();
    const detalles = d.detalles.trim();
    const lineas = [
        ...(d.fecha ? [`Fecha: ${fechaDiaLarga(d.fecha)}`] : []),
        ...(cantidad ? [producto.tipo === "PASTEL" ? `Para: ${cantidad} personas` : `Cantidad: ${cantidad}`] : []),
        ...(producto.tipo === "OTRO" ? [] : [`Masa: ${d.masa.toLowerCase()}`]),
        ...(detalles ? [`Detalles: ${detalles}`] : []),
    ];
    if (d.fecha) lineas.push("", "¿Tienen disponibilidad para esa fecha?");
    return whatsappCotizarUrl(producto.nombre, producto.tipo, producto.id, lineas.join("\n"));
}
