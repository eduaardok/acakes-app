import { useId, useState } from "react";
import { api } from "../lib/api";
import { getTodayLocalKey } from "../hooks/usePedidosHoy";
import { fechaDiaLarga } from "../lib/fechaPedido";
import { Button } from "./Button";
import { StarIcon } from "./icons";

interface Props {
    producto: { id: number; destacado: boolean; destacadoHasta: string | null };
    onGuardado: () => Promise<void>;
}

/** Pone el producto de primero en la portada y el catálogo, sin fecha de fin o hasta un día. */
export function DestacarProducto({ producto, onGuardado }: Props) {
    const id = useId();
    const [abierto, setAbierto] = useState(false);
    const [conFecha, setConFecha] = useState(false);
    const [hasta, setHasta] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const abrir = () => {
        setConFecha(producto.destacadoHasta !== null);
        setHasta(producto.destacadoHasta ?? "");
        setError(null);
        setAbierto(true);
    };

    const guardar = async (destacado: boolean) => {
        if (destacado && conFecha && !hasta) {
            setError("Elige hasta qué día");
            return;
        }
        setGuardando(true);
        setError(null);
        try {
            await api.patch(`/productos/${producto.id}`, { destacado, destacadoHasta: destacado && conFecha ? hasta : null });
            setAbierto(false);
            await onGuardado();
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo guardar");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5" aria-labelledby={`${id}-titulo`}>
            <div className="flex items-start gap-3">
                <StarIcon className={`mt-0.5 h-6 w-6 shrink-0 ${producto.destacado ? "text-amber-500" : "text-gray-300"}`} filled />
                <div>
                    <h2 id={`${id}-titulo`} className="text-base font-semibold text-gray-900">
                        {producto.destacado ? "Destacado en el sitio" : "Destacar en el sitio"}
                    </h2>
                    <p className="text-base text-gray-600">
                        {!producto.destacado
                            ? "Saldrá de primero en la portada y en el catálogo."
                            : producto.destacadoHasta
                              ? `Hasta el ${fechaDiaLarga(producto.destacadoHasta)}. Después se quita solo.`
                              : "Hasta que lo quites."}
                    </p>
                </div>
            </div>

            {abierto ? (
                <div className="space-y-3">
                    <fieldset>
                        <legend className="sr-only">¿Hasta cuándo?</legend>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { texto: "Sin fecha de fin", valor: false },
                                { texto: "Hasta un día", valor: true },
                            ].map((o) => (
                                <label
                                    key={o.texto}
                                    className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-2 text-center text-base font-medium text-gray-700 ring-1 ring-black/15 has-checked:bg-gray-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600"
                                >
                                    <input
                                        type="radio"
                                        name={`${id}-fin`}
                                        className="sr-only"
                                        checked={conFecha === o.valor}
                                        onChange={() => setConFecha(o.valor)}
                                    />
                                    {o.texto}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    {conFecha && (
                        <div>
                            <label htmlFor={`${id}-hasta`} className="mb-1 block text-base font-medium text-gray-800">
                                Último día destacado
                            </label>
                            <input
                                id={`${id}-hasta`}
                                type="date"
                                min={getTodayLocalKey()}
                                value={hasta}
                                onChange={(e) => setHasta(e.target.value)}
                                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                            />
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                        <Button type="button" variant="secondary" size="sm" disabled={guardando} onClick={() => setAbierto(false)}>
                            Cancelar
                        </Button>
                        <Button type="button" size="sm" loading={guardando} onClick={() => void guardar(true)}>
                            Guardar
                        </Button>
                    </div>
                </div>
            ) : producto.destacado ? (
                <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="secondary" size="sm" loading={guardando} onClick={() => void guardar(false)}>
                        Quitar
                    </Button>
                    <Button type="button" variant="secondary" size="sm" disabled={guardando} onClick={abrir}>
                        Cambiar fecha
                    </Button>
                </div>
            ) : (
                <Button type="button" variant="secondary" size="sm" fullWidth onClick={abrir}>
                    Destacar
                </Button>
            )}
            {error && (
                <p role="alert" className="text-base text-red-700">
                    {error}
                </p>
            )}
        </section>
    );
}
