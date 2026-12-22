import assert from 'node:assert/strict'
import { test } from 'node:test'
import { busquedaTelefono, normalizarTelefono, variantesTelefono } from '../src/lib/telefono'

test('las distintas formas de un celular de Ecuador dan el mismo número', () => {
    for (const t of ['0991234567', '099 123 4567', '099-123-4567', '991234567', '593991234567', '+593 99 123 4567', '+5930991234567', '00593991234567']) {
        assert.equal(normalizarTelefono(t), '+593991234567', t)
    }
})

test('detecta números de otros países', () => {
    assert.equal(normalizarTelefono('+57 300 123 4567'), '+573001234567')
    assert.equal(normalizarTelefono('0057 300 123 4567'), '+573001234567')
    assert.equal(normalizarTelefono('573001234567'), '+573001234567')
    assert.equal(normalizarTelefono('+1 (305) 555-0123'), '+13055550123')
    assert.equal(normalizarTelefono('+34 612 345 678'), '+34612345678')
    assert.equal(normalizarTelefono('+39 06 698 12345'), '+390669812345')
})

test('rechaza lo que no es un teléfono', () => {
    for (const t of ['', '   ', '12345', '099123', '09912345678', 'no tiene', '+593 12', null, undefined, 991234567]) {
        assert.equal(normalizarTelefono(t), null, String(t))
    }
})

test('búsqueda y variantes cubren lo guardado antes y después de normalizar', () => {
    assert.equal(busquedaTelefono('099 123'), '99123')
    assert.equal(busquedaTelefono('+593 99'), '59399')
    assert.equal(busquedaTelefono('Ana 2'), null)
    for (const guardado of variantesTelefono('+593991234567')) {
        assert.ok(guardado.includes(busquedaTelefono('0991234567')!), guardado)
    }
})
