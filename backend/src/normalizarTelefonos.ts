// Deja los teléfonos de Cliente en formato internacional (+593991234567).
//   npm run normalizar-telefonos                 → simulacro: solo muestra los cambios
//   npm run normalizar-telefonos -- --ejecutar   → los aplica
// No toca los inválidos ni los que chocan con otro cliente: los lista para revisarlos a mano.
import 'dotenv/config'
import { prisma } from './lib/prisma'
import { normalizarTelefono } from './lib/telefono'

const EJECUTAR = process.argv.includes('--ejecutar')

async function main() {
    const clientes = await prisma.cliente.findMany({
        select: { id: true, nombre: true, telefono: true },
        orderBy: { id: 'asc' },
    })

    const porNumero = new Map<string, typeof clientes>()
    const invalidos: typeof clientes = []
    for (const c of clientes) {
        const numero = normalizarTelefono(c.telefono)
        if (!numero) {
            invalidos.push(c)
            continue
        }
        porNumero.set(numero, [...(porNumero.get(numero) ?? []), c])
    }

    const cambios: { id: number; nombre: string; antes: string; despues: string }[] = []
    const repetidos: [string, typeof clientes][] = []
    for (const [numero, lista] of porNumero) {
        if (lista.length > 1) repetidos.push([numero, lista])
        else if (lista[0].telefono !== numero) {
            cambios.push({ id: lista[0].id, nombre: lista[0].nombre, antes: lista[0].telefono, despues: numero })
        }
    }

    console.log(`${clientes.length} clientes · ${cambios.length} por cambiar`)
    for (const c of cambios) console.log(`  #${c.id} ${c.nombre}: ${c.antes} -> ${c.despues}`)
    if (repetidos.length > 0) {
        console.log(`\n${repetidos.length} número(s) repetido(s), sin tocar (el mismo cliente registrado varias veces):`)
        for (const [numero, lista] of repetidos) {
            console.log(`  ${numero}: ${lista.map((c) => `#${c.id} ${c.nombre} (${c.telefono})`).join(' | ')}`)
        }
    }
    if (invalidos.length > 0) {
        console.log(`\n${invalidos.length} inválido(s), sin tocar (corrígelos desde el panel):`)
        for (const c of invalidos) console.log(`  #${c.id} ${c.nombre}: ${c.telefono}`)
    }

    if (!EJECUTAR) {
        console.log('\nSimulacro: no se cambió nada. Para aplicar: npm run normalizar-telefonos -- --ejecutar')
        return
    }
    await prisma.$transaction(
        cambios.map((c) => prisma.cliente.update({ where: { id: c.id }, data: { telefono: c.despues } }))
    )
    console.log(`\nListo: ${cambios.length} teléfono(s) actualizados.`)
}

main()
    .catch((err) => {
        console.error(err)
        process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
