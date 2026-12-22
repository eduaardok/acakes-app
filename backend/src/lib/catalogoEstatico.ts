// Genera catalogo.json (ver docs/catalogo-estatico.md) y lo sube a Supabase Storage.
// Los visitantes lo leen directo de la CDN: no pasan por Render ni por la BD.
import crypto from 'crypto'
import { prisma } from './prisma'
import { includeCategorias, aplanarCategorias } from './categoriasProducto'
import { claveDiaLocal, OFFSET_ECUADOR_MIN } from './fechas'
import { subirJsonPublico } from './supabaseStorage'

const RUTA = 'catalogo/catalogo.json'
const CACHE_CONTROL_SEGUNDOS = 60
const AGRUPAR_CAMBIOS_MS = 3_000
const REFRESCO_MAX_MS = 60 * 60 * 1000 // vistas: como mucho 1 vez por hora

let timer: NodeJS.Timeout | null = null
let enCurso = false
let pendiente = false
let ultimoIntento = 0
let ultimoHash = ''

async function construir() {
    const hoy = claveDiaLocal(new Date(), OFFSET_ECUADOR_MIN)
    const [productos, llenas] = await Promise.all([
        buscarProductos(),
        prisma.fechaLlena.findMany({ where: { dia: { gte: hoy } }, orderBy: { dia: 'asc' }, select: { dia: true } }),
    ])
    return { productos: productos.map(aplanarCategorias), fechasLlenas: llenas.map((f) => f.dia) }
}

function buscarProductos() {
    return prisma.producto.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            nombre: true,
            descripcion: true,
            tipo: true,
            vistas: true,
            createdAt: true,
            imagenes: { orderBy: { orden: 'asc' }, select: { id: true, url: true, orden: true } },
            ...includeCategorias,
        },
    })
}

/** Construye el JSON y lo sube si cambió desde la última vez. Devuelve la URL pública o null si no hubo cambios. */
export async function regenerarCatalogo(): Promise<string | null> {
    ultimoIntento = Date.now()
    const { productos, fechasLlenas } = await construir()
    const cuerpo = JSON.stringify({ productos, fechasLlenas })
    const hash = crypto.createHash('sha1').update(cuerpo).digest('hex')
    if (hash === ultimoHash) return null

    const json = JSON.stringify({
        version: 1,
        generadoEn: new Date().toISOString(),
        total: productos.length,
        fechasLlenas,
        productos,
    })
    const url = await subirJsonPublico(RUTA, json, CACHE_CONTROL_SEGUNDOS)
    ultimoHash = hash
    return url
}

async function ejecutar() {
    if (enCurso) {
        pendiente = true
        return
    }
    enCurso = true
    try {
        await regenerarCatalogo()
    } catch (err) {
        // Nunca debe romper la operación que lo disparó: el frontend cae al API si el JSON falta.
        console.error('[catalogoEstatico] no se pudo regenerar:', err)
    } finally {
        enCurso = false
        if (pendiente) {
            pendiente = false
            programarRegeneracion()
        }
    }
}

/** Agenda una regeneración en segundo plano; varias llamadas seguidas se agrupan en una. */
export function programarRegeneracion(retrasoMs: number = AGRUPAR_CAMBIOS_MS): void {
    if (timer) return
    timer = setTimeout(() => {
        timer = null
        void ejecutar()
    }, retrasoMs)
}

/** Para refrescar `vistas`: regenera solo si pasó más de una hora desde el último intento. */
export function regenerarSiVencido(): void {
    if (Date.now() - ultimoIntento > REFRESCO_MAX_MS) programarRegeneracion(0)
}
