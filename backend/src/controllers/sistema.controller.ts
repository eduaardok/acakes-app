import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { estadoCatalogo, publicarCatalogoAhora } from '../lib/catalogoEstatico'
import { claveDiaLocal, offsetNegocioMin } from '../lib/fechas'
import { historialLatenciaDb, ultimosKeepalives } from '../lib/systemStatus'

const DIA_MS = 24 * 60 * 60_000

async function medirDb(): Promise<{ conectada: boolean; latenciaMs: number }> {
    const inicio = process.hrtime.bigint()
    const ms = () => Math.round(Number(process.hrtime.bigint() - inicio) / 1e5) / 10
    try {
        await prisma.$queryRaw`SELECT 1`
        return { conectada: true, latenciaMs: ms() }
    } catch {
        return { conectada: false, latenciaMs: ms() }
    }
}

/** Una medición que falla no debe tumbar las demás: queda en null y la pantalla lo dice. */
async function intentar<T>(nombre: string, medir: () => Promise<T>): Promise<T | null> {
    try {
        return await medir()
    } catch (err) {
        console.error(`[resumen] no se pudo medir ${nombre}:`, err)
        return null
    }
}

async function tamanoBase(): Promise<number> {
    const [fila] = await prisma.$queryRaw<{ bytes: number }[]>`
        SELECT pg_database_size(current_database())::float8 AS bytes`
    return fila.bytes
}

// storage.objects es la tabla donde Supabase lleva los archivos. Fuera de Supabase no existe.
async function tamanoFotos(): Promise<number> {
    const [fila] = await prisma.$queryRaw<{ bytes: number }[]>`
        SELECT COALESCE(SUM((metadata->>'size')::float8), 0) AS bytes FROM storage.objects`
    return fila.bytes
}

async function actividad() {
    const ahora = Date.now()
    const [ingresosFallidos24h, erroresServidor7d] = await Promise.all([
        prisma.auditLog.count({
            where: { ruta: '/auth/login', estado: { gte: 400 }, creadoEn: { gte: new Date(ahora - DIA_MS) } },
        }),
        prisma.auditLog.count({ where: { estado: { gte: 500 }, creadoEn: { gte: new Date(ahora - 7 * DIA_MS) } } }),
    ])
    return { ingresosFallidos24h, erroresServidor7d }
}

async function totales() {
    const desde = claveDiaLocal(new Date(), offsetNegocioMin(), -29)
    const [pedidos, clientes, productos, cotizar] = await Promise.all([
        prisma.pedido.count(),
        prisma.cliente.count(),
        prisma.producto.count(),
        prisma.clicCotizar.aggregate({ _sum: { cantidad: true }, where: { dia: { gte: desde } } }),
    ])
    return { pedidos, clientes, productos, cotizar30d: cotizar._sum.cantidad ?? 0 }
}

// GET /admin/resumen — todo se mide en esta petición. Con la base caída responde igual (200).
export async function obtenerResumen(_req: Request, res: Response) {
    const db = await medirDb()
    // Sin conexión, cada consulta esperaría su propio tiempo límite: no se intentan.
    const medir = <T>(nombre: string, fn: () => Promise<T>) =>
        db.conectada ? intentar(nombre, fn) : Promise.resolve(null)

    const [keepalives, latencias, bytesBase, bytesFotos, actividadReciente, conteos] = await Promise.all([
        medir('keepalives', ultimosKeepalives),
        medir('latencias', historialLatenciaDb),
        medir('tamaño de la base', tamanoBase),
        medir('tamaño de las fotos', tamanoFotos),
        medir('actividad', actividad),
        medir('totales', totales),
    ])

    res.json({
        db,
        latencias: latencias ?? [],
        ultimoPing: keepalives?.[0] ?? null,
        catalogo: estadoCatalogo(),
        espacio: { bytesBase, bytesFotos },
        actividad: actividadReciente,
        totales: conteos,
        proceso: {
            uptimeSegundos: Math.round(process.uptime()),
            memoriaMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
            // Render la define sola en cada deploy.
            version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null,
        },
        generadoEn: new Date().toISOString(),
    })
}

// POST /admin/catalogo/publicar — vuelve a subir catalogo.json sin esperar a un cambio.
export async function publicarCatalogo(_req: Request, res: Response) {
    try {
        await publicarCatalogoAhora()
        res.json(estadoCatalogo())
    } catch (err) {
        console.error('[publicarCatalogo]', err)
        res.status(502).json({ message: 'No se pudo publicar el catálogo. Revisa Supabase Storage.' })
    }
}
