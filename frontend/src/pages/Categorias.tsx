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
    ayuda,
    nueva,
    otroGrupo,
    onMovida,
}: {
    tipo: TipoCategoria;
    titulo: string;
    ayuda: string;
    /** Texto del campo para agregar: "Nueva ocasión". */
    nueva: string;
    /** A dónde la pasa el botón de mover: "temas". */
    otroGrupo: string;
    onMovida: () => void;
}) {
    const { categorias, loading, error, crear, editar, eliminar, mover } = useCategorias(tipo);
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

    const handleMover = async (categoria: Categoria) => {
        const si = await confirmar({
            titulo: `¿Pasar "${categoria.nombre}" a ${otroGrupo}?`,
            texto: "Sus productos la conservan. Si allá ya hay una con el mismo nombre, se juntan.",
            confirmar: "Pasar",
        });
        if (!si) return;
        setErrorAccion(null);
        try {
            await mover(categoria.id);
            onMovida();
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "No se pudo mover");
        }
    };

    return (
        <section className="space-y-3">
            <div>
                <h2 className="text-lg font-semibold text-gray-900">{titulo}</h2>
                <p className="text-base text-gray-600">{ayuda}</p>
            </div>

            <div className="flex gap-2">
                <input
                    type="text"
                    value={nuevoNombre}
                    onChange={(e) => setNuevoNombre(e.target.value)}
                    aria-label={nueva}
                    placeholder={nueva}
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
                    <p className="p-4 text-sm text-gray-500">Aún no hay ninguna.</p>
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
                                    <span className="min-w-0 flex-1 text-base text-gray-800">{categoria.nombre}</span>
                                    <button
                                        type="button"
                                        onClick={() => void handleMover(categoria)}
                                        aria-label={`Pasar ${categoria.nombre} a ${otroGrupo}`}
                                        className="min-h-11 shrink-0 px-1 text-sm font-medium text-pink-700"
                                    >
                                        Pasar a {otroGrupo}
                                    </button>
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
    // Al mover una categoría cambian los dos grupos: se vuelven a montar para releer.
    const [version, setVersion] = useState(0);
    const alMover = () => setVersion((v) => v + 1);

    return (
        <div className="min-h-dvh bg-gray-50">
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg lg:max-w-[62rem] mx-auto">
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

            <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
                <CategoriaSection
                    key={`ocasiones-${version}`}
                    tipo="ocasiones"
                    titulo="Ocasiones"
                    ayuda="Para qué es: cumpleaños, boda, bautizo, Navidad."
                    nueva="Nueva ocasión"
                    otroGrupo="temas"
                    onMovida={alMover}
                />
                <CategoriaSection
                    key={`tematicas-${version}`}
                    tipo="tematicas"
                    titulo="Temas"
                    ayuda="De qué es el diseño: superhéroes, mariposas, profesiones."
                    nueva="Nuevo tema"
                    otroGrupo="ocasiones"
                    onMovida={alMover}
                />
                <div className="h-6" />
            </main>
        </div>
    );
}
