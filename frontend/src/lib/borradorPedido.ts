// El pedido a medio llenar se guarda en este teléfono: si la página se recarga (al volver de
// WhatsApp, por ejemplo) no hay que empezar de nuevo. Se borra al guardar y al cerrar sesión.
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import type { ProductoVinculado } from "../components/BuscadorProducto";
import type { DetallePago } from "./pago";

const CLAVE = "pedido-sin-guardar";
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

export interface BorradorPedido {
    cliente: ClienteResumen | null;
    producto: ProductoVinculado | null;
    descripcion: string;
    precio: string;
    abono: string;
    pago: DetallePago | null;
    fechaEntrega: string;
    notas: string;
}

export const BORRADOR_VACIO: BorradorPedido = {
    cliente: null,
    producto: null,
    descripcion: "",
    precio: "",
    abono: "",
    pago: null,
    fechaEntrega: "",
    notas: "",
};

export function leerBorrador(): BorradorPedido | null {
    try {
        const { guardadoEn, ...datos } = JSON.parse(localStorage.getItem(CLAVE) ?? "null") ?? {};
        if (typeof guardadoEn !== "number") return null;
        if (Date.now() - guardadoEn > VIGENCIA_MS) {
            borrarBorrador();
            return null;
        }
        return { ...BORRADOR_VACIO, ...datos };
    } catch {
        return null;
    }
}

export function guardarBorrador(b: BorradorPedido): void {
    try {
        if (Object.values(b).every((v) => !v)) localStorage.removeItem(CLAVE);
        else localStorage.setItem(CLAVE, JSON.stringify({ ...b, guardadoEn: Date.now() }));
    } catch {
        // Sin espacio o en modo privado: el formulario funciona igual, solo que no se recupera.
    }
}

export function borrarBorrador(): void {
    try {
        localStorage.removeItem(CLAVE);
    } catch {
        // Nada que borrar.
    }
}
