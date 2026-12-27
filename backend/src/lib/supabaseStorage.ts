import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import sharp from 'sharp'
import { crearVistaPrevia } from './vistaPrevia'

const BUCKET = 'productos-imagenes'

const supabaseUrl = process.env.SUPABASE_URL
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error('SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY son requeridos')
}

export const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

// Una imagen nueva se sube como varias versiones WebP con nombre fijo:
//   {base}-w1600.webp (la que se guarda en la BD), {base}-w800.webp y {base}-w400.webp.
// El frontend deriva el srcset del sufijo "-w1600.webp"; las fotos viejas (jpg/png
// sin sufijo) siguen funcionando tal cual, sin srcset.
const ANCHOS_PRODUCTO = [400, 800, 1600] as const
const ANCHOS_PEDIDO = [1600] as const
const ANCHO_PRINCIPAL = 1600
const CACHE_CONTROL = '31536000' // 1 año: los nombres son únicos, el contenido nunca cambia
const SUFIJO_PRINCIPAL = `-w${ANCHO_PRINCIPAL}.webp`
// Imagen para compartir en WhatsApp/Facebook (ver vistaPrevia.ts). Solo fotos de productos.
const SUFIJO_PREVIA = '-og.jpg'

/** El archivo no es una foto JPEG, PNG o WebP, aunque lo diga su nombre. */
export class ImagenInvalida extends Error {
    constructor() {
        super('Ese archivo no es una foto válida (JPEG, PNG o WebP)')
    }
}

sharp.cache(false)
sharp.concurrency(1) // Render free: 0.1 CPU / 512 MB, mejor una tarea a la vez

/** El tipo que declara el navegador se puede falsear: manda lo que sharp encuentra adentro. */
async function exigirFoto(buffer: Buffer): Promise<void> {
    const { format } = await sharp(buffer).metadata().catch(() => ({ format: undefined }))
    if (!format || !['jpeg', 'png', 'webp'].includes(format)) throw new ImagenInvalida()
}

/** Foto que no va a Storage: la reduce y le quita los metadatos (la ubicación GPS, por ejemplo). */
export async function prepararFotoPrivada(buffer: Buffer): Promise<Buffer> {
    await exigirFoto(buffer)
    return sharp(buffer, { failOn: 'none' })
        .rotate()
        .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer()
}

/**
 * Procesa la imagen (rota según EXIF, quita metadatos, WebP) y la sube al bucket público
 * `productos-imagenes` bajo `{carpeta}/{nombreUnico}-w{ancho}.webp`. Devuelve la URL pública
 * de la versión de 1600 px. El nombre único evita colisiones entre subidas concurrentes.
 */
export async function subirImagen(
    buffer: Buffer,
    _nombreOriginal: string,
    carpeta: 'productos' | 'pedidos'
): Promise<string> {
    const anchos = carpeta === 'productos' ? ANCHOS_PRODUCTO : ANCHOS_PEDIDO
    const base = `${carpeta}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}`
    const subidas: string[] = []

    await exigirFoto(buffer)

    try {
        const original = sharp(buffer, { failOn: 'none' }).rotate()
        for (const ancho of anchos) {
            const webp = await original
                .clone()
                .resize({ width: ancho, withoutEnlargement: true })
                .webp({ quality: 80 })
                .toBuffer()
            const ruta = `${base}-w${ancho}.webp`
            const { error } = await supabase.storage.from(BUCKET).upload(ruta, webp, {
                contentType: 'image/webp',
                cacheControl: CACHE_CONTROL,
                upsert: false,
            })
            if (error) {
                throw new Error(`No se pudo subir la imagen a Storage: ${error.message}`)
            }
            subidas.push(ruta)
        }
        if (carpeta === 'productos') subidas.push(await subirPrevia(base, buffer))
    } catch (err) {
        // No dejar versiones huérfanas si falló a mitad de camino
        if (subidas.length > 0) {
            await supabase.storage.from(BUCKET).remove(subidas).catch(() => undefined)
        }
        throw err
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(`${base}${SUFIJO_PRINCIPAL}`)
    return data.publicUrl
}

async function subirPrevia(base: string, foto: Buffer): Promise<string> {
    const ruta = `${base}${SUFIJO_PREVIA}`
    const { error } = await supabase.storage.from(BUCKET).upload(ruta, await crearVistaPrevia(foto), {
        contentType: 'image/jpeg',
        cacheControl: CACHE_CONTROL,
        upsert: true,
    })
    if (error) throw new Error(`No se pudo subir la vista previa a Storage: ${error.message}`)
    return ruta
}

/** URL de la imagen para compartir de una foto; null si la foto es de formato antiguo. */
export function urlVistaPrevia(url: string): string | null {
    return url.endsWith(SUFIJO_PRINCIPAL) ? url.replace(SUFIJO_PRINCIPAL, SUFIJO_PREVIA) : null
}

/** Crea la imagen para compartir de una foto que ya estaba subida. */
export async function subirVistaPrevia(url: string, foto: Buffer): Promise<void> {
    const ruta = rutaDesdeUrlPublica(url)
    if (!ruta?.endsWith(SUFIJO_PRINCIPAL)) throw new Error('la foto no tiene el formato actual')
    await subirPrevia(ruta.slice(0, -SUFIJO_PRINCIPAL.length), foto)
}

/** Sube (o reemplaza) un archivo JSON público en el bucket. `cacheControl` en segundos. */
export async function subirJsonPublico(ruta: string, contenido: string, cacheControl: number): Promise<string> {
    const { error } = await supabase.storage.from(BUCKET).upload(ruta, Buffer.from(contenido, 'utf8'), {
        contentType: 'application/json',
        cacheControl: String(cacheControl),
        upsert: true,
    })
    if (error) {
        throw new Error(`No se pudo subir ${ruta} a Storage: ${error.message}`)
    }
    return supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl
}

/** Borra un archivo del bucket (y sus versiones, si es una imagen procesada) a partir de su URL pública. */
export async function eliminarImagen(url: string): Promise<void> {
    const rutaArchivo = rutaDesdeUrlPublica(url)
    if (!rutaArchivo) return

    const rutas = rutaArchivo.endsWith(SUFIJO_PRINCIPAL)
        ? [
              ...ANCHOS_PRODUCTO.map((ancho) => rutaArchivo.replace(SUFIJO_PRINCIPAL, `-w${ancho}.webp`)),
              rutaArchivo.replace(SUFIJO_PRINCIPAL, SUFIJO_PREVIA),
          ]
        : [rutaArchivo]

    // remove() ignora las rutas que no existen (p. ej. pedidos solo tiene la de 1600)
    const { error } = await supabase.storage.from(BUCKET).remove(rutas)
    if (error) {
        throw new Error(`No se pudo eliminar la imagen de Storage: ${error.message}`)
    }
}

/**
 * Limpia archivos de filas que ya se borraron de la base. Va después de borrar la fila: si
 * falla queda un archivo suelto (inofensivo), y no una foto rota a la vista.
 */
export async function limpiarImagenes(urls: string[]): Promise<void> {
    const resultados = await Promise.allSettled(urls.map(eliminarImagen))
    for (const r of resultados) {
        if (r.status === 'rejected') console.error('[storage] archivo sin borrar:', r.reason)
    }
}

function rutaDesdeUrlPublica(url: string): string | null {
    const marcador = `/object/public/${BUCKET}/`
    const idx = url.indexOf(marcador)
    if (idx === -1) return null
    return decodeURIComponent(url.slice(idx + marcador.length))
}
