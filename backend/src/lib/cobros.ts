interface Cobro {
    precio: number
    abono: number
}

/** Vendido, cobrado y por cobrar. Suma en centavos para no arrastrar decimales de punto flotante. */
export function resumirCobros(pedidos: Cobro[]): { total: number; cobrado: number; porCobrar: number } {
    let total = 0
    let cobrado = 0
    for (const p of pedidos) {
        total += Math.round(p.precio * 100)
        cobrado += Math.round(p.abono * 100)
    }
    return { total: total / 100, cobrado: cobrado / 100, porCobrar: (total - cobrado) / 100 }
}
