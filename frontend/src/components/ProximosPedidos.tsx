import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    addDaysLocalKey,
    formatFechaSelectorLabel,
    getTodayLocalKey,
    toLocalDateKey,
    type PedidoHoy,
} from "../hooks/usePedidosHoy";
import { PedidoCard } from "./PedidoCard";
import { REJILLA_PEDIDOS } from "../lib/rejillas";

interface Props {
    pedidos: PedidoHoy[];
    /** Pedidos posteriores a los próximos 7 días. */
    despues: number;
    onVerCalendario: () => void;
}

interface Grupo {
    clave: string;
    titulo: string;
    detalle?: string;
    pedidos: PedidoHoy[];
}

function agrupar(pedidos: PedidoHoy[]): Grupo[] {
    const hoy = getTodayLocalKey();
    const manana = addDaysLocalKey(hoy, 1);
    const porDia = new Map<string, PedidoHoy[]>();
    const atrasados: PedidoHoy[] = [];
    for (const p of pedidos) {
        const dia = toLocalDateKey(new Date(p.fechaEntrega));
        if (dia < hoy) atrasados.push(p);
        else porDia.set(dia, [...(porDia.get(dia) ?? []), p]);
    }

    const grupos: Grupo[] = [];
    if (atrasados.length > 0) {
        grupos.push({
            clave: "atrasados",
            titulo: "Atrasados",
            detalle: "Ya pasó su fecha. Marca si se entregaron o no los retiraron.",
            pedidos: atrasados,
        });
    }
    // Hoy y mañana aparecen siempre: ver "nada para mañana" también es información.
    for (const dia of [...new Set([hoy, manana, ...porDia.keys()])].sort()) {
        const fecha = formatFechaSelectorLabel(dia);
        const relativo = dia === hoy ? "Hoy" : dia === manana ? "Mañana" : null;
        grupos.push({
            clave: dia,
            titulo: relativo ?? fecha,
            detalle: relativo ? fecha : undefined,
            pedidos: porDia.get(dia) ?? [],
        });
    }
    return grupos;
}

/** Pantalla inicial del panel: qué hay que entregar, de lo más urgente a lo más lejano. */
export function ProximosPedidos({ pedidos, despues, onVerCalendario }: Props) {
    const navigate = useNavigate();
    const grupos = useMemo(() => agrupar(pedidos), [pedidos]);

    return (
        <div className="space-y-6">
            {grupos.map((g) => (
                <section key={g.clave} aria-labelledby={`grupo-${g.clave}`} className="space-y-3">
                    <div className="px-1">
                        <div className="flex items-baseline justify-between gap-3">
                            <h2
                                id={`grupo-${g.clave}`}
                                className={`text-xl font-bold tracking-[-0.01em] ${
                                    g.clave === "atrasados" ? "text-red-700" : "text-gray-900"
                                }`}
                            >
                                {g.titulo}
                            </h2>
                            {g.pedidos.length > 0 && (
                                <span className="text-base text-gray-600">
                                    {g.pedidos.length} pedido{g.pedidos.length !== 1 ? "s" : ""}
                                </span>
                            )}
                        </div>
                        {g.detalle && <p className="text-base text-gray-600">{g.detalle}</p>}
                    </div>
                    {g.pedidos.length === 0 ? (
                        <p className="rounded-2xl bg-white px-4 py-4 text-base text-gray-600 ring-1 ring-black/5">
                            Nada pendiente
                        </p>
                    ) : (
                        <div className={REJILLA_PEDIDOS}>
                            {g.pedidos.map((p) => (
                                <PedidoCard
                                    key={p.id}
                                    pedido={p}
                                    mostrarFechaDeEntrega={g.clave === "atrasados"}
                                    onClick={() => navigate(`/panel/pedidos/${p.id}`)}
                                />
                            ))}
                        </div>
                    )}
                </section>
            ))}

            {despues > 0 && (
                <button
                    type="button"
                    onClick={onVerCalendario}
                    className="min-h-12 w-full rounded-2xl bg-white px-4 py-3 text-base font-semibold text-pink-700 ring-1 ring-black/10 active:bg-gray-50"
                >
                    {despues} pedido{despues !== 1 ? "s" : ""} más adelante · Ver calendario
                </button>
            )}
        </div>
    );
}
