import cron from 'node-cron'
import { prisma } from '../lib/prisma'
import { NEGOCIO_ZONA_HORARIA } from '../lib/negocio'

const DIAS_AUDITORIA = 90

/** Borra el registro de actividad de más de 90 días: la base gratuita tiene 500 MB. */
export async function limpiarRegistros(ahora: Date = new Date()): Promise<number> {
    const limite = new Date(ahora.getTime() - DIAS_AUDITORIA * 24 * 60 * 60 * 1000)
    const { count } = await prisma.auditLog.deleteMany({ where: { creadoEn: { lt: limite } } })
    if (count > 0) console.log(`[limpiarRegistros] ${count} registro(s) de actividad borrados`)
    return count
}

export function iniciarCronLimpieza() {
    // 4:00 a. m. del negocio, después del respaldo nocturno.
    cron.schedule('0 4 * * *', () => {
        limpiarRegistros().catch((err) => console.error('[limpiarRegistros] error:', err))
    }, { timezone: NEGOCIO_ZONA_HORARIA })
}
