// Vista previa por producto al compartir /producto/:id en WhatsApp, Facebook, etc.
// Esas apps no ejecutan JavaScript: leen las etiquetas Open Graph del HTML, que en una SPA
// son las mismas para todo el sitio. Aquí se reemplazan por las del producto.
// Solo corre para sus robots (ver `config.header`): las visitas normales no pasan por aquí.
// Si algo falla, se sirve la página tal cual.

declare const Netlify: { env: { get(nombre: string): string | undefined } };

interface ProductoCatalogo {
    id: number;
    nombre: string;
    descripcion: string | null;
    ocasiones: { nombre: string }[];
    imagenes: { url: string }[];
}

interface Imagen {
    url: string;
    /** Medida conocida solo en la imagen hecha para compartir. */
    ancho?: number;
    alto?: number;
}

const escapar = (t: string) =>
    t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const desescapar = (t: string) =>
    t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** Cambia las etiquetas del HTML por las del producto. */
export function ponerEtiquetas(html: string, producto: ProductoCatalogo, pagina: string, imagen: Imagen | null): string {
    // El nombre del negocio ya viene en el HTML compilado (escapado: se repone al final).
    const negocio = html.match(/<meta property="og:site_name" content="([^"]*)"/)?.[1] ?? "";
    const titulo = [producto.nombre, desescapar(negocio)].filter(Boolean).join(" · ");
    const descripcion =
        producto.descripcion?.trim() || "Hecho a pedido. Cotízalo por WhatsApp.";
    const metas: [string, string, string][] = [
        ["name", "description", descripcion],
        ["property", "og:type", "website"],
        ["property", "og:url", pagina],
        ["property", "og:title", titulo],
        ["property", "og:description", descripcion],
        ["name", "twitter:card", "summary_large_image"],
        ["name", "twitter:title", titulo],
        ["name", "twitter:description", descripcion],
    ];
    if (imagen) {
        metas.push(["property", "og:image", imagen.url], ["name", "twitter:image", imagen.url]);
        if (imagen.ancho) metas.push(["property", "og:image:width", String(imagen.ancho)]);
        if (imagen.alto) metas.push(["property", "og:image:height", String(imagen.alto)]);
    }
    // Se quitan solo las que se reemplazan: sin foto, queda la imagen general del sitio.
    const nombres = new Set(metas.map(([, nombre]) => nombre));
    const limpio = html.replace(/[ \t]*<meta\s+(?:name|property)="([^"]+)"[^>]*>\n?/g, (etiqueta, nombre) =>
        nombres.has(nombre) ? "" : etiqueta
    );
    const nuevas = metas.map(([attr, n, v]) => `    <meta ${attr}="${n}" content="${escapar(v)}" />`).join("\n");
    // Con función: un "$&" en el nombre del producto no debe interpretarse como patrón.
    return limpio
        .replace(/<title>[^<]*<\/title>/, () => `<title>${escapar(titulo)}</title>`)
        .replace("</head>", () => `${nuevas}\n  </head>`);
}

async function elegirImagen(url: string | undefined): Promise<Imagen | null> {
    if (!url) return null;
    if (!url.endsWith("-w1600.webp")) return { url };
    const previa = url.replace(/-w1600\.webp$/, "-og.jpg");
    const existe = await fetch(previa, { method: "HEAD", signal: AbortSignal.timeout(2000) })
        .then((r) => r.ok)
        .catch(() => false);
    return existe ? { url: previa, ancho: 1200, alto: 630 } : { url: url.replace(/-w1600\.webp$/, "-w800.webp") };
}

export default async function vistaPrevia(request: Request, context: { next(): Promise<Response> }) {
    const respuesta = await context.next();
    try {
        const pagina = new URL(request.url);
        const id = Number(pagina.pathname.split("/")[2]);
        const urlCatalogo = Netlify.env.get("VITE_CATALOGO_URL");
        if (!Number.isInteger(id) || !urlCatalogo || !respuesta.headers.get("content-type")?.includes("text/html")) {
            return respuesta;
        }

        const catalogo = (await fetch(urlCatalogo, { signal: AbortSignal.timeout(3000) }).then((r) => r.json())) as {
            productos?: ProductoCatalogo[];
        };
        const producto = catalogo.productos?.find((p) => p.id === id);
        if (!producto) return respuesta;

        const imagen = await elegirImagen(producto.imagenes[0]?.url);
        const html = ponerEtiquetas(await respuesta.clone().text(), producto, pagina.origin + pagina.pathname, imagen);
        const headers = new Headers(respuesta.headers);
        for (const h of ["content-length", "content-encoding", "etag"]) headers.delete(h);
        return new Response(html, { status: respuesta.status, headers });
    } catch (err) {
        console.error("[vista-previa]", err);
        return respuesta;
    }
}

export const config = {
    path: "/producto/*",
    header: {
        "user-agent": "(WhatsApp|facebookexternalhit|Facebot|meta-externalagent|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|Pinterestbot)",
    },
    onError: "bypass",
};
