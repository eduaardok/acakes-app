import { isIP } from 'node:net'
import type { Request } from 'express'
import { ipKeyGenerator } from 'express-rate-limit'

/**
 * IP de quien hace la petición.
 *
 * En Render hay dos intermediarios (Cloudflare y su balanceador) y cada uno agrega su dirección
 * al final de X-Forwarded-For: con `trust proxy` en 1, req.ip era siempre una interna (10.x),
 * compartida por todos. Cloudflare pone la real en CF-Connecting-IP y no deja que el visitante
 * la falsee, cosa que sí puede hacer con X-Forwarded-For.
 *
 * Solo se cree en ese encabezado dentro de Render (define RENDER=true): en otro servidor, sin
 * Cloudflare delante, cualquiera podría escribirlo.
 */
export function ipCliente(req: Request): string | undefined {
    const deCloudflare = process.env.RENDER ? req.header('CF-Connecting-IP')?.trim() : undefined
    return deCloudflare && isIP(deCloudflare) ? deCloudflare : req.ip
}

/** Clave para los límites de intentos. En IPv6 agrupa por red: un equipo cambia de dirección a gusto. */
export const claveLimite = (req: Request): string => ipKeyGenerator(ipCliente(req) ?? '')
