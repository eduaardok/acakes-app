import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { aResumen, cargarCatalogoEstatico, productosParecidos } from "../lib/catalogoEstatico";
import type { ProductoResumen } from "../hooks/useCatalogo";
import { ProductoCard } from "./ProductoCard";

/** Otros pasteles con temáticas u ocasiones en común. Sin catálogo estático, no se muestra. */
export function ProductosParecidos({ productoId }: { productoId: number }) {
    const [productos, setProductos] = useState<ProductoResumen[]>([]);

    useEffect(() => {
        let cancelado = false;
        cargarCatalogoEstatico().then((todos) => {
            if (!cancelado) setProductos(todos ? productosParecidos(todos, productoId, 4).map(aResumen) : []);
        });
        return () => {
            cancelado = true;
        };
    }, [productoId]);

    if (productos.length === 0) return null;
    return (
        <section className="mt-12 lg:mt-16" aria-labelledby="parecidos">
            <div className="flex items-baseline justify-between gap-3">
                <h2 id="parecidos" className="text-2xl font-semibold tracking-[-0.02em] text-gray-900">
                    También te puede gustar
                </h2>
                <Link to="/catalogo" className="shrink-0 py-2 text-base font-semibold text-pink-700">
                    Ver todo
                </Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {productos.map((p) => (
                    <ProductoCard key={p.id} producto={p} />
                ))}
            </div>
        </section>
    );
}
