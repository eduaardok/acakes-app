import { Router } from 'express'
import {
    getPedidos,
    getPedidosHoy,
    getPedidosPorCobrar,
    getPedidosProximos,
    getPedidoById,
    createPedido,
    updatePedido,
    updateEstadoPedido,
    reabrirPedido
} from '../controllers/pedidos.controller'
import { getIngresos } from "../controllers/pedidos.controller";
import {
    addImagenReferenciaPedido,
    getImagenesPedido,
    deleteImagenReferenciaPedido,
} from '../controllers/pedidoImagenes.controller'
import { getFechasLlenas, liberarFechaLlena, marcarFechaLlena } from '../controllers/fechasLlenas.controller'
import { crearPago, editarPago, eliminarPago } from '../controllers/pagos.controller'
import { cambiarEnlacePedido } from '../controllers/enlacePedido.controller'
import { uploadImagen, manejarErrorUpload } from '../middleware/upload.middleware'

const router = Router()

router.get('/hoy', getPedidosHoy)
router.get('/proximos', getPedidosProximos)
router.get('/por-cobrar', getPedidosPorCobrar)
router.get('/fechas-llenas', getFechasLlenas)
router.put('/fechas-llenas/:dia', marcarFechaLlena)
router.delete('/fechas-llenas/:dia', liberarFechaLlena)
router.get('/', getPedidos)
router.get("/ingresos", getIngresos);
router.get('/:id', getPedidoById)
router.post('/', createPedido)
router.patch('/:id/estado', updateEstadoPedido)
router.post(['/:id/reabrir', '/:id/deshacer-entrega'], reabrirPedido)
router.post('/:id/enlace', cambiarEnlacePedido)
router.post('/:id/pagos', crearPago)
router.patch('/:id/pagos/:pagoId', editarPago)
router.delete('/:id/pagos/:pagoId', eliminarPago)
router.patch('/:id', updatePedido)

router.get('/:id/imagenes', getImagenesPedido)
router.post('/:id/imagenes', uploadImagen.single('imagen'), manejarErrorUpload, addImagenReferenciaPedido)
router.delete('/:id/imagenes/:imagenId', deleteImagenReferenciaPedido)

export default router