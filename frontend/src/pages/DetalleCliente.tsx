import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { useCliente } from "../hooks/useCliente";
import { enUnaLinea } from "../lib/itemsPedido";
import { corregirNombre } from "../lib/nombre";
import { usePageTitle } from "../hooks/usePageTitle";
import type { TipoObservacion } from "../hooks/useCliente";
import { ESTADO_CONFIG } from "../lib/estadoPedido";
import { OBSERVACIONES_NEGATIVAS } from "../lib/observaciones";
import { CampoTelefono } from "../components/CampoTelefono";
import { detectarTelefono, formatoTelefono, MENSAJE_TELEFONO_INVALIDO, whatsappClienteUrl } from "../lib/telefono";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { AlertTriangleIcon } from "../components/icons";
import { LOCALE, SIMBOLO_MONEDA } from "../negocio";

const obsConfig: Record<TipoObservacion, { label: string; bg: string; text: string }> = {
    PAGO_TARDIO:       { label: "Pago tardío",       bg: "bg-red-100",    text: "text-red-700" },
    NO_RETIRO:         { label: "No retiró",          bg: "bg-orange-100", text: "text-orange-700" },
    CANCELACION_TARDE: { label: "Canceló tarde",      bg: "bg-yellow-100", text: "text-yellow-700" },
    POSITIVA:          { label: "Positiva",           bg: "bg-green-100",  text: "text-green-700" },
    OTRO:              { label: "Otro",               bg: "bg-gray-100",   text: "text-gray-600" },
};

function formatFecha(fechaISO: string): string {
    return new Date(fechaISO).toLocaleDateString(LOCALE, {
        day: "numeric", month: "short", year: "numeric",
    });
}

export default function DetalleCliente() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { cliente, loading, error, refetch } = useCliente(id!);

    const pageTitle = useMemo(() => (cliente ? cliente.nombre : "Cliente"), [cliente]);
    usePageTitle(pageTitle);

    // Form de observación manual
    const [mostrarForm, setMostrarForm] = useState(false);
    const [tipo, setTipo] = useState<TipoObservacion>("OTRO");
    const [descripcion, setDescripcion] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [errorForm, setErrorForm] = useState<string | null>(null);

    const [editandoCliente, setEditandoCliente] = useState(false);
    const [nombreEdit, setNombreEdit] = useState("");
    const [telefonoEdit, setTelefonoEdit] = useState("");
    const [notaEdit, setNotaEdit] = useState("");
    const [guardandoCliente, setGuardandoCliente] = useState(false);
    const [errorCliente, setErrorCliente] = useState<string | null>(null);

    const abrirEdicionCliente = () => {
        if (!cliente) return;
        setNombreEdit(cliente.nombre);
        setNotaEdit(cliente.referencia ?? "");
        setTelefonoEdit(formatoTelefono(cliente.telefono));
        setErrorCliente(null);
        setEditandoCliente(true);
    };

    const handleGuardarCliente = async () => {
        if (!nombreEdit.trim() || !telefonoEdit.trim()) {
            setErrorCliente("Nombre y teléfono son obligatorios");
            return;
        }
        // Un teléfono antiguo que no se entiende no debe impedir corregir el nombre.
        if (!detectarTelefono(telefonoEdit) && telefonoEdit.trim() !== cliente?.telefono) {
            setErrorCliente(MENSAJE_TELEFONO_INVALIDO);
            return;
        }
        setGuardandoCliente(true);
        setErrorCliente(null);
        try {
            await api.patch(`/clientes/${id}`, {
                nombre: corregirNombre(nombreEdit),
                referencia: notaEdit.trim(),
                telefono: telefonoEdit.trim(),
            });
            setEditandoCliente(false);
            await refetch();
        } catch (err) {
            setErrorCliente(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardandoCliente(false);
        }
    };

    const handleGuardarObservacion = async () => {
        if (!descripcion.trim()) {
            setErrorForm("La descripción es obligatoria");
            return;
        }
        setGuardando(true);
        setErrorForm(null);
        try {
            await api.post(`/clientes/${id}/observaciones`, { tipo, descripcion: descripcion.trim() });
            setMostrarForm(false);
            setDescripcion("");
            setTipo("OTRO");
            await refetch();
        } catch (err) {
            setErrorForm(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardando(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-dvh bg-gray-50">
                <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                    <Skeleton className="h-6 w-32 max-w-lg lg:max-w-[62rem] mx-auto" />
                </header>
                <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-4">
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                        <Skeleton className="h-5 w-1/2" />
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-4 w-2/3" />
                    </div>
                    <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-4 w-1/2" />
                    </div>
                </main>
            </div>
        );
    }

    if (error || !cliente) {
        return (
            <div className="min-h-dvh bg-gray-50 flex flex-col items-center justify-center gap-3">
                <p className="text-red-500 text-sm">{error ?? "Cliente no encontrado"}</p>
                <button onClick={() => navigate(-1)} className="text-sm text-gray-500 underline">Volver</button>
            </div>
        );
    }

    const tieneObsNegativas = cliente.observaciones.some((o) => OBSERVACIONES_NEGATIVAS.has(o.tipo));
    const pedidosEntregados = cliente.pedidos.filter((p) => p.estado === "ENTREGADO").length;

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
                    <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900 truncate">{cliente.nombre}</h1>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-5xl mx-auto space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">

                {/* Card: Info del cliente */}
                <div className="bg-white rounded-2xl ring-1 ring-black/5 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                            {!editandoCliente ? (
                                <>
                                    <p className="font-semibold text-gray-900 text-lg">{cliente.nombre}</p>
                                    {cliente.referencia && <p className="text-base text-gray-600">{cliente.referencia}</p>}
                                    <p className="text-sm text-gray-500">{formatoTelefono(cliente.telefono)}</p>
                                    <p className="text-sm text-gray-600 mt-1">
                                        Cliente desde {formatFecha(cliente.creadoEn)}
                                    </p>
                                </>
                            ) : (
                                <div className="space-y-3 pt-1">
                                    <div>
                                        <label htmlFor="cliente-nombre" className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                                            Nombre
                                        </label>
                                        <input
                                            id="cliente-nombre"
                                            value={nombreEdit}
                                            onChange={(e) => setNombreEdit(e.target.value)}
                                            onBlur={() => setNombreEdit(corregirNombre)}
                                            autoCapitalize="words"
                                            className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cliente-telefono" className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                                            Teléfono
                                        </label>
                                        <div className="mt-1">
                                            <CampoTelefono id="cliente-telefono" value={telefonoEdit} onChange={setTelefonoEdit} />
                                        </div>
                                    </div>
                                    <div>
                                        <label htmlFor="cliente-nota" className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                                            Nota para reconocerlo (opcional)
                                        </label>
                                        <input
                                            id="cliente-nota"
                                            value={notaEdit}
                                            maxLength={80}
                                            onChange={(e) => setNotaEdit(e.target.value)}
                                            placeholder="Ej: La esposa de X"
                                            className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                        />
                                        <p className="mt-1 text-sm text-gray-600">El cliente no la ve.</p>
                                    </div>
                                    {errorCliente && (
                                        <p className="text-sm text-red-700">{errorCliente}</p>
                                    )}
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => {
                                                setEditandoCliente(false);
                                                setErrorCliente(null);
                                            }}
                                        >
                                            Cancelar
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            className="flex-1"
                                            onClick={handleGuardarCliente}
                                            loading={guardandoCliente}
                                        >
                                            {guardandoCliente ? "Guardando..." : "Guardar"}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* Badge de comportamiento */}
                        {!editandoCliente && tieneObsNegativas && (
                            <span className="inline-flex items-center gap-1 text-sm font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-700 shrink-0">
                                <AlertTriangleIcon className="h-3.5 w-3.5" />
                                Atención
                            </span>
                        )}
                    </div>

                    {!editandoCliente && (
                        <button
                            type="button"
                            onClick={abrirEdicionCliente}
                            className="text-sm font-medium text-pink-700"
                        >
                            Editar datos del cliente
                        </button>
                    )}

                    {!editandoCliente && whatsappClienteUrl(cliente.telefono) && (
                        <a
                            href={whatsappClienteUrl(cliente.telefono)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-[0.97] active:duration-100"
                        >
                            <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                            Escribir por WhatsApp
                        </a>
                    )}

                    {/* Resumen rápido */}
                    <div className="flex gap-4 pt-2 border-t border-gray-50">
                        <div className="text-center">
                            <p className="text-lg font-semibold tracking-[-0.01em] text-gray-900">{cliente.pedidos.length}</p>
                            <p className="text-sm text-gray-500">pedidos</p>
                        </div>
                        <div className="text-center">
                            <p className="text-lg font-bold text-emerald-700">{pedidosEntregados}</p>
                            <p className="text-sm text-gray-500">entregados</p>
                        </div>
                        <div className="text-center">
                            <p className="text-lg font-semibold tracking-[-0.01em] text-gray-900">{cliente.observaciones.length}</p>
                            <p className="text-sm text-gray-500">observaciones</p>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    {/* Historial de pedidos */}
                    <section className="space-y-2">
                        <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide px-1">
                            Historial de pedidos
                        </p>
                        {cliente.pedidos.length === 0 ? (
                            <p className="text-sm text-gray-500 px-1">Sin pedidos aún</p>
                        ) : (
                            <div className="space-y-2">
                                {cliente.pedidos.map((p) => (
                                    <button
                                        key={p.id}
                                        onClick={() => navigate(`/panel/pedidos/${p.id}`)}
                                        className="w-full text-left bg-white rounded-2xl ring-1 ring-black/5 px-4 py-3 transition-[background-color,transform] duration-150 ease-out active:scale-[0.99] active:duration-100 active:bg-gray-50"
                                    >
                                        <div className="flex justify-between items-start gap-2">
                                            <p className="text-sm text-gray-900 flex-1 truncate">{enUnaLinea(p.descripcion)}</p>
                                            <p className="text-sm font-semibold text-gray-900 shrink-0">
                                                {SIMBOLO_MONEDA}{Number(p.precio).toFixed(2)}
                                            </p>
                                        </div>
                                        <div className="flex justify-between items-center mt-1">
                                            <p className="text-sm text-gray-500">{formatFecha(p.fechaEntrega)}</p>
                                            <span className={`text-sm font-medium px-2 py-0.5 rounded-full ${ESTADO_CONFIG[p.estado].bg} ${ESTADO_CONFIG[p.estado].text}`}>
                                                {ESTADO_CONFIG[p.estado].label}
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Observaciones */}
                    <section className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                            <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                                Observaciones
                            </p>
                            {!mostrarForm && (
                                <button
                                    onClick={() => setMostrarForm(true)}
                                    className="text-sm font-medium text-pink-700"
                                >
                                    + Agregar
                                </button>
                            )}
                        </div>

                        {/* Form de nueva observación */}
                        {mostrarForm && (
                            <div className="bg-pink-50 border border-pink-100 rounded-2xl p-4 space-y-3">
                                <select
                                    aria-label="Tipo de observación"
                                    value={tipo}
                                    onChange={(e) => setTipo(e.target.value as TipoObservacion)}
                                    className="w-full border border-pink-200 rounded-xl px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                >
                                    <option value="POSITIVA">Positiva</option>
                                    <option value="PAGO_TARDIO">Pago tardío</option>
                                    <option value="NO_RETIRO">No retiró</option>
                                    <option value="CANCELACION_TARDE">Canceló tarde</option>
                                    <option value="OTRO">Otro</option>
                                </select>
                                <textarea
                                    value={descripcion}
                                    onChange={(e) => setDescripcion(e.target.value)}
                                    aria-label="Descripción de la observación"
                                    placeholder="Descripción de la observación..."
                                    rows={3}
                                    className="w-full border border-pink-200 rounded-xl px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-pink-600/25 resize-none"
                                />
                                {errorForm && <p className="text-sm text-red-700">{errorForm}</p>}
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => { setMostrarForm(false); setErrorForm(null); }}
                                    >
                                        Cancelar
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="flex-1"
                                        onClick={handleGuardarObservacion}
                                        loading={guardando}
                                    >
                                        {guardando ? "Guardando..." : "Guardar"}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* Lista de observaciones */}
                        {cliente.observaciones.length === 0 && !mostrarForm ? (
                            <p className="text-sm text-gray-500 px-1">Sin observaciones</p>
                        ) : (
                            <div className="space-y-2">
                                {cliente.observaciones.map((o) => {
                                    const cfg = obsConfig[o.tipo];
                                    return (
                                        <div key={o.id} className="bg-white rounded-2xl ring-1 ring-black/5 px-4 py-3">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={`text-sm font-medium px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`}>
                                                    {cfg.label}
                                                </span>
                                                {o.autoGenerada && (
                                                    <span className="text-sm text-gray-600">automática</span>
                                                )}
                                            </div>
                                            <p className="text-sm text-gray-700">{o.descripcion}</p>
                                            <p className="text-sm text-gray-600 mt-1">{formatFecha(o.fecha)}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>

                <div className="h-6" />
            </main>
        </div>
    );
}