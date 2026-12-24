import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import { usePageTitle } from "../hooks/usePageTitle";
import { CampoTelefono } from "../components/CampoTelefono";
import { ClienteExistente } from "../components/ClienteExistente";
import { detectarTelefono, MENSAJE_TELEFONO_INVALIDO } from "../lib/telefono";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";

export default function NuevoCliente() {
    usePageTitle("Nuevo cliente");
    const navigate = useNavigate();

    const [nombre, setNombre] = useState("");
    const [telefono, setTelefono] = useState("");
    const [email, setEmail] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        if (!nombre.trim() || !telefono.trim()) {
            setError("Nombre y teléfono son obligatorios");
            return;
        }
        if (!detectarTelefono(telefono)) {
            setError(MENSAJE_TELEFONO_INVALIDO);
            return;
        }

        setError(null);
        setGuardando(true);

        try {
            const cliente = await api.post<ClienteResumen>("/clientes", {
                nombre: nombre.trim(),
                telefono: telefono.trim(),
                email: email.trim() || undefined,
            });
            navigate(`/panel/clientes/${cliente.id}`, { replace: true });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al crear cliente");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="min-h-dvh bg-gray-50">
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg lg:max-w-[40rem] mx-auto">
                    <IconButton onClick={() => navigate(-1)} className="-ml-2" aria-label="Volver">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </IconButton>
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Nuevo cliente</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-2xl mx-auto space-y-4">
                <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                        Datos del cliente
                    </h2>
                    <input
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        aria-label="Nombre completo"
                        placeholder="Nombre completo"
                        autoComplete="name"
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                    />
                    <CampoTelefono value={telefono} onChange={setTelefono} />
                    <ClienteExistente
                        telefono={telefono}
                        textoBoton="Ver cliente"
                        onElegir={(c) => navigate(`/panel/clientes/${c.id}`, { replace: true })}
                    />
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        aria-label="Email (opcional)"
                        placeholder="Email (opcional)"
                        autoComplete="email"
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                    />
                </section>

                {error && (
                    <div className="bg-red-50 rounded-xl p-3 text-center">
                        <p className="text-sm text-red-700">{error}</p>
                    </div>
                )}

                <Button type="button" onClick={handleSubmit} loading={guardando} fullWidth>
                    {guardando ? "Guardando..." : "Guardar cliente"}
                </Button>

                <div className="h-6" />
            </main>
        </div>
    );
}
