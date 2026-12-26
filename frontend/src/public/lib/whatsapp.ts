const NUMERO = import.meta.env.VITE_WHATSAPP_NUMBER || "";

// Único mecanismo de contacto/cotización de la UI pública: nunca se muestra precio, todo se
// negocia por WhatsApp. *Texto* sale en negrita en WhatsApp.
const abrirChat = (partes: string[]): string =>
    `https://wa.me/${NUMERO}?text=${encodeURIComponent(partes.filter(Boolean).join("\n\n"))}`;

/** Cotizar un producto: qué quiere, sus datos y al final el enlace, para que no corte la lectura. */
export function whatsappCotizarUrl(nombreProducto: string, productoId: number, datos = ""): string {
    return abrirChat([
        `Hola, quiero cotizar: *${nombreProducto.trim()}*`,
        datos,
        `${window.location.origin}/producto/${productoId}`,
    ]);
}

/** El cliente escribe desde la página de su pedido. */
export function whatsappPedidoUrl(descripcion?: string): string {
    return abrirChat(["Hola, te escribo por mi pedido.", descripcion?.trim() ?? ""]);
}

/** Sin producto: una idea propia. `que` ya viene con su artículo ("un pastel personalizado"). */
export function whatsappContactoUrl(que = "un pedido personalizado", datos = ""): string {
    return abrirChat([`Hola, quiero cotizar *${que}*.`, datos]);
}
