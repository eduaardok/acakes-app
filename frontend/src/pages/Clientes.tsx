import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useClientes } from "../hooks/useClientes";
import { usePageTitle } from "../hooks/usePageTitle";
import { IconButton } from "../components/IconButton";
import { formatoTelefono } from "../lib/telefono";
import { Skeleton } from "../components/Skeleton";
import { UserIcon } from "../components/icons";

export default function Clientes() {
    usePageTitle("Clientes");
    const navigate = useNavigate();
    const [q, setQ] = useState("");
    const { clientes, total, loading, error, hayMas, cargarMas } = useClientes(q);

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="max-w-lg mx-auto">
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
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-gray-50"
                    />
                </div>
            </header>

            <main className="px-4 py-4 max-w-lg mx-auto">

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
                        <p className="text-sm text-gray-500 font-medium uppercase tracking-wide px-1">
                            {total} cliente{total !== 1 ? "s" : ""}
                        </p>
                        {clientes.map((c) => (
                            <button
                                key={c.id}
                                onClick={() => navigate(`/panel/clientes/${c.id}`)}
                                className="w-full text-left bg-white rounded-2xl ring-1 ring-black/5 px-4 py-3 transition-[background-color,transform] duration-150 ease-out active:scale-[0.99] active:duration-100 active:bg-gray-50"
                            >
                                <p className="font-semibold text-gray-900">{c.nombre}</p>
                                <p className="text-sm text-gray-500 mt-0.5">{formatoTelefono(c.telefono)}</p>
                            </button>
                        ))}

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