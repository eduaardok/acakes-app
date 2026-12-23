import { useState } from "react";
import { api } from "../lib/api";
import { aNumero, estadoPago, formatoDinero, PAGO_CONFIG, saldo } from "../lib/pago";
import { Button } from "./Button";
import { SIMBOLO_MONEDA } from "../negocio";

interface Props {
    pedido: { id: string; precio: number | string; abono: number | string };
    /** Avisa si se está escribiendo un abono (el teclado ocupa media pantalla). */
    onEditando: (editando: boolean) => void;
    onGuardado: () => Promise<void>;
}

/** Tarjeta de pago: cuánto vale, cuánto abonó, cuánto falta, y registrar abonos. */
export function PagoPedido({ pedido, onEditando, onGuardado }: Props) {
    const [abierto, setAbierto] = useState(false);
    const [monto, setMonto] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const pago = estadoPago(pedido.precio, pedido.abono);
    const cfg = PAGO_CONFIG[pago];
    const falta = saldo(pedido.precio, pedido.abono);

    const abrir = (v: boolean) => {
        setAbierto(v);
        setMonto("");
        setError(null);
        onEditando(v);
    };

    const guardar = async (nuevoAbono: number) => {
        setGuardando(true);
        setError(null);
        try {
            await api.patch(`/pedidos/${pedido.id}`, { abono: nuevoAbono });
            abrir(false);
            await onGuardado();
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo guardar el pago");
        } finally {
            setGuardando(false);
        }
    };

    const registrar = () => {
        const n = Number(monto);
        if (!monto || Number.isNaN(n) || n <= 0) {
            setError("Escribe cuánto abonó");
            return;
        }
        const total = aNumero(pedido.abono) + n;
        if (total > aNumero(pedido.precio) + 0.001) {
            setError(`Eso supera el precio. Lo que falta es ${formatoDinero(falta)}`);
            return;
        }
        void guardar(Math.round(total * 100) / 100);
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

            {pago !== "PAGADO" && !abierto && (
                <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => abrir(true)}>
                        Registrar abono
                    </Button>
                    <Button type="button" size="sm" loading={guardando} onClick={() => void guardar(aNumero(pedido.precio))}>
                        Pagado completo
                    </Button>
                </div>
            )}

            {abierto && (
                <div className="space-y-2">
                    <label htmlFor="abono-nuevo" className="text-base font-medium text-gray-700">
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
                    <div className="grid grid-cols-2 gap-2">
                        <Button type="button" variant="secondary" size="sm" onClick={() => abrir(false)}>
                            Cancelar
                        </Button>
                        <Button type="button" size="sm" loading={guardando} onClick={registrar}>
                            Guardar abono
                        </Button>
                    </div>
                </div>
            )}
            {error && (
                <p role="alert" className="text-sm text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
