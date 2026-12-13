// Prueba que el proyecto Supabase NUEVO funciona como lo usará el backend en producción,
// SIN tocar Render ni el origen. Solo escribe catalogo/catalogo.json en el bucket nuevo.
//
// Uso (desde backend/, después de migrar-bd y migrar-storage con --ejecutar):
//   npm run probar-destino
//
// Revisa: conexión por el pooler en modo transacción (la que usará Render como DATABASE_URL),
// datos y contadores de ids, que una foto pública cargue desde el bucket nuevo con su caché,
// y que el backend genere catalogo.json contra el destino (prueba también la llave secreta).
import 'dotenv/config'
import { execSync } from 'child_process'
import { PrismaClient } from '@prisma/client'

const urlSesion = process.env.DESTINO_DATABASE_URL
const urlSupabase = process.env.DESTINO_SUPABASE_URL
const llave = process.env.DESTINO_SUPABASE_SERVICE_ROLE_KEY
if (!urlSesion || !urlSupabase || !llave) {
    console.error('Faltan DESTINO_DATABASE_URL, DESTINO_SUPABASE_URL o DESTINO_SUPABASE_SERVICE_ROLE_KEY en backend/.env')
    process.exit(1)
}

function urlTransaccion(u: string): string {
    const x = new URL(u)
    x.port = '6543'
    x.searchParams.set('pgbouncer', 'true')
    return x.toString()
}
function enmascarada(u: string): string {
    const x = new URL(u)
    x.password = 'TU_CLAVE'
    return decodeURIComponent(x.toString())
}

let fallos = 0
const ok = (m: string) => console.log(`  OK    ${m}`)
const mal = (m: string) => {
    fallos++
    console.log(`  FALLA ${m}`)
}

async function main() {
    const urlTx = urlTransaccion(urlSesion!)
    const prisma = new PrismaClient({ datasources: { db: { url: urlTx } } })
    try {
        console.log('1) Conexión por pooler en modo transacción (puerto 6543)')
        await prisma.$queryRaw`SELECT 1`
        ok('conecta')

        console.log('2) Datos')
        const [prod, imgs, usuarios] = await Promise.all([prisma.producto.count(), prisma.productoImagen.count(), prisma.usuario.count()])
        ;(prod > 0 && imgs > 0 && usuarios > 0 ? ok : mal)(`${prod} productos, ${imgs} fotos, ${usuarios} usuarios admin`)
        const conClave = await prisma.usuario.count({ where: { passwordHash: { not: '' } } })
        ;(conClave === usuarios ? ok : mal)('los usuarios conservan su hash de contraseña')

        console.log('3) Contadores de ids (el próximo id debe ser mayor que el máximo)')
        for (const t of ['Producto', 'Cliente', 'Pedido', 'AuditLog', 'ProductoImagen']) {
            const [{ max }] = (await prisma.$queryRawUnsafe(`SELECT MAX("id")::int AS max FROM "${t}"`)) as { max: number | null }[]
            const [{ last }] = (await prisma.$queryRawUnsafe(`SELECT last_value AS last FROM "${t}_id_seq"`)) as { last: bigint }[]
            ;(Number(last) >= (max ?? 0) ? ok : mal)(`${t}: máximo ${max}, contador en ${last}`)
        }

        console.log('4) Foto pública desde el bucket nuevo')
        const img = await prisma.productoImagen.findFirst({ orderBy: { id: 'asc' } })
        if (!img) mal('no hay fotos')
        else if (!img.url.includes(new URL(urlSupabase!).host)) mal(`la URL no apunta al proyecto nuevo: ${img.url}`)
        else {
            const r = await fetch(img.url)
            ;(r.ok ? ok : mal)(`HTTP ${r.status} ${r.headers.get('content-type')}  cache-control: ${r.headers.get('cache-control')}`)
        }
    } finally {
        await prisma.$disconnect()
    }

    console.log('5) El backend genera catalogo.json contra el destino')
    try {
        execSync('npx ts-node src/regenerarCatalogo.ts', {
            stdio: 'inherit',
            env: {
                ...process.env,
                DATABASE_URL: urlTransaccion(urlSesion!),
                DIRECT_URL: urlSesion,
                SUPABASE_URL: urlSupabase,
                SUPABASE_SERVICE_ROLE_KEY: llave,
            },
        })
        const r = await fetch(`${urlSupabase}/storage/v1/object/public/productos-imagenes/catalogo/catalogo.json`)
        const j = (await r.json()) as { version?: number; total?: number }
        ;(r.ok && j.total && j.total > 0 ? ok : mal)(`catalogo.json público: HTTP ${r.status}, versión ${j.version}, ${j.total} productos`)
    } catch {
        mal('no se pudo generar catalogo.json')
    }

    console.log(fallos === 0 ? '\nTodo bien. El destino está listo para el cambio.' : `\n${fallos} prueba(s) fallaron. No cambies nada en Render todavía.`)
    console.log('\nPara Render, DATABASE_URL será (con tu clave real):')
    console.log(`  ${enmascarada(urlTransaccion(urlSesion!))}`)
    console.log('y DIRECT_URL, la cadena Session pooler (puerto 5432) que ya tienes en DESTINO_DIRECT_URL.')
    if (fallos > 0) process.exitCode = 1
}

main().catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
})
