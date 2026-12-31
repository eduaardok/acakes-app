import { useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "../../components/icons";
import { addDaysLocalKey, getTodayLocalKey } from "../../hooks/usePedidosHoy";
import { LIBRAS } from "../../lib/itemsPedido";
import type { TipoProducto } from "../../lib/tipoProducto";
import { fechasLlenas } from "../lib/catalogoEstatico";
import { NEGOCIO_MASAS, NEGOCIO_MASAS_NOTA } from "../../negocio";
import { registrarCotizar, soloNumero, TIPOS_IDEA, urlCotizacion, type DatosCotizacion, type ProductoCotizable } from "../lib/cotizar";
import { whatsappContactoUrl, whatsappCotizarUrl } from "../lib/whatsapp";

interface Props {
    /** Sin producto: el cliente cuenta su propia idea. */
    producto?: ProductoCotizable;
    onCerrar: () => void;
}

const BOTON =
    "flex min-h-12 items-center justify-center rounded-xl text-base font-medium text-gray-700 ring-1 ring-black/15 aria-pressed:bg-brand-purple-700 aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600";

const OPCION =
    "flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-1 text-center text-base font-medium text-gray-700 ring-1 ring-black/15 has-checked:bg-brand-purple-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600";

const CAMPO =
    "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 focus:border-pink-600/50 focus:outline-none focus:ring-2 focus:ring-pink-600/25";

/** Cupcakes: se venden en cajas de estos tamaños; las cantidades grandes van como el cliente prefiera. */
const CAJAS_CUPCAKES = ["4", "6"];
const EMPAQUES = [
    { texto: "Sin caja", enMensaje: "sin caja" },
    { texto: "En cajas", enMensaje: "en cajas" },
    { texto: "1 por caja", enMensaje: "cada uno en su caja" },
];

interface Borrador {
    datos: DatosCotizacion;
    tipoIdea: TipoProducto;
    otraCantidad: boolean;
}

const VACIO: Borrador = {
    datos: { fecha: "", cantidad: "", medida: "LIBRAS", empaque: "", masa: "", detalles: "" },
    tipoIdea: "PASTEL",
    otraCantidad: false,
};

/**
 * Lo escrito en cada cotización (0 = idea propia), por si se cierra sin querer. Vive en memoria:
 * se borra al recargar la página y no queda guardado en el teléfono.
 */
const borradores = new Map<number, Borrador>();

/** Aviso según la fecha elegida. Nunca bloquea: la última palabra la da el negocio por WhatsApp. */
function avisoFecha(fecha: string): { texto: string; alerta: boolean } {
    if (!fecha) return { texto: "Mientras antes nos escribas, mejor.", alerta: false };
    if (fechasLlenas().includes(fecha)) {
        return { texto: "Ese día ya está lleno. Prueba con otra fecha, o escríbenos por si se libera.", alerta: true };
    }
    if (fecha <= addDaysLocalKey(getTodayLocalKey(), 1)) {
        return { texto: "Es muy pronto y no siempre alcanzamos. Escríbenos y te confirmamos.", alerta: true };
    }
    return { texto: "Te confirmamos por WhatsApp si la fecha está disponible.", alerta: false };
}

/**
 * Cotización guiada: arma el mensaje de WhatsApp con lo que el negocio siempre pregunta.
 * Todo es opcional y se puede saltar. <dialog> nativo: retiene el foco y cierra con Escape.
 */
export function CotizarDialogo({ producto, onCerrar }: Props) {
    const ref = useRef<HTMLDialogElement>(null);
    const id = useId();
    const clave = producto?.id ?? 0;
    const [inicial] = useState(() => borradores.get(clave) ?? VACIO);
    const [tipoIdea, setTipoIdea] = useState(inicial.tipoIdea);
    const tipo = producto?.tipo ?? tipoIdea;
    const [datos, setDatos] = useState(inicial.datos);
    const cambiar = (cambio: Partial<DatosCotizacion>) => setDatos((d) => ({ ...d, ...cambio }));

    // Layout: al desmontar se cierra antes de salir del DOM, y así el foco vuelve a su botón.
    useLayoutEffect(() => {
        const dialogo = ref.current;
        dialogo?.showModal();
        const previo = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previo;
            dialogo?.close();
        };
    }, []);

    const [otraCantidad, setOtraCantidad] = useState(inicial.otraCantidad);
    useEffect(() => {
        // Reabrir la misma no es otra persona: se cuenta una vez por visita.
        if (!borradores.has(clave)) registrarCotizar("abrir", clave);
        borradores.set(clave, { datos, tipoIdea, otraCantidad });
    }, [clave, datos, tipoIdea, otraCantidad]);

    const noSabe = datos.medida === "PERSONAS";
    const elegirTamano = (cantidad: string, otra = false, medida: DatosCotizacion["medida"] = "LIBRAS") => {
        setOtraCantidad(otra);
        cambiar({ cantidad, medida, empaque: "" });
    };
    const aviso = avisoFecha(datos.fecha);
    const alIr = () => {
        registrarCotizar("seguir", producto?.id);
        onCerrar();
    };

    // En <body>: así no hereda el estilo del encabezado ni de donde esté el botón.
    return createPortal(
        <dialog
            ref={ref}
            aria-labelledby={`${id}-titulo`}
            onCancel={(e) => {
                e.preventDefault();
                onCerrar();
            }}
            // Toque en el fondo oscuro: el <dialog> recibe el clic solo fuera del panel.
            onClick={(e) => {
                if (e.target === e.currentTarget) onCerrar();
            }}
            className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-0 shadow-2xl backdrop:bg-black/50 sm:m-auto sm:max-w-md sm:rounded-3xl"
        >
            <div className="space-y-4 px-5 pt-5">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 id={`${id}-titulo`} className="text-xl font-semibold tracking-[-0.02em] text-gray-900">
                            {producto ? `Cotizar ${producto.nombre}` : "Cuéntanos tu idea"}
                        </h2>
                        <p className="mt-1 text-base text-gray-600">
                            Llena solo lo que sepas, o{" "}
                            <a
                                href={producto ? whatsappCotizarUrl(producto.nombre, producto.id) : whatsappContactoUrl()}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={alIr}
                                className="font-medium underline underline-offset-2"
                            >
                                escríbenos directo
                            </a>
                            .
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onCerrar}
                        aria-label="Cerrar"
                        className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-600 active:bg-gray-100"
                    >
                        <XIcon className="h-5 w-5" />
                    </button>
                </div>

                {!producto && (
                    <>
                        <fieldset>
                            <legend className="mb-1 text-base font-medium text-gray-800">¿Qué quieres?</legend>
                            <div className="grid grid-cols-3 gap-2">
                                {TIPOS_IDEA.map((o) => (
                                    <label key={o.tipo} className={OPCION}>
                                        <input
                                            type="radio"
                                            name={`${id}-tipo`}
                                            checked={tipoIdea === o.tipo}
                                            onChange={() => {
                                                setTipoIdea(o.tipo);
                                                // 20 personas no son 20 cupcakes.
                                                elegirTamano("");
                                            }}
                                            className="sr-only"
                                        />
                                        {o.texto}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <div>
                            <label htmlFor={`${id}-idea`} className="mb-1 block text-base font-medium text-gray-800">
                                ¿Cómo lo imaginas?
                            </label>
                            <textarea
                                id={`${id}-idea`}
                                rows={2}
                                maxLength={400}
                                value={datos.detalles}
                                onChange={(e) => cambiar({ detalles: e.target.value })}
                                placeholder="Ej: de dinosaurios, verde, con un nombre y un 5"
                                className={`${CAMPO} resize-none`}
                            />
                            <p className="mt-1 text-sm text-gray-600">
                                ¿Tienes una foto? Envíala en el chat.
                            </p>
                        </div>
                    </>
                )}

                <div>
                    <label htmlFor={`${id}-fecha`} className="mb-1 block text-base font-medium text-gray-800">
                        ¿Para cuándo?
                    </label>
                    <input
                        id={`${id}-fecha`}
                        type="date"
                        min={getTodayLocalKey()}
                        value={datos.fecha}
                        onChange={(e) => cambiar({ fecha: e.target.value })}
                        aria-describedby={`${id}-aviso`}
                        className={CAMPO}
                    />
                    <p
                        id={`${id}-aviso`}
                        aria-live="polite"
                        className={`mt-1 text-sm ${aviso.alerta ? "font-medium text-amber-800" : "text-gray-600"}`}
                    >
                        {aviso.texto}
                    </p>
                </div>

                {tipo === "PASTEL" ? (
                    <fieldset>
                        <legend className="mb-1 text-base font-medium text-gray-800">¿De qué tamaño?</legend>
                        {/* Tocar la opción elegida la quita: todo es opcional. */}
                        <div className="grid grid-cols-3 gap-2">
                            {LIBRAS.map((l) => {
                                const elegida = !otraCantidad && !noSabe && datos.cantidad === l.valor;
                                return (
                                    <button
                                        key={l.valor}
                                        type="button"
                                        aria-label={l.nombre}
                                        aria-pressed={elegida}
                                        onClick={() => elegirTamano(elegida ? "" : l.valor)}
                                        className={BOTON}
                                    >
                                        {l.texto} {Number(l.valor) > 1 ? "libras" : "libra"}
                                    </button>
                                );
                            })}
                            <button type="button" aria-pressed={otraCantidad} onClick={() => elegirTamano("", !otraCantidad)} className={BOTON}>
                                Más
                            </button>
                            <button
                                type="button"
                                aria-pressed={noSabe}
                                onClick={() => elegirTamano("", false, noSabe ? "LIBRAS" : "PERSONAS")}
                                className={BOTON}
                            >
                                No sé
                            </button>
                        </div>
                        {(otraCantidad || noSabe) && (
                            <label className="mt-2 flex items-center gap-3 text-base text-gray-700">
                                {noSabe ? "¿Para cuántas personas?" : "¿Cuántas libras?"}
                                <input
                                    type="text"
                                    inputMode={noSabe ? "numeric" : "decimal"}
                                    value={datos.cantidad}
                                    onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value, !noSabe) })}
                                    placeholder={noSabe ? "Ej: 20" : "Ej: 3"}
                                    className={`${CAMPO} min-w-0 flex-1`}
                                />
                            </label>
                        )}
                    </fieldset>
                ) : tipo === "CUPCAKE" ? (
                    <fieldset>
                        <legend className="mb-1 text-base font-medium text-gray-800">¿Cuántos cupcakes?</legend>
                        <div className="grid grid-cols-3 gap-2">
                            {CAJAS_CUPCAKES.map((n) => {
                                const elegida = !otraCantidad && datos.cantidad === n;
                                return (
                                    <button
                                        key={n}
                                        type="button"
                                        aria-pressed={elegida}
                                        onClick={() => {
                                            elegirTamano(elegida ? "" : n);
                                            cambiar({ empaque: elegida ? "" : "en una caja" });
                                        }}
                                        className={BOTON}
                                    >
                                        Caja de {n}
                                    </button>
                                );
                            })}
                            <button type="button" aria-pressed={otraCantidad} onClick={() => elegirTamano("", !otraCantidad)} className={BOTON}>
                                Otra
                            </button>
                        </div>
                        {otraCantidad && (
                            <>
                                <label className="mt-2 flex items-center gap-3 text-base text-gray-700">
                                    ¿Cuántos?
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={datos.cantidad}
                                        onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value) })}
                                        placeholder="Ej: 20"
                                        className={`${CAMPO} min-w-0 flex-1`}
                                    />
                                </label>
                                <div role="group" aria-label="Cómo van" className="mt-2 grid grid-cols-3 gap-2">
                                    {EMPAQUES.map((e) => (
                                        <button
                                            key={e.enMensaje}
                                            type="button"
                                            aria-pressed={datos.empaque === e.enMensaje}
                                            onClick={() => cambiar({ empaque: datos.empaque === e.enMensaje ? "" : e.enMensaje })}
                                            className={BOTON}
                                        >
                                            {e.texto}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </fieldset>
                ) : (
                    <div>
                        <label htmlFor={`${id}-cantidad`} className="mb-1 block text-base font-medium text-gray-800">
                            ¿Cuántos quieres?
                        </label>
                        <input
                            id={`${id}-cantidad`}
                            type="text"
                            inputMode="numeric"
                            value={datos.cantidad}
                            onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value) })}
                            placeholder="Ej: 10"
                            className={CAMPO}
                        />
                    </div>
                )}

                {tipo !== "OTRO" && NEGOCIO_MASAS.length > 0 && (
                    <fieldset>
                        <legend className="mb-1 text-base font-medium text-gray-800">Sabor de la masa</legend>
                        <div className="grid grid-cols-3 gap-2">
                            {NEGOCIO_MASAS.map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    aria-pressed={datos.masa === m}
                                    onClick={() => cambiar({ masa: datos.masa === m ? "" : m })}
                                    className={BOTON}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1 text-sm text-gray-600">
                            Si no eliges, va {NEGOCIO_MASAS[0].toLowerCase()}. {NEGOCIO_MASAS_NOTA}
                        </p>
                    </fieldset>
                )}

                {producto && (
                    <div>
                        <label htmlFor={`${id}-detalles`} className="mb-1 block text-base font-medium text-gray-800">
                            ¿Algo más?
                        </label>
                        <textarea
                            id={`${id}-detalles`}
                            rows={2}
                            maxLength={400}
                            value={datos.detalles}
                            onChange={(e) => cambiar({ detalles: e.target.value })}
                            placeholder="Nombre, edad, colores… Las fotos, en el chat."
                            className={`${CAMPO} resize-none`}
                        />
                        
                    </div>
                )}

                {/* Siempre a la vista: se puede enviar en cualquier momento. */}
                <div className="sticky bottom-0 -mx-5 border-t border-black/5 bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    <a
                        href={urlCotizacion(producto ?? null, tipo, datos)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={alIr}
                        className="flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-[0.97] active:duration-100"
                    >
                        <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                        Continuar en WhatsApp
                    </a>
                </div>
            </div>
        </dialog>,
        document.body
    );
}
