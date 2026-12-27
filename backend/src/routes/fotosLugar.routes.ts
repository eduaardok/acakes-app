import { Router } from 'express'
import { agregarFotoLugar, eliminarFotoLugar, getFotosLugar, verFotoLugar } from '../controllers/fotosLugar.controller'
import { manejarErrorUpload, uploadImagen } from '../middleware/upload.middleware'

const router = Router()

router.get('/', getFotosLugar)
router.get('/:id', verFotoLugar)
router.post('/', uploadImagen.single('imagen'), manejarErrorUpload, agregarFotoLugar)
router.delete('/:id', eliminarFotoLugar)

export default router
