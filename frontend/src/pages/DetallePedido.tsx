import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { usePedido } from "../hooks/usePedido";
import { usePedidoImagenes, type PedidoImagen } from "../hooks/usePedidoImagenes";
import { usePageTitle } from "../hooks/usePageTitle";
import type { EstadoPedido } from "../hooks/usePedidosHoy";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { Spinner } from "../components/Spinner";
import { CakeIcon, TrashIcon } from "../components/icons";
import { BuscadorProducto, type ProductoVinculado } from "../components/BuscadorProducto";
import { TIPO_PRODUCTO_LABEL } from "../lib/tipoProducto";
import { comprimirFoto } from "../lib/comprimirFoto";
import { fechaEntregaCorta } from "../lib/fechaPedido";
import { mensajeConfirmado } from "../lib/mensajesPedido";
import { formatoTelefono, whatsappClienteUrl } from "../lib/telefono";
import { WhatsAppPedido } from "../components/WhatsAppPedido";
import { aNumero, estadoPago, formatoDinero, muestraPago, PAGO_CONFIG, saldo } from "../lib/pago";

// Misma config que PedidoCard — colores por estado
const estadoConfig: Record<EstadoPedido, { label: string; bg: string; text: string }> = {
    BORRADOR:    { label: "Borrador",    bg: "bg-gray-100",    text: "text-gray-600" },
    CONFIRMADO:  { label: "Confirmado",  bg: "bg-blue-100",    text: "text-blue-700" },
    EN_PROCESO:  { label: "En proceso",  bg: "bg-yellow-100",  text: "text-yellow-700" },
    LISTO:       { label: "¡Listo!",     bg: "bg-green-100",   text: "text-green-700" },
    ENTREGADO:   { label: "Entregado",   bg: "bg-emerald-100", text: "text-emerald-700" },
    CANCELADO:   { label: "Cancelado",   bg: "bg-red-100",     text: "text-red-600" },
    NO_RETIRADO: { label: "No retirado", bg: "bg-orange-100",  text: "text-orange-700" },
};

// Camino corto: Borrador → Confirmado → Entregado. "En proceso" y "Listo" siguen
// existiendo pero quedan en "Más opciones" para no estorbar el uso diario.
const siguienteAccion: Partial<Record<EstadoPedido, { label: string; estado: EstadoPedido; color: string }>> = {
    BORRADOR:   { label: "Confirmar pedido",  estado: "CONFIRMADO", color: "bg-blue-700" },
    CONFIRMADO: { label: "Marcar entregado",  estado: "ENTREGADO",  color: "bg-emerald-700" },
    EN_PROCESO: { label: "Marcar entregado",  estado: "ENTREGADO",  color: "bg-emerald-700" },
    LISTO:      { label: "Marcar entregado",  estado: "ENTREGADO",  color: "bg-emerald-700" },
};

// Pasos intermedios opcionales (solo desde Confirmado / En proceso)
const pasosIntermedios: Partial<Record<EstadoPedido, { label: string; estado: EstadoPedido }[]>> = {
    CONFIRMADO: [
        { label: "Pasar a En proceso", estado: "EN_PROCESO" },
        { label: "Pasar a Listo", estado: "LISTO" },
    ],
    EN_PROCESO: [{ label: "Pasar a Listo", estado: "LISTO" }],
};

// Estados donde aún tiene sentido ofrecer cancelar
const puedeCancel = new Set<EstadoPedido>(["BORRADOR", "CONFIRMADO", "EN_PROCESO", "LISTO"]);

// "No lo retiró" se ofrece solo cuando ya pasó la hora de entrega: antes no tiene
// sentido y sería un botón más que se puede tocar por error.
const puedeNoRetirado = new Set<EstadoPedido>(["CONFIRMADO", "EN_PROCESO", "LISTO"]);

function yaPasoLaEntrega(fechaISO: string): boolean {
    return new Date(fechaISO).getTime() < Date.now();
}

function fechaEntregaToDatetimeLocal(iso: string): string {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DetallePedido() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    // Aviso al llegar desde "Nuevo pedido". Se quita del historial para que no
    // reaparezca al recargar o al volver a esta pantalla.
    const [recienCreado] = useState(() => Boolean((location.state as { recienCreado?: boolean } | null)?.recienCreado));
    useEffect(() => {
        if (location.state) navigate(location.pathname, { replace: true, state: null });
    }, [location.pathname, location.state, navigate]);
    const { pedido, loading, error, refetch } = usePedido(id!);
    const { imagenes, refetch: refetchImagenes } = usePedidoImagenes(id!);
    const [cambiando, setCambiando] = useState(false);
    const [errorAccion, setErrorAccion] = useState<string | null>(null);
    const [masOpciones, setMasOpciones] = useState(false);
    const [confirmandoEntrega, setConfirmandoEntrega] = useState(false);
    const [abonoAbierto, setAbonoAbierto] = useState(false);
    const [abonoInput, setAbonoInput] = useState("");
    const [guardandoPago, setGuardandoPago] = useState(false);
    const [errorPago, setErrorPago] = useState<string | null>(null);

    const [descripcionFoto, setDescripcionFoto] = useState("");
    const [subiendoFoto, setSubiendoFoto] = useState(false);
    const [errorFoto, setErrorFoto] = useState<string | null>(null);
    const [eliminandoFotoId, setEliminandoFotoId] = useState<number | null>(null);

    const [editandoPedido, setEditandoPedido] = useState(false);
    const [descripcionEdit, setDescripcionEdit] = useState("");
    const [precioEdit, setPrecioEdit] = useState("");
    const [abonoEdit, setAbonoEdit] = useState("");
    const [fechaEdit, setFechaEdit] = useState("");
    const [notasEdit, setNotasEdit] = useState("");
    const [productoEdit, setProductoEdit] = useState<ProductoVinculado | null>(null);
    const [guardandoPedido, setGuardandoPedido] = useState(false);
    const [errorEdicion, setErrorEdicion] = useState<string | null>(null);

    const pageTitle = useMemo(() => {
        if (!pedido) return "Pedido";
        const d = pedido.descripcion.trim();
        const short = d.length > 40 ? `${d.slice(0, 37)}…` : d;
        return `${pedido.cliente.nombre} — ${short}`;
    }, [pedido]);
    usePageTitle(pageTitle);

    const abrirEdicionPedido = () => {
        if (!pedido) return;
        setDescripcionEdit(pedido.descripcion);
        setPrecioEdit(String(Number(pedido.precio)));
        setAbonoEdit(String(aNumero(pedido.abono)));
        setFechaEdit(fechaEntregaToDatetimeLocal(pedido.fechaEntrega));
        setNotasEdit(pedido.notas ?? "");
        setProductoEdit(pedido.producto ?? null);
        setErrorEdicion(null);
        setEditandoPedido(true);
    };

    const handleGuardarPedido = async () => {
        if (!descripcionEdit.trim()) {
            setErrorEdicion("La descripción es obligatoria");
            return;
        }
        if (!precioEdit || Number.isNaN(Number(precioEdit)) || Number(precioEdit) <= 0) {
            setErrorEdicion("Ingresa un precio válido");
            return;
        }
        if (!fechaEdit) {
            setErrorEdicion("La fecha de entrega es obligatoria");
            return;
        }
        const abonoNum = abonoEdit === "" ? 0 : Number(abonoEdit);
        if (Number.isNaN(abonoNum) || abonoNum < 0 || abonoNum > Number(precioEdit)) {
            setErrorEdicion("El abono debe estar entre $0 y el precio");
            return;
        }
        setGuardandoPedido(true);
        setErrorEdicion(null);
        try {
            await api.patch(`/pedidos/${id}`, {
                descripcion: descripcionEdit.trim(),
                precio: Number(precioEdit),
                abono: abonoNum,
                fechaEntrega: new Date(fechaEdit).toISOString(),
                notas: notasEdit.trim() || null,
                productoId: productoEdit?.id ?? null,
            });
            setEditandoPedido(false);
            await refetch();
        } catch (err) {
            setErrorEdicion(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardandoPedido(false);
        }
    };

    const handleSubirFoto = async (file: File | null) => {
        if (!file) return;
        setSubiendoFoto(true);
        setErrorFoto(null);
        try {
            const formData = new FormData();
            formData.set("imagen", await comprimirFoto(file));
            if (descripcionFoto.trim()) formData.set("descripcion", descripcionFoto.trim());
            await api.postForm<PedidoImagen>(`/pedidos/${id}/imagenes`, formData);
            setDescripcionFoto("");
            await refetchImagenes();
        } catch (err) {
            setErrorFoto(err instanceof Error ? err.message : "Error al subir la foto");
        } finally {
            setSubiendoFoto(false);
        }
    };

    const handleEliminarFoto = async (imagenId: number) => {
        if (!window.confirm("¿Eliminar esta foto? Esta acción no se puede deshacer.")) return;
        setEliminandoFotoId(imagenId);
        setErrorFoto(null);
        try {
            await api.del(`/pedidos/${id}/imagenes/${imagenId}`);
            await refetchImagenes();
        } catch (err) {
            setErrorFoto(err instanceof Error ? err.message : "Error al eliminar la foto");
        } finally {
            setEliminandoFotoId(null);
        }
    };

    const cambiarEstado = async (nuevoEstado: EstadoPedido) => {
        setCambiando(true);
        setErrorAccion(null);
        try {
            await api.patch(`/pedidos/${id}/estado`, { estado: nuevoEstado });
            await refetch(); // recargar el pedido con el nuevo estado
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "Error al cambiar estado");
        } finally {
            setCambiando(false);
        }
    };

    const guardarAbono = async (nuevoAbono: number) => {
        setGuardandoPago(true);
        setErrorPago(null);
        try {
            await api.patch(`/pedidos/${id}`, { abono: nuevoAbono });
            setAbonoAbierto(false);
            setAbonoInput("");
            await refetch();
        } catch (err) {
            setErrorPago(err instanceof Error ? err.message : "No se pudo guardar el pago");
        } finally {
            setGuardandoPago(false);
        }
    };

    const registrarAbono = () => {
        if (!pedido) return;
        const monto = Number(abonoInput);
        if (!abonoInput || Number.isNaN(monto) || monto <= 0) {
            setErrorPago("Escribe cuánto abonó");
            return;
        }
        const total = aNumero(pedido.abono) + monto;
        if (total > aNumero(pedido.precio) + 0.001) {
            setErrorPago(`Eso supera el precio. Lo que falta es ${formatoDinero(saldo(pedido.precio, pedido.abono))}`);
            return;
        }
        guardarAbono(Math.round(total * 100) / 100);
    };

    const entregar = async (cobrarTodo: boolean) => {
        if (!pedido) return;
        if (cobrarTodo) {
            try {
                await api.patch(`/pedidos/${id}`, { abono: aNumero(pedido.precio) });
            } catch (err) {
                setErrorAccion(err instanceof Error ? err.message : "No se pudo registrar el pago");
                return;
            }
        }
        setConfirmandoEntrega(false);
        await cambiarEstado("ENTREGADO");
    };

    // --- Estados de carga y error ---
    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50">
                <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                    <Skeleton className="h-6 w-40 max-w-lg mx-auto" />
                </header>
                <main className="px-4 py-6 max-w-lg mx-auto space-y-4">
                    <Skeleton className="h-7 w-24 rounded-full" />
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-4 w-1/3" />
                    </div>
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-4 w-1/2" />
                    </div>
                </main>
            </div>
        );
    }

    if (error || !pedido) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-3">
                <p className="text-red-600 text-sm">{error ?? "Pedido no encontrado"}</p>
                <button onClick={() => navigate(-1)} className="text-sm text-gray-500 underline">
                    Volver
                </button>
            </div>
        );
    }

    const config = estadoConfig[pedido.estado];
    const accion = siguienteAccion[pedido.estado];
    const urlConfirmacion = whatsappClienteUrl(pedido.cliente.telefono, mensajeConfirmado(pedido));

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg mx-auto">
                    <IconButton onClick={() => navigate(-1)} className="-ml-2" aria-label="Volver">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
                             viewBox="0 0 24 24" fill="none" stroke="currentColor"
                             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </IconButton>
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Detalle del pedido</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg mx-auto space-y-4">

                {recienCreado && (
                    <div role="status" className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
                        <p className="text-base font-semibold text-emerald-900">Pedido guardado</p>
                        {pedido.estado === "BORRADOR" && (
                            <p className="mt-0.5 text-base text-emerald-900">
                                Quedó como borrador. Cuando el cliente lo asegure, toca &quot;Confirmar pedido&quot;.
                            </p>
                        )}
                        {pedido.estado === "CONFIRMADO" && urlConfirmacion && (
                            <a
                                href={urlConfirmacion}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex min-h-11 items-center text-base font-semibold text-emerald-800 underline"
                            >
                                Enviar confirmación por WhatsApp
                            </a>
                        )}
                    </div>
                )}

                {/* Chip de estado */}
                <div>
                    <span className={`inline-block text-base font-semibold px-4 py-1.5 rounded-full ${config.bg} ${config.text}`}>
                        {config.label}
                    </span>
                </div>

                {/* Card: Cliente */}
                <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-1">
                    <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">Cliente</p>
                    <p className="text-lg font-semibold text-gray-900">{pedido.cliente.nombre}</p>
                    <p className="text-base text-gray-600">{formatoTelefono(pedido.cliente.telefono)}</p>
                    {pedido.cliente.email && (
                        <p className="text-sm text-gray-500">{pedido.cliente.email}</p>
                    )}
                    <div className="pt-2">
                        <WhatsAppPedido pedido={pedido} />
                    </div>
                </div>

                {/* Card: Pedido */}
                <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-3">
                    <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">Pedido</p>

                    {!editandoPedido ? (
                        <>
                            <p className="text-base text-gray-900">{pedido.descripcion}</p>

                            <div className="flex justify-between items-center pt-1 border-t border-gray-50">
                                <span className="text-base text-gray-600">Precio</span>
                                <span className="font-bold text-gray-900 text-lg">
                                    ${Number(pedido.precio).toFixed(2)}
                                </span>
                            </div>

                            <div className="flex justify-between items-start pt-1 border-t border-gray-50">
                                <span className="text-base text-gray-600">Entrega</span>
                                <span className="text-base text-gray-700 text-right">
                                    {fechaEntregaCorta(pedido.fechaEntrega)}
                                </span>
                            </div>

                            <div className="pt-1 border-t border-gray-50">
                                <p className="text-sm text-gray-500 mb-1">Notas</p>
                                <p className="text-base text-gray-700">{pedido.notas || "—"}</p>
                            </div>

                            <div className="pt-1 border-t border-gray-50">
                                <p className="text-sm text-gray-500 mb-1">Producto del catálogo</p>
                                <p className="text-sm text-gray-600">
                                    {pedido.producto
                                        ? `${pedido.producto.nombre} (${TIPO_PRODUCTO_LABEL[pedido.producto.tipo]})`
                                        : "Sin vincular"}
                                </p>
                            </div>
                        </>
                    ) : (
                        <div className="space-y-3">
                            <div>
                                <label htmlFor="editar-descripcion" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Descripción
                                </label>
                                <textarea
                                    id="editar-descripcion"
                                    value={descripcionEdit}
                                    onChange={(e) => setDescripcionEdit(e.target.value)}
                                    rows={3}
                                    className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25 resize-none"
                                />
                            </div>
                            <div>
                                <label htmlFor="editar-precio" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Precio
                                </label>
                                <div className="relative mt-1">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                                        $
                                    </span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        id="editar-precio"
                                    value={precioEdit}
                                        onChange={(e) => setPrecioEdit(e.target.value)}
                                        className="w-full border border-gray-200 rounded-xl pl-7 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="editar-abono" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Abonado hasta ahora
                                </label>
                                <div className="relative mt-1">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                                        $
                                    </span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        id="editar-abono"
                                    value={abonoEdit}
                                        onChange={(e) => setAbonoEdit(e.target.value)}
                                        className="w-full border border-gray-200 rounded-xl pl-7 pr-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="editar-fecha" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Fecha y hora de entrega
                                </label>
                                <input
                                    type="datetime-local"
                                    id="editar-fecha"
                                    value={fechaEdit}
                                    onChange={(e) => setFechaEdit(e.target.value)}
                                    className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                />
                            </div>
                            <div>
                                <label htmlFor="editar-producto" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Producto del catálogo (opcional)
                                </label>
                                <div className="mt-1">
                                    <BuscadorProducto id="editar-producto" value={productoEdit} onChange={setProductoEdit} />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="editar-notas" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Notas (opcional)
                                </label>
                                <textarea
                                    id="editar-notas"
                                    value={notasEdit}
                                    onChange={(e) => setNotasEdit(e.target.value)}
                                    rows={2}
                                    placeholder="Vacío para quitar notas"
                                    className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25 resize-none"
                                />
                            </div>
                            {errorEdicion && (
                                <p className="text-xs text-red-600">{errorEdicion}</p>
                            )}
                            <div className="flex gap-2">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => {
                                        setEditandoPedido(false);
                                        setErrorEdicion(null);
                                    }}
                                >
                                    Cancelar
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    className="flex-1"
                                    onClick={handleGuardarPedido}
                                    loading={guardandoPedido}
                                >
                                    {guardandoPedido ? "Guardando..." : "Guardar"}
                                </Button>
                            </div>
                        </div>
                    )}

                    {!editandoPedido && (
                        <button
                            type="button"
                            onClick={abrirEdicionPedido}
                            className="text-base font-semibold text-pink-700"
                        >
                            Editar detalles del pedido
                        </button>
                    )}
                </div>

                {/* Card: Pago */}
                {muestraPago(pedido.estado) && (() => {
                    const pago = estadoPago(pedido.precio, pedido.abono);
                    const cfg = PAGO_CONFIG[pago];
                    const falta = saldo(pedido.precio, pedido.abono);
                    return (
                        <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">Pago</p>
                                <span className={`text-base font-semibold px-3 py-1 rounded-full ${cfg.bg} ${cfg.text}`}>
                                    {cfg.label}
                                </span>
                            </div>
                            <div className="flex justify-between text-base">
                                <span className="text-gray-600">Precio</span>
                                <span className="font-semibold text-gray-900">{formatoDinero(pedido.precio)}</span>
                            </div>
                            <div className="flex justify-between text-base">
                                <span className="text-gray-600">Abonado</span>
                                <span className="font-semibold text-gray-900">{formatoDinero(pedido.abono)}</span>
                            </div>
                            {pago !== "PAGADO" && (
                                <div className="flex justify-between text-lg border-t border-gray-100 pt-3">
                                    <span className="font-medium text-gray-800">Falta cobrar</span>
                                    <span className="font-bold text-amber-700">{formatoDinero(falta)}</span>
                                </div>
                            )}

                            {pago !== "PAGADO" && !abonoAbierto && (
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => {
                                            setAbonoAbierto(true);
                                            setErrorPago(null);
                                        }}
                                    >
                                        Registrar abono
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        loading={guardandoPago}
                                        onClick={() => guardarAbono(aNumero(pedido.precio))}
                                    >
                                        Pagado completo
                                    </Button>
                                </div>
                            )}

                            {abonoAbierto && (
                                <div className="space-y-2">
                                    <label htmlFor="abono-nuevo" className="text-sm font-medium text-gray-700">¿Cuánto abonó ahora?</label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                                        <input
                                            type="number"
                                            inputMode="decimal"
                                            min="0"
                                            step="0.01"
                                            autoFocus
                                            id="abono-nuevo"
                                            value={abonoInput}
                                            onChange={(e) => setAbonoInput(e.target.value)}
                                            className="w-full border border-gray-300 rounded-xl pl-8 pr-3 py-3 focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => {
                                                setAbonoAbierto(false);
                                                setAbonoInput("");
                                                setErrorPago(null);
                                            }}
                                        >
                                            Cancelar
                                        </Button>
                                        <Button type="button" size="sm" loading={guardandoPago} onClick={registrarAbono}>
                                            Guardar abono
                                        </Button>
                                    </div>
                                </div>
                            )}
                            {errorPago && <p className="text-sm text-red-600">{errorPago}</p>}
                        </div>
                    );
                })()}

                {/* Card: Fotos de referencia */}
                <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-3">
                    <div>
                        <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">
                            Fotos de referencia
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Uso interno del admin — nunca se muestran en el catálogo público.
                        </p>
                    </div>

                    {imagenes.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                            {imagenes.map((img) => (
                                <div key={img.id} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
                                    <img src={img.url} alt={img.descripcion ?? ""} className="h-full w-full object-cover" />
                                    <button
                                        type="button"
                                        onClick={() => handleEliminarFoto(img.id)}
                                        disabled={eliminandoFotoId === img.id}
                                        className="absolute top-1 right-1 bg-black/60 text-white rounded-full h-6 w-6 flex items-center justify-center disabled:opacity-50"
                                        aria-label="Eliminar foto"
                                    >
                                        {eliminandoFotoId === img.id ? (
                                            <Spinner className="h-3.5 w-3.5" />
                                        ) : (
                                            <TrashIcon className="h-3.5 w-3.5" />
                                        )}
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-4 flex flex-col items-center gap-1.5">
                            <CakeIcon className="h-7 w-7 text-gray-300" />
                            <p className="text-sm text-gray-500">Sin fotos todavía</p>
                        </div>
                    )}

                    <input
                        type="text"
                        value={descripcionFoto}
                        onChange={(e) => setDescripcionFoto(e.target.value)}
                        aria-label="Descripción de la foto (opcional)"
                        placeholder="Descripción (opcional)"
                        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                    />
                    <label className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-200 rounded-xl py-3 text-sm text-gray-500 cursor-pointer active:bg-gray-50">
                        {subiendoFoto ? "Subiendo..." : "Subir nueva foto"}
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            disabled={subiendoFoto}
                            onChange={(e) => handleSubirFoto(e.target.files?.[0] ?? null)}
                        />
                    </label>
                    {errorFoto && <p className="text-xs text-red-600">{errorFoto}</p>}
                </div>

                {/* Error de acción */}
                {errorAccion && (
                    <div className="bg-red-50 rounded-xl p-3">
                        <p className="text-sm text-red-600 text-center">{errorAccion}</p>
                    </div>
                )}

                {/* Botón de acción principal */}
                {accion && !confirmandoEntrega && (
                    <Button
                        variant="custom"
                        fullWidth
                        loading={cambiando}
                        onClick={() => {
                            if (
                                accion.estado === "ENTREGADO" &&
                                estadoPago(pedido.precio, pedido.abono) !== "PAGADO"
                            ) {
                                setConfirmandoEntrega(true);
                            } else {
                                cambiarEstado(accion.estado);
                            }
                        }}
                        className={`${accion.color} text-white text-lg hover:brightness-95`}
                    >
                        {cambiando ? "Actualizando..." : accion.label}
                    </Button>
                )}

                {confirmandoEntrega && (
                    <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-4 space-y-3">
                        <p className="text-base font-medium text-amber-900">
                            Todavía falta cobrar {formatoDinero(saldo(pedido.precio, pedido.abono))}.
                        </p>
                        <Button type="button" fullWidth loading={cambiando} onClick={() => entregar(true)}>
                            Cobrar todo y entregar
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            fullWidth
                            size="sm"
                            disabled={cambiando}
                            onClick={() => entregar(false)}
                        >
                            Entregar sin cobrar
                        </Button>
                        <button
                            type="button"
                            onClick={() => setConfirmandoEntrega(false)}
                            className="block w-full text-center text-sm text-gray-600 underline py-1"
                        >
                            Volver
                        </button>
                    </div>
                )}

                {pasosIntermedios[pedido.estado] && !confirmandoEntrega && (
                    <div>
                        <button
                            type="button"
                            onClick={() => setMasOpciones((v) => !v)}
                            className="w-full text-center text-sm font-medium text-gray-600 py-2"
                            aria-expanded={masOpciones}
                        >
                            {masOpciones ? "Ocultar opciones" : "Más opciones"}
                        </button>
                        {masOpciones && (
                            <div className="space-y-2">
                                {pasosIntermedios[pedido.estado]!.map((paso) => (
                                    <Button
                                        key={paso.estado}
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        fullWidth
                                        disabled={cambiando}
                                        onClick={() => cambiarEstado(paso.estado)}
                                    >
                                        {paso.label}
                                    </Button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {puedeNoRetirado.has(pedido.estado) && !confirmandoEntrega && yaPasoLaEntrega(pedido.fechaEntrega) && (
                    <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        disabled={cambiando}
                        onClick={() => {
                            if (
                                window.confirm(
                                    "¿Marcar que el cliente no lo retiró? Quedará anotado en su ficha y no se puede deshacer."
                                )
                            ) {
                                cambiarEstado("NO_RETIRADO");
                            }
                        }}
                    >
                        No lo retiró
                    </Button>
                )}

                {/* Botón cancelar — solo en estados donde tiene sentido */}
                {puedeCancel.has(pedido.estado) && (
                    <Button
                        variant="danger"
                        size="sm"
                        fullWidth
                        disabled={cambiando}
                        onClick={() => {
                            if (window.confirm("¿Cancelar este pedido? Esta acción no se puede deshacer.")) {
                                cambiarEstado("CANCELADO");
                            }
                        }}
                    >
                        Cancelar pedido
                    </Button>
                )}

                {["ENTREGADO", "CANCELADO", "NO_RETIRADO"].includes(pedido.estado) && (
                    <p className="text-center text-sm text-gray-500 py-1">
                        El estado del pedido ya no avanza desde aquí; puedes corregir descripción,
                        precio, fecha o notas con &quot;Editar detalles del pedido&quot; si hubo un
                        error al registrar.
                    </p>
                )}

                <div className="h-6" />
            </main>
        </div>
    );
}