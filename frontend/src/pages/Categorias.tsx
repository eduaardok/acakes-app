import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useConfirmar } from "../hooks/useConfirmar";
import { usePageTitle } from "../hooks/usePageTitle";
import { useCategorias, type Categoria, type TipoCategoria } from "../hooks/useCategorias";
import { IconButton } from "../components/IconButton";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { Spinner } from "../components/Spinner";
import { PencilIcon, CheckIcon, XIcon, TrashIcon } from "../components/icons";

function CategoriaSection({
    tipo,
    titulo,
    singular,
}: {
    tipo: TipoCategoria;
    titulo: string;
    singular: string;
}) {
    const { categorias, loading, error, crear, editar, eliminar } = useCategorias(tipo);
    const [nuevoNombre, setNuevoNombre] = useState("");
    const [creando, setCreando] = useState(false);
    const [errorAccion, setErrorAccion] = useState<string | null>(null);

    const [editandoId, setEditandoId] = useState<string | null>(null);
    const [nombreEdit, setNombreEdit] = useState("");
    const [guardandoEdit, setGuardandoEdit] = useState(false);
    const [eliminandoId, setEliminandoId] = useState<string | null>(null);

    const handleCrear = async () => {
        if (!nuevoNombre.trim()) return;
        setCreando(true);
        setErrorAccion(null);
        try {
            await crear(nuevoNombre.trim());
            setNuevoNombre("");
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "Error al crear");
        } finally {
            setCreando(false);
        }
    };

    const abrirEdicion = (categoria: Categoria) => {
        setEditandoId(categoria.id);
        setNombreEdit(categoria.nombre);
        setErrorAccion(null);
    };

    const handleGuardarEdicion = async (id: string) => {
        if (!nombreEdit.trim()) return;
        setGuardandoEdit(true);
        setErrorAccion(null);
        try {
            await editar(id, nombreEdit.trim());
            setEditandoId(null);
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardandoEdit(false);
        }
    };

    const confirmar = useConfirmar();
    const handleEliminar = async (categoria: Categoria) => {
        const si = await confirmar({
            titulo: `¿Eliminar "${categoria.nombre}"?`,
            texto: "Solo se puede si ningún producto la usa.",
            confirmar: "Eliminar",
            destructivo: true,
        });
        if (!si) return;
        setEliminandoId(categoria.id);
        setErrorAccion(null);
        try {
            await eliminar(categoria.id);
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "Error al eliminar");
        } finally {
            setEliminandoId(null);
        }
    };

    return (
        <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{titulo}</h2>

            <div className="flex gap-2">
                <input
                    type="text"
                    value={nuevoNombre}
                    onChange={(e) => setNuevoNombre(e.target.value)}
                    aria-label={`Nueva ${singular}`}
                    placeholder={`Nueva ${singular}`}
                    className="min-w-0 flex-1 border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                />
                <Button
                    type="button"
                    size="sm"
                    onClick={handleCrear}
                    loading={creando}
                    disabled={!nuevoNombre.trim()}
                >
                    Agregar
                </Button>
            </div>

            {errorAccion && <p className="text-sm text-red-700">{errorAccion}</p>}

            <div className="bg-white rounded-2xl ring-1 ring-black/5 divide-y divide-gray-100">
                {loading && (
                    <div className="p-4 space-y-2">
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-4 w-1/3" />
                    </div>
                )}

                {error && !loading && <p className="p-4 text-sm text-red-700">{error}</p>}

                {!loading && !error && categorias.length === 0 && (
                    <p className="p-4 text-sm text-gray-500">Sin categorías todavía.</p>
                )}

                {!loading &&
                    categorias.map((categoria) => (
                        <div key={categoria.id} className="flex items-center gap-2 px-4 py-3">
                            {editandoId === categoria.id ? (
                                <>
                                    <input
                                        type="text"
                                        aria-label="Nombre de la categoría"
                                        value={nombreEdit}
                                        onChange={(e) => setNombreEdit(e.target.value)}
                                        className="min-w-0 flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                        autoFocus
                                    />
                                    <IconButton
                                        type="button"
                                        onClick={() => handleGuardarEdicion(categoria.id)}
                                        disabled={guardandoEdit}
                                        aria-label="Guardar"
                                    >
                                        {guardandoEdit ? <Spinner className="h-4 w-4" /> : <CheckIcon />}
                                    </IconButton>
                                    <IconButton
                                        type="button"
                                        onClick={() => setEditandoId(null)}
                                        aria-label="Cancelar"
                                    >
                                        <XIcon />
                                    </IconButton>
                                </>
                            ) : (
                                <>
                                    <span className="flex-1 text-sm text-gray-800">{categoria.nombre}</span>
                                    <IconButton
                                        type="button"
                                        onClick={() => abrirEdicion(categoria)}
                                        aria-label={`Editar ${categoria.nombre}`}
                                    >
                                        <PencilIcon />
                                    </IconButton>
                                    <IconButton
                                        type="button"
                                        variant="danger"
                                        onClick={() => handleEliminar(categoria)}
                                        disabled={eliminandoId === categoria.id}
                                        aria-label={`Eliminar ${categoria.nombre}`}
                                    >
                                        {eliminandoId === categoria.id ? <Spinner className="h-4 w-4" /> : <TrashIcon />}
                                    </IconButton>
                                </>
                            )}
                        </div>
                    ))}
            </div>
        </section>
    );
}

export default function Categorias() {
    usePageTitle("Categorías");
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-gray-50">
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg mx-auto">
                    <IconButton onClick={() => navigate(-1)} className="-ml-2" aria-label="Volver">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
                             viewBox="0 0 24 24" fill="none" stroke="currentColor"
                             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </IconButton>
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Categorías</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg mx-auto space-y-6">
                <CategoriaSection tipo="tematicas" titulo="Temáticas" singular="temática" />
                <CategoriaSection tipo="ocasiones" titulo="Ocasiones" singular="ocasión" />
                <div className="h-6" />
            </main>
        </div>
    );
}
