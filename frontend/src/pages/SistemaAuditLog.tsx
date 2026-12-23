import { useState } from "react";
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
import { LOCALE } from "../negocio";

const inputBase =
    "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25";

const etiqueta = "mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500";

// Color por tipo de acción: lectura en gris (ruido de fondo), creación en
// verde, modificación en ámbar, borrado en rojo — lo destructivo salta a la
// vista al escanear la lista.
const COLOR_METODO: Record<string, string> = {
    GET: "bg-gray-100 text-gray-600",
    POST: "bg-green-50 text-green-700",
    PATCH: "bg-amber-50 text-amber-700",
    PUT: "bg-amber-50 text-amber-700",
    DELETE: "bg-red-50 text-red-700",
};

function MetodoBadge({ metodo }: { metodo: string }) {
    return (
        <span
            className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                COLOR_METODO[metodo] ?? "bg-gray-100 text-gray-600"
            }`}
        >
            {metodo}
        </span>
    );
}

/** Quién hizo la acción, distinguiendo "sin sesión" de "usuario eliminado". */
function Autor({ fila }: { fila: AuditLogFila }) {
    if (fila.usuarioEmail) {
        return <span className="truncate text-gray-700">{fila.usuarioEmail}</span>;
    }
    if (fila.usuarioId !== null) {
        return (
            <span className="truncate italic text-gray-600">
                Usuario eliminado (#{fila.usuarioId})
            </span>
        );
    }
    return <span className="truncate italic text-gray-600">Sin sesión</span>;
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
    usePageTitle("Audit log");

    // Los filtros se editan en un borrador y recién se aplican al confirmar:
    // tipear en "ruta" no debe disparar una consulta por tecla.
    const [borrador, setBorrador] = useState<FiltrosAudit>(FILTROS_VACIOS);
    const [aplicados, setAplicados] = useState<FiltrosAudit>(FILTROS_VACIOS);
    const [page, setPage] = useState(1);

    const { filas, total, pageSize, loading, error, refetch } = useAuditLog(aplicados, page);

    const totalPaginas = Math.max(1, Math.ceil(total / pageSize));
    const desdeFila = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const hastaFila = Math.min(page * pageSize, total);
    const hayFiltros = Object.values(aplicados).some((v) => v !== "");

    const aplicar = () => {
        setPage(1); // un filtro nuevo siempre arranca en la primera página
        setAplicados(borrador);
    };

    const limpiar = () => {
        setPage(1);
        setBorrador(FILTROS_VACIOS);
        setAplicados(FILTROS_VACIOS);
    };

    const set = (campo: keyof FiltrosAudit, valor: string) =>
        setBorrador((f) => ({ ...f, [campo]: valor }));

    return (
        <SistemaLayout>
            <section className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Registro de auditoría
                        </h2>
                        <p className="mt-1 text-xs text-gray-600">
                            Cambios hechos en el panel e intentos rechazados de los últimos 90 días.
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
                <div className="space-y-3 rounded-2xl ring-1 ring-black/5 bg-white p-4">
                    <div>
                        <label htmlFor="f-email" className={etiqueta}>
                            Usuario (email)
                        </label>
                        <input
                            id="f-email"
                            type="text"
                            value={borrador.email}
                            onChange={(e) => set("email", e.target.value)}
                            placeholder="Parte del email"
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

                    <div className="flex gap-2">
                        <Button type="button" size="sm" className="flex-1" onClick={aplicar}>
                            Aplicar filtros
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="flex-1"
                            onClick={limpiar}
                            disabled={!hayFiltros && Object.values(borrador).every((v) => v === "")}
                        >
                            Limpiar
                        </Button>
                    </div>
                </div>

                {/* ─── Resultados ─── */}
                {!loading && !error && (
                    <p className="px-1 text-xs text-gray-600">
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
                        filas.map((fila) => (
                            <div key={fila.id} className="space-y-1 px-4 py-3">
                                <div className="flex items-center gap-2">
                                    <MetodoBadge metodo={fila.metodo} />
                                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-gray-800">
                                        {fila.ruta}
                                    </span>
                                </div>
                                <div className="flex min-w-0 items-center gap-2 text-xs">
                                    <Autor fila={fila} />
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-600">
                                    <span>{formatoFechaHora(fila.creadoEn)}</span>
                                    {fila.ip && (
                                        <>
                                            <span aria-hidden>·</span>
                                            <span className="font-mono">{fila.ip}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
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
                        <span className="text-xs text-gray-500">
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
