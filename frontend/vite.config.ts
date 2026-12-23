import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Sin estas, el sitio saldría publicado con datos genéricos: mejor que falle la compilación
// (el proveedor deja en línea la versión anterior).
const OBLIGATORIAS = ['VITE_NEGOCIO_NOMBRE', 'VITE_WHATSAPP_NUMBER']

const escapar = (t: string) =>
    t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Pone los datos del negocio en index.html, en lugar de {{nombre}}, {{lugar}} y {{sitio}}. */
function datosDelNegocio(env: Record<string, string>): Plugin {
    const ciudad = env.VITE_NEGOCIO_CIUDAD?.trim()
    const pais = new Intl.DisplayNames(['es'], { type: 'region' }).of(
        env.VITE_NEGOCIO_PAIS?.trim().toUpperCase() || 'EC'
    )
    const valores: Record<string, string> = {
        nombre: env.VITE_NEGOCIO_NOMBRE?.trim() || 'Mi Pastelería',
        lugar: ciudad ? ` en ${ciudad}, ${pais}` : '',
        // Netlify define URL con el dominio principal del sitio.
        sitio: (env.VITE_SITIO_URL || env.URL || '').trim().replace(/\/+$/, ''),
    }
    return {
        name: 'datos-del-negocio',
        transformIndexHtml: {
            order: 'pre',
            handler: (html) =>
                html.replace(/\{\{(\w+)\}\}/g, (marca, clave: string) =>
                    clave in valores ? escapar(valores[clave]) : marca
                ),
        },
    }
}

/** "usuario/repo" de GitHub, para consultar el último respaldo. Netlify define REPOSITORY_URL. */
const repoGithub = (env: Record<string, string>) =>
    env.VITE_REPO_GITHUB?.trim() || env.REPOSITORY_URL?.match(/github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1] || ''

export default defineConfig(({ command, mode }) => {
    const env = loadEnv(mode, process.cwd(), '')
    const faltan = OBLIGATORIAS.filter((v) => !env[v]?.trim())
    if (command === 'build' && faltan.length > 0) {
        throw new Error(`Faltan variables de entorno: ${faltan.join(', ')}. Ver frontend/.env.example`)
    }
    return {
        define: {
            // Netlify define COMMIT_REF en cada compilación.
            __VERSION_SITIO__: JSON.stringify((env.COMMIT_REF ?? '').slice(0, 7)),
            __REPO_GITHUB__: JSON.stringify(repoGithub(env)),
        },
        plugins: [react(), tailwindcss(), datosDelNegocio(env)],
        server: {
            host: true, // agrega esta línea
        },
    }
})
