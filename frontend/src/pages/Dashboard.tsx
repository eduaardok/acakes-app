import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    usePedidosDelDia,
    getTodayLocalKey,
    addDaysLocalKey,
    formatFechaSelectorLabel,
    compareFechaKeyToHoy,
} from "../hooks/usePedidosHoy";
import { usePedidosListado, type ListadoParams } from "../hooks/usePedidosListado";
import {
    mondayKeyFromAnyDay,
    sundayFromMonday,
    monthRange,
    yearRange,
    labelRangoSemana,
    labelMesAncla,
} from "../lib/fechasPeriodo";
import { PedidoCard } from "../components/PedidoCard";
import { CalendarioPedidos } from "../components/CalendarioPedidos";
import { usePageTitle } from "../hooks/usePageTitle";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { CakeIcon, RefreshIcon } from "../components/icons";

type VistaPrincipal = "dia" | "listado" | "calendario";
type ListadoPeriodo = "semana" | "mes" | "año" | "todos";

function mensajeListaVaciaDia(fechaKey: string): string {
    const when = compareFechaKeyToHoy(fechaKey);
    if (when === "today") return "No hay pedidos para hoy";
    if (when === "past") return "No hubo pedidos con entrega este día";
    return "No hay pedidos programados para este día";
}

export default function Dashboard() {
    usePageTitle("Pedidos");
    const navigate = useNavigate();
    const [vista, setVista] = useState<VistaPrincipal>("dia");
    const [fechaKey, setFechaKey] = useState(getTodayLocalKey);

    const [listadoPeriodo, setListadoPeriodo] = useState<ListadoPeriodo>("semana");
    const [semanaRefKey, setSemanaRefKey] = useState(getTodayLocalKey);
    const [mesAncla, setMesAncla] = useState(() => {
        const t = new Date();
        return { y: t.getFullYear(), m: t.getMonth() };
    });
    const [añoAncla, setAñoAncla] = useState(() => new Date().getFullYear());

    const listParams = useMemo((): ListadoParams | null => {
        if (vista !== "listado") return null;
        switch (listadoPeriodo) {
            case "todos":
                return { tipo: "todos" };
            case "semana": {
                const mon = mondayKeyFromAnyDay(semanaRefKey);
                const sun = sundayFromMonday(mon);
                return { tipo: "rango", desde: mon, hasta: sun };
            }
            case "mes": {
                const { desde, hasta } = monthRange(mesAncla.y, mesAncla.m);
                return { tipo: "rango", desde, hasta };
            }
            case "año": {
                const { desde, hasta } = yearRange(añoAncla);
                return { tipo: "rango", desde, hasta };
            }
        }
    }, [vista, listadoPeriodo, semanaRefKey, mesAncla.y, mesAncla.m, añoAncla]);

    const dia = usePedidosDelDia(fechaKey);
    const listado = usePedidosListado(vista === "listado", listParams);

    // La vista "calendario" administra su propia carga/refetch dentro de
    // CalendarioPedidos — estos valores solo aplican a "dia"/"listado".
    const loading = vista === "dia" ? dia.loading : vista === "listado" ? listado.loading : false;
    const error = vista === "dia" ? dia.error : vista === "listado" ? listado.error : null;
    const pedidos = vista === "dia" ? dia.pedidos : vista === "listado" ? listado.pedidos : [];
    const refetch = () => (vista === "dia" ? dia.refetch() : vista === "listado" ? listado.refetch() : undefined);

    const listadoLabel = useMemo(() => {
        if (vista !== "listado") return "";
        switch (listadoPeriodo) {
            case "todos":
                return "Todos los pedidos";
            case "semana": {
                const mon = mondayKeyFromAnyDay(semanaRefKey);
                const sun = sundayFromMonday(mon);
                return labelRangoSemana(mon, sun);
            }
            case "mes":
                return labelMesAncla(mesAncla.y, mesAncla.m);
            case "año":
                return String(añoAncla);
        }
    }, [vista, listadoPeriodo, semanaRefKey, mesAncla.y, mesAncla.m, añoAncla]);

    const canPrevNextListado = listadoPeriodo !== "todos";

    const goPrevListado = () => {
        switch (listadoPeriodo) {
            case "semana":
                setSemanaRefKey((k) => addDaysLocalKey(k, -7));
                break;
            case "mes":
                setMesAncla(({ y, m }) =>
                    m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }
                );
                break;
            case "año":
                setAñoAncla((y) => y - 1);
                break;
        }
    };

    const goNextListado = () => {
        switch (listadoPeriodo) {
            case "semana":
                setSemanaRefKey((k) => addDaysLocalKey(k, 7));
                break;
            case "mes":
                setMesAncla(({ y, m }) =>
                    m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }
                );
                break;
            case "año":
                setAñoAncla((y) => y + 1);
                break;
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
                <div className="max-w-lg mx-auto">
                    <div className="flex items-center justify-between">
                        <h1 className="text-2xl font-bold tracking-[-0.01em] text-gray-900">Pedidos</h1>
                        <div className="flex items-center gap-1">
                            {vista !== "calendario" && (
                                <IconButton
                                    onClick={refetch}
                                    disabled={loading}
                                    spinning={loading}
                                    aria-label="Recargar pedidos"
                                    className="bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700"
                                >
                                    <RefreshIcon />
                                </IconButton>
                            )}
                        </div>
                    </div>

                    <div className="mt-3 flex rounded-xl bg-gray-100 p-1">
                        <button
                            type="button"
                            onClick={() => setVista("dia")}
                            className={`flex-1 py-3 text-base font-semibold rounded-lg transition-[color,background-color,box-shadow] duration-200 ease-out ${
                                vista === "dia"
                                    ? "bg-white text-gray-900 shadow-sm ring-1 ring-black/5"
                                    : "text-gray-600"
                            }`}
                        >
                            Hoy
                        </button>
                        <button
                            type="button"
                            onClick={() => setVista("listado")}
                            className={`flex-1 py-3 text-base font-semibold rounded-lg transition-[color,background-color,box-shadow] duration-200 ease-out ${
                                vista === "listado"
                                    ? "bg-white text-gray-900 shadow-sm ring-1 ring-black/5"
                                    : "text-gray-600"
                            }`}
                        >
                            Lista
                        </button>
                        <button
                            type="button"
                            onClick={() => setVista("calendario")}
                            className={`flex-1 py-3 text-base font-semibold rounded-lg transition-[color,background-color,box-shadow] duration-200 ease-out ${
                                vista === "calendario"
                                    ? "bg-white text-gray-900 shadow-sm ring-1 ring-black/5"
                                    : "text-gray-600"
                            }`}
                        >
                            Calendario
                        </button>
                    </div>

                    {vista === "dia" && (
                        <div className="mt-3 flex items-center gap-1">
                            <IconButton
                                className="shrink-0"
                                onClick={() => setFechaKey((k) => addDaysLocalKey(k, -1))}
                                aria-label="Día anterior"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="20"
                                    height="20"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d="M15 18l-6-6 6-6" />
                                </svg>
                            </IconButton>
                            <p className="min-w-0 flex-1 text-center text-base font-semibold text-gray-800">
                                {formatFechaSelectorLabel(fechaKey)}
                            </p>
                            <IconButton
                                className="shrink-0"
                                onClick={() => setFechaKey((k) => addDaysLocalKey(k, 1))}
                                aria-label="Día siguiente"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="20"
                                    height="20"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d="M9 18l6-6-6-6" />
                                </svg>
                            </IconButton>
                        </div>
                    )}

                    {vista === "listado" && (
                        <div className="mt-3 space-y-3">
                            <div className="flex flex-wrap gap-1.5">
                                {(
                                    [
                                        ["semana", "Semana"],
                                        ["mes", "Mes"],
                                        ["año", "Año"],
                                        ["todos", "Todos"],
                                    ] as const
                                ).map(([id, label]) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setListadoPeriodo(id)}
                                        className={`rounded-full px-4 py-2 text-sm font-semibold transition-[color,background-color,transform] duration-150 ease-out active:scale-95 active:duration-100 ${
                                            listadoPeriodo === id
                                                ? "bg-pink-700 text-white"
                                                : "bg-gray-100 text-gray-700"
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-1">
                                <IconButton
                                    className="shrink-0"
                                    onClick={goPrevListado}
                                    disabled={!canPrevNextListado}
                                    aria-label="Periodo anterior"
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="20"
                                        height="20"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M15 18l-6-6 6-6" />
                                    </svg>
                                </IconButton>
                                <p className="min-w-0 flex-1 text-center text-base font-semibold text-gray-800 leading-snug px-1">
                                    {listadoLabel}
                                </p>
                                <IconButton
                                    className="shrink-0"
                                    onClick={goNextListado}
                                    disabled={!canPrevNextListado}
                                    aria-label="Periodo siguiente"
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="20"
                                        height="20"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M9 18l6-6-6-6" />
                                    </svg>
                                </IconButton>
                            </div>
                        </div>
                    )}
                </div>
            </header>

            <main className="px-4 py-4 max-w-lg mx-auto">
                {vista === "calendario" && <CalendarioPedidos />}

                {vista !== "calendario" && loading && (
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div
                                key={i}
                                className="bg-white rounded-2xl ring-1 ring-black/5 p-4 min-h-[72px]"
                            >
                                <div className="flex justify-between gap-3">
                                    <div className="flex-1 space-y-2">
                                        <Skeleton className="h-4 w-2/3" />
                                        <Skeleton className="h-3 w-1/2" />
                                    </div>
                                    <div className="space-y-2 items-end">
                                        <Skeleton className="h-3 w-12" />
                                        <Skeleton className="h-4 w-16" />
                                    </div>
                                </div>
                                <Skeleton className="mt-3 h-5 rounded-full w-20" />
                            </div>
                        ))}
                    </div>
                )}

                {vista !== "calendario" && error && !loading && (
                    <div className="bg-red-50 rounded-2xl p-4 text-center">
                        <p className="text-sm text-red-600">{error}</p>
                        <button
                            onClick={refetch}
                            className="mt-3 text-sm font-medium text-red-700 underline"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {!loading && !error && vista === "listado" && (
                    <div className="flex justify-end mb-3">
                        <span
                            className="inline-flex items-center rounded-full bg-pink-100 px-3 py-1.5 text-sm font-semibold text-pink-800"
                            aria-live="polite"
                        >
                            {pedidos.length} pedido{pedidos.length !== 1 ? "s" : ""}
                        </span>
                    </div>
                )}

                {vista !== "calendario" && !loading && !error && pedidos.length === 0 && (
                    <div className="text-center py-16">
                        <CakeIcon className="mx-auto h-10 w-10 text-gray-300" />
                        <p className="text-gray-500 mt-3">
                            {vista === "dia"
                                ? mensajeListaVaciaDia(fechaKey)
                                : "No hay pedidos en este periodo"}
                        </p>
                    </div>
                )}

                {vista !== "calendario" && !loading && !error && pedidos.length > 0 && (
                    <div className="space-y-3">
                        {vista === "dia" && (
                            <p className="text-sm text-gray-500 font-medium uppercase tracking-wide px-1">
                                {pedidos.length} pedido{pedidos.length !== 1 ? "s" : ""}
                            </p>
                        )}
                        {pedidos.map((pedido, i) => (
                            <PedidoCard
                                key={pedido.id}
                                pedido={pedido}
                                onClick={() => navigate(`/panel/pedidos/${pedido.id}`)}
                                mostrarFechaDeEntrega={vista === "listado"}
                                animationDelayMs={Math.min(i, 8) * 35}
                            />
                        ))}

                        {vista === "listado" && listado.hayMas && (
                            <div className="pt-1 flex justify-center">
                                <button
                                    type="button"
                                    onClick={listado.cargarMas}
                                    disabled={loading}
                                    className="rounded-full bg-white px-5 py-2.5 text-base font-semibold text-pink-700 ring-1 ring-black/10 transition-[background-color,transform] duration-150 ease-out hover:bg-gray-50 active:scale-[0.97] active:duration-100 disabled:opacity-50"
                                >
                                    {loading ? "Cargando..." : "Cargar más"}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
