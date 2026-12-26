import { useState } from "react";
import { Link } from "react-router-dom";
import { mensajesDisponibles, type MensajePedido, type PedidoParaMensaje } from "../lib/mensajesPedido";
import { whatsappClienteUrl } from "../lib/telefono";

interface Props {
    pedido: PedidoParaMensaje & { cliente: { id: string } };
    /** Se tocó un mensaje. WhatsApp se abre aparte: no garantiza que se haya enviado. */
    alEscribir?: (mensaje: MensajePedido["id"]) => void;
}

/** Botón "Escribir por WhatsApp" con los mensajes listos que aplican al pedido. */
export function WhatsAppPedido({ pedido, alEscribir }: Props) {
    const [abierto, setAbierto] = useState(false);

    if (!whatsappClienteUrl(pedido.cliente.telefono)) {
        return (
            <p className="text-base text-amber-800">
                El teléfono no es válido para WhatsApp.{" "}
                <Link to={`/panel/clientes/${pedido.cliente.id}`} className="font-semibold underline">
                    Corregirlo
                </Link>
            </p>
        );
    }

    return (
        <div>
            <button
                type="button"
                onClick={() => setAbierto((v) => !v)}
                aria-expanded={abierto}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-[0.97] active:duration-100"
            >
                <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                Escribir por WhatsApp
            </button>
            {abierto && (
                <ul className="mt-2 divide-y divide-gray-100 rounded-xl bg-white ring-1 ring-black/10">
                    {mensajesDisponibles(pedido).map((m) => (
                        <li key={m.id}>
                            <a
                                href={whatsappClienteUrl(pedido.cliente.telefono, m.texto)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                    setAbierto(false);
                                    alEscribir?.(m.id);
                                }}
                                className="flex min-h-12 items-center px-4 py-3 text-base font-medium text-gray-800 active:bg-gray-50"
                            >
                                {m.titulo}
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
