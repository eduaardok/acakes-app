// Migra las fotos de productos existentes (jpg/png sin procesar) al formato nuevo:
// WebP en 3 anchos + caché de 1 año. Ver subirImagen() en lib/supabaseStorage.ts.
//
// Uso (desde backend/, con el .env apuntando a la base y al Storage que quieras migrar):
//   npm run migrar-imagenes                       -> simulacro: solo lista qué haría
//   npm run migrar-imagenes -- --ejecutar         -> respalda, convierte y actualiza la BD
//   npm run migrar-imagenes -- --ejecutar --limite=3          -> solo las 3 primeras (prueba)
//   npm run migrar-imagenes -- --ejecutar --borrar-originales -> además borra el archivo viejo
//
// Es seguro repetirlo: las fotos ya migradas (URL terminada en -w1600.webp) se saltan.
// Cada foto se respalda en ./respaldo-imagenes/ antes de tocar nada.
import 'dotenv/config'
import fs from 'fs/promises'
import path from 'path'
import { PrismaClient } from '@prisma/client'
import { subirImagen, eliminarImagen } from './lib/supabaseStorage'

const prisma = new PrismaClient()
const DIR_RESPALDO = path.resolve('respaldo-imagenes')

const args = process.argv.slice(2)
const ejecutar = args.includes('--ejecutar')
const borrarOriginales = args.includes('--borrar-originales')
const limite = Number(args.find((a) => a.startsWith('--limite='))?.split('=')[1]) || Infinity

async function main() {
    const todas = await prisma.productoImagen.findMany({ orderBy: { id: 'asc' } })
    const pendientes = todas.filter((img) => !img.url.endsWith('-w1600.webp')).slice(0, limite)

    console.log(
        `${todas.length} fotos de productos, ${pendientes.length} por migrar${ejecutar ? '' : ' (SIMULACRO: no se cambia nada)'}`
    )
    if (ejecutar) await fs.mkdir(DIR_RESPALDO, { recursive: true })

    let ok = 0
    let fallidas = 0
    for (const img of pendientes) {
        try {
            const res = await fetch(img.url)
            if (!res.ok) throw new Error(`descarga HTTP ${res.status}`)
            const original = Buffer.from(await res.arrayBuffer())
            console.log(`#${img.id} producto ${img.productoId}: ${(original.length / 1024).toFixed(0)} KB  ${img.url}`)
            if (!ejecutar) continue

            await fs.writeFile(path.join(DIR_RESPALDO, `${img.id}-${path.basename(new URL(img.url).pathname)}`), original)
            const nuevaUrl = await subirImagen(original, img.url, 'productos')
            await prisma.productoImagen.update({ where: { id: img.id }, data: { url: nuevaUrl } })
            if (borrarOriginales) await eliminarImagen(img.url)
            ok++
            console.log(`   -> ${nuevaUrl}`)
        } catch (err) {
            fallidas++
            console.error(`   ERROR #${img.id}:`, err instanceof Error ? err.message : err)
        }
    }

    if (ejecutar) {
        console.log(`Listo: ${ok} migradas, ${fallidas} con error. Respaldo en ${DIR_RESPALDO}`)
        console.log('Las páginas públicas pueden tardar hasta 90 s en mostrar las URLs nuevas (caché del backend).')
    } else {
        console.log('Para aplicar: npm run migrar-imagenes -- --ejecutar')
    }
}

main()
    .catch((err) => {
        console.error(err)
        process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
