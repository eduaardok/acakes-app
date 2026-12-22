import { useState } from "react";
import { api } from "../lib/api";
import { useCategorias, type Categoria } from "../hooks/useCategorias";

interface Props {
    tematicas: Categoria[];
    ocasiones: Categoria[];
    onChangeTematicas: (v: Categoria[]) => void;
    onChangeOcasiones: (v: Categoria[]) => void;
}

/**
 * Una sola lista de "categorías" para tocar y listo (todas visibles, sin buscador).
 * Por dentro siguen siendo temáticas + ocasiones: se distinguen por color (rosa / morado)
 * y las nuevas se crean como temática.
 */
export function CategoriasPicker({ tematicas, ocasiones, onChangeTematicas, onChangeOcasiones }: Props) {
    const temas = useCategorias("tematicas");
    const ocas = useCategorias("ocasiones");
    const [nueva, setNueva] = useState("");
    const [agregando, setAgregando] = useState(false);
    const [creando, setCreando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const toggle = (lista: Categoria[], c: Categoria, set: (v: Categoria[]) => void) =>
        set(lista.some((x) => x.id === c.id) ? lista.filter((x) => x.id !== c.id) : [...lista, c]);

    const crear = async () => {
        const nombre = nueva.trim();
        if (!nombre) return;
        setCreando(true);
        setError(null);
        try {
            const c = await api.post<Categoria>("/categorias/tematicas/resolver", { nombre });
            await temas.refetch();
            if (!tematicas.some((x) => x.id === c.id)) onChangeTematicas([...tematicas, c]);
            setNueva("");
            setAgregando(false);
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo crear la categoría");
        } finally {
            setCreando(false);
        }
    };

    const base =
        "rounded-full px-4 py-2 text-base font-medium transition-[color,background-color,transform] duration-150 ease-out active:scale-95 active:duration-100";
    const inactivo = "bg-white text-gray-700 ring-1 ring-black/15";

    return (
        <div>
            <p className="mb-2 text-base font-medium text-gray-800">Categorías (toca las que apliquen)</p>
            <div className="flex flex-wrap gap-2">
                {temas.categorias.map((c) => {
                    const on = tematicas.some((x) => x.id === c.id);
                    return (
                        <button
                            key={`t${c.id}`}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggle(tematicas, c, onChangeTematicas)}
                            className={`${base} ${on ? "bg-pink-700 text-white" : inactivo}`}
                        >
                            {c.nombre}
                        </button>
                    );
                })}
                {ocas.categorias.map((c) => {
                    const on = ocasiones.some((x) => x.id === c.id);
                    return (
                        <button
                            key={`o${c.id}`}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggle(ocasiones, c, onChangeOcasiones)}
                            className={`${base} ${on ? "bg-brand-purple-700 text-white" : inactivo}`}
                        >
                            {c.nombre}
                        </button>
                    );
                })}
                {!agregando && (
                    <button
                        type="button"
                        onClick={() => setAgregando(true)}
                        className={`${base} border-2 border-dashed border-gray-300 text-gray-600`}
                    >
                        + Nueva
                    </button>
                )}
            </div>

            {agregando && (
                <div className="mt-3 flex gap-2">
                    <input
                        autoFocus
                        value={nueva}
                        onChange={(e) => setNueva(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                crear();
                            }
                        }}
                        placeholder="Nombre de la categoría"
                        maxLength={60}
                        className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                    />
                    <button
                        type="button"
                        onClick={crear}
                        disabled={creando || !nueva.trim()}
                        className="rounded-xl bg-pink-700 px-4 font-semibold text-white disabled:opacity-50"
                    >
                        {creando ? "..." : "Crear"}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setAgregando(false);
                            setNueva("");
                        }}
                        className="rounded-xl px-3 text-gray-600"
                        aria-label="Cancelar"
                    >
                        ✕
                    </button>
                </div>
            )}
            {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
    );
}
