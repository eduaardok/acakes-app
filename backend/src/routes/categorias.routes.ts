import { Router } from 'express'
import { invalidarCatalogo } from '../lib/publicCache'
import {
    listarCategorias,
    crearCategoria,
    actualizarCategoria,
    eliminarCategoria,
    resolverCategoria,
    moverCategoria,
} from '../controllers/categoria.controller'

const router = Router()

// Las temáticas/ocasiones viajan dentro de cada producto del catálogo: cualquier cambio
// (crear, renombrar, borrar) invalida el catálogo y regenera catalogo.json.
router.use((req, res, next) => {
    if (req.method !== 'GET') {
        res.on('finish', () => {
            if (res.statusCode < 400) invalidarCatalogo()
        })
    }
    next()
})

router.get('/tematicas', listarCategorias('tematica'))
router.post('/tematicas', crearCategoria('tematica'))
router.post('/tematicas/resolver', resolverCategoria('tematica'))
router.post('/tematicas/:id/mover', moverCategoria('tematica'))
router.patch('/tematicas/:id', actualizarCategoria('tematica'))
router.delete('/tematicas/:id', eliminarCategoria('tematica'))

router.get('/ocasiones', listarCategorias('ocasion'))
router.post('/ocasiones', crearCategoria('ocasion'))
router.post('/ocasiones/resolver', resolverCategoria('ocasion'))
router.post('/ocasiones/:id/mover', moverCategoria('ocasion'))
router.patch('/ocasiones/:id', actualizarCategoria('ocasion'))
router.delete('/ocasiones/:id', eliminarCategoria('ocasion'))

export default router
