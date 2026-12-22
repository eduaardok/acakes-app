import { EstadoPedido } from '@prisma/client'

const transicionesValidas: Record<EstadoPedido, EstadoPedido[]> = {
    BORRADOR:    ['CONFIRMADO', 'CANCELADO'],
    // ENTREGADO se puede alcanzar sin pasar por EN_PROCESO/LISTO: el panel ofrece
    // el camino corto Borrador -> Confirmado -> Entregado (EN_PROCESO y LISTO
    // siguen existiendo para quien los quiera usar). Por lo mismo, NO_RETIRADO
    // tampoco exige haber pasado por LISTO.
    CONFIRMADO:  ['EN_PROCESO', 'LISTO', 'ENTREGADO', 'NO_RETIRADO', 'CANCELADO'],
    EN_PROCESO:  ['LISTO', 'ENTREGADO', 'NO_RETIRADO', 'CANCELADO'],
    LISTO:       ['ENTREGADO', 'NO_RETIRADO', 'CANCELADO'],
    ENTREGADO:   [],
    CANCELADO:   [],
    NO_RETIRADO: []
}

export function esTransicionValida(
    actual: EstadoPedido,
    nuevo: EstadoPedido
): boolean {
    return transicionesValidas[actual].includes(nuevo)
}