import { prisma } from './prisma'

// Avistamientos del monitor externo (keep-alive). auditLogMiddleware los
// excluye a propósito de AuditLog y /health no pasa por ningún middleware,
// así que sin esto no quedan registrados en ningún lado. Una sola fila:
// actualizadoEn es el último ping y valor guarda el anterior — los dos
// últimos, sobrescritos, sin acumular historial.
export const CLAVE_KEEPALIVE = 'ultimoKeepalive'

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
}

/** Los dos últimos pings vistos, más reciente primero. Vacío si nunca hubo. */
export async function ultimosKeepalives(): Promise<string[]> {
    const fila = await prisma.systemStatus.findUnique({ where: { clave: CLAVE_KEEPALIVE } })
    if (!fila) return []
    const lista = [fila.actualizadoEn.toISOString()]
    if (fila.valor) lista.push(fila.valor)
    return lista
}
