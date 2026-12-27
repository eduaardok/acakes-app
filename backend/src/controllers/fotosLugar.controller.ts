import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { ImagenInvalida, prepararFotoPrivada } from '../lib/supabaseStorage'
import { pedidoPorRetirar } from './enlacePedido.controller'

const MAX_FOTOS = 3

const listar = () => prisma.fotoLugar.findMany({ select: { id: true }, orderBy: { id: 'asc' } })

async function enviarFoto(id: number, res: Response) {
    const foto = Number.isInteger(id) ? await prisma.fotoLugar.findUnique({ where: { id } }) : null
    if (!foto) {
        res.status(404).json({ message: 'Foto no encontrada' })
        return
    }
    // private: ningún intermediario guarda la foto de una casa.
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=3600', 'X-Robots-Tag': 'noindex' })
    res.send(Buffer.from(foto.datos))
}

// GET /fotos-lugar
export async function getFotosLugar(_req: Request, res: Response) {
    res.json(await listar())
}

// GET /fotos-lugar/:id
export async function verFotoLugar(req: Request, res: Response) {
    await enviarFoto(Number(req.params.id), res)
}

// POST /fotos-lugar — multipart, campo "imagen"
export async function agregarFotoLugar(req: Request, res: Response) {
    if (!req.file) {
        res.status(400).json({ message: 'No se envió ninguna imagen' })
        return
    }
    if ((await prisma.fotoLugar.count()) >= MAX_FOTOS) {
        res.status(400).json({ message: `Puedes tener hasta ${MAX_FOTOS} fotos. Elimina una para agregar otra` })
        return
    }
    try {
        await prisma.fotoLugar.create({ data: { datos: await prepararFotoPrivada(req.file.buffer) } })
    } catch (err) {
        if (!(err instanceof ImagenInvalida)) throw err
        res.status(400).json({ message: err.message })
        return
    }
    res.status(201).json(await listar())
}

// DELETE /fotos-lugar/:id
export async function eliminarFotoLugar(req: Request, res: Response) {
    await prisma.fotoLugar.deleteMany({ where: { id: Number(req.params.id) || 0 } })
    res.json(await listar())
}

// GET /api/public/pedido/:codigo/lugar/:id — solo mientras el pedido está por retirar.
export async function verFotoLugarPorEnlace(req: Request, res: Response) {
    if (!(await pedidoPorRetirar(String(req.params.codigo)))) {
        res.status(404).json({ message: 'Este enlace ya no está disponible' })
        return
    }
    await enviarFoto(Number(req.params.id), res)
}
