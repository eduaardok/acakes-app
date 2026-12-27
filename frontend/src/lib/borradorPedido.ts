// El pedido a medio llenar se guarda en este teléfono: si la página se recarga (al volver de
// WhatsApp, por ejemplo) no hay que empezar de nuevo. Se borra al guardar y al cerrar sesión.
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import type { ProductoVinculado } from "../components/BuscadorProducto";
import { quePidioVacio, type QuePidioValor } from "./itemsPedido";
import type { DetallePago } from "./pago";

const CLAVE = "pedido-sin-guardar";
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

export interface BorradorPedido {
    cliente: ClienteResumen | null;
    producto: ProductoVinculado | null;
    pidio: QuePidioValor;
    precio: string;
    abono: string;
    pago: DetallePago | null;
    fechaEntrega: string;
    notas: string;
    /** Paso del registro en que se quedó, de 1 a 4. */
    paso: number;
}

export const BORRADOR_VACIO: BorradorPedido = {
    cliente: null,
    producto: null,
    pidio: quePidioVacio(),
    precio: "",
    abono: "",
    pago: null,
    fechaEntrega: "",
    notas: "",
    paso: 1,
};

export function leerBorrador(): BorradorPedido | null {
    try {
        const { guardadoEn, ...datos } = JSON.parse(localStorage.getItem(CLAVE) ?? "null") ?? {};
        if (typeof guardadoEn !== "number") return null;
        if (Date.now() - guardadoEn > VIGENCIA_MS) {
            borrarBorrador();
            return null;
        }
        // De la versión anterior del formulario, que solo tenía texto.
        const pidio = datos.pidio ?? (datos.descripcion ? { libre: true, descripcion: datos.descripcion, items: [] } : quePidioVacio());
        return { ...BORRADOR_VACIO, ...datos, pidio };
    } catch {
        return null;
    }
}

export function guardarBorrador(b: BorradorPedido): void {
    try {
        const { pidio, cliente, producto, precio, abono, fechaEntrega, notas } = b;
        const pidioAlgo = pidio.libre
            ? pidio.descripcion.trim() !== ""
            : pidio.items.length > 1 || pidio.items.some((i) => i.cantidad || i.detalle);
        if (!(pidioAlgo || cliente || producto || precio || abono || fechaEntrega || notas)) localStorage.removeItem(CLAVE);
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
