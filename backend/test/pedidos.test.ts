import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resumirCobros } from '../src/lib/cobros'
import { esTransicionValida } from '../src/lib/transiciones'

test('no retirado y cancelado se alcanzan desde cualquier pedido en curso', () => {
    for (const estado of ['CONFIRMADO', 'EN_PROCESO', 'LISTO'] as const) {
        assert.equal(esTransicionValida(estado, 'NO_RETIRADO'), true)
        assert.equal(esTransicionValida(estado, 'CANCELADO'), true)
        assert.equal(esTransicionValida(estado, 'ENTREGADO'), true)
    }
    assert.equal(esTransicionValida('BORRADOR', 'NO_RETIRADO'), false)
})

test('los estados finales no avanzan', () => {
    for (const estado of ['ENTREGADO', 'CANCELADO', 'NO_RETIRADO'] as const) {
        assert.equal(esTransicionValida(estado, 'CONFIRMADO'), false)
    }
})

test('separa lo vendido, lo cobrado y lo que falta', () => {
    assert.deepEqual(resumirCobros([{ precio: 40, abono: 20 }, { precio: 35.5, abono: 35.5 }]), {
        total: 75.5, cobrado: 55.5, porCobrar: 20,
    })
    assert.deepEqual(resumirCobros([{ precio: 0.1, abono: 0 }, { precio: 0.2, abono: 0 }]), {
        total: 0.3, cobrado: 0, porCobrar: 0.3,
    })
    assert.deepEqual(resumirCobros([]), { total: 0, cobrado: 0, porCobrar: 0 })
})
