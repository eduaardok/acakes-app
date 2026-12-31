import { useState } from "react";
import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import {
    useResumenSistema,
    useUltimoRespaldo,
    type EstadoCatalogo,
    type Respaldo,
    type ResumenSistema,
} from "../hooks/useResumenSistema";
import { SistemaLayout } from "../components/SistemaLayout";
import { TarjetaSistema, type EstadoSistema } from "../components/TarjetaSistema";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { RefreshIcon } from "../components/icons";
import { VERSION_SITIO } from "../lib/version";
import { LOCALE } from "../negocio";

type Evaluacion = { estado: EstadoSistema; resumen: string };

// Render y Supabase están en la misma región (Virginia): lo normal son pocas decenas de ms.
const LATENCIA_ATENCION_MS = 200;
const LATENCIA_FALLA_MS = 1000;
// El monitor externo llama cada 10 minutos; Render duerme el servidor a los 15.
const PING_ATENCION_MIN = 15;
const PING_FALLA_MIN = 60;
// El respaldo corre cada noche, pero GitHub lo ha atrasado hasta 8 horas.
const RESPALDO_ATENCION_H = 36;
const RESPALDO_FALLA_H = 60;
// Planes gratuitos: Supabase da 500 MB de base y 1 GB de archivos; Render, 512 MB de memoria.
const LIMITE_BASE_MB = 500;
const LIMITE_FOTOS_MB = 1024;
const LIMITE_MEMORIA_MB = 512;
const USO_ATENCION = 0.7;
const USO_FALLA = 0.9;

const minutosDesde = (iso: string) => (Date.now() - new Date(iso).getTime()) / 60_000;

function hace(iso: string): string {
    const min = Math.round(minutosDesde(iso));
    if (min < 1) return "hace un momento";
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
}

function duracion(s: number): string {
    if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min`;
    const h = Math.floor(s / 3600);
    return h < 48 ? `${h} h` : `${Math.floor(h / 24)} días`;
}

const segunLimites = (valor: number, atencion: number, falla: number): EstadoSistema =>
    valor >= falla ? "falla" : valor >= atencion ? "atencion" : "ok";

function evaluarBase(db: ResumenSistema["db"]): Evaluacion {
    if (!db.conectada) return { estado: "falla", resumen: "Sin conexión" };
    const estado = segunLimites(db.latenciaMs, LATENCIA_ATENCION_MS, LATENCIA_FALLA_MS);
    return { estado, resumen: `${estado === "ok" ? "Conectada" : "Lenta"} · ${Math.round(db.latenciaMs)} ms` };
}

function evaluarMonitor(ping: string | null): Evaluacion {
    if (!ping) return { estado: "sinDato", resumen: "Sin visitas registradas" };
    return { estado: segunLimites(minutosDesde(ping), PING_ATENCION_MIN, PING_FALLA_MIN), resumen: `Llamó ${hace(ping)}` };
}

function evaluarCatalogo(c: EstadoCatalogo): Evaluacion {
    if (c.error) return { estado: "falla", resumen: `Falló al publicarse ${hace(c.error)}` };
    if (!c.publicadoEn) return { estado: "sinDato", resumen: "Aún no se publica desde el último arranque" };
    return { estado: "ok", resumen: `Publicado ${hace(c.publicadoEn)}` };
}

function evaluarRespaldo(r: Respaldo | null | undefined): Evaluacion {
    if (r === undefined) return { estado: "sinDato", resumen: "Consultando…" };
    if (r === null) return { estado: "sinDato", resumen: "No se pudo consultar" };
    if (!r.correcto) return { estado: "falla", resumen: `Falló ${hace(r.en)}` };
    return {
        estado: segunLimites(minutosDesde(r.en) / 60, RESPALDO_ATENCION_H, RESPALDO_FALLA_H),
        resumen: `Hecho ${hace(r.en)}`,
    };
}

function evaluarEspacio(e: ResumenSistema["espacio"]): Evaluacion {
    const usos = [
        e.bytesBase === null ? null : aMB(e.bytesBase) / LIMITE_BASE_MB,
        e.bytesFotos === null ? null : aMB(e.bytesFotos) / LIMITE_FOTOS_MB,
    ].filter((u): u is number => u !== null);
    if (usos.length === 0) return { estado: "sinDato", resumen: "No se pudo medir" };
    const mayor = Math.max(...usos);
    const estado = segunLimites(mayor, USO_ATENCION, USO_FALLA);
    return { estado, resumen: estado === "ok" ? "Con espacio de sobra" : `Usado al ${Math.round(mayor * 100)} %` };
}

function evaluarActividad(a: ResumenSistema["actividad"]): Evaluacion {
    if (!a) return { estado: "sinDato", resumen: "No se pudo medir" };
    if (a.erroresServidor7d === 0 && a.ingresosFallidos24h === 0) return { estado: "ok", resumen: "Sin novedades" };
    const partes = [
        a.erroresServidor7d > 0 && `${a.erroresServidor7d} error${a.erroresServidor7d === 1 ? "" : "es"}`,
        a.ingresosFallidos24h > 0 &&
            `${a.ingresosFallidos24h} ingreso${a.ingresosFallidos24h === 1 ? "" : "s"} fallido${a.ingresosFallidos24h === 1 ? "" : "s"}`,
    ].filter(Boolean);
    // Equivocarse un par de veces es normal; diez en un día, no.
    return { estado: a.erroresServidor7d > 0 || a.ingresosFallidos24h >= 10 ? "atencion" : "ok", resumen: partes.join(" · ") };
}

const aMB = (bytes: number) => bytes / 1024 / 1024;

function Uso({ nombre, bytes, limiteMB }: { nombre: string; bytes: number | null; limiteMB: number }) {
    if (bytes === null) return <p>{nombre}: sin dato</p>;
    const mb = aMB(bytes);
    const uso = Math.min(1, mb / limiteMB);
    const color = uso >= USO_FALLA ? "bg-red-500" : uso >= USO_ATENCION ? "bg-amber-400" : "bg-brand-purple-300";
    return (
        <div className="pt-1">
            <p className="flex justify-between gap-2">
                <span>{nombre}</span>
                <span className="tabular-nums">
                    {mb < 10 ? mb.toFixed(1) : Math.round(mb)} de {limiteMB === 1024 ? "1 GB" : `${limiteMB} MB`}
                </span>
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden>
                <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(1, uso * 100)}%` }} />
            </div>
        </div>
    );
}

const ENLACE = "inline-flex min-h-11 items-center font-medium text-pink-700 underline underline-offset-2";

export default function SistemaResumen() {
    usePageTitle("Resumen del sistema");
    const { data, loading, error, refetch, publicarCatalogo } = useResumenSistema();
    const respaldo = useUltimoRespaldo();
    const [publicando, setPublicando] = useState(false);
    const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);

    const publicar = async () => {
        setPublicando(true);
        setErrorCatalogo(null);
        try {
            await publicarCatalogo();
        } catch (err) {
            setErrorCatalogo(err instanceof Error ? err.message : "No se pudo publicar el catálogo.");
        } finally {
            setPublicando(false);
        }
    };

    const base = data && evaluarBase(data.db);
    const monitor = data && evaluarMonitor(data.ultimoPing);
    const catalogo = data && evaluarCatalogo(data.catalogo);
    const copia = evaluarRespaldo(respaldo);
    const espacio = data && evaluarEspacio(data.espacio);
    const actividad = data && evaluarActividad(data.actividad);
    const memoria: EstadoSistema = data
        ? segunLimites(data.proceso.memoriaMB / LIMITE_MEMORIA_MB, 0.8, 0.95)
        : "sinDato";

    const estados = [base, monitor, catalogo, copia, espacio, actividad].map((e) => e?.estado).concat(memoria);
    const fallas = estados.filter((e) => e === "falla").length;
    const avisos = estados.filter((e) => e === "atencion").length;
    const pendientes = fallas + avisos;

    return (
        <SistemaLayout>
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0" aria-live="polite">
                    <h2 className={`text-xl font-bold tracking-[-0.01em] ${fallas > 0 ? "text-red-700" : "text-gray-900"}`}>
                        {error
                            ? "Hay un problema"
                            : !data
                              ? "Revisando…"
                              : pendientes === 0
                                ? "Todo en orden"
                                : `${pendientes} ${pendientes === 1 ? "punto" : "puntos"} por revisar`}
                    </h2>
                    {data && (
                        <p className="text-sm text-gray-600">
                            Revisado a las{" "}
                            {new Date(data.generadoEn).toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" })}
                        </p>
                    )}
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={refetch} loading={loading} className="shrink-0">
                    {!loading && <RefreshIcon className="h-4 w-4" />}
                    Actualizar
                </Button>
            </div>

            {loading && !data && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <Skeleton key={i} className="h-28 rounded-2xl" />
                    ))}
                </div>
            )}

            {error && !loading && (
                <p role="alert" className="rounded-2xl bg-red-50 p-4 text-base text-red-700">
                    {error}
                </p>
            )}

            {data && base && monitor && catalogo && espacio && actividad && (
                <>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <TarjetaSistema titulo="Base de datos" {...base}>
                            {data.latencias.length > 0 && (
                                <p>
                                    Últimas 24 h: {Math.round(Math.min(...data.latencias.map((l) => l.ms)))} a{" "}
                                    {Math.round(Math.max(...data.latencias.map((l) => l.ms)))} ms
                                </p>
                            )}
                        </TarjetaSistema>

                        <TarjetaSistema titulo="Catálogo público" {...catalogo}>
                            {data.catalogo.productos !== null && <p>{data.catalogo.productos} productos</p>}
                            {errorCatalogo && (
                                <p role="alert" className="text-red-700">
                                    {errorCatalogo}
                                </p>
                            )}
                            <Button type="button" variant="secondary" size="sm" fullWidth loading={publicando} onClick={publicar} className="mt-2">
                                {publicando ? "Publicando…" : "Publicar de nuevo"}
                            </Button>
                        </TarjetaSistema>

                        <TarjetaSistema titulo="Respaldo nocturno" {...copia}>
                            {respaldo ? (
                                <a href={respaldo.enlace} target="_blank" rel="noopener noreferrer" className={ENLACE}>
                                    Ver en GitHub
                                </a>
                            ) : (
                                respaldo === null && <p>Revísalo en GitHub, en la pestaña Actions.</p>
                            )}
                        </TarjetaSistema>

                        <TarjetaSistema titulo="Últimos eventos" {...actividad}>
                            <p>Errores de 7 días e ingresos fallidos de 24 h</p>
                            <Link to="/panel/sistema/audit-log?ver=fallos" className={ENLACE}>
                                Ver lo que falló
                            </Link>
                        </TarjetaSistema>

                        <TarjetaSistema titulo="Espacio" {...espacio}>
                            <Uso nombre="Base" bytes={data.espacio.bytesBase} limiteMB={LIMITE_BASE_MB} />
                            <Uso nombre="Fotos" bytes={data.espacio.bytesFotos} limiteMB={LIMITE_FOTOS_MB} />
                        </TarjetaSistema>

                        <TarjetaSistema titulo="Monitor externo" {...monitor}>
                            <p>Lo mantiene despierto cron-job.org, cada 10 min.</p>
                        </TarjetaSistema>

                        <TarjetaSistema
                            titulo="Servidor"
                            estado={memoria}
                            resumen={`Encendido hace ${duracion(data.proceso.uptimeSegundos)}`}
                        >
                            <p>
                                Memoria: {data.proceso.memoriaMB} de {LIMITE_MEMORIA_MB} MB
                            </p>
                            <p>
                                Versión: servidor <code>{data.proceso.version ?? "—"}</code> · sitio{" "}
                                <code>{VERSION_SITIO || "—"}</code>
                            </p>
                        </TarjetaSistema>
                    </div>

                    {data.totales && (
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:grid-cols-4">
                            {(
                                [
                                    ["Pedidos", data.totales.pedidos],
                                    ["Clientes", data.totales.clientes],
                                    ["Productos", data.totales.productos],
                                    ["Cotizaciones a WhatsApp, 30 días", data.totales.cotizar30d],
                                ] as const
                            ).map(([nombre, valor]) => (
                                <div key={nombre} className="flex flex-col-reverse justify-end">
                                    <dt className="text-sm text-gray-600">{nombre}</dt>
                                    <dd className="text-2xl font-bold tabular-nums text-brand-purple-700">{valor}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </>
            )}
        </SistemaLayout>
    );
}
