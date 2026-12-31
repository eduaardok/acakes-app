// Pruebas de la API completa contra un Postgres desechable (DATABASE_URL). Borran datos:
// se niegan a correr si la base no es local.
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { after, before, test } from 'node:test'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET ??= 'solo-para-pruebas'
process.env.SUPABASE_URL ??= 'http://127.0.0.1:9'
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'x'
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) {
    throw new Error('test:api solo corre contra una base local (DATABASE_URL en 127.0.0.1)')
}

const CLAVE = 'clave-de-prueba-1'
let servidor: Server
let base = ''
let prisma: typeof import('../../src/lib/prisma').prisma
let token = ''

async function pedir(metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) {
    const res = await fetch(base + ruta, {
        method: metodo,
        headers: {
            'Content-Type': 'application/json',
            'X-TZ-Offset-Minutes': '300',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...cabeceras,
        },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
    const texto = await res.text()
    return { status: res.status, body: texto ? JSON.parse(texto) : null }
}
const entrar = async (password = CLAVE) => (await pedir('POST', '/auth/login', { email: 'prueba', password })).body.token as string

before(async () => {
    ;({ prisma } = await import('../../src/lib/prisma'))
    const { app } = await import('../../src/app')
    await prisma.auditLog.deleteMany()
    await prisma.observacion.deleteMany()
    await prisma.pedido.deleteMany()
    await prisma.fotoLugar.deleteMany()
    await prisma.cliente.deleteMany()
    await prisma.cuentaCobro.deleteMany()
    await prisma.producto.deleteMany()
    await prisma.tematica.deleteMany()
    await prisma.ocasion.deleteMany()
    await prisma.clicCotizar.deleteMany()
    await prisma.fechaLlena.deleteMany()
    await prisma.usuario.deleteMany()
    await prisma.usuario.create({ data: { email: 'prueba', passwordHash: await bcrypt.hash(CLAVE, 4) } })
    await new Promise<void>((ok) => {
        servidor = app.listen(0, '127.0.0.1', () => ok())
    })
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
    token = await entrar()
})

after(async () => {
    await new Promise((ok) => servidor.close(ok))
    await prisma.$disconnect()
})

test('sin token no se entra al panel', async () => {
    for (const ruta of ['/pedidos', '/clientes', '/productos', '/admin/usuarios']) {
        assert.equal((await pedir('GET', ruta, undefined, { Authorization: '' })).status, 401, ruta)
    }
    const deCliente = jwt.sign({ usuarioId: 1, role: 'cliente' }, process.env.JWT_SECRET!)
    assert.equal((await pedir('GET', '/pedidos', undefined, { Authorization: `Bearer ${deCliente}` })).status, 403)
})

test('un ADMIN no entra a la administración del sistema y el intento queda registrado', async () => {
    assert.equal((await pedir('GET', '/admin/usuarios')).status, 403)
    await new Promise((ok) => setTimeout(ok, 200))
    assert.equal(await prisma.auditLog.count({ where: { ruta: '/admin/usuarios' } }), 1)
})

test('la auditoría distingue ingresos correctos, fallidos y acciones rechazadas', async () => {
    await prisma.auditLog.deleteMany()
    const { id } = await prisma.usuario.findFirstOrThrow()
    await entrar()
    await pedir('POST', '/auth/login', { email: 'prueba', password: 'incorrecta' })
    await pedir('POST', '/auth/login', { email: 'no-existe', password: 'x' })
    await pedir('DELETE', '/admin/usuarios/999')
    await new Promise((ok) => setTimeout(ok, 200))
    const filas = await prisma.auditLog.findMany({ orderBy: { id: 'asc' } })
    assert.deepEqual(filas.map((f) => [f.ruta, f.estado, f.usuarioId]), [
        ['/auth/login', 200, id], ['/auth/login', 401, id], ['/auth/login', 401, null], ['/admin/usuarios/999', 403, id],
    ])
})

test('administración del sistema: resumen, restablecer contraseña y cerrar sesiones', async () => {
    const { olvidarSesion } = await import('../../src/lib/sesionAdmin')
    const yo = await prisma.usuario.findFirstOrThrow()
    await prisma.usuario.update({ where: { id: yo.id }, data: { role: 'SYSTEM_ADMIN' } })
    olvidarSesion(yo.id)

    const resumen = await pedir('GET', '/admin/resumen')
    assert.equal(resumen.status, 200)
    assert.equal(resumen.body.db.conectada, true)
    assert.ok(resumen.body.espacio.bytesBase > 0)
    assert.equal(resumen.body.espacio.bytesFotos, null) // sin Supabase no hay storage.objects
    assert.equal(resumen.body.actividad.ingresosFallidos24h, 2)

    const fallos = await pedir('GET', '/admin/audit-log?resultado=fallo&ruta=/auth/login')
    assert.deepEqual(fallos.body.data.map((f: { usuarioEmail: string | null }) => f.usuarioEmail), [null, 'prueba'])

    const { body: otra } = await pedir('POST', '/admin/usuarios', { email: 'otra', password: 'primera-clave' })
    const entrarOtra = async (password: string) => pedir('POST', '/auth/login', { email: 'otra', password })
    const suSesion = { Authorization: `Bearer ${(await entrarOtra('primera-clave')).body.token}` }
    assert.equal((await pedir('GET', '/auth/me', undefined, suSesion)).status, 200)

    assert.equal((await pedir('PATCH', `/admin/usuarios/${otra.id}/password`, { password: 'corta' })).status, 400)
    assert.equal((await pedir('PATCH', `/admin/usuarios/${yo.id}/password`, { password: 'otra-clave-larga' })).status, 400)
    assert.equal((await pedir('PATCH', '/admin/usuarios/99999/password', { password: 'otra-clave-larga' })).status, 404)
    assert.equal((await pedir('PATCH', `/admin/usuarios/${otra.id}/password`, { password: 'segunda-clave' })).status, 204)
    assert.equal((await pedir('GET', '/auth/me', undefined, suSesion)).status, 401)

    const nueva = { Authorization: `Bearer ${(await entrarOtra('segunda-clave')).body.token}` }
    assert.equal((await pedir('GET', '/auth/me', undefined, nueva)).status, 200)
    assert.equal((await pedir('POST', `/admin/usuarios/${otra.id}/cerrar-sesiones`)).status, 204)
    assert.equal((await pedir('GET', '/auth/me', undefined, nueva)).status, 401)

    const lista = (await pedir('GET', '/admin/usuarios')).body as { email: string; ultimoAcceso: string | null }[]
    assert.ok(lista.every((u) => u.ultimoAcceso))
    assert.ok(!JSON.stringify(lista).includes('passwordHash'))

    await prisma.usuario.delete({ where: { id: otra.id } })
    await prisma.usuario.update({ where: { id: yo.id }, data: { role: 'ADMIN' } })
    olvidarSesion(yo.id)
})

test('las cuentas de clientes están cerradas', async () => {
    for (const ruta of ['registro-cliente', 'login-cliente', 'olvide-password', 'restablecer-password']) {
        assert.equal((await pedir('POST', `/api/public/${ruta}`, {})).status, 404, ruta)
    }
})

test('recorrido de un pedido: crear, cobrar, entregar y reportar', async () => {
    const cliente = await pedir('POST', '/clientes', { nombre: 'Ana', telefono: '099 123 4567' })
    assert.equal(cliente.body.telefono, '+593991234567')
    assert.equal((await pedir('POST', '/clientes', { nombre: 'Otra', telefono: '+593991234567' })).status, 409)

    const datos = { clienteId: cliente.body.id, descripcion: 'Pastel', fechaEntrega: '2026-12-31T20:00:00-05:00' }
    assert.equal((await pedir('POST', '/pedidos', { ...datos, precio: -1 })).status, 400)
    assert.equal((await pedir('POST', '/pedidos', { ...datos, precio: 10, abono: 11 })).status, 400)
    assert.equal((await pedir('POST', '/pedidos', { ...datos, precio: 10, estado: 'ENTREGADO' })).status, 400)

    const { body: pedido } = await pedir('POST', '/pedidos', { ...datos, precio: 40, abono: 20, estado: 'CONFIRMADO' })
    assert.equal((await pedir('GET', '/pedidos/por-cobrar')).body.porEntregar.total, 20)
    assert.equal((await pedir('PATCH', `/pedidos/${pedido.id}/estado`, { estado: 'ENTREGADO' })).status, 200)
    assert.equal((await pedir('PATCH', `/pedidos/${pedido.id}/estado`, { estado: 'CONFIRMADO' })).status, 400)
    assert.equal((await pedir('GET', '/pedidos/por-cobrar')).body.entregados.total, 20)

    // Entrega de la noche del 31: cuenta en diciembre, no en enero.
    const dic = (await pedir('GET', '/pedidos/ingresos?desde=2026-12-31&hasta=2026-12-31')).body
    assert.deepEqual([dic.total, dic.cobrado, dic.porCobrar], [40, 20, 20])
    assert.equal((await pedir('GET', '/pedidos/ingresos?desde=2027-01-01&hasta=2027-01-31')).body.total, 0)
})

test('no retirado deja su observación en la ficha del cliente', async () => {
    const { body: c } = await pedir('POST', '/clientes', { nombre: 'Luis', telefono: '+57 300 123 4567' })
    const { body: p } = await pedir('POST', '/pedidos', {
        clienteId: c.id, descripcion: 'Pastel', precio: 10, estado: 'CONFIRMADO', fechaEntrega: '2026-12-01T20:00:00-05:00',
    })
    assert.equal((await pedir('PATCH', `/pedidos/${p.id}/estado`, { estado: 'NO_RETIRADO' })).status, 200)
    const ficha = (await pedir('GET', `/clientes/${c.id}`)).body
    assert.match(ficha.observaciones[0].descripcion, /01\/12\/2026/)
})

test('solo se auditan los cambios, no las lecturas', async () => {
    await prisma.auditLog.deleteMany()
    await pedir('GET', '/clientes')
    await pedir('PUT', '/pedidos/fechas-llenas/2027-02-14', {})
    await new Promise((ok) => setTimeout(ok, 200))
    const filas = await prisma.auditLog.findMany()
    assert.deepEqual(filas.map((f) => [f.metodo, f.ruta]), [['PUT', '/pedidos/fechas-llenas/2027-02-14']])
    assert.ok(filas[0].usuarioId)
    assert.deepEqual((await pedir('GET', '/pedidos/fechas-llenas')).body, ['2027-02-14'])
})

test('la limpieza borra solo la actividad de más de 90 días', async () => {
    const { limpiarRegistros } = await import('../../src/jobs/limpiarRegistros')
    await prisma.auditLog.deleteMany()
    const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000)
    await prisma.auditLog.createMany({
        data: [91, 89, 0].map((d) => ({ ruta: `/${d}`, metodo: 'POST', creadoEn: hace(d) })),
    })
    assert.equal(await limpiarRegistros(), 1)
    assert.equal(await prisma.auditLog.count(), 2)
})

test('un archivo que no es foto se rechaza aunque diga serlo', async () => {
    const form = new FormData()
    form.set('nombre', 'Falso')
    form.set('imagenes', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'a.png')
    const res = await fetch(`${base}/productos`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
    assert.equal(res.status, 400)
    assert.equal(await prisma.producto.count({ where: { nombre: 'Falso' } }), 0)
})

test('un visitante con id inventado no se guarda', async () => {
    const res = await pedir('POST', '/api/public/producto/1/corazon', undefined, { 'X-Visitante-Id': 'x'.repeat(500) })
    assert.equal(res.status, 400)
})

test('el detalle trae el corazón de cada visitante sin mezclarlos en el caché', async () => {
    const { id } = await prisma.producto.create({ data: { nombre: 'Con corazón' } })
    const ana = { 'X-Visitante-Id': '11111111-1111-4111-8111-111111111111' }
    const luis = { 'X-Visitante-Id': '22222222-2222-4222-8222-222222222222' }
    const corazon = async (quien: Record<string, string>) =>
        (await pedir('GET', `/api/public/producto/${id}?contar=0`, undefined, quien)).body.corazon

    assert.deepEqual(await corazon({}), { total: 0, activo: false })
    assert.equal((await pedir('POST', `/api/public/producto/${id}/corazon`, undefined, ana)).status, 204)
    assert.deepEqual(await corazon(ana), { total: 1, activo: true })
    assert.deepEqual(await corazon(luis), { total: 1, activo: false })
    assert.deepEqual(await corazon({}), { total: 1, activo: false })
    await prisma.producto.delete({ where: { id } })
})

test('pagos: cada uno con su forma y cuenta, y el abono siempre es la suma', async () => {
    const { body: g } = await pedir('POST', '/cuentas', { nombre: 'Cuenta A' })
    const { body: e } = await pedir('POST', '/cuentas', { nombre: 'Cuenta B' })
    assert.equal((await pedir('POST', '/cuentas', { nombre: ' Cuenta  A ' })).status, 409)
    assert.equal((await pedir('POST', '/cuentas', { nombre: 'Banco 2201234567' })).status, 400)

    const { body: c } = await pedir('POST', '/clientes', { nombre: 'Rosa', telefono: '0987000001' })
    const { body: p } = await pedir('POST', '/pedidos', {
        clienteId: c.id, descripcion: 'Pastel', precio: 40, abono: 10.1, metodo: 'TRANSFERENCIA', cuentaId: e.id,
        estado: 'CONFIRMADO', fechaEntrega: '2026-11-10T15:00:00-05:00',
    })
    const pagos = `/pedidos/${p.id}/pagos`
    assert.equal((await pedir('POST', pagos, { monto: 5 })).status, 400) // sin forma de pago
    assert.equal((await pedir('POST', pagos, { monto: -5, metodo: 'EFECTIVO' })).status, 400)
    assert.equal((await pedir('POST', pagos, { monto: 29.91, metodo: 'EFECTIVO' })).status, 400) // supera el precio
    assert.equal((await pedir('POST', pagos, { monto: 1, metodo: 'TRANSFERENCIA', cuentaId: 99999 })).status, 400)
    assert.equal((await pedir('POST', pagos, { monto: 9.9, metodo: 'EFECTIVO' })).body.abono, '20')

    // Dos toques a la vez por todo lo que falta: solo uno cuenta.
    await Promise.all([1, 2].map(() => pedir('POST', pagos, { metodo: 'TRANSFERENCIA', cuentaId: g.id })))
    const lleno = (await pedir('GET', `/pedidos/${p.id}`)).body
    assert.equal(lleno.abono, '40')
    assert.deepEqual(lleno.pagos.map((x: { monto: string; metodo: string; cuenta: { nombre: string } | null }) =>
        [x.monto, x.metodo, x.cuenta?.nombre ?? null]),
    [['10.1', 'TRANSFERENCIA', 'Cuenta B'], ['9.9', 'EFECTIVO', null], ['20', 'TRANSFERENCIA', 'Cuenta A']])

    // Quitar uno baja el abono; corregir uno no lo cambia.
    assert.equal((await pedir('DELETE', `${pagos}/${lleno.pagos[2].id}`)).body.abono, '20')
    assert.equal((await pedir('DELETE', `${pagos}/${lleno.pagos[2].id}`)).status, 404)
    const corregido = (await pedir('PATCH', `${pagos}/${lleno.pagos[1].id}`, { metodo: 'TRANSFERENCIA', cuentaId: g.id })).body
    assert.deepEqual([corregido.abono, corregido.pagos[1].cuenta.nombre], ['20', 'Cuenta A'])

    // Entregar cobrando lo que falta, todo en una operación.
    const entrega = await pedir('PATCH', `/pedidos/${p.id}/estado`, { estado: 'ENTREGADO', cobro: { metodo: 'EFECTIVO' } })
    assert.deepEqual([entrega.body.estado, entrega.body.abono], ['ENTREGADO', '40'])
    const nov = (await pedir('GET', '/pedidos/ingresos?desde=2026-11-01&hasta=2026-11-30')).body
    assert.equal(nov.cobrado, 40)
    assert.deepEqual(nov.reparto, [
        { tipo: 'EFECTIVO', cuenta: null, monto: 20 },
        { tipo: 'TRANSFERENCIA', cuenta: 'Cuenta B', monto: 10.1 },
        { tipo: 'TRANSFERENCIA', cuenta: 'Cuenta A', monto: 9.9 },
    ])

    // Una cuenta con pagos no se borra, se oculta; renombrarla conserva sus pagos.
    assert.equal((await pedir('DELETE', `/cuentas/${g.id}`)).status, 409)
    assert.equal((await pedir('PATCH', `/cuentas/${g.id}`, { nombre: 'Otro nombre', activa: false })).status, 204)
    assert.deepEqual((await pedir('GET', '/cuentas')).body.map((x: { nombre: string; activa: boolean; pagos: number }) =>
        [x.nombre, x.activa, x.pagos]), [['Cuenta B', true, 1], ['Otro nombre', false, 1]])
})

test('deshacer la entrega vuelve al estado anterior y conserva los pagos', async () => {
    const { body: c } = await pedir('POST', '/clientes', { nombre: 'Eva', telefono: '0987000002' })
    const { body: p } = await pedir('POST', '/pedidos', {
        clienteId: c.id, descripcion: 'Pastel', precio: 10, abono: 10, estado: 'CONFIRMADO', fechaEntrega: '2026-10-10T15:00:00-05:00',
    })
    assert.equal((await pedir('POST', `/pedidos/${p.id}/deshacer-entrega`)).status, 400)
    await pedir('PATCH', `/pedidos/${p.id}/estado`, { estado: 'LISTO' })
    await pedir('PATCH', `/pedidos/${p.id}/estado`, { estado: 'ENTREGADO' })
    const { body } = await pedir('POST', `/pedidos/${p.id}/deshacer-entrega`)
    assert.deepEqual([body.estado, body.abono, body.pagos.length], ['LISTO', '10', 1])
})

test('reabrir un cancelado o no retirado por error lo devuelve a donde estaba', async () => {
    const { body: c } = await pedir('POST', '/clientes', { nombre: 'Inés', telefono: '0987000009' })
    const crear = async (extra: object) => (await pedir('POST', '/pedidos', {
        clienteId: c.id, descripcion: 'Pastel', precio: 20, fechaEntrega: '2026-10-12T15:00:00-05:00', ...extra,
    })).body.id as number
    const cerrar = (id: number, estado: string) => pedir('PATCH', `/pedidos/${id}/estado`, { estado })
    const reabrir = async (id: number) => (await pedir('POST', `/pedidos/${id}/reabrir`)).body

    const listo = await crear({ abono: 10, metodo: 'EFECTIVO', estado: 'CONFIRMADO' })
    await cerrar(listo, 'LISTO')
    await cerrar(listo, 'CANCELADO')
    const vuelto = await reabrir(listo)
    assert.deepEqual([vuelto.estado, vuelto.abono, vuelto.pagos.length], ['LISTO', '10', 1])
    assert.equal((await pedir('POST', `/pedidos/${listo}/reabrir`)).status, 400)
    assert.equal((await pedir('POST', '/pedidos/999999/reabrir')).status, 404)

    // No retirado: se va solo el aviso de ese pedido, no los demás ni los escritos a mano.
    const otro = await crear({ estado: 'CONFIRMADO' })
    await cerrar(listo, 'NO_RETIRADO')
    await cerrar(otro, 'NO_RETIRADO')
    await pedir('POST', `/clientes/${c.id}/observaciones`, { tipo: 'NO_RETIRO', descripcion: 'A mano' })
    assert.equal((await reabrir(listo)).estado, 'LISTO')
    const avisos = (await pedir('GET', `/clientes/${c.id}`)).body.observaciones.map((o: { descripcion: string }) => o.descripcion)
    assert.equal(avisos.length, 2)
    assert.ok(avisos.includes('A mano') && avisos.some((a: string) => a.startsWith(`Pedido #${otro} `)))

    // Cancelados antes de guardar el estado anterior: sin abono, borrador; con abono, confirmado.
    const viejo = await crear({})
    await prisma.pedido.updateMany({ where: { id: { in: [viejo, listo] } }, data: { estado: 'CANCELADO', estadoAntesDeCerrar: null } })
    assert.equal((await reabrir(viejo)).estado, 'BORRADOR')
    assert.equal((await reabrir(listo)).estado, 'CONFIRMADO')
})

test('el panel anterior sigue funcionando mientras se despliega el nuevo', async () => {
    const { body: c } = await pedir('POST', '/clientes', { nombre: 'Iván', telefono: '0987000003' })
    const { body: p } = await pedir('POST', '/pedidos', {
        clienteId: c.id, descripcion: 'Pastel', precio: 30, fechaEntrega: '2026-10-11T15:00:00-05:00',
    })
    const sube = await pedir('PATCH', `/pedidos/${p.id}`, { abono: 15 })
    assert.deepEqual([sube.body.abono, sube.body.pagos[0].metodo], ['15', null])
    assert.equal((await pedir('PATCH', `/pedidos/${p.id}`, { descripcion: 'Otro', abono: 15 })).body.pagos.length, 1)
    assert.equal((await pedir('PATCH', `/pedidos/${p.id}`, { abono: 5 })).status, 400)
    assert.equal((await pedir('PATCH', `/pedidos/${p.id}`, { precio: 14 })).status, 400)
})

test('enlace privado: muestra solo lo del cliente, vence y se puede cambiar', async () => {
    const cliente = await prisma.cliente.create({ data: { nombre: 'Lucía Reservada', telefono: '+593991110000' } })
    const { id, codigoEnlace } = await prisma.pedido.create({
        data: { clienteId: cliente.id, descripcion: 'Pastel azul', precio: 40, abono: 15, fechaEntrega: new Date(), notas: 'nota interna' },
    })
    assert.match(codigoEnlace, /^[0-9a-f]{20}$/)
    const ver = (codigo = codigoEnlace) => pedir('GET', `/api/public/pedido/${codigo}`, undefined, { Authorization: '' })
    const poner = (data: Parameters<typeof prisma.pedido.update>[0]['data']) => prisma.pedido.update({ where: { id }, data })

    assert.equal((await ver()).status, 404) // borrador
    await poner({ estado: 'EN_PROCESO' })
    const { status, body } = await ver()
    assert.equal(status, 200)
    assert.deepEqual([body.estado, body.cliente, body.detalle.descripcion], ['CONFIRMADO', 'Lucía', 'Pastel azul'])
    assert.deepEqual([Number(body.detalle.precio), Number(body.detalle.abono)], [40, 15])
    assert.doesNotMatch(JSON.stringify(body), /Reservada|99111|nota interna|codigoEnlace|"id"/)

    for (const estado of ['CANCELADO', 'NO_RETIRADO'] as const) {
        await poner({ estado })
        assert.deepEqual((await ver()).body, { estado, cliente: 'Lucía', detalle: null })
    }

    const hace = (dias: number) => new Date(Date.now() - dias * 24 * 60 * 60 * 1000)
    await poner({ estado: 'ENTREGADO', fechaEntrega: hace(29) })
    assert.equal((await ver()).body.estado, 'ENTREGADO')
    await poner({ fechaEntrega: hace(31) })
    assert.equal((await ver()).status, 404)
    await poner({ fechaEntrega: hace(1) })

    assert.equal((await pedir('POST', `/pedidos/${id}/enlace`, undefined, { Authorization: '' })).status, 401)
    const cambiado = await pedir('POST', `/pedidos/${id}/enlace`)
    assert.equal(cambiado.status, 200)
    assert.notEqual(cambiado.body.codigoEnlace, codigoEnlace)
    assert.equal((await ver()).status, 404)
    assert.equal((await ver(cambiado.body.codigoEnlace)).status, 200)
    assert.equal((await pedir('POST', '/pedidos/999999/enlace')).status, 404)
    for (const malo of ['x', String(id), codigoEnlace.toUpperCase(), '0'.repeat(20)]) assert.equal((await ver(malo)).status, 404)
    await prisma.pedido.delete({ where: { id } })
    await prisma.cliente.delete({ where: { id: cliente.id } })
})

test('lo pedido con opciones: se resume, se corrige y llega al cliente sin las notas', async () => {
    const cliente = (await pedir('POST', '/clientes', { nombre: 'Carla Mora', telefono: '0987001122', referencia: ' La esposa de Raúl ' })).body
    assert.equal(cliente.referencia, 'La esposa de Raúl')
    const manana = new Date(Date.now() + 86_400_000).toISOString()
    const pastel = { tipo: 'PASTEL', cantidad: 2, sabor: 'Marmoleada' }
    const cupcakes = { tipo: 'CUPCAKE', cantidad: 12, sabor: 'Chocolate' }
    const nuevo = { clienteId: cliente.id, precio: 50, abono: 25, metodo: 'EFECTIVO', estado: 'CONFIRMADO', fechaEntrega: manana }

    // Con items, la descripción la arma el servidor aunque llegue otra.
    const mixto = await pedir('POST', '/pedidos', { ...nuevo, items: [pastel, cupcakes], descripcion: 'x', notas: 'secreto' })
    assert.equal(mixto.status, 201)
    assert.equal(mixto.body.descripcion, 'Pastel de 2 libras, marmoleado\n12 cupcakes de chocolate')
    const id = mixto.body.id
    const leer = async () => (await pedir('GET', `/pedidos/${id}`)).body
    assert.deepEqual((await leer()).items.map((i: { tipo: string; cantidad: string }) => [i.tipo, Number(i.cantidad)]), [['PASTEL', 2], ['CUPCAKE', 12]])

    const publico = JSON.stringify((await pedir('GET', `/api/public/pedido/${(await leer()).codigoEnlace}`, undefined, { Authorization: '' })).body)
    assert.ok(publico.includes('12 cupcakes de chocolate'))
    for (const privado of ['secreto', 'Raúl', 'Mora']) assert.ok(!publico.includes(privado), privado)

    // Un dato inválido no guarda nada.
    for (const items of [[{ tipo: 'PASTEL' }], [{ tipo: 'OTRO' }], 'x']) {
        assert.equal((await pedir('POST', '/pedidos', { ...nuevo, items })).status, 400)
        assert.equal((await pedir('PATCH', `/pedidos/${id}`, { items })).status, 400)
    }
    assert.equal((await leer()).items.length, 2)
    // Sin items ni descripción no hay pedido.
    assert.equal((await pedir('POST', '/pedidos', { ...nuevo, items: [] })).status, 400)

    // Cambiar otra cosa no toca lo pedido.
    await pedir('PATCH', `/pedidos/${id}`, { precio: 60 })
    assert.equal((await leer()).items.length, 2)

    // Ingresos: pastel y cupcakes juntos van a Mixto.
    const dia = new Date(Date.parse(manana) - 300 * 60_000).toISOString().slice(0, 10)
    const mixtos = async () => (await pedir('GET', `/pedidos/ingresos?desde=${dia}&hasta=${dia}`)).body.desglosePorTipo.MIXTO
    const antes = await mixtos()
    await pedir('PATCH', `/pedidos/${id}/estado`, { estado: 'ENTREGADO' })
    const despues = await mixtos()
    assert.deepEqual([despues.cantidad - antes.cantidad, despues.total - antes.total], [1, 60])

    const solo = await pedir('PATCH', `/pedidos/${id}`, { items: [cupcakes] })
    assert.equal(solo.body.descripcion, '12 cupcakes de chocolate')
    assert.equal(solo.body.items.length, 1)
    // La versión anterior del panel solo manda texto: igual no borra nada, distinto reemplaza.
    await pedir('PATCH', `/pedidos/${id}`, { descripcion: '12 cupcakes de chocolate', precio: 61 })
    assert.equal((await leer()).items.length, 1)
    await pedir('PATCH', `/pedidos/${id}`, { descripcion: 'Torta de tres pisos' })
    assert.deepEqual([(await leer()).descripcion, (await leer()).items.length], ['Torta de tres pisos', 0])
    await pedir('PATCH', `/pedidos/${id}`, { items: [pastel] })
    await pedir('PATCH', `/pedidos/${id}`, { items: [], descripcion: 'A mano' })
    assert.deepEqual([(await leer()).descripcion, (await leer()).items.length], ['A mano', 0])

    // Se encuentra por la nota, sola o junto con el nombre, y se puede quitar.
    const buscar = async (q: string) => (await pedir('GET', `/clientes?q=${encodeURIComponent(q)}`)).body.clientes.map((c: { nombre: string }) => c.nombre)
    assert.deepEqual(await buscar('esposa'), ['Carla Mora'])
    assert.deepEqual(await buscar('carla esposa'), ['Carla Mora'])
    const sinNota = await pedir('PATCH', `/clientes/${cliente.id}`, { nombre: 'Carla Mora', referencia: '' })
    assert.equal(sinNota.body.referencia, null)

    await prisma.pedido.delete({ where: { id } })
    assert.equal(await prisma.pedidoItem.count({ where: { pedidoId: id } }), 0)
    await prisma.cliente.delete({ where: { id: cliente.id } })
})

test('fotos del lugar: privadas, sin GPS y solo con un pedido por retirar', async () => {
    const sharp = (await import('sharp')).default
    const jpg = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#a63' } })
        .withExif({ IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '1/1 2/1 3/1' } }).jpeg().toBuffer()
    assert.ok((await sharp(jpg).metadata()).exif)
    const subir = async (contenido: Buffer, auth = `Bearer ${token}`) => {
        const form = new FormData()
        form.set('imagen', new Blob([new Uint8Array(contenido)], { type: 'image/jpeg' }), 'casa.jpg')
        const r = await fetch(`${base}/fotos-lugar`, { method: 'POST', headers: { Authorization: auth }, body: form })
        return { status: r.status, body: await r.json() as { id: number }[] }
    }
    const bajar = (ruta: string, auth = '') => fetch(base + ruta, { headers: { Authorization: auth } })

    assert.equal((await subir(jpg, '')).status, 401)
    assert.equal((await subir(Buffer.from('no es foto'))).status, 400)
    const { status, body: [foto] } = await subir(jpg)
    assert.equal(status, 201)
    assert.equal((await bajar(`/fotos-lugar/${foto.id}`)).status, 401)
    assert.equal((await bajar(`/fotos-lugar/${foto.id}`, `Bearer ${token}`)).status, 200)

    const cliente = await prisma.cliente.create({ data: { nombre: 'Visita', telefono: '+593991110077' } })
    const { id, codigoEnlace } = await prisma.pedido.create({
        data: { clienteId: cliente.id, descripcion: 'Pastel', precio: 20, fechaEntrega: new Date(), estado: 'CONFIRMADO' },
    })
    const ruta = `/api/public/pedido/${codigoEnlace}/lugar/${foto.id}`
    const lista = async () => (await pedir('GET', `/api/public/pedido/${codigoEnlace}`, undefined, { Authorization: '' })).body.fotosLugar
    assert.deepEqual(await lista(), [foto.id])
    const r = await bajar(ruta)
    assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('cross-origin-resource-policy')], [200, 'image/webp', 'cross-origin'])
    assert.match(r.headers.get('cache-control') ?? '', /private/)
    const datos = await sharp(Buffer.from(await r.arrayBuffer())).metadata()
    assert.deepEqual([datos.width, datos.height, datos.exif], [1200, 600, undefined])

    for (const malo of ['0'.repeat(20), 'x']) assert.equal((await bajar(`/api/public/pedido/${malo}/lugar/${foto.id}`)).status, 404)
    for (const malo of ['999999', 'x']) assert.equal((await bajar(`/api/public/pedido/${codigoEnlace}/lugar/${malo}`)).status, 404)
    for (const [estado, visible] of [['LISTO', true], ['ENTREGADO', false], ['CANCELADO', false], ['BORRADOR', false]] as const) {
        await prisma.pedido.update({ where: { id }, data: { estado } })
        assert.equal((await bajar(ruta)).status, visible ? 200 : 404, estado)
        assert.equal(Boolean((await lista())?.length), visible, estado)
    }
    await prisma.pedido.update({ where: { id }, data: { estado: 'LISTO', fechaEntrega: new Date(Date.now() - 31 * 86_400_000) } })
    assert.equal((await bajar(ruta)).status, 404)

    await subir(jpg)
    await subir(jpg)
    assert.equal((await subir(jpg)).status, 400) // máximo 3
    assert.equal((await pedir('DELETE', `/fotos-lugar/${foto.id}`)).body.length, 2)
    await prisma.fotoLugar.deleteMany()
    await prisma.pedido.delete({ where: { id } })
    await prisma.cliente.delete({ where: { id: cliente.id } })
})

test('clientes: orden alfabético, búsqueda sin tildes y por número', async () => {
    await prisma.pedido.deleteMany()
    await prisma.observacion.deleteMany()
    await prisma.cliente.deleteMany()
    for (const [i, nombre] of ['Zoila', 'álvaro', 'María Pérez', 'Beatriz', 'Ñusta'].entries()) {
        await pedir('POST', '/clientes', { nombre, telefono: `098800000${i}` })
    }
    const nombres = async (q: string) =>
        (await pedir('GET', `/clientes?${q}`)).body.clientes.map((c: { nombre: string }) => c.nombre)
    assert.deepEqual(await nombres(''), ['álvaro', 'Beatriz', 'María Pérez', 'Ñusta', 'Zoila'])
    assert.equal((await nombres('orden=recientes'))[0], 'Ñusta')
    assert.deepEqual(await nombres('q=maria'), ['María Pérez'])
    assert.deepEqual(await nombres('q=PEREZ%20mar%C3%ADa'), ['María Pérez'])
    assert.deepEqual(await nombres('q=0988%20000%20003'), ['Beatriz'])

    const id = (await prisma.cliente.findFirstOrThrow({ where: { nombre: 'Zoila' } })).id
    await pedir('PATCH', `/clientes/${id}`, { nombre: 'Ámbar' })
    assert.deepEqual((await nombres('')).slice(0, 2), ['álvaro', 'Ámbar'])

    const por = (t: string) => pedir('GET', `/clientes/por-telefono?telefono=${encodeURIComponent(t)}`)
    assert.equal((await por('+593 98 800 0002')).body.nombre, 'María Pérez')
    assert.equal((await por('0988000009')).body, null)
    assert.equal((await por('098')).status, 400)
})

test('pedidos: se buscan por cliente, descripción o teléfono, sin tildes', async () => {
    const maria = await prisma.cliente.findFirstOrThrow({ where: { nombre: 'María Pérez' } })
    const beatriz = await prisma.cliente.findFirstOrThrow({ where: { nombre: 'Beatriz' } })
    await prisma.cliente.update({ where: { id: beatriz.id }, data: { referencia: 'la esposa de Juan' } })
    const crear = (clienteId: number, descripcion: string, dia: string, notas?: string) =>
        pedir('POST', '/pedidos', { clienteId, descripcion, precio: 20, fechaEntrega: `${dia}T15:00:00-05:00`, notas })
    await crear(maria.id, 'Pastel de Dinosaurios', '2026-01-10')
    await crear(maria.id, 'Cupcakes al 100%', '2026-03-10', 'Con piñata')
    await crear(beatriz.id, 'Pastel de unicornio', '2026-02-10')

    const buscar = async (q: string) =>
        (await pedir('GET', `/pedidos?q=${encodeURIComponent(q)}`)).body.pedidos.map((p: { descripcion: string }) => p.descripcion)
    // Los más recientes primero.
    assert.deepEqual(await buscar('perez MARÍA'), ['Cupcakes al 100%', 'Pastel de Dinosaurios'])
    assert.deepEqual(await buscar('dinosaurio maria'), ['Pastel de Dinosaurios'])
    assert.deepEqual(await buscar('PINATA'), ['Cupcakes al 100%'])
    assert.deepEqual(await buscar('esposa juan'), ['Pastel de unicornio'])
    assert.deepEqual(await buscar('0988000003'), ['Pastel de unicornio'])
    assert.deepEqual(await buscar('%'), ['Cupcakes al 100%'])
    assert.deepEqual(await buscar("' OR 1=1 --"), [])
    assert.deepEqual(await buscar('beatriz dinosaurio'), [])

    // La lista de clientes dice cuántos ha hecho cada uno, sin los cancelados.
    const deMaria = await prisma.pedido.findFirstOrThrow({ where: { clienteId: maria.id } })
    const cuantos = async () => (await pedir('GET', '/clientes?q=maria')).body.clientes[0]._count.pedidos
    assert.equal(await cuantos(), 2)
    await pedir('PATCH', `/pedidos/${deMaria.id}/estado`, { estado: 'CANCELADO' })
    assert.equal(await cuantos(), 1)
    assert.equal((await buscar(' ')).length, 3)
    await prisma.pedido.deleteMany()
})

test('cotizaciones: cuenta las abiertas y cuántas siguieron a WhatsApp', async () => {
    const interes = async () => (await pedir('GET', '/productos/interes')).body
    await prisma.clicCotizar.deleteMany()
    await prisma.clicCotizar.create({ data: { dia: new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10), productoId: 0, cantidad: 7 } })
    assert.deepEqual([(await interes()).total, (await interes()).abiertas], [7, null])
    for (const ruta of ['0/abrir', '0/abrir', '0/abrir', '0', '99999/abrir']) {
        assert.equal((await pedir('POST', `/api/public/cotizar/${ruta}`)).status, 204)
    }
    assert.equal((await pedir('POST', '/api/public/cotizar/x/abrir')).status, 400)
    const { total, abiertas } = await interes()
    assert.deepEqual([total, abiertas.total, abiertas.siguieron], [8, 3, 1])
})

test('destacados: primero en el catálogo, y se apagan solos al vencer', async () => {
    const { claveDiaLocal, offsetNegocioMin } = await import('../../src/lib/fechas')
    const dia = (n: number) => claveDiaLocal(new Date(), offsetNegocioMin(), n)
    const { catalogoCache } = await import('../../src/lib/publicCache')
    const [viejo, medio, nuevo] = await Promise.all(['viejo', 'medio', 'nuevo'].map((nombre, i) =>
        prisma.producto.create({ data: { nombre, createdAt: new Date(2026, 0, i + 1) } })))
    const orden = async () => {
        catalogoCache.clear()
        return (await pedir('GET', '/api/public/catalogo')).body.productos.map((p: { nombre: string }) => p.nombre)
    }
    assert.deepEqual(await orden(), ['nuevo', 'medio', 'viejo'])
    assert.equal((await pedir('PATCH', `/productos/${viejo.id}`, { destacado: true, destacadoHasta: dia(-1) })).status, 400)
    assert.equal((await pedir('PATCH', `/productos/${viejo.id}`, { destacado: true, destacadoHasta: 'mañana' })).status, 400)
    assert.equal((await pedir('PATCH', `/productos/${viejo.id}`, { destacado: true, destacadoHasta: dia(0) })).status, 200)
    assert.equal((await pedir('PATCH', `/productos/${medio.id}`, { destacado: true })).status, 200)
    assert.deepEqual(await orden(), ['medio', 'viejo', 'nuevo'])

    await prisma.producto.update({ where: { id: viejo.id }, data: { destacadoHasta: dia(-1) } })
    assert.deepEqual(await orden(), ['medio', 'nuevo', 'viejo'])
    assert.equal((await prisma.producto.findUniqueOrThrow({ where: { id: viejo.id } })).destacado, false)
    // Editar otros datos no lo quita.
    assert.equal((await pedir('PATCH', `/productos/${medio.id}`, { nombre: 'medio 2' })).body.destacado, true)
    await prisma.producto.deleteMany({ where: { id: { in: [viejo.id, medio.id, nuevo.id] } } })
})

test('ajustar la foto: se guarda, sale en el catálogo y no acepta valores inválidos', async () => {
    const nuevo = (nombre: string) =>
        prisma.producto.create({ data: { nombre, imagenes: { create: { url: 'http://x/a.webp' } } }, include: { imagenes: true } })
    const [producto, otro] = [await nuevo('Encuadre'), await nuevo('Otro')]
    const foto = producto.imagenes[0].id
    const ruta = `/productos/${producto.id}/imagenes/${foto}/encuadre`
    const enCatalogo = async () =>
        (await pedir('GET', '/api/public/catalogo?pageSize=50')).body.productos.find((p: { id: number }) => p.id === producto.id).imagenes[0].encuadre

    assert.equal(await enCatalogo(), 50, 'sin ajustar queda centrada')
    const res = await pedir('PATCH', ruta, { encuadre: 0 })
    assert.deepEqual([res.status, res.body], [200, { id: foto, encuadre: 0 }])
    assert.equal(await enCatalogo(), 0)
    assert.equal((await pedir('GET', `/productos/${producto.id}`)).body.imagenes[0].encuadre, 0)

    for (const encuadre of [-1, 101, 1.5, '20', null, undefined]) {
        assert.equal((await pedir('PATCH', ruta, { encuadre })).status, 400, String(encuadre))
    }
    assert.equal((await pedir('PATCH', `/productos/${otro.id}/imagenes/${foto}/encuadre`, { encuadre: 9 })).status, 404)
    assert.equal((await pedir('PATCH', ruta, { encuadre: 9 }, { Authorization: '' })).status, 401)
    assert.equal(await enCatalogo(), 0)
})

test('mover una categoría de grupo conserva sus productos', async () => {
    const { body: tema } = await pedir('POST', '/categorias/tematicas', { nombre: 'Bautizo' })
    const { body: ocasion } = await pedir('POST', '/categorias/ocasiones', { nombre: 'Bautizo' })
    const a = await prisma.producto.create({ data: { nombre: 'a', tematicas: { create: { tematicaId: tema.id } } } })
    const b = await prisma.producto.create({
        data: { nombre: 'b', tematicas: { create: { tematicaId: tema.id } }, ocasiones: { create: { ocasionId: ocasion.id } } },
    })
    const movida = await pedir('POST', `/categorias/tematicas/${tema.id}/mover`)
    assert.equal(movida.body.id, ocasion.id) // ya existía allá: se juntan
    assert.deepEqual((await pedir('GET', '/categorias/tematicas')).body, [])
    for (const { id } of [a, b]) {
        const p = (await pedir('GET', `/productos/${id}`)).body
        assert.deepEqual([p.tematicas.length, p.ocasiones.map((o: { nombre: string }) => o.nombre)], [0, ['Bautizo']])
    }
    assert.equal((await pedir('POST', `/categorias/tematicas/${tema.id}/mover`)).status, 404)
    await prisma.producto.deleteMany({ where: { id: { in: [a.id, b.id] } } })
})

test('con uso, la sesión se renueva sola después de un día', async () => {
    const { id } = await prisma.usuario.findFirstOrThrow()
    const con = async (horas: number) => {
        const iat = Math.floor(Date.now() / 1000) - horas * 3600
        const t = jwt.sign({ usuarioId: id, email: 'prueba', role: 'ADMIN', v: 0, iat }, process.env.JWT_SECRET!, { expiresIn: '7d' })
        return fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${t}`, Origin: 'http://localhost:5173' } })
    }
    assert.equal((await con(1)).headers.get('X-Token-Nuevo'), null)
    const res = await con(48)
    assert.match(res.headers.get('Access-Control-Expose-Headers') ?? '', /X-Token-Nuevo/)
    const nuevo = res.headers.get('X-Token-Nuevo')!
    assert.equal((await pedir('GET', '/auth/me', undefined, { Authorization: `Bearer ${nuevo}` })).status, 200)
    assert.equal((await con(8 * 24)).status, 401) // vencida no se renueva
})

test('cambiar la contraseña cierra las demás sesiones y conserva la propia', async () => {
    const otroEquipo = await entrar()
    // Token emitido antes de que existiera la versión: sigue valiendo hasta el cambio.
    const { id } = await prisma.usuario.findFirstOrThrow()
    const antiguo = jwt.sign({ usuarioId: id, email: 'prueba', role: 'admin' }, process.env.JWT_SECRET!)
    assert.equal((await pedir('GET', '/auth/me', undefined, { Authorization: `Bearer ${antiguo}` })).status, 200)

    assert.equal((await pedir('PATCH', '/auth/me', { passwordActual: CLAVE, passwordNueva: 'corta' })).status, 400)
    const cambio = await pedir('PATCH', '/auth/me', { passwordActual: CLAVE, passwordNueva: 'otra-clave-larga' })
    assert.equal(cambio.status, 200)
    assert.deepEqual(Object.keys(cambio.body.usuario).sort(), ['creadoEn', 'email', 'id'])

    for (const viejo of [otroEquipo, antiguo, token]) {
        assert.equal((await pedir('GET', '/auth/me', undefined, { Authorization: `Bearer ${viejo}` })).status, 401)
    }
    token = cambio.body.token
    assert.equal((await pedir('GET', '/auth/me')).status, 200)
})

test('un usuario eliminado pierde el acceso', async () => {
    const { id } = await prisma.usuario.findFirstOrThrow()
    const { olvidarSesion } = await import('../../src/lib/sesionAdmin')
    await prisma.usuario.delete({ where: { id } })
    olvidarSesion(id)
    assert.equal((await pedir('GET', '/pedidos')).status, 401)
})

test('el login se bloquea tras 5 intentos fallidos', async () => {
    const estados: number[] = []
    // Otra IP: los intentos fallidos de las demás pruebas no deben contar aquí.
    const ip = { 'X-Forwarded-For': '203.0.113.9' }
    for (let i = 0; i < 6; i++) estados.push((await pedir('POST', '/auth/login', { email: 'nadie', password: 'x' }, ip)).status)
    assert.deepEqual(estados, [401, 401, 401, 401, 401, 429])
})

test('en Render, cada persona tiene su propio límite de intentos y su IP real en la auditoría', async () => {
    process.env.RENDER = 'true'
    try {
        // Así llega en Render: la misma dirección interna al final para todos.
        const desde = (ip: string, falsa = '') => ({
            'CF-Connecting-IP': ip,
            'X-Forwarded-For': `${falsa}${ip}, 162.158.79.68, 10.31.16.61`,
        })
        const intento = async (cabeceras: Record<string, string>) =>
            (await pedir('POST', '/auth/login', { email: 'nadie', password: 'x' }, cabeceras)).status

        for (let i = 0; i < 5; i++) assert.equal(await intento(desde('198.51.100.1')), 401)
        assert.equal(await intento(desde('198.51.100.1')), 429)
        assert.equal(await intento(desde('198.51.100.1', '1.2.3.4, ')), 429) // falsear la lista no lo evita
        assert.equal(await intento(desde('198.51.100.2')), 401) // otra persona no queda bloqueada

        // IPv6: cambiar la parte final de la dirección no da intentos nuevos.
        for (let i = 1; i <= 5; i++) assert.equal(await intento(desde(`2001:db8:1:2::${i}`)), 401)
        assert.equal(await intento(desde('2001:db8:1:2::99')), 429)

        await new Promise((ok) => setTimeout(ok, 200))
        assert.equal(await prisma.auditLog.count({ where: { ip: '198.51.100.2' } }), 1)
    } finally {
        delete process.env.RENDER
    }
    // Fuera de Render ese encabezado se ignora: cualquiera podría escribirlo.
    const { ipCliente } = await import('../../src/lib/ipCliente')
    const falso = { header: () => '198.51.100.9', ip: '192.0.2.1' } as unknown as Parameters<typeof ipCliente>[0]
    assert.equal(ipCliente(falso), '192.0.2.1')
})
