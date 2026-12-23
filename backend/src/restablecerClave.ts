// Pone una contraseña nueva al azar a un usuario del panel y la muestra una sola vez.
// Es la salida cuando el único administrador del sistema olvida la suya: exige las
// credenciales de la base (backend/.env), así que no abre ninguna puerta en el sitio.
//   npm run restablecer-clave -- USUARIO
import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from './lib/prisma'

async function main() {
    const email = process.argv[2]?.trim()
    const usuarios = await prisma.usuario.findMany({ select: { id: true, email: true, role: true } })
    const usuario = usuarios.find((u) => u.email === email)
    if (!usuario) {
        console.log(email ? `No existe el usuario "${email}".` : 'Falta el usuario.')
        console.log('Usuarios:', usuarios.map((u) => `${u.email} (${u.role})`).join(', ') || 'ninguno')
        process.exitCode = 1
        return
    }
    const clave = randomBytes(12).toString('base64url')
    await prisma.usuario.update({
        where: { id: usuario.id },
        data: { passwordHash: await bcrypt.hash(clave, 10), tokenVersion: { increment: 1 } },
    })
    console.log(`Contraseña nueva de ${usuario.email}: ${clave}`)
    console.log('Cámbiala en "Mi cuenta" al entrar. Las sesiones abiertas se cierran en un minuto.')
}

main()
    .catch((err) => {
        console.error(err)
        process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
