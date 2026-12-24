import { Request, Response } from 'express'
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'

const MAX_NOMBRE = 40

function leerNombre(valor: unknown): string | null {
    const nombre = typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : ''
    return nombre && nombre.length <= MAX_NOMBRE ? nombre : null
}

const esRepetida = (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
const NOMBRE_INVALIDO = `Escribe un nombre de hasta ${MAX_NOMBRE} letras`
// Es un nombre para distinguir pagos, no el lugar para anotar una cuenta bancaria.
const pareceNumeroDeCuenta = (nombre: string) => nombre.replace(/\D/g, '').length >= 6
const SIN_NUMEROS = 'Escribe solo el nombre, sin el número de cuenta'

// GET /cuentas — quién puede recibir transferencias, con las ocultas al final
export async function listarCuentas(_req: Request, res: Response) {
    const cuentas = await prisma.cuentaCobro.findMany({
        orderBy: [{ activa: 'desc' }, { id: 'asc' }],
        select: { id: true, nombre: true, activa: true, _count: { select: { pagos: true } } },
    })
    res.json(cuentas.map(({ _count, ...c }) => ({ ...c, pagos: _count.pagos })))
}

// POST /cuentas — { nombre }
export async function crearCuenta(req: Request, res: Response) {
    const nombre = leerNombre(req.body.nombre)
    if (!nombre || pareceNumeroDeCuenta(nombre)) {
        res.status(400).json({ message: nombre ? SIN_NUMEROS : NOMBRE_INVALIDO })
        return
    }
    try {
        const { id } = await prisma.cuentaCobro.create({ data: { nombre } })
        res.status(201).json({ id, nombre, activa: true, pagos: 0 })
    } catch (err) {
        if (!esRepetida(err)) throw err
        res.status(409).json({ message: 'Ya hay una cuenta con ese nombre' })
    }
}

// PATCH /cuentas/:id — { nombre?, activa? }
export async function editarCuenta(req: Request, res: Response) {
    const data: { nombre?: string; activa?: boolean } = {}
    if (req.body.nombre !== undefined) {
        const nombre = leerNombre(req.body.nombre)
        if (!nombre || pareceNumeroDeCuenta(nombre)) {
            res.status(400).json({ message: nombre ? SIN_NUMEROS : NOMBRE_INVALIDO })
            return
        }
        data.nombre = nombre
    }
    if (typeof req.body.activa === 'boolean') data.activa = req.body.activa
    try {
        const { count } = await prisma.cuentaCobro.updateMany({ where: { id: Number(req.params.id) || 0 }, data })
        if (count === 0) res.status(404).json({ message: 'Cuenta no encontrada' })
        else res.status(204).send()
    } catch (err) {
        if (!esRepetida(err)) throw err
        res.status(409).json({ message: 'Ya hay una cuenta con ese nombre' })
    }
}

// DELETE /cuentas/:id — solo si nunca recibió un pago; si no, se oculta
export async function eliminarCuenta(req: Request, res: Response) {
    const { count } = await prisma.cuentaCobro.deleteMany({
        where: { id: Number(req.params.id) || 0, pagos: { none: {} } },
    })
    if (count === 0) res.status(409).json({ message: 'Ya tiene pagos registrados: puedes ocultarla' })
    else res.status(204).send()
}
