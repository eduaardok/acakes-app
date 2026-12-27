import { useState } from "react";
import { api } from "../lib/api";
import { useConfirmar } from "../hooks/useConfirmar";
import { fechaEntregaCorta } from "../lib/fechaPedido";
import {
    aNumero,
    estadoPago,
    FALTA_FORMA_PAGO,
    formatoDinero,
    saldo,
    textoFormaPago,
    type DetallePago,
    type Pago,
} from "../lib/pago";
import { Button } from "./Button";
import { ChevronDownIcon } from "./icons";
import { FormaDePago } from "./FormaDePago";
import { SIMBOLO_MONEDA } from "../negocio";

interface Props {
    pedido: { id: string; precio: number | string; abono: number | string; pagos: Pago[] };
    /** Avisa si se está escribiendo un pago (el teclado ocupa media pantalla). */
    onEditando: (editando: boolean) => void;
    onGuardado: () => Promise<void>;
}

/** Qué formulario está abierto: registrar un pago (cuánto se elige adentro) o corregir cómo se hizo uno. */
type Formulario = { tipo: "nuevo" } | { tipo: "corregir"; pago: Pago };

/** Tarjeta de pago: cuánto falta y registrar un pago. Los ya hechos van plegados. */
export function PagoPedido({ pedido, onEditando, onGuardado }: Props) {
    const confirmar = useConfirmar();
    const [form, setForm] = useState<Formulario | null>(null);
    const [verPagos, setVerPagos] = useState(false);
    const [cuanto, setCuanto] = useState<"todo" | "otro" | null>(null);
    const [monto, setMonto] = useState("");
    const [detalle, setDetalle] = useState<DetallePago | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const pago = estadoPago(pedido.precio, pedido.abono);
    const falta = saldo(pedido.precio, pedido.abono);

    const abrir = (nuevo: Formulario | null) => {
        setForm(nuevo);
        setMonto("");
        setCuanto(null);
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
        if (form.tipo === "nuevo" && !cuanto) return setError("Elige cuánto pagó");
        if (cuanto === "otro") {
            if (!monto || Number.isNaN(n) || n <= 0) return setError("Escribe cuánto pagó");
            if (n > falta + 0.001) return setError(`Eso supera el precio. Lo que falta es ${formatoDinero(falta)}`);
        }
        if (!detalle) return setError(FALTA_FORMA_PAGO);
        const ruta = `/pedidos/${pedido.id}/pagos`;
        void ejecutar(() =>
            form.tipo === "corregir"
                ? api.patch(`${ruta}/${form.pago.id}`, detalle)
                : api.post(ruta, cuanto === "otro" ? { ...detalle, monto: n } : detalle)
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
            {pago === "PAGADO" ? (
                <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold text-emerald-800">Pagado completo</h2>
                    <span className="text-xl font-bold tabular-nums text-gray-900">{formatoDinero(pedido.precio)}</span>
                </div>
            ) : (
                <div>
                    <div className="flex items-baseline justify-between gap-3">
                        <h2 className="text-lg font-semibold text-gray-900">Falta cobrar</h2>
                        <span className="text-xl font-bold tabular-nums text-amber-700">{formatoDinero(falta)}</span>
                    </div>
                    <p className="text-base text-gray-600 tabular-nums">
                        {aNumero(pedido.abono) > 0
                            ? `Total ${formatoDinero(pedido.precio)}, ya pagó ${formatoDinero(pedido.abono)}`
                            : "Todavía no ha pagado nada"}
                    </p>
                </div>
            )}

            {pago !== "PAGADO" && form === null && (
                <Button type="button" variant="secondary" size="sm" fullWidth onClick={() => abrir({ tipo: "nuevo" })}>
                    Registrar pago
                </Button>
            )}

            {form && (
                <div className="space-y-3 border-t border-gray-100 pt-3">
                    {form.tipo === "corregir" ? (
                        <p className="text-base text-gray-800">
                            Pago de <strong>{formatoDinero(form.pago.monto)}</strong>
                        </p>
                    ) : (
                        <fieldset>
                            <legend className="mb-1.5 text-base font-medium text-gray-800">¿Cuánto pagó?</legend>
                            <div className="flex flex-wrap gap-2">
                                {([
                                    ["todo", `Todo lo que falta, ${formatoDinero(falta)}`],
                                    ["otro", "Otro monto"],
                                ] as const).map(([valor, texto]) => (
                                    <label
                                        key={valor}
                                        className="flex min-h-12 cursor-pointer items-center rounded-xl bg-white px-4 text-base font-medium text-gray-700 ring-1 ring-black/15 has-checked:bg-gray-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600"
                                    >
                                        <input
                                            type="radio"
                                            name={`cuanto-${pedido.id}`}
                                            className="sr-only"
                                            checked={cuanto === valor}
                                            onChange={() => { setCuanto(valor); setError(null); }}
                                        />
                                        {texto}
                                    </label>
                                ))}
                            </div>
                            {cuanto === "otro" && (
                                <div className="relative mt-2">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">{SIMBOLO_MONEDA}</span>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="0.01"
                                        autoFocus
                                        aria-label="Cuánto pagó"
                                        value={monto}
                                        onChange={(e) => { setMonto(e.target.value); setError(null); }}
                                        className="w-full rounded-xl border border-gray-300 py-3 pl-8 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                    />
                                </div>
                            )}
                        </fieldset>
                    )}
                    <FormaDePago valor={detalle} onChange={(d) => { setDetalle(d); setError(null); }} />
                    <div className="grid grid-cols-2 gap-2">
                        <Button type="button" variant="secondary" size="sm" disabled={guardando} onClick={() => abrir(null)}>
                            Cancelar
                        </Button>
                        <Button type="button" size="sm" loading={guardando} onClick={guardar}>
                            Guardar
                        </Button>
                    </div>
                </div>
            )}
            {pedido.pagos.length > 0 && form === null && (
                <div>
                    <button
                        type="button"
                        onClick={() => setVerPagos((v) => !v)}
                        aria-expanded={verPagos}
                        className="-mb-2 flex min-h-11 w-full items-center justify-between text-base font-medium text-gray-600"
                    >
                        {verPagos ? "Ocultar pagos" : `Ver pagos (${pedido.pagos.length})`}
                        <ChevronDownIcon className={`h-5 w-5 transition-transform duration-150 ${verPagos ? "rotate-180" : ""}`} />
                    </button>
                    {verPagos && (
                <ul className="mt-2 divide-y divide-gray-100 border-t border-gray-100" aria-label="Pagos registrados">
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
