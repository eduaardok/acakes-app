import { Request, Response } from 'express'
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { offsetNegocioMin, parseTzOffset, rangeForLocalDay } from '../lib/fechas'

// Fijo en el servidor a propósito: que el cliente pueda pedir pageSize=100000
// convierte este endpoint en una descarga de toda la auditoría por accidente.
const PAGE_SIZE = 50

const METODOS = ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] as const
type Metodo = (typeof METODOS)[number]

const texto = (v: unknown): string | null => {
    if (typeof v !== 'string') return null
    const limpio = v.trim()
    return limpio.length > 0 ? limpio : null
}

// GET /admin/audit-log?usuarioId=&email=&ruta=&metodo=&resultado=fallo&desde=&hasta=&page=
export async function listarAuditLog(req: Request, res: Response) {
    const { usuarioId, email, ruta, metodo, desde, hasta } = req.query

    const page = Math.max(1, Number(req.query.page) || 1)
    const where: Prisma.AuditLogWhereInput = {}

    // ─── Filtro por usuario ──────────────────────────
    // AuditLog.usuarioId es un Int suelto, sin @relation a Usuario (a
    // propósito: el rastro sobrevive al borrado del actor). No hay include
    // posible, así que el email se resuelve a ids en una consulta aparte y
    // se filtra con `in` — una query, no una por fila.
    const emailFiltro = texto(email)
    if (emailFiltro) {
        const usuarios = await prisma.usuario.findMany({
            where: { email: { contains: emailFiltro, mode: 'insensitive' } },
            select: { id: true },
        })
        // Sin coincidencias, `in: []` devuelve 0 filas — que es la respuesta
        // correcta, no "ignorar el filtro y mostrar todo".
        where.usuarioId = { in: usuarios.map((u) => u.id) }
    } else if (usuarioId !== undefined) {
        const id = Number(usuarioId)
        if (!Number.isInteger(id) || id <= 0) {
            res.status(400).json({ message: 'usuarioId inválido' })
            return
        }
        where.usuarioId = id
    }

    // ─── Ruta (match parcial) ────────────────────────
    const rutaFiltro = texto(ruta)
    if (rutaFiltro) {
        where.ruta = { contains: rutaFiltro, mode: 'insensitive' }
    }

    // ─── Método ──────────────────────────────────────
    const metodoFiltro = texto(metodo)?.toUpperCase()
    if (metodoFiltro) {
        if (!(METODOS as readonly string[]).includes(metodoFiltro)) {
            res.status(400).json({ message: `metodo inválido. Valores: ${METODOS.join(', ')}` })
            return
        }
        where.metodo = metodoFiltro
    }

    // ─── Resultado ───────────────────────────────────
    if (req.query.resultado === 'fallo') where.estado = { gte: 400 }

    // ─── Rango de fechas ─────────────────────────────
    // Mismo criterio que getIngresos: el día completo, en la hora local de quien consulta.
    const tz = parseTzOffset(req.header('X-TZ-Offset-Minutes')) ?? offsetNegocioMin()
    const desdeFiltro = texto(desde)
    const hastaFiltro = texto(hasta)
    if (desdeFiltro || hastaFiltro) {
        const rango: { gte?: Date; lte?: Date } = {}
        if (desdeFiltro) {
            rango.gte = rangeForLocalDay(desdeFiltro, tz)?.gte
            if (!rango.gte) {
                res.status(400).json({ message: 'Formato de "desde" inválido (YYYY-MM-DD)' })
                return
            }
        }
        if (hastaFiltro) {
            rango.lte = rangeForLocalDay(hastaFiltro, tz)?.lte
            if (!rango.lte) {
                res.status(400).json({ message: 'Formato de "hasta" inválido (YYYY-MM-DD)' })
                return
            }
        }
        if (rango.gte && rango.lte && rango.gte > rango.lte) {
            res.status(400).json({ message: '"desde" no puede ser mayor que "hasta"' })
            return
        }
        where.creadoEn = rango
    }

    const [filas, total] = await Promise.all([
        prisma.auditLog.findMany({
            where,
            orderBy: { creadoEn: 'desc' },
            skip: (page - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
        }),
        prisma.auditLog.count({ where }),
    ])

    // Resolución de emails: un findMany con los ids distintos de esta página
    // (máximo 50), no una consulta por fila.
    const ids = [...new Set(filas.map((f) => f.usuarioId).filter((id): id is number => id !== null))]
    const emailPorId = new Map<number, string>()
    if (ids.length > 0) {
        const usuarios = await prisma.usuario.findMany({
            where: { id: { in: ids } },
            select: { id: true, email: true },
        })
        for (const u of usuarios) emailPorId.set(u.id, u.email)
    }

    // usuarioEmail queda en null en dos casos distintos que el frontend
    // diferencia por usuarioId: sin usuarioId es una request sin sesión (ej.
    // un login con un usuario que no existe); con usuarioId es un usuario que ya fue eliminado —
    // su id queda colgando porque no hay FK que lo limpie, y eso es lo que
    // hace que el rastro siga siendo legible.
    const data = filas.map((f) => ({
        ...f,
        usuarioEmail: f.usuarioId !== null ? emailPorId.get(f.usuarioId) ?? null : null,
    }))

    res.json({ data, total, page, pageSize: PAGE_SIZE })
}
