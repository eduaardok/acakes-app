import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../components/PublicLayout";
import { ProductoCard } from "../components/ProductoCard";
import { publicApi } from "../lib/publicApi";
import { aResumen, cargarCatalogoEstatico } from "../lib/catalogoEstatico";
import { ComoPedir } from "../components/ComoPedir";
import { registrarCotizar } from "../lib/cotizar";
import { UBICACION_TEXTO } from "../lib/ubicacion";
import { whatsappContactoUrl } from "../lib/whatsapp";
import { usePageTitle } from "../../hooks/usePageTitle";
import { Skeleton } from "../../components/Skeleton";
import { useInView } from "../../hooks/useInView";
import type { ProductoResumen } from "../hooks/useCatalogo";
import { CakeIcon, MapPinIcon, PaletteIcon } from "../../components/icons";
import { imagenResponsive } from "../../lib/imagen";
import { AvisoNavidad, NieveNavidad } from "../../components/Navidad";
import { esTemporadaNavidad } from "../../lib/temporada";
import { NEGOCIO_LEMA } from "../../negocio";

interface CatalogoResponse {
    productos: ProductoResumen[];
}

const VALORES = [
    { label: "Diseño 100% personalizado", Icon: PaletteIcon },
    { label: "Cada pastel a pedido", Icon: CakeIcon },
    { label: UBICACION_TEXTO, Icon: MapPinIcon },
];

// Feedback de botón según Apple HIG: la respuesta vive en el press (pointer-down),
// es instantánea (100ms) y sin overshoot; el hover solo cambia el tono. Sin
// "lift" ni brillos — el botón es un objeto físico que se hunde al tocarlo.
const CTA_BASE =
    "inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-base font-semibold transition-[background-color,transform,box-shadow] duration-200 ease-out active:scale-[0.97] active:duration-100";
const CTA_PRIMARY = `${CTA_BASE} bg-pink-600 text-white shadow-md shadow-pink-600/20 hover:bg-pink-700`;
// "Cotizar" siempre en verde de WhatsApp: todo el flujo de venta pasa por ahí
// (sin pasarela de pago), así que el color es señal de conversión, no
// decoración. emerald-700, el mismo del encabezado: con texto blanco pasa el
// contraste AA de texto normal (4.5:1); el 600 quedaba en 3.65:1.
const CTA_WHATSAPP = `${CTA_BASE} bg-emerald-700 text-white shadow-md shadow-emerald-700/20 hover:bg-emerald-800`;

export default function Landing() {
    usePageTitle("Inicio");
    const [destacados, setDestacados] = useState<ProductoResumen[]>([]);
    const [loading, setLoading] = useState(true);

    const [destacadosRef, destacadosVisible] = useInView<HTMLDivElement>();
    const [ctaRef, ctaVisible] = useInView<HTMLDivElement>();

    useEffect(() => {
        let cancelado = false;
        // Catálogo estático primero (sin tocar el servidor); si no está, el API de siempre.
        cargarCatalogoEstatico()
            .then((estatico) => {
                if (estatico) {
                    // Más vistas primero; a igual número, el más nuevo (el JSON ya viene así).
                    const top = [...estatico].sort((a, b) => b.vistas - a.vistas).slice(0, 6).map(aResumen);
                    if (!cancelado) setDestacados(top);
                    return;
                }
                return publicApi
                    .get<CatalogoResponse>("/catalogo?pageSize=6&ordenarPor=vistas")
                    .then((res) => {
                        if (!cancelado) setDestacados(res.productos);
                    });
            })
            .catch(() => {
                // Sección opcional: si falla, simplemente no se muestra.
            })
            .finally(() => {
                if (!cancelado) setLoading(false);
            });
        return () => {
            cancelado = true;
        };
    }, []);

    const heroProducto = destacados.find((p) => p.imagenes[0]);
    const navidad = esTemporadaNavidad();

    return (
        <PublicLayout>
            {/* Hero — fondo blanco: el color de marca va en el tipo, los botones y la
                foto, no en el fondo. La jerarquía la dan peso + tamaño + leading. */}
            <section className="relative overflow-hidden bg-white pb-10 sm:pb-12">
                {navidad && <NieveNavidad />}
                <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-10 pt-12 lg:grid-cols-2 lg:items-center lg:gap-16 lg:pt-20">
                    <div className="animate-fade-left reduced-fade relative z-10">
                        {navidad && (
                            <div className="mb-5">
                                <AvisoNavidad />
                            </div>
                        )}
                        {NEGOCIO_LEMA && (
                            <p className="font-script text-2xl leading-none text-brand-purple-700 sm:text-3xl">
                                {NEGOCIO_LEMA}
                            </p>
                        )}

                        {/* Tracking específico por tamaño: cuanto más grande el titular,
                            más negativo (-0.02em → -0.03em en desktop). Leading apretado. */}
                        <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-gray-900 sm:text-5xl lg:text-6xl lg:tracking-[-0.03em]">
                            Pasteles y cupcakes
                            <span className="mt-2 block">
                                {/* Resaltado tipo marcador, recto: color de marca + subrayado grueso */}
                                <span className="bg-gradient-to-t from-pink-200 to-pink-200 bg-[length:100%_0.32em] bg-bottom bg-no-repeat text-pink-700">
                                    personalizados
                                </span>
                            </span>
                            <span className="mt-2 block">para cada ocasión especial</span>
                        </h1>
                        <p className="mt-6 max-w-md text-lg leading-7 text-gray-600">
                            Diseños únicos hechos a mano, para cumpleaños, quinceañeras o cualquier
                            fecha que quieras celebrar por todo lo alto.
                        </p>

                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link to="/catalogo" className={CTA_PRIMARY}>
                                Ver catálogo
                            </Link>
                            <a
                                href={whatsappContactoUrl()}
                                onClick={() => registrarCotizar()}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Cotizar por WhatsApp"
                                className={CTA_WHATSAPP}
                            >
                                <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                                Cotizar
                            </a>
                        </div>
                    </div>

                    {/* Foto real del catálogo — sin galería de marca dedicada */}
                    <div className="animate-fade-right reduced-fade relative isolate mx-auto w-full max-w-sm lg:max-w-none">
                        {/* Blob decorativo — acento de marca detrás de la foto. `isolate` en el
                            contenedor crea el stacking context: sin él, -z-10 lo mandaba
                            detrás del fondo de la sección y nunca se veía. */}
                        <svg
                            className="pointer-events-none absolute -inset-8 -z-10 sm:-inset-10"
                            viewBox="0 0 200 200"
                            preserveAspectRatio="none"
                            aria-hidden
                        >
                            {/* El path original cabe entero debajo de la foto (29–185 del
                                viewBox): escalado ×1.5 desde el centro para que asome por
                                los bordes. */}
                            <g transform="translate(100 100) scale(1.5) translate(-100 -100)">
                            <path
                                className="fill-purple-100"
                                d="M154.96,100.00 C154.31,113.97 149.12,125.84 139.96,139.96 C130.80,154.07 115.63,182.38 100.00,184.69 C84.37,187.00 57.94,167.95 46.17,153.83 C34.39,139.72 28.27,116.88 29.34,100.00 C30.40,83.12 40.78,64.05 52.56,52.56 C64.34,41.07 84.79,30.44 100.00,31.04 C115.21,31.64 134.67,44.67 143.83,56.17 C152.99,67.66 155.61,86.03 154.96,100.00Z"
                            />
                            </g>
                        </svg>

                        {loading && <Skeleton className="aspect-[4/5] rounded-[2rem]" />}

                        {/* Superficie grande = material "grueso": sombra profunda y difusa +
                            hairline de contorno, sin marco blanco. El hover es contenido
                            (solo escala), sin rotación. */}
                        {!loading && heroProducto && (
                            <Link
                                to={`/producto/${heroProducto.id}`}
                                className="group block aspect-[4/5] overflow-hidden rounded-[2rem] shadow-2xl shadow-gray-900/15 ring-1 ring-black/5 transition-transform duration-300 ease-out hover:scale-[1.01] active:scale-[0.99] active:duration-100"
                            >
                                <img
                                    {...imagenResponsive(heroProducto.imagenes[0].url, "(min-width: 1024px) 40vw, 100vw")}
                                    alt={heroProducto.nombre}
                                    width={800}
                                    height={1000}
                                    loading="eager"
                                    fetchPriority="high"
                                    decoding="async"
                                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                                />
                            </Link>
                        )}
                    </div>
                </div>

                {/* Tira de valores de marca — superficie chica y no interactiva: material
                    liviano (hairline + sombra corta), no una card "flotante" pesada. */}
                <div className="relative z-10 mx-auto max-w-4xl px-4">
                    <div className="grid grid-cols-3 gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:gap-6 sm:p-6">
                        {VALORES.map(({ label, Icon }) => (
                            <div key={label} className="flex flex-col items-center gap-2 text-center">
                                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-pink-50 text-pink-600 sm:h-12 sm:w-12">
                                    <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                                </span>
                                {/* Texto chico: tracking levemente positivo para legibilidad. */}
                                <span className="text-xs font-medium tracking-[0.01em] text-gray-700 sm:text-sm">
                                    {label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Destacados — fondo neutro (no tinte de marca) para dar ritmo sin sumar
                saturación: el color queda reservado a la foto y los chips. */}
            {(loading || destacados.length > 0) && (
                <section className="w-full bg-gray-50">
                    <div className="mx-auto max-w-6xl px-4 py-16 lg:py-24">
                        <div
                            ref={destacadosRef}
                            className={`reveal-up reduced-fade flex items-end justify-between gap-3 ${destacadosVisible ? "is-visible" : ""}`}
                        >
                            <div>
                                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900 sm:text-3xl">
                                    Nuestros favoritos
                                </h2>
                                <p className="mt-1.5 text-gray-500">
                                    Los diseños más vistos del catálogo, elegidos por ustedes.
                                </p>
                            </div>
                            <Link
                                to="/catalogo"
                                className="shrink-0 whitespace-nowrap text-sm font-semibold text-pink-700 transition-colors duration-150 ease-out hover:text-pink-800"
                            >
                                Ver todo →
                            </Link>
                        </div>

                        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                            {loading
                                ? [1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-square rounded-2xl" />)
                                : destacados.map((p, i) => (
                                      <ProductoCard key={p.id} producto={p} animationDelayMs={Math.min(i, 8) * 35} />
                                  ))}
                        </div>
                    </div>
                </section>
            )}

            <ComoPedir className="mx-auto max-w-2xl px-4 py-16 lg:py-24" />

            {/* CTA final — el único bloque sólido de morado de marca: "dim to focus".
                Sobre fondo oscuro el botón se invierte (blanco + texto de marca) en
                lugar de sumar un segundo color saturado encima. */}
            <section className="w-full bg-brand-purple-700 py-20 lg:py-28">
                <div
                    ref={ctaRef}
                    className={`reveal-up reduced-fade mx-auto max-w-2xl px-4 text-center ${ctaVisible ? "is-visible" : ""}`}
                >
                    <h2 className="text-3xl font-semibold tracking-[-0.02em] text-white sm:text-4xl">
                        ¿Para cuándo es tu celebración?
                    </h2>
                    <p className="mx-auto mt-4 max-w-sm leading-7 text-white/75">
                        Los pasteles personalizados se preparan a pedido — escríbenos y te confirmamos si tu fecha está
                        disponible.
                    </p>
                    <a
                        href={whatsappContactoUrl()}
                        onClick={() => registrarCotizar()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${CTA_WHATSAPP} mt-8`}
                    >
                        <img src="/WhatsApp.svg" alt="" className="h-5 w-5" aria-hidden="true" />
                        Cotizar por WhatsApp
                    </a>
                </div>
            </section>
        </PublicLayout>
    );
}
