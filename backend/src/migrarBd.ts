// Copia TODA la base de datos actual (origen) a la base nueva de Supabase (destino).
// No modifica el origen: solo lo lee.
//
// Variables (en backend/.env):
//   DATABASE_URL, SUPABASE_URL                      -> origen (las que ya tienes)
//   DESTINO_DATABASE_URL, DESTINO_DIRECT_URL        -> destino (cadena "Session pooler", puerto 5432)
//   DESTINO_SUPABASE_URL                            -> https://xxxx.supabase.co del proyecto nuevo
//
// Uso (desde backend/):
//   npm run migrar-bd                       -> simulacro: cuenta filas de origen y revisa el destino, no cambia nada
//   npm run migrar-bd -- --ejecutar         -> crea el esquema en el destino (prisma migrate deploy) y copia todo
//   npm run migrar-bd -- --ejecutar --reiniciar  -> vacía el destino primero (para repetir la copia final antes del cambio)
//
// Conserva los ids originales, reajusta los contadores autoincrementales y cambia el host de las
// URLs de imágenes (ProductoImagen, PedidoImagen) del proyecto viejo al nuevo.
// Sin --reiniciar se niega a copiar si el destino ya tiene filas, para no mezclar datos.
import 'dotenv/config'
import { execSync } from 'child_process'
import { PrismaClient } from '@prisma/client'

const args = process.argv.slice(2)
const ejecutar = args.includes('--ejecutar')
const reiniciar = args.includes('--reiniciar')
const LOTE = 500

const urlDestino = process.env.DESTINO_DATABASE_URL
const directDestino = process.env.DESTINO_DIRECT_URL || urlDestino
const supabaseOrigen = process.env.SUPABASE_URL
const supabaseDestino = process.env.DESTINO_SUPABASE_URL

if (!urlDestino || !supabaseOrigen || !supabaseDestino) {
    console.error('Faltan variables: DESTINO_DATABASE_URL, DESTINO_SUPABASE_URL y SUPABASE_URL en backend/.env')
    process.exit(1)
}
if (urlDestino === process.env.DATABASE_URL || supabaseDestino === supabaseOrigen) {
    console.error('El destino es igual al origen. Revisa las variables DESTINO_* en backend/.env')
    process.exit(1)
}

// Orden: los "padres" antes que los "hijos" por las claves foráneas.
// pk "id" = autoincremental (se pagina y se reajusta su contador); null = clave compuesta/texto.
const TABLAS: { modelo: string; tabla: string; autoincremental: boolean }[] = [
    { modelo: 'usuario', tabla: 'Usuario', autoincremental: true },
    { modelo: 'cliente', tabla: 'Cliente', autoincremental: true },
    { modelo: 'producto', tabla: 'Producto', autoincremental: true },
    { modelo: 'tematica', tabla: 'Tematica', autoincremental: false },
    { modelo: 'ocasion', tabla: 'Ocasion', autoincremental: false },
    { modelo: 'usuarioCliente', tabla: 'UsuarioCliente', autoincremental: true },
    { modelo: 'pedido', tabla: 'Pedido', autoincremental: true },
    { modelo: 'cuentaCobro', tabla: 'CuentaCobro', autoincremental: true },
    { modelo: 'pago', tabla: 'Pago', autoincremental: true },
    { modelo: 'pedidoItem', tabla: 'PedidoItem', autoincremental: true },
    { modelo: 'pedidoImagen', tabla: 'PedidoImagen', autoincremental: true },
    { modelo: 'observacion', tabla: 'Observacion', autoincremental: true },
    { modelo: 'passwordResetToken', tabla: 'PasswordResetToken', autoincremental: true },
    { modelo: 'productoTematica', tabla: 'ProductoTematica', autoincremental: false },
    { modelo: 'productoOcasion', tabla: 'ProductoOcasion', autoincremental: false },
    { modelo: 'productoImagen', tabla: 'ProductoImagen', autoincremental: true },
    { modelo: 'resena', tabla: 'Resena', autoincremental: true },
    { modelo: 'likeProducto', tabla: 'LikeProducto', autoincremental: false },
    { modelo: 'likeResena', tabla: 'LikeResena', autoincremental: false },
    { modelo: 'favorito', tabla: 'Favorito', autoincremental: false },
    { modelo: 'fechaEspecial', tabla: 'FechaEspecial', autoincremental: true },
    { modelo: 'fotoLugar', tabla: 'FotoLugar', autoincremental: true },
    { modelo: 'systemStatus', tabla: 'SystemStatus', autoincremental: false },
    { modelo: 'auditLog', tabla: 'AuditLog', autoincremental: true },
]

type Delegado = {
    count(): Promise<number>
    findMany(args?: object): Promise<Record<string, unknown>[]>
    createMany(args: object): Promise<unknown>
}

const origen = new PrismaClient()
const destino = new PrismaClient({ datasources: { db: { url: urlDestino } } })
const del = (c: PrismaClient, modelo: string) => (c as unknown as Record<string, Delegado>)[modelo]

async function contar(c: PrismaClient): Promise<Record<string, number>> {
    const r: Record<string, number> = {}
    for (const t of TABLAS) r[t.tabla] = await del(c, t.modelo).count()
    return r
}

// Columnas que calcula la base: insertarlas es un error.
const sinGeneradas = (filas: Record<string, unknown>[]) => filas.map(({ nombreBusqueda: _, ...fila }) => fila)

async function copiarTabla(t: (typeof TABLAS)[number]): Promise<number> {
    const o = del(origen, t.modelo)
    const d = del(destino, t.modelo)
    let total = 0
    if (!t.autoincremental) {
        const filas = await o.findMany()
        for (let i = 0; i < filas.length; i += LOTE) {
            await d.createMany({ data: filas.slice(i, i + LOTE) })
        }
        return filas.length
    }
    let cursor: number | undefined
    for (;;) {
        const filas = await o.findMany({
            orderBy: { id: 'asc' },
            take: LOTE,
            ...(cursor !== undefined ? { cursor: { id: cursor }, skip: 1 } : {}),
        })
        if (filas.length === 0) break
        await d.createMany({ data: sinGeneradas(filas) })
        total += filas.length
        cursor = filas[filas.length - 1].id as number
        if (filas.length < LOTE) break
    }
    return total
}

async function main() {
    console.log(`Origen: ${new URL(supabaseOrigen!).host}`)
    console.log(`Destino: ${new URL(supabaseDestino!).host}${ejecutar ? '' : '   (SIMULACRO: no se cambia nada)'}\n`)

    const cuentaOrigen = await contar(origen)
    let cuentaDestino: Record<string, number> | null = null
    try {
        cuentaDestino = await contar(destino)
    } catch {
        cuentaDestino = null // esquema aún no creado
    }

    console.log('Tabla'.padEnd(22), 'origen'.padStart(8), 'destino'.padStart(8))
    for (const t of TABLAS) {
        console.log(t.tabla.padEnd(22), String(cuentaOrigen[t.tabla]).padStart(8), String(cuentaDestino?.[t.tabla] ?? '-').padStart(8))
    }
    console.log(cuentaDestino ? '' : '\nEl destino aún no tiene el esquema (se creará con --ejecutar).')

    if (!ejecutar) {
        console.log('\nPara aplicar: npm run migrar-bd -- --ejecutar')
        return
    }

    // 1) Esquema en el destino: mismas migraciones que usa Render en cada build.
    console.log('\n1) Creando esquema en el destino (prisma migrate deploy)...')
    execSync('npx prisma migrate deploy', {
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: directDestino, DIRECT_URL: directDestino },
    })

    // 2) El destino debe estar vacío (o se vacía con --reiniciar).
    const antes = await contar(destino)
    const conDatos = TABLAS.filter((t) => antes[t.tabla] > 0)
    if (conDatos.length > 0) {
        if (!reiniciar) {
            throw new Error(
                `El destino ya tiene filas (${conDatos.map((t) => t.tabla).join(', ')}). ` +
                    'Si quieres repetir la copia desde cero, usa --reiniciar.'
            )
        }
        console.log('\n2) --reiniciar: vaciando el destino...')
        const lista = TABLAS.map((t) => `"${t.tabla}"`).join(', ')
        await destino.$executeRawUnsafe(`TRUNCATE TABLE ${lista} RESTART IDENTITY CASCADE`)
    }

    // 3) Copia
    console.log('\n3) Copiando filas...')
    for (const t of TABLAS) {
        const n = await copiarTabla(t)
        console.log(`   ${t.tabla}: ${n}`)
    }

    // 4) Contadores autoincrementales: que el próximo id sea max(id)+1
    console.log('\n4) Reajustando contadores de ids...')
    for (const t of TABLAS.filter((x) => x.autoincremental)) {
        await destino.$queryRawUnsafe(
            `SELECT setval(pg_get_serial_sequence('"${t.tabla}"', 'id'), GREATEST(COALESCE(MAX("id"), 0), 1), COALESCE(MAX("id"), 0) > 0) FROM "${t.tabla}"`
        )
    }

    // 5) URLs de imágenes: del proyecto viejo al nuevo
    const hostViejo = new URL(supabaseOrigen!).host
    const hostNuevo = new URL(supabaseDestino!).host
    console.log(`\n5) Cambiando host de URLs de imágenes: ${hostViejo} -> ${hostNuevo}`)
    for (const tabla of ['ProductoImagen', 'PedidoImagen']) {
        const n = await destino.$executeRawUnsafe(
            `UPDATE "${tabla}" SET "url" = REPLACE("url", $1, $2) WHERE "url" LIKE '%' || $1 || '%'`,
            hostViejo,
            hostNuevo
        )
        console.log(`   ${tabla}: ${n} URLs actualizadas`)
    }

    // 6) Verificación
    const despues = await contar(destino)
    const distintas = TABLAS.filter((t) => despues[t.tabla] !== cuentaOrigen[t.tabla])
    if (distintas.length > 0) {
        for (const t of distintas) {
            console.error(`   DISTINTO ${t.tabla}: origen ${cuentaOrigen[t.tabla]}, destino ${despues[t.tabla]}`)
        }
        throw new Error('Los conteos no coinciden. No cambies nada en Render todavía.')
    }
    console.log('\nListo: todas las tablas coinciden fila por fila (conteos).')
    console.log('Siguiente: npm run migrar-storage (si aún no lo corriste) y probar el backend contra el destino.')
}

main()
    .catch((err) => {
        console.error(err instanceof Error ? err.message : err)
        process.exitCode = 1
    })
    .finally(async () => {
        await origen.$disconnect()
        await destino.$disconnect()
    })
