import { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { buildActorId } from '../lib/actor'
import { PAGE_SIZE_MAX, parseIdsCsv } from './catalogo.controller'

// Tope de ids en GET /resenas/likes — ver el comentario de PAGE_SIZE_MAX en
// catalogo.controller.ts: nunca hace falta pedir más ids que el tamaño máximo
// de página de reseñas, así que se reutiliza el mismo número en vez de
// definir un límite nuevo y arbitrario.
const RESENAS_LIKES_IDS_MAX = PAGE_SIZE_MAX

const FORMATO_VISITANTE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

// Resuelve actorId a partir del JWT de cliente opcional (req.usuarioCliente,
// adjuntado por optionalClienteToken si vino y era válido) o del header
// X-Visitante-Id. Responde 400 y devuelve null si no hay ninguno de los dos.
export function actorDe(req: Request): string | null {
    const usuarioId = req.usuarioCliente?.usuarioId
    // El frontend manda un UUID: cualquier otra cosa se ignora en vez de guardarse.
    const crudo = req.header('X-Visitante-Id')
    const visitanteId = crudo && FORMATO_VISITANTE.test(crudo) ? crudo : undefined

    return usuarioId || visitanteId ? buildActorId(usuarioId, visitanteId) : null
}

/** Como actorDe, pero responde 400 si no hay nadie: para lo que sí exige saber quién es. */
function resolveActorId(req: Request, res: Response): string | null {
    const actorId = actorDe(req)
    if (actorId === null) {
        res.status(400).json({ error: 'Se requiere sesión de cliente o header X-Visitante-Id' })
    }
    return actorId
}

// GET /producto/:id/likes — total de LikeProducto + si el actor actual ya
// dio like. Sin cache: aunque "total" es agregado (podría cachearse), va
// junto con "meGusta" (por-actor) en la misma respuesta chica, así que se
// deja todo el endpoint fuera de cache en vez de partirlo en dos llamadas
// para un payload de dos campos.
export async function getLikesProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    const [total, propio] = await Promise.all([
        prisma.likeProducto.count({ where: { productoId } }),
        prisma.likeProducto.findUnique({
            where: { productoId_actorId: { productoId, actorId } },
        }),
    ])

    res.json({ total, meGusta: propio !== null })
}

// Corazón único del producto: junta "me gusta" y "favorito" en un solo gesto.
// Marcarlo crea las dos filas (like + favorito); quitarlo borra las dos. El
// total público es el de likes; "activo" es true si el actor tiene cualquiera
// de los dos (así los favoritos viejos sin like también aparecen marcados).
export async function leerCorazon(productoId: number, actorId: string | null) {
    const clave = { productoId_actorId: { productoId, actorId: actorId ?? '' } }
    const [total, like, favorito] = await Promise.all([
        prisma.likeProducto.count({ where: { productoId } }),
        actorId ? prisma.likeProducto.findUnique({ where: clave }) : null,
        actorId ? prisma.favorito.findUnique({ where: clave }) : null,
    ])
    return { total, activo: like !== null || favorito !== null }
}

// GET /producto/:id/corazon — el sitio ya lo recibe con el detalle; queda para versiones
// anteriores del frontend que sigan abiertas en algún navegador.
export async function getCorazonProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    res.json(await leerCorazon(productoId, actorId))
}

// POST /producto/:id/corazon
export async function ponerCorazon(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    const clave = { productoId_actorId: { productoId, actorId } }
    await prisma.$transaction([
        prisma.likeProducto.upsert({ where: clave, create: { productoId, actorId }, update: {} }),
        prisma.favorito.upsert({ where: clave, create: { productoId, actorId }, update: {} }),
    ])

    res.status(204).send()
}

// DELETE /producto/:id/corazon
export async function quitarCorazon(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    await prisma.$transaction([
        prisma.likeProducto.deleteMany({ where: { productoId, actorId } }),
        prisma.favorito.deleteMany({ where: { productoId, actorId } }),
    ])

    res.status(204).send()
}

// POST /producto/:id/like
export async function likeProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    await prisma.likeProducto.upsert({
        where: { productoId_actorId: { productoId, actorId } },
        create: { productoId, actorId },
        update: {},
    })

    res.status(204).send()
}

// DELETE /producto/:id/like
export async function unlikeProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    await prisma.likeProducto.deleteMany({ where: { productoId, actorId } })
    res.status(204).send()
}

// POST /resena/:id/like
export async function likeResena(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const resenaId = Number(req.params.id)
    if (!Number.isInteger(resenaId)) {
        res.status(400).json({ error: 'id de reseña inválido' })
        return
    }

    await prisma.likeResena.upsert({
        where: { resenaId_actorId: { resenaId, actorId } },
        create: { resenaId, actorId },
        update: {},
    })

    res.status(204).send()
}

// DELETE /resena/:id/like
export async function unlikeResena(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const resenaId = Number(req.params.id)
    if (!Number.isInteger(resenaId)) {
        res.status(400).json({ error: 'id de reseña inválido' })
        return
    }

    await prisma.likeResena.deleteMany({ where: { resenaId, actorId } })
    res.status(204).send()
}

// GET /resenas/likes?ids=1,2,3 — de ese set de ids, cuáles likeó el actor
// actual. Batch (en vez de un GET /resena/:id/like por reseña) porque una
// sola carga de producto puede mostrar hasta RESENAS_PAGE_SIZE/pageSize
// reseñas a la vez — evita N round-trips extra en una app que ya paga
// latencia Render↔Supabase (ver publicCache.ts). Sin cache: es por-actor.
export async function getLikesResenas(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const idsCsv = parseIdsCsv(req.query.ids)
    if (idsCsv.length === 0) {
        res.json({ likeadas: [] })
        return
    }
    if (idsCsv.length > RESENAS_LIKES_IDS_MAX) {
        res.status(400).json({ error: `Máximo ${RESENAS_LIKES_IDS_MAX} ids por request` })
        return
    }

    const resenaIds = idsCsv.map(Number)
    if (resenaIds.some((id) => !Number.isInteger(id))) {
        res.status(400).json({ error: 'ids inválidos' })
        return
    }

    const likes = await prisma.likeResena.findMany({
        where: { resenaId: { in: resenaIds }, actorId },
        select: { resenaId: true },
    })

    res.json({ likeadas: likes.map((l) => l.resenaId) })
}

// GET /producto/:id/favorito — estado del favorito para el actor actual.
// Sin cache: a diferencia de getProductoDetalle (cacheado 90s y compartido
// por todos los visitantes), esto es por actor y tiene que reflejar el
// estado real de quien pregunta, no el de un visitante anterior.
export async function getFavoritoProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    const favorito = await prisma.favorito.findUnique({
        where: { productoId_actorId: { productoId, actorId } },
    })

    res.json({ esFavorito: favorito !== null })
}

// POST /producto/:id/favorito
export async function favoritoProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    await prisma.favorito.upsert({
        where: { productoId_actorId: { productoId, actorId } },
        create: { productoId, actorId },
        update: {},
    })

    res.status(204).send()
}

// DELETE /producto/:id/favorito
export async function unfavoritoProducto(req: Request, res: Response) {
    const actorId = resolveActorId(req, res)
    if (actorId === null) return

    const productoId = Number(req.params.id)
    if (!Number.isInteger(productoId)) {
        res.status(400).json({ error: 'id de producto inválido' })
        return
    }

    await prisma.favorito.deleteMany({ where: { productoId, actorId } })
    res.status(204).send()
}
