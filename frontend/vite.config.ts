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
    const codigoPais = env.VITE_NEGOCIO_PAIS?.trim().toUpperCase() || 'EC'
    const pais = new Intl.DisplayNames(['es'], { type: 'region' }).of(codigoPais)
    const valores: Record<string, string> = {
        nombre: env.VITE_NEGOCIO_NOMBRE?.trim() || 'Mi Pastelería',
        lugar: ciudad ? ` en ${ciudad}, ${pais}` : '',
        // Netlify define URL con el dominio principal del sitio.
        sitio: (env.VITE_SITIO_URL || env.URL || '').trim().replace(/\/+$/, ''),
    }
    const { nombre, sitio } = valores
    const whatsapp = env.VITE_WHATSAPP_NUMBER?.replace(/\D/g, '')
    // Datos estructurados (schema.org): le dicen a Google qué negocio es y dónde está.
    // JSON.stringify omite lo que quede undefined.
    const ficha = {
        '@context': 'https://schema.org',
        '@type': 'Bakery',
        name: nombre,
        description: `Pasteles personalizados${valores.lugar}`,
        address: { '@type': 'PostalAddress', addressLocality: ciudad || undefined, addressCountry: codigoPais },
        telephone: whatsapp ? `+${whatsapp}` : undefined,
        hasMap: env.VITE_NEGOCIO_MAPA_URL?.trim() || undefined,
        ...(sitio && { '@id': `${sitio}/#negocio`, url: `${sitio}/`, logo: `${sitio}/logo.png`, image: `${sitio}/og-image.jpg` }),
    }
    return {
        name: 'datos-del-negocio',
        // robots.txt se genera porque el mapa del sitio exige la dirección completa.
        generateBundle() {
            const lineas = ['User-agent: *', 'Allow: /', 'Disallow: /panel']
            if (sitio) lineas.push('', `Sitemap: ${sitio}/sitemap.xml`)
            this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${lineas.join('\n')}\n` })
        },
        transformIndexHtml: {
            order: 'pre',
            handler: (html) => ({
                html: html.replace(/\{\{(\w+)\}\}/g, (marca, clave: string) =>
                    clave in valores ? escapar(valores[clave]) : marca
                ),
                tags: [
                    {
                        tag: 'script',
                        attrs: { type: 'application/ld+json' },
                        // Un "<" en el nombre no debe poder cerrar la etiqueta.
                        children: JSON.stringify(ficha).replace(/</g, '\\u003c'),
                        injectTo: 'head' as const,
                    },
                ],
            }),
        },
    }
}

/**
 * Crea panel.html: el mismo index.html con otro ícono y nombre, para distinguir el panel de la
 * página pública en la pantalla de inicio del celular. `_redirects` lo sirve en /login y /panel.
 */
function paginaDelPanel(): Plugin {
    const cambios: [string, string][] = [
        ['href="/favicon-16.png"', 'href="/panel-favicon-16.png"'],
        ['href="/favicon-32.png"', 'href="/panel-favicon-32.png"'],
        ['href="/favicon.png"', 'href="/panel-favicon.png"'],
        [
            '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
            '<link rel="apple-touch-icon" href="/panel-apple-touch-icon.png" />\n    <meta name="apple-mobile-web-app-title" content="Panel" />',
        ],
    ]
    return {
        name: 'pagina-del-panel',
        enforce: 'post',
        generateBundle: {
            order: 'post',
            handler(_, bundle) {
                const inicio = bundle['index.html']
                if (inicio?.type !== 'asset') throw new Error('No se encontró index.html para crear panel.html')
                let html = String(inicio.source)
                for (const [antes, despues] of cambios) {
                    // Si alguien cambia index.html, mejor que falle aquí a que el panel pierda su ícono.
                    if (!html.includes(antes)) throw new Error(`panel.html: falta ${antes} en index.html`)
                    html = html.replace(antes, despues)
                }
                this.emitFile({ type: 'asset', fileName: 'panel.html', source: html })
            },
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
        plugins: [react(), tailwindcss(), datosDelNegocio(env), paginaDelPanel()],
        server: {
            host: true, // agrega esta línea
        },
    }
})
