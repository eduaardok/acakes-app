import { Router } from 'express'
import {
    listarUsuarios,
    crearUsuario,
    cambiarRoleUsuario,
    eliminarUsuario,
    restablecerPassword,
    cerrarSesiones,
    listarCuentasCliente,
    eliminarCuentaCliente,
} from '../controllers/admin.controller'
import { listarAuditLog } from '../controllers/auditLog.controller'
import { obtenerResumen, publicarCatalogo } from '../controllers/sistema.controller'

const router = Router()

// Gestión de Usuario (admin / system admin). El gate de SYSTEM_ADMIN y la
// auditoría se montan en index.ts, para todo el router de una.
router.get('/usuarios', listarUsuarios)
router.post('/usuarios', crearUsuario)
router.patch('/usuarios/:id/role', cambiarRoleUsuario)
router.patch('/usuarios/:id/password', restablecerPassword)
router.post('/usuarios/:id/cerrar-sesiones', cerrarSesiones)
router.delete('/usuarios/:id', eliminarUsuario)

// Gestión de UsuarioCliente: cuentas del catálogo público, modelo distinto
// de Usuario y con su propio ciclo de vida.
router.get('/clientes-cuenta', listarCuentasCliente)
router.delete('/clientes-cuenta/:id', eliminarCuentaCliente)

// Auditoría: solo lectura. Quién hizo qué y cuándo; las filas las escribe
// auditLogMiddleware, acá no se tocan.
router.get('/audit-log', listarAuditLog)

// Estado del sistema: se mide en cada petición.
router.get('/resumen', obtenerResumen)
router.post('/catalogo/publicar', publicarCatalogo)

export default router
