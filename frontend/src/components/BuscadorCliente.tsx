// frontend/src/components/BuscadorCliente.tsx
import { useState } from "react";
import { api } from "../lib/api";
import { useClienteBusqueda } from "../hooks/useClienteBusqueda";
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import { CampoTelefono } from "./CampoTelefono";
import { ClienteExistente } from "./ClienteExistente";
import { corregirNombre } from "../lib/nombre";
import { detectarTelefono, formatoTelefono, MENSAJE_TELEFONO_INVALIDO } from "../lib/telefono";

interface Props {
    onClienteSeleccionado: (cliente: ClienteResumen) => void;
    /** id del campo, para asociarlo a su <label>. */
    id?: string;
}

export function BuscadorCliente({ onClienteSeleccionado, id }: Props) {
    const { query, setQuery, resultados, buscando } = useClienteBusqueda();

    // Estado para crear cliente nuevo inline
    const [mostrarFormNuevo, setMostrarFormNuevo] = useState(false);
    const [nuevoNombre, setNuevoNombre] = useState("");
    const [nuevoTelefono, setNuevoTelefono] = useState("");
    const [nuevaNota, setNuevaNota] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [errorCrear, setErrorCrear] = useState<string | null>(null);

    const handleSeleccionar = (cliente: ClienteResumen) => {
        onClienteSeleccionado(cliente);
        setQuery("");
    };

    // Lo que ya escribió al buscar no se vuelve a pedir.
    const abrirFormNuevo = () => {
        const texto = query.trim();
        if (/^[\d\s()+.-]+$/.test(texto)) setNuevoTelefono(texto);
        else setNuevoNombre(corregirNombre(texto));
        setErrorCrear(null);
        setMostrarFormNuevo(true);
    };

    const handleCrearCliente = async () => {
        if (!nuevoNombre.trim() || !nuevoTelefono.trim()) {
            setErrorCrear("Nombre y teléfono son obligatorios");
            return;
        }
        if (!detectarTelefono(nuevoTelefono)) {
            setErrorCrear(MENSAJE_TELEFONO_INVALIDO);
            return;
        }

        setGuardando(true);
        setErrorCrear(null);

        try {
            const cliente = await api.post<ClienteResumen>("/clientes", {
                nombre: corregirNombre(nuevoNombre),
                referencia: nuevaNota.trim() || undefined,
                telefono: nuevoTelefono.trim(),
            });
            onClienteSeleccionado(cliente);
            // Limpiar el form
            setMostrarFormNuevo(false);
            setNuevoNombre("");
            setNuevoTelefono("");
            setNuevaNota("");
        } catch (err) {
            setErrorCrear(err instanceof Error ? err.message : "Error al crear cliente");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="space-y-3">
            {/* Campo de búsqueda */}
            <div className="relative">
                <input
                    id={id}
                    type="text"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setMostrarFormNuevo(false);
                    }}
                    placeholder="Buscar por nombre o teléfono..."
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                />
                {buscando && (
                    <span className="absolute right-3 top-3 text-sm text-gray-500">
                        Buscando...
                    </span>
                )}
            </div>

            {/* Resultados de búsqueda */}
            {resultados.length > 0 && (
                <ul className="bg-white ring-1 ring-black/5 rounded-xl divide-y divide-gray-50 shadow-sm">
                    {resultados.map((c) => (
                        <li key={c.id}>
                            <button
                                type="button"
                                onClick={() => handleSeleccionar(c)}
                                className="w-full text-left px-4 py-3 hover:bg-pink-50 active:bg-pink-100 transition-colors"
                            >
                                <p className="text-base font-medium text-gray-900">{c.nombre}</p>
                                {c.referencia && <p className="text-base text-gray-600">{c.referencia}</p>}
                                <p className="text-sm text-gray-500">{formatoTelefono(c.telefono)}</p>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {/* Sin resultados + opción de crear */}
            {query.trim().length >= 2 && !buscando && !mostrarFormNuevo && (
                <button
                    type="button"
                    onClick={abrirFormNuevo}
                    className="min-h-11 px-1 text-base font-semibold text-pink-700 underline"
                >
                    + Crear cliente nuevo
                </button>
            )}

            {query.trim().length >= 2 && !buscando && resultados.length === 0 && !mostrarFormNuevo && (
                <p className="text-sm text-gray-500 px-1">No se encontraron clientes</p>
            )}

            {/* Formulario inline de cliente nuevo */}
            {mostrarFormNuevo && (
                <div className="bg-pink-50 border border-pink-100 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-pink-600 uppercase tracking-wide">
                        Cliente nuevo
                    </p>
                    <input
                        type="text"
                        value={nuevoNombre}
                        onChange={(e) => setNuevoNombre(e.target.value)}
                        onBlur={() => setNuevoNombre(corregirNombre)}
                        autoCapitalize="words"
                        aria-label="Nombre completo"
                        placeholder="Nombre completo"
                        className="w-full border border-pink-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                    />
                    <CampoTelefono
                        value={nuevoTelefono}
                        onChange={(v) => {
                            setNuevoTelefono(v);
                            setErrorCrear(null);
                        }}
                    />
                    <ClienteExistente telefono={nuevoTelefono} textoBoton="Usar este cliente" onElegir={handleSeleccionar} />
                    <input
                        type="text"
                        value={nuevaNota}
                        onChange={(e) => setNuevaNota(e.target.value)}
                        maxLength={80}
                        aria-label="Nota para reconocerlo (opcional)"
                        placeholder="Nota para reconocerlo (opcional)"
                        className="w-full border border-pink-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                    />
                    <p className="-mt-1 px-0.5 text-sm text-gray-600">Ej: La esposa de X. El cliente no la ve.</p>
                    {errorCrear && (
                        <p role="alert" className="text-sm text-red-700">{errorCrear}</p>
                    )}
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setMostrarFormNuevo(false)}
                            className="flex-1 py-3 rounded-xl border border-gray-200 text-sm text-gray-500 bg-white"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            onClick={handleCrearCliente}
                            disabled={guardando}
                            className="flex-1 py-3 rounded-xl bg-pink-600 text-white text-sm font-medium disabled:opacity-50"
                        >
                            {guardando ? "Guardando..." : "Guardar"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}