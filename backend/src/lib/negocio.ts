// Datos del negocio, desde variables de entorno (ver backend/.env.example). Se leen una vez al arrancar.
import { isSupportedCountry, type CountryCode } from 'libphonenumber-js'

const leer = (nombre: string, porDefecto: string): string => process.env[nombre]?.trim() || porDefecto

export const NEGOCIO_NOMBRE = leer('NEGOCIO_NOMBRE', 'Mi Pastelería')
export const NEGOCIO_ZONA_HORARIA = leer('NEGOCIO_ZONA_HORARIA', 'America/Guayaquil')

const pais = leer('NEGOCIO_PAIS', 'EC').toUpperCase()
if (!isSupportedCountry(pais)) throw new Error(`NEGOCIO_PAIS inválido: "${pais}". Usa dos letras, como EC o CO.`)
export const NEGOCIO_PAIS: CountryCode = pais
export const LOCALE = `es-${pais}`

try {
    new Intl.DateTimeFormat('es', { timeZone: NEGOCIO_ZONA_HORARIA })
} catch {
    throw new Error(`NEGOCIO_ZONA_HORARIA inválida: "${NEGOCIO_ZONA_HORARIA}". Ejemplo: America/Guayaquil.`)
}

const listaDe = (v: string | undefined) => (v ?? '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)

/** Dirección pública del sitio, sin barra final. */
export const FRONTEND_URL = listaDe(process.env.FRONTEND_URL)[0] ?? 'http://localhost:5173'

/** Sitios que pueden usar la API: CORS_ORIGINS o, si falta, FRONTEND_URL y los de desarrollo. */
export const ORIGENES_PERMITIDOS = listaDe(process.env.CORS_ORIGINS).length > 0
    ? listaDe(process.env.CORS_ORIGINS)
    : [...new Set([FRONTEND_URL, 'http://localhost:5173', 'http://localhost:3000'])]
