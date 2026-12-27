import { EstadoPedido } from '@prisma/client'
import { Request, Response } from 'express'
import { NEGOCIO_ZONA_HORARIA } from '../lib/negocio'
import { incluirPagos, PagoInvalido } from '../lib/pagos'
import { prisma } from '../lib/prisma'
import { conPagoInvalido } from './pagos.controller'

const FORMATO_CODIGO = /^[0-9a-f]{20}$/

/** Días que el enlace sigue abierto después del retiro. Igual en frontend/src/lib/enlacePedido.ts. */
const DIAS_VIGENCIA = 30

/** Estado que ve el cliente. "En proceso" es interno y un borrador todavía no es un pedido. */
const ESTADO_PUBLICO: Record<EstadoPedido, string | null> = {
    BORRADOR: null,
    CONFIRMADO: 'CONFIRMADO',
    EN_PROCESO: 'CONFIRMADO',
    LISTO: 'LISTO',
    ENTREGADO: 'ENTREGADO',
    CANCELADO: 'CANCELADO',
    NO_RETIRADO: 'NO_RETIRADO',
}

/** Estados en que el cliente todavía tiene que venir: ahí sí ve las fotos del lugar. */
const POR_RETIRAR: EstadoPedido[] = ['CONFIRMADO', 'EN_PROCESO', 'LISTO']

const yaVencio = (fechaEntrega: Date) => fechaEntrega.getTime() + DIAS_VIGENCIA * 24 * 60 * 60 * 1000 < Date.now()

/** Si ese código es de un pedido vigente que el cliente aún no retira. */
export async function pedidoPorRetirar(codigo: string): Promise<boolean> {
    if (!FORMATO_CODIGO.test(codigo)) return false
    const pedido = await prisma.pedido.findUnique({ where: { codigoEnlace: codigo }, select: { estado: true, fechaEntrega: true } })
    return pedido !== null && POR_RETIRAR.includes(pedido.estado) && !yaVencio(pedido.fechaEntrega)
}

/** Solo el primer nombre, sin apellidos; con trato ("Sra. María"), las dos palabras. */
export function nombreCorto(nombre: string): string {
    const partes = nombre.trim().split(/\s+/)
    return partes.slice(0, partes[0].endsWith('.') ? 2 : 1).join(' ')
}

// GET /api/public/pedido/:codigo — lo que ve el cliente con su enlace, sin iniciar sesión.
// Elige campo por campo: nunca sale el teléfono, el apellido, las notas ni quién recibió un pago.
export async function getPedidoPorEnlace(req: Request, res: Response) {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })

    const codigo = String(req.params.codigo)
    const pedido = FORMATO_CODIGO.test(codigo)
        ? await prisma.pedido.findUnique({
            where: { codigoEnlace: codigo },
            select: {
                descripcion: true, precio: true, abono: true, fechaEntrega: true, estado: true,
                cliente: { select: { nombre: true } },
                producto: { select: { nombre: true, imagenes: { orderBy: { orden: 'asc' }, take: 1, select: { url: true } } } },
            },
        })
        : null

    const estado = pedido && ESTADO_PUBLICO[pedido.estado]
    const vencido = pedido && yaVencio(pedido.fechaEntrega)
    // Misma respuesta si no existe, venció o se cambió: no da pistas a quien prueba códigos.
    if (!pedido || !estado || vencido) {
        res.status(404).json({ message: 'Este enlace ya no está disponible' })
        return
    }

    const cliente = nombreCorto(pedido.cliente.nombre)
    if (estado === 'CANCELADO' || estado === 'NO_RETIRADO') {
        res.json({ estado, cliente, detalle: null })
        return
    }
    const fotosLugar = POR_RETIRAR.includes(pedido.estado)
        ? await prisma.fotoLugar.findMany({ select: { id: true }, orderBy: { id: 'asc' } })
        : []
    res.json({
        estado,
        cliente,
        // Se piden una por una, y solo si el cliente las abre.
        fotosLugar: fotosLugar.map((f) => f.id),
        detalle: {
            descripcion: pedido.descripcion,
            fechaEntrega: pedido.fechaEntrega,
            // La hora es la del negocio, aunque el cliente abra el enlace desde otro país.
            zonaHoraria: NEGOCIO_ZONA_HORARIA,
            precio: pedido.precio,
            abono: pedido.abono,
            foto: pedido.producto?.imagenes[0]?.url ?? null,
            producto: pedido.producto?.nombre ?? null,
        },
    })
}

// POST /pedidos/:id/enlace — crea un código nuevo; el enlace que ya se había enviado deja de abrir.
export const cambiarEnlacePedido = conPagoInvalido(async (req, res) => {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) throw new PagoInvalido('id inválido')
    const cambiados = await prisma.$executeRaw`UPDATE "Pedido" SET "codigoEnlace" = DEFAULT WHERE "id" = ${id}`
    if (cambiados === 0) throw new PagoInvalido('Pedido no encontrado', 404)
    res.json(await prisma.pedido.findUnique({ where: { id }, include: { cliente: true, producto: true, ...incluirPagos } }))
})
