import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { Prisma, EstadoPedido, TipoProducto } from '@prisma/client'
import { esTransicionValida } from '../lib/transiciones'
import { claveDiaLocal, formatearFechaEcuador, OFFSET_ECUADOR_MIN, parseTzOffset, rangeForLocalDay } from '../lib/fechas'
import { resumirCobros } from '../lib/cobros'

const PAGE_SIZE_DEFAULT = 30
const PAGE_SIZE_MAX = 100

function getTzOffsetMinutes(req: Request): number | null {
    return parseTzOffset(req.header('X-TZ-Offset-Minutes'))
}

// Estados que ya no cuentan como "pendientes" para el calendario de pedidos.
const ESTADOS_CERRADOS: EstadoPedido[] = ['ENTREGADO', 'CANCELADO', 'NO_RETIRADO']

// GET /pedidos?fecha=2024-01-15&estado=CONFIRMADO
// GET /pedidos?desde=2024-01-01&hasta=2024-01-31  (rango por fechaEntrega, inclusive)
// GET /pedidos?...&pendiente=true  (excluye ENTREGADO/CANCELADO/NO_RETIRADO — usado por el calendario)
// GET /pedidos  sin filtros de fecha → todos los pedidos
export async function getPedidos(req: Request, res: Response) {
    const { fecha, estado, desde, hasta, pendiente } = req.query

    if ((desde && !hasta) || (!desde && hasta)) {
        res.status(400).json({ message: 'desde y hasta deben enviarse juntos (YYYY-MM-DD)' })
        return
    }

    let rangoFecha: { gte: Date; lte: Date } | undefined
    const tzOffset = getTzOffsetMinutes(req)

    if (desde && hasta) {
        if (tzOffset !== null) {
            const r1 = rangeForLocalDay(String(desde), tzOffset)
            const r2 = rangeForLocalDay(String(hasta), tzOffset)
            if (!r1 || !r2) {
                res.status(400).json({ message: 'Formato desde/hasta inválido' })
                return
            }
            const gte = r1.gte
            const lte = r2.lte
            if (gte > lte) {
                res.status(400).json({ message: 'desde no puede ser mayor que hasta' })
                return
            }
            rangoFecha = { gte, lte }
        } else {
            const gte = new Date(`${desde}T00:00:00`)
            const lte = new Date(`${hasta}T23:59:59`)
            if (isNaN(gte.getTime()) || isNaN(lte.getTime())) {
                res.status(400).json({ message: 'Formato desde/hasta inválido' })
                return
            }
            if (gte > lte) {
                res.status(400).json({ message: 'desde no puede ser mayor que hasta' })
                return
            }
            rangoFecha = { gte, lte }
        }
    } else if (fecha) {
        if (tzOffset !== null) {
            const r = rangeForLocalDay(String(fecha), tzOffset)
            if (!r) {
                res.status(400).json({ message: 'Formato fecha inválido' })
                return
            }
            rangoFecha = r
        } else {
            rangoFecha = {
                gte: new Date(`${fecha}T00:00:00`),
                lte: new Date(`${fecha}T23:59:59`)
            }
        }
    }

    // Validación final por si el parseo "sin tz" produjo Invalid Date
    if (rangoFecha) {
        if (Number.isNaN(rangoFecha.gte.getTime()) || Number.isNaN(rangoFecha.lte.getTime())) {
            res.status(400).json({ message: 'Formato desde/hasta inválido' })
            return
        }
    }

    const where = {
        ...(estado
            ? { estado: estado as any }
            : pendiente === 'true'
                ? { estado: { notIn: ESTADOS_CERRADOS } }
                : {}),
        ...(rangoFecha ? { fechaEntrega: rangoFecha } : {})
    }

    // Sin filtro de fecha ("todos los pedidos"): la tabla crece sin cota
    // natural, así que se pagina. Con rango/día el resultado ya está acotado
    // por la fecha, así que se mantiene la respuesta como arreglo simple.
    if (!rangoFecha) {
        const page = Math.max(1, Number(req.query.page) || 1)
        const pageSize = Math.min(
            PAGE_SIZE_MAX,
            Math.max(1, Number(req.query.pageSize) || PAGE_SIZE_DEFAULT)
        )

        const [pedidos, total] = await Promise.all([
            prisma.pedido.findMany({
                where,
                include: { cliente: true, producto: true },
                orderBy: { fechaEntrega: 'asc' },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            prisma.pedido.count({ where }),
        ])

        res.json({
            pedidos,
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        })
        return
    }

    const pedidos = await prisma.pedido.findMany({
        where,
        include: { cliente: true, producto: true },
        orderBy: { fechaEntrega: 'asc' }
    })

    res.json(pedidos)
}

// GET /pedidos/hoy
export async function getPedidosHoy(req: Request, res: Response) {
    const tzOffset = getTzOffsetMinutes(req)

    let inicio: Date
    let fin: Date

    if (tzOffset !== null) {
        // Calcula "hoy" en el calendario local del cliente, luego convierte a rango UTC.
        const localNowMs = Date.now() - tzOffset * 60_000
        const localNow = new Date(localNowMs)
        const y = localNow.getUTCFullYear()
        const m = localNow.getUTCMonth() + 1
        const d = localNow.getUTCDate()
        const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
        const r = rangeForLocalDay(key, tzOffset)
        // r no debería ser null porque key la construimos nosotros, pero igual protegemos.
        if (!r) {
            res.status(500).json({ message: 'No se pudo calcular el rango de hoy' })
            return
        }
        inicio = r.gte
        fin = r.lte
    } else {
        const hoy = new Date()
        inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 0, 0)
        fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59)
    }

    const pedidos = await prisma.pedido.findMany({
        where: {
            fechaEntrega: { gte: inicio, lte: fin }
        },
        include: { cliente: true, producto: true },
        orderBy: { fechaEntrega: 'asc' }
    })

    res.json(pedidos)
}

// Días hacia adelante que muestra "Próximos", además de hoy.
const DIAS_PROXIMOS = 7

// GET /pedidos/proximos — pedidos sin cerrar: atrasados, hoy y los siguientes 7 días.
// `despues` es cuántos hay más adelante, para avisar sin traerlos.
export async function getPedidosProximos(req: Request, res: Response) {
    const tz = getTzOffsetMinutes(req) ?? OFFSET_ECUADOR_MIN
    const limite = rangeForLocalDay(claveDiaLocal(new Date(), tz, DIAS_PROXIMOS), tz)!.lte
    const pendiente: Prisma.PedidoWhereInput = { estado: { notIn: ESTADOS_CERRADOS } }

    const [pedidos, despues] = await Promise.all([
        prisma.pedido.findMany({
            where: { ...pendiente, fechaEntrega: { lte: limite } },
            include: { cliente: true, producto: true },
            orderBy: { fechaEntrega: 'asc' },
        }),
        prisma.pedido.count({ where: { ...pendiente, fechaEntrega: { gt: limite } } }),
    ])

    res.json({ pedidos, despues })
}

// GET /pedidos/por-cobrar — pedidos en firme con saldo. Quedan fuera los borradores (aún
// no hay trato), los cancelados y los no retirados.
export async function getPedidosPorCobrar(_req: Request, res: Response) {
    const pedidos = await prisma.pedido.findMany({
        where: {
            estado: { in: ['CONFIRMADO', 'EN_PROCESO', 'LISTO', 'ENTREGADO'] },
            abono: { lt: prisma.pedido.fields.precio },
        },
        include: { cliente: true, producto: true },
        orderBy: { fechaEntrega: 'asc' },
    })

    const resumir = (lista: typeof pedidos) =>
        resumirCobros(lista.map((p) => ({ precio: p.precio.toNumber(), abono: p.abono.toNumber() }))).porCobrar
    const entregados = pedidos.filter((p) => p.estado === 'ENTREGADO')
    const porEntregar = pedidos.filter((p) => p.estado !== 'ENTREGADO')

    res.json({
        total: resumir(pedidos),
        entregados: { total: resumir(entregados), pedidos: entregados },
        porEntregar: { total: resumir(porEntregar), pedidos: porEntregar },
    })
}

// GET /pedidos/:id
export async function getPedidoById(req: Request, res: Response) {
    const { id } = req.params

    const pedido = await prisma.pedido.findUnique({
        where: { id: Number(id) },
        include: { cliente: true, producto: true }
    })

    if (!pedido) {
        res.status(404).json({ message: 'Pedido no encontrado' })
        return
    }

    res.json(pedido)
}

// PATCH /pedidos/:id — corregir descripción, precio, fecha de entrega o notas (sin cambiar estado)
export async function updatePedido(req: Request, res: Response) {
    const { id } = req.params
    const { descripcion, precio, abono, fechaEntrega, notas, productoId } = req.body

    const pedido = await prisma.pedido.findUnique({ where: { id: Number(id) } })
    if (!pedido) {
        res.status(404).json({ message: 'Pedido no encontrado' })
        return
    }

    const data: {
        descripcion?: string
        precio?: number
        abono?: number
        fechaEntrega?: Date
        notas?: string | null
        productoId?: number | null
    } = {}

    if (descripcion !== undefined) {
        if (typeof descripcion !== 'string' || !descripcion.trim()) {
            res.status(400).json({ message: 'La descripción no puede estar vacía' })
            return
        }
        data.descripcion = descripcion.trim()
    }
    if (precio !== undefined) {
        const n = Number(precio)
        if (Number.isNaN(n) || n <= 0) {
            res.status(400).json({ message: 'Precio inválido' })
            return
        }
        data.precio = n
    }
    if (abono !== undefined) {
        const n = Number(abono)
        if (abono === null || abono === '' || Number.isNaN(n) || n < 0) {
            res.status(400).json({ message: 'Abono inválido' })
            return
        }
        data.abono = n
    }
    // Lo abonado nunca puede superar el precio (ni al corregir el precio hacia abajo).
    const precioFinal = data.precio ?? pedido.precio.toNumber()
    const abonoFinal = data.abono ?? pedido.abono.toNumber()
    if (abonoFinal > precioFinal) {
        res.status(400).json({
            message: data.abono !== undefined
                ? 'El abono no puede ser mayor que el precio'
                : 'El precio no puede ser menor que lo ya abonado'
        })
        return
    }
    if (fechaEntrega !== undefined) {
        const d = new Date(fechaEntrega)
        if (Number.isNaN(d.getTime())) {
            res.status(400).json({ message: 'Fecha de entrega inválida' })
            return
        }
        data.fechaEntrega = d
    }
    if (notas !== undefined) {
        if (notas === null || notas === '') {
            data.notas = null
        } else if (typeof notas === 'string') {
            data.notas = notas.trim() || null
        } else {
            res.status(400).json({ message: 'Notas inválidas' })
            return
        }
    }
    // productoId: null/'' desvincula el pedido del catálogo; un id se valida
    // contra Producto antes de aceptarlo.
    if (productoId !== undefined) {
        if (productoId === null || productoId === '') {
            data.productoId = null
        } else {
            const n = Number(productoId)
            if (!Number.isInteger(n)) {
                res.status(400).json({ message: 'productoId inválido' })
                return
            }
            const producto = await prisma.producto.findUnique({ where: { id: n } })
            if (!producto) {
                res.status(404).json({ message: 'Producto no encontrado' })
                return
            }
            data.productoId = n
        }
    }

    if (Object.keys(data).length === 0) {
        res.status(400).json({ message: 'No hay datos para actualizar' })
        return
    }

    const actualizado = await prisma.pedido.update({
        where: { id: Number(id) },
        data,
        include: { cliente: true, producto: true }
    })

    res.json(actualizado)
}

// POST /pedidos
// productoId es opcional: un pedido custom sin match en el catálogo público
// sigue siendo válido sin vincularlo a un Producto.
export async function createPedido(req: Request, res: Response) {
    const { clienteId, descripcion, precio, abono, fechaEntrega, notas, estado, productoId } = req.body

    if (!clienteId || !descripcion || !precio || !fechaEntrega) {
        res.status(400).json({ message: 'clienteId, descripcion, precio y fechaEntrega son requeridos' })
        return
    }
    if (typeof descripcion !== 'string' || !descripcion.trim()) {
        res.status(400).json({ message: 'La descripción no puede estar vacía' })
        return
    }
    const precioValidado = Number(precio)
    if (!Number.isFinite(precioValidado) || precioValidado <= 0) {
        res.status(400).json({ message: 'Precio inválido' })
        return
    }
    const fechaValidada = new Date(fechaEntrega)
    if (Number.isNaN(fechaValidada.getTime())) {
        res.status(400).json({ message: 'Fecha de entrega inválida' })
        return
    }
    // Un pedido nace como borrador o ya confirmado; el resto se alcanza con /estado,
    // que valida la transición.
    const estadoInicial: EstadoPedido = estado ?? 'BORRADOR'
    if (estadoInicial !== 'BORRADOR' && estadoInicial !== 'CONFIRMADO') {
        res.status(400).json({ message: 'Un pedido nuevo solo puede ser BORRADOR o CONFIRMADO' })
        return
    }

    // abono es opcional al crear (0 por defecto); nunca mayor que el precio.
    let abonoValidado = 0
    if (abono !== undefined && abono !== null && abono !== '') {
        abonoValidado = Number(abono)
        if (Number.isNaN(abonoValidado) || abonoValidado < 0 || abonoValidado > precioValidado) {
            res.status(400).json({ message: 'Abono inválido (debe estar entre 0 y el precio)' })
            return
        }
    }

    let productoIdValidado: number | undefined
    if (productoId !== undefined && productoId !== null && productoId !== '') {
        productoIdValidado = Number(productoId)
        if (!Number.isInteger(productoIdValidado)) {
            res.status(400).json({ message: 'productoId inválido' })
            return
        }
    }

    // Sin pre-checks de existencia (findUnique de cliente/producto): se deja
    // que la FK constraint falle en el create y se traduce el P2003 abajo —
    // 1 round-trip en el happy path en vez de 3.
    try {
        const pedido = await prisma.pedido.create({
            data: {
                clienteId: Number(clienteId),
                productoId: productoIdValidado,
                descripcion: descripcion.trim(),
                precio: precioValidado,
                abono: abonoValidado,
                fechaEntrega: fechaValidada,
                notas,
                estado: estadoInicial
            },
            include: { cliente: true, producto: true }
        })

        res.status(201).json(pedido)
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
            const campo = String(err.meta?.field_name ?? '')
            if (campo.includes('clienteId')) {
                res.status(404).json({ message: 'Cliente no encontrado' })
            } else if (campo.includes('productoId')) {
                res.status(404).json({ message: 'Producto no encontrado' })
            } else {
                res.status(404).json({ message: 'Referencia inválida (cliente o producto no existe)' })
            }
            return
        }
        throw err
    }
}
// PATCH /pedidos/:id/estado
export async function updateEstadoPedido(req: Request, res: Response) {
    const { id } = req.params
    const { estado } = req.body

    if (!estado) {
        res.status(400).json({ message: 'estado es requerido' })
        return
    }

    const pedido = await prisma.pedido.findUnique({ where: { id: Number(id) } })
    if (!pedido) {
        res.status(404).json({ message: 'Pedido no encontrado' })
        return
    }

    if (!esTransicionValida(pedido.estado, estado as EstadoPedido)) {
        res.status(400).json({
            message: `Transición inválida: no se puede pasar de ${pedido.estado} a ${estado}`
        })
        return
    }

    const cambio = prisma.pedido.update({
        where: { id: Number(id) },
        data: { estado: estado as EstadoPedido },
        include: { cliente: true, producto: true }
    })

    if (estado !== 'NO_RETIRADO') {
        res.json(await cambio)
        return
    }

    // Regla de negocio: NO_RETIRADO → crear observación automática. Van juntos en una
    // transacción: el pedido no puede quedar cerrado sin su aviso en el cliente.
    const [pedidoActualizado] = await prisma.$transaction([
        cambio,
        prisma.observacion.create({
            data: {
                clienteId: pedido.clienteId,
                tipo: 'NO_RETIRO',
                descripcion: `Pedido #${pedido.id} no fue retirado. Entrega programada: ${formatearFechaEcuador(pedido.fechaEntrega)}`,
                autoGenerada: true
            }
        })
    ])

    res.json(pedidoActualizado)
}

// GET /pedidos/ingresos?desde=&hasta= — reporte de ingresos por pedidos ENTREGADOs
// en el rango de fechaEntrega, con desglose por TipoProducto. Vive en pedidos.controller.ts
// porque reporta sobre Pedido, no sobre Cliente (el include de cliente es solo para
// mostrar el nombre en cada fila).
export const getIngresos = async (req: Request, res: Response) => {
    const { desde, hasta } = req.query;

    if (!desde || !hasta) {
        return res.status(400).json({ error: "Parámetros 'desde' y 'hasta' requeridos (YYYY-MM-DD)" });
    }

    // Los días son los del negocio, no los del servidor (Render corre en UTC): sin
    // esto, una entrega de las 8 p. m. se contaba en el día siguiente.
    const tz = getTzOffsetMinutes(req) ?? OFFSET_ECUADOR_MIN;
    const fechaDesde = rangeForLocalDay(String(desde), tz)?.gte;
    const fechaHasta = rangeForLocalDay(String(hasta), tz)?.lte;

    if (!fechaDesde || !fechaHasta) {
        return res.status(400).json({ error: "Formato de fecha inválido" });
    }

    const pedidos = await prisma.pedido.findMany({
        where: {
            estado: "ENTREGADO",
            // El ingreso se atribuye a la fecha programada del pedido, no al
            // momento en que se lo marcó como ENTREGADO (que puede ser mucho
            // después, ej. un pedido de hace 3 meses cerrado hoy).
            fechaEntrega: {
                gte: fechaDesde,
                lte: fechaHasta,
            },
        },
        include: { cliente: true, producto: true },
        orderBy: { fechaEntrega: "desc" },
    });

    // total = vendido (precio de lo entregado); cobrado = lo que ya pagaron de esos pedidos.
    const { total, cobrado, porCobrar } = resumirCobros(
        pedidos.map((p) => ({ precio: p.precio.toNumber(), abono: p.abono.toNumber() }))
    );

    // Desglose por tipo de producto — solo pedidos CON productoId vinculado.
    // Los pedidos sin vínculo (ej. encargos custom fuera del catálogo) no
    // entran acá, pero sí siguen contando en `cantidad`/`total` de arriba.
    const desglosePorTipo: Record<TipoProducto, { cantidad: number; total: number }> = {
        PASTEL: { cantidad: 0, total: 0 },
        CUPCAKE: { cantidad: 0, total: 0 },
        OTRO: { cantidad: 0, total: 0 },
    }
    for (const p of pedidos) {
        if (!p.producto) continue
        const bucket = desglosePorTipo[p.producto.tipo]
        bucket.cantidad += 1
        bucket.total += p.precio.toNumber()
    }

    return res.json({
        desde: String(desde),
        hasta: String(hasta),
        cantidad: pedidos.length,
        total,
        cobrado,
        porCobrar,
        desglosePorTipo,
        pedidos,
    });
};