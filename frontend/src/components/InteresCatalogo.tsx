import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { fechaDiaCorta } from "../lib/fechaPedido";

interface Interes {
    dias: number;
    total: number;
    /** null: todavía no hay cotizaciones abiertas que contar. */
    abiertas?: { desde: string; total: number; siguieron: number } | null;
    productos: { id: number; nombre: string; cantidad: number }[];
}

/** Cuántas cotizaciones siguieron a WhatsApp desde el sitio y qué pasteles generan más interés. */
export function InteresCatalogo() {
    const navigate = useNavigate();
    const [interes, setInteres] = useState<Interes | null>(null);

    useEffect(() => {
        let cancelado = false;
        api.get<Interes>("/productos/interes")
            .then((res) => {
                if (!cancelado) setInteres(res);
            })
            .catch(() => {
                // Dato complementario: si falla, la lista de productos sigue sirviendo.
            });
        return () => {
            cancelado = true;
        };
    }, []);

    if (!interes) return null;
    return (
        <section className="mb-5 rounded-2xl bg-white p-5 ring-1 ring-black/5">
            <h2 className="text-base text-gray-600">Cotizaron por WhatsApp en los últimos {interes.dias} días</h2>
            <p className="text-4xl font-bold tracking-[-0.02em] text-gray-900 tabular-nums">
                {interes.total} {interes.total === 1 ? "vez" : "veces"}
            </p>
            {interes.abiertas && (
                <p className="mt-1 text-base text-gray-600">
                    Desde el {fechaDiaCorta(interes.abiertas.desde)}, {interes.abiertas.siguieron} de {interes.abiertas.total} que
                    abrieron la cotización siguieron a WhatsApp.
                </p>
            )}
            {interes.productos.length > 0 && (
                <ol className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
                    {interes.productos.map((p) => (
                        <li key={p.id}>
                            <button
                                type="button"
                                onClick={() => navigate(`/panel/productos/${p.id}`)}
                                className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-base active:bg-gray-50"
                            >
                                <span className="truncate text-gray-800">{p.nombre}</span>
                                <span className="shrink-0 font-semibold text-gray-900 tabular-nums">{p.cantidad}</span>
                            </button>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
