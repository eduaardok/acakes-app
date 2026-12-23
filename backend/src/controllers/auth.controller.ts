import { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { firmarTokenAdmin, MIN_PASSWORD_ADMIN, olvidarSesion } from "../lib/sesionAdmin";
import { prisma } from "../lib/prisma";

const HASH_SIN_USUARIO = bcrypt.hashSync(randomUUID(), 10);

export const getMe = async (req: Request, res: Response) => {
    const usuarioId = Number(req.usuario?.usuarioId);
    if (!usuarioId) {
        return res.status(401).json({ error: "No autorizado" });
    }

    const usuario = await prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { id: true, email: true, creadoEn: true },
    });

    if (!usuario) {
        return res.status(404).json({ error: "Usuario no encontrado" });
    }

    return res.json(usuario);
};

export const updateMe = async (req: Request, res: Response) => {
    const usuarioId = Number(req.usuario?.usuarioId);
    if (!usuarioId) {
        return res.status(401).json({ error: "No autorizado" });
    }

    const { nombreUsuario, passwordNueva, passwordActual } = req.body as {
        nombreUsuario?: string;
        passwordNueva?: string;
        passwordActual?: string;
    };

    const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario) {
        return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const nuevoNombre =
        typeof nombreUsuario === "string" ? nombreUsuario.trim() : usuario.email;
    const quiereCambiarNombre = nuevoNombre !== usuario.email;
    const pwdNueva =
        typeof passwordNueva === "string" ? passwordNueva : "";
    const quiereCambiarPassword = pwdNueva.length > 0;

    if (!quiereCambiarNombre && !quiereCambiarPassword) {
        return res.status(400).json({ error: "No hay cambios para guardar" });
    }

    if (!passwordActual || typeof passwordActual !== "string") {
        return res.status(400).json({
            error: "Debes ingresar tu contraseña actual para guardar cambios",
        });
    }

    const passwordOk = await bcrypt.compare(passwordActual, usuario.passwordHash);
    if (!passwordOk) {
        return res.status(401).json({ error: "Contraseña actual incorrecta" });
    }

    if (quiereCambiarPassword && pwdNueva.length < MIN_PASSWORD_ADMIN) {
        return res.status(400).json({
            error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_ADMIN} caracteres`,
        });
    }

    if (quiereCambiarNombre) {
        if (!nuevoNombre) {
            return res.status(400).json({ error: "El nombre de usuario no puede estar vacío" });
        }
        const enUso = await prisma.usuario.findFirst({
            where: { email: nuevoNombre, NOT: { id: usuarioId } },
        });
        if (enUso) {
            return res.status(400).json({ error: "Ese nombre de usuario ya está en uso" });
        }
    }

    const data: { email?: string; passwordHash?: string; tokenVersion?: { increment: number } } = {};
    if (quiereCambiarNombre) data.email = nuevoNombre;
    if (quiereCambiarPassword) {
        data.passwordHash = await bcrypt.hash(pwdNueva, 10);
        // Cierra las sesiones abiertas en otros equipos.
        data.tokenVersion = { increment: 1 };
    }

    const actualizado = await prisma.usuario.update({
        where: { id: usuarioId },
        data,
        select: { id: true, email: true, creadoEn: true, role: true, tokenVersion: true },
    });
    olvidarSesion(usuarioId);

    // Token nuevo para que quien hizo el cambio siga dentro.
    const { id, email, creadoEn } = actualizado;
    return res.json({ token: firmarTokenAdmin(actualizado), usuario: { id, email, creadoEn } });
};

export const login = async (req: Request, res: Response) => {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
        return res.status(400).json({ error: "Email y contraseña requeridos" });
    }

    const usuario = await prisma.usuario.findUnique({ where: { email } });
    // Para la auditoría: a qué cuenta iba el intento, haya acertado o no.
    if (usuario) res.locals.usuarioId = usuario.id;

    // Sin cuenta se compara igual contra un hash cualquiera: si no, responder más rápido
    // revelaría qué usuarios existen.
    const passwordValida = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_SIN_USUARIO);

    if (!usuario || !passwordValida) {
        return res.status(401).json({ error: "Credenciales incorrectas" });
    }

    return res.json({ token: firmarTokenAdmin(usuario) });
};
