import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { claveDiaLocal, offsetNegocioMin } from '../lib/fechas'

// productoId del botón "Cotizar" general (portada y encabezado).
const GENERAL = 0
const DIAS_INTERES = 30
const TOP_PRODUCTOS = 5

// POST /api/public/cotizar/:productoId — siguió a WhatsApp (0 = general).
// POST /api/public/cotizar/:productoId/abrir — abrió el formulario.
// Responde 204 siempre que el id sea válido: es un contador, no debe estorbar al cliente.
const sumarEn = (campo: 'cantidad' | 'abiertas') => async (req: Request, res: Response) => {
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

    const dia = claveDiaLocal(new Date(), offsetNegocioMin())
    await prisma.clicCotizar.upsert({
        where: { dia_productoId: { dia, productoId } },
        create: { dia, productoId, [campo]: 1 },
        update: { [campo]: { increment: 1 } },
    })
    res.status(204).send()
}
export const registrarClicCotizar = sumarEn('cantidad')
export const registrarCotizacionAbierta = sumarEn('abiertas')

// GET /productos/interes — toques en "Cotizar" de los últimos 30 días y los pasteles que más generan.
export async function getInteres(_req: Request, res: Response) {
    const desde = claveDiaLocal(new Date(), offsetNegocioMin(), -(DIAS_INTERES - 1))
    const [filas, medidas] = await Promise.all([
        prisma.clicCotizar.groupBy({
            by: ['productoId'],
            where: { dia: { gte: desde } },
            _sum: { cantidad: true },
        }),
        prisma.clicCotizar.findMany({ where: { dia: { gte: desde }, abiertas: { gt: 0 } }, orderBy: { dia: 'asc' } }),
    ])
    const conteo = filas.map((f) => ({ productoId: f.productoId, cantidad: f._sum.cantidad ?? 0 }))

    const productos = await prisma.producto.findMany({
        where: { id: { in: conteo.map((c) => c.productoId) } },
        select: { id: true, nombre: true },
    })
    const nombres = new Map(productos.map((p) => [p.id, p.nombre]))

    res.json({
        dias: DIAS_INTERES,
        total: conteo.reduce((suma, c) => suma + c.cantidad, 0),
        // Solo lo que tiene las dos medidas: antes de diciembre de 2026 no se contaban las abiertas.
        // El mínimo evita "3 de 2" el día en que se empezó a medir.
        abiertas: medidas.length === 0 ? null : {
            desde: medidas[0].dia,
            total: medidas.reduce((suma, m) => suma + m.abiertas, 0),
            siguieron: medidas.reduce((suma, m) => suma + Math.min(m.cantidad, m.abiertas), 0),
        },
        productos: conteo
            .filter((c) => nombres.has(c.productoId))
            .sort((a, b) => b.cantidad - a.cantidad)
            .slice(0, TOP_PRODUCTOS)
            .map((c) => ({ id: c.productoId, nombre: nombres.get(c.productoId)!, cantidad: c.cantidad })),
    })
}
