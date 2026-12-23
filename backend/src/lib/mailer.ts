import nodemailer from 'nodemailer'
import { NEGOCIO_NOMBRE } from './negocio'

// Cuenta Gmail dedicada (SMTP_USER + App Password en SMTP_PASS).
// Ver .env.example y contexto.md para la configuración en Render.
export const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
})

export async function enviarEmail(destinatario: string, asunto: string, html: string) {
    await transporter.sendMail({
        from: { name: NEGOCIO_NOMBRE, address: process.env.SMTP_USER ?? '' },
        to: destinatario,
        subject: asunto,
        html,
    })
}

/** Para poner en el HTML del correo cualquier texto escrito por una persona. */
export function escaparHtml(texto: string): string {
    return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
