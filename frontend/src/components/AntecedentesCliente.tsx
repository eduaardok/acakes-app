import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { ClienteDetalle, TipoObservacion } from "../hooks/useCliente";
import { OBSERVACIONES_NEGATIVAS } from "../lib/observaciones";
import { formatoDinero, saldo } from "../lib/pago";
import { AlertTriangleIcon } from "./icons";

const FRASE: Partial<Record<TipoObservacion, string>> = {
    NO_RETIRO: "No retiró un pedido",
    PAGO_TARDIO: "Pagó tarde",
    CANCELACION_TARDE: "Canceló tarde",
};

function avisos(cliente: ClienteDetalle): string[] {
    const veces = new Map<TipoObservacion, number>();
    for (const { tipo } of cliente.observaciones) {
        if (OBSERVACIONES_NEGATIVAS.has(tipo)) veces.set(tipo, (veces.get(tipo) ?? 0) + 1);
    }
    const debe = cliente.pedidos
        .filter((p) => p.estado === "ENTREGADO")
        .reduce((suma, p) => suma + saldo(p.precio, p.abono), 0);
    return [
        ...(debe > 0 ? [`Debe ${formatoDinero(debe)} de pedidos ya entregados`] : []),
        ...[...veces].map(([tipo, n]) => `${FRASE[tipo]}${n > 1 ? ` (${n} veces)` : ""}`),
    ];
}

/** Lo que conviene saber de un cliente antes de tomarle otro pedido. Sin novedades no muestra nada. */
export function AntecedentesCliente({ clienteId }: { clienteId: number }) {
    const [datos, setDatos] = useState<{ id: number; avisos: string[] } | null>(null);

    useEffect(() => {
        let cancelado = false;
        api.get<ClienteDetalle>(`/clientes/${clienteId}`)
            .then((c) => {
                if (!cancelado) setDatos({ id: clienteId, avisos: avisos(c) });
            })
            .catch(() => {});
        return () => {
            cancelado = true;
        };
    }, [clienteId]);

    if (datos?.id !== clienteId || datos.avisos.length === 0) return null;
    return (
        <div role="status" className="flex gap-3 rounded-xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-200">
            <AlertTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="text-base">
                {datos.avisos.map((a) => (
                    <p key={a} className="font-semibold">{a}</p>
                ))}
                <p>Puedes pedirle un abono mayor.</p>
            </div>
        </div>
    );
}
