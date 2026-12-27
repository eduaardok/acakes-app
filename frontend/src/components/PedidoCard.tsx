import type { PedidoHoy } from "../hooks/usePedidosHoy";
import { ESTADO_CONFIG } from "../lib/estadoPedido";
import { estadoPago, formatoDinero, muestraPago, PAGO_CONFIG, saldo } from "../lib/pago";
import { enUnaLinea } from "../lib/itemsPedido";
import { LOCALE } from "../negocio";

interface Props {
    pedido: PedidoHoy;
    onClick: () => void;
    /** Si true, muestra fecha de entrega (día) además de la hora (p. ej. listados por semana/mes). */
    mostrarFechaDeEntrega?: boolean;
    /** Retraso opcional (ms) para escalonar la animación de entrada en una lista. */
    animationDelayMs?: number;
}

function formatHora(fechaISO: string): string {
    const fecha = new Date(fechaISO);
    return fecha.toLocaleTimeString(LOCALE, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
}

function formatFechaEntregaLista(fechaISO: string): string {
    const fecha = new Date(fechaISO);
    return fecha
        .toLocaleDateString(LOCALE, {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
        })
        .replace(/^./, (c) => c.toUpperCase());
}

export function PedidoCard({ pedido, onClick, mostrarFechaDeEntrega, animationDelayMs }: Props) {
    const config = ESTADO_CONFIG[pedido.estado];

    return (
        <button
            onClick={onClick}
            style={animationDelayMs ? { animationDelay: `${animationDelayMs}ms` } : undefined}
            className="animate-rise-in w-full text-left bg-white rounded-2xl shadow-sm ring-1 ring-black/5 p-4 min-h-[88px] transition-[transform,box-shadow,background-color] duration-150 ease-out hover:shadow-md active:scale-[0.985] active:duration-100 active:bg-gray-50"
        >
            <div className="flex items-start justify-between gap-3">
                {/* Info principal */}
                <div className="flex-1 min-w-0">
                    <p className="text-lg font-semibold leading-snug text-gray-900 truncate">
                        {pedido.cliente.nombre}
                    </p>
                    {pedido.cliente.referencia && (
                        <p className="truncate text-base text-gray-600">{pedido.cliente.referencia}</p>
                    )}
                    <p className="text-base text-gray-600 mt-0.5 truncate">
                        {enUnaLinea(pedido.descripcion)}
                    </p>
                </div>

                {/* Fecha / hora de entrega */}
                <div className="text-right shrink-0">
                    {mostrarFechaDeEntrega && (
                        <p className="text-sm text-gray-600 leading-tight max-w-[10rem] ml-auto">
                            {formatFechaEntregaLista(pedido.fechaEntrega)}
                        </p>
                    )}
                    <p
                        className={`text-base font-medium text-gray-700 ${mostrarFechaDeEntrega ? "mt-0.5" : ""}`}
                    >
                        {formatHora(pedido.fechaEntrega)}
                    </p>
                    <p className="text-base font-semibold text-gray-900 mt-0.5">
                        {formatoDinero(pedido.precio)}
                    </p>
                </div>
            </div>

            {pedido.notas && (
                <p className="mt-2 line-clamp-2 rounded-lg bg-amber-50 px-3 py-2 text-base text-amber-900">
                    <span className="font-semibold">Nota:</span> {pedido.notas}
                </p>
            )}

            {/* Chip de estado */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={`inline-block text-sm font-medium px-3 py-1 rounded-full ${config.bg} ${config.text}`}>
                    {config.label}
                </span>
                {muestraPago(pedido.estado) &&
                    (() => {
                        const pago = estadoPago(pedido.precio, pedido.abono);
                        const p = PAGO_CONFIG[pago];
                        const texto =
                            pago === "ABONADO" ? `Debe ${formatoDinero(saldo(pedido.precio, pedido.abono))}` : p.label;
                        return (
                            <span className={`inline-block text-sm font-medium px-3 py-1 rounded-full ${p.bg} ${p.text}`}>
                                {texto}
                            </span>
                        );
                    })()}
            </div>
        </button>
    );
}