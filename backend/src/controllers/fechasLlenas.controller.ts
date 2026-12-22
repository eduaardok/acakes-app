import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { programarRegeneracion } from '../lib/catalogoEstatico'
import { rangeForLocalDay } from '../lib/fechas'

function diaValido(req: Request, res: Response): string | null {
    const dia = String(req.params.dia)
    if (!rangeForLocalDay(dia, 0)) {
        res.status(400).json({ message: 'Fecha inválida (YYYY-MM-DD)' })
        return null
    }
    return dia
}

// GET /pedidos/fechas-llenas — días marcados como llenos ("YYYY-MM-DD")
export async function getFechasLlenas(_req: Request, res: Response) {
    const filas = await prisma.fechaLlena.findMany({ orderBy: { dia: 'asc' }, select: { dia: true } })
    res.json(filas.map((f) => f.dia))
}

// PUT /pedidos/fechas-llenas/:dia
export async function marcarFechaLlena(req: Request, res: Response) {
    const dia = diaValido(req, res)
    if (!dia) return
    await prisma.fechaLlena.upsert({ where: { dia }, create: { dia }, update: {} })
    programarRegeneracion()
    res.status(204).send()
}

// DELETE /pedidos/fechas-llenas/:dia
export async function liberarFechaLlena(req: Request, res: Response) {
    const dia = diaValido(req, res)
    if (!dia) return
    await prisma.fechaLlena.deleteMany({ where: { dia } })
    programarRegeneracion()
    res.status(204).send()
}
