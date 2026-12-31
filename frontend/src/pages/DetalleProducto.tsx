import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { useProducto, type ProductoDetalle } from "../hooks/useProducto";
import type { Categoria } from "../hooks/useCategorias";
import { useConfirmar } from "../hooks/useConfirmar";
import { usePageTitle } from "../hooks/usePageTitle";
import { comprimirFotos } from "../lib/comprimirFoto";
import { AjustarFoto } from "../components/AjustarFoto";
import { BotonSobreFoto } from "../components/BotonSobreFoto";
import { BotonSubirFoto } from "../components/BotonSubirFoto";
import { DestacarProducto } from "../components/DestacarProducto";
import { Dialogo } from "../components/Dialogo";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { Spinner } from "../components/Spinner";
import { CakeIcon, TrashIcon, DotsVerticalIcon } from "../components/icons";
import { CategoriasPicker } from "../components/CategoriasPicker";
import { TipoProductoSelect } from "../components/TipoProductoSelect";
import { BuscadorProducto, type ProductoVinculado } from "../components/BuscadorProducto";
import { TIPO_PRODUCTO_LABEL, TIPO_PRODUCTO_ICON, type TipoProducto } from "../lib/tipoProducto";
import { estiloEncuadre, urlVariante } from "../lib/imagen";

const MAX_IMAGENES = 8;

export default function DetalleProducto() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { producto, loading, error, refetch } = useProducto(id!);

    const [editando, setEditando] = useState(false);
    const [nombreEdit, setNombreEdit] = useState("");
    const [descripcionEdit, setDescripcionEdit] = useState("");
    const [tipoEdit, setTipoEdit] = useState<TipoProducto>("PASTEL");
    const [tematicasEdit, setTematicasEdit] = useState<Categoria[]>([]);
    const [ocasionesEdit, setOcasionesEdit] = useState<Categoria[]>([]);
    const [guardando, setGuardando] = useState(false);
    const [errorEdicion, setErrorEdicion] = useState<string | null>(null);

    const [subiendoFotos, setSubiendoFotos] = useState(false);
    const [errorFotos, setErrorFotos] = useState<string | null>(null);
    const [eliminandoImagenId, setEliminandoImagenId] = useState<number | null>(null);
    const [eliminandoProducto, setEliminandoProducto] = useState(false);

    const [menuImagenId, setMenuImagenId] = useState<number | null>(null);

    const [ajustandoFoto, setAjustandoFoto] = useState(false);

    const [imagenASepararId, setImagenASepararId] = useState<number | null>(null);
    const [tipoSeparar, setTipoSeparar] = useState<TipoProducto>("PASTEL");
    const [separando, setSeparando] = useState(false);
    const [errorSeparar, setErrorSeparar] = useState<string | null>(null);

    const [imagenAMoverId, setImagenAMoverId] = useState<number | null>(null);
    const [moviendo, setMoviendo] = useState(false);
    const [errorMover, setErrorMover] = useState<string | null>(null);

    usePageTitle(producto?.nombre ?? "Producto");

    const abrirEdicion = () => {
        if (!producto) return;
        setNombreEdit(producto.nombre);
        setDescripcionEdit(producto.descripcion ?? "");
        setTipoEdit(producto.tipo);
        setTematicasEdit(producto.tematicas);
        setOcasionesEdit(producto.ocasiones);
        setErrorEdicion(null);
        setEditando(true);
    };

    const handleGuardar = async () => {
        if (!nombreEdit.trim()) {
            setErrorEdicion("El nombre es obligatorio");
            return;
        }
        setGuardando(true);
        setErrorEdicion(null);
        try {
            await api.patch(`/productos/${id}`, {
                nombre: nombreEdit.trim(),
                descripcion: descripcionEdit.trim() || null,
                tipo: tipoEdit,
                tematicaIds: tematicasEdit.map((c) => c.id),
                ocasionIds: ocasionesEdit.map((c) => c.id),
            });
            setEditando(false);
            await refetch();
        } catch (err) {
            setErrorEdicion(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardando(false);
        }
    };

    const confirmar = useConfirmar();

    const handleAgregarFotos = async (files: FileList | null) => {
        if (!files || files.length === 0 || !producto) return;
        const disponibles = MAX_IMAGENES - producto.imagenes.length;
        if (disponibles <= 0) return;

        setSubiendoFotos(true);
        setErrorFotos(null);
        try {
            const formData = new FormData();
            const fotos = await comprimirFotos(Array.from(files).slice(0, disponibles));
            fotos.forEach((f) => formData.append("imagenes", f));
            await api.postForm<ProductoDetalle>(`/productos/${id}/imagenes`, formData);
            await refetch();
        } catch (err) {
            setErrorFotos(err instanceof Error ? err.message : "Error al subir fotos");
        } finally {
            setSubiendoFotos(false);
        }
    };

    const handleEliminarImagen = async (imagenId: number) => {
        const si = await confirmar({ titulo: "¿Eliminar esta foto?", texto: "No se puede deshacer.", confirmar: "Eliminar", destructivo: true });
        if (!si) return;
        setEliminandoImagenId(imagenId);
        setErrorFotos(null);
        try {
            await api.del(`/productos/${id}/imagenes/${imagenId}`);
            await refetch();
        } catch (err) {
            setErrorFotos(err instanceof Error ? err.message : "Error al eliminar la foto");
        } finally {
            setEliminandoImagenId(null);
        }
    };

    const abrirSepararModal = (imagenId: number) => {
        if (!producto) return;
        setMenuImagenId(null);
        setTipoSeparar(producto.tipo);
        setErrorSeparar(null);
        setImagenASepararId(imagenId);
    };

    const confirmarSeparar = async () => {
        if (imagenASepararId == null) return;
        setSeparando(true);
        setErrorSeparar(null);
        try {
            const nuevo = await api.post<ProductoDetalle>(
                `/productos/${id}/imagenes/${imagenASepararId}/separar`,
                { tipo: tipoSeparar }
            );
            navigate(`/panel/productos/${nuevo.id}`);
        } catch (err) {
            setErrorSeparar(err instanceof Error ? err.message : "Error al separar la imagen");
            setSeparando(false);
        }
    };

    const abrirMoverModal = (imagenId: number) => {
        setMenuImagenId(null);
        setErrorMover(null);
        setImagenAMoverId(imagenId);
    };

    const confirmarMover = async (destino: ProductoVinculado) => {
        if (imagenAMoverId == null) return;
        setMoviendo(true);
        setErrorMover(null);
        try {
            await api.patch(`/productos/${id}/imagenes/${imagenAMoverId}/mover`, {
                productoDestinoId: destino.id,
            });
            setImagenAMoverId(null);
            await refetch();
        } catch (err) {
            setErrorMover(err instanceof Error ? err.message : "Error al mover la imagen");
        } finally {
            setMoviendo(false);
        }
    };

    const handleEliminarProducto = async () => {
        const si = await confirmar({
            titulo: "¿Eliminar este producto?",
            texto: "Se borran también sus fotos y deja de verse en el sitio. No se puede deshacer.",
            confirmar: "Eliminar",
            destructivo: true,
        });
        if (!si) return;
        setEliminandoProducto(true);
        try {
            await api.del(`/productos/${id}`);
            navigate("/panel/productos", { replace: true });
        } catch (err) {
            setErrorFotos(err instanceof Error ? err.message : "Error al eliminar el producto");
            setEliminandoProducto(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-dvh bg-gray-50">
                <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                    <Skeleton className="h-6 w-40 max-w-lg lg:max-w-[62rem] mx-auto" />
                </header>
                <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-4">
                    <Skeleton className="h-40 w-full rounded-2xl" />
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-4 w-1/3" />
                    </div>
                </main>
            </div>
        );
    }

    if (error || !producto) {
        return (
            <div className="min-h-dvh bg-gray-50 flex flex-col items-center justify-center gap-3">
                <p className="text-red-700 text-sm">{error ?? "Producto no encontrado"}</p>
                <button onClick={() => navigate(-1)} className="text-sm text-gray-500 underline">
                    Volver
                </button>
            </div>
        );
    }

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
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900 truncate">{producto.nombre}</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
                <div className="space-y-4">
                    {/* Fotos */}
                    <section className="space-y-2">
                        {producto.imagenes.length > 0 ? (
                            <div className="grid grid-cols-3 gap-2">
                                {producto.imagenes.map((img, i) => (
                                    <div
                                        key={img.id}
                                        // Sin overflow-hidden acá: el menú de opciones es más ancho y
                                        // más alto que la miniatura (w-36 sobre una celda de ~83px en
                                        // móvil), así que recortarlo en el contenedor lo dejaba casi
                                        // invisible. El redondeo de la foto lo hace la <img>.
                                        className="relative aspect-square rounded-xl bg-gray-100"
                                        onBlur={(e) => {
                                            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                                setMenuImagenId((actual) => (actual === img.id ? null : actual));
                                            }
                                        }}
                                    >
                                        <img
                                            src={urlVariante(img.url, 400)}
                                            alt=""
                                            style={estiloEncuadre(img.encuadre)}
                                            className="h-full w-full rounded-xl object-cover"
                                        />
                                        <BotonSobreFoto
                                            esquina="izquierda"
                                            onClick={() => setMenuImagenId(menuImagenId === img.id ? null : img.id)}
                                            aria-label="Más opciones de esta foto"
                                            aria-expanded={menuImagenId === img.id}
                                        >
                                            <DotsVerticalIcon className="h-4 w-4" />
                                        </BotonSobreFoto>
                                        <BotonSobreFoto
                                            esquina="derecha"
                                            cargando={eliminandoImagenId === img.id}
                                            onClick={() => void handleEliminarImagen(img.id)}
                                            aria-label="Eliminar foto"
                                        >
                                            <TrashIcon className="h-4 w-4" />
                                        </BotonSobreFoto>

                                        {menuImagenId === img.id && (
                                            // El menú (w-36) es más ancho que la celda, así que en la
                                            // última columna se ancla a la derecha y abre hacia adentro;
                                            // si no, se sale de la pantalla.
                                            <div
                                                className={`absolute top-10 z-20 w-44 overflow-hidden rounded-xl ring-1 ring-black/5 bg-white shadow-lg ${
                                                    i % 3 === 2 ? "right-1" : "left-1"
                                                }`}
                                            >
                                                {/* Solo la primera: es la única que sale en la tarjeta del catálogo. */}
                                                {i === 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuImagenId(null);
                                                            setAjustandoFoto(true);
                                                        }}
                                                        className="block w-full border-b border-gray-100 px-3 py-3 text-left text-base text-gray-700 hover:bg-pink-50"
                                                    >
                                                        Ajustar foto
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => abrirSepararModal(img.id)}
                                                    className="block w-full px-3 py-3 text-left text-base text-gray-700 hover:bg-pink-50"
                                                >
                                                    Separar como producto nuevo
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => abrirMoverModal(img.id)}
                                                    className="block w-full border-t border-gray-100 px-3 py-3 text-left text-base text-gray-700 hover:bg-pink-50"
                                                >
                                                    Mover a otro producto
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl ring-1 ring-black/5 py-8 flex flex-col items-center gap-2">
                                <CakeIcon className="h-8 w-8 text-gray-300" />
                                <p className="text-sm text-gray-500">Sin fotos todavía</p>
                            </div>
                        )}

                        {producto.imagenes.length < MAX_IMAGENES && (
                            <BotonSubirFoto texto="Agregar fotos" multiple subiendo={subiendoFotos} onArchivos={(f) => void handleAgregarFotos(f)} />
                        )}
                        {errorFotos && <p className="text-sm text-red-700 px-0.5">{errorFotos}</p>}
                    </section>

                    <DestacarProducto producto={producto} onGuardado={refetch} />
                </div>

                <div className="space-y-4">
                    {/* Card: datos */}
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-3">
                        <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">Datos</p>

                        {!editando ? (
                            <>
                                <div>
                                    <p className="text-sm text-gray-500">Nombre</p>
                                    <p className="text-gray-900">{producto.nombre}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Descripción</p>
                                    <p className="text-sm text-gray-600">{producto.descripcion || "—"}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Tipo</p>
                                    <p className="flex items-center gap-1.5 text-sm text-gray-600">
                                        {(() => {
                                            const Icon = TIPO_PRODUCTO_ICON[producto.tipo];
                                            return <Icon className="h-4 w-4 text-gray-500" />;
                                        })()}
                                        {TIPO_PRODUCTO_LABEL[producto.tipo]}
                                    </p>
                                </div>
                                {[
                                    { titulo: "Ocasión", lista: producto.ocasiones },
                                    { titulo: "Tema", lista: producto.tematicas },
                                ].map(({ titulo, lista }) => (
                                    <div key={titulo}>
                                        <p className="text-sm text-gray-500">{titulo}</p>
                                        <p className="text-base text-gray-700">{lista.map((c) => c.nombre).join(", ") || "—"}</p>
                                    </div>
                                ))}
                                <button type="button" onClick={abrirEdicion} className="text-sm font-medium text-pink-600">
                                    Editar datos
                                </button>
                            </>
                        ) : (
                            <div className="space-y-3">
                                <input
                                    type="text"
                                    value={nombreEdit}
                                    onChange={(e) => setNombreEdit(e.target.value)}
                                    placeholder="Nombre"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                />
                                <textarea
                                    value={descripcionEdit}
                                    onChange={(e) => setDescripcionEdit(e.target.value)}
                                    placeholder="Descripción"
                                    rows={3}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 resize-none"
                                />
                                <TipoProductoSelect value={tipoEdit} onChange={setTipoEdit} />
                                <CategoriasPicker
                                    tematicas={tematicasEdit}
                                    ocasiones={ocasionesEdit}
                                    onChangeTematicas={setTematicasEdit}
                                    onChangeOcasiones={setOcasionesEdit}
                                />
                                {errorEdicion && <p className="text-sm text-red-700">{errorEdicion}</p>}
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => setEditando(false)}
                                    >
                                        Cancelar
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="flex-1"
                                        onClick={handleGuardar}
                                        loading={guardando}
                                    >
                                        {guardando ? "Guardando..." : "Guardar"}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>

                    <Button
                        variant="danger"
                        size="sm"
                        fullWidth
                        loading={eliminandoProducto}
                        onClick={handleEliminarProducto}
                    >
                        {eliminandoProducto ? "Eliminando..." : "Eliminar producto"}
                    </Button>
                </div>

                <div className="h-6" />
            </main>

            {imagenASepararId !== null && (
                <Dialogo titulo="Separar como producto nuevo" onCerrar={() => setImagenASepararId(null)} bloqueado={separando}>
                    <p className="text-sm text-gray-500">
                        Se creará un producto nuevo con esta foto. Confirma o ajusta su tipo.
                    </p>
                    <TipoProductoSelect value={tipoSeparar} onChange={setTipoSeparar} />
                    {errorSeparar && <p className="text-sm text-red-700">{errorSeparar}</p>}
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="flex-1"
                            disabled={separando}
                            onClick={() => setImagenASepararId(null)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            className="flex-1"
                            loading={separando}
                            onClick={confirmarSeparar}
                        >
                            {separando ? "Creando..." : "Crear producto"}
                        </Button>
                    </div>
                </Dialogo>
            )}

            {ajustandoFoto && producto.imagenes[0] && (
                <AjustarFoto producto={producto} onCerrar={() => setAjustandoFoto(false)} onGuardado={refetch} />
            )}

            {imagenAMoverId !== null && (
                <Dialogo titulo="Mover a otro producto" onCerrar={() => setImagenAMoverId(null)} bloqueado={moviendo}>
                    {moviendo ? (
                        <div className="flex items-center justify-center gap-2 py-4 text-sm text-gray-500">
                            <Spinner className="h-4 w-4" />
                            Moviendo imagen...
                        </div>
                    ) : (
                        <BuscadorProducto
                            value={null}
                            onChange={(destino) => {
                                if (destino) confirmarMover(destino);
                            }}
                            excludeId={producto.id}
                        />
                    )}
                    {errorMover && <p className="text-sm text-red-700">{errorMover}</p>}
                </Dialogo>
            )}
        </div>
    );
}
