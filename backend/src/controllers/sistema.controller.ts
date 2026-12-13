import { Request, Response } from 'express'
import { RolUsuario } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { catalogoCache, productoDetalleCache } from '../lib/publicCache'
import { CLAVE_ULTIMA_CORRIDA } from '../jobs/notificarFechasEspeciales'
import { ultimosKeepalives, historialLatenciaDb } from '../lib/systemStatus'

const MESES_HISTORIAL = 6

// ─── Métricas ────────────────────────────────────────

// Primer día del mes, hace (MESES_HISTORIAL - 1) meses: el rango incluye el
// mes actual como sexto bucket.
function inicioVentanaMeses(): Date {
    const d = new Date()
    d.setDate(1)
    d.setHours(0, 0, 0, 0)
    d.setMonth(d.getMonth() - (MESES_HISTORIAL - 1))
    return d
}

// Lista de "YYYY-MM" de la ventana, en orden, para rellenar con 0 los meses
// sin registros: el gráfico siempre tiene 6 barras, no "las que hubo".
function mesesVentana(): string[] {
    const meses: string[] = []
    const d = inicioVentanaMeses()
    for (let i = 0; i < MESES_HISTORIAL; i++) {
        meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
        d.setMonth(d.getMonth() + 1)
    }
    return meses
}

// GET /admin/metricas
export async function obtenerMetricas(_req: Request, res: Response) {
    const desde = inicioVentanaMeses()

    const [porRole, totalClientes, totalProductos, totalPedidos, registros] = await Promise.all([
        prisma.usuario.groupBy({ by: ['role'], _count: { _all: true } }),
        prisma.usuarioCliente.count(),
        prisma.producto.count(),
        prisma.pedido.count(),
        // Prisma no agrupa por mes; date_trunc en SQL es lo directo.
        prisma.$queryRaw<{ mes: string; cantidad: number }[]>`
            SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS mes,
                   COUNT(*)::int AS cantidad
            FROM "UsuarioCliente"
            WHERE "createdAt" >= ${desde}
            GROUP BY 1
            ORDER BY 1
        `,
    ])

    const conteoPorRole: Record<RolUsuario, number> = { ADMIN: 0, SYSTEM_ADMIN: 0 }
    for (const fila of porRole) conteoPorRole[fila.role] = fila._count._all

    const porMes = new Map(registros.map((r) => [r.mes, r.cantidad]))
    const registrosClientesPorMes = mesesVentana().map((mes) => ({
        mes,
        cantidad: porMes.get(mes) ?? 0,
    }))

    res.json({
        totalUsuarios: {
            total: conteoPorRole.ADMIN + conteoPorRole.SYSTEM_ADMIN,
            porRole: conteoPorRole,
        },
        totalClientes,
        totalProductos,
        totalPedidos,
        registrosClientesPorMes,
        generadoEn: new Date().toISOString(),
    })
}

// ─── Salud ───────────────────────────────────────────

async function medirDb(): Promise<{ conectada: boolean; latenciaMs: number }> {
    const inicio = process.hrtime.bigint()
    try {
        await prisma.$queryRaw`SELECT 1`
        const ms = Number(process.hrtime.bigint() - inicio) / 1e6
        return { conectada: true, latenciaMs: Math.round(ms * 10) / 10 }
    } catch {
        const ms = Number(process.hrtime.bigint() - inicio) / 1e6
        return { conectada: false, latenciaMs: Math.round(ms * 10) / 10 }
    }
}

// GET /admin/salud — snapshot: todo se mide en este request, nada se guarda.
export async function obtenerSalud(_req: Request, res: Response) {
    const [db, ultimaCorrida, keepalives, historialLatencia] = await Promise.all([
        medirDb(),
        prisma.systemStatus.findUnique({ where: { clave: CLAVE_ULTIMA_CORRIDA } }),
        // No sale de AuditLog: el middleware excluye los keepalives a
        // propósito y /health no pasa por él. Ver lib/systemStatus.ts.
        ultimosKeepalives(),
        historialLatenciaDb(),
    ])

    // Los dos caches públicos comparten TTL; se reportan sumados. El detalle
    // por instancia va aparte por si hace falta saber cuál trabaja.
    const catalogo = catalogoCache.estado()
    const producto = productoDetalleCache.estado()

    const mem = process.memoryUsage()

    res.json({
        db,
        cache: {
            hits: catalogo.hits + producto.hits,
            misses: catalogo.misses + producto.misses,
            entradas: catalogo.entradas + producto.entradas,
            ttlSegundos: catalogo.ttlSegundos,
            porInstancia: { catalogo, productoDetalle: producto },
        },
        ultimoCronNotificaciones: ultimaCorrida
            ? {
                  en: ultimaCorrida.actualizadoEn.toISOString(),
                  fechasNotificadas: Number(ultimaCorrida.valor ?? 0),
              }
            : null,
        ultimosCronsKeepalive: keepalives,
        historialLatenciaDb: historialLatencia,
        procesoBackend: {
            uptimeSegundos: Math.round(process.uptime()),
            memoriaMB: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
            heapUsadoMB: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        },
        generadoEn: new Date().toISOString(),
    })
}
