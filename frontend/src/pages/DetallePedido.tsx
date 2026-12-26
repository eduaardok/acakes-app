import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { usePedido } from "../hooks/usePedido";
import { useConfirmar } from "../hooks/useConfirmar";
import { usePageTitle } from "../hooks/usePageTitle";
import type { EstadoPedido } from "../hooks/usePedidosHoy";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { BuscadorProducto, type ProductoVinculado } from "../components/BuscadorProducto";
import { TIPO_PRODUCTO_LABEL } from "../lib/tipoProducto";
import { ESTADO_CONFIG } from "../lib/estadoPedido";
import { fechaEntregaCorta } from "../lib/fechaPedido";
import { mensajeEstado } from "../lib/mensajesPedido";
import { formatoTelefono, whatsappClienteUrl } from "../lib/telefono";
import { FotosPedido } from "../components/FotosPedido";
import { PagoPedido } from "../components/PagoPedido";
import { EnlaceCliente } from "../components/EnlaceCliente";
import { WhatsAppPedido } from "../components/WhatsAppPedido";
import { SIMBOLO_MONEDA } from "../negocio";
import { AvisoFechaPedido } from "../components/AvisoFechaPedido";
import { FormaDePago } from "../components/FormaDePago";
import { estadoPago, FALTA_FORMA_PAGO, formatoDinero, muestraPago, saldo, type DetallePago } from "../lib/pago";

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

interface CierreReversible {
    boton: string;
    titulo: string;
    texto: string;
}

// Un toque equivocado no debe ser definitivo: todo pedido cerrado se puede devolver a como estaba.
const PAGOS_IGUAL = "El pedido vuelve a la lista de pendientes. Los pagos registrados no cambian.";
const cierresReversibles: Partial<Record<EstadoPedido, CierreReversible>> = {
    ENTREGADO: { boton: "Deshacer entrega", titulo: "¿Deshacer la entrega?", texto: PAGOS_IGUAL },
    CANCELADO: { boton: "Deshacer cancelación", titulo: "¿Recuperar este pedido?", texto: PAGOS_IGUAL },
    NO_RETIRADO: {
        boton: "Sí lo retiró o fue un error",
        titulo: "¿Deshacer \"No lo retiró\"?",
        texto: `${PAGOS_IGUAL} También se quita el aviso de la ficha del cliente.`,
    },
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
    const confirmar = useConfirmar();
    const [cambiando, setCambiando] = useState(false);
    const [errorAccion, setErrorAccion] = useState<string | null>(null);
    const [masOpciones, setMasOpciones] = useState(false);
    const [enlaceCambiado, setEnlaceCambiado] = useState(false);
    const [confirmandoEntrega, setConfirmandoEntrega] = useState(false);
    const [cobro, setCobro] = useState<DetallePago | null>(null);
    const [editandoPago, setEditandoPago] = useState(false);

    const [editandoPedido, setEditandoPedido] = useState(false);
    const [descripcionEdit, setDescripcionEdit] = useState("");
    const [precioEdit, setPrecioEdit] = useState("");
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
        setGuardandoPedido(true);
        setErrorEdicion(null);
        try {
            await api.patch(`/pedidos/${id}`, {
                descripcion: descripcionEdit.trim(),
                precio: Number(precioEdit),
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

    const cambiarEstado = async (nuevoEstado: EstadoPedido, extra: { cobro?: DetallePago } = {}) => {
        setCambiando(true);
        setErrorAccion(null);
        try {
            await api.patch(`/pedidos/${id}/estado`, { estado: nuevoEstado, ...extra });
            await refetch(); // recargar el pedido con el nuevo estado
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "Error al cambiar estado");
        } finally {
            setCambiando(false);
        }
    };

    const entregar = async (cobrarTodo: boolean) => {
        if (cobrarTodo && !cobro) {
            setErrorAccion(FALTA_FORMA_PAGO);
            return;
        }
        setConfirmandoEntrega(false);
        await cambiarEstado("ENTREGADO", cobrarTodo && cobro ? { cobro } : {});
    };

    // "Listo" está en "Más opciones" y casi no se marca: al avisar al cliente es el momento natural.
    const ofrecerListo = async (mensaje: string) => {
        if (mensaje !== "listo" || pedido?.estado === "LISTO") return;
        const si = await confirmar({
            titulo: "¿Marcar el pedido como Listo?",
            texto: "Así queda igual en el panel que en el mensaje al cliente.",
            confirmar: "Marcar listo",
            cancelar: "Ahora no",
        });
        if (si) await cambiarEstado("LISTO");
    };

    const reabrir = async (cierre: CierreReversible) => {
        const si = await confirmar({
            titulo: cierre.titulo,
            texto: cierre.texto,
            confirmar: "Deshacer",
            cancelar: "Volver",
        });
        if (!si) return;
        setCambiando(true);
        setErrorAccion(null);
        try {
            await api.post(`/pedidos/${id}/reabrir`, {});
            await refetch();
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : "No se pudo deshacer");
        } finally {
            setCambiando(false);
        }
    };

    // --- Estados de carga y error ---
    if (loading) {
        return (
            <div className="min-h-dvh bg-gray-50">
                <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                    <Skeleton className="h-6 w-40 max-w-lg lg:max-w-[62rem] mx-auto" />
                </header>
                <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-4">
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
            <div className="min-h-dvh bg-gray-50 flex flex-col items-center justify-center gap-3">
                <p className="text-red-700 text-sm">{error ?? "Pedido no encontrado"}</p>
                <button onClick={() => navigate(-1)} className="text-sm text-gray-500 underline">
                    Volver
                </button>
            </div>
        );
    }

    const config = ESTADO_CONFIG[pedido.estado];
    const accion = siguienteAccion[pedido.estado];
    const cierre = cierresReversibles[pedido.estado];
    // Al escribir se oculta: con el teclado abierto taparía el campo.
    const mostrarBarra = !editandoPedido && !editandoPago && !cierre && (accion !== undefined || errorAccion !== null);
    const urlConfirmacion = whatsappClienteUrl(pedido.cliente.telefono, mensajeEstado(pedido));

    return (
        <div className="min-h-dvh bg-gray-50">
            {/* Header */}
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg lg:max-w-[62rem] mx-auto">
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

            <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">

                <div className="space-y-4">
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
                            <WhatsAppPedido pedido={pedido} alEscribir={ofrecerListo} />
                            {pedido.estado !== "BORRADOR" && (
                                <EnlaceCliente
                                    pedido={pedido}
                                    cambiado={enlaceCambiado}
                                    onCambiado={() => {
                                        setEnlaceCambiado(true);
                                        return refetch();
                                    }}
                                />
                            )}
                        </div>
                    </div>

                    {/* Card: Pedido */}
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-3">
                        <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">Pedido</p>

                        {!editandoPedido ? (
                            <>
                                <p className="text-base text-gray-900">{pedido.descripcion}</p>

                                {/* El precio está en la tarjeta de pago; aquí solo si esa no se muestra. */}
                                {!muestraPago(pedido.estado) && (
                                    <div className="flex justify-between items-center pt-1 border-t border-gray-50">
                                        <span className="text-base text-gray-600">Precio</span>
                                        <span className="font-bold text-gray-900 text-lg">{formatoDinero(pedido.precio)}</span>
                                    </div>
                                )}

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
                                    <label htmlFor="editar-descripcion" className="mb-1 block text-base font-medium text-gray-800">
                                        Descripción
                                    </label>
                                    <textarea
                                        id="editar-descripcion"
                                        value={descripcionEdit}
                                        onChange={(e) => setDescripcionEdit(e.target.value)}
                                        rows={3}
                                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 resize-none"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="editar-precio" className="mb-1 block text-base font-medium text-gray-800">
                                        Precio
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-base">
                                            {SIMBOLO_MONEDA}
                                        </span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            id="editar-precio"
                                        value={precioEdit}
                                            onChange={(e) => setPrecioEdit(e.target.value)}
                                            className="w-full border border-gray-300 rounded-xl pl-9 pr-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="editar-fecha" className="mb-1 block text-base font-medium text-gray-800">
                                        Fecha y hora de entrega
                                    </label>
                                    <input
                                        type="datetime-local"
                                        id="editar-fecha"
                                        value={fechaEdit}
                                        onChange={(e) => setFechaEdit(e.target.value)}
                                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                    />
                                    <AvisoFechaPedido fecha={fechaEdit} excluirId={pedido.id} />
                                </div>
                                <div>
                                    <label htmlFor="editar-producto" className="mb-1 block text-base font-medium text-gray-800">
                                        Producto del catálogo (opcional)
                                    </label>
                                    <div>
                                        <BuscadorProducto id="editar-producto" value={productoEdit} onChange={setProductoEdit} />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="editar-notas" className="mb-1 block text-base font-medium text-gray-800">
                                        Notas (opcional)
                                    </label>
                                    <textarea
                                        id="editar-notas"
                                        value={notasEdit}
                                        onChange={(e) => setNotasEdit(e.target.value)}
                                        rows={2}
                                        placeholder="Vacío para quitar notas"
                                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 resize-none"
                                    />
                                </div>
                                {errorEdicion && (
                                    <p role="alert" className="text-base text-red-700">{errorEdicion}</p>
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
                </div>

                <div className="space-y-4">
                    {muestraPago(pedido.estado) && (
                        <PagoPedido pedido={pedido} onEditando={setEditandoPago} onGuardado={refetch} />
                    )}

                    <FotosPedido pedidoId={pedido.id} />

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
                            onClick={async () => {
                                const si = await confirmar({
                                    titulo: "¿El cliente no lo retiró?",
                                    texto: "Quedará anotado en su ficha. Si fue un error, después lo puedes deshacer.",
                                    confirmar: "No lo retiró",
                                    cancelar: "Volver",
                                    destructivo: true,
                                });
                                if (si) void cambiarEstado("NO_RETIRADO");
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
                            onClick={async () => {
                                const si = await confirmar({
                                    titulo: "¿Cancelar este pedido?",
                                    texto: "Sale de la lista de pendientes. Si fue un error, después lo puedes deshacer.",
                                    confirmar: "Sí, cancelar",
                                    cancelar: "Volver",
                                    destructivo: true,
                                });
                                if (si) void cambiarEstado("CANCELADO");
                            }}
                        >
                            Cancelar pedido
                        </Button>
                    )}

                    {cierre && (
                        <div className="space-y-2">
                            {errorAccion && (
                                <p role="alert" className="rounded-xl bg-red-50 p-3 text-center text-base text-red-700">
                                    {errorAccion}
                                </p>
                            )}
                            <Button variant="secondary" size="sm" fullWidth disabled={cambiando} onClick={() => void reabrir(cierre)}>
                                {cierre.boton}
                            </Button>
                        </div>
                    )}
                </div>

                {/* Espacio para que la barra fija no tape lo último */}
                <div className={`${mostrarBarra ? "h-28" : "h-6"} lg:col-span-2`} />
            </main>

            {/* La acción del momento siempre a la vista, sin bajar toda la pantalla. */}
            {mostrarBarra && (
                <div className="material-chrome material-chrome-bottom fixed inset-x-0 bottom-0 z-20 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:left-56">
                    <div className="mx-auto max-w-lg space-y-3">
                        {/* Error de acción */}
                        {errorAccion && (
                            <div className="bg-red-50 rounded-xl p-3">
                                <p className="text-sm text-red-700 text-center">{errorAccion}</p>
                            </div>
                        )}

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
                                        setCobro(null);
                                        setErrorAccion(null);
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
                                <FormaDePago valor={cobro} onChange={(c) => { setCobro(c); setErrorAccion(null); }} />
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
                    </div>
                </div>
            )}
        </div>
    );
}