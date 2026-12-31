import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getTodayLocalKey, addDaysLocalKey, formatFechaSelectorLabel } from "../hooks/usePedidosHoy";
import { usePedidosProximos } from "../hooks/usePedidosProximos";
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
import { REJILLA_PEDIDOS } from "../lib/rejillas";
import { ResultadosPedidos } from "../components/ResultadosPedidos";
import { ProximosPedidos } from "../components/ProximosPedidos";
import { CalendarioPedidos } from "../components/CalendarioPedidos";
import { usePageTitle } from "../hooks/usePageTitle";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { CakeIcon, RefreshIcon, SearchIcon, XIcon } from "../components/icons";

type VistaPrincipal = "proximos" | "listado" | "calendario";
type ListadoPeriodo = "día" | "semana" | "mes" | "año" | "todos";

export default function Dashboard() {
    usePageTitle("Pedidos");
    const navigate = useNavigate();
    // En la URL: al volver de un pedido, la búsqueda sigue ahí.
    const [params, setParams] = useSearchParams();
    const texto = params.get("q") ?? "";
    const buscando = params.has("q");
    const escribir = (q: string | null) => setParams(q === null ? {} : { q }, { replace: true });
    const [vista, setVista] = useState<VistaPrincipal>("proximos");

    const [listadoPeriodo, setListadoPeriodo] = useState<ListadoPeriodo>("semana");
    const [diaKey, setDiaKey] = useState(getTodayLocalKey);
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
            case "día":
                return { tipo: "rango", desde: diaKey, hasta: diaKey };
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
    }, [vista, listadoPeriodo, diaKey, semanaRefKey, mesAncla.y, mesAncla.m, añoAncla]);

    const proximos = usePedidosProximos(vista === "proximos");
    const listado = usePedidosListado(vista === "listado", listParams);

    // El calendario administra su propia carga dentro de CalendarioPedidos: estos
    // valores solo aplican a "proximos"/"listado".
    const activa = vista === "proximos" ? proximos : vista === "listado" ? listado : null;
    const loading = activa?.loading ?? false;
    const error = activa?.error ?? null;
    const pedidos = listado.pedidos;
    const refetch = () => void activa?.refetch();

    const listadoLabel = useMemo(() => {
        if (vista !== "listado") return "";
        switch (listadoPeriodo) {
            case "todos":
                return "Todos los pedidos";
            case "día":
                return formatFechaSelectorLabel(diaKey);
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
    }, [vista, listadoPeriodo, diaKey, semanaRefKey, mesAncla.y, mesAncla.m, añoAncla]);

    const canPrevNextListado = listadoPeriodo !== "todos";

    const goPrevListado = () => {
        switch (listadoPeriodo) {
            case "día":
                setDiaKey((k) => addDaysLocalKey(k, -1));
                break;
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
            case "día":
                setDiaKey((k) => addDaysLocalKey(k, 1));
                break;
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
        <div>
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
                <div className="max-w-lg lg:max-w-[62rem] mx-auto">
                    <div className="flex items-center justify-between">
                        <h1 className="text-2xl font-bold tracking-[-0.01em] text-gray-900">Pedidos</h1>
                        <div className="flex items-center gap-1">
                            <IconButton
                                onClick={() => escribir(buscando ? null : "")}
                                aria-label={buscando ? "Cerrar la búsqueda" : "Buscar pedidos"}
                                className="bg-gray-100 text-gray-700 hover:bg-gray-200"
                            >
                                {buscando ? <XIcon className="h-5 w-5" /> : <SearchIcon />}
                            </IconButton>
                            {!buscando && vista !== "calendario" && (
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

                    {buscando ? (
                        <input
                            type="search"
                            autoFocus={!texto}
                            value={texto}
                            onChange={(e) => escribir(e.target.value)}
                            aria-label="Buscar pedidos"
                            placeholder="Cliente, teléfono o qué pidió"
                            className="mt-3 w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 lg:max-w-lg"
                        />
                    ) : (
                        <>
                    <div className="mt-3 flex rounded-xl bg-gray-100 p-1 lg:max-w-lg">
                        <button
                            type="button"
                            onClick={() => setVista("proximos")}
                            aria-pressed={vista === "proximos"}
                            className={`flex-1 py-3 text-base font-semibold rounded-lg transition-[color,background-color,box-shadow] duration-200 ease-out ${
                                vista === "proximos"
                                    ? "bg-white text-gray-900 shadow-sm ring-1 ring-black/5"
                                    : "text-gray-600"
                            }`}
                        >
                            Próximos
                        </button>
                        <button
                            type="button"
                            onClick={() => setVista("listado")}
                            aria-pressed={vista === "listado"}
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
                            aria-pressed={vista === "calendario"}
                            className={`flex-1 py-3 text-base font-semibold rounded-lg transition-[color,background-color,box-shadow] duration-200 ease-out ${
                                vista === "calendario"
                                    ? "bg-white text-gray-900 shadow-sm ring-1 ring-black/5"
                                    : "text-gray-600"
                            }`}
                        >
                            Calendario
                        </button>
                    </div>

                    {vista === "listado" && (
                        <div className="mt-3 space-y-3 lg:max-w-lg">
                            <div className="flex flex-wrap gap-1.5">
                                {(
                                    [
                                        ["día", "Día"],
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
                                        aria-pressed={listadoPeriodo === id}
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
                        </>
                    )}
                </div>
            </header>

            <main className="px-4 py-4 max-w-lg lg:max-w-5xl mx-auto">
                {buscando ? (
                    <ResultadosPedidos texto={texto} />
                ) : (
                    <>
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
                        <p className="text-sm text-red-700">{error}</p>
                        <button
                            onClick={refetch}
                            className="mt-3 text-sm font-medium text-red-700 underline"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {vista === "proximos" && !loading && !error && (
                    <ProximosPedidos
                        pedidos={proximos.pedidos}
                        despues={proximos.despues}
                        onVerCalendario={() => setVista("calendario")}
                    />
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

                {vista === "listado" && !loading && !error && pedidos.length === 0 && (
                    <div className="text-center py-16">
                        <CakeIcon className="mx-auto h-10 w-10 text-gray-300" />
                        <p className="text-gray-500 mt-3">
                            {listadoPeriodo === "día" ? "No hay pedidos para este día" : "No hay pedidos en este periodo"}
                        </p>
                    </div>
                )}

                {vista === "listado" && !loading && !error && pedidos.length > 0 && (
                    <div className="space-y-3">
                        <div className={REJILLA_PEDIDOS}>
                            {pedidos.map((pedido, i) => (
                                <PedidoCard
                                    key={pedido.id}
                                    pedido={pedido}
                                    onClick={() => navigate(`/panel/pedidos/${pedido.id}`)}
                                    mostrarFechaDeEntrega={listadoPeriodo !== "día"}
                                    animationDelayMs={Math.min(i, 8) * 35}
                                />
                            ))}
                        </div>

                        {listado.hayMas && (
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
                    </>
                )}
            </main>
        </div>
    );
}
