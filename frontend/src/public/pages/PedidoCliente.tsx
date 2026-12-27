import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckIcon } from "../../components/icons";
import { Skeleton } from "../../components/Skeleton";
import { usePageTitle } from "../../hooks/usePageTitle";
import { fechaEntregaLarga, yaPasoLaHora } from "../../lib/fechaPedido";
import { enUnaLinea } from "../../lib/itemsPedido";
import { urlVariante } from "../../lib/imagen";
import { aNumero, formatoDinero, saldo } from "../../lib/pago";
import { NEGOCIO_RESENAS_URL } from "../../negocio";
import { VerLugar } from "../components/VerLugar";
import { PublicLayout } from "../components/PublicLayout";
import { publicApi } from "../lib/publicApi";
import { UBICACION_MAPS_URL, UBICACION_TEXTO } from "../lib/ubicacion";
import { whatsappPedidoUrl } from "../lib/whatsapp";

type Estado = "CONFIRMADO" | "LISTO" | "ENTREGADO" | "CANCELADO" | "NO_RETIRADO";

interface PedidoPublico {
    estado: Estado;
    cliente: string;
    /** Ids de las fotos del lugar. Falta si el servidor es anterior a esta función. */
    fotosLugar?: number[];
    /** null si se canceló o no se retiró: solo se dice el estado. */
    detalle: {
        descripcion: string;
        fechaEntrega: string;
        zonaHoraria: string;
        precio: number | string;
        abono: number | string;
        foto: string | null;
        producto: string | null;
    } | null;
}

const FRASE: Record<Estado, string> = {
    CONFIRMADO: "Tu pedido está confirmado",
    LISTO: "Tu pedido está listo para retirar",
    ENTREGADO: "Tu pedido fue entregado",
    CANCELADO: "Este pedido fue cancelado",
    NO_RETIRADO: "Este pedido no se retiró",
};

/** Pasó la hora de retiro y sigue sin entregarse. No es un reproche: a veces solo falta marcarlo. */
const FRASE_ATRASADO: Partial<Record<Estado, string>> = {
    CONFIRMADO: "Tu pedido está pendiente",
    LISTO: "Tu pedido está pendiente de retirar",
};

const PASOS = [
    { estado: "CONFIRMADO", texto: "Confirmado" },
    { estado: "LISTO", texto: "Listo" },
    { estado: "ENTREGADO", texto: "Entregado" },
] as const;

const TARJETA = "rounded-2xl bg-white p-5 ring-1 ring-black/5";
const ROTULO = "text-sm font-medium text-gray-600";

function Avance({ estado }: { estado: Estado }) {
    const actual = PASOS.findIndex((p) => p.estado === estado);
    return (
        <ol className="mt-6 grid grid-cols-3">
            {PASOS.map((p, i) => {
                const hecho = i <= actual;
                return (
                    <li key={p.estado} aria-current={i === actual ? "step" : undefined} className="relative text-center">
                        {i > 0 && (
                            <span
                                aria-hidden="true"
                                className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${hecho ? "bg-brand-purple-700" : "bg-gray-200"}`}
                            />
                        )}
                        <span
                            aria-hidden="true"
                            className={`relative z-10 mx-auto flex h-8 w-8 items-center justify-center rounded-full ${
                                hecho ? "bg-brand-purple-700 text-white" : "bg-white ring-2 ring-inset ring-gray-200"
                            }`}
                        >
                            {hecho && <CheckIcon className="h-4 w-4" />}
                        </span>
                        <span className={`mt-2 block text-sm ${i === actual ? "font-semibold text-gray-900" : "text-gray-600"}`}>
                            {p.texto}
                            {hecho && <span className="sr-only"> (hecho)</span>}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

function BotonWhatsApp({ descripcion }: { descripcion?: string }) {
    return (
        <a
            href={whatsappPedidoUrl(descripcion && enUnaLinea(descripcion))}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-[0.97] active:duration-100"
        >
            <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
            Escribir por WhatsApp
        </a>
    );
}

/** Lo que ve el cliente al abrir el enlace privado de su pedido (/pedido/<codigo>). */
export default function PedidoCliente() {
    const { codigo } = useParams<{ codigo: string }>();
    usePageTitle("Tu pedido");
    const [pedido, setPedido] = useState<PedidoPublico | null>(null);
    const [error, setError] = useState<"no-existe" | "conexion" | null>(null);

    const cargar = useCallback(
        () =>
            publicApi.get<PedidoPublico>(`/pedido/${encodeURIComponent(codigo ?? "")}`).then(
                (p) => {
                    setPedido(p);
                    setError(null);
                },
                (err: { status?: number }) => {
                    const noExiste = err.status === 404;
                    if (noExiste) setPedido(null);
                    setError(noExiste ? "no-existe" : "conexion");
                }
            ),
        [codigo]
    );

    useEffect(() => {
        void cargar();
        // La pestaña suele quedar abierta en el celular: al volver, se pone al día.
        const alVolver = () => {
            if (document.visibilityState === "visible") void cargar();
        };
        document.addEventListener("visibilitychange", alVolver);
        return () => document.removeEventListener("visibilitychange", alVolver);
    }, [cargar]);

    // El código es una llave: que los buscadores no guarden la página si encuentran el enlace.
    useEffect(() => {
        const meta = document.createElement("meta");
        meta.name = "robots";
        meta.content = "noindex";
        document.head.append(meta);
        return () => meta.remove();
    }, []);

    if (!pedido) {
        return (
            <PublicLayout>
                <div className="mx-auto max-w-lg px-4 py-10">
                    {error === null && (
                        <div className="space-y-4" role="status" aria-label="Cargando tu pedido">
                            <Skeleton className="h-8 w-3/4" />
                            <Skeleton className="h-16 w-full" />
                            <Skeleton className="h-40 w-full" />
                        </div>
                    )}
                    {error === "no-existe" && (
                        <div className="space-y-6 text-center">
                            <div>
                                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900">
                                    Este enlace ya no está disponible
                                </h1>
                                <p className="mt-2 text-base text-gray-600">Si tienes un pedido pendiente, escríbenos.</p>
                            </div>
                            <BotonWhatsApp />
                        </div>
                    )}
                    {error === "conexion" && (
                        <div className="text-center" role="alert">
                            <p className="text-base text-gray-700">No pudimos cargar tu pedido. Revisa tu conexión.</p>
                            <button
                                type="button"
                                onClick={() => {
                                    setError(null);
                                    void cargar();
                                }}
                                className="mt-2 min-h-11 text-base font-semibold text-pink-700 underline underline-offset-2"
                            >
                                Reintentar
                            </button>
                        </div>
                    )}
                </div>
            </PublicLayout>
        );
    }

    const { estado, cliente, detalle } = pedido;
    const pasoLaHora = detalle !== null && yaPasoLaHora(detalle.fechaEntrega);
    const frase = (pasoLaHora && FRASE_ATRASADO[estado]) || FRASE[estado];
    const falta = detalle ? saldo(detalle.precio, detalle.abono) : 0;

    return (
        <PublicLayout>
            <div className="mx-auto max-w-lg space-y-4 px-4 pb-12 pt-10">
                <div className="pb-2">
                    <p className="text-base text-gray-600">Hola, {cliente}</p>
                    <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-[-0.02em] text-gray-900">{frase}</h1>
                    {detalle && <Avance estado={estado} />}
                </div>

                {detalle && (
                    <>
                        {estado === "ENTREGADO" && NEGOCIO_RESENAS_URL && (
                            <div className="rounded-2xl bg-brand-purple-700 p-5 text-white">
                                <h2 className="text-xl font-semibold">¿Qué te pareció?</h2>
                                <p className="mt-1 text-base">Tu opinión ayuda a otras personas a conocernos.</p>
                                <a
                                    href={NEGOCIO_RESENAS_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-white px-5 text-base font-semibold text-brand-purple-700 transition-transform duration-150 ease-out active:scale-[0.97] active:duration-100"
                                >
                                    Opinar en Google
                                </a>
                            </div>
                        )}

                        <section className={TARJETA}>
                            <h2 className={ROTULO}>Tu pedido</h2>
                            <div className="mt-2 flex items-start gap-4">
                                {detalle.foto && (
                                    <img
                                        src={urlVariante(detalle.foto, 400)}
                                        alt={detalle.producto ?? ""}
                                        className="h-24 w-20 shrink-0 rounded-xl object-cover"
                                    />
                                )}
                                <p className="min-w-0 whitespace-pre-line break-words text-lg text-gray-900">{detalle.descripcion}</p>
                            </div>
                        </section>

                        {estado !== "ENTREGADO" && (
                            <section className={TARJETA}>
                                <h2 className={ROTULO}>{pasoLaHora ? "Fecha acordada" : "Cuándo retirarlo"}</h2>
                                <p className="mt-1 text-lg font-semibold text-gray-900 first-letter:uppercase">
                                    {/* Sin partir "2:30 p. m." al final de la línea. */}
                                    {fechaEntregaLarga(detalle.fechaEntrega, detalle.zonaHoraria).replace(/\s([ap])\.\s?m\./, "\u00a0$1.\u00a0m.")}
                                </p>
                                <p className="text-base text-gray-600">{UBICACION_TEXTO}</p>
                                {UBICACION_MAPS_URL && (
                                    <a
                                        href={UBICACION_MAPS_URL}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="-mb-2 inline-flex min-h-11 items-center text-base font-semibold text-brand-purple-700 underline underline-offset-2"
                                    >
                                        Cómo llegar
                                    </a>
                                )}
                                <VerLugar codigo={codigo ?? ""} fotos={pedido.fotosLugar ?? []} />
                            </section>
                        )}

                        <section className={TARJETA}>
                            <h2 className={ROTULO}>Pago</h2>
                            <dl className="mt-2 space-y-1 text-base text-gray-700 tabular-nums">
                                <div className="flex justify-between">
                                    <dt>Total</dt>
                                    <dd>{formatoDinero(detalle.precio)}</dd>
                                </div>
                                {falta > 0 && aNumero(detalle.abono) > 0 && (
                                    <div className="flex justify-between">
                                        <dt>Abono</dt>
                                        <dd>{formatoDinero(detalle.abono)}</dd>
                                    </div>
                                )}
                                <div className="flex justify-between pt-1 text-lg font-semibold text-gray-900">
                                    <dt>{falta > 0 ? "Saldo" : "Pagado"}</dt>
                                    <dd>{falta > 0 ? formatoDinero(falta) : <CheckIcon className="h-6 w-6 text-emerald-700" />}</dd>
                                </div>
                            </dl>
                        </section>
                    </>
                )}

                <div className="pt-2">
                    <BotonWhatsApp descripcion={detalle?.descripcion} />
                    {detalle && (
                        <p className="mt-4 text-center text-sm text-gray-600">
                            Quien tenga este enlace puede ver tu pedido. Compártelo solo con quien vaya a retirarlo.
                        </p>
                    )}
                </div>
            </div>
        </PublicLayout>
    );
}
