import { useState } from "react";
import { api } from "../lib/api";
import { useCategorias, type Categoria, type TipoCategoria } from "../hooks/useCategorias";

interface Props {
    tematicas: Categoria[];
    ocasiones: Categoria[];
    onChangeTematicas: (v: Categoria[]) => void;
    onChangeOcasiones: (v: Categoria[]) => void;
}

/** Ocasión (para qué es) y tema (de qué es), cada uno con todas sus opciones a la vista. */
export function CategoriasPicker({ tematicas, ocasiones, onChangeTematicas, onChangeOcasiones }: Props) {
    return (
        <div className="space-y-5">
            <Grupo
                tipo="ocasiones"
                titulo="Ocasión"
                ayuda="Para qué es"
                nueva="Nueva ocasión"
                activo="bg-brand-purple-700 text-white"
                elegidas={ocasiones}
                onChange={onChangeOcasiones}
            />
            <Grupo
                tipo="tematicas"
                titulo="Tema"
                ayuda="De qué es el diseño"
                nueva="Nuevo tema"
                activo="bg-pink-700 text-white"
                elegidas={tematicas}
                onChange={onChangeTematicas}
            />
        </div>
    );
}

interface GrupoProps {
    tipo: TipoCategoria;
    titulo: string;
    ayuda: string;
    nueva: string;
    /** Clases de una opción elegida: tema rosa, ocasión morado, igual que en el sitio. */
    activo: string;
    elegidas: Categoria[];
    onChange: (v: Categoria[]) => void;
}

const CHIP =
    "min-h-11 rounded-full px-4 py-2 text-base font-medium transition-[color,background-color,transform] duration-150 ease-out active:scale-95 active:duration-100";

function Grupo({ tipo, titulo, ayuda, nueva, activo, elegidas, onChange }: GrupoProps) {
    const { categorias, refetch } = useCategorias(tipo);
    const [nombre, setNombre] = useState<string | null>(null);
    const [creando, setCreando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const alternar = (c: Categoria) =>
        onChange(elegidas.some((x) => x.id === c.id) ? elegidas.filter((x) => x.id !== c.id) : [...elegidas, c]);

    const crear = async () => {
        if (!nombre?.trim()) return;
        setCreando(true);
        setError(null);
        try {
            const c = await api.post<Categoria>(`/categorias/${tipo}/resolver`, { nombre: nombre.trim() });
            await refetch();
            if (!elegidas.some((x) => x.id === c.id)) onChange([...elegidas, c]);
            setNombre(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo crear");
        } finally {
            setCreando(false);
        }
    };

    return (
        <fieldset>
            <legend className="mb-2 text-base font-medium text-gray-800">
                {titulo} <span className="font-normal text-gray-600">· {ayuda}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
                {categorias.map((c) => {
                    const on = elegidas.some((x) => x.id === c.id);
                    return (
                        <button
                            key={c.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => alternar(c)}
                            className={`${CHIP} ${on ? activo : "bg-white text-gray-700 ring-1 ring-black/15"}`}
                        >
                            {c.nombre}
                        </button>
                    );
                })}
                {nombre === null && (
                    <button
                        type="button"
                        onClick={() => setNombre("")}
                        className={`${CHIP} border-2 border-dashed border-gray-300 text-gray-600`}
                    >
                        + {nueva}
                    </button>
                )}
            </div>

            {nombre !== null && (
                <div className="mt-3 flex gap-2">
                    <input
                        autoFocus
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                void crear();
                            }
                        }}
                        aria-label={nueva}
                        placeholder={nueva}
                        maxLength={60}
                        className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                    />
                    <button
                        type="button"
                        onClick={() => void crear()}
                        disabled={creando || !nombre.trim()}
                        className="rounded-xl bg-pink-700 px-4 font-semibold text-white disabled:opacity-50"
                    >
                        {creando ? "..." : "Crear"}
                    </button>
                    <button
                        type="button"
                        onClick={() => setNombre(null)}
                        className="min-h-11 px-2 text-base font-medium text-gray-600"
                    >
                        Cancelar
                    </button>
                </div>
            )}
            {error && <p role="alert" className="mt-2 text-base text-red-700">{error}</p>}
        </fieldset>
    );
}
