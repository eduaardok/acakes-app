// Las fotos nuevas se guardan como WebP en tres anchos (ver backend/src/lib/supabaseStorage.ts):
// la URL de la BD termina en "-w1600.webp" y existen "-w800.webp" y "-w400.webp" al lado.
// Las fotos antiguas (jpg/png sin sufijo) no tienen variantes: se usan tal cual.
const PRINCIPAL = /-w1600\.webp$/;

type Ancho = 400 | 800 | 1600;

/** URL de un ancho concreto; si la foto es antigua devuelve la misma URL. */
export function urlVariante(url: string, ancho: Ancho): string {
    return PRINCIPAL.test(url) ? url.replace(PRINCIPAL, `-w${ancho}.webp`) : url;
}

/** Props de <img> con srcSet/sizes cuando la foto tiene variantes. `ancho` es el src de respaldo. */
export function imagenResponsive(url: string, sizes: string, ancho: Ancho = 800) {
    if (!PRINCIPAL.test(url)) return { src: url };
    return {
        src: urlVariante(url, ancho),
        srcSet: `${urlVariante(url, 400)} 400w, ${urlVariante(url, 800)} 800w, ${url} 1600w`,
        sizes,
    };
}

/**
 * Estilo para una foto con object-cover: qué parte se ve si no cabe entera. El recorte solo ocurre
 * en un eje (alto o ancho, según la foto), así que el mismo valor sirve para los dos.
 */
export function estiloEncuadre(encuadre: number = 50) {
    return { objectPosition: `${encuadre}% ${encuadre}%` };
}
