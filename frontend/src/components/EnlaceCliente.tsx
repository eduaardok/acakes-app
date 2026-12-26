import { useState } from "react";
import { api } from "../lib/api";
import { enlacePedidoUrl, type PedidoConEnlace } from "../lib/enlacePedido";
import { useConfirmar } from "../hooks/useConfirmar";

interface Props {
    pedido: PedidoConEnlace & { id: string };
    /** Ya se cambió en esta visita. Lo guarda la pantalla: al recargar el pedido esto se vuelve a montar. */
    cambiado: boolean;
    onCambiado: () => Promise<void>;
}

/** Ver la página privada que recibe el cliente, o cambiar su enlace si llegó a quien no debía. */
export function EnlaceCliente({ pedido, cambiado, onCambiado }: Props) {
    const confirmar = useConfirmar();
    const [error, setError] = useState<string | null>(null);
    const url = enlacePedidoUrl(pedido);
    if (!url) return null;

    const cambiar = async () => {
        const si = await confirmar({
            titulo: "¿Cambiar el enlace del cliente?",
            texto: "El que ya le enviaste dejará de abrir. Después envíale el estado del pedido otra vez.",
            confirmar: "Cambiar enlace",
            cancelar: "Volver",
        });
        if (!si) return;
        setError(null);
        try {
            await api.post(`/pedidos/${pedido.id}/enlace`, {});
            await onCambiado();
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo cambiar el enlace");
        }
    };

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-x-4">
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-base font-semibold text-pink-700">
                    Ver lo que ve el cliente
                </a>
                <button type="button" onClick={() => void cambiar()} className="min-h-11 text-base text-gray-600 underline underline-offset-2">
                    Cambiar enlace
                </button>
            </div>
            {error && <p role="alert" className="text-base text-red-700">{error}</p>}
            {cambiado && !error && (
                <p role="status" className="text-base text-emerald-800">
                    Enlace cambiado: el anterior ya no abre. Envía el estado del pedido otra vez.
                </p>
            )}
        </div>
    );
}
