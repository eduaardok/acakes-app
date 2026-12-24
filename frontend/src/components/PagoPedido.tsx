import { useState } from "react";
import { api } from "../lib/api";
import { useConfirmar } from "../hooks/useConfirmar";
import { fechaEntregaCorta } from "../lib/fechaPedido";
import {
    estadoPago,
    FALTA_FORMA_PAGO,
    formatoDinero,
    PAGO_CONFIG,
    saldo,
    textoFormaPago,
    type DetallePago,
    type Pago,
} from "../lib/pago";
import { Button } from "./Button";
import { FormaDePago } from "./FormaDePago";
import { SIMBOLO_MONEDA } from "../negocio";

interface Props {
    pedido: { id: string; precio: number | string; abono: number | string; pagos: Pago[] };
    /** Avisa si se está escribiendo un pago (el teclado ocupa media pantalla). */
    onEditando: (editando: boolean) => void;
    onGuardado: () => Promise<void>;
}

/** Qué formulario está abierto: un abono, todo lo que falta, o corregir cómo se hizo un pago. */
type Formulario = { tipo: "abono" } | { tipo: "completo" } | { tipo: "corregir"; pago: Pago };

/** Tarjeta de pago: cuánto vale, qué pagos hay, cuánto falta, y registrar más. */
export function PagoPedido({ pedido, onEditando, onGuardado }: Props) {
    const confirmar = useConfirmar();
    const [form, setForm] = useState<Formulario | null>(null);
    const [monto, setMonto] = useState("");
    const [detalle, setDetalle] = useState<DetallePago | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const pago = estadoPago(pedido.precio, pedido.abono);
    const cfg = PAGO_CONFIG[pago];
    const falta = saldo(pedido.precio, pedido.abono);

    const abrir = (nuevo: Formulario | null) => {
        setForm(nuevo);
        setMonto("");
        setDetalle(
            nuevo?.tipo === "corregir" && nuevo.pago.metodo
                ? { metodo: nuevo.pago.metodo, cuentaId: nuevo.pago.cuentaId }
                : null
        );
        setError(null);
        onEditando(nuevo !== null);
    };

    const ejecutar = async (accion: () => Promise<unknown>) => {
        setGuardando(true);
        setError(null);
        try {
            await accion();
            abrir(null);
            await onGuardado();
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo guardar el pago");
        } finally {
            setGuardando(false);
        }
    };

    const guardar = () => {
        if (!form) return;
        const n = Number(monto);
        if (form.tipo === "abono") {
            if (!monto || Number.isNaN(n) || n <= 0) return setError("Escribe cuánto abonó");
            if (n > falta + 0.001) return setError(`Eso supera el precio. Lo que falta es ${formatoDinero(falta)}`);
        }
        if (!detalle) return setError(FALTA_FORMA_PAGO);
        const ruta = `/pedidos/${pedido.id}/pagos`;
        void ejecutar(() =>
            form.tipo === "corregir"
                ? api.patch(`${ruta}/${form.pago.id}`, detalle)
                : api.post(ruta, form.tipo === "abono" ? { ...detalle, monto: n } : detalle)
        );
    };

    const eliminar = async (p: Pago) => {
        const si = await confirmar({
            titulo: `¿Eliminar el pago de ${formatoDinero(p.monto)}?`,
            texto: "El pedido volverá a deber ese monto.",
            confirmar: "Eliminar",
            destructivo: true,
        });
        if (si) void ejecutar(() => api.del(`/pedidos/${pedido.id}/pagos/${p.id}`));
    };

    return (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium uppercase tracking-wide text-gray-500">Pago</p>
                <span className={`rounded-full px-3 py-1 text-base font-semibold ${cfg.bg} ${cfg.text}`}>{cfg.label}</span>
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
                <div className="flex justify-between border-t border-gray-100 pt-3 text-lg">
                    <span className="font-medium text-gray-800">Falta cobrar</span>
                    <span className="font-bold text-amber-700">{formatoDinero(falta)}</span>
                </div>
            )}

            {pedido.pagos.length > 0 && form === null && (
                <ul className="divide-y divide-gray-100 border-t border-gray-100" aria-label="Pagos registrados">
                    {pedido.pagos.map((p) => (
                        <li key={p.id} className="py-3">
                            <div className="flex justify-between gap-3 text-base">
                                <span className="text-gray-800">{textoFormaPago(p.metodo, p.cuenta?.nombre)}</span>
                                <span className="font-semibold text-gray-900 tabular-nums">{formatoDinero(p.monto)}</span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                {/* Los antiguos no guardaron cuándo se pagó. */}
                                <span className="text-sm text-gray-600">
                                    {p.metodo ? fechaEntregaCorta(p.creadoEn) : "Registrado antes"}
                                </span>
                                <span className="flex">
                                    <button
                                        type="button"
                                        onClick={() => abrir({ tipo: "corregir", pago: p })}
                                        className="min-h-11 px-2 text-base font-medium text-pink-700"
                                    >
                                        {p.metodo ? "Corregir" : "Completar"}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={guardando}
                                        onClick={() => void eliminar(p)}
                                        className="min-h-11 pl-2 text-base font-medium text-gray-600"
                                    >
                                        Eliminar
                                    </button>
                                </span>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {pago !== "PAGADO" && form === null && (
                <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => abrir({ tipo: "abono" })}>
                        Registrar abono
                    </Button>
                    <Button type="button" size="sm" onClick={() => abrir({ tipo: "completo" })}>
                        Pagado completo
                    </Button>
                </div>
            )}

            {form && (
                <div className="space-y-3 border-t border-gray-100 pt-3">
                    {form.tipo === "abono" ? (
                        <div>
                            <label htmlFor="abono-nuevo" className="mb-1.5 block text-base font-medium text-gray-800">
                                ¿Cuánto abonó ahora?
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">{SIMBOLO_MONEDA}</span>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    autoFocus
                                    id="abono-nuevo"
                                    value={monto}
                                    onChange={(e) => setMonto(e.target.value)}
                                    className="w-full rounded-xl border border-gray-300 py-3 pl-8 pr-3 focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                />
                            </div>
                        </div>
                    ) : (
                        <p className="text-base text-gray-800">
                            {form.tipo === "completo" ? "Paga lo que falta: " : "Pago de "}
                            <strong>{formatoDinero(form.tipo === "completo" ? falta : form.pago.monto)}</strong>
                        </p>
                    )}
                    <FormaDePago valor={detalle} onChange={(d) => { setDetalle(d); setError(null); }} />
                    <div className="grid grid-cols-2 gap-2">
                        <Button type="button" variant="secondary" size="sm" disabled={guardando} onClick={() => abrir(null)}>
                            Cancelar
                        </Button>
                        <Button type="button" size="sm" loading={guardando} onClick={guardar}>
                            {form.tipo === "abono" ? "Guardar abono" : "Guardar"}
                        </Button>
                    </div>
                </div>
            )}
            {error && (
                <p role="alert" className="text-base text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
