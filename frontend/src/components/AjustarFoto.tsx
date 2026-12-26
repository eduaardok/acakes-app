import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { urlVariante } from "../lib/imagen";
import type { ProductoDetalle } from "../hooks/useProducto";
import { ProductoCard } from "../public/components/ProductoCard";
import { Button } from "./Button";
import { Dialogo } from "./Dialogo";

interface Props {
    producto: ProductoDetalle;
    onCerrar: () => void;
    onGuardado: () => Promise<void>;
}

/** Ancho / alto de la foto dentro de ProductoCard (aspect-[4/5]). */
const PROPORCION_TARJETA = 4 / 5;
/** Si sobra menos del 2 %, no hay nada útil que ajustar. */
const SOBRANTE_MINIMO = 0.02;

const limitar = (n: number) => Math.min(100, Math.max(0, n));

/**
 * Elige qué parte de la foto principal se ve en el catálogo. La vista previa es la misma tarjeta
 * del sitio, así que lo que se ve aquí es lo que ve el cliente.
 */
export function AjustarFoto({ producto, onCerrar, onGuardado }: Props) {
    const foto = producto.imagenes[0];
    const [encuadre, setEncuadre] = useState(foto.encuadre ?? 50);
    const [proporcion, setProporcion] = useState<number | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const arrastre = useRef<{ inicio: number; desde: number } | null>(null);

    useEffect(() => {
        let cancelado = false;
        const img = new Image();
        img.onload = () => !cancelado && setProporcion(img.naturalWidth / img.naturalHeight);
        img.onerror = () => !cancelado && setError("No se pudo cargar la foto. Revisa tu conexión.");
        img.src = urlVariante(foto.url, 400);
        return () => {
            cancelado = true;
        };
    }, [foto.url]);

    // Más alta que la tarjeta: se corta arriba y abajo. Más ancha: a los lados.
    const vertical = proporcion !== null && proporcion < PROPORCION_TARJETA;
    // Cuánto sobra de la foto, medido en tamaños de tarjeta.
    const sobrante =
        proporcion === null ? 0 : (vertical ? PROPORCION_TARJETA / proporcion : proporcion / PROPORCION_TARJETA) - 1;
    const ajustable = sobrante > SOBRANTE_MINIMO;
    const nombres = vertical ? ["Arriba", "Centro", "Abajo"] : ["Izquierda", "Centro", "Derecha"];

    const guardar = async () => {
        setGuardando(true);
        setError(null);
        try {
            await api.patch(`/productos/${producto.id}/imagenes/${foto.id}/encuadre`, { encuadre: Math.round(encuadre) });
            onCerrar();
            await onGuardado();
        } catch {
            setError("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
            setGuardando(false);
        }
    };

    return (
        <Dialogo titulo="Ajustar foto" onCerrar={onCerrar} bloqueado={guardando}>
            <p className="-mt-3 text-base text-gray-600">
                {proporcion !== null && !ajustable
                    ? "Esta foto ya se ve completa en el catálogo."
                    : "Así se verá en el catálogo. Desliza la foto para moverla."}
            </p>

            <div className="relative mx-auto w-40">
                {/* inert: es solo una muestra, el enlace de la tarjeta no debe abrirse. */}
                <div inert>
                    <ProductoCard
                        producto={{
                            ...producto,
                            // Sin etiquetas: así todo entra en un celular pequeño.
                            tematicas: [],
                            ocasiones: [],
                            imagenes: [{ url: foto.url, encuadre }],
                            _count: { imagenes: producto.imagenes.length },
                        }}
                    />
                </div>
                {ajustable && (
                    <div
                        role="slider"
                        tabIndex={0}
                        aria-label="Parte de la foto que se ve"
                        aria-orientation={vertical ? "vertical" : "horizontal"}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(encuadre)}
                        className="absolute inset-x-0 top-0 aspect-[4/5] cursor-grab touch-none rounded-t-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 active:cursor-grabbing"
                        onPointerDown={(e) => {
                            e.currentTarget.setPointerCapture(e.pointerId);
                            arrastre.current = { inicio: vertical ? e.clientY : e.clientX, desde: encuadre };
                        }}
                        onPointerMove={(e) => {
                            if (!arrastre.current) return;
                            const { width, height } = e.currentTarget.getBoundingClientRect();
                            const movido = (vertical ? e.clientY : e.clientX) - arrastre.current.inicio;
                            const recorrido = (vertical ? height : width) * sobrante;
                            // La foto sigue al dedo: al bajarla aparece la parte de arriba.
                            setEncuadre(limitar(arrastre.current.desde - (movido / recorrido) * 100));
                        }}
                        onPointerUp={() => (arrastre.current = null)}
                        onPointerCancel={() => (arrastre.current = null)}
                        onKeyDown={(e) => {
                            const paso = { ArrowUp: -5, ArrowLeft: -5, ArrowDown: 5, ArrowRight: 5 }[e.key];
                            if (!paso) return;
                            e.preventDefault();
                            setEncuadre((v) => limitar(v + paso));
                        }}
                    />
                )}
            </div>

            {ajustable && (
                <div className="grid grid-cols-3 gap-2">
                    {nombres.map((nombre, i) => {
                        const elegido = Math.round(encuadre) === i * 50;
                        return (
                            <button
                                key={nombre}
                                type="button"
                                aria-pressed={elegido}
                                onClick={() => setEncuadre(i * 50)}
                                className={`min-h-12 rounded-xl px-1 text-base font-medium ring-1 ${
                                    elegido ? "bg-gray-800 text-white ring-gray-800" : "bg-white text-gray-700 ring-black/15"
                                }`}
                            >
                                {nombre}
                            </button>
                        );
                    })}
                </div>
            )}

            {error && (
                <p role="alert" className="text-base text-red-700">
                    {error}
                </p>
            )}

            {proporcion !== null && !ajustable ? (
                <Button type="button" variant="secondary" size="sm" fullWidth onClick={onCerrar}>
                    Cerrar
                </Button>
            ) : (
                <Button type="button" size="sm" fullWidth disabled={!ajustable} loading={guardando} onClick={() => void guardar()}>
                    Guardar
                </Button>
            )}
        </Dialogo>
    );
}
