import { Router } from 'express'
import { crearCuenta, editarCuenta, eliminarCuenta, listarCuentas } from '../controllers/cuentas.controller'

const router = Router()

router.get('/', listarCuentas)
router.post('/', crearCuenta)
router.patch('/:id', editarCuenta)
router.delete('/:id', eliminarCuenta)

export default router
