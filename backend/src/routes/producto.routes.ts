import { Router } from 'express'
import {
    getProductos,
    getProductoById,
    createProducto,
    updateProducto,
    addImagenesProducto,
    deleteImagenProducto,
    moverImagenProducto,
    ajustarImagenProducto,
    separarImagenProducto,
    deleteProducto,
} from '../controllers/producto.controller'
import { getInteres } from '../controllers/cotizaciones.controller'
import { uploadImagen, manejarErrorUpload } from '../middleware/upload.middleware'

const router = Router()

const MAX_IMAGENES_POR_PRODUCTO = 8

router.get('/', getProductos)
router.get('/interes', getInteres)
router.get('/:id', getProductoById)
router.post('/', uploadImagen.array('imagenes', MAX_IMAGENES_POR_PRODUCTO), manejarErrorUpload, createProducto)
router.patch('/:id', updateProducto)
router.post(
    '/:id/imagenes',
    uploadImagen.array('imagenes', MAX_IMAGENES_POR_PRODUCTO),
    manejarErrorUpload,
    addImagenesProducto
)
router.delete('/:id/imagenes/:imagenId', deleteImagenProducto)
router.patch('/:id/imagenes/:imagenId/mover', moverImagenProducto)
router.patch('/:id/imagenes/:imagenId/encuadre', ajustarImagenProducto)
router.post('/:id/imagenes/:imagenId/separar', separarImagenProducto)
router.delete('/:id', deleteProducto)

export default router
