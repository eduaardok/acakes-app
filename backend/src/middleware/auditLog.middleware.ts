import { Request, Response, NextFunction } from "express"
import { prisma } from "../lib/prisma"
import { registrarKeepalive } from "../lib/systemStatus"

/**
 * Registra lo que cambia algo (POST, PATCH, PUT, DELETE) y todo intento rechazado (401/403).
 * Las lecturas normales no se guardan: eran casi todas las filas y llenaban la base gratuita
 * sin aportar. Se escribe al terminar la respuesta, cuando ya se sabe el resultado.
 */
export const auditLogMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const esMonitoreo = req.headers["x-cron-source"] === "keepalive"
    if (esMonitoreo) {
        // Fuera del audit log a propósito (ruido), pero /admin/salud necesita
        // saber cuándo fue el último ping: queda en SystemStatus, no acá.
        registrarKeepalive()
        return next()
    }

    const ruta = req.originalUrl
    res.on("finish", () => {
        const esLectura = req.method === "GET" || req.method === "HEAD"
        const rechazado = res.statusCode === 401 || res.statusCode === 403
        if (esLectura && !rechazado) return

        prisma.auditLog.create({
            data: {
                ruta,
                metodo: req.method,
                ip: req.ip,
                userAgent: req.headers["user-agent"]?.slice(0, 300) ?? null,
                usuarioId: req.usuario?.usuarioId ?? null,
            }
        }).catch((err) => console.error("[auditLog] no se pudo registrar:", err))
    })

    next()
}
