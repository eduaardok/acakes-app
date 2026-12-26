import { useLayoutEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "../../components/icons";
import { addDaysLocalKey, getTodayLocalKey } from "../../hooks/usePedidosHoy";
import type { TipoProducto } from "../../lib/tipoProducto";
import { fechasLlenas } from "../lib/catalogoEstatico";
import { NEGOCIO_MASAS, NEGOCIO_MASAS_NOTA } from "../../negocio";
import { registrarCotizar, soloNumero, TIPOS_IDEA, urlCotizacion, type DatosCotizacion, type MedidaPastel, type ProductoCotizable } from "../lib/cotizar";
import { whatsappContactoUrl, whatsappCotizarUrl } from "../lib/whatsapp";

interface Props {
    /** Sin producto: el cliente cuenta su propia idea. */
    producto?: ProductoCotizable;
    onCerrar: () => void;
}

const MEDIDAS: { medida: MedidaPastel; texto: string }[] = [
    { medida: "LIBRAS", texto: "Por libras" },
    { medida: "PERSONAS", texto: "Por personas" },
];

/** Los tamaños más pedidos; para el resto está "Otro". */
const LIBRAS = [
    { valor: "0.5", texto: "½", nombre: "Media libra" },
    { valor: "1", texto: "1", nombre: "1 libra" },
    { valor: "1.5", texto: "1½", nombre: "1 libra y media" },
    { valor: "2", texto: "2", nombre: "2 libras" },
];

const BOTON =
    "flex min-h-12 items-center justify-center rounded-xl text-base font-medium text-gray-700 ring-1 ring-black/15 aria-pressed:bg-brand-purple-700 aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600";

/** Cambia cómo se mide, no es una respuesta: por eso va más discreta que las opciones. */
const PESTANA =
    "flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-base font-medium text-gray-600 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-pink-600";

const OPCION =
    "flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-1 text-center text-base font-medium text-gray-700 ring-1 ring-black/15 has-checked:bg-brand-purple-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600";

const CAMPO =
    "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 focus:border-pink-600/50 focus:outline-none focus:ring-2 focus:ring-pink-600/25";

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
    const [tipoIdea, setTipoIdea] = useState<TipoProducto>("PASTEL");
    const tipo = producto?.tipo ?? tipoIdea;
    const [datos, setDatos] = useState<DatosCotizacion>({ fecha: "", cantidad: "", medida: "LIBRAS", masa: NEGOCIO_MASAS[0] ?? "", detalles: "" });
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

    const [otraLibra, setOtraLibra] = useState(false);
    const porLibras = datos.medida === "LIBRAS";
    const aviso = avisoFecha(datos.fecha);
    const alIr = () => {
        registrarCotizar(producto?.id);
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
            <div className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 id={`${id}-titulo`} className="text-xl font-semibold tracking-[-0.02em] text-gray-900">
                            {producto ? `Cotizar ${producto.nombre}` : "Cuéntanos tu idea"}
                        </h2>
                        <p className="mt-1 text-base text-gray-600">Todo es opcional: llena lo que sepas y lo demás lo vemos por WhatsApp.</p>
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
                                                setOtraLibra(false);
                                                cambiar({ cantidad: "" });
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
                                rows={3}
                                maxLength={400}
                                value={datos.detalles}
                                onChange={(e) => cambiar({ detalles: e.target.value })}
                                placeholder="Ej: de dinosaurios, verde, con el nombre Mateo y un 5"
                                className={`${CAMPO} resize-none`}
                            />
                            <p className="mt-1 text-base text-gray-600">
                                Si tienes una foto de referencia, envíala en el chat después de este mensaje.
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
                        className={`mt-1 min-h-10 text-sm ${aviso.alerta ? "font-medium text-amber-800" : "text-gray-600"}`}
                    >
                        {aviso.texto}
                    </p>
                </div>

                {tipo === "PASTEL" ? (
                    <fieldset>
                        <legend className="mb-1 text-base font-medium text-gray-800">¿De qué tamaño?</legend>
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
                            {MEDIDAS.map((m) => (
                                <label key={m.medida} className={PESTANA}>
                                    <input
                                        type="radio"
                                        name={`${id}-medida`}
                                        checked={datos.medida === m.medida}
                                        onChange={() => {
                                            setOtraLibra(false);
                                            cambiar({ medida: m.medida, cantidad: "" });
                                        }}
                                        className="sr-only"
                                    />
                                    {m.texto}
                                </label>
                            ))}
                        </div>
                        {porLibras && (
                            <div className="mt-2 grid grid-cols-5 gap-2">
                                {LIBRAS.map((l) => (
                                    <button
                                        key={l.valor}
                                        type="button"
                                        aria-label={l.nombre}
                                        aria-pressed={!otraLibra && datos.cantidad === l.valor}
                                        // Tocar la elegida la quita: el tamaño es opcional.
                                        onClick={() => {
                                            setOtraLibra(false);
                                            cambiar({ cantidad: !otraLibra && datos.cantidad === l.valor ? "" : l.valor });
                                        }}
                                        className={BOTON}
                                    >
                                        {l.texto}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    aria-pressed={otraLibra}
                                    onClick={() => {
                                        setOtraLibra(!otraLibra);
                                        cambiar({ cantidad: "" });
                                    }}
                                    className={BOTON}
                                >
                                    Otro
                                </button>
                            </div>
                        )}
                        {(!porLibras || otraLibra) && (
                            <input
                                type="text"
                                inputMode={porLibras ? "decimal" : "numeric"}
                                value={datos.cantidad}
                                onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value, porLibras) })}
                                aria-label={porLibras ? "Cuántas libras" : "Para cuántas personas, aproximadamente"}
                                aria-describedby={`${id}-medida-nota`}
                                placeholder={porLibras ? "Ej: 3" : "Ej: 20"}
                                className={`${CAMPO} mt-2`}
                            />
                        )}
                        <p id={`${id}-medida-nota`} className="mt-1 text-sm text-gray-600">
                            {porLibras
                                ? "¿No sabes cuántas libras? Elige \"Por personas\"."
                                : "Un número aproximado. Te recomendamos las libras por WhatsApp."}
                        </p>
                    </fieldset>
                ) : (
                    <div>
                        <label htmlFor={`${id}-cantidad`} className="mb-1 block text-base font-medium text-gray-800">
                            {tipo === "CUPCAKE" ? "¿Cuántos cupcakes?" : "¿Cuántos quieres?"}
                        </label>
                        <input
                            id={`${id}-cantidad`}
                            type="text"
                            inputMode="numeric"
                            value={datos.cantidad}
                            onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value) })}
                            placeholder={tipo === "CUPCAKE" ? "Ej: 24" : "Ej: 10"}
                            className={CAMPO}
                        />
                    </div>
                )}

                {tipo !== "OTRO" && NEGOCIO_MASAS.length > 0 && (
                    <fieldset>
                        <legend className="mb-1 text-base font-medium text-gray-800">Sabor de la masa</legend>
                        <div className="grid grid-cols-3 gap-2">
                            {NEGOCIO_MASAS.map((m) => (
                                <label key={m} className={OPCION}>
                                    <input
                                        type="radio"
                                        name={`${id}-masa`}
                                        checked={datos.masa === m}
                                        onChange={() => cambiar({ masa: m })}
                                        className="sr-only"
                                    />
                                    {m}
                                </label>
                            ))}
                        </div>
                        {NEGOCIO_MASAS_NOTA && <p className="mt-1 text-sm text-gray-600">{NEGOCIO_MASAS_NOTA}</p>}
                    </fieldset>
                )}

                {producto && (
                    <div>
                        <label htmlFor={`${id}-detalles`} className="mb-1 block text-base font-medium text-gray-800">
                            Nombre, edad, colores…
                        </label>
                        <textarea
                            id={`${id}-detalles`}
                            rows={2}
                            maxLength={400}
                            value={datos.detalles}
                            onChange={(e) => cambiar({ detalles: e.target.value })}
                            className={`${CAMPO} resize-none`}
                        />
                        <p className="mt-1 text-sm text-gray-600">¿Tienes una foto de idea? Envíala en el chat.</p>
                    </div>
                )}

                <div className="space-y-1">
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
                    <a
                        href={producto ? whatsappCotizarUrl(producto.nombre, producto.id) : whatsappContactoUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={alIr}
                        className="flex min-h-11 items-center justify-center text-base font-medium text-gray-600 underline underline-offset-2"
                    >
                        Escribir sin llenar esto
                    </a>
                </div>
            </div>
        </dialog>,
        document.body
    );
}
