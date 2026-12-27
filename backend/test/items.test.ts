import assert from 'node:assert/strict'
import { test } from 'node:test'
import { grupoIngresos, leerItems, resumirItems } from '../src/lib/items'

const resumen = (...items: unknown[]) => resumirItems(leerItems(items))

test('lo pedido se resume como lo leería el cliente', () => {
    for (const [cantidad, texto] of [[0.5, 'media libra'], [1, '1 libra'], [1.5, '1 libra y media'], [2, '2 libras'], [2.5, '2 libras y media']] as const) {
        assert.equal(resumen({ tipo: 'PASTEL', cantidad, sabor: 'Marmoleada' }), `Pastel de ${texto}, marmoleado`)
    }
    assert.equal(resumen({ tipo: 'PASTEL', cantidad: '2', sabor: 'Chocolate' }), 'Pastel de 2 libras, de chocolate')
    assert.equal(resumen({ tipo: 'CUPCAKE', cantidad: 12, sabor: 'Marmoleada' }), '12 cupcakes marmoleados')
    assert.equal(resumen({ tipo: 'CUPCAKE', cantidad: 1, sabor: 'Vainilla' }), '1 cupcake de vainilla')
    assert.equal(resumen({ tipo: 'OTRO', cantidad: 10, detalle: ' cake  pops ' }), '10 cake pops')
    assert.equal(resumen({ tipo: 'OTRO', detalle: 'Mesa dulce' }), 'Mesa dulce')
    assert.equal(
        resumen({ tipo: 'PASTEL', cantidad: 2, sabor: null }, { tipo: 'CUPCAKE', cantidad: 12, sabor: 'Chocolate' }),
        'Pastel de 2 libras\n12 cupcakes de chocolate'
    )
})

test('rechaza lo que no se puede resumir', () => {
    for (const malo of [
        null, {}, { tipo: 'TORTA', cantidad: 1 }, { tipo: 'PASTEL' }, { tipo: 'PASTEL', cantidad: 0 }, { tipo: 'PASTEL', cantidad: 'x' },
        { tipo: 'CUPCAKE', cantidad: 1.5 }, { tipo: 'CUPCAKE' }, { tipo: 'OTRO', cantidad: 2 }, { tipo: 'PASTEL', cantidad: 1, sabor: 3 },
    ]) assert.throws(() => leerItems([malo]), JSON.stringify(malo))
    assert.throws(() => leerItems('x'))
    assert.throws(() => leerItems(Array(11).fill({ tipo: 'PASTEL', cantidad: 1 })))
})

test('Ingresos agrupa por lo pedido y usa el catálogo solo si no hay detalle', () => {
    assert.equal(grupoIngresos(['PASTEL', 'CUPCAKE'], 'PASTEL'), 'MIXTO')
    assert.equal(grupoIngresos(['CUPCAKE', 'CUPCAKE'], 'PASTEL'), 'CUPCAKE')
    assert.equal(grupoIngresos([], 'OTRO'), 'OTRO')
    assert.equal(grupoIngresos([], undefined), null)
})
