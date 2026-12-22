import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { claveDiaLocal, OFFSET_ECUADOR_MIN } from '../lib/fechas'

// productoId del botón "Cotizar" general (portada y encabezado).
const GENERAL = 0
const DIAS_INTERES = 30
const TOP_PRODUCTOS = 5

// POST /api/public/cotizar/:productoId — suma un toque en "Cotizar" (0 = general).
// Responde 204 siempre que el id sea válido: es un contador, no debe estorbar al cliente.
export async function registrarClicCotizar(req: Request, res: Response) {
    const productoId = Number(req.params.productoId)
    if (!Number.isInteger(productoId) || productoId < 0) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }
    if (productoId !== GENERAL) {
        const existe = await prisma.producto.findUnique({ where: { id: productoId }, select: { id: true } })
        if (!existe) {
            res.status(204).send()
            return
        }
    }

    const dia = claveDiaLocal(new Date(), OFFSET_ECUADOR_MIN)
    await prisma.clicCotizar.upsert({
        where: { dia_productoId: { dia, productoId } },
        create: { dia, productoId, cantidad: 1 },
        update: { cantidad: { increment: 1 } },
    })
    res.status(204).send()
}

// GET /productos/interes — toques en "Cotizar" de los últimos 30 días y los pasteles que más generan.
export async function getInteres(_req: Request, res: Response) {
    const desde = claveDiaLocal(new Date(), OFFSET_ECUADOR_MIN, -(DIAS_INTERES - 1))
    const filas = await prisma.clicCotizar.groupBy({
        by: ['productoId'],
        where: { dia: { gte: desde } },
        _sum: { cantidad: true },
    })
    const conteo = filas.map((f) => ({ productoId: f.productoId, cantidad: f._sum.cantidad ?? 0 }))

    const productos = await prisma.producto.findMany({
        where: { id: { in: conteo.map((c) => c.productoId) } },
        select: { id: true, nombre: true },
    })
    const nombres = new Map(productos.map((p) => [p.id, p.nombre]))

    res.json({
        dias: DIAS_INTERES,
        total: conteo.reduce((suma, c) => suma + c.cantidad, 0),
        productos: conteo
            .filter((c) => nombres.has(c.productoId))
            .sort((a, b) => b.cantidad - a.cantidad)
            .slice(0, TOP_PRODUCTOS)
            .map((c) => ({ id: c.productoId, nombre: nombres.get(c.productoId)!, cantidad: c.cantidad })),
    })
}
