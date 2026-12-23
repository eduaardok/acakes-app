import cron from 'node-cron'
import { prisma } from '../lib/prisma'
import { enviarEmail, escaparHtml } from '../lib/mailer'
import { LOCALE, NEGOCIO_NOMBRE, NEGOCIO_ZONA_HORARIA } from '../lib/negocio'

const DIAS_ANTICIPACION = 7

// Clave en SystemStatus donde queda la última corrida exitosa. Se escribe
// también cuando no había nada que notificar — si no, una corrida "vacía"
// (el caso normal) sería indistinguible de un cron que nunca arrancó.
export const CLAVE_ULTIMA_CORRIDA = 'ultimoCronNotificaciones'

function formatFecha(fecha: Date): string {
    return fecha.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })
}

function emailHtml(nombre: string, descripcion: string, fecha: Date): string {
    return `
        <p>Hola ${escaparHtml(nombre)},</p>
        <p>Te recordamos que tienes una fecha especial próxima: <strong>${escaparHtml(descripcion)}</strong>, el ${formatFecha(fecha)}.</p>
        <p>¡Contáctanos si quieres reservar tu pastel a tiempo! 🎂</p>
        <p>— ${escaparHtml(NEGOCIO_NOMBRE)}</p>
    `
}

// Revisa las FechaEspecial pendientes de notificar cuya fecha cae dentro de los
// próximos DIAS_ANTICIPACION días. El rango "próximo" se calcula al vuelo en cada
// corrida (no se persiste), tal como se decidió para esta feature.
export async function revisarFechasEspecialesProximas() {
    const ahora = new Date()
    const limite = new Date(ahora.getTime() + DIAS_ANTICIPACION * 24 * 60 * 60 * 1000)

    const fechas = await prisma.fechaEspecial.findMany({
        where: {
            notificadoEmail: false,
            fecha: { gte: ahora, lte: limite },
        },
        include: {
            usuario: { select: { email: true, nombre: true } },
        },
    })

    console.log(`[notificarFechasEspeciales] ${fechas.length} fecha(s) próxima(s) por notificar`)

    for (const fechaEspecial of fechas) {
        try {
            await enviarEmail(
                fechaEspecial.usuario.email,
                'Tienes una fecha especial próxima 🎂',
                emailHtml(fechaEspecial.usuario.nombre, fechaEspecial.descripcion, fechaEspecial.fecha)
            )

            await prisma.fechaEspecial.update({
                where: { id: fechaEspecial.id },
                data: { notificadoEmail: true },
            })
        } catch (err) {
            // Un fallo de envío individual no debe tumbar el resto del batch;
            // se deja notificadoEmail=false para reintentar en la próxima corrida.
            console.error(`[notificarFechasEspeciales] error al notificar fechaEspecial ${fechaEspecial.id}:`, err)
        }
    }

    // Marca de corrida completada. Un fallo acá no debe tumbar el job — lo
    // importante (los emails) ya pasó; el registro es diagnóstico.
    await prisma.systemStatus
        .upsert({
            where: { clave: CLAVE_ULTIMA_CORRIDA },
            update: { valor: String(fechas.length) },
            create: { clave: CLAVE_ULTIMA_CORRIDA, valor: String(fechas.length) },
        })
        .catch((err) =>
            console.error('[notificarFechasEspeciales] no se pudo registrar la corrida:', err)
        )
}

// 8:00 a. m. en la zona horaria del negocio (el servidor corre en UTC).
const CRON_EXPRESSION = '0 8 * * *'

export function iniciarCronNotificaciones() {
    cron.schedule(CRON_EXPRESSION, () => {
        revisarFechasEspecialesProximas().catch((err) =>
            console.error('[notificarFechasEspeciales] error inesperado en la corrida del cron:', err)
        )
    }, { timezone: NEGOCIO_ZONA_HORARIA })
    console.log(`[notificarFechasEspeciales] cron programado (${CRON_EXPRESSION} ${NEGOCIO_ZONA_HORARIA})`)
}
