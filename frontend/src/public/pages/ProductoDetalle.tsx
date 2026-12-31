import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { PublicLayout } from "../components/PublicLayout";
import { ComoPedir } from "../components/ComoPedir";
import { FotoAmpliada } from "../components/FotoAmpliada";
import { CotizarDialogo } from "../components/CotizarDialogo";
import { ProductosParecidos } from "../components/ProductosParecidos";
import { useProductoDetalle, type ProductoDetalle as ProductoDetalleData } from "../hooks/useProductoDetalle";
import { publicApi, getClienteToken, getUsuarioClienteId } from "../lib/publicApi";
import { getVisitanteId } from "../lib/visitante";
import { usePageTitle } from "../../hooks/usePageTitle";
import { Button } from "../../components/Button";
import { CakeIcon, StarIcon, HeartIcon } from "../../components/icons";
import { TIPO_PRODUCTO_LABEL, TIPO_PRODUCTO_ICON } from "../../lib/tipoProducto";
import { imagenResponsive, urlVariante } from "../../lib/imagen";

type Resena = ProductoDetalleData["resenas"][number];

interface ResenasResponse {
    resenas: Resena[];
    page: number;
    totalPages: number;
}

function Estrellas({ calificacion }: { calificacion: number }) {
    return (
        <span className="inline-flex gap-0.5" aria-label={`${calificacion} de 5 estrellas`}>
            {Array.from({ length: 5 }, (_, i) => (
                <StarIcon
                    key={i}
                    className={`h-4 w-4 ${i < calificacion ? "text-amber-400" : "text-gray-200"}`}
                    filled
                />
            ))}
        </span>
    );
}

// Versión clickeable de Estrellas — selector de calificación en el
// formulario de nueva reseña.
function EstrellasInput({ valor, onChange }: { valor: number; onChange: (n: number) => void }) {
    return (
        <div className="inline-flex gap-1" role="radiogroup" aria-label="Calificación">
            {Array.from({ length: 5 }, (_, i) => {
                const n = i + 1;
                return (
                    <button
                        key={n}
                        type="button"
                        onClick={() => onChange(n)}
                        role="radio"
                        aria-checked={n === valor}
                        aria-label={`${n} estrella${n > 1 ? "s" : ""}`}
                        className="p-0.5 active:scale-90 active:duration-100 transition-transform duration-150 ease-out"
                    >
                        <StarIcon className={`h-6 w-6 ${n <= valor ? "text-amber-400" : "text-gray-200"}`} filled />
                    </button>
                );
            })}
        </div>
    );
}

export default function ProductoDetalle() {
    const { id } = useParams<{ id: string }>();
    const { producto, loading, error, parcial, refetch } = useProductoDetalle(id);
    usePageTitle(producto?.nombre ?? "Producto");
    const logueado = Boolean(getClienteToken());
    const usuarioClienteId = getUsuarioClienteId();

    const [imagenActiva, setImagenActiva] = useState(0);
    // Un solo corazón: es a la vez "me gusta" y favorito (el backend guarda ambos).
    // Llega con el detalle; lo que el visitante toque aquí manda sobre esa respuesta.
    const [tocado, setTocado] = useState<{ id: string; activo: boolean; total: number } | null>(null);
    const marca = tocado && tocado.id === id ? tocado : producto?.corazon;
    const corazon = marca?.activo ?? false;
    const totalCorazones = marca?.total ?? 0;
    const [pendiente, setPendiente] = useState(false);
    const [cotizando, setCotizando] = useState(false);
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);

    const [resenasExtra, setResenasExtra] = useState<Resena[]>([]);
    const [resenasPage, setResenasPage] = useState(1);
    const [cargandoResenas, setCargandoResenas] = useState(false);
    const [misResenasNuevas, setMisResenasNuevas] = useState<Resena[]>([]);

    const [nuevaCalificacion, setNuevaCalificacion] = useState(5);
    const [nuevoComentario, setNuevoComentario] = useState("");
    const [enviandoResena, setEnviandoResena] = useState(false);
    const [errorResena, setErrorResena] = useState<string | null>(null);
    // Se confirma explícitamente al enviar con éxito o al recibir un 409 del
    // backend — cubre los casos donde la reseña propia todavía no está en la
    // lista cargada (recién enviada, u otra reseña previa desde otro
    // dispositivo/página de "cargar más" no visitada).
    const [resenaPropiaConfirmada, setResenaPropiaConfirmada] = useState(false);

    const resenas = [...misResenasNuevas, ...(producto?.resenas ?? []), ...resenasExtra];
    const hayMasResenas = producto ? resenas.length < producto.resenasTotal : false;
    const resenaPropiaEnLista =
        usuarioClienteId != null && resenas.some((r) => r.usuario.id === usuarioClienteId);
    const yaTieneResena = resenaPropiaEnLista || resenaPropiaConfirmada;

    const cargarMasResenas = async () => {
        if (!id || cargandoResenas) return;
        setCargandoResenas(true);
        try {
            const siguientePage = resenasPage + 1;
            const res = await publicApi.get<ResenasResponse>(
                `/producto/${id}/resenas?page=${siguientePage}`
            );
            setResenasExtra((prev) => [...prev, ...res.resenas]);
            setResenasPage(siguientePage);
        } catch {
            // Si falla, el botón sigue disponible para reintentar.
        } finally {
            setCargandoResenas(false);
        }
    };

    const toggleCorazon = async () => {
        if (!id || pendiente) return;
        setPendiente(true);
        const headers = { "X-Visitante-Id": getVisitanteId() };
        const previo = corazon;
        const antes = tocado;

        // Optimista: el backend responde 204, se revierte si falla.
        setTocado({ id, activo: !previo, total: Math.max(0, totalCorazones + (previo ? -1 : 1)) });

        try {
            if (previo) {
                await publicApi.del(`/producto/${id}/corazon`, headers);
            } else {
                await publicApi.post(`/producto/${id}/corazon`, undefined, headers);
            }
        } catch {
            setTocado(antes);
        } finally {
            setPendiente(false);
        }
    };

    // POST /producto/:id/resena requiere JWT de cliente (authenticateClienteToken
    // en el backend) — publicApi ya adjunta el Bearer del clienteToken en cada
    // request, así que no hace falta ningún cliente HTTP especial (a diferencia
    // del admin, que usa lib/api.ts con su propio token).
    const enviarResena = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!id || enviandoResena) return;
        setEnviandoResena(true);
        setErrorResena(null);

        try {
            const creada = await publicApi.post<{
                id: number;
                calificacion: number;
                comentario: string | null;
                createdAt: string;
            }>(`/producto/${id}/resena`, {
                calificacion: nuevaCalificacion,
                comentario: nuevoComentario.trim() || undefined,
            });

            // El backend devuelve la reseña "cruda" (sin usuario ni likesCount —
            // ver cliente.controller.ts:crearResena). loginCliente tampoco expone
            // el nombre del cliente logueado en ningún lado del frontend, así que
            // se usa "Tú" como placeholder visual hasta que la página se recargue.
            const resenaLocal: Resena = {
                id: creada.id,
                calificacion: creada.calificacion,
                comentario: creada.comentario,
                createdAt: creada.createdAt,
                usuario: { id: -1, nombre: "Tú" },
                likesCount: 0,
            };

            setMisResenasNuevas((prev) => [resenaLocal, ...prev]);
            setResenaPropiaConfirmada(true);
            setNuevaCalificacion(5);
            setNuevoComentario("");
        } catch (err) {
            const status = err instanceof Error ? (err as Error & { status?: number }).status : undefined;
            if (status === 409) {
                // Red de seguridad: el backend sabe que ya existe una reseña propia
                // aunque no estuviera en la lista cargada — se trata igual que si la
                // hubiéramos detectado nosotros, no como un error genérico.
                setResenaPropiaConfirmada(true);
                setErrorResena(null);
            } else {
                setErrorResena(err instanceof Error ? err.message : "No se pudo enviar tu reseña.");
            }
        } finally {
            setEnviandoResena(false);
        }
    };

    if (loading) {
        return (
            <PublicLayout>
                <div className="mx-auto max-w-3xl px-4 py-6 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-12 lg:py-10">
                    <div className="aspect-square animate-pulse rounded-2xl bg-gray-100" />
                    <div>
                        <div className="mt-5 flex items-start lg:mt-0 justify-between gap-3">
                            <div className="flex-1 space-y-2">
                                <div className="h-6 w-2/3 animate-pulse rounded bg-gray-200" />
                                <div className="h-5 w-1/3 animate-pulse rounded-full bg-gray-100" />
                            </div>
                            <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-gray-100" />
                        </div>
                        <div className="mt-3 h-4 w-full animate-pulse rounded bg-gray-100" />
                        <div className="mt-1.5 h-4 w-2/3 animate-pulse rounded bg-gray-100" />
                        <div className="mt-5 h-12 w-full animate-pulse rounded-xl bg-gray-100" />
                    </div>
                </div>
            </PublicLayout>
        );
    }

    if (error || !producto) {
        return (
            <PublicLayout>
                <div className="mx-auto max-w-3xl px-4 py-6">
                    <div className="rounded-2xl bg-red-50 p-4 text-center text-sm text-red-700 space-y-2">
                        <p>{error ?? "Producto no encontrado."}</p>
                        {error && (
                            <button
                                type="button"
                                onClick={refetch}
                                className="font-medium text-red-700 underline"
                            >
                                Reintentar
                            </button>
                        )}
                    </div>
                    <Link to="/catalogo" className="mt-4 block text-center text-sm font-semibold text-pink-600 transition-colors duration-150 ease-out hover:text-pink-700">
                        Volver al catálogo
                    </Link>
                </div>
            </PublicLayout>
        );
    }

    const imagenes = producto.imagenes;

    return (
        <PublicLayout>
            <div className="animate-rise-in mx-auto max-w-3xl px-4 py-6 lg:max-w-6xl lg:py-10">
                {/* En computadora: foto a la izquierda, datos y "Cotizar" a la derecha. */}
                <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
                    <div>
                        {/* Galería */}
                        {imagenes[imagenActiva] ? (
                            <button
                                type="button"
                                onClick={() => setIsLightboxOpen(true)}
                                aria-label={`Ampliar la foto de ${producto.nombre}`}
                                className="block aspect-square w-full cursor-zoom-in overflow-hidden rounded-3xl bg-gray-100 ring-1 ring-black/5"
                            >
                                <img
                                    {...imagenResponsive(imagenes[imagenActiva].url, "(min-width: 1024px) 50vw, 100vw")}
                                    alt={producto.nombre}
                                    width={800}
                                    height={800}
                                    loading="eager"
                                    fetchPriority="high"
                                    decoding="async"
                                    className="h-full w-full object-contain"
                                />
                            </button>
                        ) : (
                            <div className="flex aspect-square w-full items-center justify-center rounded-3xl bg-gray-100 text-gray-300 ring-1 ring-black/5">
                                <CakeIcon className="h-16 w-16" />
                            </div>
                        )}

                        {isLightboxOpen && imagenes[imagenActiva] && (
                            <FotoAmpliada
                                url={imagenes[imagenActiva].url}
                                nombre={producto.nombre}
                                onCerrar={() => setIsLightboxOpen(false)}
                            />
                        )}

                        {imagenes.length > 1 && (
                            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                                {imagenes.map((img, i) => (
                                    <button
                                        key={img.id}
                                        type="button"
                                        onClick={() => setImagenActiva(i)}
                                        aria-label={`Ver foto ${i + 1} de ${imagenes.length}`}
                                        aria-pressed={i === imagenActiva}
                                        className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-2 transition-[box-shadow,transform] duration-150 ease-out active:scale-95 active:duration-100 ${
                                            i === imagenActiva ? "ring-pink-600" : "ring-transparent"
                                        }`}
                                    >
                                        <img
                                            src={urlVariante(img.url, 400)}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                            className="h-full w-full object-cover"
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div>
                        {/* Info */}
                        <div className="mt-5 flex items-start lg:mt-0 justify-between gap-3">
                            <div>
                                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900">{producto.nombre}</h1>
                                {(() => {
                                    const TipoIcon = TIPO_PRODUCTO_ICON[producto.tipo];
                                    return (
                                        <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                                            <TipoIcon className="h-3.5 w-3.5" />
                                            {TIPO_PRODUCTO_LABEL[producto.tipo]}
                                        </p>
                                    );
                                })()}
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {producto.tematicas.map((tematica) => (
                                        <span
                                            key={tematica.id}
                                            className="rounded-full bg-pink-100 px-2.5 py-1 text-xs font-medium text-pink-800"
                                        >
                                            {tematica.nombre}
                                        </span>
                                    ))}
                                    {producto.ocasiones.map((ocasion) => (
                                        <span
                                            key={ocasion.id}
                                            className="rounded-full bg-brand-purple-100 px-2.5 py-1 text-xs font-medium text-brand-purple-700"
                                        >
                                            {ocasion.nombre}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={toggleCorazon}
                                aria-pressed={corazon}
                                aria-label={corazon ? "Quitar me gusta" : "Me gusta"}
                                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 transition-[background-color,border-color,transform] duration-150 ease-out active:scale-90 active:duration-100 ${
                                    corazon ? "border-pink-600 bg-pink-50 text-pink-600" : "border-black/10 bg-white text-gray-500"
                                }`}
                            >
                                <HeartIcon className="h-5 w-5" filled={corazon} />
                                {totalCorazones > 0 && <span className="text-sm font-semibold">{totalCorazones}</span>}
                            </button>
                        </div>

                        {producto.descripcion && (
                            <p className="mt-3 text-gray-600 leading-relaxed">{producto.descripcion}</p>
                        )}

                        {/* Cotizar por WhatsApp — único mecanismo de contacto, nunca precio. Verde de
                            WhatsApp a propósito (señal de conversión), igual que en la landing.
                            En el celular va fijo abajo (al final de la página). */}
                        <button
                            type="button"
                            onClick={() => setCotizando(true)}
                            className="mt-6 hidden w-full items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 text-base font-semibold text-white shadow-md lg:flex shadow-emerald-700/20 transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-[0.97] active:duration-100"
                        >
                            <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                            Cotizar
                        </button>

                        <ComoPedir className="mt-10" />
                    </div>
                </div>

                {/* Reseñas: solo si ya hay alguna o si el cliente tiene sesión para dejar la suya */}
                {!parcial && (resenas.length > 0 || logueado) && (
                    <section className="mt-8">
                        <h2 className="text-lg font-semibold tracking-[-0.01em] text-gray-900">
                            Reseñas {producto.resenasTotal > 0 && `(${producto.resenasTotal})`}
                        </h2>

                        {logueado &&
                            (yaTieneResena ? (
                                <div className="mt-3 rounded-2xl bg-gray-50 p-4 text-center text-sm text-gray-500 ring-1 ring-black/5">
                                    Ya dejaste tu reseña para este producto.
                                </div>
                            ) : (
                                <form
                                    onSubmit={enviarResena}
                                    className="mt-3 space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5"
                                >
                                    <EstrellasInput valor={nuevaCalificacion} onChange={setNuevaCalificacion} />
                                    <textarea
                                        value={nuevoComentario}
                                        onChange={(e) => setNuevoComentario(e.target.value)}
                                        placeholder="Cuéntanos qué te pareció (opcional)"
                                        rows={2}
                                        maxLength={1000}
                                        className="w-full resize-none rounded-xl border border-gray-200 p-3 text-sm text-gray-700 transition-shadow duration-150 ease-out placeholder:text-gray-500 focus:border-pink-600/50 focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                    />
                                    {errorResena && <p className="text-sm text-red-700">{errorResena}</p>}
                                    <Button type="submit" size="sm" shape="pill" loading={enviandoResena}>
                                        {enviandoResena ? "Enviando..." : "Publicar reseña"}
                                    </Button>
                                </form>
                            ))}

                        {resenas.length > 0 && (
                            <div className="mt-3 space-y-3">
                                {resenas.map((r) => (
                                    <div key={r.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
                                        <div className="flex items-center justify-between">
                                            <p className="font-medium text-gray-900">{r.usuario.nombre}</p>
                                            <Estrellas calificacion={r.calificacion} />
                                        </div>
                                        {r.comentario && <p className="mt-1.5 text-sm text-gray-600">{r.comentario}</p>}
                                    </div>
                                ))}
                            </div>
                        )}

                        {hayMasResenas && (
                            <div className="mt-4 flex justify-center">
                                <button
                                    type="button"
                                    onClick={cargarMasResenas}
                                    disabled={cargandoResenas}
                                    className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-pink-700 ring-1 ring-black/10 transition-[background-color,transform] duration-150 ease-out hover:bg-gray-50 active:scale-[0.97] active:duration-100 disabled:opacity-50"
                                >
                                    {cargandoResenas ? "Cargando..." : "Ver más reseñas"}
                                </button>
                            </div>
                        )}
                    </section>
                )}

                <ProductosParecidos productoId={producto.id} />
            </div>

            {/* sticky y no fixed: se detiene antes del pie de página en lugar de taparlo. */}
            <div className="sticky bottom-0 z-10 border-t border-black/5 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
                <button
                    type="button"
                    onClick={() => setCotizando(true)}
                    className="mx-auto flex w-full max-w-3xl items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-[0.97] active:duration-100"
                >
                    <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                    Cotizar este {producto.tipo === "PASTEL" ? "pastel" : "diseño"}
                </button>
            </div>
            {cotizando && <CotizarDialogo producto={producto} onCerrar={() => setCotizando(false)} />}
        </PublicLayout>
    );
}
