import { MetodoPago, Prisma } from '@prisma/client'
import { prisma } from './prisma'

/** Un dato que no se puede aceptar: el mensaje se le muestra a quien usa el panel. */
export class PagoInvalido extends Error {
    constructor(message: string, readonly status = 400) {
        super(message)
    }
}

type Tx = Prisma.TransactionClient

export interface DetallePago {
    metodo: MetodoPago | null
    cuentaId: number | null
}

export const incluirPagos = {
    pagos: {
        orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }],
        select: {
            id: true, monto: true, metodo: true, cuentaId: true, creadoEn: true,
            cuenta: { select: { id: true, nombre: true } },
        },
    },
} satisfies Prisma.PedidoInclude

const centavos = (n: number) => Math.round(n * 100)

export function leerMonto(valor: unknown): number {
    const n = typeof valor === 'string' || typeof valor === 'number' ? Number(valor) : NaN
    if (!Number.isFinite(n) || centavos(n) <= 0) throw new PagoInvalido('Escribe un monto válido')
    return centavos(n) / 100
}

/** Valida forma de pago y cuenta. La cuenta solo aplica a transferencias. */
export async function leerDetalle(cuerpo: { metodo?: unknown; cuentaId?: unknown }): Promise<DetallePago> {
    if (cuerpo.metodo !== 'EFECTIVO' && cuerpo.metodo !== 'TRANSFERENCIA') {
        throw new PagoInvalido('Elige si fue en efectivo o por transferencia')
    }
    if (cuerpo.metodo === 'EFECTIVO' || cuerpo.cuentaId == null) return { metodo: cuerpo.metodo, cuentaId: null }
    const cuentaId = Number(cuerpo.cuentaId)
    const cuenta = Number.isInteger(cuentaId) ? await prisma.cuentaCobro.findUnique({ where: { id: cuentaId } }) : null
    if (!cuenta) throw new PagoInvalido('Esa cuenta ya no existe')
    return { metodo: cuerpo.metodo, cuentaId }
}

/** Bloquea el pedido hasta terminar: dos pagos a la vez no pueden pasarse del precio. */
async function bloquearPedido(tx: Tx, id: number) {
    await tx.$queryRaw`SELECT 1 FROM "Pedido" WHERE "id" = ${id} FOR UPDATE`
    const pedido = await tx.pedido.findUnique({ where: { id } })
    if (!pedido) throw new PagoInvalido('Pedido no encontrado', 404)
    return pedido
}

async function recalcularAbono(tx: Tx, pedidoId: number): Promise<void> {
    const { _sum } = await tx.pago.aggregate({ where: { pedidoId }, _sum: { monto: true } })
    await tx.pedido.update({ where: { id: pedidoId }, data: { abono: _sum.monto ?? 0 } })
}

/** Agrega un pago. `monto` null = todo lo que falta (no hace nada si ya está pagado). */
export async function agregarPago(tx: Tx, pedidoId: number, monto: number | null, detalle: DetallePago): Promise<void> {
    const pedido = await bloquearPedido(tx, pedidoId)
    if (pedido.estado === 'CANCELADO') throw new PagoInvalido('El pedido está cancelado')
    const falta = centavos(pedido.precio.toNumber()) - centavos(pedido.abono.toNumber())
    if (monto === null && falta <= 0) return
    const valor = monto === null ? falta : centavos(monto)
    if (valor > falta) throw new PagoInvalido(`Eso supera el precio. Lo que falta es ${(falta / 100).toFixed(2)}`)
    await tx.pago.create({ data: { pedidoId, monto: valor / 100, ...detalle } })
    await recalcularAbono(tx, pedidoId)
}

export async function quitarPago(pedidoId: number, pagoId: number): Promise<void> {
    await prisma.$transaction(async (tx) => {
        await bloquearPedido(tx, pedidoId)
        const { count } = await tx.pago.deleteMany({ where: { id: pagoId, pedidoId } })
        if (count === 0) throw new PagoInvalido('Pago no encontrado', 404)
        await recalcularAbono(tx, pedidoId)
    })
}

export interface ParteCobro {
    tipo: 'EFECTIVO' | 'TRANSFERENCIA' | 'SIN_DETALLE'
    /** null en efectivo, sin detalle y transferencias sin cuenta indicada. */
    cuenta: string | null
    monto: number
}

interface PagoResumible {
    monto: number
    metodo: MetodoPago | null
    cuenta: { nombre: string } | null
}

/** Cuánto entró por cada vía, de mayor a menor; lo que no tiene detalle, al final. */
export function repartirCobros(pagos: PagoResumible[]): ParteCobro[] {
    const partes = new Map<string, ParteCobro>()
    for (const p of pagos) {
        const tipo = p.metodo ?? 'SIN_DETALLE'
        const cuenta = tipo === 'TRANSFERENCIA' ? p.cuenta?.nombre ?? null : null
        const clave = `${tipo}|${cuenta ?? ''}`
        const parte = partes.get(clave) ?? { tipo, cuenta, monto: 0 }
        parte.monto += centavos(p.monto)
        partes.set(clave, parte)
    }
    return [...partes.values()]
        .sort((a, b) => Number(a.tipo === 'SIN_DETALLE') - Number(b.tipo === 'SIN_DETALLE') || b.monto - a.monto)
        .map((p) => ({ ...p, monto: p.monto / 100 }))
}
