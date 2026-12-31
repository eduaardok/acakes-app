import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useClientes, type ClienteLista, type OrdenClientes } from "../hooks/useClientes";
import { usePageTitle } from "../hooks/usePageTitle";
import { IconButton } from "../components/IconButton";
import { formatoTelefono } from "../lib/telefono";
import { contarPedidos } from "../lib/estadoPedido";
import { Skeleton } from "../components/Skeleton";
import { UserIcon } from "../components/icons";

/** Letra bajo la que va un nombre, sin tildes; "#" si empieza con otra cosa. */
function inicial(nombre: string): string {
    const letra = nombre.trim().normalize("NFD").charAt(0).toUpperCase();
    return /[A-Z]/.test(letra) ? letra : "#";
}

/** Junta los seguidos con la misma inicial. La lista ya viene ordenada del servidor. */
function porLetra(clientes: ClienteLista[]): { letra: string; clientes: ClienteLista[] }[] {
    const grupos: { letra: string; clientes: ClienteLista[] }[] = [];
    for (const c of clientes) {
        const letra = inicial(c.nombre);
        const ultimo = grupos[grupos.length - 1];
        if (ultimo?.letra === letra) ultimo.clientes.push(c);
        else grupos.push({ letra, clientes: [c] });
    }
    return grupos;
}

const ORDENES: { valor: OrdenClientes; texto: string }[] = [
    { valor: "nombre", texto: "A–Z" },
    { valor: "recientes", texto: "Recientes" },
];

export default function Clientes() {
    usePageTitle("Clientes");
    const navigate = useNavigate();
    const [q, setQ] = useState("");
    // En la URL para que "Volver" desde un cliente conserve el orden.
    const [params, setParams] = useSearchParams();
    const orden: OrdenClientes = params.get("orden") === "recientes" ? "recientes" : "nombre";
    const { clientes, total, loading, error, hayMas, cargarMas } = useClientes(q, orden);
    const grupos = orden === "nombre" ? porLetra(clientes) : [{ letra: "", clientes }];

    return (
        <div>
            {/* Header */}
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="max-w-lg lg:max-w-[62rem] mx-auto">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Clientes</h1>
                        <IconButton
                            variant="solid"
                            onClick={() => navigate("/panel/clientes/nuevo")}
                            aria-label="Nuevo cliente"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.25"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M12 5v14M5 12h14" />
                            </svg>
                        </IconButton>
                    </div>
                    <input
                        type="text"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        aria-label="Buscar cliente por nombre o teléfono"
                        placeholder="Buscar por nombre o teléfono..."
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-gray-50 lg:max-w-lg"
                    />
                </div>
            </header>

            <main className="px-4 py-4 max-w-lg lg:max-w-5xl mx-auto">

                {/* Carga inicial */}
                {loading && clientes.length === 0 && (
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                                <Skeleton className="h-4 w-1/2" />
                                <Skeleton className="h-3 w-1/3" />
                            </div>
                        ))}
                    </div>
                )}

                {/* Error */}
                {error && !loading && (
                    <div className="bg-red-50 rounded-2xl p-4 text-center">
                        <p className="text-sm text-red-700">{error}</p>
                    </div>
                )}

                {/* Lista vacía */}
                {!loading && !error && clientes.length === 0 && (
                    <div className="text-center py-16">
                        <UserIcon className="mx-auto h-10 w-10 text-gray-300" />
                        <p className="text-gray-500 mt-3">
                            {q ? "No se encontraron clientes" : "Aún no hay clientes"}
                        </p>
                    </div>
                )}

                {/* Lista */}
                {clientes.length > 0 && (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3 px-1">
                            <p className="text-sm text-gray-500 font-medium uppercase tracking-wide">
                                {total} cliente{total !== 1 ? "s" : ""}
                            </p>
                            <div className="flex rounded-xl bg-gray-200/70 p-1" role="group" aria-label="Ordenar clientes">
                                {ORDENES.map((o) => (
                                    <button
                                        key={o.valor}
                                        type="button"
                                        aria-pressed={orden === o.valor}
                                        onClick={() => setParams(o.valor === "nombre" ? {} : { orden: o.valor }, { replace: true })}
                                        className={`min-h-10 rounded-lg px-4 text-base font-semibold transition-colors duration-150 ${
                                            orden === o.valor ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"
                                        }`}
                                    >
                                        {o.texto}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {/* En computadora las letras llenan dos o tres columnas, de arriba hacia abajo. */}
                        <div className={`space-y-3 lg:space-y-0 ${orden === "nombre" ? "lg:columns-2 lg:gap-4 xl:columns-3" : ""}`}>
                            {grupos.map((g) => (
                                <section key={g.letra} aria-label={g.letra || undefined} className="space-y-2 lg:mb-4 lg:break-inside-avoid">
                                    {g.letra && <h2 className="px-1 pt-1 text-base font-bold text-pink-700">{g.letra}</h2>}
                                    <div className={`grid grid-cols-1 gap-2 ${g.letra ? "" : "lg:grid-cols-2 xl:grid-cols-3"}`}>
                                        {g.clientes.map((c) => (
                                            <button
                                                key={c.id}
                                                onClick={() => navigate(`/panel/clientes/${c.id}`)}
                                                className="w-full text-left bg-white rounded-2xl ring-1 ring-black/5 px-4 py-3 transition-[background-color,transform] duration-150 ease-out active:scale-[0.99] active:duration-100 active:bg-gray-50"
                                            >
                                                <div className="flex items-baseline justify-between gap-3">
                                                    <p className="min-w-0 font-semibold text-gray-900">{c.nombre}</p>
                                                    {c._count && c._count.pedidos > 0 && (
                                                        <p className="shrink-0 text-sm text-gray-600">{contarPedidos(c._count.pedidos)}</p>
                                                    )}
                                                </div>
                                                {c.referencia && <p className="text-base text-gray-600">{c.referencia}</p>}
                                                <p className="text-sm text-gray-500 mt-0.5">{formatoTelefono(c.telefono)}</p>
                                            </button>
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>

                        {hayMas && (
                            <div className="pt-1 flex justify-center">
                                <button
                                    type="button"
                                    onClick={cargarMas}
                                    disabled={loading}
                                    className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-pink-600 ring-1 ring-black/10 transition-[background-color,transform] duration-150 ease-out hover:bg-gray-50 active:scale-[0.97] active:duration-100 disabled:opacity-50"
                                >
                                    {loading ? "Cargando..." : "Cargar más"}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}