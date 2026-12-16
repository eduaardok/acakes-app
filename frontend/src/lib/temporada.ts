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
