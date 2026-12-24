import { prisma } from './prisma'
import { claveDiaLocal, offsetNegocioMin } from './fechas'

/** Quita el destacado a los que ya pasaron su último día. Se llama al leer: no hace falta un cron. */
export async function apagarDestacadosVencidos(): Promise<void> {
    await prisma.producto.updateMany({
        where: { destacado: true, destacadoHasta: { lt: claveDiaLocal(new Date(), offsetNegocioMin()) } },
        data: { destacado: false, destacadoHasta: null, destacadoEn: null },
    })
}

export interface CambioDestacado {
    destacado: boolean
    destacadoHasta: string | null
    destacadoEn: Date | null
}

/** undefined = el cuerpo no trae destacado; string = mensaje de error. */
export function leerDestacado(cuerpo: { destacado?: unknown; destacadoHasta?: unknown }): CambioDestacado | string | undefined {
    if (cuerpo.destacado === undefined) return undefined
    if (cuerpo.destacado !== true) return { destacado: false, destacadoHasta: null, destacadoEn: null }
    const hasta = cuerpo.destacadoHasta || null
    if (hasta !== null) {
        const valida = typeof hasta === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(hasta) && !Number.isNaN(Date.parse(hasta))
        if (!valida) return 'Fecha inválida'
        if (hasta < claveDiaLocal(new Date(), offsetNegocioMin())) return 'Esa fecha ya pasó'
    }
    return { destacado: true, destacadoHasta: hasta as string | null, destacadoEn: new Date() }
}
