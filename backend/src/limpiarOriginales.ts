// Borra de Storage las fotos de productos que ya no usa nadie: los originales sin procesar
// que dejó migrar-imagenes y cualquier archivo huérfano (producto borrado a medias, etc.).
//
// Uso (desde backend/, con el .env apuntando a la base y al Storage reales):
//   npm run limpiar-originales               -> simulacro: lista qué borraría y cuánto libera
//   npm run limpiar-originales -- --ejecutar -> borra de verdad (no se puede deshacer)
//
// Un archivo se conserva si la BD lo referencia (o es una variante -w400/-w800 de una referenciada).
// Solo toca la carpeta productos/ y solo archivos de más de 1 hora, para no pisar una subida en curso.
// Antes de ejecutar, confirma que el respaldo local (respaldo-imagenes/) existe.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { supabase } from './lib/supabaseStorage'

const BUCKET = 'productos-imagenes'
const CARPETA = 'productos'
const MIN_EDAD_MS = 60 * 60 * 1000

const prisma = new PrismaClient()
const ejecutar = process.argv.includes('--ejecutar')

function rutaDesdeUrl(url: string): string | null {
    const marcador = `/object/public/${BUCKET}/`
    const idx = url.indexOf(marcador)
    return idx === -1 ? null : decodeURIComponent(url.slice(idx + marcador.length))
}

async function main() {
    // 1) Rutas que la BD sí usa (con sus variantes)
    const imagenes = await prisma.productoImagen.findMany({ select: { url: true } })
    const usadas = new Set<string>()
    for (const { url } of imagenes) {
        const ruta = rutaDesdeUrl(url)
        if (!ruta) continue
        usadas.add(ruta)
        if (ruta.endsWith('-w1600.webp')) {
            usadas.add(ruta.replace('-w1600.webp', '-w800.webp'))
            usadas.add(ruta.replace('-w1600.webp', '-w400.webp'))
        }
    }

    // 2) Todo lo que hay en Storage en productos/
    type Archivo = { name: string; created_at?: string | null; metadata?: Record<string, unknown> | null }
    const archivos: Archivo[] = []
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.storage.from(BUCKET).list(CARPETA, { limit: 1000, offset })
        if (error) throw new Error(`No se pudo listar Storage: ${error.message}`)
        archivos.push(...data)
        if (data.length < 1000) break
    }

    // 3) Huérfanos: no referenciados y con más de 1 hora
    const ahora = Date.now()
    const huerfanos = archivos.filter((a) => {
        const antiguo = a.created_at ? ahora - new Date(a.created_at).getTime() > MIN_EDAD_MS : false
        return antiguo && !usadas.has(`${CARPETA}/${a.name}`)
    })
    const tamano = (a: Archivo) => Number(a.metadata?.size ?? 0)
    const bytes = huerfanos.reduce((s, a) => s + tamano(a), 0)

    console.log(`${archivos.length} archivos en Storage, ${usadas.size} usados por la BD, ${huerfanos.length} sin uso`)
    for (const a of huerfanos) {
        console.log(`  ${a.name}  ${(tamano(a) / 1024).toFixed(0)} KB`)
    }
    console.log(`Se liberarían ~${(bytes / 1048576).toFixed(1)} MB${ejecutar ? '' : ' (SIMULACRO: no se borra nada)'}`)

    if (!ejecutar) {
        console.log('Para borrar: npm run limpiar-originales -- --ejecutar')
        return
    }
    if (huerfanos.length === 0) return
    const rutas = huerfanos.map((a) => `${CARPETA}/${a.name}`)
    const { error } = await supabase.storage.from(BUCKET).remove(rutas)
    if (error) throw new Error(`No se pudo borrar: ${error.message}`)
    console.log(`Borrados ${rutas.length} archivos.`)
}

main()
    .catch((err) => {
        console.error(err)
        process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
