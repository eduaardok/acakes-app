// Mensajes listos para enviar al cliente por WhatsApp desde el panel. Son privados
// (cliente ↔ negocio), por eso aquí sí van los precios. Se abren en WhatsApp para
// revisarlos y enviarlos a mano: nada se envía solo.
import type { EstadoPedido } from "../hooks/usePedidosHoy";
import { NEGOCIO_NOMBRE } from "../negocio";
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

export function mensajeConfirmado(p: PedidoParaMensaje): string {
    const falta = saldo(p.precio, p.abono);
    const pago =
        falta === 0
            ? [`Total: ${formatoDinero(p.precio)} (pagado)`]
            : [
                  `Total: ${formatoDinero(p.precio)}`,
                  ...(aNumero(p.abono) > 0 ? [`Abono: ${formatoDinero(p.abono)}`] : []),
                  `Saldo: ${formatoDinero(falta)}`,
              ];
    return [
        `${saludo(p.cliente.nombre)} Tu pedido en ${NEGOCIO_NOMBRE} está confirmado:`,
        "",
        p.descripcion,
        `Retiro: ${fechaEntregaLarga(p.fechaEntrega)}`,
        ...pago,
        ...(UBICACION_MAPS_URL ? ["", `Cómo llegar: ${UBICACION_MAPS_URL}`] : []),
    ].join("\n");
}

function mensajeListo(p: PedidoParaMensaje): string {
    const falta = saldo(p.precio, p.abono);
    return [
        `${saludo(p.cliente.nombre)} Tu pedido de ${NEGOCIO_NOMBRE} ya está listo: ${p.descripcion}.`,
        // Si la hora acordada ya pasó, repetirla confunde.
        ...(new Date(p.fechaEntrega).getTime() > Date.now() ? [`Retiro: ${fechaEntregaLarga(p.fechaEntrega)}`] : []),
        ...(falta > 0 ? [`Saldo por pagar: ${formatoDinero(falta)}`] : []),
        ...(UBICACION_MAPS_URL ? ["", `Cómo llegar: ${UBICACION_MAPS_URL}`] : []),
    ].join("\n");
}

export function mensajeSaldo(p: PedidoParaMensaje): string {
    const falta = formatoDinero(saldo(p.precio, p.abono));
    const cuando = p.estado === "ENTREGADO" ? "entregado el" : "para el";
    return [
        `${saludo(p.cliente.nombre)} Te escribo de ${NEGOCIO_NOMBRE} para recordarte el saldo de ${falta} de tu pedido (${p.descripcion}, ${cuando} ${fechaEntregaLarga(p.fechaEntrega)}).`,
        "",
        "¿Cuándo te queda bien pagarlo? Gracias.",
    ].join("\n");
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
