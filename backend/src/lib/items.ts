import type { Prisma, TipoProducto } from '@prisma/client'
import { PagoInvalido } from './pagos'

/** Una cosa del pedido. Pastel: libras. Cupcake y otro: unidades. */
export interface ItemPedido {
    tipo: TipoProducto
    cantidad: number | null
    sabor: string | null
    /** Qué es, cuando el tipo es OTRO. */
    detalle: string | null
}

const TIPOS: TipoProducto[] = ['PASTEL', 'CUPCAKE', 'OTRO']
const MAX_ITEMS = 10

export const incluirItems = { items: { orderBy: { orden: 'asc' } } } satisfies Prisma.PedidoInclude

function texto(v: unknown, max: number): string | null {
    if (v === undefined || v === null || v === '') return null
    if (typeof v !== 'string') throw new PagoInvalido('Lo pedido tiene un dato inválido')
    return v.trim().replace(/\s+/g, ' ').slice(0, max) || null
}

/** Valida lo que llegó del panel. Lista vacía = el pedido se describe con texto libre. */
export function leerItems(crudo: unknown): ItemPedido[] {
    if (!Array.isArray(crudo) || crudo.length > MAX_ITEMS) throw new PagoInvalido(`Envía de 0 a ${MAX_ITEMS} cosas por pedido`)
    return crudo.map((i: Record<string, unknown> | null) => {
        const tipo = i?.tipo as TipoProducto
        if (!TIPOS.includes(tipo)) throw new PagoInvalido('Elige pastel, cupcakes u otro')
        const vacia = i!.cantidad === undefined || i!.cantidad === null || i!.cantidad === ''
        const cantidad = vacia ? null : Math.round(Number(i!.cantidad) * 100) / 100
        if (cantidad !== null && !(cantidad > 0 && cantidad < 10_000)) throw new PagoInvalido('Cantidad inválida')
        if (cantidad === null && tipo !== 'OTRO') throw new PagoInvalido(tipo === 'PASTEL' ? 'Faltan las libras' : 'Falta cuántos cupcakes')
        if (cantidad !== null && tipo !== 'PASTEL' && !Number.isInteger(cantidad)) throw new PagoInvalido('La cantidad debe ser un número entero')
        const detalle = tipo === 'OTRO' ? texto(i!.detalle, 200) : null
        if (tipo === 'OTRO' && !detalle) throw new PagoInvalido('Escribe qué pidió')
        return { tipo, cantidad, sabor: tipo === 'OTRO' ? null : texto(i!.sabor, 40), detalle }
    })
}

function libras(n: number): string {
    const entero = Math.floor(n)
    const media = n - entero === 0.5
    if (n === 0.5) return 'media libra'
    if (media) return `${entero} ${entero === 1 ? 'libra' : 'libras'} y media`
    return n === 1 ? '1 libra' : `${n} libras`
}

/** "Marmoleada" es cómo es la masa (marmoleado, marmoleados); "Chocolate", de qué es. */
function conSabor(sabor: string | null, plural: boolean): string {
    if (!sabor) return ''
    const s = sabor.toLocaleLowerCase('es')
    if (/ad[oa]$/.test(s)) return `${s.slice(0, -1)}${plural ? 'os' : 'o'}`
    return `de ${s}`
}

/** Igual que frontend/src/lib/itemsPedido.ts, que la usa para la vista previa. */
export function resumirItem({ tipo, cantidad, sabor, detalle }: ItemPedido): string {
    if (tipo === 'PASTEL') {
        return [`Pastel${cantidad ? ` de ${libras(cantidad)}` : ''}`, conSabor(sabor, false)].filter(Boolean).join(', ')
    }
    if (tipo === 'CUPCAKE') {
        return [`${cantidad ?? ''} ${cantidad === 1 ? 'cupcake' : 'cupcakes'}`.trim(), conSabor(sabor, cantidad !== 1)].filter(Boolean).join(' ')
    }
    return [cantidad ?? '', detalle ?? ''].join(' ').trim()
}

/** Lo pedido en texto, una línea por cosa. Se guarda en Pedido.descripcion: es lo que ve el cliente. */
export const resumirItems = (items: ItemPedido[]): string => items.map(resumirItem).join('\n')

export const paraCrear = (items: ItemPedido[]) => items.map((i, orden) => ({ ...i, orden }))

/** Grupo del pedido en Ingresos: lo que dicen sus filas o, si no tiene, el producto del catálogo. */
export function grupoIngresos(tipos: TipoProducto[], delCatalogo: TipoProducto | undefined): TipoProducto | 'MIXTO' | null {
    const distintos = new Set(tipos)
    if (distintos.size > 1) return 'MIXTO'
    return tipos[0] ?? delCatalogo ?? null
}
