import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { REPO_GITHUB } from "../lib/version";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export interface EstadoCatalogo {
    /** null si no se ha publicado desde que arrancó el servidor. */
    publicadoEn: string | null;
    productos: number | null;
    /** Cuándo falló el último intento; null si salió bien. */
    error: string | null;
}

/** Lo que venga en null no se pudo medir. */
export interface ResumenSistema {
    db: { conectada: boolean; latenciaMs: number };
    latencias: { en: string; ms: number }[];
    ultimoPing: string | null;
    catalogo: EstadoCatalogo;
    espacio: { bytesBase: number | null; bytesFotos: number | null };
    actividad: { ingresosFallidos24h: number; erroresServidor7d: number } | null;
    totales: { pedidos: number; clientes: number; productos: number; cotizar30d: number } | null;
    proceso: { uptimeSegundos: number; memoriaMB: number; version: string | null };
    generadoEn: string;
}

/** Con la base caída la sesión no se puede comprobar; /health sí responde y dice qué falla. */
async function explicarFallo(original: string): Promise<string> {
    try {
        const salud = (await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(10_000) }).then((r) =>
            r.json()
        )) as { db?: string };
        return salud.db === "error"
            ? "El servidor responde, pero no puede conectarse a la base de datos. Revisa el proyecto en Supabase."
            : original;
    } catch {
        return "El servidor no responde. Revisa el servicio en Render.";
    }
}

export function useResumenSistema() {
    const [data, setData] = useState<ResumenSistema | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const cargar = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await api.get<ResumenSistema>("/admin/resumen"));
        } catch (err) {
            setData(null);
            setError(await explicarFallo(err instanceof Error ? err.message : "No se pudo leer el estado del sistema."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    const publicarCatalogo = async () => {
        const catalogo = await api.post<EstadoCatalogo>("/admin/catalogo/publicar", {});
        setData((d) => (d ? { ...d, catalogo } : d));
    };

    return { data, loading, error, refetch: cargar, publicarCatalogo };
}

export interface Respaldo {
    en: string;
    correcto: boolean;
    enlace: string;
}

/**
 * Último respaldo terminado, leído de la API pública de GitHub (sin claves: el repo es público).
 * undefined = consultando; null = no se pudo saber.
 */
export function useUltimoRespaldo(): Respaldo | null | undefined {
    const [respaldo, setRespaldo] = useState<Respaldo | null | undefined>(REPO_GITHUB ? undefined : null);

    useEffect(() => {
        if (!REPO_GITHUB) return;
        let cancelado = false;
        fetch(
            `https://api.github.com/repos/${REPO_GITHUB}/actions/workflows/respaldo.yml/runs?status=completed&per_page=1`,
            { signal: AbortSignal.timeout(10_000) }
        )
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then((d: { workflow_runs?: { conclusion: string; updated_at: string; html_url: string }[] }) => {
                const ultimo = d.workflow_runs?.[0];
                if (cancelado) return;
                setRespaldo(
                    ultimo
                        ? { en: ultimo.updated_at, correcto: ultimo.conclusion === "success", enlace: ultimo.html_url }
                        : null
                );
            })
            .catch(() => {
                if (!cancelado) setRespaldo(null);
            });
        return () => {
            cancelado = true;
        };
    }, []);

    return respaldo;
}
