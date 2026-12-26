// /sitemap.xml: lista de páginas para los buscadores. Se arma al momento desde catalogo.json,
// así un producto nuevo entra solo, sin volver a desplegar.

declare const Netlify: { env: { get(nombre: string): string | undefined } };

interface ProductoCatalogo {
    id: number;
    imagenes: { url: string }[];
}

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function armarSitemap(origen: string, productos: ProductoCatalogo[]): string {
    const paginas = [
        { url: `${origen}/`, imagenes: [] as { url: string }[] },
        { url: `${origen}/catalogo`, imagenes: [] },
        ...productos.map((p) => ({ url: `${origen}/producto/${p.id}`, imagenes: p.imagenes })),
    ];
    const filas = paginas.map(({ url, imagenes }) => {
        const fotos = imagenes.map((i) => `<image:image><image:loc>${escapar(i.url)}</image:loc></image:image>`).join("");
        return `  <url><loc>${escapar(url)}</loc>${fotos}</url>`;
    });
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
        ...filas,
        "</urlset>",
        "",
    ].join("\n");
}

export default async function sitemap(request: Request): Promise<Response> {
    try {
        const urlCatalogo = Netlify.env.get("VITE_CATALOGO_URL");
        if (!urlCatalogo) throw new Error("Falta VITE_CATALOGO_URL");
        const respuesta = await fetch(urlCatalogo, { signal: AbortSignal.timeout(5000) });
        if (!respuesta.ok) throw new Error(`catalogo.json respondió ${respuesta.status}`);
        const { productos } = (await respuesta.json()) as { productos: ProductoCatalogo[] };
        return new Response(armarSitemap(new URL(request.url).origin, productos), {
            headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
        });
    } catch (err) {
        console.error("[sitemap]", err);
        // 503: el buscador conserva la lista anterior y vuelve a intentar.
        return new Response("Mapa del sitio no disponible", { status: 503, headers: { "retry-after": "3600" } });
    }
}

export const config = { path: "/sitemap.xml" };
