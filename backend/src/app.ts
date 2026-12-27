import express, { ErrorRequestHandler } from 'express'
import cors from 'cors'
import helmet from 'helmet'

import authRoutes from './routes/auth.routes'
import clientesRoutes from './routes/clientes.routes'
import pedidosRoutes from './routes/pedidos.routes'
import productoRoutes from './routes/producto.routes'
import categoriasRoutes from './routes/categorias.routes'
import cuentasRoutes from './routes/cuentas.routes'
import fotosLugarRoutes from './routes/fotosLugar.routes'
import publicRoutes from './routes/public.routes'
import usuariosClienteRoutes from './routes/usuariosCliente.routes'
import adminRoutes from './routes/admin.routes'
import { authenticateToken } from './middleware/auth.middleware'
import { CABECERA_TOKEN_NUEVO } from './lib/sesionAdmin'
import { requireRole } from './middleware/requireRole.middleware'
import { RolUsuario } from '@prisma/client'
import { auditLogMiddleware } from './middleware/auditLog.middleware'
import { registrarKeepalive } from './lib/systemStatus'
import { prisma } from './lib/prisma'
import { ORIGENES_PERMITIDOS } from './lib/negocio'

// La API sin arrancar: index.ts la pone a escuchar y las pruebas la usan directamente.
export const app = express()
app.set('trust proxy', 1)

// crossOriginResourcePolicy en "cross-origin": por default helmet bloquea
// que otros orígenes (ej. el frontend en Netlify) carguen recursos servidos
// acá — pero las imágenes reales viven en Supabase Storage, no en este
// servidor, así que esto solo evita falsos bloqueos si algo se sirve local.
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}))

// Así un dominio nuevo no exige tocar el código (ver lib/negocio.ts).
app.use(cors({
    origin: ORIGENES_PERMITIDOS,
    credentials: true,
    // Sin esto el navegador no deja leer el token renovado (ver auth.middleware.ts).
    exposedHeaders: [CABECERA_TOKEN_NUEVO],
}));
app.use(express.json())

// Rutas públicas (sin auth)
app.get('/health', async (req, res) => {
    // Es lo que pega el monitor de keep-alive; dejar rastro para /admin/resumen.
    registrarKeepalive()

    // Comprueba también la base de datos (con tope de 5 s): un servidor que
    // responde pero sin BD no está sano, y el monitor debe enterarse.
    let db: 'ok' | 'error' = 'ok'
    try {
        await Promise.race([
            prisma.$queryRaw`SELECT 1`,
            new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('timeout de 5 s')), 5_000)),
        ])
    } catch (err) {
        db = 'error'
        console.error('[health] la base de datos no responde:', err)
    }

    res.status(db === 'ok' ? 200 : 503).json({
        status: db === 'ok' ? 'ok' : 'degraded',
        db,
        message: 'Servidor de pastelería funcionando',
        timestamp: new Date().toISOString()
    })
})
app.use('/auth', auditLogMiddleware, authRoutes)

// Rutas protegidas (con auth) — ADMIN, privadas, JWT con role: 'admin'
app.use('/clientes', authenticateToken, auditLogMiddleware, clientesRoutes)
app.use('/pedidos', authenticateToken, auditLogMiddleware, pedidosRoutes)
app.use('/productos', authenticateToken, auditLogMiddleware, productoRoutes)
app.use('/categorias', authenticateToken, auditLogMiddleware, categoriasRoutes)
app.use('/cuentas', authenticateToken, auditLogMiddleware, cuentasRoutes)
app.use('/fotos-lugar', authenticateToken, auditLogMiddleware, fotosLugarRoutes)
app.use('/usuarios-cliente', authenticateToken, auditLogMiddleware, usuariosClienteRoutes)

// Gestión de usuarios y roles — SYSTEM_ADMIN únicamente. auditLogMiddleware
// va antes de requireRole a propósito: así queda registrado también el
// intento de un ADMIN que no tiene permiso (el 403 se audita).
app.use('/admin', authenticateToken, auditLogMiddleware,
    requireRole(RolUsuario.SYSTEM_ADMIN), adminRoutes)

// Capa pública (catálogo + interacciones de clientes) — JWT con role: 'cliente',
// completamente separada de las rutas de admin de arriba (ver auth.cliente.middleware.ts)
app.use('/api/public', publicRoutes)

// Manejo de rutas no encontradas
app.use((req, res) => {
    res.status(404).json({ message: 'Ruta no encontrada' })
})

// Manejador global de errores: lo que se escape de un controlador (en Express 5
// también los async) termina acá en vez de colgar la petición o mostrar un stack.
// Los 4xx (ej. JSON mal formado) se devuelven como tales; lo demás es un 500 sin detalles.
const manejarErrores: ErrorRequestHandler = (err, req, res, next) => {
    if (res.headersSent) {
        next(err)
        return
    }
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : 500
    if (status === 500) console.error(`[error] ${req.method} ${req.originalUrl}`, err)
    res.status(status).json({ message: status === 500 ? 'Error interno del servidor' : 'Solicitud inválida' })
}
app.use(manejarErrores)
