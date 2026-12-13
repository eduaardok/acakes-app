import { prisma } from './prisma'

// Avistamientos del monitor externo (keep-alive). auditLogMiddleware los
// excluye a propósito de AuditLog y /health no pasa por ningún middleware,
// así que sin esto no quedan registrados en ningún lado. Una sola fila:
// actualizadoEn es el último ping y valor guarda el anterior — los dos
// últimos, sobrescritos, sin acumular historial.
export const CLAVE_KEEPALIVE = 'ultimoKeepalive'

// Historial corto de latencia de la BD (SELECT 1) para ver tendencias: una
// muestra cada 10 min como máximo, tomada aprovechando el keep-alive, y solo
// las últimas 144 (24 h). Vive en una fila de SystemStatus (JSON en valor).
export const CLAVE_LATENCIA_DB = 'latenciaDb'
const MUESTRA_CADA_MS = 10 * 60_000
const MUESTRAS_MAX = 144
let ultimaMuestra = 0

export interface MuestraLatencia {
    en: string
    ms: number
}

async function registrarLatenciaDb(): Promise<void> {
    const ahora = Date.now()
    if (ahora - ultimaMuestra < MUESTRA_CADA_MS) return
    ultimaMuestra = ahora

    const inicio = process.hrtime.bigint()
    await prisma.$queryRaw`SELECT 1`
    const ms = Math.round((Number(process.hrtime.bigint() - inicio) / 1e6) * 10) / 10

    const fila = await prisma.systemStatus.findUnique({ where: { clave: CLAVE_LATENCIA_DB } })
    const previas = parsearMuestras(fila?.valor)
    const nuevas = [...previas, { en: new Date(ahora).toISOString(), ms }].slice(-MUESTRAS_MAX)
    await prisma.systemStatus.upsert({
        where: { clave: CLAVE_LATENCIA_DB },
        update: { valor: JSON.stringify(nuevas) },
        create: { clave: CLAVE_LATENCIA_DB, valor: JSON.stringify(nuevas) },
    })
}

function parsearMuestras(valor: string | null | undefined): MuestraLatencia[] {
    if (!valor) return []
    try {
        const datos = JSON.parse(valor) as MuestraLatencia[]
        return Array.isArray(datos) ? datos : []
    } catch {
        return []
    }
}

/** Muestras de latencia guardadas, de la más antigua a la más reciente. */
export async function historialLatenciaDb(): Promise<MuestraLatencia[]> {
    const fila = await prisma.systemStatus.findUnique({ where: { clave: CLAVE_LATENCIA_DB } })
    return parsearMuestras(fila?.valor)
}

// /health es la sonda de cold start y la pegan cada pocos minutos; no vale
// la pena una escritura por ping. Con un minuto de gracia se pierde
// precisión que a nadie le importa y se ahorra el 90% de los writes.
const THROTTLE_MS = 60_000
let ultimoRegistro = 0

export function registrarKeepalive(): void {
    const ahora = Date.now()
    if (ahora - ultimoRegistro < THROTTLE_MS) return
    ultimoRegistro = ahora

    // Fire-and-forget: la request que lo dispara no espera ni se entera de
    // un fallo — esto es diagnóstico, no parte de la respuesta.
    prisma.systemStatus
        .findUnique({ where: { clave: CLAVE_KEEPALIVE } })
        .then((fila) =>
            prisma.systemStatus.upsert({
                where: { clave: CLAVE_KEEPALIVE },
                update: { valor: fila?.actualizadoEn.toISOString() ?? null },
                create: { clave: CLAVE_KEEPALIVE, valor: null },
            })
        )
        .catch(() => {})

    registrarLatenciaDb().catch(() => {})
}

/** Los dos últimos pings vistos, más reciente primero. Vacío si nunca hubo. */
export async function ultimosKeepalives(): Promise<string[]> {
    const fila = await prisma.systemStatus.findUnique({ where: { clave: CLAVE_KEEPALIVE } })
    if (!fila) return []
    const lista = [fila.actualizadoEn.toISOString()]
    if (fila.valor) lista.push(fila.valor)
    return lista
}
