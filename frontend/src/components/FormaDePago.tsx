import { useId } from "react";
import { useCuentas } from "../hooks/useCuentas";
import type { DetallePago } from "../lib/pago";

interface Props {
    titulo?: string;
    valor: DetallePago | null;
    onChange: (valor: DetallePago) => void;
}

/** Efectivo o transferencia a alguien, en un solo toque. Nada viene elegido: así el reparto es real. */
export function FormaDePago({ titulo = "¿Cómo pagó?", valor, onChange }: Props) {
    const nombre = useId();
    const { cuentas } = useCuentas();
    const activas = cuentas?.filter((c) => c.activa) ?? [];

    const opciones: { clave: string; texto: string; detalle: DetallePago }[] = [
        { clave: "efectivo", texto: "Efectivo", detalle: { metodo: "EFECTIVO", cuentaId: null } },
        ...activas.map((c) => ({
            clave: String(c.id),
            texto: `Transferencia a ${c.nombre}`,
            detalle: { metodo: "TRANSFERENCIA" as const, cuentaId: c.id },
        })),
        // Sin nombres configurados (o si no cargaron) igual se puede registrar.
        ...(activas.length === 0
            ? [{ clave: "sin-cuenta", texto: "Transferencia", detalle: { metodo: "TRANSFERENCIA" as const, cuentaId: null } }]
            : []),
    ];

    return (
        <fieldset>
            <legend className="mb-1.5 text-base font-medium text-gray-800">{titulo}</legend>
            <div className="flex flex-wrap gap-2">
                {opciones.map((o) => (
                    <label
                        key={o.clave}
                        className="flex min-h-12 cursor-pointer items-center rounded-xl bg-white px-4 text-base font-medium text-gray-700 ring-1 ring-black/15 has-checked:bg-gray-800 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600"
                    >
                        <input
                            type="radio"
                            name={nombre}
                            className="sr-only"
                            checked={valor?.metodo === o.detalle.metodo && valor.cuentaId === o.detalle.cuentaId}
                            onChange={() => onChange(o.detalle)}
                        />
                        {o.texto}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
