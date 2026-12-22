import { useState } from "react";
import { useConfirmar } from "../hooks/useConfirmar";
import { usePedidoImagenes, type PedidoImagen } from "../hooks/usePedidoImagenes";
import { api } from "../lib/api";
import { comprimirFoto } from "../lib/comprimirFoto";
import { BotonSobreFoto } from "./BotonSobreFoto";
import { BotonSubirFoto } from "./BotonSubirFoto";
import { TrashIcon } from "./icons";

/** Fotos de referencia del pedido. Solo las ve el negocio. */
export function FotosPedido({ pedidoId }: { pedidoId: string }) {
    const { imagenes, refetch } = usePedidoImagenes(pedidoId);
    const confirmar = useConfirmar();
    const [descripcion, setDescripcion] = useState("");
    const [subiendo, setSubiendo] = useState(false);
    const [eliminandoId, setEliminandoId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const subir = async (archivo: File | undefined) => {
        if (!archivo) return;
        setSubiendo(true);
        setError(null);
        try {
            const formData = new FormData();
            formData.set("imagen", await comprimirFoto(archivo));
            if (descripcion.trim()) formData.set("descripcion", descripcion.trim());
            await api.postForm<PedidoImagen>(`/pedidos/${pedidoId}/imagenes`, formData);
            setDescripcion("");
            await refetch();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al subir la foto");
        } finally {
            setSubiendo(false);
        }
    };

    const eliminar = async (imagenId: number) => {
        const si = await confirmar({
            titulo: "¿Eliminar esta foto?",
            texto: "No se puede deshacer.",
            confirmar: "Eliminar",
            destructivo: true,
        });
        if (!si) return;
        setEliminandoId(imagenId);
        setError(null);
        try {
            await api.del(`/pedidos/${pedidoId}/imagenes/${imagenId}`);
            await refetch();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al eliminar la foto");
        } finally {
            setEliminandoId(null);
        }
    };

    return (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
            <div>
                <p className="text-sm font-medium uppercase tracking-wide text-gray-500">Fotos de referencia</p>
                <p className="mt-0.5 text-sm text-gray-600">Solo las ves tú; no salen en el sitio.</p>
            </div>

            {imagenes.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                    {imagenes.map((img) => (
                        <div key={img.id} className="relative aspect-square overflow-hidden rounded-xl bg-gray-100">
                            <img src={img.url} alt={img.descripcion ?? ""} className="h-full w-full object-cover" />
                            <BotonSobreFoto
                                esquina="derecha"
                                cargando={eliminandoId === img.id}
                                onClick={() => void eliminar(img.id)}
                                aria-label="Eliminar foto"
                            >
                                <TrashIcon className="h-4 w-4" />
                            </BotonSobreFoto>
                        </div>
                    ))}
                </div>
            )}

            <input
                type="text"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                aria-label="Descripción de la foto (opcional)"
                placeholder="Descripción (opcional)"
                className="w-full rounded-xl border border-gray-200 px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
            />
            <BotonSubirFoto texto="Agregar foto" subiendo={subiendo} onArchivos={(f) => void subir(f?.[0])} />
            {error && (
                <p role="alert" className="text-sm text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
