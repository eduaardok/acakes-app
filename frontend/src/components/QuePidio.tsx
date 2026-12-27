import { useId, useState } from "react";
import {
    errorDeItem,
    errorDeQuePidio,
    itemNuevo,
    LIBRAS,
    quePidioVacio,
    resumirItem,
    resumirQuePidio,
    UNIDADES_CUPCAKES,
    type ItemBorrador,
    type QuePidioValor,
} from "../lib/itemsPedido";
import type { TipoProducto } from "../lib/tipoProducto";
import { NEGOCIO_MASAS } from "../negocio";
import { soloNumero } from "../public/lib/cotizar";

const TIPOS: { tipo: TipoProducto; texto: string }[] = [
    { tipo: "PASTEL", texto: "Pastel" },
    { tipo: "CUPCAKE", texto: "Cupcakes" },
    { tipo: "OTRO", texto: "Otro" },
];
const MAX_ITEMS = 10;

const OPCION =
    "flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-white px-1 text-center text-base font-medium text-gray-700 ring-1 ring-black/15 has-checked:bg-gray-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600";
const CAMPO =
    "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-pink-600/25";
const ROTULO = "mb-1.5 text-base font-medium text-gray-800";
const ENLACE = "min-h-11 text-base font-semibold text-pink-700";

interface OpcionesProps {
    titulo: string;
    opciones: { valor: string; texto: string; nombre?: string }[];
    valor: string;
    onChange: (valor: string) => void;
    columnas: string;
}

function Opciones({ titulo, opciones, valor, onChange, columnas }: OpcionesProps) {
    const nombre = useId();
    return (
        <fieldset>
            <legend className={ROTULO}>{titulo}</legend>
            <div className={`gap-2 ${columnas}`}>
                {opciones.map((o) => (
                    <label key={o.valor} className={OPCION}>
                        <input
                            type="radio"
                            name={nombre}
                            className="sr-only"
                            aria-label={o.nombre}
                            checked={valor === o.valor}
                            onChange={() => onChange(o.valor)}
                        />
                        {o.texto}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

function EditorItem({ item, onChange }: { item: ItemBorrador; onChange: (i: ItemBorrador) => void }) {
    const id = useId();
    const esPastel = item.tipo === "PASTEL";
    const comunes = esPastel ? LIBRAS : UNIDADES_CUPCAKES;
    const [otra, setOtra] = useState(item.cantidad !== "" && !comunes.some((c) => c.valor === item.cantidad));
    const cambiar = (c: Partial<ItemBorrador>) => onChange({ ...item, ...c });
    // Un sabor que ya no se ofrece se conserva en los pedidos que lo tienen.
    const sabores = item.sabor && !NEGOCIO_MASAS.includes(item.sabor) ? [...NEGOCIO_MASAS, item.sabor] : NEGOCIO_MASAS;

    return (
        <div className="space-y-4">
            <Opciones
                titulo="Tipo"
                columnas="grid grid-cols-3"
                opciones={TIPOS.map((t) => ({ valor: t.tipo, texto: t.texto }))}
                valor={item.tipo}
                onChange={(t) => {
                    setOtra(false);
                    // 2 libras no son 2 cupcakes: la cantidad empieza de nuevo.
                    onChange({ ...itemNuevo(t as TipoProducto), ...(t !== "OTRO" && item.sabor ? { sabor: item.sabor } : {}) });
                }}
            />

            {item.tipo === "OTRO" ? (
                <>
                    <div>
                        <label htmlFor={`${id}-que`} className={`block ${ROTULO}`}>¿Qué es?</label>
                        <input
                            id={`${id}-que`}
                            value={item.detalle}
                            maxLength={200}
                            onChange={(e) => cambiar({ detalle: e.target.value })}
                            placeholder="Ej: cake pops de chocolate"
                            className={CAMPO}
                        />
                    </div>
                    <div>
                        <label htmlFor={`${id}-cuantos`} className={`block ${ROTULO}`}>¿Cuántos? (opcional)</label>
                        <input
                            id={`${id}-cuantos`}
                            inputMode="numeric"
                            value={item.cantidad}
                            onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value) })}
                            className={CAMPO}
                        />
                    </div>
                </>
            ) : (
                <>
                    <div>
                        <Opciones
                            titulo={esPastel ? "Libras" : "¿Cuántos?"}
                            columnas={esPastel ? "grid grid-cols-5" : "grid grid-cols-4"}
                            opciones={[...comunes, { valor: "otra", texto: "Otro" }]}
                            valor={otra ? "otra" : item.cantidad}
                            onChange={(v) => {
                                setOtra(v === "otra");
                                cambiar({ cantidad: v === "otra" ? "" : v });
                            }}
                        />
                        {otra && (
                            <input
                                inputMode={esPastel ? "decimal" : "numeric"}
                                value={item.cantidad}
                                onChange={(e) => cambiar({ cantidad: soloNumero(e.target.value, esPastel) })}
                                aria-label={esPastel ? "Cuántas libras" : "Cuántos cupcakes"}
                                placeholder={esPastel ? "Ej: 3" : "Ej: 30"}
                                className={`${CAMPO} mt-2`}
                            />
                        )}
                    </div>
                    {sabores.length > 0 && (
                        <Opciones
                            titulo="Sabor"
                            // Cada uno a su ancho: "Marmoleada" no cabe en un tercio de un celular angosto.
                            columnas="flex flex-wrap *:grow *:px-3"
                            opciones={sabores.map((s) => ({ valor: s, texto: s }))}
                            valor={item.sabor}
                            onChange={(sabor) => cambiar({ sabor })}
                        />
                    )}
                </>
            )}
        </div>
    );
}

interface Props {
    valor: QuePidioValor;
    onChange: (valor: QuePidioValor) => void;
}

/** Lo pedido con opciones (pastel, cupcakes u otro, uno o varios) o escrito a mano. */
export function QuePidio({ valor, onChange }: Props) {
    const id = useId();
    const { libre, descripcion, items } = valor;
    // Solo una cosa abierta a la vez. Al editar un pedido ya completo, ninguna.
    const [abierto, setAbierto] = useState(() => items.findIndex((i) => errorDeItem(i) !== null));
    const [error, setError] = useState<string | null>(null);
    const poner = (nuevos: ItemBorrador[]) => {
        setError(null);
        onChange({ ...valor, items: nuevos });
    };
    /** Antes de pasar a otra cosa, la abierta tiene que estar completa. */
    const abrirSiCompleto = (accion: () => void) => {
        const falta = errorDeQuePidio(valor);
        setError(falta);
        if (!falta) accion();
    };

    if (libre) {
        return (
            <div>
                <label htmlFor={`${id}-texto`} className="sr-only">Qué pidió</label>
                <textarea
                    id={`${id}-texto`}
                    rows={3}
                    value={descripcion}
                    onChange={(e) => onChange({ ...valor, descripcion: e.target.value })}
                    placeholder="Ej: Torta de tres pisos para 60 personas"
                    className={`${CAMPO} resize-none`}
                />
                <p className="mt-1 text-base text-gray-600">El cliente ve este texto en su boleto.</p>
                <button
                    type="button"
                    className={ENLACE}
                    onClick={() => {
                        const conItems = items.length > 0 ? items : quePidioVacio().items;
                        setAbierto(conItems.findIndex((i) => errorDeItem(i) !== null));
                        onChange({ ...valor, libre: false, items: conItems });
                    }}
                >
                    Elegir con opciones
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {items.map((item, i) =>
                i === abierto ? (
                    <div key={i} className="rounded-2xl bg-white p-4 ring-1 ring-black/10">
                        <EditorItem item={item} onChange={(n) => poner(items.map((x, j) => (j === i ? n : x)))} />
                        {items.length > 1 && (
                            <button
                                type="button"
                                className="mt-2 min-h-11 text-base font-medium text-gray-600 underline underline-offset-2"
                                onClick={() => {
                                    poner(items.filter((_, j) => j !== i));
                                    setAbierto(-1);
                                }}
                            >
                                Quitar
                            </button>
                        )}
                    </div>
                ) : (
                    <button
                        key={i}
                        type="button"
                        onClick={() => abrirSiCompleto(() => setAbierto(i))}
                        className="flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-black/10 active:bg-gray-50"
                    >
                        <span className="min-w-0 break-words text-base font-medium text-gray-900">{resumirItem(item)}</span>
                        <span className="shrink-0 text-base font-semibold text-pink-700">Cambiar</span>
                    </button>
                )
            )}
            {error && <p role="alert" className="text-base text-red-700">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-x-4">
                {items.length < MAX_ITEMS && (
                    <button
                        type="button"
                        className={ENLACE}
                        onClick={() =>
                            abrirSiCompleto(() => {
                                poner([...items, itemNuevo(items.at(-1)?.tipo === "PASTEL" ? "CUPCAKE" : "PASTEL")]);
                                setAbierto(items.length);
                            })
                        }
                    >
                        + Agregar algo más
                    </button>
                )}
                <button
                    type="button"
                    className="min-h-11 text-base text-gray-600 underline underline-offset-2"
                    onClick={() => {
                        setError(null);
                        // Lo ya elegido sirve de punto de partida.
                        const listo = errorDeQuePidio(valor) === null;
                        onChange({ ...valor, libre: true, descripcion: descripcion || (listo ? resumirQuePidio(valor) : "") });
                    }}
                >
                    Prefiero escribirlo
                </button>
            </div>
        </div>
    );
}
