import { useId, useState } from "react";
import { detectarTelefono, MENSAJE_TELEFONO_INVALIDO } from "../lib/telefono";

interface Props {
    value: string;
    onChange: (valor: string) => void;
    /** id del campo, si tiene un <label> visible; si no, se anuncia como "Teléfono". */
    id?: string;
    autoComplete?: string;
}

/**
 * Teléfono con detección de país: sin "+" se entiende el país del negocio y con "+" cualquier otro.
 * Debajo muestra qué se detectó, para confirmarlo antes de guardar.
 */
export function CampoTelefono({ value, onChange, id, autoComplete = "off" }: Props) {
    const [salio, setSalio] = useState(false);
    const idNota = useId();
    const detectado = detectarTelefono(value);
    const conError = salio && value.trim() !== "" && !detectado;

    return (
        <div>
            <input
                id={id}
                type="tel"
                value={value}
                onChange={(e) => {
                    setSalio(false);
                    onChange(e.target.value);
                }}
                onBlur={() => setSalio(true)}
                aria-label={id ? undefined : "Teléfono"}
                aria-invalid={conError || undefined}
                aria-describedby={idNota}
                placeholder="Teléfono"
                autoComplete={autoComplete}
                className={`w-full rounded-xl border bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 ${
                    conError ? "border-red-300 focus:ring-red-500/25" : "border-gray-200 focus:ring-pink-600/25"
                }`}
            />
            {/* Alto fijo de dos líneas: si creciera al salir del campo, el botón de guardar
                se movería justo al tocarlo y el toque se perdería. */}
            <p
                id={idNota}
                aria-live="polite"
                className={`mt-1 min-h-10 px-0.5 text-sm ${
                    detectado ? "font-medium text-emerald-700" : conError ? "text-red-700" : "text-gray-600"
                }`}
            >
                {detectado
                    ? `${detectado.pais} · ${detectado.formato}`
                    : conError
                      ? MENSAJE_TELEFONO_INVALIDO
                      : "Si es de otro país, empieza con + y el código."}
            </p>
        </div>
    );
}
