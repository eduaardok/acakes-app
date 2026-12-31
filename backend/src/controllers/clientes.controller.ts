import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { TipoObservacion } from '@prisma/client'
import { palabrasBusqueda } from '../lib/texto'
import { busquedaTelefono, normalizarTelefono, variantesTelefono } from '../lib/telefono'

const PAGE_SIZE_DEFAULT = 30
const PAGE_SIZE_MAX = 100
const MENSAJE_TELEFONO_INVALIDO =
    'Teléfono inválido. Si es de otro país, escríbelo con + y el código (ej. +57 300 123 4567)'

// GET /clientes?q=nombre_o_telefono&orden=nombre|recientes&page=1&pageSize=30
export async function getClientes(req: Request, res: Response) {
    const { q } = req.query

    const page = Math.max(1, Number(req.query.page) || 1)
    const pageSize = Math.min(
        PAGE_SIZE_MAX,
        Math.max(1, Number(req.query.pageSize) || PAGE_SIZE_DEFAULT)
    )

    const telefonoBuscado = q ? busquedaTelefono(String(q)) : null
    const where = q ? {
        OR: [
            // Sin tildes y con las palabras en cualquier orden: "perez maria" encuentra "María Pérez".
            { AND: palabrasBusqueda(String(q)).map((p) => ({
                OR: [{ nombreBusqueda: { contains: p } }, { referencia: { contains: p, mode: 'insensitive' as const } }],
            })) },
            // El texto tal cual cubre teléfonos antiguos guardados con espacios o guiones.
            { telefono: { contains: String(q) } },
            ...(telefonoBuscado ? [{ telefono: { contains: telefonoBuscado } }] : [])
        ]
    } : undefined

    const [clientes, total] = await Promise.all([
        prisma.cliente.findMany({
            where,
            // El id desempata: sin él, dos páginas podrían repetir o saltarse a alguien.
            orderBy: req.query.orden === 'recientes'
                ? [{ creadoEn: 'desc' }, { id: 'desc' }]
                : [{ nombreBusqueda: 'asc' }, { id: 'asc' }],
            // Los cancelados y no retirados no cuentan como pedidos hechos.
            include: { _count: { select: { pedidos: { where: { estado: { notIn: ['CANCELADO', 'NO_RETIRADO'] } } } } } },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.cliente.count({ where }),
    ])

    res.json({
        clientes,
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
    })
}

// GET /clientes/por-telefono?telefono=0991234567 — el cliente con ese número, o null.
export async function getClientePorTelefono(req: Request, res: Response) {
    const telefono = normalizarTelefono(req.query.telefono)
    if (!telefono) {
        res.status(400).json({ message: MENSAJE_TELEFONO_INVALIDO })
        return
    }
    const cliente = await prisma.cliente.findFirst({
        where: { telefono: { in: variantesTelefono(telefono) } },
        select: { id: true, nombre: true, telefono: true, email: true, referencia: true },
    })
    res.json(cliente)
}

// GET /clientes/:id
export async function getClienteById(req: Request, res: Response) {
    const { id } = req.params

    const cliente = await prisma.cliente.findUnique({
        where: { id: Number(id) },
        include: {
            pedidos: { orderBy: { creadoEn: 'desc' } },
            observaciones: { orderBy: { fecha: 'desc' } }
        }
    })

    if (!cliente) {
        res.status(404).json({ message: 'Cliente no encontrado' })
        return
    }

    res.json(cliente)
}

/** Nota corta para reconocer al cliente; vacía se guarda como null. */
const leerReferencia = (v: unknown): string | null => (typeof v === 'string' && v.trim().slice(0, 80)) || null

// POST /clientes
export async function createCliente(req: Request, res: Response) {
    const { nombre, telefono, email, referencia } = req.body

    if (!nombre || !telefono) {
        res.status(400).json({ message: 'nombre y telefono son requeridos' })
        return
    }

    const telefonoNormalizado = normalizarTelefono(telefono)
    if (!telefonoNormalizado) {
        res.status(400).json({ message: MENSAJE_TELEFONO_INVALIDO })
        return
    }

    const existe = await prisma.cliente.findFirst({
        where: { telefono: { in: variantesTelefono(telefonoNormalizado) } }
    })
    if (existe) {
        res.status(409).json({ message: `Ya existe un cliente con ese teléfono: ${existe.nombre}` })
        return
    }

    const cliente = await prisma.cliente.create({
        data: { nombre, telefono: telefonoNormalizado, email, referencia: leerReferencia(referencia) }
    })

    res.status(201).json(cliente)
}

// PATCH /clientes/:id  — actualización parcial (nombre, teléfono, email)
export async function updateCliente(req: Request, res: Response) {
    const { id } = req.params
    const { nombre, telefono, email, referencia } = req.body

    const existe = await prisma.cliente.findUnique({ where: { id: Number(id) } })
    if (!existe) {
        res.status(404).json({ message: 'Cliente no encontrado' })
        return
    }

    const data: { nombre?: string; telefono?: string; email?: string | null; referencia?: string | null } = {}

    if (nombre !== undefined) {
        if (typeof nombre !== 'string' || !nombre.trim()) {
            res.status(400).json({ message: 'El nombre no puede estar vacío' })
            return
        }
        data.nombre = nombre.trim()
    }
    if (telefono !== undefined) {
        if (typeof telefono !== 'string' || !telefono.trim()) {
            res.status(400).json({ message: 'El teléfono no puede estar vacío' })
            return
        }
        const t = telefono.trim()
        // Sin cambios se deja como está: un teléfono antiguo que no se pueda normalizar
        // no debe impedir corregir el nombre o el email.
        if (t !== existe.telefono) {
            const normalizado = normalizarTelefono(t)
            if (!normalizado) {
                res.status(400).json({ message: MENSAJE_TELEFONO_INVALIDO })
                return
            }
            const duplicado = await prisma.cliente.findFirst({
                where: { telefono: { in: variantesTelefono(normalizado) }, NOT: { id: existe.id } }
            })
            if (duplicado) {
                res.status(409).json({ message: `Ya existe un cliente con ese teléfono: ${duplicado.nombre}` })
                return
            }
            data.telefono = normalizado
        }
    }
    if (email !== undefined) {
        if (email === null || email === '') {
            data.email = null
        } else if (typeof email === 'string') {
            data.email = email.trim() || null
        } else {
            res.status(400).json({ message: 'Email inválido' })
            return
        }
    }

    if (referencia !== undefined) data.referencia = leerReferencia(referencia)

    if (Object.keys(data).length === 0) {
        res.status(400).json({ message: 'No hay datos para actualizar' })
        return
    }

    await prisma.cliente.update({
        where: { id: Number(id) },
        data
    })

    const cliente = await prisma.cliente.findUnique({
        where: { id: Number(id) },
        include: {
            pedidos: { orderBy: { creadoEn: 'desc' } },
            observaciones: { orderBy: { fecha: 'desc' } }
        }
    })

    res.json(cliente)
}

// GET /clientes/:id/usuario-cliente
export async function getUsuarioClienteDeCliente(req: Request, res: Response) {
    const clienteId = Number(req.params.id)

    const cliente = await prisma.cliente.findUnique({
        where: { id: clienteId },
        select: {
            usuarioCliente: {
                select: { id: true, email: true, nombre: true, createdAt: true, clienteId: true }
            }
        }
    })

    if (!cliente) {
        res.status(404).json({ message: 'Cliente no encontrado' })
        return
    }

    res.json(cliente.usuarioCliente ?? null)
}

// PATCH /clientes/:id/vincular-usuario — body { usuarioClienteId }
export async function vincularUsuarioCliente(req: Request, res: Response) {
    const clienteId = Number(req.params.id)
    const { usuarioClienteId } = req.body as { usuarioClienteId?: number }

    if (!Number.isInteger(usuarioClienteId)) {
        res.status(400).json({ message: 'usuarioClienteId es requerido' })
        return
    }

    const cliente = await prisma.cliente.findUnique({
        where: { id: clienteId },
        include: { usuarioCliente: { select: { id: true } } }
    })
    if (!cliente) {
        res.status(404).json({ message: 'Cliente no encontrado' })
        return
    }

    if (cliente.usuarioCliente && cliente.usuarioCliente.id !== usuarioClienteId) {
        res.status(409).json({ message: 'Este cliente ya tiene una cuenta pública vinculada' })
        return
    }

    const usuarioCliente = await prisma.usuarioCliente.findUnique({ where: { id: usuarioClienteId } })
    if (!usuarioCliente) {
        res.status(404).json({ message: 'Cuenta pública no encontrada' })
        return
    }

    if (usuarioCliente.clienteId !== null && usuarioCliente.clienteId !== clienteId) {
        res.status(409).json({ message: 'Esa cuenta pública ya está vinculada a otro cliente' })
        return
    }

    const actualizado = await prisma.usuarioCliente.update({
        where: { id: usuarioClienteId },
        data: { clienteId },
        select: { id: true, email: true, nombre: true, createdAt: true, clienteId: true }
    })

    res.json(actualizado)
}

// DELETE /clientes/:id/vincular-usuario
export async function desvincularUsuarioCliente(req: Request, res: Response) {
    const clienteId = Number(req.params.id)

    const cliente = await prisma.cliente.findUnique({
        where: { id: clienteId },
        include: { usuarioCliente: { select: { id: true } } }
    })
    if (!cliente) {
        res.status(404).json({ message: 'Cliente no encontrado' })
        return
    }
    if (!cliente.usuarioCliente) {
        res.status(404).json({ message: 'Este cliente no tiene una cuenta pública vinculada' })
        return
    }

    await prisma.usuarioCliente.update({
        where: { id: cliente.usuarioCliente.id },
        data: { clienteId: null }
    })

    res.status(204).send()
}

// POST /clientes/:id/observaciones
export async function createObservacion(req: Request, res: Response) {
    const { id } = req.params
    const { tipo, descripcion } = req.body

    if (!tipo || !descripcion) {
        res.status(400).json({ message: 'tipo y descripcion son requeridos' })
        return
    }

    const tiposValidos = Object.values(TipoObservacion)
    if (!tiposValidos.includes(tipo)) {
        res.status(400).json({
            message: `tipo inválido. Valores permitidos: ${tiposValidos.join(', ')}`
        })
        return
    }

    const cliente = await prisma.cliente.findUnique({ where: { id: Number(id) } })
    if (!cliente) {
        res.status(404).json({ message: 'Cliente no encontrado' })
        return
    }

    const observacion = await prisma.observacion.create({
        data: {
            clienteId: Number(id),
            tipo: tipo as TipoObservacion,
            descripcion,
            autoGenerada: false
        }
    })

    res.status(201).json(observacion)
}