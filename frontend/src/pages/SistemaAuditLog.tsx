import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import {
    useAuditLog,
    METODOS_AUDIT,
    FILTROS_VACIOS,
    type FiltrosAudit,
    type AuditLogFila,
} from "../hooks/useAuditLog";
import { SistemaLayout } from "../components/SistemaLayout";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { RefreshIcon } from "../components/icons";
import { describirAccion, describirResultado, type Resultado } from "../lib/auditoria";
import { LOCALE } from "../negocio";

const inputBase =
    "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25";

const etiqueta = "mb-1 block text-sm font-medium text-gray-700";

const TONO: Record<Resultado["tono"], string> = {
    ok: "bg-green-50 text-green-800",
    aviso: "bg-amber-50 text-amber-800",
    error: "bg-red-50 text-red-700",
};

// Lo que se consulta casi siempre, a un toque. El resto está en "Más filtros".
const VISTAS = [
    { id: "todo", nombre: "Todo", filtros: FILTROS_VACIOS },
    { id: "ingresos", nombre: "Ingresos", filtros: { ...FILTROS_VACIOS, ruta: "/auth/login" } },
    { id: "fallos", nombre: "Lo que falló", filtros: { ...FILTROS_VACIOS, soloFallos: true } },
] as const;

/** Quién hizo la acción, distinguiendo "sin sesión" de "usuario eliminado". */
function Autor({ fila }: { fila: AuditLogFila }) {
    if (fila.usuarioEmail) {
        return <span className="font-medium text-gray-700">{fila.usuarioEmail}</span>;
    }
    if (fila.usuarioId !== null) {
        return (
            <span className="italic text-gray-600">
                Usuario eliminado (#{fila.usuarioId})
            </span>
        );
    }
    return <span className="italic text-gray-600">Sin sesión</span>;
}

const formatoFechaHora = (iso: string) =>
    new Date(iso).toLocaleString(LOCALE, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });

export default function SistemaAuditLog() {
    usePageTitle("Actividad");

    // Los filtros se editan en un borrador y recién se aplican al confirmar:
    // tipear en "ruta" no debe disparar una consulta por tecla.
    const [parametros] = useSearchParams();
    const [vista, setVista] = useState<string | null>(
        () => VISTAS.find((v) => v.id === parametros.get("ver"))?.id ?? "todo"
    );
    const inicial = VISTAS.find((v) => v.id === vista)?.filtros ?? FILTROS_VACIOS;
    const [borrador, setBorrador] = useState<FiltrosAudit>(inicial);
    const [aplicados, setAplicados] = useState<FiltrosAudit>(inicial);
    const [page, setPage] = useState(1);

    const { filas, total, pageSize, loading, error, refetch } = useAuditLog(aplicados, page);

    const totalPaginas = Math.max(1, Math.ceil(total / pageSize));
    const desdeFila = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const hastaFila = Math.min(page * pageSize, total);
    const hayFiltros = Object.values(aplicados).some((v) => v !== "" && v !== false);

    const aplicar = () => {
        setPage(1); // un filtro nuevo siempre arranca en la primera página
        setVista(null);
        setAplicados(borrador);
    };

    const elegirVista = (v: (typeof VISTAS)[number]) => {
        setPage(1);
        setVista(v.id);
        setBorrador(v.filtros);
        setAplicados(v.filtros);
    };

    const set = (campo: keyof FiltrosAudit, valor: string) =>
        setBorrador((f) => ({ ...f, [campo]: valor }));

    return (
        <SistemaLayout>
            <section className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Actividad</h2>
                        <p className="mt-0.5 text-sm text-gray-600">
                            Cambios, ingresos y fallos de los últimos 90 días.
                        </p>
                    </div>
                    <IconButton
                        type="button"
                        onClick={refetch}
                        aria-label="Recargar"
                        className="shrink-0"
                    >
                        <RefreshIcon className="h-4 w-4" />
                    </IconButton>
                </div>

                {/* ─── Filtros ─── */}
                <div className="flex flex-wrap gap-1.5">
                    {VISTAS.map((v) => (
                        <button
                            key={v.id}
                            type="button"
                            onClick={() => elegirVista(v)}
                            aria-pressed={vista === v.id}
                            className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.97] active:duration-100 ${
                                vista === v.id ? "bg-pink-700 text-white" : "bg-gray-200/70 text-gray-700"
                            }`}
                        >
                            {v.nombre}
                        </button>
                    ))}
                </div>

                <details className="rounded-2xl bg-white ring-1 ring-black/5">
                    <summary className="flex min-h-12 cursor-pointer items-center px-4 text-base font-medium text-gray-700">
                        Más filtros
                    </summary>
                    <div className="space-y-3 px-4 pb-4">
                    <div>
                        <label htmlFor="f-email" className={etiqueta}>
                            Usuario
                        </label>
                        <input
                            id="f-email"
                            type="text"
                            value={borrador.email}
                            onChange={(e) => set("email", e.target.value)}
                            placeholder="Parte del nombre"
                            className={inputBase}
                        />
                    </div>

                    <div>
                        <label htmlFor="f-ruta" className={etiqueta}>
                            Ruta
                        </label>
                        <input
                            id="f-ruta"
                            type="text"
                            value={borrador.ruta}
                            onChange={(e) => set("ruta", e.target.value)}
                            placeholder="Ej. /admin/usuarios"
                            className={inputBase}
                        />
                    </div>

                    <div>
                        <label htmlFor="f-metodo" className={etiqueta}>
                            Método
                        </label>
                        <select
                            id="f-metodo"
                            value={borrador.metodo}
                            onChange={(e) => set("metodo", e.target.value)}
                            className={inputBase}
                        >
                            <option value="">Todos</option>
                            {METODOS_AUDIT.map((m) => (
                                <option key={m} value={m}>
                                    {m}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label htmlFor="f-desde" className={etiqueta}>
                                Desde
                            </label>
                            <input
                                id="f-desde"
                                type="date"
                                value={borrador.desde}
                                onChange={(e) => set("desde", e.target.value)}
                                className={inputBase}
                            />
                        </div>
                        <div>
                            <label htmlFor="f-hasta" className={etiqueta}>
                                Hasta
                            </label>
                            <input
                                id="f-hasta"
                                type="date"
                                value={borrador.hasta}
                                onChange={(e) => set("hasta", e.target.value)}
                                className={inputBase}
                            />
                        </div>
                    </div>

                        <Button type="button" size="sm" fullWidth onClick={aplicar}>
                            Aplicar filtros
                        </Button>
                    </div>
                </details>

                {/* ─── Resultados ─── */}
                {!loading && !error && (
                    <p className="px-1 text-sm text-gray-600">
                        {total === 0
                            ? hayFiltros
                                ? "Ningún registro coincide con esos filtros."
                                : "Todavía no hay registros."
                            : `Mostrando ${desdeFila}-${hastaFila} de ${total}`}
                    </p>
                )}

                <div className="divide-y divide-gray-100 rounded-2xl ring-1 ring-black/5 bg-white">
                    {loading && (
                        <div className="space-y-3 p-4">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                            <Skeleton className="h-4 w-2/3" />
                            <Skeleton className="h-4 w-1/3" />
                        </div>
                    )}

                    {!loading && error && <p className="p-4 text-sm text-red-700">{error}</p>}

                    {!loading && !error && filas.length === 0 && (
                        <p className="p-4 text-sm text-gray-600">Sin resultados.</p>
                    )}

                    {!loading &&
                        !error &&
                        filas.map((fila) => {
                            const accion = describirAccion(fila.metodo, fila.ruta);
                            const esIngreso = fila.ruta === "/auth/login";
                            const resultado = describirResultado(fila.estado, esIngreso);
                            const fallo = resultado !== null && resultado.tono !== "ok";
                            return (
                                <div key={fila.id} className="space-y-1 px-4 py-3">
                                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                        <p className="min-w-0 break-words text-base text-gray-900">
                                            {accion ?? (
                                                <code className="text-sm">
                                                    {fila.metodo} {fila.ruta}
                                                </code>
                                            )}
                                        </p>
                                        {fallo && (
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONO[resultado.tono]}`}>
                                                {resultado.texto}
                                            </span>
                                        )}
                                    </div>
                                    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-gray-600">
                                        <Autor fila={fila} />
                                        <span aria-hidden>·</span>
                                        <span>{formatoFechaHora(fila.creadoEn)}</span>
                                        {fila.ip && (
                                            <>
                                                <span aria-hidden>·</span>
                                                <span className="tabular-nums">{fila.ip}</span>
                                            </>
                                        )}
                                    </p>
                                </div>
                            );
                        })}
                </div>

                {/* ─── Paginación ─── */}
                {!loading && !error && total > 0 && (
                    <div className="flex items-center justify-between gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page <= 1}
                        >
                            Anterior
                        </Button>
                        <span className="text-sm text-gray-600">
                            Página {page} de {totalPaginas}
                        </span>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
                            disabled={page >= totalPaginas}
                        >
                            Siguiente
                        </Button>
                    </div>
                )}
            </section>
        </SistemaLayout>
    );
}
