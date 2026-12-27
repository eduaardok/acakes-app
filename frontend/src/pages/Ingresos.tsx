import { enUnaLinea } from "../lib/itemsPedido";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useIngresos, hoy, haceDias } from "../hooks/useIngresos";
import { usePageTitle } from "../hooks/usePageTitle";
import { PorCobrar } from "../components/PorCobrar";
import { Skeleton } from "../components/Skeleton";
import { CakeIcon } from "../components/icons";
import { RepartoCobros } from "../components/RepartoCobros";
import { formatoDinero, saldo } from "../lib/pago";
import { toLocalDateKey } from "../hooks/usePedidosHoy";
import { TIPOS_PRODUCTO, TIPO_PRODUCTO_LABEL, TIPO_PRODUCTO_ICON } from "../lib/tipoProducto";
import { LOCALE, SIMBOLO_MONEDA } from "../negocio";

// Rangos rápidos predefinidos
const RANGOS = [
    { label: "Hoy",       desde: () => hoy(),          hasta: () => hoy() },
    { label: "7 días",    desde: () => haceDias(6),     hasta: () => hoy() },
    { label: "Este mes",  desde: () => primerDiaMes(),  hasta: () => hoy() },
    { label: "Otro",      desde: () => "",              hasta: () => "" },
] as const;

function primerDiaMes(): string {
    const d = new Date();
    return toLocalDateKey(new Date(d.getFullYear(), d.getMonth(), 1));
}

function formatFecha(fechaISO: string): string {
    return new Date(fechaISO).toLocaleDateString(LOCALE, {
        day: "numeric", month: "short", year: "numeric",
    });
}

/** Lo vendido en un período (pedidos entregados) y cuánto de eso ya se cobró. */
function Ventas() {
    const navigate = useNavigate();

    // Rango activo — por defecto "Hoy"
    const [rangoIdx, setRangoIdx] = useState(0);
    const [desdeCustom, setDesdeCustom] = useState("");
    const [hastaCustom, setHastaCustom] = useState("");

    const esCustom = rangoIdx === 3;
    const desde = esCustom ? desdeCustom : RANGOS[rangoIdx].desde();
    const hasta = esCustom ? hastaCustom : RANGOS[rangoIdx].hasta();

    const { data, loading, error } = useIngresos(desde, hasta);

    return (
        <>
            {/* Selector de rango */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {RANGOS.map((r, i) => (
                    <button
                        key={r.label}
                        onClick={() => setRangoIdx(i)}
                        className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-95 active:duration-100 ${
                            rangoIdx === i
                                ? "bg-pink-600 text-white"
                                : "bg-white text-gray-700 ring-1 ring-black/10"
                        }`}
                    >
                        {r.label}
                    </button>
                ))}
            </div>

            {/* Selector de fechas custom */}
            {esCustom && (
                <div className="animate-rise-in flex gap-3">
                    <div className="min-w-0 flex-1">
                        <label htmlFor="ingresos-desde" className="text-sm text-gray-500 mb-1 block">Desde</label>
                        <input
                            type="date"
                            id="ingresos-desde"
                            value={desdeCustom}
                            max={hastaCustom || hoy()}
                            onChange={(e) => setDesdeCustom(e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                        />
                    </div>
                    <div className="min-w-0 flex-1">
                        <label htmlFor="ingresos-hasta" className="text-sm text-gray-500 mb-1 block">Hasta</label>
                        <input
                            type="date"
                            id="ingresos-hasta"
                            value={hastaCustom}
                            min={desdeCustom}
                            max={hoy()}
                            onChange={(e) => setHastaCustom(e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                        />
                    </div>
                </div>
            )}

            {/* Card resumen */}
            {loading && (
                <div className="bg-white rounded-2xl ring-1 ring-black/5 p-6 space-y-2">
                    <Skeleton className="h-8 w-1/2" />
                    <Skeleton className="h-4 w-1/3" />
                </div>
            )}

            {error && !loading && (
                <div className="bg-red-50 rounded-2xl p-4 text-center">
                    <p className="text-sm text-red-700">{error}</p>
                </div>
            )}

            {data && !loading && (
                <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
                    <div className="space-y-5">
                        {/* Total destacado */}
                        <div className="animate-rise-in bg-white rounded-2xl ring-1 ring-black/5 p-5">
                            <p className="text-sm text-gray-500 uppercase tracking-wide font-medium mb-1">
                                Vendido en el período
                            </p>
                            <p className="text-4xl font-bold tracking-[-0.02em] text-brand-purple-700 tabular-nums">
                                {SIMBOLO_MONEDA}{Number(data.total).toFixed(2)}
                            </p>
                            <p className="text-sm text-gray-500 mt-1">
                                {data.cantidad} pedido{data.cantidad !== 1 ? "s" : ""} entregado{data.cantidad !== 1 ? "s" : ""}
                            </p>
                            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-gray-100 pt-4">
                                <div>
                                    <dt className="text-base text-gray-600">Cobrado</dt>
                                    <dd className="text-2xl font-bold text-emerald-700 tabular-nums">
                                        {formatoDinero(data.cobrado)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-base text-gray-600">Por cobrar</dt>
                                    <dd
                                        className={`text-2xl font-bold tabular-nums ${
                                            data.porCobrar > 0 ? "text-amber-700" : "text-gray-900"
                                        }`}
                                    >
                                        {formatoDinero(data.porCobrar)}
                                    </dd>
                                </div>
                            </dl>
                            <RepartoCobros reparto={data.reparto} cobrado={data.cobrado} />
                        </div>

                        {/* Desglose por tipo — pedidos con opciones o con producto del catálogo */}
                        {Object.values(data.desglosePorTipo).some((b) => b.cantidad > 0) && (
                            <div className="animate-rise-in bg-white rounded-2xl ring-1 ring-black/5 p-4">
                                <p className="text-sm text-gray-500 uppercase tracking-wide font-medium mb-3">
                                    Por tipo de producto
                                </p>
                                <div className="grid grid-cols-3 gap-2">
                                    {TIPOS_PRODUCTO.map((t) => {
                                        const Icon = TIPO_PRODUCTO_ICON[t];
                                        const bucket = data.desglosePorTipo[t];
                                        return (
                                            <div key={t} className="text-center">
                                                <Icon className="mx-auto h-5 w-5 text-gray-500" />
                                                <p className="mt-1 text-sm font-bold text-gray-900 tabular-nums">
                                                    {SIMBOLO_MONEDA}{bucket.total.toFixed(2)}
                                                </p>
                                                <p className="text-sm text-gray-500">
                                                    {TIPO_PRODUCTO_LABEL[t]} ({bucket.cantidad})
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                                {/* Falta si el servidor es anterior a los pedidos con varias cosas. */}
                                {(data.desglosePorTipo.MIXTO?.cantidad ?? 0) > 0 && (
                                    <p className="mt-3 text-center text-sm text-gray-700">
                                        Mixto ({data.desglosePorTipo.MIXTO!.cantidad}):{" "}
                                        <strong className="tabular-nums">{formatoDinero(data.desglosePorTipo.MIXTO!.total)}</strong>, de pedidos con más
                                        de un tipo
                                    </p>
                                )}
                                <p className="mt-3 text-sm text-gray-600 text-center">
                                    No incluye pedidos escritos a mano sin producto del catálogo
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Lista de pedidos */}
                    <section className="space-y-2">
                        <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide px-1">
                            Detalle
                        </p>

                        {data.pedidos.length === 0 ? (
                            <div className="text-center py-10">
                                <CakeIcon className="mx-auto h-10 w-10 text-gray-300" />
                                <p className="text-gray-500 text-sm mt-2">
                                    Sin ingresos en este período
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {data.pedidos.map((p, i) => (
                                    <button
                                        key={p.id}
                                        onClick={() => navigate(`/panel/pedidos/${p.id}`)}
                                        style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
                                        className="animate-rise-in w-full text-left bg-white rounded-2xl ring-1 ring-black/5 px-4 py-3 transition-[background-color,transform] duration-150 ease-out active:scale-[0.985] active:duration-100 active:bg-gray-50"
                                    >
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-900 truncate">
                                                    {p.cliente.nombre}
                                                </p>
                                                <p className="text-sm text-gray-500 truncate">
                                                    {enUnaLinea(p.descripcion)}
                                                </p>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <p className="text-sm font-bold text-gray-900">
                                                    {formatoDinero(p.precio)}
                                                </p>
                                                {saldo(p.precio, p.abono) > 0 && (
                                                    <p className="text-sm font-semibold text-amber-700">
                                                        Debe {formatoDinero(saldo(p.precio, p.abono))}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1">
                                            Entrega programada {formatFecha(p.fechaEntrega)}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}

export default function Ingresos() {
    usePageTitle("Ingresos");
    // En la URL para que "Volver" desde un pedido regrese a la misma pestaña.
    const [params, setParams] = useSearchParams();
    const verPorCobrar = params.get("ver") === "por-cobrar";

    return (
        <div>
            {/* Header */}
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="max-w-lg lg:max-w-[62rem] mx-auto">
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Ingresos</h1>
                    <div className="mt-3 flex rounded-xl bg-gray-100 p-1 lg:max-w-lg">
                        {[
                            { label: "Ventas", activo: !verPorCobrar, ver: "" },
                            { label: "Por cobrar", activo: verPorCobrar, ver: "?ver=por-cobrar" },
                        ].map((t) => (
                            <button
                                key={t.label}
                                type="button"
                                aria-pressed={t.activo}
                                onClick={() => setParams(t.ver, { replace: true })}
                                className={`flex-1 rounded-lg py-3 text-base font-semibold transition-[color,background-color,box-shadow] duration-200 ease-out ${
                                    t.activo ? "bg-white text-gray-900 shadow-sm ring-1 ring-black/5" : "text-gray-600"
                                }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-5">
                {verPorCobrar ? <PorCobrar /> : <Ventas />}
                <div className="h-6" />
            </main>
        </div>
    );
}
