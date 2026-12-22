import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

/** Días marcados como llenos. `alternar` guarda y actualiza la lista. */
export function useFechasLlenas() {
    const [llenas, setLlenas] = useState<Set<string>>(new Set());
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelado = false;
        api.get<string[]>("/pedidos/fechas-llenas")
            .then((dias) => {
                if (!cancelado) setLlenas(new Set(dias));
            })
            .catch(() => {
                if (!cancelado) setError("No se pudieron cargar los días llenos.");
            });
        return () => {
            cancelado = true;
        };
    }, []);

    const alternar = useCallback(
        async (dia: string) => {
            const estaba = llenas.has(dia);
            setGuardando(true);
            setError(null);
            try {
                if (estaba) await api.del(`/pedidos/fechas-llenas/${dia}`);
                else await api.put(`/pedidos/fechas-llenas/${dia}`, {});
                setLlenas((previas) => {
                    const nuevas = new Set(previas);
                    if (estaba) nuevas.delete(dia);
                    else nuevas.add(dia);
                    return nuevas;
                });
            } catch (err) {
                setError(err instanceof Error ? err.message : "No se pudo guardar.");
            } finally {
                setGuardando(false);
            }
        },
        [llenas]
    );

    return { llenas, alternar, guardando, error };
}
