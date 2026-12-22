// Crea la imagen para compartir (-og.jpg) de las fotos subidas antes de que existiera.
//   npm run generar-previas                 → simulacro: solo cuenta las que faltan
//   npm run generar-previas -- --ejecutar   → las crea y las sube
// Es seguro repetirlo: las que ya existen se saltan.
import 'dotenv/config'
import { prisma } from './lib/prisma'
import { subirVistaPrevia, urlVistaPrevia } from './lib/supabaseStorage'

const EJECUTAR = process.argv.includes('--ejecutar')

async function main() {
    const imagenes = await prisma.productoImagen.findMany({ orderBy: { id: 'asc' } })
    let faltan = 0
    let creadas = 0
    let errores = 0
    for (const img of imagenes) {
        const previa = urlVistaPrevia(img.url)
        if (!previa) {
            console.log(`  #${img.id}: formato antiguo, se salta (corre antes migrar-imagenes)`)
            continue
        }
        if ((await fetch(previa, { method: 'HEAD' })).ok) continue
        faltan++
        if (!EJECUTAR) continue
        try {
            const res = await fetch(img.url)
            if (!res.ok) throw new Error(`descarga HTTP ${res.status}`)
            await subirVistaPrevia(img.url, Buffer.from(await res.arrayBuffer()))
            creadas++
            console.log(`  #${img.id} producto ${img.productoId}: lista`)
        } catch (err) {
            errores++
            console.error(`  #${img.id}: ERROR`, err instanceof Error ? err.message : err)
        }
    }
    console.log(`${imagenes.length} fotos · ${faltan} sin vista previa`)
    if (EJECUTAR) console.log(`Listo: ${creadas} creadas, ${errores} con error.`)
    else console.log('Simulacro. Para crearlas: npm run generar-previas -- --ejecutar')
}

main()
    .catch((err) => {
        console.error(err)
        process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
