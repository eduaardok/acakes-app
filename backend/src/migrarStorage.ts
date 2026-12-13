// Copia los archivos del bucket "productos-imagenes" del proyecto Supabase actual (origen)
// al proyecto nuevo (destino), conservando ruta, tipo y cache-control. No modifica el origen.
//
// Variables (en backend/.env):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY                       -> origen (las que ya tienes)
//   DESTINO_SUPABASE_URL, DESTINO_SUPABASE_SERVICE_ROLE_KEY       -> destino
//
// Uso (desde backend/):
//   npm run migrar-storage                -> simulacro: lista qué copiaría y cuánto pesa
//   npm run migrar-storage -- --ejecutar  -> copia de verdad
//
// Es seguro repetirlo: solo copia lo que falta en el destino (o tiene otro tamaño), así que sirve
// también para la copia final antes del cambio. No copia catalogo/catalogo.json: el backend lo
// regenera solo al arrancar contra el proyecto nuevo.
// Requiere que el bucket público "productos-imagenes" ya exista en el destino.
import 'dotenv/config'
import { createClient, SupabaseClient } from '@supabase/supabase-js'

const BUCKET = 'productos-imagenes'
const EXCLUIR_PREFIJO = 'catalogo/'
const PARALELO = 3
const ejecutar = process.argv.includes('--ejecutar')

const urlOrigen = process.env.SUPABASE_URL
const llaveOrigen = process.env.SUPABASE_SERVICE_ROLE_KEY
const urlDestino = process.env.DESTINO_SUPABASE_URL
const llaveDestino = process.env.DESTINO_SUPABASE_SERVICE_ROLE_KEY

if (!urlOrigen || !llaveOrigen || !urlDestino || !llaveDestino) {
    console.error('Faltan variables SUPABASE_* y/o DESTINO_SUPABASE_* en backend/.env')
    process.exit(1)
}
if (urlOrigen === urlDestino) {
    console.error('El destino es igual al origen. Revisa DESTINO_SUPABASE_URL en backend/.env')
    process.exit(1)
}

const origen = createClient(urlOrigen, llaveOrigen)
const destino = createClient(urlDestino, llaveDestino)

type Entrada = { name: string; id?: string | null; metadata?: Record<string, unknown> | null }
type Archivo = { ruta: string; bytes: number; tipo: string; cache: string }

async function listar(cliente: SupabaseClient, prefijo = ''): Promise<Archivo[]> {
    const res: Archivo[] = []
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await cliente.storage.from(BUCKET).list(prefijo, { limit: 1000, offset })
        if (error) throw new Error(`No se pudo listar "${prefijo || '/'}" (¿existe el bucket ${BUCKET}?): ${error.message}`)
        const entradas = data as unknown as Entrada[]
        for (const e of entradas) {
            const ruta = prefijo ? `${prefijo}/${e.name}` : e.name
            if (e.id === null || e.id === undefined) {
                res.push(...(await listar(cliente, ruta))) // carpeta
            } else {
                const cc = String(e.metadata?.cacheControl ?? '')
                res.push({
                    ruta,
                    bytes: Number(e.metadata?.size ?? 0),
                    tipo: String(e.metadata?.mimetype ?? 'application/octet-stream'),
                    cache: cc.match(/max-age=(\d+)/)?.[1] ?? '3600',
                })
            }
        }
        if (entradas.length < 1000) break
    }
    return res
}

async function copiar(a: Archivo): Promise<void> {
    const { data, error } = await origen.storage.from(BUCKET).download(a.ruta)
    if (error || !data) throw new Error(`descarga: ${error?.message ?? 'sin datos'}`)
    const buffer = Buffer.from(await data.arrayBuffer())
    const { error: e2 } = await destino.storage.from(BUCKET).upload(a.ruta, buffer, {
        contentType: a.tipo,
        cacheControl: a.cache,
        upsert: true,
    })
    if (e2) throw new Error(`subida: ${e2.message}`)
}

async function main() {
    console.log(`Origen: ${new URL(urlOrigen!).host}`)
    console.log(`Destino: ${new URL(urlDestino!).host}${ejecutar ? '' : '   (SIMULACRO: no se copia nada)'}\n`)

    const enOrigen = (await listar(origen)).filter((a) => !a.ruta.startsWith(EXCLUIR_PREFIJO))
    const enDestino = new Map((await listar(destino)).map((a) => [a.ruta, a.bytes]))
    const faltan = enOrigen.filter((a) => enDestino.get(a.ruta) !== a.bytes)
    const mb = faltan.reduce((s, a) => s + a.bytes, 0) / 1048576

    console.log(`${enOrigen.length} archivos en origen, ${enOrigen.length - faltan.length} ya están en el destino, ${faltan.length} por copiar (~${mb.toFixed(1)} MB)`)
    if (!ejecutar) {
        for (const a of faltan.slice(0, 10)) console.log(`  ${a.ruta}  ${(a.bytes / 1024).toFixed(0)} KB`)
        if (faltan.length > 10) console.log(`  ... y ${faltan.length - 10} más`)
        console.log('\nPara copiar: npm run migrar-storage -- --ejecutar')
        return
    }

    let ok = 0
    const fallidos: string[] = []
    const cola = [...faltan]
    await Promise.all(
        Array.from({ length: PARALELO }, async () => {
            for (let a = cola.shift(); a; a = cola.shift()) {
                try {
                    await copiar(a)
                    ok++
                    if (ok % 10 === 0) console.log(`  ${ok}/${faltan.length}`)
                } catch (err) {
                    fallidos.push(a.ruta)
                    console.error(`  ERROR ${a.ruta}: ${err instanceof Error ? err.message : err}`)
                }
            }
        })
    )

    const finalDestino = new Map((await listar(destino)).map((a) => [a.ruta, a.bytes]))
    const sinCopia = enOrigen.filter((a) => finalDestino.get(a.ruta) !== a.bytes)
    console.log(`\nCopiados ${ok}, con error ${fallidos.length}. Faltan en destino: ${sinCopia.length}.`)
    if (sinCopia.length > 0) {
        process.exitCode = 1
        console.log('Repite el comando: solo copia lo que falta.')
    } else {
        console.log('Listo: el destino tiene todos los archivos del origen (mismo nombre y tamaño).')
    }
}

main().catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
})
