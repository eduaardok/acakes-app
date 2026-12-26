// Mensajes listos para enviar al cliente por WhatsApp desde el panel. Son privados
// (cliente ↔ negocio), por eso aquí sí van los precios. Se abren en WhatsApp para
// revisarlos y enviarlos a mano: nada se envía solo.
import type { EstadoPedido } from "../hooks/usePedidosHoy";
import { UBICACION_MAPS_URL } from "../public/lib/ubicacion";
import { fechaEntregaLarga } from "./fechaPedido";
import { aNumero, formatoDinero, saldo } from "./pago";

export interface PedidoParaMensaje {
    descripcion: string;
    precio: number | string;
    abono: number | string;
    fechaEntrega: string;
    estado: EstadoPedido;
    cliente: { nombre: string; telefono: string };
}

export interface MensajePedido {
    id: "confirmado" | "listo" | "saldo" | "libre";
    titulo: string;
    texto: string;
}

/** Primer nombre; con trato ("Sra. María") se usa completo. */
function saludo(nombre: string): string {
    const limpio = nombre.trim();
    const primero = limpio.split(/\s+/)[0];
    return `Hola, ${primero.endsWith(".") ? limpio : primero}.`;
}

// Todos se arman igual: una frase que dice lo importante, un dato por línea y el mapa al final.
// No repiten el nombre del negocio: el cliente ya lo ve en el chat. *Texto* es negrita.
const armar = (...bloques: string[][]): string =>
    bloques
        .filter((b) => b.length > 0)
        .map((b) => b.join("\n"))
        .join("\n\n");

const comoLlegar = (): string[] => (UBICACION_MAPS_URL ? [`Cómo llegar: ${UBICACION_MAPS_URL}`] : []);

function lineasPago(p: PedidoParaMensaje): string[] {
    const falta = saldo(p.precio, p.abono);
    if (falta === 0) return [`Total: ${formatoDinero(p.precio)} (pagado)`];
    if (aNumero(p.abono) <= 0) return [`Total: ${formatoDinero(p.precio)}`];
    return [`Abono: ${formatoDinero(p.abono)} de ${formatoDinero(p.precio)}`, `Saldo: *${formatoDinero(falta)}*`];
}

export function mensajeConfirmado(p: PedidoParaMensaje): string {
    return armar(
        [`${saludo(p.cliente.nombre)} Tu pedido está *confirmado*.`],
        [p.descripcion.trim(), `Retiro: *${fechaEntregaLarga(p.fechaEntrega)}*`, ...lineasPago(p)],
        comoLlegar()
    );
}

function mensajeListo(p: PedidoParaMensaje): string {
    const falta = saldo(p.precio, p.abono);
    return armar(
        [`${saludo(p.cliente.nombre)} Tu pedido ya está *listo para retirar*.`],
        [
            p.descripcion.trim(),
            // Si la hora acordada ya pasó, repetirla confunde.
            ...(new Date(p.fechaEntrega).getTime() > Date.now() ? [`Retiro: ${fechaEntregaLarga(p.fechaEntrega)}`] : []),
            ...(falta > 0 ? [`Saldo: *${formatoDinero(falta)}*`] : []),
        ],
        comoLlegar()
    );
}

export function mensajeSaldo(p: PedidoParaMensaje): string {
    const cuando = p.estado === "ENTREGADO" ? "Entregado" : "Retiro";
    return armar(
        [`${saludo(p.cliente.nombre)} Queda un saldo de *${formatoDinero(saldo(p.precio, p.abono))}* de tu pedido.`],
        [p.descripcion.trim(), `${cuando}: ${fechaEntregaLarga(p.fechaEntrega)}`],
        ["¿Cuándo te queda bien pagarlo? Gracias."]
    );
}

/** Solo los mensajes que tienen sentido según el estado y el pago del pedido. */
export function mensajesDisponibles(p: PedidoParaMensaje): MensajePedido[] {
    const enCurso = p.estado === "CONFIRMADO" || p.estado === "EN_PROCESO";
    const debe = saldo(p.precio, p.abono) > 0;
    const lista: MensajePedido[] = [];
    if (enCurso) lista.push({ id: "confirmado", titulo: "Pedido confirmado", texto: mensajeConfirmado(p) });
    if (enCurso || p.estado === "LISTO") lista.push({ id: "listo", titulo: "Ya está listo", texto: mensajeListo(p) });
    if (debe && (enCurso || p.estado === "LISTO" || p.estado === "ENTREGADO")) {
        lista.push({ id: "saldo", titulo: "Recordar el saldo", texto: mensajeSaldo(p) });
    }
    lista.push({ id: "libre", titulo: "Escribir otro mensaje", texto: "" });
    return lista;
}
