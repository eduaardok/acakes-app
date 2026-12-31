import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { claveLimite } from '../lib/ipCliente'
import { getCatalogo, getProductoDetalle, getResenasProducto } from '../controllers/catalogo.controller'
import {
    getLikesProducto,
    likeProducto,
    unlikeProducto,
    getLikesResenas,
    likeResena,
    unlikeResena,
    getFavoritoProducto,
    favoritoProducto,
    unfavoritoProducto,
    getCorazonProducto,
    ponerCorazon,
    quitarCorazon,
} from '../controllers/interacciones.controller'
import { registrarClicCotizar, registrarCotizacionAbierta } from '../controllers/cotizaciones.controller'
import { getPedidoPorEnlace } from '../controllers/enlacePedido.controller'
import { verFotoLugarPorEnlace } from '../controllers/fotosLugar.controller'
import { optionalClienteToken } from '../middleware/auth.cliente.middleware'

const router = Router()

// Tope holgado para personas; evita que alguien infle el contador de cotizaciones.
const cotizarLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 60, keyGenerator: claveLimite, standardHeaders: true, legacyHeaders: false })

// Corazones y "me gusta": el visitante se identifica solo con un id que él mismo envía.
const interaccionLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 60, keyGenerator: claveLimite, standardHeaders: true, legacyHeaders: false })

// Enlace privado de un pedido: el código no se puede adivinar y esto frena a quien lo intente.
const pedidoLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 60, keyGenerator: claveLimite, standardHeaders: true, legacyHeaders: false })

// ─── Públicas (sin auth) ────────────────────────────────
router.get('/catalogo', getCatalogo)
router.get('/producto/:id', optionalClienteToken, getProductoDetalle)
router.get('/producto/:id/resenas', getResenasProducto)
router.get('/pedido/:codigo', pedidoLimiter, getPedidoPorEnlace)
router.get('/pedido/:codigo/lugar/:id', pedidoLimiter, verFotoLugarPorEnlace)
router.post('/cotizar/:productoId', cotizarLimiter, registrarClicCotizar)
router.post('/cotizar/:productoId/abrir', cotizarLimiter, registrarCotizacionAbierta)

// ─── Cuentas de clientes: DESACTIVADAS ──────────────────
// Registro, login, recuperación de contraseña, reseñas, mis-favoritos y fechas especiales
// no están montados: el sitio no tiene cuentas de clientes por ahora, y dejarlos abiertos
// permitía crear cuentas y disparar correos sin límite. El código sigue en
// clienteAuth.controller.ts y cliente.controller.ts. Al reactivarlo: rate limit en cada
// ruta y contraseña mínima de 8 caracteres o más.

// ─── Interacciones anónimas o autenticadas (actorId) ────
router.get('/producto/:id/likes', optionalClienteToken, getLikesProducto)
router.post('/producto/:id/like', interaccionLimiter, optionalClienteToken, likeProducto)
router.delete('/producto/:id/like', interaccionLimiter, optionalClienteToken, unlikeProducto)
router.get('/resenas/likes', optionalClienteToken, getLikesResenas)
router.post('/resena/:id/like', interaccionLimiter, optionalClienteToken, likeResena)
router.delete('/resena/:id/like', interaccionLimiter, optionalClienteToken, unlikeResena)
// Corazón único (like + favorito en un gesto). Los endpoints /like y /favorito de
// arriba se conservan por compatibilidad con versiones anteriores del frontend.
router.get('/producto/:id/corazon', optionalClienteToken, getCorazonProducto)
router.post('/producto/:id/corazon', interaccionLimiter, optionalClienteToken, ponerCorazon)
router.delete('/producto/:id/corazon', interaccionLimiter, optionalClienteToken, quitarCorazon)
router.get('/producto/:id/favorito', optionalClienteToken, getFavoritoProducto)
router.post('/producto/:id/favorito', interaccionLimiter, optionalClienteToken, favoritoProducto)
router.delete('/producto/:id/favorito', interaccionLimiter, optionalClienteToken, unfavoritoProducto)

export default router
