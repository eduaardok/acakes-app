import { getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js'
import { NEGOCIO_PAIS } from './negocio'

const PREFIJO = `+${getCountryCallingCode(NEGOCIO_PAIS)}`

/**
 * Deja un teléfono en formato internacional único (E.164, "+593991234567"), que es como
 * se guarda. Sin "+" se asume el país del negocio (en Ecuador: 0991234567, 991234567, 593991234567); con "+" o
 * "00" se detecta el país. Un número de otro país sin "+" también se acepta si, leído con
 * su código, es válido (573001234567). null si no es un teléfono válido.
 * Misma regla que frontend/src/lib/telefono.ts.
 */
export function normalizarTelefono(crudo: unknown): string | null {
    if (typeof crudo !== 'string') return null
    const texto = crudo.trim()
    if (!texto) return null

    const local = parsePhoneNumberFromString(texto, NEGOCIO_PAIS)
    if (local?.isValid()) return local.number

    const digitos = texto.replace(/\D/g, '')
    if (!texto.startsWith('+') && !digitos.startsWith('0') && digitos.length >= 10) {
        const conCodigo = parsePhoneNumberFromString(`+${digitos}`)
        if (conCodigo?.isValid()) return conCodigo.number
    }
    return null
}

/**
 * Formas en que el mismo número pudo guardarse antes de normalizar. Evita duplicar a un
 * cliente mientras no se haya corrido `npm run normalizar-telefonos`.
 */
export function variantesTelefono(e164: string): string[] {
    const variantes = [e164, e164.slice(1)]
    if (e164.startsWith(PREFIJO)) {
        const local = e164.slice(PREFIJO.length)
        variantes.push(`0${local}`, local)
    }
    return variantes
}

/**
 * Texto a buscar dentro del teléfono guardado: quita espacios, guiones y el 0 inicial, para
 * que "099 123" encuentre "+59399123…". null si la búsqueda no parece un número.
 */
export function busquedaTelefono(q: string): string | null {
    if (!/^[\d\s()+.-]+$/.test(q)) return null
    return q.replace(/\D/g, '').replace(/^0+/, '') || null
}
