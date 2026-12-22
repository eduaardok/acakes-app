import sharp from 'sharp'

// Medida que WhatsApp y Facebook muestran como tarjeta grande.
const ANCHO = 1200
const ALTO = 630

/**
 * Imagen para compartir: la foto completa centrada sobre una copia borrosa de sí misma.
 * Las fotos de pasteles son verticales y la tarjeta es horizontal: recortarlas cortaría el
 * pastel. JPEG porque no todas las apps muestran WebP en la vista previa.
 */
export async function crearVistaPrevia(foto: Buffer): Promise<Buffer> {
    const original = sharp(foto, { failOn: 'none' }).rotate()
    const frente = await original.clone().resize({ width: ANCHO, height: ALTO, fit: 'inside' }).toBuffer()
    return original
        .clone()
        .resize({ width: ANCHO, height: ALTO, fit: 'cover' })
        .blur(30)
        .modulate({ brightness: 0.85 })
        .composite([{ input: frente, gravity: 'centre' }])
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer()
}
