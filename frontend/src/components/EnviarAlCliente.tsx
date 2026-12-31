import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { enlacePedidoUrl } from "../lib/enlacePedido";
import { mensajesDisponibles, type MensajePedido, type PedidoParaMensaje } from "../lib/mensajesPedido";
import { whatsappClienteUrl } from "../lib/telefono";
import { Dialogo } from "./Dialogo";

interface Props {
    pedido: PedidoParaMensaje & { cliente: { id: string } };
    /** Se abrió WhatsApp con un mensaje. No garantiza que se haya enviado. */
    alEnviar: (mensaje: MensajePedido["id"]) => void;
}

const BOTON =
    "flex min-h-13 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] active:duration-100";

/** El mensaje como se verá en el chat: *texto* es negrita en WhatsApp. */
function VistaPrevia({ texto }: { texto: string }) {
    return (
        <p className="whitespace-pre-line break-words rounded-2xl rounded-tr-md bg-emerald-50 p-4 text-base text-gray-900 ring-1 ring-emerald-600/15">
            {texto.split(/\*([^*\n]+)\*/).map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t))}
        </p>
    );
}

/** Un solo botón para avisarle al cliente: muestra qué recibirá y abre WhatsApp. */
export function EnviarAlCliente({ pedido, alEnviar }: Props) {
    const nombre = useId();
    const [abierto, setAbierto] = useState(false);
    const mensajes = mensajesDisponibles(pedido).filter((m) => m.id !== "libre");
    const [elegido, setElegido] = useState<MensajePedido["id"]>("estado");
    const mensaje = mensajes.find((m) => m.id === elegido) ?? mensajes[0];
    const boleto = enlacePedidoUrl(pedido);
    const chat = whatsappClienteUrl(pedido.cliente.telefono);

    if (!chat) {
        return (
            <p className="text-base text-amber-800">
                El teléfono no es válido para WhatsApp.{" "}
                <Link to={`/panel/clientes/${pedido.cliente.id}`} className="font-semibold underline">
                    Corregirlo
                </Link>
            </p>
        );
    }

    const icono = <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />;

    // Sin nada que avisar (borrador, cancelado o ya pagado y entregado) va directo al chat.
    if (!mensaje) {
        return (
            <a href={chat} target="_blank" rel="noopener noreferrer" className={`${BOTON} bg-white text-emerald-800 ring-1 ring-emerald-700/40`}>
                Escribir por WhatsApp
            </a>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setElegido("estado");
                    setAbierto(true);
                }}
                className={`${BOTON} bg-white text-emerald-800 ring-1 ring-emerald-700/40 active:bg-emerald-50`}
            >
                Enviar al cliente
            </button>
            {abierto && (
                <Dialogo titulo="Enviar al cliente" onCerrar={() => setAbierto(false)}>
                    {mensajes.length > 1 && (
                        <fieldset>
                            <legend className="sr-only">Qué avisar</legend>
                            <div className={`grid gap-1 rounded-xl bg-gray-100 p-1 ${mensajes.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
                                {mensajes.map((m) => (
                                    <label
                                        key={m.id}
                                        className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-1 py-1.5 text-center text-base leading-tight font-medium text-gray-600 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-pink-600"
                                    >
                                        <input
                                            type="radio"
                                            name={nombre}
                                            checked={mensaje.id === m.id}
                                            onChange={() => setElegido(m.id)}
                                            className="sr-only"
                                        />
                                        {m.titulo}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    )}
                    <VistaPrevia texto={mensaje.texto} />
                    <a
                        href={whatsappClienteUrl(pedido.cliente.telefono, mensaje.texto)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                            setAbierto(false);
                            alEnviar(mensaje.id);
                        }}
                        className={`${BOTON} bg-emerald-700 text-white hover:bg-emerald-800`}
                    >
                        {icono}
                        Abrir WhatsApp
                    </a>
                    {boleto && (
                        <a
                            href={boleto}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-11 items-center justify-center text-base font-medium text-gray-600 underline underline-offset-2"
                        >
                            Ver el boleto que recibe
                        </a>
                    )}
                </Dialogo>
            )}
        </>
    );
}
