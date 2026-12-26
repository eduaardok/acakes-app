import { Request, Response } from 'express'
import { Prisma, TipoProducto } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { ImagenInvalida, eliminarImagen, limpiarImagenes, subirImagen } from '../lib/supabaseStorage'
import { includeCategorias, aplanarCategorias, parseIdsInput } from '../lib/categoriasProducto'
import { apagarDestacadosVencidos, leerDestacado, type CambioDestacado } from '../lib/destacados'
import { invalidarCatalogo, invalidarProducto } from '../lib/publicCache'

const PAGE_SIZE_DEFAULT = 20
const PAGE_SIZE_MAX = 50
const MAX_IMAGENES_POR_PRODUCTO = 8
const TIPOS_PRODUCTO_VALIDOS = Object.values(TipoProducto)

function parseIdsCsv(value: unknown): string[] {
    if (typeof value !== 'string' || !value.trim()) return []
    return value.split(',').map((v) => v.trim()).filter(Boolean)
}

// Valida el valor crudo de `tipo` que llega en el body (create/update). No
// enviarlo es válido (create cae al @default(PASTEL) de Prisma, update no
// toca el campo); enviarlo con un valor fuera del enum es 400.
type ResultadoTipoProducto =
    | { ok: true; valor: TipoProducto | undefined }
    | { ok: false }

function parseTipoProducto(value: unknown): ResultadoTipoProducto {
    if (value === undefined) return { ok: true, valor: undefined }
    if (typeof value === 'string' && (TIPOS_PRODUCTO_VALIDOS as string[]).includes(value)) {
        return { ok: true, valor: value as TipoProducto }
    }
    return { ok: false }
}

// GET /productos?page=&pageSize=&tematicaIds=id1,id2&ocasionIds=id1,id2
// AND múltiple: si se piden 2 tematicaIds, el producto debe tener AMBAS asignadas.
export async function getProductos(req: Request, res: Response) {
    const tematicaIds = parseIdsCsv(req.query.tematicaIds)
    const ocasionIds = parseIdsCsv(req.query.ocasionIds)

    const page = Math.max(1, Number(req.query.page) || 1)
    const pageSize = Math.min(
        PAGE_SIZE_MAX,
        Math.max(1, Number(req.query.pageSize) || PAGE_SIZE_DEFAULT)
    )

    const and: Prisma.ProductoWhereInput[] = [
        ...tematicaIds.map((id): Prisma.ProductoWhereInput => ({ tematicas: { some: { tematicaId: id } } })),
        ...ocasionIds.map((id): Prisma.ProductoWhereInput => ({ ocasiones: { some: { ocasionId: id } } })),
    ]
    const where: Prisma.ProductoWhereInput = and.length > 0 ? { AND: and } : {}
    await apagarDestacadosVencidos()

    const [productos, total] = await Promise.all([
        prisma.producto.findMany({
            where,
            include: {
                imagenes: { orderBy: { orden: 'asc' } },
                ...includeCategorias,
            },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.producto.count({ where }),
    ])

    res.json({
        productos: productos.map(aplanarCategorias),
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
    })
}

// GET /productos/:id
export async function getProductoById(req: Request, res: Response) {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const producto = await prisma.producto.findUnique({
        where: { id },
        include: {
            imagenes: { orderBy: { orden: 'asc' } },
            ...includeCategorias,
        },
    })

    if (!producto) {
        res.status(404).json({ message: 'Producto no encontrado' })
        return
    }

    res.json(aplanarCategorias(producto))
}

// POST /productos — multipart/form-data, campo "imagenes" con hasta 8 archivos
export async function createProducto(req: Request, res: Response) {
    const { nombre, descripcion } = req.body
    const tematicaIds = parseIdsInput(req.body.tematicaIds) ?? []
    const ocasionIds = parseIdsInput(req.body.ocasionIds) ?? []
    const archivos = (req.files as Express.Multer.File[] | undefined) ?? []

    if (!nombre || typeof nombre !== 'string' || !nombre.trim()) {
        res.status(400).json({ message: 'nombre es requerido' })
        return
    }
    if (archivos.length > MAX_IMAGENES_POR_PRODUCTO) {
        res.status(400).json({ message: `Máximo ${MAX_IMAGENES_POR_PRODUCTO} imágenes por producto` })
        return
    }
    const tipoResultado = parseTipoProducto(req.body.tipo)
    if (!tipoResultado.ok) {
        res.status(400).json({ message: `tipo debe ser uno de: ${TIPOS_PRODUCTO_VALIDOS.join(', ')}` })
        return
    }

    // Se suben todas las imágenes primero; si alguna falla, se limpian las ya
    // subidas y no se crea el producto (para no dejarlo a medias).
    const urlsSubidas: string[] = []
    try {
        for (const archivo of archivos) {
            const url = await subirImagen(archivo.buffer, archivo.originalname, 'productos')
            urlsSubidas.push(url)
        }

        const producto = await prisma.producto.create({
            data: {
                nombre: nombre.trim(),
                descripcion: descripcion?.trim() || null,
                // tipo omitido del data cuando no viene en el body: Prisma
                // aplica @default(PASTEL) del schema.
                ...(tipoResultado.valor !== undefined ? { tipo: tipoResultado.valor } : {}),
                imagenes: {
                    create: urlsSubidas.map((url, index) => ({ url, orden: index })),
                },
                tematicas: { create: tematicaIds.map((tematicaId) => ({ tematicaId })) },
                ocasiones: { create: ocasionIds.map((ocasionId) => ({ ocasionId })) },
            },
            include: {
                imagenes: { orderBy: { orden: 'asc' } },
                ...includeCategorias,
            },
        })

        invalidarCatalogo()
        res.status(201).json(aplanarCategorias(producto))
    } catch (err) {
        await Promise.allSettled(urlsSubidas.map((url) => eliminarImagen(url)))

        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
            res.status(400).json({ message: 'Tema u ocasión inválida' })
            return
        }
        if (err instanceof ImagenInvalida) {
            res.status(400).json({ message: err.message })
            return
        }
        throw err
    }
}

// PATCH /productos/:id — solo datos, no imágenes
export async function updateProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const { nombre, descripcion } = req.body
    const tematicaIds = parseIdsInput(req.body.tematicaIds)
    const ocasionIds = parseIdsInput(req.body.ocasionIds)

    const existente = await prisma.producto.findUnique({ where: { id } })
    if (!existente) {
        res.status(404).json({ message: 'Producto no encontrado' })
        return
    }

    const data: { nombre?: string; descripcion?: string | null; tipo?: TipoProducto } & Partial<CambioDestacado> = {}

    if (nombre !== undefined) {
        if (typeof nombre !== 'string' || !nombre.trim()) {
            res.status(400).json({ message: 'nombre no puede estar vacío' })
            return
        }
        data.nombre = nombre.trim()
    }
    if (descripcion !== undefined) data.descripcion = descripcion === null ? null : String(descripcion).trim() || null

    const tipoResultado = parseTipoProducto(req.body.tipo)
    if (!tipoResultado.ok) {
        res.status(400).json({ message: `tipo debe ser uno de: ${TIPOS_PRODUCTO_VALIDOS.join(', ')}` })
        return
    }
    if (tipoResultado.valor !== undefined) data.tipo = tipoResultado.valor

    const destacado = leerDestacado(req.body)
    if (typeof destacado === 'string') {
        res.status(400).json({ message: destacado })
        return
    }
    if (destacado) {
        // Cambiar solo la fecha no lo pasa al primer lugar.
        if (destacado.destacado && existente.destacado) destacado.destacadoEn = existente.destacadoEn
        Object.assign(data, destacado)
    }

    if (Object.keys(data).length === 0 && tematicaIds === undefined && ocasionIds === undefined) {
        res.status(400).json({ message: 'No hay datos para actualizar' })
        return
    }

    try {
        // tematicaIds/ocasionIds (cuando vienen en el body) reemplazan el set completo
        // de relaciones: se borran las filas puente viejas del producto y se crean las
        // nuevas, en una transacción. Si no vienen en el body, no se tocan.
        const reemplazos: Prisma.PrismaPromise<unknown>[] = []
        if (tematicaIds !== undefined) {
            reemplazos.push(prisma.productoTematica.deleteMany({ where: { productoId: id } }))
            reemplazos.push(
                prisma.productoTematica.createMany({
                    data: tematicaIds.map((tematicaId) => ({ productoId: id, tematicaId })),
                })
            )
        }
        if (ocasionIds !== undefined) {
            reemplazos.push(prisma.productoOcasion.deleteMany({ where: { productoId: id } }))
            reemplazos.push(
                prisma.productoOcasion.createMany({
                    data: ocasionIds.map((ocasionId) => ({ productoId: id, ocasionId })),
                })
            )
        }
        if (reemplazos.length > 0) {
            await prisma.$transaction(reemplazos)
        }

        const actualizado = await prisma.producto.update({
            where: { id },
            data,
            include: {
                imagenes: { orderBy: { orden: 'asc' } },
                ...includeCategorias,
            },
        })

        invalidarCatalogo()
        invalidarProducto(id)
        res.json(aplanarCategorias(actualizado))
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
            res.status(400).json({ message: 'Tema u ocasión inválida' })
            return
        }
        throw err
    }
}

// POST /productos/:id/imagenes — multipart, agrega hasta 8 imágenes nuevas
export async function addImagenesProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const archivos = (req.files as Express.Multer.File[] | undefined) ?? []
    if (archivos.length === 0) {
        res.status(400).json({ message: 'No se enviaron imágenes' })
        return
    }
    if (archivos.length > MAX_IMAGENES_POR_PRODUCTO) {
        res.status(400).json({ message: `Máximo ${MAX_IMAGENES_POR_PRODUCTO} imágenes por vez` })
        return
    }

    const producto = await prisma.producto.findUnique({
        where: { id },
        include: { imagenes: true },
    })
    if (!producto) {
        res.status(404).json({ message: 'Producto no encontrado' })
        return
    }

    const ordenBase = producto.imagenes.reduce((max, img) => Math.max(max, img.orden), -1) + 1

    const urlsSubidas: string[] = []
    try {
        for (const archivo of archivos) {
            const url = await subirImagen(archivo.buffer, archivo.originalname, 'productos')
            urlsSubidas.push(url)
        }

        await prisma.productoImagen.createMany({
            data: urlsSubidas.map((url, index) => ({
                productoId: id,
                url,
                orden: ordenBase + index,
            })),
        })

        const actualizado = await prisma.producto.findUnique({
            where: { id },
            include: { imagenes: { orderBy: { orden: 'asc' } } },
        })
        invalidarCatalogo()
        invalidarProducto(id)
        res.status(201).json(actualizado)
    } catch (err) {
        await Promise.allSettled(urlsSubidas.map((url) => eliminarImagen(url)))
        if (err instanceof ImagenInvalida) {
            res.status(400).json({ message: err.message })
            return
        }
        throw err
    }
}

// DELETE /productos/:id/imagenes/:imagenId
export async function deleteImagenProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    const imagenId = Number(req.params.imagenId)
    if (!Number.isInteger(id) || !Number.isInteger(imagenId)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const imagen = await prisma.productoImagen.findUnique({ where: { id: imagenId } })
    if (!imagen || imagen.productoId !== id) {
        res.status(404).json({ message: 'Imagen no encontrada' })
        return
    }

    await prisma.productoImagen.delete({ where: { id: imagenId } })
    await limpiarImagenes([imagen.url])
    invalidarCatalogo()
    invalidarProducto(id)
    res.status(204).send()
}

// PATCH /productos/:id/imagenes/:imagenId/mover — body { productoDestinoId }.
// Solo reasigna productoId (mismo archivo en storage, no se re-sube nada). Se
// le asigna un orden nuevo al final del destino para no colisionar con el
// orden de sus imágenes existentes (orden solo es significativo dentro de un
// mismo producto, no es único en la tabla).
export async function moverImagenProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    const imagenId = Number(req.params.imagenId)
    if (!Number.isInteger(id) || !Number.isInteger(imagenId)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const productoDestinoId = Number(req.body.productoDestinoId)
    if (!Number.isInteger(productoDestinoId)) {
        res.status(400).json({ message: 'productoDestinoId inválido' })
        return
    }

    const imagen = await prisma.productoImagen.findUnique({ where: { id: imagenId } })
    if (!imagen || imagen.productoId !== id) {
        res.status(404).json({ message: 'Imagen no encontrada' })
        return
    }

    if (productoDestinoId === id) {
        res.status(400).json({ message: 'No puedes mover una imagen al mismo producto' })
        return
    }

    const destino = await prisma.producto.findUnique({
        where: { id: productoDestinoId },
        include: { imagenes: true },
    })
    if (!destino) {
        res.status(404).json({ message: 'Producto destino no encontrado' })
        return
    }
    if (destino.imagenes.length >= MAX_IMAGENES_POR_PRODUCTO) {
        res.status(400).json({ message: `Máximo ${MAX_IMAGENES_POR_PRODUCTO} imágenes por producto` })
        return
    }

    const ordenNuevo = destino.imagenes.reduce((max, img) => Math.max(max, img.orden), -1) + 1

    await prisma.productoImagen.update({
        where: { id: imagenId },
        data: { productoId: productoDestinoId, orden: ordenNuevo },
    })

    const actualizado = await prisma.producto.findUnique({
        where: { id: productoDestinoId },
        include: {
            imagenes: { orderBy: { orden: 'asc' } },
            ...includeCategorias,
        },
    })

    invalidarCatalogo()
    invalidarProducto(id)
    invalidarProducto(productoDestinoId)
    res.json(aplanarCategorias(actualizado!))
}

// PATCH /productos/:id/imagenes/:imagenId/encuadre — body { encuadre: 0-100 }.
// Solo cambia qué parte se ve en la tarjeta del catálogo; el archivo no se toca.
export async function ajustarImagenProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    const imagenId = Number(req.params.imagenId)
    if (!Number.isInteger(id) || !Number.isInteger(imagenId)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const encuadre: unknown = req.body?.encuadre
    if (typeof encuadre !== 'number' || !Number.isInteger(encuadre) || encuadre < 0 || encuadre > 100) {
        res.status(400).json({ message: 'encuadre debe ser un entero de 0 a 100' })
        return
    }

    const { count } = await prisma.productoImagen.updateMany({
        where: { id: imagenId, productoId: id },
        data: { encuadre },
    })
    if (count === 0) {
        res.status(404).json({ message: 'Imagen no encontrada' })
        return
    }

    invalidarCatalogo()
    invalidarProducto(id)
    res.json({ id: imagenId, encuadre })
}

// POST /productos/:id/imagenes/:imagenId/separar — body { tipo? }. Crea un
// producto nuevo a partir de una sola imagen existente ("separarla" del
// producto original). El nombre se deriva del producto origen (+ " (copia)")
// para que el admin pueda identificarlo en el listado hasta que lo renombre;
// si no viene tipo en el body, hereda el del producto origen en vez de un
// default fijo, porque la imagen que se separa podría ser de cualquier tipo.
export async function separarImagenProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    const imagenId = Number(req.params.imagenId)
    if (!Number.isInteger(id) || !Number.isInteger(imagenId)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const imagen = await prisma.productoImagen.findUnique({
        where: { id: imagenId },
        include: { producto: true },
    })
    if (!imagen || imagen.productoId !== id) {
        res.status(404).json({ message: 'Imagen no encontrada' })
        return
    }

    const tipoResultado = parseTipoProducto(req.body.tipo)
    if (!tipoResultado.ok) {
        res.status(400).json({ message: `tipo debe ser uno de: ${TIPOS_PRODUCTO_VALIDOS.join(', ')}` })
        return
    }
    const tipoNuevo = tipoResultado.valor ?? imagen.producto.tipo

    const productoNuevo = await prisma.producto.create({
        data: {
            nombre: `${imagen.producto.nombre} (copia)`,
            tipo: tipoNuevo,
        },
    })

    await prisma.productoImagen.update({
        where: { id: imagenId },
        data: { productoId: productoNuevo.id, orden: 0 },
    })

    const resultado = await prisma.producto.findUnique({
        where: { id: productoNuevo.id },
        include: {
            imagenes: { orderBy: { orden: 'asc' } },
            ...includeCategorias,
        },
    })

    invalidarCatalogo()
    invalidarProducto(id)
    res.status(201).json(aplanarCategorias(resultado!))
}

// DELETE /productos/:id
export async function deleteProducto(req: Request, res: Response) {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
        res.status(400).json({ message: 'id inválido' })
        return
    }

    const producto = await prisma.producto.findUnique({
        where: { id },
        include: { imagenes: true },
    })
    if (!producto) {
        res.status(404).json({ message: 'Producto no encontrado' })
        return
    }

    await prisma.producto.delete({ where: { id } })
    await limpiarImagenes(producto.imagenes.map((img) => img.url))
    invalidarCatalogo()
    invalidarProducto(id)
    res.status(204).send()
}
