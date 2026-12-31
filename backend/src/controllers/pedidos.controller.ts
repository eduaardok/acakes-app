import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { Prisma, EstadoPedido, TipoProducto, type Pedido } from '@prisma/client'
import { esTransicionValida } from '../lib/transiciones'
import { claveDiaLocal, formatearFechaNegocio, offsetNegocioMin, parseTzOffset, rangeForLocalDay } from '../lib/fechas'
import { resumirCobros } from '../lib/cobros'
import { agregarPago, type DetallePago, incluirPagos, leerDetalle, PagoInvalido, repartirCobros } from '../lib/pagos'
import { grupoIngresos, incluirItems, leerItems, paraCrear, resumirItems } from '../lib/items'
import { conPagoInvalido } from './pagos.controller'
import { palabrasBusqueda } from '../lib/texto'
import { busquedaTelefono } from '../lib/telefono'

const PAGE_SIZE_DEFAULT = 30
const PAGE_SIZE_MAX = 100

function getTzOffsetMinutes(req: Request): number | null {
    return parseTzOffset(req.header('X-TZ-Offset-Minutes'))
}

// Estados que ya no cuentan como "pendientes" para el calendario de pedidos.
const ESTADOS_CERRADOS: EstadoPedido[] = ['ENTREGADO', 'CANCELADO', 'NO_RETIRADO']

/**
 * Pedidos que contienen todas las palabras, en cualquier orden y sin importar tildes: cliente (y su
 * nota), descripción, notas o diseño del catálogo. También por teléfono del cliente.
 */
async function idsPorTexto(q: string): Promise<number[]> {
    const texto = Prisma.sql`c."nombreBusqueda" || ' ' || translate(
        lower(concat_ws(' ', c."referencia", p."descripcion", p."notas", pr."nombre")), 'áéíóúüñ', 'aeiouun')`
    // strpos y no LIKE: un "%" escrito en la búsqueda es solo un "%".
    const palabras = palabrasBusqueda(q).map((palabra) => Prisma.sql`strpos(${texto}, ${palabra}) > 0`)
    const telefono = busquedaTelefono(q)
    const filas = await prisma.$queryRaw<{ id: number }[]>`
        SELECT p."id" FROM "Pedido" p
        JOIN "Cliente" c ON c."id" = p."clienteId"
        LEFT JOIN "Producto" pr ON pr."id" = p."productoId"
        WHERE (${Prisma.join(palabras, ' AND ')})
        ${telefono ? Prisma.sql`OR strpos(c."telefono", ${telefono}) > 0` : Prisma.empty}`
    return filas.map((f) => f.id)
}

// GET /pedidos?q=dinosaurios  (busca en todos; los más recientes primero)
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

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const where = {
        ...(q ? { id: { in: await idsPorTexto(q) } } : {}),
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
                orderBy: { fechaEntrega: q ? 'desc' : 'asc' },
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
    const tz = getTzOffsetMinutes(req) ?? offsetNegocioMin()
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
        include: { cliente: true, producto: true, ...incluirPagos, ...incluirItems }
    })

    if (!pedido) {
        res.status(404).json({ message: 'Pedido no encontrado' })
        return
    }

    res.json(pedido)
}

// PATCH /pedidos/:id — corregir descripción, precio, fecha de entrega o notas (sin cambiar estado).
// `abono` solo lo envía la versión anterior del panel: subirlo registra un pago sin detalle.
export const updatePedido = conPagoInvalido(async (req, res) => {
    const { id } = req.params
    const { descripcion, precio, abono, fechaEntrega, notas, productoId } = req.body
    // Lo pedido con opciones; [] lo pasa a texto libre.
    const items = req.body.items === undefined ? undefined : leerItems(req.body.items)

    const pedido = await prisma.pedido.findUnique({ where: { id: Number(id) } })
    if (!pedido) {
        res.status(404).json({ message: 'Pedido no encontrado' })
        return
    }

    const data: {
        descripcion?: string
        precio?: number
        fechaEntrega?: Date
        notas?: string | null
        productoId?: number | null
    } = {}

    if (items?.length) {
        data.descripcion = resumirItems(items)
    } else if (descripcion !== undefined) {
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
    const abonoActual = pedido.abono.toNumber()
    const abonoNuevo = abono === undefined ? abonoActual : Number(abono)
    if (abono === null || abono === '' || !Number.isFinite(abonoNuevo) || abonoNuevo < 0) {
        res.status(400).json({ message: 'Abono inválido' })
        return
    }
    if (abonoNuevo < abonoActual) {
        res.status(400).json({ message: 'Para bajar lo abonado, elimina el pago en la tarjeta Pago' })
        return
    }
    // Lo abonado nunca puede superar el precio (ni al corregir el precio hacia abajo).
    const precioFinal = data.precio ?? pedido.precio.toNumber()
    if (abonoNuevo > precioFinal) {
        res.status(400).json({
            message: abonoNuevo !== abonoActual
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

    const abonoSube = abonoNuevo > abonoActual
    if (Object.keys(data).length === 0 && !abonoSube) {
        // La versión anterior del panel reenvía el abono aunque no cambie.
        if (abono !== undefined) {
            res.json(await prisma.pedido.findUnique({ where: { id: pedido.id }, include: { cliente: true, producto: true } }))
            return
        }
        res.status(400).json({ message: 'No hay datos para actualizar' })
        return
    }

    const actualizado = await prisma.$transaction(async (tx) => {
        await tx.pedido.update({ where: { id: pedido.id }, data })
        // La versión anterior del panel solo envía la descripción: si la cambió, los items ya no valen.
        const textoNuevo = data.descripcion !== undefined && data.descripcion !== pedido.descripcion
        if (items || textoNuevo) {
            await tx.pedidoItem.deleteMany({ where: { pedidoId: pedido.id } })
            if (items?.length) await tx.pedidoItem.createMany({ data: paraCrear(items).map((i) => ({ ...i, pedidoId: pedido.id })) })
        }
        if (abonoSube) await agregarPago(tx, pedido.id, abonoNuevo - abonoActual, { metodo: null, cuentaId: null })
        return tx.pedido.findUnique({ where: { id: pedido.id }, include: { cliente: true, producto: true, ...incluirPagos, ...incluirItems } })
    })

    res.json(actualizado)
})

// POST /pedidos
// productoId es opcional: un pedido custom sin match en el catálogo público
// sigue siendo válido sin vincularlo a un Producto. Con abono, `metodo` y `cuentaId` dicen cómo se pagó.
export const createPedido = conPagoInvalido(async (req, res) => {
    const { clienteId, precio, abono, fechaEntrega, notas, estado, productoId } = req.body
    // Con items, la descripción es su resumen; sin ellos, el texto que escribió la dueña.
    const items = req.body.items === undefined ? [] : leerItems(req.body.items)
    const descripcion = items.length > 0 ? resumirItems(items) : req.body.descripcion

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

    abonoValidado = Math.round(abonoValidado * 100) / 100
    let detalleAbono: DetallePago = { metodo: null, cuentaId: null }
    if (abonoValidado > 0 && req.body.metodo != null) detalleAbono = await leerDetalle(req.body)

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
                estado: estadoInicial,
                ...(items.length > 0 ? { items: { create: paraCrear(items) } } : {}),
                ...(abonoValidado > 0 ? { pagos: { create: { monto: abonoValidado, ...detalleAbono } } } : {})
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
})

// PATCH /pedidos/:id/estado — { estado, cobro?: { metodo, cuentaId? } }
// `cobro` solo al entregar: registra lo que falta en la misma operación.
export const updateEstadoPedido = conPagoInvalido(async (req, res) => {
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

    if (estado === 'ENTREGADO') {
        const detalle = req.body.cobro ? await leerDetalle(req.body.cobro) : null
        const entregado = await prisma.$transaction(async (tx) => {
            // Condicionado al estado leído: dos toques seguidos no lo entregan dos veces.
            const { count } = await tx.pedido.updateMany({
                where: { id: pedido.id, estado: pedido.estado },
                data: { estado: 'ENTREGADO', estadoAntesDeCerrar: pedido.estado },
            })
            if (count === 0) throw new PagoInvalido('El pedido cambió. Vuelve a abrirlo', 409)
            if (detalle) await agregarPago(tx, pedido.id, null, detalle)
            return tx.pedido.findUnique({ where: { id: pedido.id }, include: { cliente: true, producto: true, ...incluirPagos } })
        })
        res.json(entregado)
        return
    }

    const cambio = prisma.pedido.update({
        where: { id: Number(id) },
        data: {
            estado: estado as EstadoPedido,
            // Cancelado y No retirado cierran el pedido: se recuerda de dónde venía.
            estadoAntesDeCerrar: ESTADOS_CERRADOS.includes(estado) ? pedido.estado : null
        },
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
                descripcion: `${inicioAvisoNoRetiro(pedido.id)} Entrega programada: ${formatearFechaNegocio(pedido.fechaEntrega)}`,
                autoGenerada: true
            }
        })
    ])

    res.json(pedidoActualizado)
})

/** Con esto empieza la observación automática de No retirado; reabrir la busca por aquí. */
const inicioAvisoNoRetiro = (pedidoId: number) => `Pedido #${pedidoId} no fue retirado.`

/** A qué estado vuelve un pedido cerrado. Los cerrados antes de guardarlo se deducen por el abono. */
function estadoAlReabrir(pedido: Pedido): EstadoPedido {
    if (pedido.estadoAntesDeCerrar) return pedido.estadoAntesDeCerrar
    return pedido.estado === 'CANCELADO' && pedido.abono.isZero() ? 'BORRADOR' : 'CONFIRMADO'
}

// POST /pedidos/:id/reabrir — deshace entregado, cancelado o no retirado: vuelve al estado que
// tenía. Los pagos no se tocan. `/deshacer-entrega` es el nombre anterior, para paneles ya abiertos.
export const reabrirPedido = conPagoInvalido(async (req, res) => {
    const id = Number(req.params.id) || 0
    const reabierto = await prisma.$transaction(async (tx) => {
        const pedido = await tx.pedido.findUnique({ where: { id } })
        if (!pedido) throw new PagoInvalido('Pedido no encontrado', 404)
        if (!ESTADOS_CERRADOS.includes(pedido.estado)) throw new PagoInvalido('El pedido no está cerrado')

        const { count } = await tx.pedido.updateMany({
            where: { id, estado: pedido.estado },
            data: { estado: estadoAlReabrir(pedido), estadoAntesDeCerrar: null },
        })
        if (count === 0) throw new PagoInvalido('El pedido cambió. Vuelve a abrirlo', 409)
        // El aviso automático en la ficha del cliente era por este error: se va con él.
        if (pedido.estado === 'NO_RETIRADO') {
            await tx.observacion.deleteMany({
                where: {
                    clienteId: pedido.clienteId,
                    tipo: 'NO_RETIRO',
                    autoGenerada: true,
                    descripcion: { startsWith: inicioAvisoNoRetiro(id) },
                },
            })
        }
        return tx.pedido.findUnique({ where: { id }, include: { cliente: true, producto: true, ...incluirPagos } })
    })
    res.json(reabierto)
})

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
    const tz = getTzOffsetMinutes(req) ?? offsetNegocioMin();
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
        include: { cliente: true, producto: true, ...incluirPagos, ...incluirItems },
        orderBy: { fechaEntrega: "desc" },
    });

    // total = vendido (precio de lo entregado); cobrado = lo que ya pagaron de esos pedidos.
    const { total, cobrado, porCobrar } = resumirCobros(
        pedidos.map((p) => ({ precio: p.precio.toNumber(), abono: p.abono.toNumber() }))
    );

    // A dónde llegó lo cobrado de esos mismos pedidos: suma exactamente `cobrado`.
    const reparto = repartirCobros(
        pedidos.flatMap((p) => p.pagos.map((g) => ({ ...g, monto: g.monto.toNumber() })))
    );

    // Desglose por tipo. MIXTO: pastel y cupcakes con un solo precio, que no se puede repartir.
    // Los descritos con texto libre y sin producto del catálogo no entran acá, pero sí
    // siguen contando en `cantidad`/`total` de arriba.
    const desglosePorTipo: Record<TipoProducto | 'MIXTO', { cantidad: number; total: number }> = {
        PASTEL: { cantidad: 0, total: 0 },
        CUPCAKE: { cantidad: 0, total: 0 },
        OTRO: { cantidad: 0, total: 0 },
        MIXTO: { cantidad: 0, total: 0 },
    }
    for (const p of pedidos) {
        const grupo = grupoIngresos(p.items.map((i) => i.tipo), p.producto?.tipo)
        if (!grupo) continue
        const bucket = desglosePorTipo[grupo]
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
        reparto,
        desglosePorTipo,
        pedidos: pedidos.map(({ pagos: _, items: _items, ...p }) => p),
    });
};