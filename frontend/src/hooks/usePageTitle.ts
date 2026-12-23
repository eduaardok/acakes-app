import { useEffect } from "react";
import { NEGOCIO_NOMBRE } from "../negocio";

/** Misma marca que en Login — sufijo fijo en la pestaña del navegador */
const TITLE_SUFFIX = ` · ${NEGOCIO_NOMBRE}`;

/**
 * Actualiza `document.title` al montar y cuando cambia el título (p. ej. datos async).
 */
export function usePageTitle(pageTitle: string) {
    useEffect(() => {
        document.title = `${pageTitle}${TITLE_SUFFIX}`;
    }, [pageTitle]);
}
