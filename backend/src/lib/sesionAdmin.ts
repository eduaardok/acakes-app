import jwt from 'jsonwebtoken'
import type { RolUsuario } from '@prisma/client'
import { prisma } from './prisma'
import { TtlCache } from './ttlCache'

export const MIN_PASSWORD_ADMIN = 10

interface SesionVigente {
    role: RolUsuario
    tokenVersion: number
}

// El token solo dice quién es; si sigue siendo válido y con qué rol lo dice la base. Se
// recuerda un minuto para no consultarla en cada petición, y se olvida al instante cuando
// cambian la contraseña, el rol o la cuenta (hay un solo proceso en Render).
const sesiones = new TtlCache<SesionVigente>(60_000)

export function firmarTokenAdmin(u: { id: number; email: string; role: RolUsuario; tokenVersion: number }): string {
    return jwt.sign(
        { usuarioId: u.id, email: u.email, role: u.role, v: u.tokenVersion },
        process.env.JWT_SECRET as string,
        { expiresIn: '7d' }
    )
}

export async function buscarSesion(usuarioId: number): Promise<SesionVigente | null> {
    const clave = String(usuarioId)
    const guardada = sesiones.get(clave)
    if (guardada) return guardada
    const usuario = await prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { role: true, tokenVersion: true },
    })
    if (usuario) sesiones.set(clave, usuario)
    return usuario
}

export function olvidarSesion(usuarioId: number): void {
    sesiones.delete(String(usuarioId))
}

const PRECISION_ACCESO_MS = 60 * 60_000
const ultimoRegistrado = new Map<number, number>()

/** Anota que el usuario usó el panel, como mucho una vez por hora. No frena la petición. */
export function registrarAcceso(usuarioId: number): void {
    const ahora = Date.now()
    if (ahora - (ultimoRegistrado.get(usuarioId) ?? 0) < PRECISION_ACCESO_MS) return
    ultimoRegistrado.set(usuarioId, ahora)
    prisma.usuario
        .updateMany({ where: { id: usuarioId }, data: { ultimoAcceso: new Date(ahora) } })
        .catch((err) => {
            ultimoRegistrado.delete(usuarioId)
            console.error('[sesionAdmin] no se pudo anotar el acceso:', err)
        })
}
