import 'dotenv/config'
import { app } from './app'
import { iniciarCronLimpieza } from './jobs/limpiarRegistros'
import { iniciarCronNotificaciones } from './jobs/notificarFechasEspeciales'
import { programarRegeneracion } from './lib/catalogoEstatico'

// Sin secreto, los tokens no se pueden firmar ni verificar: mejor no arrancar.
if (!process.env.JWT_SECRET) {
    console.error('Falta JWT_SECRET en las variables de entorno')
    process.exit(1)
}

// Sin el dominio del sitio, el navegador bloquearía todas las peticiones del panel. Si falla
// aquí, Render deja en línea la versión anterior.
if (process.env.NODE_ENV === 'production' && !process.env.CORS_ORIGINS?.trim() && !process.env.FRONTEND_URL?.trim()) {
    console.error('Falta CORS_ORIGINS o FRONTEND_URL en las variables de entorno')
    process.exit(1)
}

const PORT = Number(process.env.PORT) || 3000

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`)
})

// Deja catalogo.json al día tras cada arranque/deploy (segundo plano).
programarRegeneracion(5_000)

iniciarCronNotificaciones()
iniciarCronLimpieza()
