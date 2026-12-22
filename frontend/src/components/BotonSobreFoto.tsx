import type { ButtonHTMLAttributes } from "react";
import { Spinner } from "./Spinner";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
    esquina: "izquierda" | "derecha";
    cargando?: boolean;
}

/** Botón encima de una miniatura: círculo pequeño a la vista, 44 px para el dedo. */
export function BotonSobreFoto({ esquina, cargando, children, ...resto }: Props) {
    return (
        <button
            type="button"
            disabled={cargando}
            className={`absolute top-0 flex h-11 w-11 items-center justify-center disabled:opacity-50 ${
                esquina === "izquierda" ? "left-0" : "right-0"
            }`}
            {...resto}
        >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white">
                {cargando ? <Spinner className="h-4 w-4" /> : children}
            </span>
        </button>
    );
}
