import { enUnaLinea } from "../lib/itemsPedido";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import type { PedidoHoy } from "../hooks/usePedidosHoy";
import { fechaEntregaCorta } from "../lib/fechaPedido";
import { mensajeEstado } from "../lib/mensajesPedido";
import { formatoDinero, saldo } from "../lib/pago";
import { whatsappClienteUrl } from "../lib/telefono";
import { Skeleton } from "./Skeleton";

interface Grupo {
    total: number;
    pedidos: PedidoHoy[];
}

interface PorCobrarResponse {
    total: number;
    entregados: Grupo;
    porEntregar: Grupo;
}

/** Quién debe y cuánto. Primero lo ya entregado, que es lo urgente de cobrar. */
export function PorCobrar() {
    const navigate = useNavigate();
    const [data, setData] = useState<PorCobrarResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        let cancelado = false;
        api.get<PorCobrarResponse>("/pedidos/por-cobrar")
            .then((res) => {
                if (cancelado) return;
                setData(res);
                setError(null);
            })
            .catch(() => {
                if (!cancelado) setError("No se pudo cargar lo que está por cobrar.");
            });
        return () => {
            cancelado = true;
        };
    }, [intento]);

    if (error) {
        return (
            <div className="rounded-2xl bg-red-50 p-4 text-center">
                <p className="text-base text-red-700">{error}</p>
                <button
                    type="button"
                    onClick={() => setIntento((n) => n + 1)}
                    className="mt-2 min-h-11 text-base font-semibold text-red-700 underline"
                >
                    Reintentar
                </button>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="space-y-2 rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
            </div>
        );
    }

    const grupos = [
        { titulo: "Ya entregados", ...data.entregados },
        { titulo: "Por entregar", ...data.porEntregar },
    ].filter((g) => g.pedidos.length > 0);

    return (
        <div className="space-y-6">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
                <p className="mb-1 text-sm font-medium uppercase tracking-wide text-gray-500">Te deben en total</p>
                <p className="text-4xl font-bold tracking-[-0.02em] text-amber-700 tabular-nums">
                    {formatoDinero(data.total)}
                </p>
                {grupos.length === 0 && <p className="mt-1 text-base text-gray-600">Nadie te debe. Todo está pagado.</p>}
            </div>

            {grupos.map((g) => (
                <section key={g.titulo} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-3 px-1">
                        <h2 className="text-xl font-bold tracking-[-0.01em] text-gray-900">{g.titulo}</h2>
                        <span className="text-base font-semibold text-gray-700 tabular-nums">{formatoDinero(g.total)}</span>
                    </div>
                    <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
                        {g.pedidos.map((p) => {
                            const url = whatsappClienteUrl(p.cliente.telefono, mensajeEstado(p));
                            return (
                                <li key={p.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5">
                                    <button
                                        type="button"
                                        onClick={() => navigate(`/panel/pedidos/${p.id}`)}
                                        className="flex w-full items-start justify-between gap-3 p-4 text-left active:bg-gray-50"
                                    >
                                        <span className="min-w-0">
                                            <span className="block truncate text-lg font-semibold text-gray-900">
                                                {p.cliente.nombre}
                                            </span>
                                            <span className="block truncate text-base text-gray-600">{enUnaLinea(p.descripcion)}</span>
                                            <span className="block text-sm text-gray-600">
                                                {fechaEntregaCorta(p.fechaEntrega)}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-right">
                                            <span className="block text-lg font-bold text-amber-700 tabular-nums">
                                                {formatoDinero(saldo(p.precio, p.abono))}
                                            </span>
                                            <span className="block text-sm text-gray-600 tabular-nums">
                                                de {formatoDinero(p.precio)}
                                            </span>
                                        </span>
                                    </button>
                                    {url && (
                                        <a
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={`Recordar el saldo a ${p.cliente.nombre} por WhatsApp`}
                                            className="flex min-h-12 items-center justify-center border-t border-gray-100 px-4 py-3 text-base font-semibold text-emerald-700 active:bg-emerald-50"
                                        >
                                            Recordar por WhatsApp
                                        </a>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
        </div>
    );
}
