/** Van en minúscula dentro de un nombre: enlaces y lo que se anota para reconocer a alguien. */
const EN_MINUSCULA = new Set(
    ("de del la las los el y e da do dos di van von mi su " +
        "esposa esposo mamá mama papá papa hija hijo hermana hermano amiga amigo vecina vecino prima primo tía tia tío tio " +
        "abuela abuelo suegra suegro cuñada cuñado sobrina sobrino señora señor").split(" ")
);

const capital = (s: string) => s.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase("es"));

/**
 * Nombre escrito todo en mayúsculas o todo en minúsculas, puesto normal: "MARIA DE LA CRUZ" →
 * "Maria de la Cruz". Si ya mezcla las dos, se respeta ("María José McAllister", "JC Pérez") y solo
 * se corrige la primera letra y las palabras largas en mayúsculas. No agrega tildes.
 */
export function corregirNombre(nombre: string): string {
    const limpio = nombre.trim().replace(/\s+/g, " ");
    const pareja = limpio === limpio.toLocaleUpperCase("es") || limpio === limpio.toLocaleLowerCase("es");
    return limpio
        .split(" ")
        .map((palabra, i) => {
            const minuscula = palabra.toLocaleLowerCase("es");
            const gritada = palabra.length > 2 && palabra !== minuscula && palabra === palabra.toLocaleUpperCase("es");
            if (!pareja && !gritada) return i === 0 ? capital(palabra) : palabra;
            return i > 0 && EN_MINUSCULA.has(minuscula) ? minuscula : capital(minuscula);
        })
        .join(" ");
}
