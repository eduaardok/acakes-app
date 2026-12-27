import { useState } from "react";
import { useConfirmar } from "../hooks/useConfirmar";
import { usePedidoImagenes, type PedidoImagen } from "../hooks/usePedidoImagenes";
import { api } from "../lib/api";
import { comprimirFoto } from "../lib/comprimirFoto";
import { FotoAmpliada } from "../public/components/FotoAmpliada";
import { BotonSubirFoto } from "./BotonSubirFoto";
import { Button } from "./Button";
import { TrashIcon } from "./icons";

/** Fotos de referencia del pedido. Solo las ve el negocio. */
export function FotosPedido({ pedidoId }: { pedidoId: string }) {
    const { imagenes, refetch } = usePedidoImagenes(pedidoId);
    const confirmar = useConfirmar();
    const [ampliada, setAmpliada] = useState<PedidoImagen | null>(null);
    const [subiendo, setSubiendo] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const subir = async (archivo: File | undefined) => {
        if (!archivo) return;
        setSubiendo(true);
        setError(null);
        try {
            const formData = new FormData();
            formData.set("imagen", await comprimirFoto(archivo));
            await api.postForm<PedidoImagen>(`/pedidos/${pedidoId}/imagenes`, formData);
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
        setAmpliada(null);
        setError(null);
        try {
            await api.del(`/pedidos/${pedidoId}/imagenes/${imagenId}`);
            await refetch();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al eliminar la foto");
        }
    };

    return (
        <div className="space-y-3">
            {imagenes.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Fotos de referencia">
                    {imagenes.map((img, i) => (
                        <li key={img.id}>
                            <button
                                type="button"
                                onClick={() => setAmpliada(img)}
                                aria-label={`Ver en grande: ${img.descripcion ?? `foto ${i + 1}`}`}
                                className="block h-24 w-24 overflow-hidden rounded-xl bg-gray-100 transition-transform duration-150 ease-out active:scale-95 active:duration-100"
                            >
                                <img src={img.url} alt="" className="h-full w-full object-cover" />
                            </button>
                        </li>
                    ))}
                    <li>
                        <BotonSubirFoto compacto texto="Agregar otra foto" subiendo={subiendo} onArchivos={(f) => void subir(f?.[0])} />
                    </li>
                </ul>
            )}
            {imagenes.length === 0 && (
                <BotonSubirFoto discreto texto="Agregar foto de referencia" subiendo={subiendo} onArchivos={(f) => void subir(f?.[0])} />
            )}
            {error && (
                <p role="alert" className="text-base text-red-700">
                    {error}
                </p>
            )}
            {ampliada && (
                <FotoAmpliada url={ampliada.url} nombre={ampliada.descripcion ?? "referencia"} onCerrar={() => setAmpliada(null)}>
                    <Button type="button" variant="danger" size="sm" onClick={() => void eliminar(ampliada.id)}>
                        <TrashIcon className="h-4 w-4" />
                        Eliminar foto
                    </Button>
                </FotoAmpliada>
            )}
        </div>
    );
}
