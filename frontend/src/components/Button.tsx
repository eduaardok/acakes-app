import type { ButtonHTMLAttributes } from "react";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "danger" | "custom";
type Size = "sm" | "md";
type Shape = "rounded" | "pill";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
    fullWidth?: boolean;
    /** Muestra un spinner y deshabilita el botón — mismo criterio en toda la app para "acción en curso". */
    loading?: boolean;
    /** "pill" (radio completo) es la forma de la capa pública; el admin usa "rounded". */
    shape?: Shape;
}

// Feedback en el press (Apple HIG): el hundimiento es instantáneo (100ms) y sin
// overshoot; el hover solo cambia el tono, nunca "levanta" el botón con sombra.
const BASE =
    "inline-flex items-center justify-center gap-2 font-semibold transition-[background-color,box-shadow,transform,border-color,color] duration-150 ease-out active:scale-[0.97] active:duration-100 disabled:opacity-50 disabled:pointer-events-none";

const VARIANTS: Record<Variant, string> = {
    primary: "bg-pink-600 text-white hover:bg-pink-700",
    secondary: "bg-white text-gray-700 ring-1 ring-black/10 hover:bg-gray-50",
    danger: "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50",
    // Sin color propio — para acciones cuyo color codifica significado (ej. el
    // estado destino de un pedido) y no debe forzarse al tono primario/pink.
    custom: "",
};

const SIZES: Record<Size, string> = {
    sm: "min-h-12 py-3 text-base",
    md: "min-h-14 py-4 text-base",
};

// El padding horizontal va con la forma: la píldora necesita más aire lateral.
const SHAPES: Record<Shape, Record<Size, string>> = {
    rounded: { sm: "rounded-xl px-4", md: "rounded-2xl px-4" },
    pill: { sm: "rounded-full px-5", md: "rounded-full px-7" },
};

/**
 * Botón de acción compartido para el admin — unifica los estilos de
 * "guardar", "cancelar" y acciones destructivas que antes se repetían con
 * pequeñas variaciones (radio, padding, tono, transición) en cada pantalla.
 */
export function Button({
    variant = "primary",
    size = "md",
    shape = "rounded",
    fullWidth,
    loading,
    disabled,
    className = "",
    children,
    ...rest
}: Props) {
    return (
        <button
            disabled={disabled || loading}
            className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${SHAPES[shape][size]} ${fullWidth ? "w-full" : ""} ${className}`}
            {...rest}
        >
            {loading && <Spinner />}
            {children}
        </button>
    );
}
