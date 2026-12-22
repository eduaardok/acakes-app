// frontend/src/pages/NuevoPedido.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { BuscadorCliente } from "../components/BuscadorCliente";
import { BuscadorProducto, type ProductoVinculado } from "../components/BuscadorProducto";
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import { usePageTitle } from "../hooks/usePageTitle";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";

export default function NuevoPedido() {
    usePageTitle("Nuevo pedido");
    const navigate = useNavigate();

    // Cliente seleccionado
    const [cliente, setCliente] = useState<ClienteResumen | null>(null);

    // Producto del catálogo vinculado (opcional)
    const [producto, setProducto] = useState<ProductoVinculado | null>(null);

    // Campos del pedido
    const [descripcion, setDescripcion] = useState("");
    const [precio, setPrecio] = useState("");
    const [abono, setAbono] = useState("");
    const [fechaEntrega, setFechaEntrega] = useState("");
    const [notas, setNotas] = useState("");

    // UI
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        // Validación mínima
        if (!cliente) {
            setError("Selecciona un cliente");
            return;
        }
        if (!descripcion.trim()) {
            setError("La descripción es obligatoria");
            return;
        }
        if (!precio || isNaN(Number(precio)) || Number(precio) <= 0) {
            setError("Ingresa un precio válido");
            return;
        }
        if (!fechaEntrega) {
            setError("La fecha de entrega es obligatoria");
            return;
        }
        const abonoNum = abono === "" ? 0 : Number(abono);
        if (Number.isNaN(abonoNum) || abonoNum < 0 || abonoNum > Number(precio)) {
            setError("El abono debe estar entre $0 y el precio");
            return;
        }

        setError(null);
        setGuardando(true);

        try {
            const creado = await api.post<{ id: number }>("/pedidos", {
                clienteId: cliente.id,
                productoId: producto?.id,
                descripcion: descripcion.trim(),
                precio: Number(precio),
                abono: abonoNum,
                fechaEntrega: new Date(fechaEntrega).toISOString(),
                notas: notas.trim() || undefined,
                // estado omitido → el backend asigna BORRADOR por defecto
            });
            // Al detalle, no a "Hoy": si la entrega es otro día, ahí no aparecería y
            // parecería que no se guardó. replace: "Volver" no regresa al formulario.
            navigate(`/panel/pedidos/${creado.id}`, { replace: true, state: { recienCreado: true } });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al guardar el pedido");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg mx-auto">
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
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Nuevo pedido</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg mx-auto space-y-6">

                {/* Sección: Cliente */}
                <section className="space-y-2">
                    <label htmlFor="pedido-cliente" className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
                        Cliente
                    </label>

                    {/* Cliente ya seleccionado */}
                    {cliente ? (
                        <div className="bg-pink-50 border border-pink-200 rounded-xl px-4 py-3 flex items-center justify-between">
                            <div>
                                <p className="text-base font-medium text-gray-900">{cliente.nombre}</p>
                                <p className="text-sm text-gray-500">{cliente.telefono}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCliente(null)}
                                className="text-sm text-gray-500 underline"
                            >
                                Cambiar
                            </button>
                        </div>
                    ) : (
                        <BuscadorCliente id="pedido-cliente" onClienteSeleccionado={setCliente} />
                    )}
                </section>

                {/* Sección: Producto del catálogo (opcional) */}
                <section className="space-y-2">
                    <label htmlFor="pedido-producto" className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
                        Vincular a producto del catálogo (opcional)
                    </label>
                    <BuscadorProducto
                        id="pedido-producto"
                        value={producto}
                        onChange={(p) => {
                            setProducto(p);
                            // Sugerencia útil, no reemplazo: solo autocompleta si la
                            // descripción sigue vacía — el admin la puede editar o
                            // borrar libremente después.
                            if (p && !descripcion.trim()) setDescripcion(p.nombre);
                        }}
                    />
                </section>

                {/* Sección: Datos del pedido */}
                <section className="space-y-4">
                    <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
                        Detalle del pedido
                    </h2>

                    <div>
                        <label htmlFor="pedido-descripcion" className="mb-1 block text-base font-medium text-gray-800">¿Qué pidió?</label>
                        <textarea
                            id="pedido-descripcion"
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            placeholder="Ej: Torta de chocolate 3 pisos para 20 personas"
                            rows={3}
                            className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white resize-none"
                        />
                    </div>

                    <div>
                        <label htmlFor="pedido-precio" className="mb-1 block text-base font-medium text-gray-800">Precio total</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-base">$</span>
                            <input
                                type="number"
                                inputMode="decimal"
                                id="pedido-precio"
                            value={precio}
                                onChange={(e) => setPrecio(e.target.value)}
                                placeholder="0.00"
                                min="0"
                                step="0.01"
                                className="w-full border border-gray-300 rounded-xl pl-9 pr-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="pedido-abono" className="mb-1 block text-base font-medium text-gray-800">¿Cuánto abonó?</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-base">$</span>
                            <input
                                type="number"
                                inputMode="decimal"
                                id="pedido-abono"
                            value={abono}
                                onChange={(e) => setAbono(e.target.value)}
                                placeholder="0.00"
                                min="0"
                                step="0.01"
                                className="w-full border border-gray-300 rounded-xl pl-9 pr-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                            />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {[
                                { label: "Sin abono", valor: () => "" },
                                { label: "La mitad", valor: () => (Number(precio) > 0 ? String(Math.round(Number(precio) * 50) / 100) : "") },
                                { label: "Pagado completo", valor: () => (Number(precio) > 0 ? String(Number(precio)) : "") },
                            ].map((o) => (
                                <button
                                    key={o.label}
                                    type="button"
                                    onClick={() => setAbono(o.valor())}
                                    className="rounded-full bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 transition-[background-color,transform] duration-150 ease-out active:scale-95 active:bg-gray-200"
                                >
                                    {o.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label htmlFor="pedido-fecha" className="mb-1 block text-base font-medium text-gray-800">Fecha y hora de entrega</label>
                        <input
                            type="datetime-local"
                            id="pedido-fecha"
                            value={fechaEntrega}
                            onChange={(e) => setFechaEntrega(e.target.value)}
                            className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white"
                        />
                    </div>

                    <div>
                        <textarea
                            value={notas}
                            onChange={(e) => setNotas(e.target.value)}
                            aria-label="Notas adicionales (opcional)"
                            placeholder="Notas adicionales (opcional)"
                            rows={2}
                            className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white resize-none"
                        />
                    </div>
                </section>

                {/* Error */}
                {error && (
                    <div role="alert" className="bg-red-50 rounded-xl p-3 text-center">
                        <p className="text-sm text-red-600">{error}</p>
                    </div>
                )}

                {/* Botón guardar */}
                <Button type="button" onClick={handleSubmit} loading={guardando} fullWidth>
                    {guardando ? "Guardando..." : "Guardar pedido"}
                </Button>

                {/* Espacio para que el botón no quede pegado al borde en iPhone */}
                <div className="h-6" />
            </main>
        </div>
    );
}