import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export const METODOS_AUDIT = ["GET", "POST", "PATCH", "PUT", "DELETE"] as const;
export type MetodoAudit = (typeof METODOS_AUDIT)[number];

export interface AuditLogFila {
    id: number;
    ruta: string;
    metodo: string;
    ip: string | null;
    userAgent: string | null;
    usuarioId: number | null;
    /** Código HTTP; null en registros antiguos. */
    estado?: number | null;
    creadoEn: string;
    /**
     * null en dos casos distintos, que se distinguen por usuarioId:
     * sin usuarioId fue una petición sin sesión (ej. un ingreso con un usuario que no existe);
     * con usuarioId, el usuario ya fue eliminado y su id quedó en el rastro.
     */
    usuarioEmail: string | null;
}

export interface FiltrosAudit {
    email: string;
    ruta: string;
    metodo: string;
    desde: string;
    hasta: string;
    /** true: solo lo rechazado o con error. */
    soloFallos: boolean;
}

export const FILTROS_VACIOS: FiltrosAudit = {
    email: "",
    ruta: "",
    metodo: "",
    desde: "",
    hasta: "",
    soloFallos: false,
};

interface Respuesta {
    data: AuditLogFila[];
    total: number;
    page: number;
    pageSize: number;
}

// Auditoría contra /admin/audit-log. A diferencia de los otros hooks de la
// sección, este es solo lectura y con filtros + paginación del servidor: el
// pageSize lo fija el backend, no se manda desde acá.
export function useAuditLog(filtros: FiltrosAudit, page: number) {
    const [filas, setFilas] = useState<AuditLogFila[]>([]);
    const [total, setTotal] = useState(0);
    const [pageSize, setPageSize] = useState(50);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const { email, ruta, metodo, desde, hasta, soloFallos } = filtros;

    const cargar = useCallback(async () => {
        setLoading(true);
        setError(null);

        const qs = new URLSearchParams();
        if (email.trim()) qs.set("email", email.trim());
        if (ruta.trim()) qs.set("ruta", ruta.trim());
        if (metodo) qs.set("metodo", metodo);
        if (desde) qs.set("desde", desde);
        if (hasta) qs.set("hasta", hasta);
        if (soloFallos) qs.set("resultado", "fallo");
        qs.set("page", String(page));

        try {
            const res = await api.get<Respuesta>(`/admin/audit-log?${qs.toString()}`);
            setFilas(res.data);
            setTotal(res.total);
            setPageSize(res.pageSize);
        } catch (err) {
            // El backend valida fechas y método, y su mensaje explica qué está mal.
            setError(err instanceof Error ? err.message : "No se pudo cargar la auditoría.");
            setFilas([]);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    }, [email, ruta, metodo, desde, hasta, soloFallos, page]);

    useEffect(() => {
        cargar();
    }, [cargar]);

    return { filas, total, pageSize, loading, error, refetch: cargar };
}
