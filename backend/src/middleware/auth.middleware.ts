import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { RolUsuario } from "@prisma/client";
import { buscarSesion, CABECERA_TOKEN_NUEVO, firmarTokenAdmin, registrarAcceso, tocaRenovar } from "../lib/sesionAdmin";

export interface TokenPayload {
    usuarioId: number;
    email: string;
    role: RolUsuario;
}

// Extendemos Request para poder acceder a req.usuario en los controllers
declare global {
    namespace Express {
        interface Request {
            usuario?: TokenPayload;
        }
    }
}

export const authenticateToken = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const token = req.headers["authorization"]?.split(" ")[1]; // Esperamos: "Bearer <token>"
    if (!token) {
        return res.status(401).json({ error: "Token requerido" });
    }

    let payload: { usuarioId?: unknown; email?: unknown; role?: unknown; v?: unknown; iat?: unknown };
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET as string) as typeof payload;
    } catch {
        return res.status(401).json({ error: "Token inválido o expirado" });
    }

    // No basta con firma válida: un JWT de cliente firmado con el mismo secreto no debe
    // poder acceder a rutas de admin (sus ids son de otra tabla).
    if (payload.role === "cliente") {
        return res.status(403).json({ error: "No autorizado para este recurso" });
    }

    const usuarioId = Number(payload.usuarioId);
    const sesion = Number.isInteger(usuarioId) ? await buscarSesion(usuarioId) : null;
    // Los tokens anteriores a tokenVersion no traen `v`: valen como versión 0, así que
    // este cambio no cierra las sesiones abiertas.
    if (!sesion || sesion.tokenVersion !== (payload.v ?? 0)) {
        return res.status(401).json({ error: "Tu sesión se cerró. Vuelve a ingresar" });
    }

    req.usuario = { usuarioId, email: String(payload.email ?? ""), role: sesion.role };
    registrarAcceso(usuarioId);
    if (tocaRenovar(payload.iat)) {
        res.setHeader(CABECERA_TOKEN_NUEVO, firmarTokenAdmin({ id: usuarioId, email: req.usuario.email, ...sesion }));
    }
    next();
};
