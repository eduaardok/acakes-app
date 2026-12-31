// Mensajes listos para enviar al cliente por WhatsApp desde el panel. Son privados
// (cliente ↔ negocio), por eso aquí sí van los precios. Se abren en WhatsApp para
// revisarlos y enviarlos a mano: nada se envía solo.
import { addDaysLocalKey, getTodayLocalKey, toLocalDateKey, type EstadoPedido } from "../hooks/usePedidosHoy";
import { UBICACION_MAPS_URL } from "../public/lib/ubicacion";
import { enlacePedidoUrl, type PedidoConEnlace } from "./enlacePedido";
import { fechaEntregaLarga, yaPasoLaHora } from "./fechaPedido";
import { aNumero, formatoDinero, saldo } from "./pago";

export interface PedidoParaMensaje extends PedidoConEnlace {
    descripcion: string;
    precio: number | string;
    abono: number | string;
    estado: EstadoPedido;
    cliente: { nombre: string; telefono: string };
}

export interface MensajePedido {
    id: "estado" | "recordar" | "listo" | "libre";
    titulo: string;
    texto: string;
}

/** Primer nombre; con trato ("Sra. María") se usa completo. */
function saludo(nombre: string): string {
    const limpio = nombre.trim();
    const primero = limpio.split(/\s+/)[0];
    return `Hola, ${primero.endsWith(".") ? limpio : primero}.`;
}

// Un solo formato: el estado del pedido en una frase, un dato por línea y un enlace al
// final: el de su pedido, que ya incluye el mapa. Sin ese enlace, va el mapa directo.
// Al cliente se le trata de usted, aquí y en su boleto; el sitio público usa "tú".
// No repite el nombre del negocio: el cliente ya lo ve en el chat. *Texto* es negrita.
function armar(p: PedidoParaMensaje, frase: string, datos: string[], conMapa: boolean): string {
    const enlace = enlacePedidoUrl(p);
    return [
        `${saludo(p.cliente.nombre)} ${frase}`,
        [p.descripcion.trim(), ...datos].join("\n"),
        ...(enlace ? [`Ver su pedido: ${enlace}`] : conMapa && UBICACION_MAPS_URL ? [`Cómo llegar: ${UBICACION_MAPS_URL}`] : []),
    ].join("\n\n");
}

function lineaPago(p: PedidoParaMensaje): string {
    const falta = saldo(p.precio, p.abono);
    if (falta === 0) return `Total: ${formatoDinero(p.precio)} (pagado)`;
    if (aNumero(p.abono) <= 0) return `Total: ${formatoDinero(p.precio)}`;
    return `Saldo: *${formatoDinero(falta)}* de ${formatoDinero(p.precio)}`;
}

function mensajeListo(p: PedidoParaMensaje, frase = "Su pedido ya está *listo para retirar*."): string {
    // Si la hora acordada ya pasó, repetirla confunde.
    const aTiempo = !yaPasoLaHora(p.fechaEntrega);
    return armar(
        p,
        frase,
        [...(aTiempo ? [`Retiro: *${fechaEntregaLarga(p.fechaEntrega)}*`] : []), lineaPago(p)],
        true
    );
}

/** Cómo va el pedido y qué falta pagar. "En proceso" es interno: el cliente lo ve confirmado. */
export function mensajeEstado(p: PedidoParaMensaje): string {
    // Pasada la hora dice lo mismo que el boleto.
    const atrasado = yaPasoLaHora(p.fechaEntrega);
    if (p.estado === "LISTO") return atrasado ? mensajeListo(p, "Su pedido está *pendiente de retirar*.") : mensajeListo(p);
    if (p.estado === "ENTREGADO") {
        const falta = saldo(p.precio, p.abono);
        const pago = falta > 0 ? `Saldo pendiente: *${formatoDinero(falta)}*` : lineaPago(p);
        return armar(p, "Su pedido ya fue *entregado*.", [pago], false);
    }
    return armar(
        p,
        atrasado ? "Su pedido está *pendiente*." : "Su pedido está *confirmado*.",
        [`${atrasado ? "Fecha acordada" : "Retiro"}: *${fechaEntregaLarga(p.fechaEntrega)}*`, lineaPago(p)],
        true
    );
}

/** "hoy" o "mañana" si el retiro está cerca; antes o después no hay nada que recordar. */
function cuandoRetira(iso: string): string | null {
    if (yaPasoLaHora(iso)) return null;
    const dia = toLocalDateKey(new Date(iso));
    const hoy = getTodayLocalKey();
    return dia === hoy ? "hoy" : dia === addDaysLocalKey(hoy, 1) ? "mañana" : null;
}

function mensajeRecordar(p: PedidoParaMensaje, cuando: string): string {
    return armar(p, `Le recordamos que *${cuando} retira* su pedido.`, [`Retiro: *${fechaEntregaLarga(p.fechaEntrega)}*`, lineaPago(p)], true);
}

/** Solo los mensajes que tienen sentido según el estado y el pago del pedido. */
export function mensajesDisponibles(p: PedidoParaMensaje): MensajePedido[] {
    const enCurso = p.estado === "CONFIRMADO" || p.estado === "EN_PROCESO";
    const entregadoConDeuda = p.estado === "ENTREGADO" && saldo(p.precio, p.abono) > 0;
    const lista: MensajePedido[] = [];
    if (enCurso || p.estado === "LISTO" || entregadoConDeuda) {
        lista.push({ id: "estado", titulo: "Cómo va", texto: mensajeEstado(p) });
    }
    const cuando = enCurso || p.estado === "LISTO" ? cuandoRetira(p.fechaEntrega) : null;
    if (cuando) lista.push({ id: "recordar", titulo: "Recordar retiro", texto: mensajeRecordar(p, cuando) });
    if (enCurso) lista.push({ id: "listo", titulo: "Ya está listo", texto: mensajeListo(p) });
    lista.push({ id: "libre", titulo: "Escribir otro mensaje", texto: "" });
    return lista;
}
