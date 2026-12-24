import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { usePageTitle } from "../hooks/usePageTitle";
import type { ProductoDetalle } from "../hooks/useProducto";
import type { Categoria } from "../hooks/useCategorias";
import { comprimirFotos } from "../lib/comprimirFoto";
import { BotonSobreFoto } from "../components/BotonSobreFoto";
import { BotonSubirFoto } from "../components/BotonSubirFoto";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { CategoriasPicker } from "../components/CategoriasPicker";
import { TipoProductoSelect } from "../components/TipoProductoSelect";
import { TrashIcon } from "../components/icons";
import type { TipoProducto } from "../lib/tipoProducto";

const MAX_IMAGENES = 8;

export default function NuevoProducto() {
    usePageTitle("Nuevo producto");
    const navigate = useNavigate();

    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [tipo, setTipo] = useState<TipoProducto>("PASTEL");
    const [tematicas, setTematicas] = useState<Categoria[]>([]);
    const [ocasiones, setOcasiones] = useState<Categoria[]>([]);
    const [archivos, setArchivos] = useState<File[]>([]);
    const [previews, setPreviews] = useState<string[]>([]);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const urls = archivos.map((f) => URL.createObjectURL(f));
        setPreviews(urls);
        return () => urls.forEach((u) => URL.revokeObjectURL(u));
    }, [archivos]);

    const handleFiles = (files: FileList | null) => {
        if (!files) return;
        const nuevos = Array.from(files).slice(0, MAX_IMAGENES - archivos.length);
        setArchivos((prev) => [...prev, ...nuevos].slice(0, MAX_IMAGENES));
    };

    const quitarArchivo = (index: number) => {
        setArchivos((prev) => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async () => {
        if (!nombre.trim()) {
            setError("El nombre es obligatorio");
            return;
        }

        setError(null);
        setGuardando(true);

        try {
            const formData = new FormData();
            formData.set("nombre", nombre.trim());
            formData.set("tipo", tipo);
            if (descripcion.trim()) formData.set("descripcion", descripcion.trim());
            if (tematicas.length > 0) formData.set("tematicaIds", JSON.stringify(tematicas.map((c) => c.id)));
            if (ocasiones.length > 0) formData.set("ocasionIds", JSON.stringify(ocasiones.map((c) => c.id)));
            (await comprimirFotos(archivos)).forEach((f) => formData.append("imagenes", f));

            const producto = await api.postForm<ProductoDetalle>("/productos", formData);
            navigate(`/panel/productos/${producto.id}`, { replace: true });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al crear producto");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="min-h-dvh bg-gray-50">
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg lg:max-w-[40rem] mx-auto">
                    <IconButton onClick={() => navigate(-1)} className="-ml-2" aria-label="Volver">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
                             viewBox="0 0 24 24" fill="none" stroke="currentColor"
                             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </IconButton>
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Nuevo producto</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-2xl mx-auto space-y-4">
                <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                        Datos del producto
                    </h2>
                    <input
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        aria-label="Nombre del producto"
                        placeholder="Nombre"
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                    />
                    <textarea
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                        aria-label="Descripción (opcional)"
                        placeholder="Descripción (opcional)"
                        rows={3}
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white resize-none"
                    />
                    <TipoProductoSelect value={tipo} onChange={setTipo} />
                    <CategoriasPicker
                        tematicas={tematicas}
                        ocasiones={ocasiones}
                        onChangeTematicas={setTematicas}
                        onChangeOcasiones={setOcasiones}
                    />
                </section>

                <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                        Fotos ({archivos.length}/{MAX_IMAGENES})
                    </h2>

                    {previews.length > 0 && (
                        <div className="grid grid-cols-3 gap-2">
                            {previews.map((url, i) => (
                                <div key={url} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
                                    <img src={url} alt="" className="h-full w-full object-cover" />
                                    <BotonSobreFoto esquina="derecha" onClick={() => quitarArchivo(i)} aria-label="Quitar foto">
                                        <TrashIcon className="h-4 w-4" />
                                    </BotonSobreFoto>
                                </div>
                            ))}
                        </div>
                    )}

                    {archivos.length < MAX_IMAGENES && (
                        <BotonSubirFoto texto="Agregar fotos" multiple onArchivos={handleFiles} />
                    )}
                    <p className="text-sm text-gray-500 px-0.5">
                        Hasta {MAX_IMAGENES} fotos.
                    </p>
                </section>

                {error && (
                    <div className="bg-red-50 rounded-xl p-3 text-center">
                        <p className="text-sm text-red-700">{error}</p>
                    </div>
                )}

                <Button type="button" onClick={handleSubmit} loading={guardando} fullWidth>
                    {guardando ? "Guardando..." : "Guardar producto"}
                </Button>

                <div className="h-6" />
            </main>
        </div>
    );
}
