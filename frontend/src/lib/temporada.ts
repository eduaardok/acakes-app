// Temporadas visuales que se encienden y apagan solas según la fecha del
// navegador: no hace falta otro deploy para quitarlas.
//
// Navidad: del 1 de diciembre al 6 de enero (Reyes), ambos incluidos. Se
// repite cada año. Para desactivarla del todo, borrar los usos de
// esTemporadaNavidad() o hacer que devuelva false.

export function esTemporadaNavidad(fecha: Date = new Date()): boolean {
    const mes = fecha.getMonth(); // 0 = enero, 11 = diciembre
    const dia = fecha.getDate();
    if (mes === 11) return true;
    if (mes === 0 && dia <= 6) return true;
    return false;
}

export interface AvisoTemporada {
    texto: string;
    /** true: lleva a los pasteles navideños; false: al catálogo completo. */
    soloNavidad: boolean;
}

/** Aviso de la portada según el día; null fuera de temporada. */
export function avisoTemporada(fecha: Date = new Date()): AvisoTemporada | null {
    if (!esTemporadaNavidad(fecha)) return null;
    const dia = fecha.getDate();
    if (fecha.getMonth() === 0) return { texto: "¡Feliz año nuevo! · Mira el catálogo", soloNavidad: false };
    if (dia <= 25) return { texto: "Felices fiestas · Pide tu pastel navideño", soloNavidad: true };
    if (dia <= 30) return { texto: "Pide tu pastel para Año Nuevo", soloNavidad: false };
    // El 31 ya es tarde para pedir para esa noche.
    return { texto: "Felices fiestas · Mira el catálogo", soloNavidad: false };
}
