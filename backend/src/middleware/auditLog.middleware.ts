import { Request, Response, NextFunction } from "express"
import { prisma } from "../lib/prisma"
import { registrarKeepalive } from "../lib/systemStatus"

export const auditLogMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const esMonitoreo = req.headers["x-cron-source"] === "keepalive"
    if (esMonitoreo) {
        // Fuera del audit log a propósito (ruido), pero /admin/salud necesita
        // saber cuándo fue el último ping: queda en SystemStatus, no acá.
        registrarKeepalive()
        return next()
    }

    prisma.auditLog.create({
        data: {
            ruta: req.originalUrl,
            metodo: req.method,
            ip: req.ip,
            userAgent: req.headers["user-agent"] ?? null,
            usuarioId: req.usuario?.usuarioId != null ? Number(req.usuario.usuarioId) : null,
        }
    }).catch(() => {})

    next()
}