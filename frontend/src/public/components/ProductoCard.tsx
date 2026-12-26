import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { CakeIcon } from "../../components/icons";
import { PhotoCountBadge } from "../../components/PhotoCountBadge";
import { TIPO_PRODUCTO_LABEL, type TipoProducto } from "../../lib/tipoProducto";
import { estiloEncuadre, imagenResponsive } from "../../lib/imagen";

// Subconjunto de campos que la card necesita — permite reusarla con
// respuestas distintas (catálogo completo vs. resumen de /mis-favoritos).
export interface ProductoCardData {
    id: number;
    nombre: string;
    tipo: TipoProducto;
    tematicas: { id: string; nombre: string }[];
    ocasiones: { id: string; nombre: string }[];
    // El listado solo trae la primera foto — _count.imagenes es el total real.
    imagenes: { url: string; encuadre?: number }[];
    _count: { imagenes: number };
}

interface Props {
    producto: ProductoCardData;
    animationDelayMs?: number;
    /** Acción adicional (ej. quitar de favoritos), superpuesta sobre la imagen. */
    accionExtra?: ReactNode;
}

export function ProductoCard({ producto, animationDelayMs, accionExtra }: Props) {
    const imagen = producto.imagenes[0];

    // Hairline + sombra corta (superficie chica); el press se siente al instante.
    return (
        <Link
            to={`/producto/${producto.id}`}
            style={animationDelayMs ? { animationDelay: `${animationDelayMs}ms` } : undefined}
            className="animate-rise-in group relative block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition-[transform,box-shadow] duration-150 ease-out hover:shadow-md active:scale-[0.98] active:duration-100"
        >
            {accionExtra && (
                <div className="absolute right-2 top-2 z-10">{accionExtra}</div>
            )}
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-gray-100">
                {imagen ? (
                    <img
                        {...imagenResponsive(imagen.url, "(min-width: 1024px) 280px, 50vw", 400)}
                        style={estiloEncuadre(imagen.encuadre)}
                        alt={producto.nombre}
                        width={400}
                        height={500}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                ) : (
                    <div className="flex h-full w-full items-center justify-center text-gray-300">
                        <CakeIcon className="h-10 w-10" />
                    </div>
                )}
                <PhotoCountBadge count={producto._count.imagenes} />
            </div>
            <div className="p-3">
                <p className="line-clamp-2 min-h-[2.5rem] font-semibold leading-tight text-gray-900">{producto.nombre}</p>
                {/* Casi todo son pasteles: solo se aclara cuando no lo es. */}
                {producto.tipo !== "PASTEL" && (
                    <p className="mt-1 text-xs text-gray-600">{TIPO_PRODUCTO_LABEL[producto.tipo]}</p>
                )}
                {(producto.tematicas.length > 0 || producto.ocasiones.length > 0) && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {producto.tematicas.map((tematica) => (
                            <span
                                key={tematica.id}
                                className="rounded-full bg-pink-100 px-2 py-0.5 text-xs font-medium text-pink-800"
                            >
                                {tematica.nombre}
                            </span>
                        ))}
                        {producto.ocasiones.map((ocasion) => (
                            <span
                                key={ocasion.id}
                                className="rounded-full bg-brand-purple-100 px-2 py-0.5 text-xs font-medium text-brand-purple-700"
                            >
                                {ocasion.nombre}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </Link>
    );
}
