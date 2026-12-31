import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { PedidoHoy } from "./usePedidosHoy";

interface Respuesta {
    pedidos: PedidoHoy[];
    total: number;
}

/** Tope de resultados: con más que eso conviene escribir otra palabra, no bajar por la lista. */
export const MAX_RESULTADOS = 50;
const MIN_LETRAS = 2;

/** Pedidos de cualquier fecha y estado que contienen lo escrito, del más reciente al más antiguo. */
export function useBuscarPedidos(texto: string) {
    const q = texto.trim();
    const activa = q.length >= MIN_LETRAS;
    const [hecha, setHecha] = useState<{ q: string; datos: Respuesta | null } | null>(null);

    useEffect(() => {
        if (!activa) return;
        let cancelado = false;
        const espera = setTimeout(() => {
            api.get<Respuesta>(`/pedidos?q=${encodeURIComponent(q)}&pageSize=${MAX_RESULTADOS}`)
                .then((datos) => {
                    // Una respuesta lenta de lo escrito antes no debe pisar la actual.
                    if (!cancelado) setHecha({ q, datos });
                })
                .catch(() => {
                    if (!cancelado) setHecha({ q, datos: null });
                });
        }, 350);
        return () => {
            cancelado = true;
            clearTimeout(espera);
        };
    }, [q, activa]);

    const lista = activa && hecha?.q === q ? hecha : null;
    return {
        activa,
        buscando: activa && !lista,
        error: lista !== null && lista.datos === null,
        pedidos: lista?.datos?.pedidos ?? [],
        total: lista?.datos?.total ?? 0,
    };
}
