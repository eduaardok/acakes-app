import { NEGOCIO_ABONO, NEGOCIO_CIUDAD, NEGOCIO_NOTA_ENTREGA } from "../../negocio";
import { UBICACION_MAPS_URL } from "../lib/ubicacion";

const PASOS = [
    { titulo: "Elige un diseño", texto: "O cuéntanos tu idea: cada pastel se hace a tu gusto." },
    {
        titulo: "Cotiza por WhatsApp",
        texto: "Dinos la fecha y para cuántas personas. Mientras antes, mejor: las fechas se llenan.",
    },
    {
        titulo: "Reserva con un abono",
        texto: `${NEGOCIO_ABONO ? `Generalmente el ${NEGOCIO_ABONO} %. ` : ""}Con eso tu fecha queda separada.`,
    },
];

/** Los pasos para pedir. Va en la portada y en cada producto: responde lo que siempre preguntan. */
export function ComoPedir({ className = "" }: { className?: string }) {
    return (
        <section className={className} aria-labelledby="como-pedir">
            <h2 id="como-pedir" className="text-2xl font-semibold tracking-[-0.02em] text-gray-900">
                Cómo pedir
            </h2>
            <ol className="mt-5 space-y-5">
                {[...PASOS, { titulo: `Retíralo en ${NEGOCIO_CIUDAD || "el taller"}`, texto: null }].map((p, i) => (
                    <li key={p.titulo} className="flex gap-4">
                        <span
                            aria-hidden="true"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink-50 text-base font-bold text-pink-700"
                        >
                            {i + 1}
                        </span>
                        <div>
                            <h3 className="text-base font-semibold leading-9 text-gray-900">{p.titulo}</h3>
                            <p className="text-base text-gray-600">
                                {p.texto ?? (
                                    <>
                                        {NEGOCIO_NOTA_ENTREGA}{" "}
                                        {UBICACION_MAPS_URL && (
                                            <a
                                                href={UBICACION_MAPS_URL}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="font-medium text-brand-purple-700 underline underline-offset-2"
                                            >
                                                Ver en el mapa
                                            </a>
                                        )}
                                    </>
                                )}
                            </p>
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    );
}
