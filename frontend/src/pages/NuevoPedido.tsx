// frontend/src/pages/NuevoPedido.tsx
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { BuscadorCliente } from "../components/BuscadorCliente";
import { BuscadorProducto, type ProductoVinculado } from "../components/BuscadorProducto";
import type { ClienteResumen } from "../hooks/useClienteBusqueda";
import { AntecedentesCliente } from "../components/AntecedentesCliente";
import { CampoFechaHora } from "../components/CampoFechaHora";
import { FormaDePago } from "../components/FormaDePago";
import { FotosPorSubir } from "../components/FotosPorSubir";
import { QuePidio } from "../components/QuePidio";
import { BORRADOR_VACIO, borrarBorrador, guardarBorrador, leerBorrador } from "../lib/borradorPedido";
import { comprimirFoto } from "../lib/comprimirFoto";
import { fechaEntregaCorta } from "../lib/fechaPedido";
import { errorDeQuePidio, itemNuevo, quePidioParaEnviar, quePidioVacio, resumirQuePidio } from "../lib/itemsPedido";
import { FALTA_FORMA_PAGO, type DetallePago } from "../lib/pago";
import { usePageTitle } from "../hooks/usePageTitle";
import { formatoTelefono } from "../lib/telefono";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { SIMBOLO_MONEDA } from "../negocio";

const PASOS = ["¿Quién pide?", "¿Qué pidió?", "¿Cuándo lo retira?", "Precio y abono"];
const ULTIMO = PASOS.length;

/** Un pedido se registra en cuatro pasos cortos: quién, qué, cuándo y cuánto. */
export default function NuevoPedido() {
    usePageTitle("Nuevo pedido");
    const navigate = useNavigate();

    // Lo que quedó a medio llenar la última vez, si algo quedó.
    const [recuperado, setRecuperado] = useState(leerBorrador);
    const inicial = recuperado ?? BORRADOR_VACIO;

    const [paso, setPaso] = useState(inicial.paso);
    const [cliente, setCliente] = useState<ClienteResumen | null>(inicial.cliente);
    const [pidio, setPidio] = useState(inicial.pidio);
    // Producto del catálogo vinculado (opcional)
    const [producto, setProducto] = useState<ProductoVinculado | null>(inicial.producto);
    const [notas, setNotas] = useState(inicial.notas);
    // Las fotos no entran en lo que se recupera: el navegador no las guarda.
    const [fotos, setFotos] = useState<File[]>([]);
    const [fechaEntrega, setFechaEntrega] = useState(inicial.fechaEntrega);
    const [precio, setPrecio] = useState(inicial.precio);
    const [abono, setAbono] = useState(inicial.abono);
    const [pago, setPago] = useState<DetallePago | null>(inicial.pago);

    const [verNota, setVerNota] = useState(Boolean(inicial.notas));
    const [verCatalogo, setVerCatalogo] = useState(Boolean(inicial.producto));
    // Cambia al empezar de cero, para que "¿Qué pidió?" también se abra desde el principio.
    const [intento, setIntento] = useState(0);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Los avisos de lo que falta salen al tocar el botón y se van al completarlo.
    const [intentado, setIntentado] = useState(false);
    const titulo = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        guardarBorrador({ cliente, producto, pidio, precio, abono, pago, fechaEntrega, notas, paso });
    }, [cliente, producto, pidio, precio, abono, pago, fechaEntrega, notas, paso]);

    const irA = (n: number) => {
        setError(null);
        setIntentado(false);
        setPaso(n);
        window.scrollTo(0, 0);
        // Quien usa lector de pantalla se entera del paso nuevo.
        requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
    };

    const empezarDeCero = () => {
        setRecuperado(null);
        setCliente(null);
        setPidio(quePidioVacio());
        setProducto(null);
        setNotas("");
        setFotos([]);
        setFechaEntrega("");
        setPrecio("");
        setAbono("");
        setPago(null);
        setVerNota(false);
        setVerCatalogo(false);
        setIntento((n) => n + 1);
        irA(1);
    };

    const errorDelPaso = (n: number): string | null => {
        if (n === 1) return cliente ? null : "Elige o crea el cliente";
        if (n === 2) return errorDeQuePidio(pidio);
        if (n === 3) {
            const [dia, hora] = fechaEntrega.split("T");
            if (!dia) return "Elige el día de entrega";
            return hora ? null : "Elige la hora de entrega";
        }
        if (!(Number(precio) > 0)) return "Ingresa un precio válido";
        const abonado = Number(abono || 0);
        if (Number.isNaN(abonado) || abonado < 0 || abonado > Number(precio)) {
            return `El abono debe estar entre ${SIMBOLO_MONEDA}0 y el precio`;
        }
        return abonado > 0 && !pago ? `${FALTA_FORMA_PAGO} el abono` : null;
    };

    const siguiente = () => {
        if (errorDelPaso(paso)) setIntentado(true);
        else if (paso < ULTIMO) irA(paso + 1);
        else void guardar();
    };

    const subirFotos = async (pedidoId: number): Promise<boolean> => {
        let todas = true;
        for (const foto of fotos) {
            try {
                const formData = new FormData();
                formData.set("imagen", await comprimirFoto(foto));
                await api.postForm(`/pedidos/${pedidoId}/imagenes`, formData);
            } catch {
                todas = false;
            }
        }
        return todas;
    };

    const guardar = async () => {
        // Un borrador recuperado puede traer un paso anterior incompleto.
        const incompleto = [1, 2, 3].find((n) => errorDelPaso(n));
        if (incompleto) {
            irA(incompleto);
            setIntentado(true);
            return;
        }
        setError(null);
        setGuardando(true);
        try {
            const abonado = Number(abono || 0);
            const creado = await api.post<{ id: number }>("/pedidos", {
                clienteId: cliente!.id,
                productoId: producto?.id,
                ...quePidioParaEnviar(pidio),
                precio: Number(precio),
                abono: abonado,
                ...(abonado > 0 ? pago : {}),
                fechaEntrega: new Date(fechaEntrega).toISOString(),
                notas: notas.trim() || undefined,
                // Si ya abonó, el trato está hecho: se ahorra el paso de confirmarlo.
                estado: abonado > 0 ? "CONFIRMADO" : "BORRADOR",
            });
            borrarBorrador();
            // El pedido ya existe: si una foto falla se avisa allá, no se pierde lo registrado.
            const conFotos = await subirFotos(creado.id);
            // Al detalle, no a "Hoy": si la entrega es otro día, ahí no aparecería y
            // parecería que no se guardó. replace: "Volver" no regresa al formulario.
            navigate(`/panel/pedidos/${creado.id}`, { replace: true, state: { recienCreado: true, sinFotos: !conFotos } });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al guardar el pedido");
        } finally {
            setGuardando(false);
        }
    };

    const elegirProducto = (p: ProductoVinculado | null) => {
        setProducto(p);
        if (!p) return;
        // El tipo sale del catálogo, solo si todavía no eligió nada.
        setPidio((v) => {
            if (v.libre) return v.descripcion.trim() ? v : { ...v, descripcion: p.nombre };
            const [primero, ...otros] = v.items;
            if (otros.length > 0 || primero.cantidad || primero.detalle || primero.tipo === p.tipo) return v;
            return { ...v, items: [{ ...itemNuevo(p.tipo), detalle: p.tipo === "OTRO" ? p.nombre : "" }] };
        });
    };

    const aviso = (intentado && errorDelPaso(paso)) || error;

    return (
        <div className="min-h-dvh bg-gray-50">
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <div className="flex items-center gap-3 max-w-lg lg:max-w-[40rem] mx-auto">
                    <IconButton onClick={() => (paso > 1 ? irA(paso - 1) : navigate(-1))} className="-ml-2" aria-label={paso > 1 ? "Paso anterior" : "Volver"}>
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
                    <p className="ml-auto text-base text-gray-600 tabular-nums">
                        Paso {paso} de {ULTIMO}
                    </p>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-2xl mx-auto space-y-6">
                {recuperado && (
                    <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-black/10">
                        <p className="text-base text-gray-800">Recuperamos el pedido que no terminaste.</p>
                        <button
                            type="button"
                            onClick={empezarDeCero}
                            className="min-h-11 shrink-0 text-base font-semibold text-pink-700"
                        >
                            Empezar de cero
                        </button>
                    </div>
                )}

                <h2 ref={titulo} tabIndex={-1} className="text-2xl font-semibold tracking-[-0.02em] text-gray-900 focus:outline-none">
                    {PASOS[paso - 1]}
                </h2>

                {paso === 1 && (
                    <section className="space-y-3">
                        <label htmlFor="pedido-cliente" className="sr-only">Cliente</label>
                        {/* Cliente ya seleccionado */}
                        {cliente ? (
                            <>
                                <div className="bg-pink-50 border border-pink-200 rounded-xl px-4 py-3 flex items-center justify-between">
                                    <div>
                                        <p className="text-base font-medium text-gray-900">{cliente.nombre}</p>
                                        {cliente.referencia && <p className="text-base text-gray-600">{cliente.referencia}</p>}
                                        <p className="text-base text-gray-600">{formatoTelefono(cliente.telefono)}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setCliente(null)}
                                        className="min-h-11 text-base text-gray-600 underline"
                                    >
                                        Cambiar
                                    </button>
                                </div>
                                <AntecedentesCliente clienteId={cliente.id} />
                            </>
                        ) : (
                            <BuscadorCliente id="pedido-cliente" onClienteSeleccionado={setCliente} />
                        )}
                    </section>
                )}

                {paso === 2 && (
                    <section className="space-y-4">
                        <QuePidio
                            key={`${intento}-${producto?.id ?? ""}`}
                            valor={pidio}
                            onChange={(v) => {
                                setIntentado(false); // lo recién agregado todavía no es un olvido
                                setPidio(v);
                            }}
                        />

                        <div className="divide-y divide-gray-100 rounded-2xl bg-white px-4 ring-1 ring-black/5">
                            <div className="py-1">
                                <FotosPorSubir fotos={fotos} onChange={setFotos} />
                            </div>
                            <div className="py-1">
                                {verNota ? (
                                    <div className="py-2">
                                        <label htmlFor="pedido-notas" className="mb-1 block text-base font-medium text-gray-800">
                                            Nota solo para ti
                                        </label>
                                        <textarea
                                            id="pedido-notas"
                                            value={notas}
                                            onChange={(e) => setNotas(e.target.value)}
                                            placeholder="Ej: de dinosaurios, vela dorada, sin nueces"
                                            rows={2}
                                            className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25 bg-white resize-none"
                                        />
                                    </div>
                                ) : (
                                    <button type="button" onClick={() => setVerNota(true)} className="min-h-11 w-full text-left text-base font-medium text-gray-700">
                                        + Nota solo para ti
                                    </button>
                                )}
                            </div>
                            <div className="py-1">
                                {verCatalogo ? (
                                    <div className="py-2">
                                        <label htmlFor="pedido-producto" className="mb-1 block text-base font-medium text-gray-800">
                                            Diseño del catálogo
                                        </label>
                                        <BuscadorProducto id="pedido-producto" value={producto} onChange={elegirProducto} />
                                    </div>
                                ) : (
                                    <button type="button" onClick={() => setVerCatalogo(true)} className="min-h-11 w-full text-left text-base font-medium text-gray-700">
                                        + Es un diseño del catálogo
                                    </button>
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {paso === 3 && <CampoFechaHora id="pedido-fecha" value={fechaEntrega} onChange={setFechaEntrega} />}

                {paso === 4 && (
                    <section className="space-y-4">
                        <div className="rounded-2xl bg-white p-4 text-base ring-1 ring-black/5">
                            <p className="font-semibold text-gray-900">{cliente?.nombre}</p>
                            <p className="whitespace-pre-line break-words text-gray-800">{resumirQuePidio(pidio)}</p>
                            {errorDelPaso(3) === null && <p className="text-gray-600">{fechaEntregaCorta(fechaEntrega)}</p>}
                        </div>
                        <div>
                            <label htmlFor="pedido-precio" className="mb-1 block text-base font-medium text-gray-800">Precio total</label>
                            <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-base">{SIMBOLO_MONEDA}</span>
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
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-base">{SIMBOLO_MONEDA}</span>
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
                            <p className="mt-1 px-0.5 text-sm text-gray-600">
                                {Number(abono) > 0
                                    ? "Con abono, el pedido queda confirmado."
                                    : "Sin abono, queda como borrador hasta que lo confirmes."}
                            </p>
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
                            {Number(abono) > 0 && (
                                <div className="mt-4">
                                    <FormaDePago titulo="¿Cómo pagó el abono?" valor={pago} onChange={setPago} />
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {aviso && (
                    <div role="alert" className="bg-red-50 rounded-xl p-3 text-center">
                        <p className="text-base text-red-700">{aviso}</p>
                    </div>
                )}

                {/* Sin cliente no hay a dónde seguir, y competiría con "Guardar" al crear uno. */}
                {(paso > 1 || cliente) && (
                    <Button type="button" onClick={siguiente} loading={guardando} fullWidth>
                        {guardando ? "Guardando..." : paso < ULTIMO ? "Siguiente" : "Guardar pedido"}
                    </Button>
                )}

                {/* Espacio para que el botón no quede pegado al borde en iPhone */}
                <div className="h-6" />
            </main>
        </div>
    );
}
