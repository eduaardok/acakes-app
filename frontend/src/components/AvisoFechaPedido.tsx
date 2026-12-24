import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { PedidoHoy } from "../hooks/usePedidosHoy";
import { AlertTriangleIcon } from "./icons";

interface Props {
    /** Valor de un <input type="datetime-local">, o "". */
    fecha: string;
    /** Al editar, el propio pedido no se cuenta. */
    excluirId?: string;
}

function yaPaso(fecha: string): boolean {
    return new Date(fecha).getTime() < Date.now();
}

/** Avisa si el día está lleno o ya pasó, y cuántos pedidos hay. Nunca bloquea: decide la dueña. */
export function AvisoFechaPedido({ fecha, excluirId }: Props) {
    const dia = fecha.slice(0, 10);
    const [datos, setDatos] = useState<{ dia: string; lleno: boolean; cantidad: number } | null>(null);

    useEffect(() => {
        if (!dia) return;
        let cancelado = false;
        Promise.all([
            api.get<string[]>("/pedidos/fechas-llenas"),
            api.get<PedidoHoy[]>(`/pedidos?fecha=${dia}&pendiente=true`),
        ])
            .then(([llenas, pedidos]) => {
                if (cancelado) return;
                const otros = pedidos.filter((p) => String(p.id) !== String(excluirId));
                setDatos({ dia, lleno: llenas.includes(dia), cantidad: otros.length });
            })
            .catch(() => {});
        return () => {
            cancelado = true;
        };
    }, [dia, excluirId]);

    if (!fecha) return null;
    const paso = yaPaso(fecha);
    const actual = datos?.dia === dia ? datos : null;
    const hay = actual
        ? actual.cantidad === 0
            ? "No hay otros pedidos ese día."
            : `Ya hay ${actual.cantidad} ${actual.cantidad === 1 ? "pedido" : "pedidos"} ese día.`
        : "";

    if (!paso && !actual?.lleno) {
        return <p aria-live="polite" className="mt-1 min-h-6 px-0.5 text-base text-gray-600">{hay}</p>;
    }
    return (
        <div role="status" className="mt-2 flex gap-3 rounded-xl bg-amber-50 p-3 text-base text-amber-900 ring-1 ring-amber-200">
            <AlertTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
                {paso && <p className="font-semibold">Esa fecha u hora ya pasó.</p>}
                {actual?.lleno && <p className="font-semibold">Marcaste ese día como lleno.</p>}
                <p>{hay} Puedes guardar igual.</p>
            </div>
        </div>
    );
}
