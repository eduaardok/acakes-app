import { usePageTitle } from "../hooks/usePageTitle";
import { useSalud, type Salud } from "../hooks/useSalud";
import { SistemaLayout } from "../components/SistemaLayout";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { RefreshIcon } from "../components/icons";
import { LOCALE } from "../negocio";

type Estado = "ok" | "atencion" | "falla" | "sinDato";

const PUNTO: Record<Estado, string> = {
    ok: "bg-green-500",
    atencion: "bg-amber-400",
    falla: "bg-red-500",
    sinDato: "bg-gray-300",
};

const TEXTO_ESTADO: Record<Estado, string> = {
    ok: "text-green-700",
    atencion: "text-amber-700",
    falla: "text-red-700",
    sinDato: "text-gray-600",
};

// Umbrales: Render (Virginia) <-> Supabase (São Paulo) ronda los 150-250 ms
// en condiciones normales; pasado el medio segundo algo anda mal.
const LATENCIA_ATENCION_MS = 500;
const LATENCIA_FALLA_MS = 2000;

// El cron corre una vez al día (13:00 UTC). Más de 26 h sin corrida ya es
// una corrida perdida; más de 50 h, dos.
const CRON_ATENCION_H = 26;
const CRON_FALLA_H = 50;

// El monitor pega cada pocos minutos: 15 min sin ping es raro, 1 h es que
// se cayó (o Render durmió el proceso, que para el caso es lo mismo).
const KEEPALIVE_ATENCION_MIN = 15;
const KEEPALIVE_FALLA_MIN = 60;

const horasDesde = (iso: string) => (Date.now() - new Date(iso).getTime()) / 36e5;

const hace = (iso: string) => {
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 6e4);
    if (min < 1) return "hace menos de un minuto";
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 48) return `hace ${h} h`;
    return `hace ${Math.round(h / 24)} días`;
};

const formatoFechaHora = (iso: string) =>
    new Date(iso).toLocaleString(LOCALE, {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });

const uptimeLegible = (s: number) => {
    if (s < 60) return `${s} s`;
    if (s < 3600) return `${Math.floor(s / 60)} min`;
    const h = Math.floor(s / 3600);
    const d = Math.floor(h / 24);
    return d > 0 ? `${d} d ${h % 24} h` : `${h} h ${Math.floor((s % 3600) / 60)} min`;
};

function Indicador({
    titulo,
    estado,
    resumen,
    detalle,
}: {
    titulo: string;
    estado: Estado;
    resumen: string;
    detalle?: React.ReactNode;
}) {
    return (
        <div className="animate-rise-in rounded-2xl ring-1 ring-black/5 bg-white p-4">
            <div className="flex items-center gap-2">
                <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${PUNTO[estado]}`}
                    aria-hidden
                />
                <p className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {titulo}
                </p>
            </div>
            <p className={`mt-2 text-sm font-semibold ${TEXTO_ESTADO[estado]}`}>{resumen}</p>
            {detalle && <div className="mt-1 space-y-0.5 text-xs text-gray-600">{detalle}</div>}
        </div>
    );
}

// ─── Evaluación de cada componente ───────────────────

function evaluarDb(db: Salud["db"]): { estado: Estado; resumen: string } {
    if (!db.conectada) return { estado: "falla", resumen: "Sin conexión" };
    if (db.latenciaMs >= LATENCIA_FALLA_MS) return { estado: "falla", resumen: `Muy lenta · ${db.latenciaMs} ms` };
    if (db.latenciaMs >= LATENCIA_ATENCION_MS) return { estado: "atencion", resumen: `Lenta · ${db.latenciaMs} ms` };
    return { estado: "ok", resumen: `Conectada · ${db.latenciaMs} ms` };
}

function evaluarCron(c: Salud["ultimoCronNotificaciones"]): { estado: Estado; resumen: string } {
    if (!c) return { estado: "sinDato", resumen: "Sin corridas registradas" };
    const h = horasDesde(c.en);
    if (h >= CRON_FALLA_H) return { estado: "falla", resumen: `Última corrida ${hace(c.en)}` };
    if (h >= CRON_ATENCION_H) return { estado: "atencion", resumen: `Última corrida ${hace(c.en)}` };
    return { estado: "ok", resumen: `Corrió ${hace(c.en)}` };
}

function evaluarKeepalive(pings: string[]): { estado: Estado; resumen: string } {
    if (pings.length === 0) return { estado: "sinDato", resumen: "Sin pings registrados" };
    const min = horasDesde(pings[0]) * 60;
    if (min >= KEEPALIVE_FALLA_MIN) return { estado: "falla", resumen: `Último ping ${hace(pings[0])}` };
    if (min >= KEEPALIVE_ATENCION_MIN) return { estado: "atencion", resumen: `Último ping ${hace(pings[0])}` };
    return { estado: "ok", resumen: `Último ping ${hace(pings[0])}` };
}

function evaluarCache(c: Salud["cache"]): { estado: Estado; resumen: string } {
    const lecturas = c.hits + c.misses;
    if (lecturas === 0) return { estado: "sinDato", resumen: "Sin lecturas todavía" };
    const tasa = Math.round((c.hits / lecturas) * 100);
    // Un cache que no acierta no está "roto", pero tampoco está ayudando.
    return { estado: tasa >= 30 ? "ok" : "atencion", resumen: `${tasa}% de aciertos` };
}

export default function SistemaSalud() {
    usePageTitle("Salud del sistema");
    const { data, loading, error, refetch } = useSalud();

    return (
        <SistemaLayout>
            <section className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Salud del sistema
                        </h2>
                        <p className="mt-1 text-xs text-gray-600">
                            Medido en este instante. No se actualiza solo: pulsa refrescar.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={refetch}
                        loading={loading}
                        className="shrink-0"
                    >
                        <RefreshIcon className="h-4 w-4" />
                        Refrescar
                    </Button>
                </div>

                {loading && !data && (
                    <div className="space-y-3">
                        <Skeleton className="h-20 rounded-2xl" />
                        <Skeleton className="h-20 rounded-2xl" />
                        <Skeleton className="h-20 rounded-2xl" />
                        <Skeleton className="h-20 rounded-2xl" />
                    </div>
                )}

                {!loading && error && (
                    <div className="rounded-2xl bg-red-50 p-4 text-center">
                        <p className="text-sm text-red-700">{error}</p>
                    </div>
                )}

                {data && !error && (
                    <div className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
                        {(() => {
                            const db = evaluarDb(data.db);
                            const cron = evaluarCron(data.ultimoCronNotificaciones);
                            const ka = evaluarKeepalive(data.ultimosCronsKeepalive);
                            const cache = evaluarCache(data.cache);
                            return (
                                <>
                                    <Indicador
                                        titulo="Base de datos"
                                        estado={db.estado}
                                        resumen={db.resumen}
                                        detalle={
                                            <>
                                                <p>SELECT 1 contra Supabase, cronometrado en este request.</p>
                                                {(() => {
                                                    const h = data.historialLatenciaDb ?? [];
                                                    if (h.length === 0) return <p>Historial: aún sin muestras (una cada 10 min con el keep-alive activo).</p>;
                                                    const ms = h.map((m) => m.ms);
                                                    const prom = Math.round(ms.reduce((a, b) => a + b, 0) / ms.length);
                                                    return (
                                                        <p>
                                                            Últimas {h.length} muestras · mín {Math.min(...ms)} ms · prom {prom} ms · máx {Math.max(...ms)} ms
                                                        </p>
                                                    );
                                                })()}
                                            </>
                                        }
                                    />

                                    <Indicador
                                        titulo="Cron de notificaciones"
                                        estado={cron.estado}
                                        resumen={cron.resumen}
                                        detalle={
                                            data.ultimoCronNotificaciones ? (
                                                <>
                                                    <p>{formatoFechaHora(data.ultimoCronNotificaciones.en)}</p>
                                                    <p>
                                                        {data.ultimoCronNotificaciones.fechasNotificadas} fecha
                                                        {data.ultimoCronNotificaciones.fechasNotificadas !== 1 && "s"}{" "}
                                                        notificada
                                                        {data.ultimoCronNotificaciones.fechasNotificadas !== 1 && "s"}{" "}
                                                        en esa corrida
                                                    </p>
                                                </>
                                            ) : (
                                                <p>Corre a las 08:00 (hora del negocio). Se registra desde este deploy.</p>
                                            )
                                        }
                                    />

                                    <Indicador
                                        titulo="Monitor keep-alive"
                                        estado={ka.estado}
                                        resumen={ka.resumen}
                                        detalle={
                                            data.ultimosCronsKeepalive.length > 0 ? (
                                                data.ultimosCronsKeepalive.map((p) => (
                                                    <p key={p}>{formatoFechaHora(p)}</p>
                                                ))
                                            ) : (
                                                <p>Se registra desde este deploy.</p>
                                            )
                                        }
                                    />

                                    <Indicador
                                        titulo="Cache en memoria"
                                        estado={cache.estado}
                                        resumen={cache.resumen}
                                        detalle={
                                            <>
                                                <p>
                                                    {data.cache.hits} aciertos · {data.cache.misses} fallos ·{" "}
                                                    {data.cache.entradas} entrada
                                                    {data.cache.entradas !== 1 && "s"} · TTL {data.cache.ttlSegundos} s
                                                </p>
                                                <p>
                                                    Catálogo {data.cache.porInstancia.catalogo.entradas} · Producto{" "}
                                                    {data.cache.porInstancia.productoDetalle.entradas}
                                                </p>
                                            </>
                                        }
                                    />

                                    <Indicador
                                        titulo="Proceso backend"
                                        estado="ok"
                                        resumen={`Arriba hace ${uptimeLegible(data.procesoBackend.uptimeSegundos)}`}
                                        detalle={
                                            <p>
                                                {data.procesoBackend.memoriaMB} MB en memoria ·{" "}
                                                {data.procesoBackend.heapUsadoMB} MB de heap
                                            </p>
                                        }
                                    />
                                </>
                            );
                        })()}

                        <p className="px-1 text-xs text-gray-600">
                            Snapshot de{" "}
                            {new Date(data.generadoEn).toLocaleTimeString(LOCALE, {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                            })}
                        </p>
                    </div>
                )}
            </section>
        </SistemaLayout>
    );
}
