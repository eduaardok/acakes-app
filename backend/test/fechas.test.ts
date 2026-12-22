import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatearFechaEcuador, OFFSET_ECUADOR_MIN, parseTzOffset, rangeForLocalDay } from '../src/lib/fechas'

function entraEn(dia: string, instante: string): boolean {
    const r = rangeForLocalDay(dia, OFFSET_ECUADOR_MIN)!
    const f = new Date(instante)
    return f >= r.gte && f <= r.lte
}

test('una entrega de la noche cuenta en su propio día', () => {
    assert.equal(entraEn('2026-12-31', '2026-12-31T20:00:00-05:00'), true)
    assert.equal(entraEn('2027-01-01', '2026-12-31T20:00:00-05:00'), false)
    assert.equal(entraEn('2026-12-31', '2026-12-30T20:00:00-05:00'), false)
})

test('el día va de 00:00:00 a 23:59:59 locales', () => {
    assert.deepEqual(rangeForLocalDay('2026-12-22', OFFSET_ECUADOR_MIN), {
        gte: new Date('2026-12-22T05:00:00Z'),
        lte: new Date('2026-12-23T04:59:59Z'),
    })
})

test('rechaza fechas y offsets inválidos', () => {
    for (const mala of ['', '22-12-2026', '2026-13-01', '2026-12-32', 'undefined']) {
        assert.equal(rangeForLocalDay(mala, OFFSET_ECUADOR_MIN), null)
    }
    assert.equal(parseTzOffset('300'), 300)
    for (const malo of [undefined, '', 'abc', '1.5', '9999']) assert.equal(parseTzOffset(malo), null)
})

test('la fecha escrita en observaciones es la de Ecuador', () => {
    assert.equal(formatearFechaEcuador(new Date('2026-12-31T20:00:00-05:00')), '31/12/2026')
})
