import { LOCALE, NEGOCIO_ZONA_HORARIA } from './negocio'

// Fechas del negocio. El servidor corre en UTC y el negocio en su zona horaria: un "día"
// (YYYY-MM-DD) siempre se interpreta en la hora local de quien consulta.

/**
 * Minutos que hay que sumar a la hora de `zona` para llegar a UTC (Ecuador: 300). Se calcula
 * para un instante porque en países con horario de verano cambia durante el año.
 */
export function offsetNegocioMin(instante: Date = new Date(), zona: string = NEGOCIO_ZONA_HORARIA): number {
    const partes = new Intl.DateTimeFormat('en-US', {
        timeZone: zona, hourCycle: 'h23',
        year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(instante)
    const n = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value)
    const local = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'))
    return Math.round((Math.floor(instante.getTime() / 60_000) * 60_000 - local) / 60_000)
}

const MS_DIA = 24 * 60 * 60 * 1000

/** Offset del header X-TZ-Offset-Minutes (convención JS: minutos a sumar a local para obtener UTC). */
export function parseTzOffset(raw: string | undefined): number | null {
    if (!raw) return null
    const n = Number(raw)
    if (!Number.isInteger(n)) return null
    // Zona horaria válida en minutos: [-14:00, +14:00]
    if (n < -14 * 60 || n > 14 * 60) return null
    return n
}

function parseDateKey(key: string): { y: number; m: number; d: number } | null {
    const partes = key.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!partes) return null
    const [y, m, d] = partes.slice(1).map(Number)
    if (m < 1 || m > 12 || d < 1 || d > 31) return null
    return { y, m, d }
}

/** Inicio (00:00:00) y fin (23:59:59) del día local, en UTC. null si la fecha no es YYYY-MM-DD. */
export function rangeForLocalDay(key: string, tzOffsetMinutes: number): { gte: Date; lte: Date } | null {
    const partes = parseDateKey(key)
    if (!partes) return null
    const gteMs = Date.UTC(partes.y, partes.m - 1, partes.d) + tzOffsetMinutes * 60_000
    return { gte: new Date(gteMs), lte: new Date(gteMs + MS_DIA - 1000) }
}

/** Día local (YYYY-MM-DD) de un instante, con `sumarDias` opcional. */
export function claveDiaLocal(instante: Date, tzOffsetMinutes: number, sumarDias = 0): string {
    return new Date(instante.getTime() - tzOffsetMinutes * 60_000 + sumarDias * MS_DIA).toISOString().slice(0, 10)
}

/** Fecha corta (dd/mm/aaaa) en hora del negocio, para textos que se guardan en la base. */
export function formatearFechaNegocio(fecha: Date): string {
    return fecha.toLocaleDateString(LOCALE, {
        timeZone: NEGOCIO_ZONA_HORARIA,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}
