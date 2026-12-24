import { NextFunction, Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { agregarPago, incluirPagos, leerDetalle, leerMonto, PagoInvalido, quitarPago } from '../lib/pagos'

const conPagos = (id: number) =>
    prisma.pedido.findUnique({ where: { id }, include: { cliente: true, producto: true, ...incluirPagos } })

function idDe(valor: unknown): number {
    const id = Number(valor)
    if (!Number.isInteger(id)) throw new PagoInvalido('id inválido')
    return id
}

/** Convierte un PagoInvalido en su respuesta; lo demás sigue al manejador global. */
export function conPagoInvalido(accion: (req: Request, res: Response) => Promise<void>) {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            await accion(req, res)
        } catch (err) {
            if (err instanceof PagoInvalido) res.status(err.status).json({ message: err.message })
            else next(err)
        }
    }
}

// POST /pedidos/:id/pagos — { monto?, metodo, cuentaId? }. Sin monto = todo lo que falta.
export const crearPago = conPagoInvalido(async (req, res) => {
    const id = idDe(req.params.id)
    const monto = req.body.monto == null ? null : leerMonto(req.body.monto)
    const detalle = await leerDetalle(req.body)
    await prisma.$transaction((tx) => agregarPago(tx, id, monto, detalle))
    res.status(201).json(await conPagos(id))
})

// PATCH /pedidos/:id/pagos/:pagoId — { metodo, cuentaId? }. El monto no se edita: se borra y se registra otro.
export const editarPago = conPagoInvalido(async (req, res) => {
    const id = idDe(req.params.id)
    const { count } = await prisma.pago.updateMany({
        where: { id: idDe(req.params.pagoId), pedidoId: id },
        data: await leerDetalle(req.body),
    })
    if (count === 0) throw new PagoInvalido('Pago no encontrado', 404)
    res.json(await conPagos(id))
})

// DELETE /pedidos/:id/pagos/:pagoId
export const eliminarPago = conPagoInvalido(async (req, res) => {
    const id = idDe(req.params.id)
    await quitarPago(id, idDe(req.params.pagoId))
    res.json(await conPagos(id))
})
