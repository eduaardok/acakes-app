const VISITANTE_ID_KEY = "visitanteId";

/** El id de este visitante si ya interactuó alguna vez; sin él, no hay corazones que buscar. */
export function visitanteIdGuardado(): string | null {
    try {
        return localStorage.getItem(VISITANTE_ID_KEY);
    } catch {
        return null;
    }
}

// Único uso permitido de localStorage en la capa pública fuera del token de
// cliente: un UUID anónimo para likes/favoritos sin cuenta. Se genera la
// primera vez que el usuario interactúa (like/favorito), no al cargar la página.
export function getVisitanteId(): string {
    let id = localStorage.getItem(VISITANTE_ID_KEY);
    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(VISITANTE_ID_KEY, id);
    }
    return id;
}

const VISTA_VENTANA_MS = 24 * 60 * 60 * 1000;

/**
 * Las vistas cuentan una vez por visitante cada 24 h y nunca para el admin
 * (que mira el catalogo seguido y las inflaba). Devuelve true si esta visita
 * debe contarse y deja anotada la marca.
 */
export function debeContarVista(productoId: string): boolean {
    try {
        if (localStorage.getItem("token")) return false;
        const clave = `vista:${productoId}`;
        const previa = Number(localStorage.getItem(clave) ?? 0);
        if (previa && Date.now() - previa < VISTA_VENTANA_MS) return false;
        localStorage.setItem(clave, String(Date.now()));
        return true;
    } catch {
        return true;
    }
}
