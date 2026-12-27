import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { EstadoPedido } from "./usePedidosHoy";
import type { Pago } from "../lib/pago";
import type { ItemPedido } from "../lib/itemsPedido";
import type { TipoProducto } from "../lib/tipoProducto";

export interface PedidoDetalle {
    id: string;
    descripcion: string;
    items?: ItemPedido[];
    precio: number;
    abono: number | string;
    pagos: Pago[];
    fechaEntrega: string;
    codigoEnlace?: string;
    estado: EstadoPedido;
    notas?: string | null;
    creadoEn: string;
    cliente: {
        id: string;
        nombre: string;
        telefono: string;
        referencia?: string | null;
    };
    // Vínculo opcional a un producto del catálogo público — un pedido custom
    // sin match en el catálogo sigue siendo válido con esto en null.
    producto?: { id: number; nombre: string; tipo: TipoProducto } | null;
}

export function usePedido(id: string) {
    const [pedido, setPedido] = useState<PedidoDetalle | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchPedido = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await api.get<PedidoDetalle>(`/pedidos/${id}`);
            setPedido(data);
        } catch {
            setError("No se pudo cargar el pedido.");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        void fetchPedido();
    }, [fetchPedido]);

    return { pedido, loading, error, refetch: fetchPedido };
}