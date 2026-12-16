import { useId } from "react";

// Adornos de temporada. Solo SVG/CSS (sin imágenes ni emojis) para no sumar
// peso en conexiones lentas. Quien los usa decide cuándo mostrarlos con
// esTemporadaNavidad() de lib/temporada.ts.
//
// Rojo, verde y dorado aparecen solo aquí: son colores de la temporada, no de
// la marca, y desaparecen con ella.

const FOCOS = ["#DC2626", "#F59E0B", "#15803D", "#2563EB"];

/**
 * Tira de luces (cable que cuelga + focos) que se repite a lo ancho del
 * contenedor. Pensada para ir pegada al borde de un header o de la bottom nav.
 */
export function GuirnaldaNavidad({ className = "" }: { className?: string }) {
    // Cada patrón necesita un id propio por si hay dos guirnaldas en la página.
    const id = useId().replace(/:/g, "");
    const ancho = 96;
    return (
        <svg
            className={`pointer-events-none block h-3.5 w-full ${className}`}
            aria-hidden
            focusable="false"
        >
            <defs>
                <pattern id={`guirnalda-${id}`} width={ancho} height="14" patternUnits="userSpaceOnUse">
                    {/* Cable: dos curvas que cuelgan por tramo */}
                    <path
                        d="M0 1.5 Q12 6.5 24 1.5 T48 1.5 T72 1.5 T96 1.5"
                        fill="none"
                        stroke="#14532D"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                    />
                    {FOCOS.map((color, i) => {
                        const x = 12 + i * 24;
                        return (
                            <g key={color}>
                                {/* Casquillo */}
                                <rect x={x - 1.4} y="3.6" width="2.8" height="2" rx="0.5" fill="#14532D" />
                                {/* Foco */}
                                <ellipse cx={x} cy="9" rx="2.6" ry="3.6" fill={color} />
                                {/* Brillo */}
                                <ellipse cx={x - 0.9} cy="7.8" rx="0.7" ry="1.2" fill="#fff" opacity="0.55" />
                            </g>
                        );
                    })}
                </pattern>
            </defs>
            <rect width="100%" height="14" fill={`url(#guirnalda-${id})`} />
        </svg>
    );
}

// Posiciones fijas (no aleatorias en cada render): la nieve se ve igual al
// volver a la página y no provoca saltos. left %, tamaño px, duración s,
// retraso s (negativo = ya está cayendo al cargar), deriva lateral px.
const COPOS: Array<[number, number, number, number, number]> = [
    [4, 6, 13, -2, 18],
    [11, 4, 16, -9, -12],
    [18, 7, 12, -5, 14],
    [26, 5, 17, -12, -16],
    [33, 4, 14, -3, 10],
    [41, 6, 15, -10, -14],
    [49, 5, 13, -7, 16],
    [57, 7, 18, -14, -10],
    [64, 4, 12, -1, 12],
    [72, 6, 16, -8, -18],
    [79, 5, 14, -11, 14],
    [87, 7, 17, -4, -12],
    [94, 4, 13, -6, 10],
    [22, 3, 19, -16, 8],
    [68, 3, 20, -13, -8],
];

/**
 * Nieve suave en CSS. El contenedor padre debe ser `relative overflow-hidden`.
 * Con reduced-motion se oculta por completo (ver .nieve en index.css).
 */
export function NieveNavidad() {
    return (
        <div className="nieve pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
            {COPOS.map(([left, size, dur, delay, deriva], i) => (
                <span
                    key={i}
                    className="nieve-copo"
                    style={
                        {
                            left: `${left}%`,
                            width: size,
                            height: size,
                            animationDuration: `${dur}s`,
                            animationDelay: `${delay}s`,
                            "--deriva": `${deriva}px`,
                        } as React.CSSProperties
                    }
                />
            ))}
        </div>
    );
}

/** Píldora corta de temporada para el hero de la landing. */
export function AvisoNavidad() {
    return (
        <p className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3.5 py-1.5 text-sm font-medium text-red-800 ring-1 ring-red-600/15">
            <EstrellaIcon className="h-4 w-4 text-amber-500" />
            Felices fiestas · Pide tu pastel navideño
        </p>
    );
}

function EstrellaIcon({ className = "" }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
        </svg>
    );
}
