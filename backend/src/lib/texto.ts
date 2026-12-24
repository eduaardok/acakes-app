/** Minúsculas y sin tildes. Debe dar lo mismo que la columna generada Cliente.nombreBusqueda. */
export function normalizarTexto(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

/** Las palabras de una búsqueda, ya normalizadas. Nunca vacía: sin palabras busca "". */
export function palabrasBusqueda(q: string): string[] {
    return normalizarTexto(q).split(/\s+/)
}
