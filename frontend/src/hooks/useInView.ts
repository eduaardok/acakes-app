import { useEffect, useState } from "react";

/**
 * true una vez que el elemento entra en viewport (una sola vez — no se
 * revierte al salir). Usado para los reveals direccionales de la landing.
 * Si IntersectionObserver no está disponible, devuelve true de entrada.
 * Devuelve [ref, visible]; `ref` es un callback ref (ref={ref}).
 */
export function useInView<T extends HTMLElement>(threshold = 0.2) {
    const [el, setEl] = useState<T | null>(null);
    const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

    useEffect(() => {
        if (!el || typeof IntersectionObserver === "undefined") return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    observer.unobserve(el);
                }
            },
            { threshold, rootMargin: "0px 0px -10% 0px" }
        );

        observer.observe(el);

        // Red de seguridad: contenido invisible para siempre por un observer
        // que nunca dispara (viewport atípico, navegación programática, etc.)
        // es peor que perder la animación de entrada.
        const fallback = setTimeout(() => setVisible(true), 2500);

        return () => {
            observer.disconnect();
            clearTimeout(fallback);
        };
    }, [el, threshold]);

    return [setEl, visible] as const;
}
