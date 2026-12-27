// Traduce una fila de la auditoría (método + ruta) a una frase. Lo que no se reconozca
// se muestra tal cual. Son nombres y no verbos porque la acción pudo fallar: eso lo dice
// describirResultado().

type Regla = [metodo: string, ruta: RegExp, texto: string];

// $1 es el número que trae la ruta. Van de lo más específico a lo más general.
const REGLAS: Regla[] = [
    ["POST", /^\/auth\/login$/, "Ingreso al panel"],
    ["PATCH", /^\/auth\/me$/, "Cambio de sus datos de acceso"],

    ["POST", /^\/pedidos\/(\d+)\/pagos$/, "Pago nuevo en el pedido $1"],
    ["PATCH", /^\/pedidos\/(\d+)\/pagos\/\d+$/, "Pago corregido en el pedido $1"],
    ["DELETE", /^\/pedidos\/(\d+)\/pagos\/\d+$/, "Pago eliminado del pedido $1"],
    ["POST", /^\/pedidos\/(\d+)\/(?:reabrir|deshacer-entrega)$/, "Pedido $1 reabierto"],
    ["POST", /^\/pedidos\/(\d+)\/enlace$/, "Enlace del cliente cambiado en el pedido $1"],
    ["POST", /^\/cuentas$/, "Cuenta de cobro nueva"],
    ["PATCH", /^\/cuentas\/\d+$/, "Cambio en una cuenta de cobro"],
    ["DELETE", /^\/cuentas\/\d+$/, "Eliminación de una cuenta de cobro"],
    ["POST", /^\/fotos-lugar$/, "Foto nueva del lugar de retiro"],
    ["DELETE", /^\/fotos-lugar\/\d+$/, "Foto borrada del lugar de retiro"],
    ["PATCH", /^\/pedidos\/(\d+)\/estado$/, "Cambio de estado del pedido $1"],
    ["POST", /^\/pedidos\/(\d+)\/imagenes$/, "Foto nueva en el pedido $1"],
    ["DELETE", /^\/pedidos\/(\d+)\/imagenes\/\d+$/, "Foto borrada del pedido $1"],
    ["PUT", /^\/pedidos\/fechas-llenas\/([\d-]+)$/, "Día lleno: $1"],
    ["DELETE", /^\/pedidos\/fechas-llenas\/([\d-]+)$/, "Día liberado: $1"],
    ["POST", /^\/pedidos$/, "Pedido nuevo"],
    ["PATCH", /^\/pedidos\/(\d+)$/, "Edición del pedido $1"],

    ["POST", /^\/clientes\/(\d+)\/observaciones$/, "Observación nueva del cliente $1"],
    ["POST", /^\/clientes$/, "Cliente nuevo"],
    ["PATCH", /^\/clientes\/(\d+)$/, "Edición del cliente $1"],

    ["POST", /^\/productos\/(\d+)\/imagenes$/, "Fotos nuevas en el producto $1"],
    ["DELETE", /^\/productos\/(\d+)\/imagenes\/\d+$/, "Foto borrada del producto $1"],
    ["PATCH", /^\/productos\/(\d+)\/imagenes\/\d+\/mover$/, "Foto movida del producto $1"],
    ["PATCH", /^\/productos\/(\d+)\/imagenes\/\d+\/encuadre$/, "Foto ajustada del producto $1"],
    ["POST", /^\/productos\/(\d+)\/imagenes\/\d+\/separar$/, "Foto separada del producto $1"],
    ["POST", /^\/productos$/, "Producto nuevo"],
    ["PATCH", /^\/productos\/(\d+)$/, "Edición del producto $1"],
    ["DELETE", /^\/productos\/(\d+)$/, "Eliminación del producto $1"],

    ["POST", /^\/categorias\/tematicas\/[^/]+\/mover$/, "Tema convertido en ocasión"],
    ["POST", /^\/categorias\/ocasiones\/[^/]+\/mover$/, "Ocasión convertida en tema"],
    ["POST", /^\/categorias\/tematicas(\/resolver)?$/, "Tema nuevo"],
    ["PATCH", /^\/categorias\/tematicas\//, "Cambio de nombre de un tema"],
    ["DELETE", /^\/categorias\/tematicas\//, "Eliminación de un tema"],
    ["POST", /^\/categorias\/ocasiones(\/resolver)?$/, "Ocasión nueva"],
    ["PATCH", /^\/categorias\/ocasiones\//, "Cambio de nombre de una ocasión"],
    ["DELETE", /^\/categorias\/ocasiones\//, "Eliminación de una ocasión"],

    ["POST", /^\/admin\/usuarios$/, "Usuario nuevo"],
    ["PATCH", /^\/admin\/usuarios\/(\d+)\/role$/, "Cambio de rol del usuario $1"],
    ["PATCH", /^\/admin\/usuarios\/(\d+)\/password$/, "Contraseña nueva para el usuario $1"],
    ["POST", /^\/admin\/usuarios\/(\d+)\/cerrar-sesiones$/, "Cierre de sesiones del usuario $1"],
    ["DELETE", /^\/admin\/usuarios\/(\d+)$/, "Eliminación del usuario $1"],
    ["POST", /^\/admin\/catalogo\/publicar$/, "Publicación del catálogo"],
    // Las lecturas solo se registran si se rechazan o fallan.
    ["GET", /^\/admin\//, "Consulta en Sistema"],
];

/** Frase de la acción, o null si la ruta no está en la lista. */
export function describirAccion(metodo: string, ruta: string): string | null {
    const camino = ruta.split("?")[0].replace(/\/+$/, "");
    for (const [m, patron, texto] of REGLAS) {
        const partes = m === metodo ? camino.match(patron) : null;
        if (partes) return texto.replace("$1", partes[1] ?? "");
    }
    return null;
}

export type Resultado = { texto: string; tono: "ok" | "aviso" | "error" };

/** Qué pasó con la petición. null en los registros anteriores a que se guardara el resultado. */
export function describirResultado(estado: number | null | undefined, esIngreso: boolean): Resultado | null {
    if (estado == null) return null;
    if (estado < 400) return { texto: "Correcto", tono: "ok" };
    if (estado >= 500) return { texto: "Error del servidor", tono: "error" };
    if (estado === 429) return { texto: "Bloqueado por muchos intentos", tono: "error" };
    if (estado === 401) return { texto: esIngreso ? "Contraseña o usuario incorrecto" : "Sesión vencida", tono: "aviso" };
    if (estado === 403) return { texto: "Sin permiso", tono: "error" };
    return { texto: "No se aplicó", tono: "aviso" };
}
