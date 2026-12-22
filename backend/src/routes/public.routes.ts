import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { getCatalogo, getProductoDetalle, getResenasProducto } from '../controllers/catalogo.controller'
import { registroCliente, loginCliente, olvidePassword, restablecerPassword } from '../controllers/clienteAuth.controller'
import {
    crearResena,
    misFavoritos,
    crearFechaEspecial,
    getFechasEspeciales,
    deleteFechaEspecial,
} from '../controllers/cliente.controller'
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
import { registrarClicCotizar } from '../controllers/cotizaciones.controller'
import { authenticateClienteToken, optionalClienteToken } from '../middleware/auth.cliente.middleware'

const router = Router()

// Tope holgado para personas; evita que alguien infle el contador de cotizaciones.
const cotizarLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false })

// ─── Públicas (sin auth) ────────────────────────────────
router.get('/catalogo', getCatalogo)
router.get('/producto/:id', getProductoDetalle)
router.get('/producto/:id/resenas', getResenasProducto)
router.post('/cotizar/:productoId', cotizarLimiter, registrarClicCotizar)
router.post('/registro-cliente', registroCliente)
router.post('/login-cliente', loginCliente)
router.post('/olvide-password', olvidePassword)
router.post('/restablecer-password', restablecerPassword)

// ─── Protegidas por JWT de cliente ──────────────────────
router.post('/producto/:id/resena', authenticateClienteToken, crearResena)
router.get('/mis-favoritos', authenticateClienteToken, misFavoritos)
router.post('/fechas-especiales', authenticateClienteToken, crearFechaEspecial)
router.get('/fechas-especiales', authenticateClienteToken, getFechasEspeciales)
router.delete('/fechas-especiales/:id', authenticateClienteToken, deleteFechaEspecial)

// ─── Interacciones anónimas o autenticadas (actorId) ────
router.get('/producto/:id/likes', optionalClienteToken, getLikesProducto)
router.post('/producto/:id/like', optionalClienteToken, likeProducto)
router.delete('/producto/:id/like', optionalClienteToken, unlikeProducto)
router.get('/resenas/likes', optionalClienteToken, getLikesResenas)
router.post('/resena/:id/like', optionalClienteToken, likeResena)
router.delete('/resena/:id/like', optionalClienteToken, unlikeResena)
// Corazón único (like + favorito en un gesto). Los endpoints /like y /favorito de
// arriba se conservan por compatibilidad con versiones anteriores del frontend.
router.get('/producto/:id/corazon', optionalClienteToken, getCorazonProducto)
router.post('/producto/:id/corazon', optionalClienteToken, ponerCorazon)
router.delete('/producto/:id/corazon', optionalClienteToken, quitarCorazon)
router.get('/producto/:id/favorito', optionalClienteToken, getFavoritoProducto)
router.post('/producto/:id/favorito', optionalClienteToken, favoritoProducto)
router.delete('/producto/:id/favorito', optionalClienteToken, unfavoritoProducto)

export default router
