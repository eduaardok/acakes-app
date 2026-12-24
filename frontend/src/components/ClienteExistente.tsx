import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import { detectarTelefono } from "../lib/telefono";

interface Props {
    telefono: string;
    textoBoton: string;
    onElegir: (cliente: ClienteResumen) => void;
}

/** Al completar un número válido, avisa si ya es de un cliente y deja elegirlo. */
export function ClienteExistente({ telefono, textoBoton, onElegir }: Props) {
    const [hallado, setHallado] = useState<{ telefono: string; cliente: ClienteResumen } | null>(null);
    const formato = detectarTelefono(telefono)?.formato;

    useEffect(() => {
        if (!formato) return;
        let cancelado = false;
        const espera = setTimeout(() => {
            api.get<ClienteResumen | null>(`/clientes/por-telefono?telefono=${encodeURIComponent(telefono.trim())}`)
                .then((cliente) => {
                    if (!cancelado) setHallado(cliente && { telefono: formato, cliente });
                })
                // Es una ayuda: si falla, el servidor igual rechaza el repetido al guardar.
                .catch(() => {});
        }, 250);
        return () => {
            cancelado = true;
            clearTimeout(espera);
        };
    }, [formato, telefono]);

    if (!hallado || hallado.telefono !== formato) return null;
    return (
        <div role="status" className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
            <p className="text-base text-amber-900">
                Ese número ya es de <strong>{hallado.cliente.nombre}</strong>.
            </p>
            <button
                type="button"
                onClick={() => onElegir(hallado.cliente)}
                className="mt-2 min-h-12 w-full rounded-xl bg-amber-900 px-4 text-base font-semibold text-white active:scale-[0.98]"
            >
                {textoBoton}
            </button>
        </div>
    );
}
