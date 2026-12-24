import type { ParteCobro } from "../hooks/useIngresos";
import { formatoDinero, textoFormaPago } from "../lib/pago";

/** A dónde llegó lo cobrado: efectivo y transferencias a cada quien, en monto y porcentaje. */
export function RepartoCobros({ reparto, cobrado }: { reparto: ParteCobro[]; cobrado: number }) {
    // Todavía sin nada que repartir: solo pagos anteriores al registro de la forma de pago.
    if (cobrado <= 0 || reparto.every((p) => p.tipo === "SIN_DETALLE")) return null;
    return (
        <div className="mt-4 border-t border-gray-100 pt-4">
            <h2 className="text-base text-gray-600">Cómo llegó lo cobrado</h2>
            <ul className="mt-2 space-y-2.5">
                {reparto.map((p) => {
                    const porcentaje = (p.monto / cobrado) * 100;
                    return (
                        <li key={`${p.tipo}-${p.cuenta}`}>
                            <div className="flex items-baseline justify-between gap-3 text-base">
                                <span className="text-gray-800">{textoFormaPago(p.tipo, p.cuenta)}</span>
                                <span className="shrink-0 tabular-nums">
                                    <span className="font-semibold text-gray-900">{formatoDinero(p.monto)}</span>
                                    <span className="ml-2 inline-block w-11 text-right text-gray-600">
                                        {porcentaje < 1 ? "<1" : Math.round(porcentaje)} %
                                    </span>
                                </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                                <div
                                    className={`h-full rounded-full ${p.tipo === "SIN_DETALLE" ? "bg-gray-400" : "bg-emerald-700"}`}
                                    style={{ width: `${porcentaje}%` }}
                                />
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
