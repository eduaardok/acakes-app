import { useId, useState } from "react";
import { EyeIcon, EyeOffIcon } from "./icons";

interface Props {
    label: string;
    value: string;
    onChange: (valor: string) => void;
    autoComplete: "current-password" | "new-password";
    /** Texto de ayuda bajo el campo (gris). */
    ayuda?: string;
    /** Error del campo (rojo); reemplaza a la ayuda mientras exista. */
    error?: string | null;
    autoFocus?: boolean;
}

/**
 * Campo de contraseña con botón para ver lo escrito. Pensado para el celular:
 * escribir a ciegas en pantalla chica es donde más se equivoca la gente.
 */
export function PasswordInput({ label, value, onChange, autoComplete, ayuda, error, autoFocus }: Props) {
    const [visible, setVisible] = useState(false);
    const id = useId();
    const idNota = `${id}-nota`;
    const nota = error || ayuda;

    return (
        <div>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700">
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    autoComplete={autoComplete}
                    autoFocus={autoFocus}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={nota ? idNota : undefined}
                    className={`w-full rounded-xl border bg-white py-3 pl-4 pr-12 text-base focus:outline-none focus:ring-2 ${
                        error ? "border-red-300 focus:ring-red-500/25" : "border-gray-200 focus:ring-pink-600/25"
                    }`}
                />
                <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-pressed={visible}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-gray-500 transition-colors duration-150 hover:text-gray-800"
                >
                    {visible ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                </button>
            </div>
            {nota && (
                <p id={idNota} className={`mt-1 px-0.5 text-sm ${error ? "text-red-600" : "text-gray-500"}`}>
                    {nota}
                </p>
            )}
        </div>
    );
}
